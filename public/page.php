<?php
/**
 * Server-side guard for role dashboards: /dashboard/{name}(.html) → public/page.php?p={name}
 *
 *  - No valid session  → 302 /login.html  (multi-tab logout lands cleanly on login, never an error page)
 *  - Wrong role        → 302 to the user's own dashboard
 *  - OK                → serves public/dashboard/{name}.html (data is loaded client-side via /api/*)
 */
declare(strict_types=1);
require_once __DIR__ . '/../includes/bootstrap.php';

const PAGE_ROLES = [
    'superadmin' => 'GLOBAL_ADMIN',
    'admin'      => 'ADMIN',
    'faculty'    => 'FACULTY',
    'student'    => 'STUDENT',
    'parent'     => 'PARENT',
    'librarian'  => 'LIBRARIAN',
    'accountant' => 'ACCOUNTANT',
    'transport'  => 'TRANSPORT_ADMIN',
    'warden'     => 'HOSTEL_WARDEN',
];

header('Cache-Control: no-store');
header('Content-Type: text/html; charset=utf-8');

$page = (string) ($_GET['p'] ?? '');
if (!isset(PAGE_ROLES[$page])) {
    http_response_code(404);
    readfile(__DIR__ . '/errors/404.html');
    exit;
}

$ctx = auth_context();
if (!$ctx || $ctx['via'] !== 'session') {
    header('Location: /login.html', true, 302);
    exit;
}
if ($ctx['role'] !== PAGE_ROLES[$page]) {
    header('Location: ' . dashboard_for_role($ctx['role']), true, 302);
    exit;
}

readfile(__DIR__ . '/dashboard/' . $page . '.html');
