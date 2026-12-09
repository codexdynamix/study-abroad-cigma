<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function respond(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function database(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = getenv('DB_HOST');
    $name = getenv('DB_NAME');
    $user = getenv('DB_USER');
    $password = getenv('DB_PASSWORD');
    if (!$host || !$name || !$user || $password === false) {
        throw new RuntimeException('Database configuration is incomplete.');
    }

    $pdo = new PDO(
        "mysql:host={$host};dbname={$name};charset=utf8mb4",
        $user,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ],
    );
    return $pdo;
}

function readJsonBody(): array
{
    $body = file_get_contents('php://input');
    $data = json_decode($body === false ? '' : $body, true);
    if (!is_array($data)) {
        respond(400, ['error' => 'Invalid JSON request body.']);
    }
    return $data;
}

function textLength(string $value): int
{
    $count = preg_match_all('/./us', $value);
    if ($count === false) {
        respond(422, ['error' => 'Invalid text encoding.']);
    }
    return $count;
}
function field(array $data, string $key, int $maxLength, string $default = ''): string
{
    $value = $data[$key] ?? $default;
    if (!is_string($value)) {
        respond(422, ['error' => "Invalid {$key} value."]);
    }
    $value = trim($value);
    if (textLength($value) > $maxLength) {
        respond(422, ['error' => "{$key} is too long."]);
    }
    return $value;
}

try {
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

    if ($method === 'OPTIONS') {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        $allowedOrigin = getenv('APP_ORIGIN') ?: '';
        if ($origin !== '' && $allowedOrigin !== '' && hash_equals($allowedOrigin, $origin)) {
            header("Access-Control-Allow-Origin: {$allowedOrigin}");
            header('Access-Control-Allow-Credentials: true');
            header('Vary: Origin');
        }
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type');
        http_response_code(204);
        exit;
    }

    if ($path === '/api/health' && $method === 'GET') {
        database()->query('SELECT 1');
        respond(200, ['ok' => true, 'database' => 'mysql']);
    }

    if ($path === '/api/inquiries' && $method === 'POST') {
        $data = readJsonBody();
        $leadName = field($data, 'leadName', 120);
        $country = field($data, 'countryOfOrigin', 120);
        $destination = field($data, 'destination', 16);
        $programId = field($data, 'programId', 120);
        $programTitle = field($data, 'programTitle', 240);
        $intakePlan = field($data, 'intakePlan', 80);
        $channel = field($data, 'preferredChannel', 16);
        $contact = field($data, 'contactHandle', 160);
        $visitorSessionId = field($data, 'visitorSessionId', 80);
        $questions = field($data, 'questions', 2000);

        if (!in_array($destination, ['Serbia', 'Georgia', 'Both'], true)) {
            respond(422, ['error' => 'Invalid destination.']);
        }
        if (!in_array($channel, ['email', 'whatsapp', 'phone'], true)) {
            respond(422, ['error' => 'Invalid preferred channel.']);
        }
        if (textLength($intakePlan) < 2 || textLength($questions) < 10) {
            respond(422, ['error' => 'Please provide an intake plan and a question of at least 10 characters.']);
        }

        $referenceCode = 'CIG-' . strtoupper(bin2hex(random_bytes(5)));
        $pdo = database();
        $pdo->beginTransaction();
        try {
            $insert = $pdo->prepare(
                'INSERT INTO inquiries (reference_code, lead_name, country_of_origin, destination, program_id, program_title, intake_plan, preferred_channel, contact_handle, visitor_session_id, questions, internal_notes, status, priority) VALUES (:reference_code, :lead_name, :country, :destination, :program_id, :program_title, :intake_plan, :channel, :contact, :visitor_session_id, :questions, \'\', \'new\', \'normal\')'
            );
            $insert->execute([
                'reference_code' => $referenceCode,
                'lead_name' => $leadName,
                'country' => $country,
                'destination' => $destination,
                'program_id' => $programId,
                'program_title' => $programTitle,
                'intake_plan' => $intakePlan,
                'channel' => $channel,
                'contact' => $contact,
                'visitor_session_id' => $visitorSessionId,
                'questions' => $questions,
            ]);
            $inquiryId = (int) $pdo->lastInsertId();
            $summary = 'Public inquiry submitted (' . $destination . ($programTitle !== '' ? ' - ' . $programTitle : '') . ')';
            $activity = $pdo->prepare(
                'INSERT INTO lead_activities (inquiry_id, actor_name, activity_type, summary) VALUES (:inquiry_id, :actor_name, \'created\', :summary)'
            );
            $activity->execute([
                'inquiry_id' => $inquiryId,
                'actor_name' => $leadName !== '' ? $leadName : 'Applicant',
                'summary' => $summary,
            ]);
            $created = $pdo->prepare('SELECT created_at FROM inquiries WHERE id = :id');
            $created->execute(['id' => $inquiryId]);
            $createdAt = $created->fetchColumn();
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }

        respond(201, [
            'referenceCode' => $referenceCode,
            'leadName' => $leadName,
            'destination' => $destination,
            'programTitle' => $programTitle !== '' ? $programTitle : 'General guidance inquiry',
            'intakePlan' => $intakePlan,
            'preferredChannel' => $channel,
            'submittedAt' => date(DATE_ATOM, strtotime((string) $createdAt)),
        ]);
    }

    respond(404, ['error' => 'Not found.']);
} catch (Throwable $error) {
    error_log('[php-backend] ' . $error->getMessage());
    respond(500, ['error' => 'The request could not be completed.']);
}