<?php
/**
 * /api/admin/departments.php — ADMIN.
 *   GET            list departments (+ subject / student / faculty counts)
 *   POST           { name, code }
 *   DELETE ?id=    only when unused
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST', 'DELETE']);
require_role('ADMIN');
$inst = institution_id();

if ($method === 'GET') {
    $rows = db_all(
        "SELECT d.id, d.name, d.code,
            (SELECT COUNT(*) FROM subjects s WHERE s.department_id = d.id) AS subject_count,
            (SELECT COUNT(*) FROM student_profiles sp WHERE sp.department_id = d.id) AS student_count,
            (SELECT COUNT(*) FROM faculty_profiles fp WHERE fp.department_id = d.id) AS faculty_count
         FROM departments d WHERE d.institution_id = ? ORDER BY d.name",
        [$inst]
    );
    json_success(['items' => array_map(static fn ($r) => cast_ints($r, ['subject_count', 'student_count', 'faculty_count']), $rows)]);
}

if ($method === 'POST') {
    $v = validator();
    $name = $v->string('name');
    $code = strtoupper((string) $v->string('code', true, 50));
    $v->check();
    if (db_val("SELECT 1 FROM departments WHERE institution_id = ? AND code = ?", [$inst, $code])) {
        json_error('CONFLICT', 'Department code already exists', 409, ['code' => 'Already exists']);
    }
    $id = uuid_v4();
    db_exec("INSERT INTO departments (id, institution_id, name, code) VALUES (?, ?, ?, ?)", [$id, $inst, $name, $code]);
    json_success(['department' => ['id' => $id, 'name' => $name, 'code' => $code]], 'Department created', 201);
}

$id = (string) query_param('id', '');
$deleted = db_exec("DELETE FROM departments WHERE id = ? AND institution_id = ?", [$id, $inst]);
$deleted ? json_success(['id' => $id], 'Department deleted') : json_not_found('Department not found');
