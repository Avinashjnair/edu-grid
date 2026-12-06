<?php
/**
 * /api/admin/fees.php — Fees module. ADMIN or ACCOUNTANT; requires is_fees_enabled.
 *   GET   ?status=&student_id=&q=&page=&limit=    invoices (+ summary)
 *   GET   ?view=students&q=                       student picker
 *   POST  { student_id, title, amount, due_date }  or  { class_id, title, amount, due_date } (whole class)
 *   PATCH { id, status: PAID|PENDING }
 *   DELETE ?id=
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST', 'PATCH', 'DELETE']);
require_module_access('fees');
$inst = institution_id();

if ($method === 'GET') {
    if (query_param('view') === 'students') {
        json_success(['items' => student_lookup($inst, (string) query_param('q', ''))]);
    }
    // Keep statuses truthful: pending invoices past due become OVERDUE.
    db_exec("UPDATE fee_invoices SET status = 'OVERDUE' WHERE institution_id = ? AND status = 'PENDING' AND due_date < ?", [$inst, today()]);

    [$page, $limit, $offset] = pagination();
    $where = ['fi.institution_id = ?'];
    $params = [$inst];
    if ($status = query_param('status')) {
        $where[] = 'fi.status = ?';
        $params[] = strtoupper($status);
    }
    if ($sid = query_param('student_id')) {
        $where[] = 'fi.student_id = ?';
        $params[] = $sid;
    }
    if ($q = query_param('q')) {
        $where[] = '(u.name LIKE ? OR sp.enrollment_number LIKE ? OR fi.title LIKE ?)';
        array_push($params, "%{$q}%", "%{$q}%", "%{$q}%");
    }
    $from = " FROM fee_invoices fi JOIN student_profiles sp ON sp.id = fi.student_id JOIN users u ON u.id = sp.user_id WHERE " . implode(' AND ', $where);
    $total = (int) db_val("SELECT COUNT(*)" . $from, $params);
    $rows = db_all(
        "SELECT fi.id, fi.student_id, u.name AS student_name, sp.enrollment_number, fi.title, fi.amount, fi.due_date, fi.status, fi.paid_at"
        . $from . " ORDER BY fi.due_date DESC LIMIT {$limit} OFFSET {$offset}",
        $params
    );
    $rows = array_map(static fn ($r) => cast_floats($r, ['amount']), $rows);
    $sum = db_one(
        "SELECT SUM(CASE WHEN status = 'PAID' THEN amount ELSE 0 END) AS collected,
                SUM(CASE WHEN status <> 'PAID' THEN amount ELSE 0 END) AS outstanding,
                SUM(CASE WHEN status = 'OVERDUE' THEN 1 ELSE 0 END) AS overdue_count
         FROM fee_invoices WHERE institution_id = ?",
        [$inst]
    );
    json_success([
        'items' => $rows, 'page' => $page, 'limit' => $limit, 'total' => $total,
        'summary' => ['collected' => (float) ($sum['collected'] ?? 0), 'outstanding' => (float) ($sum['outstanding'] ?? 0), 'overdue_count' => (int) ($sum['overdue_count'] ?? 0)],
    ]);
}

if ($method === 'POST') {
    $v = validator();
    $studentId = $v->string('student_id', false, 36);
    $classId = $v->string('class_id', false, 36);
    $title = $v->string('title');
    $amount = $v->number('amount', true, 0.01, 99999999);
    $due = $v->date('due_date');
    if (!$studentId && !$classId) {
        $v->addError('student_id', 'Choose a student (or a class)');
    }
    $v->check();

    if ($studentId) {
        $studentIds = [assert_student_in_institution($studentId, $inst)['id']];
    } else {
        if (!find_class($classId, $inst)) {
            json_not_found('Class not found');
        }
        $studentIds = array_column(db_all("SELECT student_id FROM enrollments WHERE class_id = ?", [$classId]), 'student_id');
        if (!$studentIds) {
            json_validation_error(['class_id' => 'No students are enrolled in this class']);
        }
    }
    $status = $due < today() ? 'OVERDUE' : 'PENDING';
    $ids = with_transaction(function () use ($studentIds, $inst, $title, $amount, $due, $status) {
        $ids = [];
        foreach ($studentIds as $sid) {
            $id = uuid_v4();
            db_exec(
                "INSERT INTO fee_invoices (id, institution_id, student_id, title, amount, due_date, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
                [$id, $inst, $sid, $title, $amount, $due, $status]
            );
            $ids[] = $id;
        }
        return $ids;
    });
    json_success(['ids' => $ids, 'created' => count($ids)], count($ids) . ' invoice(s) created', 201);
}

if ($method === 'PATCH') {
    $v = validator();
    $id = $v->string('id', true, 36);
    $status = $v->enum('status', ['PAID', 'PENDING']);
    $v->check();
    $inv = db_one("SELECT id, due_date FROM fee_invoices WHERE id = ? AND institution_id = ?", [$id, $inst]);
    if (!$inv) {
        json_not_found('Invoice not found');
    }
    if ($status === 'PAID') {
        db_exec("UPDATE fee_invoices SET status = 'PAID', paid_at = ? WHERE id = ?", [date('Y-m-d H:i:s'), $id]);
    } else {
        db_exec("UPDATE fee_invoices SET status = ?, paid_at = NULL WHERE id = ?", [$inv['due_date'] < today() ? 'OVERDUE' : 'PENDING', $id]);
    }
    json_success(['invoice' => cast_floats(db_one("SELECT * FROM fee_invoices WHERE id = ?", [$id]), ['amount'])], 'Invoice updated');
}

$id = (string) query_param('id', '');
$deleted = db_exec("DELETE FROM fee_invoices WHERE id = ? AND institution_id = ?", [$id, $inst]);
$deleted ? json_success(['id' => $id], 'Invoice deleted') : json_not_found('Invoice not found');
