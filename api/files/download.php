<?php
/**
 * GET /api/files/download.php?path=<institution_id>/<subdir>/<file>
 * Serves protected uploads (LLD §8.3.3): requires an authenticated user of the SAME institution.
 * Direct /uploads/* URLs are blocked by .htaccess.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

allow_methods(['GET']);
require_auth();
$inst = institution_id();

$rel = (string) query_param('path', '');
if (!preg_match('#^[0-9a-f-]{36}/[a-z_-]+/[0-9a-f-]{36}\.(pdf|png|jpg|webp)$#', $rel)) {
    json_not_found('File not found');
}
if (!str_starts_with($rel, $inst . '/')) {
    json_forbidden('You do not have access to this file');
}

$base = realpath((string) app_config('UPLOAD_DIR'));
$abs = $base ? realpath($base . DIRECTORY_SEPARATOR . $rel) : false;
if (!$abs || !str_starts_with($abs, $base) || !is_file($abs)) {
    json_not_found('File not found');
}

$mime = (new finfo(FILEINFO_MIME_TYPE))->file($abs) ?: 'application/octet-stream';
header('Content-Type: ' . $mime);
header('Content-Length: ' . filesize($abs));
header('Content-Disposition: inline; filename="' . basename($abs) . '"');
header('Cache-Control: private, max-age=300');
header('X-Content-Type-Options: nosniff');
readfile($abs);
