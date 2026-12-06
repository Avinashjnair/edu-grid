<?php
/**
 * /api/common/notices.php — Notice Board (is_notices_enabled).
 *   GET              any institution user; filtered to the caller's audience (ALL + own role)
 *   POST  ADMIN      { title, body, target_role: ALL|FACULTY|STUDENT|PARENT }
 *   DELETE ADMIN     ?id=
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST', 'DELETE']);
$ctx = require_auth();
$inst = institution_id();
if (!module_enabled('notices')) {
    json_forbidden('The Notices module is not enabled for your institution', 'MODULE_DISABLED');
}

if ($method === 'GET') {
    $params = [$inst];
    $sql = "SELECT n.id, n.title, n.body, n.target_role, n.created_at, u.name AS created_by_name
            FROM notices n JOIN users u ON u.id = n.created_by
            WHERE n.institution_id = ?";
    if ($ctx['role'] !== 'ADMIN') {
        // Specialist staff see staff (FACULTY) notices as well as school-wide ones.
        $audience = in_array($ctx['role'], SPECIALIST_ROLES, true) ? 'FACULTY' : $ctx['role'];
        $sql .= " AND n.target_role IN ('ALL', ?)";
        $params[] = $audience;
    }
    [$page, $limit, $offset] = pagination(20, 50);
    $rows = db_all($sql . " ORDER BY n.created_at DESC, n.id DESC LIMIT {$limit} OFFSET {$offset}", $params);
    json_success(['items' => $rows, 'page' => $page, 'limit' => $limit]);
}

require_role('ADMIN');

if ($method === 'POST') {
    $v = validator();
    $title = $v->string('title');
    $body = $v->string('body', true, 5000);
    $target = $v->enum('target_role', ['ALL', 'FACULTY', 'STUDENT', 'PARENT'], false, 'ALL');
    $v->check();
    $id = uuid_v4();
    db_exec(
        "INSERT INTO notices (id, institution_id, created_by, title, body, target_role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [$id, $inst, $ctx['id'], $title, $body, $target, date('Y-m-d H:i:s')]
    );
    json_success(['notice' => ['id' => $id, 'title' => $title, 'body' => $body, 'target_role' => $target]], 'Notice published', 201);
}

$id = (string) query_param('id', '');
$deleted = db_exec("DELETE FROM notices WHERE id = ? AND institution_id = ?", [$id, $inst]);
$deleted ? json_success(['id' => $id], 'Notice deleted') : json_not_found('Notice not found');
