<?php
/**
 * GET /api/parent/children.php — PARENT. Linked children's attendance, results, timetable,
 * library dues, transport and hostel.   ?student_id= returns a single child.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';
require_once __DIR__ . '/../../includes/student_data.php';

allow_methods(['GET']);
$ctx = require_role('PARENT');
$institution = current_institution();

$children = db_all(
    "SELECT sp.id, u.name, sp.enrollment_number
     FROM parent_profiles pp
     JOIN student_profiles sp ON sp.parent_id = pp.id
     JOIN users u ON u.id = sp.user_id
     WHERE pp.user_id = ? AND u.institution_id = ?
     ORDER BY u.name",
    [$ctx['id'], $institution['id']]
);

$only = query_param('student_id');
if ($only) {
    $children = array_values(array_filter($children, static fn ($c) => $c['id'] === $only));
    if (!$children) {
        json_forbidden('This student is not linked to your account');
    }
}

$items = array_map(static fn ($c) => student_overview($c['id'], $institution), $children);

json_success([
    'children' => array_map(static fn ($c) => ['id' => $c['id'], 'name' => $c['name'], 'enrollment_number' => $c['enrollment_number']], $children),
    'items'    => $items,
]);
