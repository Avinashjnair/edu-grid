<?php
/**
 * Builds the read-only "student overview" used by:
 *   GET /api/student/overview.php  (the student themself)
 *   GET /api/parent/children.php   (each linked child)
 *
 * Only the given student's own records are returned (LLD §8.3.2). Fees are NOT
 * part of this payload — they are parent/admin only (/api/parent/fees.php).
 */
declare(strict_types=1);

function student_overview(string $studentId, array $institution): array
{
    $instId = $institution['id'];
    $profile = db_one(
        "SELECT sp.id, sp.enrollment_number, sp.batch, sp.date_of_birth, sp.gender, sp.blood_group,
                u.id AS user_id, u.name, u.email, d.name AS department_name
         FROM student_profiles sp JOIN users u ON u.id = sp.user_id JOIN departments d ON d.id = sp.department_id
         WHERE sp.id = ? AND u.institution_id = ?",
        [$studentId, $instId]
    );
    if (!$profile) {
        json_not_found('Student not found');
    }
    $profile['is_birthday'] = $profile['date_of_birth'] !== null && substr($profile['date_of_birth'], 5, 5) === date('m-d');

    $active = active_academic_year($instId);
    $growth = tier_at_least('GROWTH', $institution);

    // ── Classes in the active academic year ──
    $classes = $active ? db_all(
        "SELECT cs.id, cs.name, s.name AS subject_name, s.code AS subject_code, fu.name AS faculty_name
         FROM enrollments e
         JOIN class_sections cs ON cs.id = e.class_id
         JOIN subjects s ON s.id = cs.subject_id
         LEFT JOIN faculty_profiles fp ON fp.id = cs.faculty_id
         LEFT JOIN users fu ON fu.id = fp.user_id
         WHERE e.student_id = ? AND cs.academic_year_id = ? AND cs.institution_id = ?
         ORDER BY s.name",
        [$studentId, $active['id'], $instId]
    ) : [];
    $classIds = array_column($classes, 'id');

    // ── Timetable ──
    $timetable = $classIds ? db_all(
        "SELECT sc.id, sc.day_of_week, sc.start_time, sc.end_time, sc.room, cs.name AS class_name, s.name AS subject_name, fu.name AS faculty_name
         FROM schedules sc
         JOIN class_sections cs ON cs.id = sc.class_id
         JOIN subjects s ON s.id = cs.subject_id
         LEFT JOIN faculty_profiles fp ON fp.id = cs.faculty_id
         LEFT JOIN users fu ON fu.id = fp.user_id
         WHERE sc.class_id IN (" . placeholders($classIds) . ")
         ORDER BY CASE sc.day_of_week WHEN 'MONDAY' THEN 1 WHEN 'TUESDAY' THEN 2 WHEN 'WEDNESDAY' THEN 3
                  WHEN 'THURSDAY' THEN 4 WHEN 'FRIDAY' THEN 5 ELSE 6 END, sc.start_time",
        $classIds
    ) : [];

    // ── Attendance (active year) ──
    $overallCounts = [];
    $perClass = [];
    if ($classIds) {
        $rows = db_all(
            "SELECT class_id, status, COUNT(*) AS c FROM attendance
             WHERE student_id = ? AND class_id IN (" . placeholders($classIds) . ") GROUP BY class_id, status",
            array_merge([$studentId], $classIds)
        );
        foreach ($rows as $r) {
            $overallCounts[$r['status']] = ($overallCounts[$r['status']] ?? 0) + (int) $r['c'];
            $perClass[$r['class_id']][$r['status']] = (int) $r['c'];
        }
    }
    $attendance = attendance_summary($overallCounts);
    $attendance['by_class'] = array_map(static function ($c) use ($perClass) {
        return ['class_id' => $c['id'], 'class_name' => $c['name'], 'subject_name' => $c['subject_name']]
            + attendance_summary($perClass[$c['id']] ?? []);
    }, $classes);
    $attendance['recent'] = $classIds ? db_all(
        "SELECT a.date, a.status, s.name AS subject_name
         FROM attendance a JOIN class_sections cs ON cs.id = a.class_id JOIN subjects s ON s.id = cs.subject_id
         WHERE a.student_id = ? AND a.class_id IN (" . placeholders($classIds) . ")
         ORDER BY a.date DESC, s.name LIMIT 15",
        array_merge([$studentId], $classIds)
    ) : [];
    // Low-attendance alerts are a Growth+ feature.
    $attendance['low_attendance_alert'] = $growth && $attendance['is_low'];

    // ── Results (ALL academic years — past report cards stay visible) ──
    $results = db_all(
        "SELECT ex.id AS exam_id, ex.name AS exam_name, ex.exam_date, ex.max_marks, m.marks_obtained,
                cs.name AS class_name, s.name AS subject_name, ay.name AS academic_year_name, ay.is_active AS year_is_active
         FROM marks m
         JOIN exams ex ON ex.id = m.exam_id
         JOIN class_sections cs ON cs.id = ex.class_id
         JOIN subjects s ON s.id = cs.subject_id
         JOIN academic_years ay ON ay.id = cs.academic_year_id
         WHERE m.student_id = ? AND cs.institution_id = ?
         ORDER BY ay.start_date DESC, ex.exam_date DESC",
        [$studentId, $instId]
    );
    $results = array_map(static function ($r) {
        $r = cast_bools(cast_ints(cast_floats($r, ['marks_obtained']), ['max_marks']), ['year_is_active']);
        $r['percentage'] = $r['max_marks'] > 0 ? round($r['marks_obtained'] / $r['max_marks'] * 100, 1) : null;
        return $r;
    }, $results);

    // ── Upcoming exams countdown (Growth+) ──
    $upcoming = [];
    if ($growth && $classIds) {
        $upcoming = db_all(
            "SELECT ex.id, ex.name, ex.exam_date, ex.max_marks, s.name AS subject_name
             FROM exams ex JOIN class_sections cs ON cs.id = ex.class_id JOIN subjects s ON s.id = cs.subject_id
             WHERE ex.class_id IN (" . placeholders($classIds) . ") AND ex.exam_date >= ?
             ORDER BY ex.exam_date LIMIT 10",
            array_merge($classIds, [today()])
        );
        foreach ($upcoming as &$e) {
            $e['days_left'] = days_until($e['exam_date']);
            $e['max_marks'] = (int) $e['max_marks'];
        }
        unset($e);
    }

    $data = [
        'student'        => $profile,
        'academic_year'  => $active,
        'classes'        => $classes,
        'timetable'      => $timetable,
        'attendance'     => $attendance,
        'results'        => $results,
        'upcoming_exams' => $upcoming,
        'modules'        => [
            'assignments' => module_enabled('assignments', $institution),
            'library'     => module_enabled('library', $institution),
            'transport'   => module_enabled('transport', $institution),
            'hostel'      => module_enabled('hostel', $institution),
            'notices'     => module_enabled('notices', $institution),
        ],
    ];

    // ── Assignments ──
    if ($data['modules']['assignments']) {
        $data['assignments'] = $classIds ? array_map(static function ($a) {
            $a['file_url'] = upload_url($a['file_url']);
            $a['days_left'] = days_until($a['due_date']);
            return $a;
        }, db_all(
            "SELECT a.id, a.title, a.description, a.due_date, a.file_url, s.name AS subject_name, cs.name AS class_name
             FROM assignments a JOIN class_sections cs ON cs.id = a.class_id JOIN subjects s ON s.id = cs.subject_id
             WHERE a.class_id IN (" . placeholders($classIds) . ") ORDER BY a.due_date DESC",
            $classIds
        )) : [];
    }

    // ── Library: borrowed books with due-date countdown ──
    if ($data['modules']['library']) {
        $books = db_all(
            "SELECT bi.id AS issue_id, b.id AS book_id, b.title, b.author, bi.issued_at, bi.due_date
             FROM book_issues bi JOIN books b ON b.id = bi.book_id
             WHERE bi.student_id = ? AND bi.institution_id = ? AND bi.returned_at IS NULL
             ORDER BY bi.due_date",
            [$studentId, $instId]
        );
        foreach ($books as &$b) {
            $b['days_left'] = days_until($b['due_date']);
            $b['is_overdue'] = $b['days_left'] < 0;
        }
        unset($b);
        $data['library'] = $books;
    }

    // ── Transport ──
    if ($data['modules']['transport']) {
        $data['transport'] = db_one(
            "SELECT tr.bus_number, tr.route_name, tr.driver_name, tr.driver_phone, ta.stop_name, ta.pickup_time
             FROM transport_allocations ta JOIN transport_routes tr ON tr.id = ta.route_id
             WHERE ta.student_id = ? AND tr.institution_id = ?",
            [$studentId, $instId]
        );
    }

    // ── Hostel: room + today's mess menu ──
    if ($data['modules']['hostel']) {
        $room = db_one(
            "SELECT hr.building_name, hr.room_number, hr.capacity, hr.warden_name, hr.warden_phone
             FROM hostel_allocations ha JOIN hostel_rooms hr ON hr.id = ha.room_id
             WHERE ha.student_id = ? AND hr.institution_id = ?",
            [$studentId, $instId]
        );
        $menu = $room ? db_all(
            "SELECT meal_type, timings, menu_items FROM hostel_mess_menu
             WHERE institution_id = ? AND day_of_week = ?
             ORDER BY CASE meal_type WHEN 'BREAKFAST' THEN 1 WHEN 'LUNCH' THEN 2 WHEN 'SNACKS' THEN 3 ELSE 4 END",
            [$instId, today_day_name()]
        ) : [];
        $data['hostel'] = $room ? ['room' => cast_ints($room, ['capacity']), 'today' => today_day_name(), 'mess_menu' => $menu] : null;
    }

    return $data;
}
