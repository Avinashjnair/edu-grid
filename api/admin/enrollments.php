<?php
/**
 * /api/admin/enrollments.php — ADMIN. Enroll students into class sections.
 *   GET    ?class_id=                         students enrolled in the class
 *   POST   { class_id, student_ids[] }        (active academic year classes only)
 *   DELETE ?class_id=&student_id=
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST', 'DELETE']);
require_role('ADMIN');
$inst = institution_id();

$classId = (string) ($method === 'POST' ? (input()['class_id'] ?? '') : query_param('class_id', ''));
if ($classId === '') {
    json_validation_error(['class_id' => 'This field is required']);
}
$class = find_class($classId, $inst);
if (!$class) {
    json_not_found('Class not found');
}

if ($method === 'GET') {
    $rows = db_all(
        "SELECT sp.id AS student_id, u.name, u.email, sp.enrollment_number, sp.batch, e.enrolled_at
         FROM enrollments e JOIN student_profiles sp ON sp.id = e.student_id JOIN users u ON u.id = sp.user_id
         WHERE e.class_id = ? AND u.institution_id = ? ORDER BY u.name",
        [$classId, $inst]
    );
    json_success(['class' => $class, 'items' => $rows]);
}

if ($method === 'POST') {
    if (!$class['year_is_active']) {
        json_forbidden('Past academic years are read-only', 'YEAR_READ_ONLY');
    }
    $v = validator();
    $ids = $v->idList('student_ids');
    $v->check();
    $valid = array_column(db_all(
        "SELECT sp.id FROM student_profiles sp JOIN users u ON u.id = sp.user_id
         WHERE u.institution_id = ? AND sp.id IN (" . placeholders($ids) . ")",
        array_merge([$inst], $ids)
    ), 'id');
    if (count($valid) !== count($ids)) {
        json_validation_error(['student_ids' => 'One or more students were not found']);
    }
    $added = with_transaction(function () use ($ids, $classId) {
        $n = 0;
        foreach ($ids as $sid) {
            if (!db_val("SELECT 1 FROM enrollments WHERE student_id = ? AND class_id = ?", [$sid, $classId])) {
                db_exec("INSERT INTO enrollments (id, student_id, class_id) VALUES (?, ?, ?)", [uuid_v4(), $sid, $classId]);
                $n++;
            }
        }
        return $n;
    });
    json_success(['added' => $added], "{$added} student(s) enrolled", 201);
}

$studentId = (string) query_param('student_id', '');
$deleted = db_exec("DELETE FROM enrollments WHERE class_id = ? AND student_id = ?", [$classId, $studentId]);
$deleted ? json_success(['class_id' => $classId, 'student_id' => $studentId], 'Enrollment removed') : json_not_found('Enrollment not found');
