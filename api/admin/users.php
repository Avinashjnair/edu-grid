<?php
/**
 * /api/admin/users.php — ADMIN. Manage school users (always scoped to the session's institution).
 *
 *   GET    ?role=&q=&id=&page=&limit=       paginated list (safe columns only)
 *   POST   { name, email, role, password?, ...profile }
 *          FACULTY: department_id, employee_id, date_of_birth?, phone_number?
 *          STUDENT: department_id, enrollment_number, batch?, date_of_birth?, gender?, blood_group?, address?, parent_id?
 *          PARENT:  phone_number?, student_ids?[]  (links children)
 *   PATCH  { id, name?, reset_password?, student_ids?[] (PARENT: link children) }
 *   DELETE ?id=
 *
 * Any client-supplied institution_id is ignored (LLD §8.1.2).
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST', 'PATCH', 'DELETE']);
$ctx = require_role('ADMIN');
$inst = institution_id();

const CREATABLE_ROLES = ['ADMIN', 'FACULTY', 'STUDENT', 'PARENT', 'LIBRARIAN', 'ACCOUNTANT', 'TRANSPORT_ADMIN', 'HOSTEL_WARDEN'];

$baseSelect = "SELECT u.id, u.institution_id, u.name, u.email, u.role, u.avatar_url, u.must_change_password, u.created_at,
        sp.id AS student_profile_id, sp.enrollment_number, sp.batch, sp.date_of_birth AS student_dob, sp.gender,
        sp.parent_id, pu.name AS parent_name,
        fp.id AS faculty_profile_id, fp.employee_id, fp.date_of_birth AS faculty_dob, fp.phone_number AS faculty_phone,
        pp.id AS parent_profile_id, pp.phone_number AS parent_phone,
        d.name AS department_name, COALESCE(sp.department_id, fp.department_id) AS department_id
    FROM users u
    LEFT JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN parent_profiles spp ON spp.id = sp.parent_id
    LEFT JOIN users pu ON pu.id = spp.user_id
    LEFT JOIN faculty_profiles fp ON fp.user_id = u.id
    LEFT JOIN parent_profiles pp ON pp.user_id = u.id
    LEFT JOIN departments d ON d.id = COALESCE(sp.department_id, fp.department_id)";

function shape_user(array $r): array
{
    $r = cast_bools($r, ['must_change_password']);
    $out = [
        'id' => $r['id'], 'institution_id' => $r['institution_id'], 'name' => $r['name'], 'email' => $r['email'],
        'role' => $r['role'], 'avatar_url' => $r['avatar_url'], 'must_change_password' => $r['must_change_password'],
        'created_at' => $r['created_at'], 'department_id' => $r['department_id'], 'department_name' => $r['department_name'],
    ];
    if ($r['student_profile_id']) {
        $out['student_profile'] = [
            'id' => $r['student_profile_id'], 'enrollment_number' => $r['enrollment_number'], 'batch' => $r['batch'],
            'date_of_birth' => $r['student_dob'], 'gender' => $r['gender'], 'parent_id' => $r['parent_id'], 'parent_name' => $r['parent_name'],
        ];
    }
    if ($r['faculty_profile_id']) {
        $out['faculty_profile'] = [
            'id' => $r['faculty_profile_id'], 'employee_id' => $r['employee_id'], 'date_of_birth' => $r['faculty_dob'], 'phone_number' => $r['faculty_phone'],
        ];
    }
    if ($r['parent_profile_id']) {
        $children = db_all(
            "SELECT sp.id, u.name, sp.enrollment_number FROM student_profiles sp JOIN users u ON u.id = sp.user_id WHERE sp.parent_id = ?",
            [$r['parent_profile_id']]
        );
        $out['parent_profile'] = ['id' => $r['parent_profile_id'], 'phone_number' => $r['parent_phone'], 'children' => $children];
    }
    return $out;
}

function get_user(string $id, string $inst, string $baseSelect): ?array
{
    $row = db_one($baseSelect . " WHERE u.id = ? AND u.institution_id = ?", [$id, $inst]);
    return $row ? shape_user($row) : null;
}

function assert_department(?string $deptId, string $inst, Validator $v): void
{
    if ($deptId && !db_val("SELECT 1 FROM departments WHERE id = ? AND institution_id = ?", [$deptId, $inst])) {
        $v->addError('department_id', 'Department not found');
    }
}

/** Link the given student profile ids (must belong to $inst) to a parent profile. */
function link_children(string $parentProfileId, array $studentIds, string $inst): int
{
    if (!$studentIds) {
        return 0;
    }
    $valid = db_all(
        "SELECT sp.id FROM student_profiles sp JOIN users u ON u.id = sp.user_id
         WHERE u.institution_id = ? AND sp.id IN (" . placeholders($studentIds) . ")",
        array_merge([$inst], $studentIds)
    );
    if (count($valid) !== count($studentIds)) {
        json_validation_error(['student_ids' => 'One or more students were not found']);
    }
    return db_exec(
        "UPDATE student_profiles SET parent_id = ? WHERE id IN (" . placeholders($studentIds) . ")",
        array_merge([$parentProfileId], $studentIds)
    );
}

