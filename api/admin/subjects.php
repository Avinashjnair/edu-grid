<?php
/**
 * /api/admin/subjects.php — ADMIN.
 *   GET   ?department_id=     list subjects
 *   POST  { department_id, name, code, credits? }
 *   DELETE ?id=               only when unused
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST', 'DELETE']);
require_role('ADMIN');
$inst = institution_id();

if ($method === 'GET') {
    $params = [$inst];
    $sql = "SELECT s.id, s.name, s.code, s.credits, s.department_id, d.name AS department_name
            FROM subjects s JOIN departments d ON d.id = s.department_id
            WHERE s.institution_id = ?";
    if ($dept = query_param('department_id')) {
        $sql .= " AND s.department_id = ?";
        $params[] = $dept;
    }
    $rows = db_all($sql . " ORDER BY s.name", $params);
    json_success(['items' => array_map(static fn ($r) => cast_ints($r, ['credits']), $rows)]);
}

if ($method === 'POST') {
    $v = validator();
    $deptId = $v->string('department_id', true, 36);
    $name = $v->string('name');
    $code = strtoupper((string) $v->string('code', true, 50));
    $credits = $v->int('credits', false, 0, 50, 3);
    if ($deptId && !db_val("SELECT 1 FROM departments WHERE id = ? AND institution_id = ?", [$deptId, $inst])) {
        $v->addError('department_id', 'Department not found');
    }
    $v->check();
    if (db_val("SELECT 1 FROM subjects WHERE institution_id = ? AND code = ?", [$inst, $code])) {
        json_error('CONFLICT', 'Subject code already exists', 409, ['code' => 'Already exists']);
    }
    $id = uuid_v4();
    db_exec(
        "INSERT INTO subjects (id, institution_id, department_id, name, code, credits) VALUES (?, ?, ?, ?, ?, ?)",
        [$id, $inst, $deptId, $name, $code, $credits]
    );
    json_success(['subject' => ['id' => $id, 'department_id' => $deptId, 'name' => $name, 'code' => $code, 'credits' => $credits]], 'Subject created', 201);
}

$id = (string) query_param('id', '');
$deleted = db_exec("DELETE FROM subjects WHERE id = ? AND institution_id = ?", [$id, $inst]);
$deleted ? json_success(['id' => $id], 'Subject deleted') : json_not_found('Subject not found');
