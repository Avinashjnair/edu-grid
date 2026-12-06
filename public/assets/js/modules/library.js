/** Library module UI — used by ADMIN and LIBRARIAN dashboards. */
import { get, post, del } from '../api.js';
import { h, card, stat, dataTable, formModal, toast, badge, fmt, icon, confirmDialog, options, rerenderInto } from '../ui.js';

export async function renderLibrary(root, _ctx, host = root) {
  const [books, issues] = await Promise.all([
    get('admin/library', { view: 'books', limit: 100 }),
    get('admin/library', { view: 'issues', status: 'active' }),
  ]);
  const refresh = () => rerenderInto(host, (fresh) => renderLibrary(fresh, _ctx, host));

  const addBook = () => formModal({
    title: 'Add book', id: 'book-form', submitText: 'Add book', successMessage: 'Book added',
    fields: [
      { name: 'title', label: 'Title', required: true, full: true },
      { name: 'author', label: 'Author', required: true },
      { name: 'isbn', label: 'ISBN' },
      { name: 'total_copies', label: 'Copies', type: 'number', min: 1, value: 1, required: true },
    ],
    onSubmit: async (v) => { await post('admin/library', { action: 'add_book', ...v }); await refresh(); },
  });

  const issueBook = async (bookId) => {
    const students = (await get('admin/library', { view: 'students' })).items;
    const available = books.items.filter((b) => b.available_copies > 0);
    const due = new Date(Date.now() + 14 * 864e5);
    formModal({
      title: 'Issue book', id: 'issue-form', submitText: 'Issue book', successMessage: 'Book issued',
      fields: [
        { name: 'book_id', label: 'Book', type: 'select', required: true, full: true, value: bookId, placeholder: 'Choose a book', options: options(available, 'id', (b) => `${b.title} — ${b.available_copies} available`) },
        { name: 'student_id', label: 'Student', type: 'select', required: true, full: true, placeholder: 'Choose a student', options: options(students, 'id', (s) => `${s.name} (${s.enrollment_number})`) },
        { name: 'due_date', label: 'Due date', type: 'date', required: true, value: due.toISOString().slice(0, 10), min: fmt.today() },
      ],
      onSubmit: async (v) => { await post('admin/library', { action: 'issue', ...v }); await refresh(); },
    });
  };

  const returnBook = async (issue) => {
    if (!(await confirmDialog(`Mark "${issue.title}" as returned by ${issue.student_name}?`, { title: 'Return book', confirmText: 'Mark returned', danger: false }))) return;
    await post('admin/library', { action: 'return', issue_id: issue.id });
    toast('Book returned');
    await refresh();
  };

  root.replaceChildren(
    h('div', { class: 'grid grid-cols-2 gap-4 lg:grid-cols-4' },
      stat('Titles', books.total, { iconName: 'book', tone: 'sky' }),
      stat('Copies available', books.items.reduce((s, b) => s + b.available_copies, 0), { iconName: 'layers', tone: 'green' }),
      stat('Books issued', books.stats.active_issues, { iconName: 'clipboard', tone: 'violet' }),
      stat('Overdue', books.stats.overdue, { iconName: 'alert', tone: 'red' })),
    card({
      title: 'Issued books', subtitle: 'Currently borrowed, with due-date countdown', id: 'issues-card',
      actions: h('button', { type: 'button', class: 'btn-primary', id: 'issue-book-btn', onclick: () => issueBook('') }, icon('plus'), 'Issue book'),
      bodyClass: '',
      body: dataTable({
        id: 'issues-table', rows: issues.items, empty: 'No books are currently issued.', emptyIcon: 'book',
        rowAttrs: (r) => ({ 'data-issue-id': r.id }),
        columns: [
          { label: 'Book', render: (r) => h('div', {}, h('div', { class: 'font-medium text-slate-900' }, r.title), h('div', { class: 'text-xs text-slate-500' }, r.author)) },
          { label: 'Student', render: (r) => `${r.student_name} (${r.enrollment_number})` },
          { label: 'Issued', render: (r) => fmt.date(r.issued_at) },
          { label: 'Due', render: (r) => badge(fmt.daysLeft(r.days_left), r.is_overdue ? 'red' : r.days_left <= 3 ? 'amber' : 'green') },
          { label: '', render: (r) => h('button', { type: 'button', class: 'btn-secondary', 'data-action': 'return', onclick: () => returnBook(r) }, 'Return') },
        ],
      }),
    }),
    card({
      title: 'Book inventory', id: 'books-card', bodyClass: '',
      actions: h('button', { type: 'button', class: 'btn-secondary', id: 'add-book-btn', onclick: addBook }, icon('plus'), 'Add book'),
      body: dataTable({
        id: 'books-table', rows: books.items, empty: 'No books yet — add your first title.', emptyIcon: 'book',
        rowAttrs: (r) => ({ 'data-book-id': r.id }),
        columns: [
          { label: 'Title', render: (r) => h('span', { class: 'font-medium text-slate-900' }, r.title) },
          { label: 'Author', key: 'author' },
          { label: 'ISBN', key: 'isbn' },
          { label: 'Available', render: (r) => h('span', { 'data-available': String(r.available_copies) }, `${r.available_copies} / ${r.total_copies}`) },
          { label: '', render: (r) => h('div', { class: 'flex justify-end gap-2' },
            h('button', { type: 'button', class: 'btn-soft', disabled: r.available_copies < 1, onclick: () => issueBook(r.id) }, 'Issue'),
            h('button', { type: 'button', class: 'btn-icon btn-ghost text-rose-600', 'aria-label': `Delete ${r.title}`, onclick: async () => {
              if (!(await confirmDialog(`Delete "${r.title}" from the inventory?`))) return;
              try { await del('admin/library', { id: r.id }); toast('Book deleted'); await refresh(); } catch (e) { toast(e.message, 'error'); }
            } }, icon('trash'))) },
        ],
      }),
    }),
  );
}
