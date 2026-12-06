/** Transport module UI — used by ADMIN and TRANSPORT_ADMIN dashboards. */
import { get, post, del } from '../api.js';
import { h, card, stat, dataTable, formModal, toast, icon, emptyState, confirmDialog, options, rerenderInto } from '../ui.js';

export async function renderTransport(root, _ctx, host = root) {
  const data = await get('admin/transport');
  const refresh = () => rerenderInto(host, (fresh) => renderTransport(fresh, _ctx, host));

  const addRoute = () => formModal({
    title: 'Add bus route', id: 'route-form', submitText: 'Add route', successMessage: 'Route added',
    fields: [
      { name: 'bus_number', label: 'Bus number', required: true, placeholder: 'KA-01-F-1234' },
      { name: 'route_name', label: 'Route name', required: true },
      { name: 'driver_name', label: 'Driver name', required: true },
      { name: 'driver_phone', label: 'Driver phone', type: 'tel', required: true },
    ],
    onSubmit: async (v) => { await post('admin/transport', { action: 'add_route', ...v }); await refresh(); },
  });

  const allocate = async (routeId) => {
    const students = (await get('admin/transport', { view: 'students' })).items;
    formModal({
      title: 'Allocate student', id: 'allocate-form', submitText: 'Allocate', successMessage: 'Student allocated',
      fields: [
        { name: 'route_id', label: 'Route', type: 'select', required: true, full: true, value: routeId, placeholder: 'Choose a route', options: options(data.items, 'id', (r) => `${r.bus_number} — ${r.route_name}`) },
        { name: 'student_id', label: 'Student', type: 'select', required: true, full: true, placeholder: 'Choose a student', options: options(students, 'id', (s) => `${s.name} (${s.enrollment_number})`) },
        { name: 'stop_name', label: 'Pickup stop', required: true },
        { name: 'pickup_time', label: 'Pickup time', required: true, placeholder: '07:15 AM' },
      ],
      onSubmit: async (v) => { await post('admin/transport', { action: 'allocate', ...v }); await refresh(); },
    });
  };

  root.replaceChildren(
    h('div', { class: 'grid grid-cols-2 gap-4' },
      stat('Routes', data.items.length, { iconName: 'bus', tone: 'amber' }),
      stat('Students allocated', data.total_allocated, { iconName: 'users', tone: 'green' })),
    h('div', { class: 'flex flex-wrap gap-2' },
      h('button', { type: 'button', class: 'btn-primary', id: 'route-add-btn', onclick: addRoute }, icon('plus'), 'Add route'),
      h('button', { type: 'button', class: 'btn-secondary', id: 'allocate-btn', disabled: !data.items.length, onclick: () => allocate('') }, 'Allocate student')),
    data.items.length ? h('div', { class: 'grid gap-6 xl:grid-cols-2', id: 'routes' }, data.items.map((r) => card({
      title: `${r.bus_number} · ${r.route_name}`, subtitle: `Driver: ${r.driver_name} · ${r.driver_phone}`, bodyClass: '',
      actions: [
        h('button', { type: 'button', class: 'btn-soft', onclick: () => allocate(r.id) }, 'Allocate'),
        h('button', { type: 'button', class: 'btn-icon btn-ghost text-rose-600', 'aria-label': 'Delete route', onclick: async () => {
          if (!(await confirmDialog(`Delete route ${r.bus_number}? Allocated students will be unassigned.`))) return;
          await del('admin/transport', { route_id: r.id }); toast('Route deleted'); await refresh();
        } }, icon('trash')),
      ],
      body: dataTable({
        rows: r.students, empty: 'No students on this route yet.', emptyIcon: 'users',
        columns: [
          { label: 'Student', render: (s) => `${s.student_name} (${s.enrollment_number})` },
          { label: 'Stop', key: 'stop_name' },
          { label: 'Pickup', key: 'pickup_time' },
          { label: '', render: (s) => h('button', { type: 'button', class: 'btn-ghost text-rose-600', onclick: async () => {
            await del('admin/transport', { allocation_id: s.id }); toast('Allocation removed'); await refresh();
          } }, 'Remove') },
        ],
      }),
    }))) : card({ body: emptyState('No bus routes yet. Add your first route to start allocating students.', 'bus') }),
  );
}
