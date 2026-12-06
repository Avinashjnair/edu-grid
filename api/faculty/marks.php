<?php
/**
 * /api/faculty/marks.php — FACULTY (LLD §6.4). Also reachable as /api/exams/{id}/marks.
 *   GET                 exams of the faculty's classes (all years)
 *   GET  ?exam_id=      exam + enrolled students with their marks
 *   POST { exam_id, marks: [{ student_id, marks_obtained }] }    (or single { exam_id, student_id, marks_obtained })
 *
 * Validation: exam.class.faculty_id === current faculty (else 403) AND 0 <= marks_obtained <= exam.max_marks
 * (else 400 — nothing is saved if any entry is invalid). Past academic years are read-only.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST']);
$faculty = current_faculty();
$inst = institution_id();

function load_exam(string $examId, string $inst): ?array
{
    $row = db_one(
        "SELECT ex.id, ex.class_id, ex.name, ex.exam_date, ex.max_marks, cs.faculty_id, cs.name AS class_name,
                s.name AS subject_name, ay.is_active AS year_is_active, ay.name AS academic_year_name
         FROM exams ex
         JOIN class_sections cs ON cs.id = ex.class_id
         JOIN subjects s ON s.id = cs.subject_id
         JOIN academic_years ay ON ay.id = cs.academic_year_id
         WHERE ex.id = ? AND cs.institution_id = ?",
        [$examId, $inst]
    );
    return $row ? cast_bools(cast_ints($row, ['max_marks']), ['year_is_active']) : null;
}

$in = $method === 'POST' ? input() : $_GET;
$examId = trim((string) ($in['exam_id'] ?? ''));

if ($method === 'GET' && $examId === '') {
    $rows = db_all(
        "SELECT ex.id, ex.name, ex.exam_date, ex.max_marks, cs.id AS class_id, cs.name AS class_name, s.name AS subject_name,
                ay.name AS academic_year_name, ay.is_active AS year_is_active,
                (SELECT COUNT(*) FROM marks m WHERE m.exam_id = ex.id) AS marks_entered,
                (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = cs.id) AS student_count
         FROM exams ex
         JOIN class_sections cs ON cs.id = ex.class_id
         JOIN subjects s ON s.id = cs.subject_id
         JOIN academic_years ay ON ay.id = cs.academic_year_id
         WHERE cs.faculty_id = ? AND cs.institution_id = ?
         ORDER BY ay.is_active DESC, ex.exam_date DESC",
        [$faculty['id'], $inst]
    );
    json_success(['items' => array_map(static fn ($r) => cast_bools(cast_ints($r, ['max_marks', 'marks_entered', 'student_count']), ['year_is_active']), $rows)]);
}

if ($examId === '') {
    json_validation_error(['exam_id' => 'This field is required']);
}
$exam = load_exam($examId, $inst);
if (!$exam) {
    json_not_found('Exam not found');
}
if ($exam['faculty_id'] !== $faculty['id']) {
    json_forbidden('You can only enter marks for exams of your own classes');
}

if ($method === 'GET') {
    $students = db_all(
        "SELECT sp.id AS student_id, u.name, sp.enrollment_number, m.marks_obtained
         FROM enrollments e
         JOIN student_profiles sp ON sp.id = e.student_id
         JOIN users u ON u.id = sp.user_id
         LEFT JOIN marks m ON m.student_id = sp.id AND m.exam_id = ?
         WHERE e.class_id = ? ORDER BY u.name",
        [$examId, $exam['class_id']]
    );
    $students = array_map(static fn ($s) => cast_floats($s, ['marks_obtained']), $students);
    unset($exam['faculty_id']);
    $exam['read_only'] = !$exam['year_is_active'];
    json_success(['exam' => $exam, 'students' => $students]);
}

// POST
if (!$exam['year_is_active']) {
    json_forbidden('Past academic years are read-only', 'YEAR_READ_ONLY');
}
$entries = $in['marks'] ?? null;
if ($entries === null && array_key_exists('student_id', $in)) {
    $entries = [['student_id' => $in['student_id'], 'marks_obtained' => $in['marks_obtained'] ?? null]];
}
if (!is_array($entries) || !$entries) {
    json_validation_error(['marks' => 'Provide at least one marks entry']);
}

$enrolled = array_flip(array_column(db_all("SELECT student_id FROM enrollments WHERE class_id = ?", [$exam['class_id']]), 'student_id'));
$errors = [];
$clean = [];
foreach ($entries as $i => $e) {
    $sid = is_array($e) ? (string) ($e['student_id'] ?? '') : '';
    $val = is_array($e) ? ($e['marks_obtained'] ?? null) : null;
    if (!isset($enrolled[$sid])) {
        $errors["marks.{$i}.student_id"] = 'Student is not enrolled in this class';
        continue;
    }
    if ($val === null || $val === '' || is_bool($val) || !is_numeric($val)) {
        $errors["marks.{$i}.marks_obtained"] = 'Marks must be a number';
        continue;
    }
    $num = round((float) $val, 2);
    if ($num < 0 || $num > $exam['max_marks']) {
        $errors["marks.{$i}.marks_obtained"] = "Marks must be between 0 and {$exam['max_marks']}";
        continue;
    }
    $clean[$sid] = $num;
}
if ($errors) {
    json_validation_error($errors, "Marks must be between 0 and {$exam['max_marks']}. Nothing was saved.");
}

with_transaction(function () use ($clean, $examId) {
    foreach ($clean as $sid => $num) {
        $existing = db_val("SELECT id FROM marks WHERE exam_id = ? AND student_id = ?", [$examId, $sid]);
        if ($existing) {
            db_exec("UPDATE marks SET marks_obtained = ? WHERE id = ?", [$num, $existing]);
        } else {
            db_exec("INSERT INTO marks (id, exam_id, student_id, marks_obtained) VALUES (?, ?, ?, ?)", [uuid_v4(), $examId, $sid, $num]);
        }
    }
});

json_success(['exam_id' => $examId, 'saved' => count($clean)], 'Marks saved successfully');
