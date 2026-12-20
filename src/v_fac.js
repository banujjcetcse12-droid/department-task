import * as api from './api.js';
import { attachField, uploadFiles, checkFiles } from './attach.js';
import { S } from './api.js';
import { $, $$, esc, header, nav, icon, chip, statusChip, fmtDate, fmtDateShort, toast, today, row, reportBtn } from './ui.js';
import { signOut } from './api.js';

export async function facHome() {
  const [t, d] = await Promise.all([api.tasks({ faculty_id: S.me.id }), api.duties({ faculty_id: S.me.id })]);
  const st = { tab: 'all' };
  const fresh = t.filter((x) => x.kind === 'assigned' && !x.seen_at && x.created_by !== S.me.id);
  const nextDuty = d.find((x) => x.duty_date >= today());
  const fb = [...t, ...d].filter((x) => (x.verified_at || x.returned_at) && !x.fb_seen_at);
  const fbHref = (x) => (x.duty_type ? '#/duty/' : '#/task/') + x.id;
  const fbTitle = (x) => x.description || x.duty_type;
  const now = new Date();
  return {
    html: `<header class="top"><div class="grow"><div class="mut" style="font-size:14px">${now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</div><h1 style="font-size:24px">My tasks</h1></div><a class="btn sec sm" href="#/reports">${icon('dl', 18)}My report</a></header>
<div class="pad" id="box"></div><a class="fab" href="#/add">${icon('plus', 22)}Add task</a>${nav('faculty', '/')}`,
    bind(root) {
      const box = $('#box', root);
      const draw = () => {
        const rows = t.filter((x) => st.tab === 'all' || x.kind === st.tab);
        box.innerHTML = `${fb.length ? fb.map((x) => `<a class="banner ${x.verified_at ? '' : 'amb'}" href="${fbHref(x)}"><div><div class="mut" style="font-weight:600;color:${x.verified_at ? 'var(--grn)' : 'var(--amb)'}">${x.verified_at ? 'Verified by HOD' : 'Returned by HOD for rework'}</div><div class="ttl" style="margin-top:2px">${esc(fbTitle(x))}</div>${x.verify_note ? `<div class="mut" style="margin-top:2px">${esc(x.verify_note)}</div>` : ''}</div><b style="color:var(--pri)">Open</b></a>`).join('') : ''}
${fresh.length ? `<a class="banner" href="#/task/${fresh[0].id}"><div><div class="mut" style="font-weight:600;color:var(--pri)">${fresh.length > 1 ? fresh.length + ' new tasks' : 'New task'} from HOD</div><div class="ttl" style="margin-top:2px">${esc(fresh[0].description)}</div></div><b style="color:var(--pri)">Open</b></a>` : ''}
<div class="seg" style="grid-template-columns:repeat(3,1fr)" role="group" aria-label="Task type">${[['all', 'All'], ['regular', 'Regular'], ['assigned', 'Assigned']].map(([k, l]) => `<button data-t="${k}" class="${st.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
${nextDuty ? `<a class="banner amb" href="#/duty/${nextDuty.id}"><div><div class="mut" style="font-weight:600;color:var(--amb)">Your next duty</div><div class="ttl" style="font-size:16px;margin-top:4px">${esc(nextDuty.duty_type)} · ${fmtDateShort(nextDuty.duty_date)}</div><div class="mut" style="color:var(--amb)">${esc(nextDuty.place)}</div></div>${nextDuty.seen_at ? '' : chip('New', 'amb')}</a>` : ''}
<div class="stack s10">${rows.length ? rows.map((x) => `<a class="card tight stack s10" style="gap:8px" href="#/task/${x.id}"><div class="row" style="align-items:flex-start"><div class="ttl">${esc(x.description)}</div>${statusChip(x.status)}</div><div class="row">${x.kind === 'regular' ? chip('Regular', 'grn') : chip('Assigned by ' + (x.assigned_by || '-'))}<span class="mut">${x.due_date ? 'Due ' + fmtDateShort(x.due_date) : fmtDateShort(x.task_date)}</span></div></a>`).join('') : '<div class="empty">No tasks here yet. Tap Add task to log your work.</div>'}</div>
<div class="row" style="justify-content:center;gap:20px;margin-top:6px"><a href="#/change-password" class="mut">Change password</a><button id="out" class="mut" style="background:none;border:0;font:inherit;cursor:pointer;color:var(--mut);min-height:44px">Sign out</button></div>`;
        $$('[data-t]', box).forEach((b) => b.addEventListener('click', () => { st.tab = b.dataset.t; draw(); }));
        $('#out', box).addEventListener('click', async () => { await signOut(); location.hash = '#/login'; });
      };
      draw();
    },
  };
}

export async function addTask() {
  const st = { type: 'regular', by: 'Exam COE' };
  const BYS = ['HOD', 'Principal', 'Exam COE', 'IQAC'];
  return {
    html: `${header('Add task', { sub: 'Log your own work or an assigned task', back: '/' })}<form id="f" class="pad"><div class="card stack" id="box"></div></form>${nav('faculty', '/')}`,
    bind(root) {
      const box = $('#box', root);
      const keep = { date: today(), time: '', desc: '', status: '' };
      const draw = () => {
        box.innerHTML = `<div class="row wrap" style="justify-content:flex-start;gap:8px" role="group" aria-label="Task type">${[['regular', 'Regular'], ['assigned', 'Assigned']].map(([k, l]) => `<button type="button" class="pill ${st.type === k ? 'on' : ''}" data-ty="${k}" aria-pressed="${st.type === k}">${l}</button>`).join('')}</div>
<div class="grid2"><div><label class="l" for="d1">Date</label><input id="d1" type="date" value="${keep.date}" required></div><div><label class="l" for="t1">Time</label><input id="t1" type="time" value="${keep.time}"></div></div>
${st.type === 'regular'
    ? `<div><label class="l" for="ds">Type your regular work</label><textarea id="ds" required rows="4" placeholder="e.g. Lab record correction for II CSE B">${esc(keep.desc)}</textarea><div class="mut" style="margin-top:5px">Regular work is something you do yourself, so you type it here.</div></div>`
    : `<div><label class="l" for="ds">Task description</label><textarea id="ds" required rows="3">${esc(keep.desc)}</textarea></div>
<div><div class="l">Assigned by</div><div class="row wrap" style="justify-content:flex-start;gap:8px" role="group" aria-label="Assigned by">${BYS.map((b) => `<button type="button" class="pill ${st.by === b ? 'on' : ''}" data-by="${b}" aria-pressed="${st.by === b}">${b}</button>`).join('')}</div></div>`}
<div><label class="l" for="ss">Status</label><select id="ss">${['Pending', 'In progress', 'Completed'].map((s) => `<option ${(keep.status || (st.type === 'regular' ? 'Completed' : 'Pending')) === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
${attachField('af', 'Attach files (optional)')}
<div id="m"></div><button class="btn">Save task</button><a class="btn sec" href="#/">Cancel</a>`;
        const rd = () => { keep.date = $('#d1', box).value; keep.time = $('#t1', box).value; keep.desc = $('#ds', box).value; keep.status = $('#ss', box).value; };
        $$('[data-ty]', box).forEach((b) => b.addEventListener('click', () => { rd(); st.type = b.dataset.ty; keep.status = ''; draw(); }));
        $$('[data-by]', box).forEach((b) => b.addEventListener('click', () => { rd(); st.by = b.dataset.by; draw(); }));
      };
      draw();
      $('#f', root).addEventListener('submit', async (e) => {
        e.preventDefault();
        const g = (i) => $(i, box).value;
        try {
          checkFiles($('#af', box));
          const nr = await api.addTask({ kind: st.type, description: g('#ds').trim(), faculty_id: S.me.id, created_by: S.me.id, task_date: g('#d1'), task_time: g('#t1') || null, status: g('#ss'), assigned_by: st.type === 'assigned' ? st.by : null, submitted_at: new Date().toISOString() });
          let fmsg = '';
          try { await uploadFiles($('#af', box), 'tasks', nr.id, st.type === 'assigned' ? 'assigned' : 'completed'); } catch (fe) { fmsg = ' (file failed: ' + fe.message + ')'; }
          toast('Task saved' + fmsg); location.hash = '#/';
        } catch (er) { $('#m', box).innerHTML = `<div class="err" role="alert">${esc(er.message)}</div>`; }
      });
    },
  };
}

export async function facDuties() {
  const d = await api.duties({ faculty_id: S.me.id });
  const up = d.filter((x) => x.duty_date >= today()), past = d.filter((x) => x.duty_date < today()).reverse();
  const r = (x) => row('#/duty/' + x.id, x.duty_type, `${fmtDate(x.duty_date)} · ${esc(x.place)}`, x.seen_at ? statusChip(x.status) : chip('New', 'amb'));
  return {
    html: `${header('My duties', { sub: 'Invigilation, valuation and external examiner', right: reportBtn('?on=duties') })}<div class="pad"><section><h2 style="margin-bottom:10px">Upcoming</h2><div class="stack s10">${up.length ? up.map(r).join('') : '<div class="empty">No upcoming duties.</div>'}</div></section>${past.length ? `<section><h2 style="margin-bottom:10px">Past</h2><div class="stack s10">${past.map(r).join('')}</div></section>` : ''}</div>${nav('faculty', '/duties')}`,
    bind() {},
  };
}
