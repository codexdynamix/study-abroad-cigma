<?php
declare(strict_types=1);

$host = getenv('DB_HOST');
$name = getenv('DB_NAME');
$user = getenv('DB_USER');
$password = getenv('DB_PASSWORD');
if (!$host || !$name || !$user || $password === false) {
    fwrite(STDERR, "Database configuration is incomplete.\n");
    exit(1);
}

try {
    $pdo = new PDO(
        "mysql:host={$host};dbname={$name};charset=utf8mb4",
        $user,
        $password,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false],
    );
    $schema = file_get_contents(__DIR__ . '/../schema.sql');
    if ($schema === false) {
        throw new RuntimeException('Could not read schema.sql.');
    }

    $statements = preg_split('/;\s*(?:\R|$)/', $schema, -1, PREG_SPLIT_NO_EMPTY);
    if ($statements === false) {
        throw new RuntimeException('Could not parse schema.sql.');
    }

    foreach ($statements as $statement) {
        $statement = trim($statement);
        if ($statement !== '') {
            $pdo->exec($statement);
        }
    }
    fwrite(STDOUT, 'MySQL schema is ready (' . count($statements) . " statements).\n");
} catch (Throwable $error) {
    fwrite(STDERR, 'MySQL schema setup failed: ' . $error->getMessage() . "\n");
    exit(1);
}