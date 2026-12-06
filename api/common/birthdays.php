<?php
/**
 * GET /api/common/birthdays.php — Birthday Spotlight (LLD §6.5).
 * Today's student & faculty birthdays for the caller's institution ONLY (names + role, no PII),
 * and whether today is the caller's own birthday ("Happy Birthday!" card).
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

allow_methods(['GET']);
$ctx = require_auth();
$inst = institution_id();
$md = date('m-d');

// SUBSTR on the ISO date works identically on MySQL DATE and SQLite TEXT.
$people = db_all(
    "SELECT u.id AS user_id, u.name, 'STUDENT' AS role FROM student_profiles sp JOIN users u ON u.id = sp.user_id
     WHERE u.institution_id = ? AND sp.date_of_birth IS NOT NULL AND SUBSTR(sp.date_of_birth, 6, 5) = ?
     UNION ALL
     SELECT u.id AS user_id, u.name, 'FACULTY' AS role FROM faculty_profiles fp JOIN users u ON u.id = fp.user_id
     WHERE u.institution_id = ? AND fp.date_of_birth IS NOT NULL AND SUBSTR(fp.date_of_birth, 6, 5) = ?
     ORDER BY name",
    [$inst, $md, $inst, $md]
);

$isMine = false;
foreach ($people as $p) {
    if ($p['user_id'] === $ctx['id']) {
        $isMine = true;
    }
}

json_success([
    'date'           => today(),
    'is_my_birthday' => $isMine,
    'people'         => array_map(static fn ($p) => ['name' => $p['name'], 'role' => $p['role'], 'is_me' => $p['user_id'] === $ctx['id']], $people),
]);
