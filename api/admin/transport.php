<?php
/**
 * /api/admin/transport.php — Transport module. ADMIN or TRANSPORT_ADMIN; requires is_transport_enabled.
 *   GET                       routes with their allocated students
 *   GET   ?view=students&q=   student picker
 *   POST  { action: "add_route", bus_number, route_name, driver_name, driver_phone }
 *   POST  { action: "allocate", route_id, student_id, stop_name, pickup_time }   (re-allocates if already assigned)
 *   DELETE ?allocation_id=  |  ?route_id=
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST', 'DELETE']);
require_module_access('transport');
$inst = institution_id();

if ($method === 'GET') {
    if (query_param('view') === 'students') {
        json_success(['items' => student_lookup($inst, (string) query_param('q', ''))]);
    }
    $routes = db_all(
        "SELECT id, bus_number, route_name, driver_name, driver_phone FROM transport_routes WHERE institution_id = ? ORDER BY bus_number",
        [$inst]
    );
    $allocs = db_all(
        "SELECT ta.id, ta.route_id, ta.student_id, u.name AS student_name, sp.enrollment_number, ta.stop_name, ta.pickup_time
         FROM transport_allocations ta
         JOIN transport_routes tr ON tr.id = ta.route_id
         JOIN student_profiles sp ON sp.id = ta.student_id
         JOIN users u ON u.id = sp.user_id
         WHERE tr.institution_id = ? ORDER BY ta.pickup_time, u.name",
        [$inst]
    );
    foreach ($routes as &$r) {
        $r['students'] = array_values(array_filter($allocs, static fn ($a) => $a['route_id'] === $r['id']));
        $r['student_count'] = count($r['students']);
    }
    unset($r);
    json_success(['items' => $routes, 'total_allocated' => count($allocs)]);
}

if ($method === 'POST') {
    $in = input();
    $action = strtolower((string) ($in['action'] ?? ''));
    $v = validator();

    if ($action === 'add_route') {
        $bus = $v->string('bus_number', true, 50);
        $name = $v->string('route_name');
        $driver = $v->string('driver_name');
        $phone = $v->string('driver_phone', true, 30);
        $v->check();
        $id = uuid_v4();
        db_exec(
            "INSERT INTO transport_routes (id, institution_id, bus_number, route_name, driver_name, driver_phone) VALUES (?, ?, ?, ?, ?, ?)",
            [$id, $inst, $bus, $name, $driver, $phone]
        );
        json_success(['route' => ['id' => $id, 'bus_number' => $bus, 'route_name' => $name, 'driver_name' => $driver, 'driver_phone' => $phone]], 'Route added', 201);
    }

    if ($action === 'allocate') {
        $routeId = $v->string('route_id', true, 36);
        $studentId = $v->string('student_id', true, 36);
        $stop = $v->string('stop_name');
        $pickup = $v->string('pickup_time', true, 20);
        $v->check();
        if (!db_val("SELECT 1 FROM transport_routes WHERE id = ? AND institution_id = ?", [$routeId, $inst])) {
            json_not_found('Route not found');
        }
        assert_student_in_institution($studentId, $inst);
        $existing = db_val("SELECT id FROM transport_allocations WHERE student_id = ?", [$studentId]);
        if ($existing) {
            db_exec("UPDATE transport_allocations SET route_id = ?, stop_name = ?, pickup_time = ? WHERE id = ?", [$routeId, $stop, $pickup, $existing]);
            $id = $existing;
        } else {
            $id = uuid_v4();
            db_exec(
                "INSERT INTO transport_allocations (id, route_id, student_id, stop_name, pickup_time) VALUES (?, ?, ?, ?, ?)",
                [$id, $routeId, $studentId, $stop, $pickup]
            );
        }
        json_success(['allocation' => ['id' => $id, 'route_id' => $routeId, 'student_id' => $studentId, 'stop_name' => $stop, 'pickup_time' => $pickup]], 'Student allocated to route', 201);
    }

    json_validation_error(['action' => 'Must be one of: add_route, allocate']);
}

// DELETE
if ($allocId = query_param('allocation_id')) {
    $n = db_exec(
        "DELETE FROM transport_allocations WHERE id = ? AND route_id IN (SELECT id FROM transport_routes WHERE institution_id = ?)",
        [$allocId, $inst]
    );
    $n ? json_success(['id' => $allocId], 'Allocation removed') : json_not_found('Allocation not found');
}
$routeId = (string) query_param('route_id', '');
$n = db_exec("DELETE FROM transport_routes WHERE id = ? AND institution_id = ?", [$routeId, $inst]);
$n ? json_success(['id' => $routeId], 'Route deleted') : json_not_found('Route not found');
