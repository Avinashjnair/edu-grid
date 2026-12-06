<?php
/**
 * POST /api/auth/change-password.php
 * Body: { current_password, new_password }
 * Clears must_change_password (CSV-imported / admin-created accounts, LLD §8.2.3).
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

allow_methods(['POST']);
$ctx = require_auth();

$v = validator();
$current = $v->string('current_password', true, 255, 1);
$new = $v->string('new_password', true, 128, 8);
if ($new !== null && $current !== null && hash_equals($current, $new)) {
    $v->addError('new_password', 'New password must be different from the current password');
}
if ($new !== null && (!preg_match('/[A-Za-z]/', $new) || !preg_match('/\d/', $new))) {
    $v->addError('new_password', 'Password must contain at least one letter and one number');
}
$v->check();

$hash = (string) db_val("SELECT password_hash FROM users WHERE id = ?", [$ctx['id']]);
if (!password_verify($current, $hash)) {
    json_validation_error(['current_password' => 'Current password is incorrect']);
}

db_exec(
    "UPDATE users SET password_hash = ?, must_change_password = ? WHERE id = ?",
    [password_hash($new, PASSWORD_BCRYPT), 0, $ctx['id']]
);

if ($ctx['via'] === 'session') {
    session_regenerate_id(true);
}

json_success(['must_change_password' => false], 'Password updated successfully');
