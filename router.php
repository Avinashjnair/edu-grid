<?php
/**
 * Local development router for PHP's built-in server — mirrors the root .htaccess:
 *
 *   php -S localhost:8000 router.php
 *
 * NOT used on cPanel/Apache (where .htaccess does the same job).
 */
declare(strict_types=1);

$root = __DIR__;
$uri = rawurldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
$path = ltrim($uri, '/');

$mime = [
    'html' => 'text/html; charset=utf-8', 'css' => 'text/css; charset=utf-8', 'js' => 'text/javascript; charset=utf-8',
    'json' => 'application/json', 'svg' => 'image/svg+xml', 'png' => 'image/png', 'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg', 'webp' => 'image/webp', 'ico' => 'image/x-icon', 'woff2' => 'font/woff2',
    'txt' => 'text/plain; charset=utf-8', 'csv' => 'text/csv; charset=utf-8',
];

// Mirror the security headers from .htaccess (mod_headers) for every response.
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: same-origin');
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');

$sendFile = static function (string $file, int $status = 200) use ($mime): void {
    http_response_code($status);
    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    header('Content-Type: ' . ($mime[$ext] ?? 'application/octet-stream'));
    header('X-Content-Type-Options: nosniff');
    if ($ext === 'html') {
        header('Cache-Control: no-store');
    }
    readfile($file);
};

$runPhp = static function (string $file, array $query = []) use ($root): void {
    $_GET = array_merge($_GET, $query);
    $_SERVER['SCRIPT_NAME'] = '/' . ltrim(str_replace('\\', '/', substr($file, strlen($root))), '/');
    $_SERVER['SCRIPT_FILENAME'] = $file;
    chdir(dirname($file));
    require $file;
};

$error = static function (int $code) use ($root, $sendFile): void {
    $sendFile("{$root}/public/errors/{$code}.html", $code);
};

// ── Block sensitive paths (403) ──
if (
    preg_match('#^(config|includes|database|tests|node_modules|uploads|docs)(/|$)#i', $path)
    || preg_match('#(^|/)\.(?!well-known/)#', $path)
    || preg_match('#^(router\.php|package(-lock)?\.json|tailwind\.config\.js|[^/]+\.(sql|sqlite3?|db|log|md|ini|lock|sh))$#i', $path)
    || preg_match('#^public/dashboard/#', $path)
) {
    $error(403);
    return true;
}

// ── API ──
if (preg_match('#^api/exams/([^/]+)/marks/?$#', $path, $m)) {
    $runPhp("{$root}/api/faculty/marks.php", ['exam_id' => $m[1]]);
    return true;
}
if (str_starts_with($path, 'api/')) {
    $candidate = "{$root}/" . rtrim($path, '/');
    if (is_file($candidate) && str_ends_with($candidate, '.php')) {
        $runPhp($candidate);
    } elseif (is_file($candidate . '.php')) {
        $runPhp($candidate . '.php');
    } else {
        $runPhp("{$root}/api/_notfound.php");
    }
    return true;
}

// ── Dashboards (server-side guard) ──
if (preg_match('#^dashboard/([a-z]+)(\.html)?/?$#', $path, $m)) {
    $runPhp("{$root}/public/page.php", ['p' => $m[1]]);
    return true;
}

// ── Frontend (public/) ──
if ($path === '') {
    $path = 'index.html';
} elseif ($path === 'login' || $path === 'login/') {
    $path = 'login.html';
}
if (str_starts_with($path, 'public/')) {
    $path = substr($path, 7);
}
$file = realpath("{$root}/public/{$path}");
if ($file && str_starts_with($file, realpath("{$root}/public")) && is_file($file)) {
    if (str_ends_with($file, '.php')) {
        $runPhp($file);
    } else {
        $sendFile($file);
    }
    return true;
}

$error(404);
return true;
