import * as api from './api.js';
import { $, $$, esc, header, nav, chip, statusChip, fmtDate, today, iso, row } from './ui.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const KINDS = [['all', 'All'], ['regular', 'Individual work'], ['assigned', 'Assigned work'], ['duty', 'Duties']];
const SECTIONS = [['regular', 'Individual work entries'], ['assigned', 'Assigned work'], ['duty', 'Duties']];

export async function entries() {
  const fac = await api.faculty(true);
  const n = new Date();
  const st = { y: n.getFullYear(), m: n.getMonth(), view: 'list', kind: 'all', q: '', sel: today(), data: [] };

  const load = async () => {
    const from = iso(new Date(st.y, st.m, 1)), to = iso(new Date(st.y, st.m + 1, 0));
    const [t, d] = await Promise.all([api.tasks({ from, to }), api.duties({ from, to })]);
    st.data = [
      ...t.map((x) => ({ ...x, type: x.kind === 'assigned' ? 'assigned' : 'regular', date: x.task_date, title: x.description, href: '#/task/' + x.id, sub: (x.kind === 'assigned' ? 'Assigned by ' + (x.assigned_by || '-') + (x.due_date ? ' · due ' + fmtDate(x.due_date) : '') : (x.task_type || 'Regular work')) })),
      ...d.map((x) => ({ ...x, type: 'duty', date: x.duty_date, title: x.duty_type, href: '#/duty/' + x.id, sub: x.place })),
    ];
  };
  const visible = () => {
    const q = st.q.trim().toLowerCase();
    return st.data.filter((x) => (st.kind === 'all' || x.type === st.kind) && (!q || (x.faculty?.full_name || '').toLowerCase().includes(q)));
  };
  const card = (x) => row(x.href, x.title, `${esc(x.faculty?.full_name || '')} · ${fmtDate(x.date)}${x.sub ? ' · ' + esc(x.sub) : ''}`, `<div class="stack" style="gap:4px;align-items:flex-end">${statusChip(x.status)}${x.verified_at ? chip('Verified', 'grn') : x.submitted_at ? chip('To verify', 'amb') : ''}</div>`);
  const list = (rows) => rows.length ? `<div class="stack s10">${rows.map(card).join('')}</div>` : '<div class="empty">Nothing here.</div>';

  return {
    html: `${header('Entries', { sub: 'Everything faculty have logged or been given' })}<div class="pad" id="box"></div>${nav('hod', '/entries')}`,
    bind(root) {
      const box = $('#box', root);
      const draw = () => {
        const rows = visible();
        const first = new Date(st.y, st.m, 1), days = new Date(st.y, st.m + 1, 0).getDate();
        const withDot = new Set(rows.map((x) => x.date));
        let body;
        if (st.view === 'cal') {
          const cells = [];
          for (let i = 0; i < first.getDay(); i++) cells.push('<span></span>');
          for (let d = 1; d <= days; d++) {
            const ds = iso(new Date(st.y, st.m, d));
            cells.push(`<button type="button" data-d="${ds}" class="${ds === st.sel ? 'sel' : ds === today() ? 'today' : ''}" aria-label="${fmtDate(ds)}${withDot.has(ds) ? ', has entries' : ''}"><span>${d}</span>${withDot.has(ds) ? '<i></i>' : ''}</button>`);
          }
          const day = rows.filter((x) => x.date === st.sel);
          body = `<div class="card"><div class="cal">${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => `<div class="wd">${w}</div>`).join('')}${cells.join('')}</div></div>
<section><h2 style="margin-bottom:10px">On ${fmtDate(st.sel)} (${day.length})</h2>${list(day)}</section>`;
        } else {
          const secs = SECTIONS.filter(([k]) => st.kind === 'all' || st.kind === k).map(([k, label]) => {
            const g = rows.filter((x) => x.type === k).sort((a, b) => (k === 'duty' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
            return `<section><h2 style="margin-bottom:10px">${label} (${g.length})</h2>${list(g)}</section>`;
          });
          body = secs.join('');
        }
        const keep = document.activeElement && document.activeElement.id === 'fq';
        const pos = keep ? document.activeElement.selectionStart : 0;
        box.innerHTML = `<div class="card stack">
<div><label class="l" for="fq">Faculty name</label><input id="fq" type="search" list="fl" placeholder="Type a name to filter" value="${esc(st.q)}" autocomplete="off"><datalist id="fl">${fac.map((f) => `<option value="${esc(f.full_name)}"></option>`).join('')}</datalist></div>
<div class="row" style="gap:8px"><button class="btn sec sm" id="pv" aria-label="Previous month">&lsaquo;</button><h2>${MONTHS[st.m]} ${st.y}</h2><button class="btn sec sm" id="nx" aria-label="Next month">&rsaquo;</button></div>
<div class="row wrap" style="justify-content:flex-start;gap:8px" role="group" aria-label="View">${[['list', 'List'], ['cal', 'Calendar']].map(([k, l]) => `<button type="button" class="pill ${st.view === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div>
<div class="row wrap" style="justify-content:flex-start;gap:8px" role="group" aria-label="Type">${KINDS.map(([k, l]) => `<button type="button" class="pill f ${st.kind === k ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div></div>
${body}`;
        if (keep) { const i = $('#fq', box); i.focus(); try { i.setSelectionRange(pos, pos); } catch (_) { /* search input */ } }
        $('#fq', box).addEventListener('input', (e) => { st.q = e.target.value; draw(); });
        $$('[data-v]', box).forEach((b) => b.addEventListener('click', () => { st.view = b.dataset.v; draw(); }));
        $$('[data-k]', box).forEach((b) => b.addEventListener('click', () => { st.kind = b.dataset.k; draw(); }));
        $$('[data-d]', box).forEach((b) => b.addEventListener('click', () => { st.sel = b.dataset.d; draw(); }));
        const go = async (dm) => {
          st.m += dm; if (st.m < 0) { st.m = 11; st.y--; } if (st.m > 11) { st.m = 0; st.y++; }
          st.sel = iso(new Date(st.y, st.m, 1));
          box.style.opacity = '.5';
          try { await load(); } finally { box.style.opacity = ''; }
          draw();
        };
        $('#pv', box).addEventListener('click', () => go(-1));
        $('#nx', box).addEventListener('click', () => go(1));
      };
      load().then(draw).catch((e) => { box.innerHTML = `<div class="err" role="alert">${esc(e.message)}</div>`; });
    },
  };
}
