<?php
/**
 * GET /api/admin/dashboard.php — ADMIN overview: counts, active year, low-attendance list, upcoming exams.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

allow_methods(['GET']);
require_role('ADMIN');
$inst = institution_id();
$institution = current_institution();
$active = active_academic_year($inst);

$counts = [];
foreach (db_all("SELECT role, COUNT(*) AS c FROM users WHERE institution_id = ? GROUP BY role", [$inst]) as $r) {
    $counts[$r['role']] = (int) $r['c'];
}
$classCount = $active ? (int) db_val("SELECT COUNT(*) FROM class_sections WHERE academic_year_id = ?", [$active['id']]) : 0;

$lowAttendance = [];
if ($active && tier_at_least('GROWTH')) {
    $rows = db_all(
        "SELECT sp.id AS student_id, u.name, sp.enrollment_number, a.status, COUNT(*) AS c
         FROM attendance a
         JOIN class_sections cs ON cs.id = a.class_id
         JOIN student_profiles sp ON sp.id = a.student_id
         JOIN users u ON u.id = sp.user_id
         WHERE cs.institution_id = ? AND cs.academic_year_id = ?
         GROUP BY sp.id, u.name, sp.enrollment_number, a.status",
        [$inst, $active['id']]
    );
    $by = [];
    foreach ($rows as $r) {
        $by[$r['student_id']] ??= ['student_id' => $r['student_id'], 'name' => $r['name'], 'enrollment_number' => $r['enrollment_number'], 'counts' => []];
        $by[$r['student_id']]['counts'][$r['status']] = (int) $r['c'];
    }
    foreach ($by as $s) {
        $sum = attendance_summary($s['counts']);
        if ($sum['is_low']) {
            $lowAttendance[] = ['student_id' => $s['student_id'], 'name' => $s['name'], 'enrollment_number' => $s['enrollment_number'], 'percentage' => $sum['percentage']];
        }
    }
    usort($lowAttendance, static fn ($a, $b) => $a['percentage'] <=> $b['percentage']);
}

$upcoming = $active ? db_all(
    "SELECT ex.id, ex.name, ex.exam_date, ex.max_marks, cs.name AS class_name, s.name AS subject_name
     FROM exams ex JOIN class_sections cs ON cs.id = ex.class_id JOIN subjects s ON s.id = cs.subject_id
     WHERE cs.institution_id = ? AND cs.academic_year_id = ? AND ex.exam_date >= ?
     ORDER BY ex.exam_date LIMIT 5",
    [$inst, $active['id'], today()]
) : [];
foreach ($upcoming as &$u) {
    $u['days_left'] = days_until($u['exam_date']);
    $u['max_marks'] = (int) $u['max_marks'];
}
unset($u);

json_success([
    'institution'   => ['name' => $institution['name'], 'plan_tier' => $institution['plan_tier']],
    'academic_year' => $active,
    'counts'        => [
        'students' => $counts['STUDENT'] ?? 0,
        'faculty'  => $counts['FACULTY'] ?? 0,
        'parents'  => $counts['PARENT'] ?? 0,
        'staff'    => array_sum(array_intersect_key($counts, array_flip(array_merge(['ADMIN'], SPECIALIST_ROLES)))),
        'classes'  => $classCount,
    ],
    'low_attendance' => array_slice($lowAttendance, 0, 10),
    'upcoming_exams' => $upcoming,
]);
