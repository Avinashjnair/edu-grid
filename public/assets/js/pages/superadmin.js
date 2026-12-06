/** Global SuperAdmin: onboard institutions, set plan tier, toggle feature modules, create institution admins. */
import { get, post, patch } from '../api.js';
import { h, card, stat, dataTable, formModal, toast, badge, fmt, icon, errorBox } from '../ui.js';
import { bootLayout } from '../layout.js';

const FLAGS = [
  ['is_assignments_enabled', 'Assignments'], ['is_fees_enabled', 'Fees'], ['is_library_enabled', 'Library'],
  ['is_transport_enabled', 'Transport'], ['is_hostel_enabled', 'Hostel'], ['is_notices_enabled', 'Notices'],
];
const TIERS = [{ value: 'STARTER', label: 'Starter' }, { value: 'GROWTH', label: 'Growth' }, { value: 'ENTERPRISE', label: 'Enterprise' }];

function flagSwitch(inst, flag, label, onChange) {
  const btn = h('button', {
    type: 'button', role: 'switch', class: 'switch', 'aria-checked': String(!!inst[flag]), 'aria-label': `${label} for ${inst.name}`,
    'data-flag': flag, 'data-inst': inst.subdomain,
  });
  btn.addEventListener('click', async () => {
    const next = btn.getAttribute('aria-checked') !== 'true';
    btn.setAttribute('aria-checked', String(next));
    btn.disabled = true;
    try { await patch('superadmin/institutions', { id: inst.id, [flag]: next }); toast(`${label} ${next ? 'enabled' : 'disabled'} for ${inst.name}`); onChange?.(); }
    catch (e) { btn.setAttribute('aria-checked', String(!next)); toast(e.message, 'error'); }
    finally { btn.disabled = false; }
  });
  return h('span', { class: 'switch-wrap' }, btn);
}

async function renderInstitutions(root, ctx) {
  const data = await get('superadmin/institutions');
  const create = () => formModal({
    title: 'Onboard institution', id: 'institution-form', submitText: 'Create institution', successMessage: 'Institution created', wide: true,
    description: 'Creates the school with tier-default modules and its primary Institution Admin account.',
    fields: [
      { name: 'name', label: 'Institution name', required: true, full: true },
      { name: 'subdomain', label: 'Subdomain', required: true, placeholder: 'greenwood', hint: 'Lowercase letters, numbers, hyphens.' },
      { name: 'plan_tier', label: 'Plan tier', type: 'select', required: true, value: 'STARTER', options: TIERS },
      { name: 'admin_name', label: 'Admin full name', required: true },
      { name: 'admin_email', label: 'Admin email', type: 'email', required: true },
      { name: 'admin_password', label: 'Temporary admin password', full: true, hint: 'Optional. The admin must change it at first login.' },
    ],
    onSubmit: async (v) => { await post('superadmin/institutions', Object.fromEntries(Object.entries(v).filter(([, x]) => x !== ''))); ctx.rerender(); },
  });
  const addAdmin = (inst) => formModal({
    title: `Add admin · ${inst.name}`, id: 'admin-form', submitText: 'Create admin', successMessage: 'Institution admin created',
    fields: [
      { name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true },
      { name: 'password', label: 'Temporary password', full: true },
    ],
    onSubmit: async (v) => { await post('superadmin/institutions', { action: 'create_admin', institution_id: inst.id, ...Object.fromEntries(Object.entries(v).filter(([, x]) => x !== '')) }); ctx.rerender(); },
  });
  const tierSelect = (inst) => {
    const sel = h('select', { class: 'input w-36', 'aria-label': `Plan tier for ${inst.name}`, 'data-tier-for': inst.subdomain }, TIERS.map((t) => h('option', { value: t.value, selected: t.value === inst.plan_tier }, t.label)));
    sel.addEventListener('change', async () => {
      try { await patch('superadmin/institutions', { id: inst.id, plan_tier: sel.value }); toast(`${inst.name} moved to ${fmt.title(sel.value)}`); }
      catch (e) { toast(e.message, 'error'); sel.value = inst.plan_tier; }
    });
    return sel;
  };

  const students = data.items.reduce((s, i) => s + i.student_count, 0);
  root.append(
    h('div', { class: 'grid grid-cols-2 gap-4 lg:grid-cols-3' },
      stat('Institutions', data.total, { iconName: 'building', tone: 'brand' }),
      stat('Students (all schools)', students, { iconName: 'grad', tone: 'green' }),
      stat('Enterprise schools', data.items.filter((i) => i.plan_tier === 'ENTERPRISE').length, { iconName: 'globe', tone: 'violet' })),
    card({
      id: 'institutions-card', title: 'Institutions', subtitle: 'Plan tier & feature modules per school', bodyClass: '',
      actions: h('button', { type: 'button', class: 'btn-primary', id: 'inst-add-btn', onclick: create }, icon('plus'), 'Onboard institution'),
      body: dataTable({
        id: 'institutions-table', rows: data.items, empty: 'No institutions yet.', emptyIcon: 'building',
        rowAttrs: (i) => ({ 'data-subdomain': i.subdomain }),
        columns: [
          { label: 'Institution', render: (i) => h('div', {}, h('div', { class: 'font-medium text-slate-900' }, i.name), h('div', { class: 'text-xs text-slate-500' }, `${i.subdomain} · ${i.student_count} students · ${i.user_count} users`)) },
          { label: 'Plan', render: tierSelect },
          ...FLAGS.map(([flag, label]) => ({ label, render: (i) => flagSwitch(i, flag, label) })),
          { label: '', render: (i) => h('button', { type: 'button', class: 'btn-ghost', onclick: () => addAdmin(i) }, 'Add admin') },
        ],
      }),
    }),
    h('p', { class: 'text-xs text-slate-500' }, 'Tip: modules can be toggled independently of the plan tier (e.g. for trials). ', badge('Starter', 'slate'), ' ', badge('Growth', 'blue'), ' ', badge('Enterprise', 'violet')),
  );
}

bootLayout({
  roles: ['GLOBAL_ADMIN'],
  subtitle: 'Platform administration',
  sections: [{ id: 'institutions', label: 'Institutions', icon: 'building', title: 'Platform Overview', render: renderInstitutions }],
}).catch((e) => document.getElementById('app').replaceChildren(errorBox(e)));