if ($method === 'GET') {
    if ($id = query_param('id')) {
        $user = get_user($id, $inst, $baseSelect);
        $user ? json_success(['user' => $user]) : json_not_found('User not found');
    }
    [$page, $limit, $offset] = pagination();
    $where = ['u.institution_id = ?'];
    $params = [$inst]; // client institution_id (if any) is deliberately ignored
    if ($role = query_param('role')) {
        $roles = array_values(array_intersect(array_map('strtoupper', explode(',', $role)), CREATABLE_ROLES));
        if ($roles) {
            $where[] = 'u.role IN (' . placeholders($roles) . ')';
            array_push($params, ...$roles);
        }
    }
    if ($q = query_param('q')) {
        $where[] = '(u.name LIKE ? OR u.email LIKE ? OR sp.enrollment_number LIKE ? OR fp.employee_id LIKE ?)';
        array_push($params, "%{$q}%", "%{$q}%", "%{$q}%", "%{$q}%");
    }
    $whereSql = ' WHERE ' . implode(' AND ', $where);
    $total = (int) db_val(
        "SELECT COUNT(*) FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.id LEFT JOIN faculty_profiles fp ON fp.user_id = u.id" . $whereSql,
        $params
    );
    $rows = db_all($baseSelect . $whereSql . " ORDER BY u.role, u.name LIMIT {$limit} OFFSET {$offset}", $params);
    json_success(['items' => array_map('shape_user', $rows), 'page' => $page, 'limit' => $limit, 'total' => $total]);
}

