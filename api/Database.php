<?php
declare(strict_types=1);

namespace Cigma;

use PDO;
use PDOException;
use RuntimeException;

final class Database
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }

        $host = envValue('MYSQL_HOST', '127.0.0.1');
        $port = envValue('MYSQL_PORT', '3306');
        $dbname = envValue('MYSQL_DATABASE', 'study_abroad_cigma');
        $user = envValue('MYSQL_USER', 'root');
        $pass = envValue('MYSQL_PASSWORD', '');
        $charset = envValue('MYSQL_CHARSET', 'utf8mb4');
        $socket = envValue('MYSQL_SOCKET', '');

        $dsn = $socket !== ''
            ? sprintf('mysql:unix_socket=%s;dbname=%s;charset=%s', $socket, $dbname, $charset)
            : sprintf('mysql:host=%s;port=%s;dbname=%s;charset=%s', $host, $port, $dbname, $charset);

        try {
            $pdo = new PDO($dsn, $user, $pass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::MYSQL_ATTR_INIT_COMMAND => "SET time_zone = '+00:00'",
            ]);
        } catch (PDOException $e) {
            throw new RuntimeException('Unable to connect to MySQL database.', 500, $e);
        }

        self::$pdo = $pdo;
        return self::$pdo;
    }
}
