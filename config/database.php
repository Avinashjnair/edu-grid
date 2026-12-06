<?php
/**
 * PDO singleton connection (MySQL / SQLite) + config loader.
 */
declare(strict_types=1);

/**
 * Read a configuration value from config/env.php (falls back to env.example.php,
 * which reads EDUGRID_* environment variables).
 */
function app_config(?string $key = null, $default = null)
{
    static $cfg = null;
    if ($cfg === null) {
        $file = __DIR__ . '/env.php';
        if (!is_file($file)) {
            $file = __DIR__ . '/env.example.php';
        }
        $cfg = require $file;
    }
    if ($key === null) {
        return $cfg;
    }
    return array_key_exists($key, $cfg) ? $cfg[$key] : $default;
}

final class Database
{
    private static ?PDO $pdo = null;

    public static function get(): PDO
    {
        if (self::$pdo !== null) {
            return self::$pdo;
        }

        $options = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ];

        if (self::driver() === 'sqlite') {
            $path = self::sqlitePath();
            $pdo = new PDO('sqlite:' . $path, null, null, $options);
            $pdo->exec('PRAGMA foreign_keys = ON');
            $pdo->exec('PRAGMA busy_timeout = 5000');
            $pdo->exec('PRAGMA journal_mode = WAL');
        } else {
            $dsn = sprintf(
                'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
                app_config('DB_HOST'),
                (int) app_config('DB_PORT', 3306),
                app_config('DB_NAME')
            );
            $pdo = new PDO($dsn, (string) app_config('DB_USER'), (string) app_config('DB_PASS'), $options);
            // Keep MySQL CURDATE()/NOW() in step with PHP's configured timezone.
            $pdo->exec("SET time_zone = '" . date('P') . "'");
        }

        return self::$pdo = $pdo;
    }

    /** SQLite file path; relative paths are resolved against the project root. */
    public static function sqlitePath(): string
    {
        $path = (string) app_config('DB_SQLITE_PATH');
        if (!preg_match('#^([A-Za-z]:[\\\\/]|[\\\\/])#', $path)) {
            $path = dirname(__DIR__) . DIRECTORY_SEPARATOR . $path;
        }
        return $path;
    }

    public static function driver(): string
    {
        return strtolower((string) app_config('DB_DRIVER', 'mysql')) === 'sqlite' ? 'sqlite' : 'mysql';
    }
}

function db(): PDO
{
    return Database::get();
}
