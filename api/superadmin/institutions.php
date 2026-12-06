<?php
/**
 * /api/superadmin/institutions.php — GLOBAL_ADMIN only.
 *   GET                         list institutions (+ user counts)
 *   POST                        create institution + its primary ADMIN
 *        { name, subdomain, plan_tier, admin_name, admin_email, admin_password?, flags... }
 *   POST { action: "create_admin", institution_id, name, email, password? }
 *   PATCH { id, name?, logo_url?, plan_tier?, apply_tier_defaults?, is_*_enabled? }
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST', 'PATCH']);
$ctx = require_role('GLOBAL_ADMIN');

/** Default module flags per pricing tier (README feature tiers). */
function tier_default_flags(string $tier): array
{
    return [
        'is_assignments_enabled' => $tier !== 'STARTER',
        'is_fees_enabled'        => $tier === 'ENTERPRISE',
        'is_library_enabled'     => $tier === 'ENTERPRISE',
        'is_transport_enabled'   => $tier === 'ENTERPRISE',
        'is_hostel_enabled'      => $tier === 'ENTERPRISE',
        'is_notices_enabled'     => true,
    ];
}

function create_institution_admin(string $institutionId, string $name, string $email, string $password): array
{
    if (db_val("SELECT 1 FROM users WHERE email = ?", [$email])) {
        json_error('CONFLICT', 'A user with this email already exists', 409, ['admin_email' => 'Email already in use']);
    }
    $id = uuid_v4();
    db_exec(
        "INSERT INTO users (id, institution_id, email, password_hash, name, role, must_change_password)
         VALUES (?, ?, ?, ?, ?, 'ADMIN', ?)",
        [$id, $institutionId, $email, password_hash($password, PASSWORD_BCRYPT), $name, 1]
    );
    return ['id' => $id, 'name' => $name, 'email' => $email, 'role' => 'ADMIN', 'institution_id' => $institutionId, 'must_change_password' => true];
}

if ($method === 'GET') {
    $rows = db_all(
        "SELECT i.id, i.name, i.subdomain, i.logo_url, i.plan_tier, i.is_assignments_enabled, i.is_fees_enabled,
                i.is_library_enabled, i.is_transport_enabled, i.is_hostel_enabled, i.is_notices_enabled, i.created_at,
                (SELECT COUNT(*) FROM users u WHERE u.institution_id = i.id AND u.role = 'STUDENT') AS student_count,
                (SELECT COUNT(*) FROM users u WHERE u.institution_id = i.id) AS user_count
         FROM institutions i ORDER BY i.name"
    );
    $rows = array_map(static fn ($r) => cast_ints(cast_bools($r, INSTITUTION_FLAG_FIELDS), ['student_count', 'user_count']), $rows);
    json_success(['items' => $rows, 'total' => count($rows)]);
}

if ($method === 'POST') {
    $in = input();

    if (($in['action'] ?? '') === 'create_admin') {
        $v = validator();
        $instId = $v->string('institution_id', true, 36);
        $name = $v->string('name');
        $email = $v->email('email');
        $password = $v->string('password', false, 128, 8) ?? (string) app_config('DEFAULT_IMPORT_PASSWORD');
        $v->check();
        if (!load_institution($instId)) {
            json_not_found('Institution not found');
        }
        $admin = create_institution_admin($instId, $name, $email, $password);
        json_success(['admin' => $admin], 'Institution admin created', 201);
    }

    $v = validator();
    $name = $v->string('name');
    $subdomain = strtolower((string) $v->string('subdomain', true, 100, 2));
    $tier = $v->enum('plan_tier', array_keys(TIER_RANK), false, 'STARTER');
    $adminName = $v->string('admin_name');
    $adminEmail = $v->email('admin_email');
    $adminPassword = $v->string('admin_password', false, 128, 8) ?? (string) app_config('DEFAULT_IMPORT_PASSWORD');
    $logo = $v->string('logo_url', false, 500);
    if ($subdomain !== '' && !preg_match('/^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/', $subdomain)) {
        $v->addError('subdomain', 'Use lowercase letters, numbers and hyphens only');
    }
    $v->check();

    if (db_val("SELECT 1 FROM institutions WHERE subdomain = ?", [$subdomain])) {
        json_error('CONFLICT', 'Subdomain is already taken', 409, ['subdomain' => 'Subdomain is already taken']);
    }

    $flags = tier_default_flags($tier);
    foreach (INSTITUTION_FLAG_FIELDS as $f) {
        if (array_key_exists($f, $in)) {
            $flags[$f] = to_bool($in[$f]);
        }
    }

    $result = with_transaction(function () use ($name, $subdomain, $tier, $logo, $flags, $adminName, $adminEmail, $adminPassword) {
        $id = uuid_v4();
        db_exec(
            "INSERT INTO institutions (id, name, subdomain, logo_url, plan_tier, is_assignments_enabled, is_fees_enabled,
                is_library_enabled, is_transport_enabled, is_hostel_enabled, is_notices_enabled)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [$id, $name, $subdomain, $logo, $tier,
             (int) $flags['is_assignments_enabled'], (int) $flags['is_fees_enabled'], (int) $flags['is_library_enabled'],
             (int) $flags['is_transport_enabled'], (int) $flags['is_hostel_enabled'], (int) $flags['is_notices_enabled']]
        );
        $admin = create_institution_admin($id, $adminName, $adminEmail, $adminPassword);
        return ['institution' => load_institution($id), 'admin' => $admin];
    });

    json_success($result, 'Institution created', 201);
}

// PATCH
$v = validator();
$id = $v->string('id', true, 36);
$v->check();
$inst = load_institution($id);
if (!$inst) {
    json_not_found('Institution not found');
}
$in = input();
$sets = [];
$params = [];

if (array_key_exists('name', $in)) {
    $name = $v->string('name');
    $sets[] = 'name = ?';
    $params[] = $name;
}
if (array_key_exists('logo_url', $in)) {
    $sets[] = 'logo_url = ?';
    $params[] = $v->string('logo_url', false, 500);
}
$flagValues = [];
if (array_key_exists('plan_tier', $in)) {
    $tier = $v->enum('plan_tier', array_keys(TIER_RANK));
    $sets[] = 'plan_tier = ?';
    $params[] = $tier;
    if ($tier && to_bool($in['apply_tier_defaults'] ?? false)) {
        $flagValues = tier_default_flags($tier);
    }
}
foreach (INSTITUTION_FLAG_FIELDS as $f) {
    if (array_key_exists($f, $in)) {
        $flagValues[$f] = to_bool($in[$f]);
    }
}
foreach ($flagValues as $f => $val) {
    $sets[] = "{$f} = ?";
    $params[] = (int) $val;
}
$v->check();
if (!$sets) {
    json_validation_error(['_' => 'Nothing to update']);
}
$sets[] = 'updated_at = CURRENT_TIMESTAMP';
$params[] = $id;
db_exec("UPDATE institutions SET " . implode(', ', $sets) . " WHERE id = ?", $params);

json_success(['institution' => load_institution($id)], 'Institution updated');
