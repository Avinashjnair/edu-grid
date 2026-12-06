<?php
/**
 * POST /api/auth/login.php
 * Body: { email, password, client?: "web" | "mobile" }
 *  - web:    starts a PHP session (session_regenerate_id) → { user, redirect }
 *  - mobile: issues a Bearer token stored as SHA-256 in api_tokens → { token, expires_at, user }
 * Rate limited: max LOGIN_MAX_ATTEMPTS failures per IP+email per LOGIN_WINDOW_MINUTES → 429.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

allow_methods(['POST']);

$v = validator();
$email = $v->email('email');
$password = $v->string('password', true, 255, 1);
$v->check();

$client = strtolower((string) (input()['client'] ?? 'web'));
$ip = substr((string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown'), 0, 45);
$windowMinutes = (int) app_config('LOGIN_WINDOW_MINUTES', 15);
$maxAttempts = (int) app_config('LOGIN_MAX_ATTEMPTS', 5);
$windowStart = date('Y-m-d H:i:s', time() - $windowMinutes * 60);

// Housekeeping: drop attempts older than the window.
db_exec("DELETE FROM login_attempts WHERE attempted_at < ?", [$windowStart]);

$failures = (int) db_val(
    "SELECT COUNT(*) FROM login_attempts WHERE ip_address = ? AND email = ? AND attempted_at >= ?",
    [$ip, $email, $windowStart]
);
if ($failures >= $maxAttempts) {
    header('Retry-After: ' . ($windowMinutes * 60));
    json_error('TOO_MANY_REQUESTS', "Too many failed login attempts. Please try again in {$windowMinutes} minutes.", 429);
}

$user = db_one(
    "SELECT id, institution_id, email, name, role, avatar_url, must_change_password, password_hash
     FROM users WHERE email = ?",
    [$email]
);

// Always run a bcrypt verification to keep timing uniform for unknown emails.
$hash = $user['password_hash'] ?? '$2y$12$abcdefghijklmnopqrstuuJ6v1n0kq1mI2Wm2wq7o0b3y5u0Gk3Hy';
$ok = password_verify($password, $hash) && $user !== null;

if (!$ok) {
    db_exec(
        "INSERT INTO login_attempts (id, ip_address, email, attempted_at) VALUES (?, ?, ?, ?)",
        [uuid_v4(), $ip, $email, date('Y-m-d H:i:s')]
    );
    json_error('INVALID_CREDENTIALS', 'Invalid email or password', 401);
}

db_exec("DELETE FROM login_attempts WHERE ip_address = ? AND email = ?", [$ip, $email]);

if (password_needs_rehash($user['password_hash'], PASSWORD_BCRYPT)) {
    db_exec("UPDATE users SET password_hash = ? WHERE id = ?", [password_hash($password, PASSWORD_BCRYPT), $user['id']]);
}

$user = cast_bools($user, ['must_change_password']);
$institution = $user['institution_id'] ? load_institution($user['institution_id']) : null;

if ($client === 'mobile') {
    // Mobile App API access is an Enterprise feature (README pricing tiers).
    if ($institution && $institution['plan_tier'] !== 'ENTERPRISE') {
        json_error('PLAN_UPGRADE_REQUIRED', 'Mobile app access requires the Enterprise plan', 403);
    }
    [$token, $expires] = issue_api_token($user['id']);
    json_success([
        'token'      => $token,
        'token_type' => 'Bearer',
        'expires_at' => $expires,
        'user'       => public_user($user),
        'institution' => $institution ? ['id' => $institution['id'], 'name' => $institution['name']] : null,
    ], 'Login successful');
}

login_session($user);

json_success([
    'user'                 => public_user($user),
    'redirect'             => dashboard_for_role($user['role']),
    'must_change_password' => $user['must_change_password'],
], 'Login successful');
