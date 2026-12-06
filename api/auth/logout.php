<?php
/**
 * POST /api/auth/logout.php — destroys the PHP session, or revokes the Bearer token.
 * Idempotent: calling it while already logged out still returns 200.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

allow_methods(['POST']);

$ctx = auth_context();
if ($ctx) {
    require_auth(); // CSRF check for cookie sessions
    if ($ctx['via'] === 'token') {
        db_exec("DELETE FROM api_tokens WHERE id = ?", [$ctx['token_id']]);
    }
}
if (session_status() === PHP_SESSION_ACTIVE) {
    destroy_session();
}

json_success(['redirect' => '/login.html'], 'Logged out');
