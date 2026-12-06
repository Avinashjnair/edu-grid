<?php
/**
 * /api/admin/classes.php — ADMIN. Class sections (scoped to the active academic year by default).
 *   GET   ?academic_year_id=|all   list classes (+ subject, faculty, student count)
 *   POST  { name, department_id, subject_id, faculty_id?, academic_year_id? (default: active year) }
 *   PATCH { id, name?, faculty_id? }
 *   DELETE ?id=
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST', 'PATCH', 'DELETE']);
require_role('ADMIN');
$inst = institution_id();

function list_classes(string $inst, ?string $yearId): array
{
    $params = [$inst];
    $sql = "SELECT cs.id, cs.name, cs.academic_year_id, ay.name AS academic_year_name, ay.is_active AS year_is_active,
                cs.department_id, d.name AS department_name, cs.subject_id, s.name AS subject_name, s.code AS subject_code,
                cs.faculty_id, fu.name AS faculty_name,
                (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = cs.id) AS student_count
            FROM class_sections cs
            JOIN academic_years ay ON ay.id = cs.academic_year_id
            JOIN departments d ON d.id = cs.department_id
            JOIN subjects s ON s.id = cs.subject_id
            LEFT JOIN faculty_profiles fp ON fp.id = cs.faculty_id
            LEFT JOIN users fu ON fu.id = fp.user_id
            WHERE cs.institution_id = ?";
    if ($yearId !== null) {
        $sql .= " AND cs.academic_year_id = ?";
        $params[] = $yearId;
    }
    $rows = db_all($sql . " ORDER BY ay.start_date DESC, cs.name, s.name", $params);
    return array_map(static fn ($r) => cast_ints(cast_bools($r, ['year_is_active']), ['student_count']), $rows);
}

function assert_faculty(?string $facultyId, string $inst, Validator $v): void
{
    if ($facultyId && !db_val(
        "SELECT 1 FROM faculty_profiles fp JOIN users u ON u.id = fp.user_id WHERE fp.id = ? AND u.institution_id = ?",
        [$facultyId, $inst]
    )) {
        $v->addError('faculty_id', 'Faculty member not found');
    }
}

if ($method === 'GET') {
    $yearParam = query_param('academic_year_id');
    if ($yearParam === 'all') {
        $yearId = null;
    } elseif ($yearParam) {
        $yearId = $yearParam;
    } else {
        $active = active_academic_year($inst);
        if (!$active) {
            json_success(['items' => [], 'academic_year' => null]);
        }
        $yearId = $active['id'];
    }
    json_success(['items' => list_classes($inst, $yearId), 'academic_year_id' => $yearId]);
}

if ($method === 'POST') {
    $v = validator();
    $name = $v->string('name', true, 100);
    $deptId = $v->string('department_id', true, 36);
    $subjectId = $v->string('subject_id', true, 36);
    $facultyId = $v->string('faculty_id', false, 36);
    $yearId = $v->string('academic_year_id', false, 36);
    if (!$yearId) {
        $yearId = active_academic_year($inst)['id'] ?? null;
        if (!$yearId) {
            $v->addError('academic_year_id', 'Create and activate an academic year first');
        }
    } elseif (!db_val("SELECT 1 FROM academic_years WHERE id = ? AND institution_id = ?", [$yearId, $inst])) {
        $v->addError('academic_year_id', 'Academic year not found');
    }
    if ($deptId && !db_val("SELECT 1 FROM departments WHERE id = ? AND institution_id = ?", [$deptId, $inst])) {
        $v->addError('department_id', 'Department not found');
    }
    if ($subjectId && !db_val("SELECT 1 FROM subjects WHERE id = ? AND institution_id = ?", [$subjectId, $inst])) {
        $v->addError('subject_id', 'Subject not found');
    }
    assert_faculty($facultyId, $inst, $v);
    $v->check();

    $id = uuid_v4();
    db_exec(
        "INSERT INTO class_sections (id, institution_id, academic_year_id, department_id, subject_id, faculty_id, name) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [$id, $inst, $yearId, $deptId, $subjectId, $facultyId, $name]
    );
    $created = array_values(array_filter(list_classes($inst, $yearId), static fn ($c) => $c['id'] === $id))[0] ?? null;
    json_success(['class' => $created], 'Class created', 201);
}

if ($method === 'PATCH') {
    $v = validator();
    $id = $v->string('id', true, 36);
    $v->check();
    if (!find_class($id, $inst)) {
        json_not_found('Class not found');
    }
    $in = input();
    if (array_key_exists('name', $in)) {
        $name = $v->string('name', true, 100);
        $v->check();
        db_exec("UPDATE class_sections SET name = ? WHERE id = ? AND institution_id = ?", [$name, $id, $inst]);
    }
    if (array_key_exists('faculty_id', $in)) {
        $facultyId = $v->string('faculty_id', false, 36);
        assert_faculty($facultyId, $inst, $v);
        $v->check();
        db_exec("UPDATE class_sections SET faculty_id = ? WHERE id = ? AND institution_id = ?", [$facultyId, $id, $inst]);
    }
    json_success(['class' => find_class($id, $inst)], 'Class updated');
}

$id = (string) query_param('id', '');
$deleted = db_exec("DELETE FROM class_sections WHERE id = ? AND institution_id = ?", [$id, $inst]);
$deleted ? json_success(['id' => $id], 'Class deleted') : json_not_found('Class not found');
