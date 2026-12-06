/** Hostel module UI — used by ADMIN and HOSTEL_WARDEN dashboards. */
import { get, post, del } from '../api.js';
import { h, card, stat, dataTable, formModal, toast, icon, emptyState, badge, fmt, confirmDialog, options, rerenderInto } from '../ui.js';

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const MEALS = ['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'];

export async function renderHostel(root, _ctx, host = root) {
  const data = await get('admin/hostel');
  const refresh = () => rerenderInto(host, (fresh) => renderHostel(fresh, _ctx, host));

  const addRoom = () => formModal({
    title: 'Add room', id: 'room-form', submitText: 'Add room', successMessage: 'Room added',
    fields: [
      { name: 'building_name', label: 'Building', required: true },
      { name: 'room_number', label: 'Room number', required: true },
      { name: 'capacity', label: 'Capacity', type: 'number', min: 1, value: 2, required: true },
      { name: 'warden_name', label: 'Warden name' },
      { name: 'warden_phone', label: 'Warden phone', type: 'tel' },
    ],
    onSubmit: async (v) => { await post('admin/hostel', { action: 'add_room', ...v }); await refresh(); },
  });

  const allocate = async (roomId) => {
    const students = (await get('admin/hostel', { view: 'students' })).items;
    formModal({
      title: 'Allocate room', id: 'hostel-allocate-form', submitText: 'Allocate', successMessage: 'Room allocated',
      fields: [
        { name: 'room_id', label: 'Room', type: 'select', required: true, full: true, value: roomId, placeholder: 'Choose a room',
          options: options(data.rooms.filter((r) => r.occupied < r.capacity || r.id === roomId), 'id', (r) => `${r.building_name} ${r.room_number} (${r.occupied}/${r.capacity})`) },
        { name: 'student_id', label: 'Student', type: 'select', required: true, full: true, placeholder: 'Choose a student', options: options(students, 'id', (s) => `${s.name} (${s.enrollment_number})`) },
      ],
      onSubmit: async (v) => { await post('admin/hostel', { action: 'allocate', ...v }); await refresh(); },
    });
  };

  const editMenu = (day, meal, existing) => formModal({
    title: `${fmt.title(day)} · ${fmt.title(meal)}`, id: 'menu-form', submitText: 'Save menu', successMessage: 'Menu saved',
    fields: [
      { name: 'timings', label: 'Timings', required: true, value: existing?.timings || '', placeholder: '07:30 AM - 09:00 AM' },
      { name: 'menu_items', label: 'Menu items', type: 'textarea', required: true, full: true, value: existing?.menu_items || '' },
    ],
    onSubmit: async (v) => { await post('admin/hostel', { action: 'set_menu', day_of_week: day, meal_type: meal, ...v }); await refresh(); },
  });

  const totalBeds = data.rooms.reduce((s, r) => s + r.capacity, 0);
  const occupied = data.rooms.reduce((s, r) => s + r.occupied, 0);

  root.replaceChildren(
    h('div', { class: 'grid grid-cols-2 gap-4 lg:grid-cols-3' },
      stat('Rooms', data.rooms.length, { iconName: 'bed', tone: 'violet' }),
      stat('Beds occupied', `${occupied} / ${totalBeds}`, { iconName: 'users', tone: 'green' }),
      stat('Vacant beds', totalBeds - occupied, { iconName: 'layers', tone: 'sky' })),
    card({
      title: 'Rooms & allocations', id: 'rooms-card', bodyClass: '',
      actions: [
        h('button', { type: 'button', class: 'btn-primary', id: 'room-add-btn', onclick: addRoom }, icon('plus'), 'Add room'),
        h('button', { type: 'button', class: 'btn-secondary', id: 'hostel-allocate-btn', disabled: !data.rooms.length, onclick: () => allocate('') }, 'Allocate student'),
      ],
      body: dataTable({
        id: 'rooms-table', rows: data.rooms, empty: 'No rooms yet.', emptyIcon: 'bed',
        columns: [
          { label: 'Room', render: (r) => h('div', {}, h('div', { class: 'font-medium text-slate-900' }, `${r.building_name} · ${r.room_number}`), h('div', { class: 'text-xs text-slate-500' }, r.warden_name ? `Warden: ${r.warden_name}` : '')) },
          { label: 'Occupancy', render: (r) => badge(`${r.occupied}/${r.capacity}`, r.occupied >= r.capacity ? 'red' : 'green') },
          { label: 'Students', render: (r) => r.occupants.length ? h('div', { class: 'flex flex-wrap gap-1.5' }, r.occupants.map((o) => h('span', { class: 'inline-flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pl-2.5 pr-1 text-xs' }, o.student_name,
            h('button', { type: 'button', class: 'grid h-6 w-6 place-items-center rounded-full hover:bg-slate-200', 'aria-label': `Remove ${o.student_name}`, onclick: async () => {
              await del('admin/hostel', { allocation_id: o.id }); toast('Allocation removed'); await refresh();
            } }, icon('x', 'h-3.5 w-3.5'))))) : '—' },
          { label: '', render: (r) => h('div', { class: 'flex justify-end gap-2' },
            h('button', { type: 'button', class: 'btn-soft', disabled: r.occupied >= r.capacity, onclick: () => allocate(r.id) }, 'Allocate'),
            h('button', { type: 'button', class: 'btn-icon btn-ghost text-rose-600', 'aria-label': 'Delete room', onclick: async () => {
              if (!(await confirmDialog(`Delete room ${r.room_number}?`))) return;
              await del('admin/hostel', { room_id: r.id }); toast('Room deleted'); await refresh();
            } }, icon('trash'))) },
        ],
      }),
    }),
    card({
      title: 'Weekly mess menu', subtitle: 'Click a meal to edit', id: 'mess-card',
      body: h('div', { class: 'grid gap-4 sm:grid-cols-2 xl:grid-cols-4' }, DAYS.map((d) => h('div', { class: `rounded-2xl p-3 ring-1 ${d === data.today ? 'bg-orange-50/60 ring-orange-200' : 'bg-white ring-slate-100'}` },
        h('div', { class: 'mb-2 flex items-center justify-between' }, h('h3', { class: 'text-sm font-semibold' }, fmt.title(d)), d === data.today ? badge('Today', 'amber') : null),
        h('ul', { class: 'space-y-1.5' }, MEALS.map((m) => {
          const entry = data.mess_menu.find((x) => x.day_of_week === d && x.meal_type === m);
          return h('li', {}, h('button', { type: 'button', class: 'w-full rounded-xl px-2.5 py-2 text-left hover:bg-slate-50', onclick: () => editMenu(d, m, entry) },
            h('div', { class: 'text-xs font-semibold text-orange-700' }, fmt.title(m), entry ? ` · ${entry.timings}` : ''),
            h('div', { class: 'text-xs text-slate-600' }, entry ? entry.menu_items : 'Not set')));
        }))))) || emptyState('No menu yet.', 'food'),
    }),
  );
}
