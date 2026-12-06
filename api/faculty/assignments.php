<?php
/**
 * /api/faculty/assignments.php — FACULTY, Assignments module (is_assignments_enabled).
 *   GET                 assignments for own classes
 *   POST multipart      class_id, title, description?, due_date, file? (PDF/PNG/JPG/WEBP ≤ 5 MB)
 *   DELETE ?id=
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST', 'DELETE']);
require_module_access('assignments', ['FACULTY']);
$faculty = current_faculty();
$inst = institution_id();

if ($method === 'GET') {
    $rows = db_all(
        "SELECT a.id, a.class_id, a.title, a.description, a.due_date, a.file_url, cs.name AS class_name, s.name AS subject_name,
                ay.is_active AS year_is_active
         FROM assignments a
         JOIN class_sections cs ON cs.id = a.class_id
         JOIN subjects s ON s.id = cs.subject_id
         JOIN academic_years ay ON ay.id = cs.academic_year_id
         WHERE cs.faculty_id = ? AND cs.institution_id = ?
         ORDER BY a.due_date DESC",
        [$faculty['id'], $inst]
    );
    $rows = array_map(static function ($r) {
        $r = cast_bools($r, ['year_is_active']);
        $r['file_url'] = upload_url($r['file_url']);
        return $r;
    }, $rows);
    json_success(['items' => $rows]);
}

if ($method === 'POST') {
    $v = validator();
    $classId = $v->string('class_id', true, 36);
    $title = $v->string('title');
    $description = $v->string('description', false, 5000);
    $due = $v->datetime('due_date');
    $v->check();
    $class = find_class($classId, $inst);
    if (!$class) {
        json_not_found('Class not found');
    }
    if ($class['faculty_id'] !== $faculty['id']) {
        json_forbidden('You can only post assignments to your own classes');
    }
    if (!$class['year_is_active']) {
        json_forbidden('Past academic years are read-only', 'YEAR_READ_ONLY');
    }
    $fileRel = null;
    if (!empty($_FILES['file']) && ($_FILES['file']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        $fileRel = store_upload($_FILES['file'], $inst, 'assignments');
    }
    $id = uuid_v4();
    db_exec(
        "INSERT INTO assignments (id, class_id, title, description, due_date, file_url) VALUES (?, ?, ?, ?, ?, ?)",
        [$id, $classId, $title, $description, $due, $fileRel]
    );
    json_success(['assignment' => [
        'id' => $id, 'class_id' => $classId, 'title' => $title, 'description' => $description,
        'due_date' => $due, 'file_url' => upload_url($fileRel),
    ]], 'Assignment posted', 201);
}

// DELETE
$id = (string) query_param('id', '');
$row = db_one(
    "SELECT a.id, a.file_url FROM assignments a JOIN class_sections cs ON cs.id = a.class_id
     WHERE a.id = ? AND cs.faculty_id = ? AND cs.institution_id = ?",
    [$id, $faculty['id'], $inst]
);
if (!$row) {
    json_not_found('Assignment not found');
}
db_exec("DELETE FROM assignments WHERE id = ?", [$id]);
if ($row['file_url']) {
    $abs = rtrim((string) app_config('UPLOAD_DIR'), '/\\') . '/' . $row['file_url'];
    if (is_file($abs)) {
        unlink($abs);
    }
}
json_success(['id' => $id], 'Assignment deleted');
