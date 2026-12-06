<?php
/**
 * GET /api/student/overview.php — STUDENT. Own timetable, attendance, results, assignments,
 * library due-date countdown, transport and hostel (enabled modules only). Fees are excluded.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';
require_once __DIR__ . '/../../includes/student_data.php';

allow_methods(['GET']);
$ctx = require_role('STUDENT');
$institution = current_institution();

$studentId = db_val("SELECT id FROM student_profiles WHERE user_id = ?", [$ctx['id']]);
if (!$studentId) {
    json_not_found('Student profile not found');
}

json_success(student_overview((string) $studentId, $institution));
