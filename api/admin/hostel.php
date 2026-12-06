<?php
/**
 * /api/admin/hostel.php — Hostel module. ADMIN or HOSTEL_WARDEN; requires is_hostel_enabled.
 *   GET                       rooms (+ occupants) and the weekly mess menu
 *   GET   ?view=students&q=   student picker
 *   POST  { action: "add_room", building_name, room_number, capacity?, warden_name?, warden_phone? }
 *   POST  { action: "allocate", room_id, student_id }                 (capacity-checked; moves student if already allocated)
 *   POST  { action: "set_menu", day_of_week, meal_type, timings, menu_items }   (upsert per day + meal)
 *   DELETE ?allocation_id= | ?room_id= | ?menu_id=
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST', 'DELETE']);
require_module_access('hostel');
$inst = institution_id();

const MEAL_TYPES = ['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'];

if ($method === 'GET') {
    if (query_param('view') === 'students') {
        json_success(['items' => student_lookup($inst, (string) query_param('q', ''))]);
    }
    $rooms = db_all(
        "SELECT id, building_name, room_number, capacity, warden_name, warden_phone FROM hostel_rooms
         WHERE institution_id = ? ORDER BY building_name, room_number",
        [$inst]
    );
    $allocs = db_all(
        "SELECT ha.id, ha.room_id, ha.student_id, u.name AS student_name, sp.enrollment_number
         FROM hostel_allocations ha
         JOIN hostel_rooms hr ON hr.id = ha.room_id
         JOIN student_profiles sp ON sp.id = ha.student_id
         JOIN users u ON u.id = sp.user_id
         WHERE hr.institution_id = ? ORDER BY u.name",
        [$inst]
    );
    foreach ($rooms as &$r) {
        $r = cast_ints($r, ['capacity']);
        $r['occupants'] = array_values(array_filter($allocs, static fn ($a) => $a['room_id'] === $r['id']));
        $r['occupied'] = count($r['occupants']);
    }
    unset($r);
    $menu = db_all(
        "SELECT id, day_of_week, meal_type, timings, menu_items FROM hostel_mess_menu WHERE institution_id = ?
         ORDER BY CASE day_of_week WHEN 'MONDAY' THEN 1 WHEN 'TUESDAY' THEN 2 WHEN 'WEDNESDAY' THEN 3 WHEN 'THURSDAY' THEN 4
                  WHEN 'FRIDAY' THEN 5 WHEN 'SATURDAY' THEN 6 ELSE 7 END,
                  CASE meal_type WHEN 'BREAKFAST' THEN 1 WHEN 'LUNCH' THEN 2 WHEN 'SNACKS' THEN 3 ELSE 4 END",
        [$inst]
    );
    json_success(['rooms' => $rooms, 'mess_menu' => $menu, 'today' => today_day_name()]);
}

if ($method === 'POST') {
    $in = input();
    $action = strtolower((string) ($in['action'] ?? ''));
    $v = validator();

    if ($action === 'add_room') {
        $building = $v->string('building_name', true, 100);
        $number = $v->string('room_number', true, 50);
        $capacity = $v->int('capacity', false, 1, 50, 2);
        $wName = $v->string('warden_name', false);
        $wPhone = $v->string('warden_phone', false, 30);
        $v->check();
        if (db_val("SELECT 1 FROM hostel_rooms WHERE institution_id = ? AND building_name = ? AND room_number = ?", [$inst, $building, $number])) {
            json_error('CONFLICT', 'This room already exists', 409, ['room_number' => 'Already exists']);
        }
        $id = uuid_v4();
        db_exec(
            "INSERT INTO hostel_rooms (id, institution_id, building_name, room_number, capacity, warden_name, warden_phone) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [$id, $inst, $building, $number, $capacity, $wName, $wPhone]
        );
        json_success(['room' => ['id' => $id, 'building_name' => $building, 'room_number' => $number, 'capacity' => $capacity]], 'Room added', 201);
    }

    if ($action === 'allocate') {
        $roomId = $v->string('room_id', true, 36);
        $studentId = $v->string('student_id', true, 36);
        $v->check();
        $room = db_one("SELECT id, capacity FROM hostel_rooms WHERE id = ? AND institution_id = ?", [$roomId, $inst]);
        if (!$room) {
            json_not_found('Room not found');
        }
        assert_student_in_institution($studentId, $inst);
        $existing = db_one("SELECT id, room_id FROM hostel_allocations WHERE student_id = ?", [$studentId]);
        if ($existing && $existing['room_id'] === $roomId) {
            json_success(['allocation' => ['id' => $existing['id'], 'room_id' => $roomId, 'student_id' => $studentId]], 'Student is already in this room');
        }
        $occupied = (int) db_val("SELECT COUNT(*) FROM hostel_allocations WHERE room_id = ?", [$roomId]);
        if ($occupied >= (int) $room['capacity']) {
            json_error('CONFLICT', 'This room is full', 409);
        }
        if ($existing) {
            db_exec("UPDATE hostel_allocations SET room_id = ? WHERE id = ?", [$roomId, $existing['id']]);
            $id = $existing['id'];
        } else {
            $id = uuid_v4();
            db_exec("INSERT INTO hostel_allocations (id, room_id, student_id) VALUES (?, ?, ?)", [$id, $roomId, $studentId]);
        }
        json_success(['allocation' => ['id' => $id, 'room_id' => $roomId, 'student_id' => $studentId]], 'Room allocated', 201);
    }

    if ($action === 'set_menu') {
        $day = $v->enum('day_of_week', DAYS_OF_WEEK_ALL);
        $meal = $v->enum('meal_type', MEAL_TYPES);
        $timings = $v->string('timings', true, 50);
        $items = $v->string('menu_items', true, 2000);
        $v->check();
        $existing = db_val("SELECT id FROM hostel_mess_menu WHERE institution_id = ? AND day_of_week = ? AND meal_type = ?", [$inst, $day, $meal]);
        if ($existing) {
            db_exec("UPDATE hostel_mess_menu SET timings = ?, menu_items = ? WHERE id = ?", [$timings, $items, $existing]);
            $id = $existing;
        } else {
            $id = uuid_v4();
            db_exec(
                "INSERT INTO hostel_mess_menu (id, institution_id, day_of_week, meal_type, timings, menu_items) VALUES (?, ?, ?, ?, ?, ?)",
                [$id, $inst, $day, $meal, $timings, $items]
            );
        }
        json_success(['menu' => compact('id', 'day', 'meal', 'timings', 'items')], 'Mess menu saved');
    }

    json_validation_error(['action' => 'Must be one of: add_room, allocate, set_menu']);
}

// DELETE
if ($allocId = query_param('allocation_id')) {
    $n = db_exec("DELETE FROM hostel_allocations WHERE id = ? AND room_id IN (SELECT id FROM hostel_rooms WHERE institution_id = ?)", [$allocId, $inst]);
    $n ? json_success(['id' => $allocId], 'Allocation removed') : json_not_found('Allocation not found');
}
if ($menuId = query_param('menu_id')) {
    $n = db_exec("DELETE FROM hostel_mess_menu WHERE id = ? AND institution_id = ?", [$menuId, $inst]);
    $n ? json_success(['id' => $menuId], 'Menu entry removed') : json_not_found('Menu entry not found');
}
$roomId = (string) query_param('room_id', '');
$n = db_exec("DELETE FROM hostel_rooms WHERE id = ? AND institution_id = ?", [$roomId, $inst]);
$n ? json_success(['id' => $roomId], 'Room deleted') : json_not_found('Room not found');
