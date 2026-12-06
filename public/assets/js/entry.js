/** public/index.html: redirect to the role dashboard, or to /login.html when signed out. */
import { api } from './api.js';

api('/api/auth/me.php', { redirectOn401: false })
  .then((me) => window.location.replace(me.dashboard))
  .catch(() => window.location.replace('/login.html'));
