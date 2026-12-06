<?php
/**
 * GET /api/parent/fees.php — PARENT only (students get 403). Fee invoices of linked children.
 * Requires the Fees module (is_fees_enabled).
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

allow_methods(['GET']);
$ctx = require_module_access('fees', ['PARENT']);
$inst = institution_id();

$rows = db_all(
    "SELECT fi.id, fi.student_id, u.name AS student_name, sp.enrollment_number, fi.title, fi.amount, fi.due_date, fi.status, fi.paid_at
     FROM fee_invoices fi
     JOIN student_profiles sp ON sp.id = fi.student_id
     JOIN users u ON u.id = sp.user_id
     JOIN parent_profiles pp ON pp.id = sp.parent_id
     WHERE pp.user_id = ? AND fi.institution_id = ?
     ORDER BY fi.due_date DESC",
    [$ctx['id'], $inst]
);

$summary = ['total_due' => 0.0, 'total_paid' => 0.0, 'overdue_count' => 0];
foreach ($rows as &$r) {
    $r['amount'] = (float) $r['amount'];
    if ($r['status'] === 'PENDING' && $r['due_date'] < today()) {
        $r['status'] = 'OVERDUE';
    }
    if ($r['status'] === 'PAID') {
        $summary['total_paid'] += $r['amount'];
    } else {
        $summary['total_due'] += $r['amount'];
        if ($r['status'] === 'OVERDUE') {
            $summary['overdue_count']++;
        }
    }
}
unset($r);

json_success(['items' => $rows, 'summary' => $summary]);
