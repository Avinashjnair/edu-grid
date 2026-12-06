<?php
/**
 * Standardized JSON response envelope (LLD §7).
 *
 *   success: { "success": true,  "message": "...", "data": {...} }
 *   error:   { "success": false, "error": { "code": "...", "message": "..." } }
 */
declare(strict_types=1);

function json_response(int $status, array $payload): never
{
    if (!headers_sent()) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
    }
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function json_success($data = null, string $message = 'OK', int $status = 200): never
{
    json_response($status, [
        'success' => true,
        'message' => $message,
        'data'    => $data ?? new stdClass(),
    ]);
}

/**
 * @param array<string,string> $details Optional field-level validation errors.
 */
function json_error(string $code, string $message, int $status = 400, array $details = []): never
{
    $error = ['code' => $code, 'message' => $message];
    if ($details) {
        $error['details'] = $details;
    }
    json_response($status, ['success' => false, 'error' => $error]);
}

function json_validation_error(array $details, string $message = 'Validation failed'): never
{
    json_error('VALIDATION_ERROR', $message, 400, $details);
}

function json_not_found(string $message = 'Resource not found'): never
{
    json_error('NOT_FOUND', $message, 404);
}

function json_forbidden(string $message = 'You do not have permission to perform this action', string $code = 'FORBIDDEN'): never
{
    json_error($code, $message, 403);
}
