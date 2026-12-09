<?php
declare(strict_types=1);

date_default_timezone_set('UTC');

(function (): void {
    $candidates = [
        dirname(__DIR__) . '/.env',
        __DIR__ . '/.env',
    ];
    foreach ($candidates as $envFile) {
        if (!is_file($envFile) || !is_readable($envFile)) {
            continue;
        }
        $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (!is_array($lines)) {
            continue;
        }
        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                continue;
            }
            $eqPos = strpos($trimmed, '=');
            if ($eqPos === false) {
                continue;
            }
            $key = trim(substr($trimmed, 0, $eqPos));
            $val = trim(substr($trimmed, $eqPos + 1));
            if ($key === '') {
                continue;
            }
            if (
                (str_starts_with($val, '"') && str_ends_with($val, '"')) ||
                (str_starts_with($val, "'") && str_ends_with($val, "'"))
            ) {
                $val = substr($val, 1, -1);
            }
            if (getenv($key) === false && !array_key_exists($key, $_ENV)) {
                $_ENV[$key] = $val;
                $_SERVER[$key] = $val;
                putenv("{$key}={$val}");
            }
        }
        break;
    }
})();

function envValue(string $key, string $default = ''): string
{
    $val = $_ENV[$key] ?? $_SERVER[$key] ?? getenv($key);
    if ($val === false || $val === null) {
        return $default;
    }
    $trimmed = trim((string) $val);
    return $trimmed !== '' ? $trimmed : $default;
}

function sendCorsHeaders(): void
{
    $origin = envValue('CORS_ORIGIN', '');
    if ($origin !== '') {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
    }
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
}

function jsonResponse(mixed $data, int $status = 200): never
{
    http_response_code($status);
    sendCorsHeaders();
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function jsonError(string $message, int $status = 400): never
{
    jsonResponse(['error' => $message], $status);
}

function getJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        jsonError('Invalid JSON request payload.', 400);
    }
    return $decoded;
}

function getRequestHeaderValue(string $name): string
{
    $target = strtolower($name);
    if (function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) {
            if (strtolower((string) $k) === $target) {
                return trim((string) $v);
            }
        }
    }
    $serverKey = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    if (isset($_SERVER[$serverKey])) {
        return trim((string) $_SERVER[$serverKey]);
    }
    if ($target === 'authorization') {
        foreach (['REDIRECT_HTTP_AUTHORIZATION', 'HTTP_AUTHORIZATION'] as $alt) {
            if (!empty($_SERVER[$alt])) {
                return trim((string) $_SERVER[$alt]);
            }
        }
    }
    return '';
}

function getBearerToken(array $body = []): string
{
    $auth = getRequestHeaderValue('Authorization');
    if ($auth !== '' && stripos($auth, 'bearer ') === 0) {
        return trim(substr($auth, 7));
    }
    if (isset($body['token']) && is_string($body['token'])) {
        return trim($body['token']);
    }
    return '';
}

function isoUtc(?string $mysqlDatetime): ?string
{
    if ($mysqlDatetime === null || trim($mysqlDatetime) === '') {
        return null;
    }
    try {
        $dt = new DateTimeImmutable($mysqlDatetime, new DateTimeZone('UTC'));
        return $dt->format('Y-m-d\TH:i:s.v\Z');
    } catch (Throwable) {
        return null;
    }
}

function toMysqlDatetime(?string $isoInput): ?string
{
    if ($isoInput === null || trim($isoInput) === '') {
        return null;
    }
    try {
        $dt = new DateTimeImmutable($isoInput);
        return $dt->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s.v');
    } catch (Throwable) {
        return null;
    }
}

function strTrunc(string $val, int $maxLen): string
{
    $trimmed = trim($val);
    if (function_exists('mb_substr')) {
        return mb_substr($trimmed, 0, $maxLen, 'UTF-8');
    }
    return substr($trimmed, 0, $maxLen);
}

function strLenUtf8(string $val): int
{
    if (function_exists('mb_strlen')) {
        return mb_strlen($val, 'UTF-8');
    }
    return strlen($val);
}

function strLower(string $val): string
{
    if (function_exists('mb_strtolower')) {
        return mb_strtolower($val, 'UTF-8');
    }
    return strtolower($val);
}

set_exception_handler(function (Throwable $e): never {
    $code = $e->getCode();
    $status = (is_int($code) && $code >= 400 && $code < 600) ? $code : 500;
    $message = $status === 500 ? 'Internal server error.' : $e->getMessage();
    if ($status === 500 && envValue('APP_DEBUG', 'false') === 'true') {
        $message = $e->getMessage();
    }
    error_log('[cigma-api] ' . $e->getMessage());
    jsonError($message, $status);
});
