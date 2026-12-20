import { S, loadMe, sb } from './api.js';
import { login, changePassword, pending } from './v_auth.js';
import { hodHome, work, duties, facultyView, facultyBulk } from './v_hod.js';
import { facultyList, facultyForm } from './v_prof.js';
import { entries } from './v_entries.js';
import { approvals, pendingBanner } from './v_appr.js';
import { facHome, addTask, facDuties } from './v_fac.js';
import { taskDetail, dutyDetail, reports } from './v_shared.js';
import { esc } from './ui.js';
import { initNativeAuth } from './native.js';
import './style.css';
import './compact.css';

const app = document.getElementById('app');
const LOGO_FB = 'https://raw.githubusercontent.com/banujjcetcse12-droid/department-task/dev/public/logo.png';
const imgTag = (w, h) => `<img src="/logo.png" onerror="this.onerror=null;this.src='${LOGO_FB}'" alt="JJ College of Engineering and Technology" width="${w}" height="${h}">`;
const DEPT = 'Department of Computer Science and Engineering';
const BRAND_HERO = `<div class="hero"><div class="hero-card">${imgTag(280, 87)}</div><div class="hero-dept">${DEPT}</div></div>`;
const BRAND_BAR = `<div class="brandbar">${imgTag(132, 41)}<span>${DEPT}</span></div>`;
const R = (pat, fn, roles) => ({ keys: pat.split('/').filter(Boolean), fn, roles });
const routes = [
  R('/login', login), R('/pending', pending, ['faculty']), R('/change-password', changePassword, ['hod', 'faculty']),
  R('/', async (p) => { if (S.me.role !== 'hod') return facHome(p); const [v, b] = await Promise.all([hodHome(p), pendingBanner()]); v.html = v.html.replace('<div class="grid2"><a class="btn sm"', b + '<div class="grid2"><a class="btn sm"'); return v; }, ['hod', 'faculty']),
  R('/work', work, ['hod']), R('/duties', (p) => (S.me.role === 'hod' ? duties(p) : facDuties(p)), ['hod', 'faculty']),
  R('/reports', reports, ['hod', 'faculty']),
  R('/entries', entries, ['hod']), R('/approvals', approvals, ['hod']), R('/faculty', facultyList, ['hod']), R('/faculty/bulk', facultyBulk, ['hod']), R('/faculty/:id', facultyForm, ['hod']), R('/faculty/:id/view', facultyView, ['hod']),
  R('/task/:id', taskDetail, ['hod', 'faculty']), R('/duty/:id', dutyDetail, ['hod', 'faculty']),
  R('/add', addTask, ['faculty']),
];

function safeDecode(s) { try { return decodeURIComponent(s); } catch { return s; } }
function match(path) {
  const parts = path.split('/').filter(Boolean);
  for (const r of routes) {
    if (r.keys.length !== parts.length) continue;
    const params = {};
    if (r.keys.every((k, i) => (k[0] === ':' ? ((params[k.slice(1)] = safeDecode(parts[i])), true) : k === parts[i]))) return { r, params };
  }
  return null;
}

let token = 0;
async function render() {
  const my = ++token;
  const raw = location.hash.slice(1) || '/';
  const [path, qs = ''] = raw.split('?');
  const q = Object.fromEntries(new URLSearchParams(qs));
  try { await loadMe(); } catch (e) {
    app.innerHTML = `<div class="pad" style="padding-top:120px"><div class="err" role="alert">${esc(e.message)}</div><button class="btn" id="retry">Retry</button></div>`;
    document.getElementById('retry').addEventListener('click', render); return;
  }
  const m = match(path) || match('/');
  if (path !== '/login' && !S.me) { sessionStorage.setItem('next', '#' + raw); location.hash = '#/login'; return; }
  if (path === '/login' && S.me) { location.hash = '#/'; return; }
  if (S.me && S.me.role === 'faculty' && S.me.approval !== 'approved' && path !== '/pending') { location.hash = '#/pending'; return; }
  if (S.me && path === '/pending' && S.me.approval === 'approved') { location.hash = '#/'; return; }
  if (S.me && S.me.must_change_password && path !== '/change-password') { location.hash = '#/change-password'; return; }
  if (m.r.roles && !m.r.roles.includes(S.me.role)) { location.hash = '#/'; return; }
  app.innerHTML = '<div class="empty" style="padding-top:120px">Loading…</div>';
  try {
    const v = await m.r.fn({ ...m.params, q });
    if (my !== token) return;
    app.innerHTML = (path === '/login' ? BRAND_HERO : path === '/' ? BRAND_BAR : '') + v.html; window.scrollTo(0, 0);
    v.bind && v.bind(app);
  } catch (e) {
    if (my !== token) return;
    app.innerHTML = `<div class="pad" style="padding-top:80px"><div class="err" role="alert">${esc(e.message || 'Something went wrong')}</div><a class="btn sec" href="#/">Go home</a></div>`;
  }
}
initNativeAuth();
window.addEventListener('hashchange', render);
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { S.me = null; if (!location.hash.startsWith('#/login')) location.hash = '#/login'; } });
render();
