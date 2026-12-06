/**
 * Specialist staff dashboards (Enterprise): LIBRARIAN, ACCOUNTANT, TRANSPORT_ADMIN, HOSTEL_WARDEN.
 * The page declares its role/module via <body data-role data-module>.
 */
import { get } from '../api.js';
import { errorBox, lockedState } from '../ui.js';
import { bootLayout } from '../layout.js';
import { noticesWidget } from '../widgets.js';
import { renderLibrary } from '../modules/library.js';
import { renderFees } from '../modules/fees.js';
import { renderTransport } from '../modules/transport.js';
import { renderHostel } from '../modules/hostel.js';

const MODULES = {
  library: { label: 'Library', icon: 'book', title: 'Library Management', render: renderLibrary },
  fees: { label: 'Fees', icon: 'wallet', title: 'Fees & Invoices', render: renderFees },
  transport: { label: 'Transport', icon: 'bus', title: 'Transport Management', render: renderTransport },
  hostel: { label: 'Hostel', icon: 'bed', title: 'Hostel Management', render: renderHostel },
};

const { role, module } = document.body.dataset;
const m = MODULES[module];

bootLayout({
  roles: [role],
  sections: [
    {
      id: module, label: m.label, icon: m.icon, title: m.title,
      render: async (root, ctx) => {
        if (!ctx.modules[module]) { root.append(lockedState(`The ${m.label} module is currently disabled for your institution. Please contact your administrator.`)); return; }
        await m.render(root, ctx);
      },
    },
    {
      id: 'notices', label: 'Notices', icon: 'megaphone', module: 'notices',
      render: async (root) => { const d = await get('/api/common/notices.php'); root.append(noticesWidget(d.items, { limit: 20 })); },
    },
  ],
}).catch((e) => document.getElementById('app').replaceChildren(errorBox(e)));