if ($method === 'POST') {
    $v = validator();
    $name = $v->string('name');
    $email = $v->email('email');
    $role = $v->enum('role', CREATABLE_ROLES);
    $password = $v->string('password', false, 128, 8) ?? (string) app_config('DEFAULT_IMPORT_PASSWORD');
    $in = input();

    $profile = [];
    if ($role === 'FACULTY') {
        $profile['department_id'] = $v->string('department_id', true, 36);
        $profile['employee_id'] = $v->string('employee_id', true, 100);
        $profile['date_of_birth'] = $v->date('date_of_birth', false);
        $profile['phone_number'] = $v->string('phone_number', false, 30);
        assert_department($profile['department_id'], $inst, $v);
    } elseif ($role === 'STUDENT') {
        $profile['department_id'] = $v->string('department_id', true, 36);
        $profile['enrollment_number'] = $v->string('enrollment_number', true, 100);
        $profile['batch'] = $v->string('batch', false, 50);
        $profile['date_of_birth'] = $v->date('date_of_birth', false);
        $profile['gender'] = $v->enum('gender', ['MALE', 'FEMALE', 'OTHER'], false);
        $profile['blood_group'] = $v->string('blood_group', false, 10);
        $profile['address'] = $v->string('address', false, 1000);
        $profile['parent_id'] = $v->string('parent_id', false, 36);
        assert_department($profile['department_id'], $inst, $v);
        if ($profile['parent_id'] && !db_val(
            "SELECT 1 FROM parent_profiles pp JOIN users u ON u.id = pp.user_id WHERE pp.id = ? AND u.institution_id = ?",
            [$profile['parent_id'], $inst]
        )) {
            $v->addError('parent_id', 'Parent not found');
        }
    } elseif ($role === 'PARENT') {
        $profile['phone_number'] = $v->string('phone_number', false, 30);
        $profile['student_ids'] = $v->idList('student_ids', false);
    }
    if ($role && in_array($role, SPECIALIST_ROLES, true) && !tier_at_least('ENTERPRISE')) {
        json_forbidden('Specialist staff logins require the Enterprise plan', 'PLAN_UPGRADE_REQUIRED');
    }
    $v->check();

    if (db_val("SELECT 1 FROM users WHERE email = ?", [$email])) {
        json_error('CONFLICT', 'A user with this email already exists', 409, ['email' => 'Email already in use']);
    }
    if ($role === 'FACULTY' && db_val("SELECT 1 FROM faculty_profiles WHERE employee_id = ?", [$profile['employee_id']])) {
        json_error('CONFLICT', 'Employee ID already exists', 409, ['employee_id' => 'Already in use']);
    }
    if ($role === 'STUDENT' && db_val("SELECT 1 FROM student_profiles WHERE enrollment_number = ?", [$profile['enrollment_number']])) {
        json_error('CONFLICT', 'Enrollment number already exists', 409, ['enrollment_number' => 'Already in use']);
    }

    $userId = uuid_v4();
    with_transaction(function () use ($userId, $inst, $email, $password, $name, $role, $profile) {
        // Admin-created accounts must change their password on first login (LLD §8.2.3).
        db_exec(
            "INSERT INTO users (id, institution_id, email, password_hash, name, role, must_change_password) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [$userId, $inst, $email, password_hash($password, PASSWORD_BCRYPT), $name, $role, 1]
        );
        if ($role === 'FACULTY') {
            db_exec(
                "INSERT INTO faculty_profiles (id, user_id, department_id, employee_id, date_of_birth, phone_number) VALUES (?, ?, ?, ?, ?, ?)",
                [uuid_v4(), $userId, $profile['department_id'], $profile['employee_id'], $profile['date_of_birth'], $profile['phone_number']]
            );
        } elseif ($role === 'STUDENT') {
            db_exec(
                "INSERT INTO student_profiles (id, user_id, parent_id, department_id, enrollment_number, batch, date_of_birth, gender, blood_group, address)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [uuid_v4(), $userId, $profile['parent_id'], $profile['department_id'], $profile['enrollment_number'], $profile['batch'],
                 $profile['date_of_birth'], $profile['gender'], $profile['blood_group'], $profile['address']]
            );
        } elseif ($role === 'PARENT') {
            $ppId = uuid_v4();
            db_exec("INSERT INTO parent_profiles (id, user_id, phone_number) VALUES (?, ?, ?)", [$ppId, $userId, $profile['phone_number']]);
            link_children($ppId, $profile['student_ids'], $inst);
        }
    });

    json_success(['user' => get_user($userId, $inst, $baseSelect)], 'User created', 201);
}

if ($method === 'PATCH') {
    $v = validator();
    $id = $v->string('id', true, 36);
    $v->check();
    $user = get_user($id, $inst, $baseSelect);
    if (!$user) {
        json_not_found('User not found');
    }
    $in = input();
    if (array_key_exists('name', $in)) {
        $name = $v->string('name');
        $v->check();
        db_exec("UPDATE users SET name = ? WHERE id = ? AND institution_id = ?", [$name, $id, $inst]);
    }
    if (!empty($in['reset_password'])) {
        $pw = $v->string('reset_password', true, 128, 8);
        $v->check();
        db_exec("UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ? AND institution_id = ?", [password_hash($pw, PASSWORD_BCRYPT), $id, $inst]);
        db_exec("DELETE FROM api_tokens WHERE user_id = ?", [$id]);
    }
    if (array_key_exists('student_ids', $in)) {
        if ($user['role'] !== 'PARENT') {
            json_validation_error(['student_ids' => 'Children can only be linked to a parent account']);
        }
        $ids = $v->idList('student_ids');
        $v->check();
        link_children($user['parent_profile']['id'], $ids, $inst);
    }
    json_success(['user' => get_user($id, $inst, $baseSelect)], 'User updated');
}

// DELETE
$id = (string) query_param('id', '');
if ($id === '') {
    json_validation_error(['id' => 'This field is required']);
}
if ($id === $ctx['id']) {
    json_validation_error(['id' => 'You cannot delete your own account']);
}
$deleted = db_exec("DELETE FROM users WHERE id = ? AND institution_id = ?", [$id, $inst]);
if (!$deleted) {
    json_not_found('User not found');
}
json_success(['id' => $id], 'User deleted');
