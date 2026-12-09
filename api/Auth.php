<?php
declare(strict_types=1);

namespace Cigma;

use DateTimeImmutable;
use DateTimeZone;
use PDO;

final class Auth
{
    private const SESSION_TTL_HOURS = 12;

    public static function getEnvAdminPasscode(): string
    {
        return envValue('ADMIN_PASSCODE', '');
    }

    public static function hashSessionToken(string $token): string
    {
        return hash('sha256', $token);
    }

    public static function recordAuditLog(
        PDO $pdo,
        string $actorName,
        string $action,
        string $target = '',
        string $detail = ''
    ): void {
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO audit_logs (actor_name, action, target, detail) VALUES (?, ?, ?, ?)'
            );
            $stmt->execute([$actorName, $action, $target, $detail]);
        } catch (\Throwable) {
            // Non-blocking audit logging
        }
    }

    public static function verifyAdminSession(PDO $pdo, array $body = []): array
    {
        $token = getBearerToken($body);
        if ($token === '') {
            jsonError('Unauthorized: please sign in to the backoffice.', 401);
        }

        $tokenHash = self::hashSessionToken($token);
        $stmt = $pdo->prepare(
            'SELECT token_hash, advisor_id, advisor_name, advisor_role
             FROM admin_sessions
             WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP(3)
             LIMIT 1'
        );
        $stmt->execute([$tokenHash]);
        $row = $stmt->fetch();
        if (!$row) {
            jsonError('Session expired or invalid. Please sign in again.', 401);
        }

        $advisorId = $row['advisor_id'] !== null ? (int) $row['advisor_id'] : null;
        $advisorEmail = '';
        if ($advisorId !== null && $advisorId > 0) {
            $advStmt = $pdo->prepare('SELECT email, active FROM admin_advisors WHERE id = ? LIMIT 1');
            $advStmt->execute([$advisorId]);
            $adv = $advStmt->fetch();
            if (!$adv || !(bool) $adv['active']) {
                jsonError('Advisor account is inactive or removed.', 401);
            }
            $advisorEmail = (string) $adv['email'];
        }

        return [
            'authMode' => self::getEnvAdminPasscode() !== '' ? 'env' : 'claimed',
            'actor' => [
                'advisorId' => $advisorId,
                'advisorName' => (string) ($row['advisor_name'] ?: 'Master Admin'),
                'advisorEmail' => $advisorEmail,
                'advisorRole' => $row['advisor_role'] === 'advisor' ? 'advisor' : 'admin',
            ],
        ];
    }

    public static function issueAdminSession(PDO $pdo, string $mode, array $actor): array
    {
        $token = bin2hex(random_bytes(32));
        $tokenHash = self::hashSessionToken($token);
        $expiresDt = (new DateTimeImmutable('now', new DateTimeZone('UTC')))
            ->modify('+' . self::SESSION_TTL_HOURS . ' hours');
        $expiresMysql = $expiresDt->format('Y-m-d H:i:s.v');
        $expiresIso = $expiresDt->format('Y-m-d\TH:i:s.v\Z');

        $pdo->exec('DELETE FROM admin_sessions WHERE expires_at <= UTC_TIMESTAMP(3)');
        $stmt = $pdo->prepare(
            'INSERT INTO admin_sessions (token_hash, expires_at, advisor_id, advisor_name, advisor_role)
             VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $tokenHash,
            $expiresMysql,
            $actor['advisorId'],
            $actor['advisorName'],
            $actor['advisorRole'],
        ]);

        return [
            'token' => $token,
            'expiresAt' => $expiresIso,
            'mode' => $mode,
            'actor' => $actor,
        ];
    }

    public static function handleAuthState(PDO $pdo): never
    {
        if (self::getEnvAdminPasscode() !== '') {
            jsonResponse(['mode' => 'env']);
        }
        $count = (int) $pdo->query('SELECT COUNT(*) FROM admin_credentials WHERE id = 1')->fetchColumn();
        jsonResponse(['mode' => $count > 0 ? 'claimed' : 'unclaimed']);
    }

    public static function handleClaim(PDO $pdo): never
    {
        if (self::getEnvAdminPasscode() !== '') {
            jsonError('Backoffice passcode is managed via server environment settings.', 400);
        }

        $body = getJsonBody();
        $passcode = (string) ($body['passcode'] ?? '');
        $confirm = (string) ($body['confirmPasscode'] ?? '');

        if (strLenUtf8($passcode) < 8 || strLenUtf8($passcode) > 128) {
            jsonError('Use at least 8 characters for the backoffice passcode.', 400);
        }
        if ($passcode !== $confirm) {
            jsonError('Passcodes do not match.', 400);
        }

        $hash = password_hash($passcode, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare(
            'INSERT IGNORE INTO admin_credentials (id, password_hash) VALUES (1, ?)'
        );
        $stmt->execute([$hash]);

        if ($stmt->rowCount() === 0) {
            jsonError('Backoffice access has already been claimed. Please sign in.', 409);
        }

        self::recordAuditLog($pdo, 'Master Admin', 'auth_claim', 'Backoffice', 'Initial passcode claimed');
        $session = self::issueAdminSession($pdo, 'claimed', [
            'advisorId' => null,
            'advisorName' => 'Master Admin',
            'advisorEmail' => '',
            'advisorRole' => 'admin',
        ]);
        jsonResponse($session);
    }

    public static function handleSignIn(PDO $pdo): never
    {
        $body = getJsonBody();
        $email = strLower(trim((string) ($body['email'] ?? '')));
        $passcode = (string) ($body['passcode'] ?? '');

        if ($passcode === '' || strLenUtf8($passcode) > 128) {
            jsonError('Enter the backoffice passcode.', 400);
        }

        $envPasscode = self::getEnvAdminPasscode();

        if ($email !== '') {
            $stmt = $pdo->prepare(
                'SELECT id, name, email, role, password_hash, active
                 FROM admin_advisors
                 WHERE LOWER(email) = ?
                 LIMIT 1'
            );
            $stmt->execute([$email]);
            $advisor = $stmt->fetch();
            if (!$advisor) {
                jsonError('Invalid advisor email or passcode.', 401);
            }
            if (!(bool) $advisor['active']) {
                jsonError('This advisor account is currently deactivated.', 403);
            }
            if (!password_verify($passcode, (string) $advisor['password_hash'])) {
                jsonError('Invalid advisor email or passcode.', 401);
            }

            $mode = $envPasscode !== '' ? 'env' : 'claimed';
            self::recordAuditLog($pdo, (string) $advisor['name'], 'auth_signin', (string) $advisor['email'], 'Advisor signed in');
            $session = self::issueAdminSession($pdo, $mode, [
                'advisorId' => (int) $advisor['id'],
                'advisorName' => (string) $advisor['name'],
                'advisorEmail' => (string) $advisor['email'],
                'advisorRole' => $advisor['role'] === 'admin' ? 'admin' : 'advisor',
            ]);
            jsonResponse($session);
        }

        if ($envPasscode !== '') {
            $a = hash('sha256', $passcode, true);
            $b = hash('sha256', $envPasscode, true);
            if (!hash_equals($a, $b)) {
                jsonError('Invalid backoffice passcode.', 401);
            }
            self::recordAuditLog($pdo, 'Master Admin', 'auth_signin', 'Master', 'Signed in via environment secret');
            $session = self::issueAdminSession($pdo, 'env', [
                'advisorId' => null,
                'advisorName' => 'Master Admin',
                'advisorEmail' => '',
                'advisorRole' => 'admin',
            ]);
            jsonResponse($session);
        }

        $credStmt = $pdo->query('SELECT password_hash FROM admin_credentials WHERE id = 1 LIMIT 1');
        $cred = $credStmt->fetch();
        if (!$cred) {
            jsonError('Backoffice access has not been configured yet.', 400);
        }
        if (!password_verify($passcode, (string) $cred['password_hash'])) {
            jsonError('Invalid backoffice passcode.', 401);
        }

        self::recordAuditLog($pdo, 'Master Admin', 'auth_signin', 'Master', 'Master passcode sign-in');
        $session = self::issueAdminSession($pdo, 'claimed', [
            'advisorId' => null,
            'advisorName' => 'Master Admin',
            'advisorEmail' => '',
            'advisorRole' => 'admin',
        ]);
        jsonResponse($session);
    }

    public static function handleSignOut(PDO $pdo): never
    {
        $body = getJsonBody();
        $token = getBearerToken($body);
        if ($token !== '') {
            $stmt = $pdo->prepare('DELETE FROM admin_sessions WHERE token_hash = ?');
            $stmt->execute([self::hashSessionToken($token)]);
        }
        jsonResponse(['ok' => true]);
    }

    public static function handleUpdatePasscode(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = self::verifyAdminSession($pdo, $body);
        $actor = $verified['actor'];

        $currentPasscode = (string) ($body['currentPasscode'] ?? '');
        $newPasscode = (string) ($body['newPasscode'] ?? '');
        if ($currentPasscode === '') {
            jsonError('Current passcode is required.', 400);
        }
        if (strLenUtf8($newPasscode) < 8 || strLenUtf8($newPasscode) > 128) {
            jsonError('New passcode must be at least 8 characters.', 400);
        }

        if ($actor['advisorId'] !== null) {
            $stmt = $pdo->prepare('SELECT password_hash FROM admin_advisors WHERE id = ? LIMIT 1');
            $stmt->execute([$actor['advisorId']]);
            $row = $stmt->fetch();
            if (!$row) {
                jsonError('Advisor account not found.', 404);
            }
            if (!password_verify($currentPasscode, (string) $row['password_hash'])) {
                jsonError('Current passcode is incorrect.', 400);
            }
            $nextHash = password_hash($newPasscode, PASSWORD_DEFAULT);
            $upd = $pdo->prepare('UPDATE admin_advisors SET password_hash = ? WHERE id = ?');
            $upd->execute([$nextHash, $actor['advisorId']]);
            self::recordAuditLog($pdo, $actor['advisorName'], 'passcode_update', $actor['advisorEmail'], 'Advisor rotated own passcode');
            jsonResponse(['ok' => true]);
        }

        if ($verified['authMode'] === 'env') {
            jsonError('Master passcode is overridden by server environment ADMIN_PASSCODE.', 400);
        }

        $cred = $pdo->query('SELECT password_hash FROM admin_credentials WHERE id = 1 LIMIT 1')->fetch();
        if (!$cred) {
            jsonError('Admin credential record not found.', 404);
        }
        if (!password_verify($currentPasscode, (string) $cred['password_hash'])) {
            jsonError('Current passcode is incorrect.', 400);
        }

        $nextHash = password_hash($newPasscode, PASSWORD_DEFAULT);
        $upd = $pdo->prepare('UPDATE admin_credentials SET password_hash = ?, updated_at = UTC_TIMESTAMP(3) WHERE id = 1');
        $upd->execute([$nextHash]);
        self::recordAuditLog($pdo, $actor['advisorName'], 'passcode_update', 'Master', 'Master passcode rotated');
        jsonResponse(['ok' => true]);
    }
}
