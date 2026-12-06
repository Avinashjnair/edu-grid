/** Login page: inline errors (401 / 429), redirect to the role dashboard on success. */
import { api, ApiError } from './api.js';

const form = document.getElementById('login-form');
const errorEl = document.getElementById('login-error');
const btn = document.getElementById('login-btn');
const pw = document.getElementById('password');

// Already signed in? Go straight to the dashboard.
api('/api/auth/me.php', { redirectOn401: false }).then((me) => window.location.replace(me.dashboard)).catch(() => {});

document.getElementById('toggle-password').addEventListener('click', (e) => {
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  e.currentTarget.textContent = show ? 'Hide' : 'Show';
  e.currentTarget.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
});

const showError = (msg) => { errorEl.textContent = msg; errorEl.hidden = false; };

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorEl.hidden = true;
  const email = document.getElementById('email').value.trim();
  const password = pw.value;
  if (!email || !password) { showError('Please enter your email and password.'); return; }
  btn.disabled = true;
  btn.textContent = 'Signing in…';
  try {
    const data = await api('/api/auth/login.php', { method: 'POST', body: { email, password }, redirectOn401: false });
    window.location.replace(data.redirect);
  } catch (err) {
    if (err instanceof ApiError && err.status === 429) showError(err.message);
    else if (err instanceof ApiError && err.status === 401) showError('Invalid email or password.');
    else if (err instanceof ApiError && err.details?.email) showError('Please enter a valid email address.');
    else showError(err.message || 'Could not sign in. Please try again.');
    btn.disabled = false;
    btn.textContent = 'Sign in';
  }
});
