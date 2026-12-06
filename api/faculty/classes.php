<?php
/**
 * GET /api/faculty/classes.php — FACULTY. Own active-year classes, weekly timetable and
 * low-attendance students (<75%, Growth+) across those classes.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

allow_methods(['GET']);
$faculty = current_faculty();
$inst = institution_id();
$active = active_academic_year($inst);

$classes = $active ? db_all(
    "SELECT cs.id, cs.name, s.name AS subject_name, s.code AS subject_code, d.name AS department_name,
            (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = cs.id) AS student_count
     FROM class_sections cs JOIN subjects s ON s.id = cs.subject_id JOIN departments d ON d.id = cs.department_id
     WHERE cs.faculty_id = ? AND cs.institution_id = ? AND cs.academic_year_id = ?
     ORDER BY cs.name, s.name",
    [$faculty['id'], $inst, $active['id']]
) : [];
$classes = array_map(static fn ($c) => cast_ints($c, ['student_count']), $classes);
$classIds = array_column($classes, 'id');

$timetable = $classIds ? db_all(
    "SELECT sc.id, sc.class_id, sc.day_of_week, sc.start_time, sc.end_time, sc.room, cs.name AS class_name, s.name AS subject_name
     FROM schedules sc JOIN class_sections cs ON cs.id = sc.class_id JOIN subjects s ON s.id = cs.subject_id
     WHERE sc.class_id IN (" . placeholders($classIds) . ")
     ORDER BY CASE sc.day_of_week WHEN 'MONDAY' THEN 1 WHEN 'TUESDAY' THEN 2 WHEN 'WEDNESDAY' THEN 3
              WHEN 'THURSDAY' THEN 4 WHEN 'FRIDAY' THEN 5 ELSE 6 END, sc.start_time",
    $classIds
) : [];

$low = [];
if ($classIds && tier_at_least('GROWTH')) {
    $rows = db_all(
        "SELECT a.student_id, a.class_id, a.status, COUNT(*) AS c, u.name, sp.enrollment_number
         FROM attendance a JOIN student_profiles sp ON sp.id = a.student_id JOIN users u ON u.id = sp.user_id
         WHERE a.class_id IN (" . placeholders($classIds) . ")
         GROUP BY a.student_id, a.class_id, a.status, u.name, sp.enrollment_number",
        $classIds
    );
    $by = [];
    foreach ($rows as $r) {
        $k = $r['student_id'] . '|' . $r['class_id'];
        $by[$k] ??= ['student_id' => $r['student_id'], 'class_id' => $r['class_id'], 'name' => $r['name'], 'enrollment_number' => $r['enrollment_number'], 'counts' => []];
        $by[$k]['counts'][$r['status']] = (int) $r['c'];
    }
    $classNames = array_column(array_map(static fn ($c) => ['id' => $c['id'], 'label' => "{$c['name']} · {$c['subject_name']}"], $classes), 'label', 'id');
    foreach ($by as $s) {
        $sum = attendance_summary($s['counts']);
        if ($sum['is_low']) {
            $low[] = ['student_id' => $s['student_id'], 'name' => $s['name'], 'enrollment_number' => $s['enrollment_number'],
                      'class_id' => $s['class_id'], 'class_label' => $classNames[$s['class_id']] ?? '', 'percentage' => $sum['percentage']];
        }
    }
    usort($low, static fn ($a, $b) => $a['percentage'] <=> $b['percentage']);
}

json_success([
    'academic_year'  => $active,
    'classes'        => $classes,
    'timetable'      => $timetable,
    'low_attendance' => $low,
]);
