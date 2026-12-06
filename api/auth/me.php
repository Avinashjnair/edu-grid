<?php
/**
 * GET /api/auth/me.php — current user, role, institution (name, tier, modules) and CSRF token.
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

allow_methods(['GET']);
$ctx = require_auth();

$institution = null;
if ($ctx['institution_id']) {
    $inst = load_institution($ctx['institution_id']);
    if ($inst) {
        $institution = [
            'id'        => $inst['id'],
            'name'      => $inst['name'],
            'subdomain' => $inst['subdomain'],
            'logo_url'  => $inst['logo_url'],
            'plan_tier' => $inst['plan_tier'],
            'modules'   => [
                'assignments' => $inst['is_assignments_enabled'],
                'fees'        => $inst['is_fees_enabled'],
                'library'     => $inst['is_library_enabled'],
                'transport'   => $inst['is_transport_enabled'],
                'hostel'      => $inst['is_hostel_enabled'],
                'notices'     => $inst['is_notices_enabled'],
            ],
        ];
    }
}

json_success([
    'user'           => public_user($ctx),
    'institution_id' => $ctx['institution_id'],
    'institution'    => $institution,
    'dashboard'      => dashboard_for_role($ctx['role']),
    'csrf_token'     => $ctx['via'] === 'session' ? csrf_token() : null,
    'auth_via'       => $ctx['via'],
]);
