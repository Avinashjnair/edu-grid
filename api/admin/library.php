<?php
/**
 * /api/admin/library.php — Library module. ADMIN or LIBRARIAN; requires is_library_enabled.
 *   GET   ?view=books&q=&page=&limit=        book inventory (default)
 *   GET   ?view=issues&status=active|all     issued books with due-date countdown
 *   GET   ?view=students&q=                  student picker
 *   POST  { action: "add_book", title, author, isbn?, total_copies? }
 *   POST  { action: "issue", book_id, student_id, due_date? (default +14 days) }   decrements available_copies
 *   POST  { action: "return", issue_id }                                           increments available_copies
 *   DELETE ?id=   (book; only when no copies are out)
 */
declare(strict_types=1);
require_once __DIR__ . '/../../includes/bootstrap.php';

$method = allow_methods(['GET', 'POST', 'DELETE']);
$ctx = require_module_access('library');
$inst = institution_id();

function book_row(string $id, string $inst): ?array
{
    $b = db_one("SELECT id, title, author, isbn, total_copies, available_copies FROM books WHERE id = ? AND institution_id = ?", [$id, $inst]);
    return $b ? cast_ints($b, ['total_copies', 'available_copies']) : null;
}

if ($method === 'GET') {
    $view = query_param('view', 'books');
    if ($view === 'students') {
        json_success(['items' => student_lookup($inst, (string) query_param('q', ''))]);
    }
    if ($view === 'issues') {
        $params = [$inst];
        $sql = "SELECT bi.id, bi.book_id, b.title, b.author, bi.student_id, u.name AS student_name, sp.enrollment_number,
                       bi.issued_at, bi.due_date, bi.returned_at, iu.name AS issued_by_name
                FROM book_issues bi
                JOIN books b ON b.id = bi.book_id
                JOIN student_profiles sp ON sp.id = bi.student_id
                JOIN users u ON u.id = sp.user_id
                JOIN users iu ON iu.id = bi.issued_by
                WHERE bi.institution_id = ?";
        if (query_param('status', 'active') !== 'all') {
            $sql .= " AND bi.returned_at IS NULL";
        }
        $rows = db_all($sql . " ORDER BY bi.returned_at IS NOT NULL, bi.due_date", $params);
        foreach ($rows as &$r) {
            $r['days_left'] = $r['returned_at'] ? null : days_until($r['due_date']);
            $r['is_overdue'] = !$r['returned_at'] && $r['days_left'] < 0;
        }
        unset($r);
        json_success(['items' => $rows]);
    }
    [$page, $limit, $offset] = pagination();
    $params = [$inst];
    $where = 'institution_id = ?';
    if ($q = query_param('q')) {
        $where .= ' AND (title LIKE ? OR author LIKE ? OR isbn LIKE ?)';
        array_push($params, "%{$q}%", "%{$q}%", "%{$q}%");
    }
    $total = (int) db_val("SELECT COUNT(*) FROM books WHERE {$where}", $params);
    $rows = db_all("SELECT id, title, author, isbn, total_copies, available_copies FROM books WHERE {$where} ORDER BY title LIMIT {$limit} OFFSET {$offset}", $params);
    $stats = db_one(
        "SELECT COUNT(*) AS active_issues, SUM(CASE WHEN due_date < ? THEN 1 ELSE 0 END) AS overdue
         FROM book_issues WHERE institution_id = ? AND returned_at IS NULL",
        [today(), $inst]
    );
    json_success([
        'items' => array_map(static fn ($r) => cast_ints($r, ['total_copies', 'available_copies']), $rows),
        'page' => $page, 'limit' => $limit, 'total' => $total,
        'stats' => ['active_issues' => (int) ($stats['active_issues'] ?? 0), 'overdue' => (int) ($stats['overdue'] ?? 0)],
    ]);
}

if ($method === 'POST') {
    $in = input();
    $action = strtolower((string) ($in['action'] ?? ''));
    $v = validator();

    if ($action === 'add_book') {
        $title = $v->string('title');
        $author = $v->string('author');
        $isbn = $v->string('isbn', false, 50);
        $copies = $v->int('total_copies', false, 1, 10000, 1);
        $v->check();
        $id = uuid_v4();
        db_exec(
            "INSERT INTO books (id, institution_id, title, author, isbn, total_copies, available_copies) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [$id, $inst, $title, $author, $isbn, $copies, $copies]
        );
        json_success(['book' => book_row($id, $inst)], 'Book added', 201);
    }

    if ($action === 'issue') {
        $bookId = $v->string('book_id', true, 36);
        $studentId = $v->string('student_id', true, 36);
        $due = $v->date('due_date', false) ?? date_offset(14);
        if ($due < today()) {
            $v->addError('due_date', 'Due date cannot be in the past');
        }
        $v->check();
        if (!book_row($bookId, $inst)) {
            json_not_found('Book not found');
        }
        assert_student_in_institution($studentId, $inst);
        $issueId = uuid_v4();
        with_transaction(function () use ($bookId, $inst, $issueId, $studentId, $ctx, $due) {
            // Atomic decrement — fails cleanly when no copies are left.
            $ok = db_exec("UPDATE books SET available_copies = available_copies - 1 WHERE id = ? AND institution_id = ? AND available_copies > 0", [$bookId, $inst]);
            if (!$ok) {
                json_error('CONFLICT', 'No copies of this book are currently available', 409);
            }
            db_exec(
                "INSERT INTO book_issues (id, institution_id, book_id, student_id, issued_by, issued_at, due_date) VALUES (?, ?, ?, ?, ?, ?, ?)",
                [$issueId, $inst, $bookId, $studentId, $ctx['id'], today(), $due]
            );
        });
        json_success([
            'issue' => ['id' => $issueId, 'book_id' => $bookId, 'student_id' => $studentId, 'issued_at' => today(), 'due_date' => $due, 'days_left' => days_until($due)],
            'book'  => book_row($bookId, $inst),
        ], 'Book issued', 201);
    }

    if ($action === 'return') {
        $issueId = $v->string('issue_id', true, 36);
        $v->check();
        $issue = db_one("SELECT id, book_id, returned_at FROM book_issues WHERE id = ? AND institution_id = ?", [$issueId, $inst]);
        if (!$issue) {
            json_not_found('Issue record not found');
        }
        if ($issue['returned_at']) {
            json_error('CONFLICT', 'This book has already been returned', 409);
        }
        with_transaction(function () use ($issue, $inst) {
            db_exec("UPDATE book_issues SET returned_at = ? WHERE id = ?", [today(), $issue['id']]);
            db_exec("UPDATE books SET available_copies = CASE WHEN available_copies < total_copies THEN available_copies + 1 ELSE total_copies END WHERE id = ? AND institution_id = ?", [$issue['book_id'], $inst]);
        });
        json_success(['book' => book_row($issue['book_id'], $inst)], 'Book returned');
    }

    json_validation_error(['action' => 'Must be one of: add_book, issue, return']);
}

// DELETE book
$id = (string) query_param('id', '');
$book = book_row($id, $inst);
if (!$book) {
    json_not_found('Book not found');
}
if ($book['available_copies'] < $book['total_copies']) {
    json_error('CONFLICT', 'Copies of this book are still issued', 409);
}
db_exec("DELETE FROM books WHERE id = ? AND institution_id = ?", [$id, $inst]);
json_success(['id' => $id], 'Book deleted');
