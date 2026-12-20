import { Capacitor } from '@capacitor/core';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
export const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const fmtDate = (s) => { if (!s) return '-'; const [y, m, d] = s.slice(0, 10).split('-'); return `${+d} ${MON[+m - 1]} ${y}`; };
export const fmtDateTs = (ts) => (ts ? fmtDate(iso(new Date(ts))) : '-');
export const fmtDateShort = (s) => { if (!s) return '-'; const [, m, d] = s.slice(0, 10).split('-'); return `${+d} ${MON[+m - 1]}`; };
export const fmtTime = (t) => { if (!t) return ''; const [h, m] = t.split(':'); const hh = +h % 12 || 12; return `${hh}:${m} ${+h < 12 ? 'AM' : 'PM'}`; };
export const fmtStamp = (ts) => { if (!ts) return ''; const d = new Date(ts); return `${fmtDate(iso(d))}, ${fmtTime(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`)}`; };

export function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}

export const STATUS_CLASS = { Pending: 'amb', 'In progress': '', Acknowledged: '', Completed: 'grn' };
export const chip = (t, cls = '') => `<span class="chip ${cls}">${esc(t)}</span>`;
export const statusChip = (s) => chip(s, STATUS_CLASS[s] || '');

const P = {
  home: 'M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  work: 'M9 4h6v3H9z M7 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-1 M9 14l2 2 4-4',
  duty: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M4 10h16 M8 3v4 M16 3v4',
  rep: 'M5 20V10 M12 20V4 M19 20v-7',
  fac: 'M16 20v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1 M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M20 20v-1a4 4 0 0 0-3-3.9 M15.5 4.2a3.5 3.5 0 0 1 0 6.6',
  plus: 'M12 5v14 M5 12h14', back: 'M15 5l-7 7 7 7', dl: 'M12 4v11 M7 11l5 5 5-5 M5 20h14',
};
export const icon = (n, s = 24) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${P[n]}"/></svg>`;

export const header = (title, { sub = '', back = '', right = '' } = {}) => `<header class="top">${back ? `<a href="#${back}" aria-label="Back" style="display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin-left:-10px;color:var(--ink)">${icon('back')}</a>` : ''}<div class="grow"><h1>${esc(title)}</h1>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>${right}</header>`;
export const reportBtn = (qs, label = 'Report') => `<a class="btn sec sm" href="#/reports${qs}">${icon('dl', 18)}${label}</a>`;

export function nav(role, active) {
  const items = role === 'hod'
    ? [['/', 'home', 'Home'], ['/work', 'work', 'Work'], ['/duties', 'duty', 'Duties'], ['/entries', 'rep', 'Entries'], ['/reports', 'rep', 'Reports'], ['/faculty', 'fac', 'Faculty']]
    : [['/', 'work', 'Tasks'], ['/duties', 'duty', 'Duties'], ['/reports', 'rep', 'Reports']];
  return `<nav class="bar" aria-label="Main"><div style="grid-template-columns:repeat(${items.length},minmax(0,1fr))">${items.map(([h, i, l]) => `<a href="#${h}" class="${active === h ? 'on' : ''}">${icon(i)}${l}</a>`).join('')}</div></nav>`;
}

export function row(href, title, sub, right) {
  return `<a class="card tight row" href="${href}"><div style="min-width:0"><div class="ttl">${esc(title)}</div><div class="mut" style="margin-top:3px">${sub}</div></div><div style="flex:none">${right}</div></a>`;
}

export function ask({ title, body = '', ok = 'OK', cancel = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog" class="stack"><h2>${esc(title)}</h2><div>${body}</div><div class="grid2">${cancel ? `<button class="btn sec" value="x">${cancel}</button>` : '<span></span>'}<button class="btn ${danger ? 'danger' : ''}" value="ok">${ok}</button></div></form>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => { const v = d.returnValue === 'ok' ? d : null; resolve(v ? { root: d } : null); setTimeout(() => d.remove(), 0); });
    d.showModal();
  });
}
// ask() resolves before removal, so callers read inputs from the returned root synchronously.

export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('Copied'); } catch (_) { toast('Copy failed'); }
}

export async function saveFile(name, mime, blob) {
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const b64 = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(blob); });
    const f = await Filesystem.writeFile({ path: name, data: b64, directory: Directory.Cache });
    await Share.share({ title: name, url: f.uri });
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
}

export const genPassword = () => {
  const c = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const a = crypto.getRandomValues(new Uint32Array(8));
  return [...a].map((n) => c[n % c.length]).join('') + '@7';
};
