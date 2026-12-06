/** Fees module UI — used by ADMIN and ACCOUNTANT dashboards. */
import { get, post, patch, del } from '../api.js';
import { h, card, stat, dataTable, formModal, toast, fmt, icon, statusBadge, confirmDialog, options, segmented, rerenderInto } from '../ui.js';

export async function renderFees(root, _ctx, state = { status: '' }, host = root) {
  const [data, students, classes] = await Promise.all([
    get('admin/fees', { status: state.status, limit: 100 }),
    get('admin/fees', { view: 'students' }),
    get('admin/classes').catch(() => ({ items: [] })), // ADMIN only; accountants bill per student
  ]);
  const refresh = (s = state) => rerenderInto(host, (fresh) => renderFees(fresh, _ctx, s, host));

  const createInvoice = () => formModal({
    title: 'Create invoice', id: 'invoice-form', submitText: 'Create invoice', successMessage: 'Invoice created',
    description: 'Bill a single student, or every student enrolled in a class.',
    fields: [
      { name: 'student_id', label: 'Student', type: 'select', placeholder: 'Choose a student', full: true, options: options(students.items, 'id', (s) => `${s.name} (${s.enrollment_number})`) },
      ...(classes.items.length ? [{ name: 'class_id', label: '…or whole class', type: 'select', placeholder: '— none —', full: true, options: options(classes.items, 'id', (c) => `${c.name} · ${c.subject_name}`) }] : []),
      { name: 'title', label: 'Title', required: true, full: true, placeholder: 'e.g. Term 3 Tuition Fee' },
      { name: 'amount', label: 'Amount (₹)', type: 'number', min: 1, step: '0.01', required: true },
      { name: 'due_date', label: 'Due date', type: 'date', required: true },
    ],
    onSubmit: async (v) => {
      const body = { title: v.title, amount: v.amount, due_date: v.due_date };
      if (v.student_id) body.student_id = v.student_id; else if (v.class_id) body.class_id = v.class_id;
      await post('admin/fees', body);
      await refresh();
    },
  });

  const setStatus = async (inv, status) => {
    await patch('admin/fees', { id: inv.id, status });
    toast(status === 'PAID' ? 'Marked as paid' : 'Marked as pending');
    await refresh();
  };

  root.replaceChildren(
    h('div', { class: 'grid grid-cols-2 gap-4 lg:grid-cols-3' },
      stat('Collected', fmt.money(data.summary.collected), { iconName: 'wallet', tone: 'green' }),
      stat('Outstanding', fmt.money(data.summary.outstanding), { iconName: 'clock', tone: 'amber' }),
      stat('Overdue invoices', data.summary.overdue_count, { iconName: 'alert', tone: 'red' })),
    card({
      title: 'Fee invoices', id: 'fees-card', bodyClass: '',
      actions: [
        segmented([{ value: '', label: 'All' }, { value: 'PENDING', label: 'Pending' }, { value: 'OVERDUE', label: 'Overdue' }, { value: 'PAID', label: 'Paid' }],
          state.status, (s) => refresh({ status: s })),
        h('button', { type: 'button', class: 'btn-primary', id: 'invoice-add-btn', onclick: createInvoice }, icon('plus'), 'New invoice'),
      ],
      body: dataTable({
        id: 'fees-table', rows: data.items, empty: 'No invoices found.', emptyIcon: 'wallet',
        columns: [
          { label: 'Student', render: (r) => h('div', {}, h('div', { class: 'font-medium text-slate-900' }, r.student_name), h('div', { class: 'text-xs text-slate-500' }, r.enrollment_number)) },
          { label: 'Invoice', key: 'title' },
          { label: 'Amount', render: (r) => h('span', { class: 'font-semibold' }, fmt.money(r.amount)) },
          { label: 'Due', render: (r) => fmt.date(r.due_date) },
          { label: 'Status', render: (r) => statusBadge(r.status) },
          { label: '', render: (r) => h('div', { class: 'flex justify-end gap-2' },
            r.status === 'PAID'
              ? h('button', { type: 'button', class: 'btn-ghost', onclick: () => setStatus(r, 'PENDING') }, 'Undo')
              : h('button', { type: 'button', class: 'btn-soft', 'data-action': 'mark-paid', onclick: () => setStatus(r, 'PAID') }, 'Mark paid'),
            h('button', { type: 'button', class: 'btn-icon btn-ghost text-rose-600', 'aria-label': 'Delete invoice', onclick: async () => {
              if (!(await confirmDialog(`Delete invoice "${r.title}" for ${r.student_name}?`))) return;
              await del('admin/fees', { id: r.id }); toast('Invoice deleted'); await refresh();
            } }, icon('trash'))) },
        ],
      }),
    }),
  );
}
