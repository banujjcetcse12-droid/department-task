import * as api from './api.js';
import { S, PUBLIC_URL } from './api.js';
import { $, $$, esc, header, nav, icon, chip, statusChip, fmtDate, fmtDateShort, fmtStamp, toast, copyText, ask, saveFile, today, addDays, iso, row, reportBtn, genPassword } from './ui.js';
import { signOut } from './api.js';

const seenInfo = (t) => (t.verified_at ? 'Verified' : t.submitted_at ? 'Awaiting verification' : t.seen_at ? 'Seen ' + fmtStamp(t.seen_at) : 'Not opened');

export async function hodHome() {
  const [t, d] = await Promise.all([api.tasks({ limit: 300 }), api.duties({ from: addDays(today(), -60), limit: 300 })]);
  const td = today(), wk = addDays(td, 7);
  const open = t.filter((x) => !x.verified_at && x.kind === 'assigned');
  const toVerify = [...t.filter((x) => x.submitted_at && !x.verified_at), ...d.filter((x) => x.submitted_at && !x.verified_at)];
  const upcoming = d.filter((x) => x.duty_date >= td).slice(0, 3);
  const stat = (n, l, c = '') => `<div class="card tight stat"><b style="${c}">${n}</b><span class="mut">${l}</span></div>`;
  return {
    html: `<header class="top"><div class="grow"><div class="mut" style="font-size:14px">Welcome</div><h1 style="font-size:24px">${esc(S.me.full_name)}</h1></div><button class="btn sec sm" id="out">Sign out</button></header>
<div class="pad" style="gap:20px"><div class="grid2">${stat(open.length, 'Open tasks', 'color:var(--pri)')}${stat(open.filter((x) => x.due_date === td).length, 'Due today', 'color:var(--amb)')}${stat(d.filter((x) => x.duty_date >= td && x.duty_date <= wk).length, 'Duties this week')}${stat(t.filter((x) => x.verified_at).length, 'Verified', 'color:var(--grn)')}</div>
<div class="grid2"><a class="btn sm" href="#/work" style="height:50px">Assign work</a><a class="btn sec sm" href="#/duties" style="height:50px">Assign duty</a><a class="btn sec sm" href="#/faculty" style="height:50px">Faculty dashboard</a><a class="btn sec sm" href="#/reports" style="height:50px">Report</a></div>
${toVerify.length ? `<section><h2 style="margin-bottom:10px">Waiting for your verification (${toVerify.length})</h2><div class="stack s10">${toVerify.map((x) => row((x.duty_type ? '#/duty/' : '#/task/') + x.id, x.description || x.duty_type, `${esc(x.faculty?.full_name)} · submitted ${fmtStamp(x.submitted_at)}`, chip('Verify', 'amb'))).join('')}</div></section>` : ''}
<section><h2 style="margin-bottom:10px">Upcoming duties</h2><div class="stack s10">${upcoming.length ? upcoming.map((x) => row('#/duty/' + x.id, x.duty_type, `${fmtDateShort(x.duty_date)} · ${esc(x.place)} · ${esc(x.faculty?.full_name)}`, statusChip(x.status))).join('') : '<div class="empty">No upcoming duties.</div>'}</div></section>
<section><h2 style="margin-bottom:10px">Work waiting</h2><div class="stack s10">${open.length ? open.slice(0, 5).map((x) => row('#/task/' + x.id, x.description, `${esc(x.faculty?.full_name)}${x.due_date ? ' · due ' + fmtDateShort(x.due_date) : ''} · ${seenInfo(x)}`, statusChip(x.status))).join('') : '<div class="empty">Nothing pending. Assign some work.</div>'}</div></section>
<div class="row" style="justify-content:center;gap:20px"><a href="#/change-password" class="mut">Change password</a></div></div>${nav('hod', '/')}`,
    bind(root) { $('#out', root).addEventListener('click', async () => { await signOut(); location.hash = '#/login'; }); },
  };
}

export async function work() {
  const [fac, t] = await Promise.all([api.faculty(), api.tasks({ kind: 'assigned' })]);
  return {
    html: `${header('Assign work', { sub: 'Give a task to a faculty member', right: reportBtn('?on=tasks') })}
<div class="pad"><form id="f" class="card stack">
<div><label class="l" for="ds">Description</label><textarea id="ds" required placeholder="What needs to be done?"></textarea></div>
<div><label class="l" for="fc">Faculty</label><select id="fc" required><option value="">Select faculty</option>${fac.map((f) => `<option value="${f.id}">${esc(f.full_name)}</option>`).join('')}</select></div>
<div><label class="l" for="du">Due date</label><input id="du" type="date" value="${addDays(today(), 3)}" required></div>
<div id="m"></div><button class="btn">Assign task</button>
<p class="mut" style="line-height:1.45">The faculty sees it on their home screen with a link. They open it and submit their status, and you see it here.</p></form>
<section><h2 style="margin-bottom:10px">Assigned work</h2><div class="stack s10">${t.length ? t.map((x) => `<div class="card tight stack s10" style="gap:6px"><a class="row" href="#/task/${x.id}" style="color:inherit"><div style="min-width:0"><div class="ttl">${esc(x.description)}</div><div class="mut" style="margin-top:3px">${esc(x.faculty?.full_name)} · due ${fmtDateShort(x.due_date)} · ${seenInfo(x)}</div></div>${statusChip(x.status)}</a><div class="tools" style="margin-top:0"><button data-copy="${x.id}">Copy link</button></div></div>`).join('') : '<div class="empty">No work assigned yet.</div>'}</div></section></div>${nav('hod', '/work')}`,
    bind(root) {
      $$('[data-copy]', root).forEach((b) => b.addEventListener('click', () => copyText(`${PUBLIC_URL}/#/task/${b.dataset.copy}`)));
      $('#f', root).addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const r = await api.addTask({ kind: 'assigned', description: $('#ds', root).value.trim(), faculty_id: $('#fc', root).value, due_date: $('#du', root).value, assigned_by: 'HOD', task_date: today(), created_by: S.me.id });
          await copyText(`${PUBLIC_URL}/#/task/${r.id}`); toast('Task assigned. Link copied.'); location.hash = '#/work'; location.reload();
        } catch (er) { $('#m', root).innerHTML = `<div class="err" role="alert">${esc(er.message)}</div>`; }
      });
    },
  };
}

export async function duties() {
  const [fac, all] = await Promise.all([api.faculty(), api.duties({})]);
  const now = new Date();
  const st = { y: now.getFullYear(), m: now.getMonth(), sel: today(), type: 'Invigilation', place: '', fac: '' };
  const TYPES = ['Invigilation', 'Valuation', 'External Examiner'];
  return {
    html: `${header('Assign duties', { sub: 'Pick a date, then a duty', right: reportBtn('?on=duties') })}<div class="pad" id="box"></div>${nav('hod', '/duties')}`,
    bind(root) {
      const box = $('#box', root);
      const draw = () => {
        const first = new Date(st.y, st.m, 1), days = new Date(st.y, st.m + 1, 0).getDate();
        const withDuty = new Set(all.map((d) => d.duty_date));
        const cells = [];
        for (let i = 0; i < first.getDay(); i++) cells.push('<span></span>');
        for (let d = 1; d <= days; d++) {
          const s = iso(new Date(st.y, st.m, d));
          cells.push(`<button type="button" data-d="${s}" class="${s === st.sel ? 'sel' : s === today() ? 'today' : ''}" aria-label="${fmtDate(s)}${withDuty.has(s) ? ', has duties' : ''}"><span>${d}</span>${withDuty.has(s) ? '<i></i>' : ''}</button>`);
        }
        const dayDuties = all.filter((d) => d.duty_date === st.sel);
        box.innerHTML = `<div class="card">
<div class="row" style="margin-bottom:8px"><button class="btn sec sm" id="pv" aria-label="Previous month">&lsaquo;</button><h2>${first.toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</h2><button class="btn sec sm" id="nx" aria-label="Next month">&rsaquo;</button></div>
<div class="cal">${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => `<div class="wd">${w}</div>`).join('')}${cells.join('')}</div></div>
<form id="f" class="card stack"><h2>Duty on ${fmtDate(st.sel)}</h2>
<div class="row wrap" style="justify-content:flex-start;gap:8px" role="group" aria-label="Duty type">${TYPES.map((t) => `<button type="button" class="pill ${st.type === t ? 'on' : ''}" data-t="${t}">${t}</button>`).join('')}</div>
<div><label class="l" for="pl">Place</label><input id="pl" value="${esc(st.place)}" required placeholder="e.g. Main Block, Hall 2"></div>
<div><label class="l" for="fc">Faculty</label><select id="fc" required><option value="">Select faculty</option>${fac.map((f) => `<option value="${f.id}" ${st.fac === f.id ? 'selected' : ''}>${esc(f.full_name)}</option>`).join('')}</select></div>
<div id="m"></div><button class="btn">Add duty</button></form>
<section><h2 style="margin-bottom:10px">On ${fmtDate(st.sel)}</h2><div class="stack s10">${dayDuties.length ? dayDuties.map((x) => row('#/duty/' + x.id, x.duty_type, `${esc(x.place)} · ${esc(x.faculty?.full_name)}`, statusChip(x.status))).join('') : '<div class="empty">No duties on this date.</div>'}</div></section>`;
        const keep = () => { st.place = $('#pl', box).value; st.fac = $('#fc', box).value; };
        $('#pv', box).onclick = () => { keep(); st.m--; if (st.m < 0) { st.m = 11; st.y--; } draw(); };
        $('#nx', box).onclick = () => { keep(); st.m++; if (st.m > 11) { st.m = 0; st.y++; } draw(); };
        $$('[data-d]', box).forEach((b) => b.addEventListener('click', () => { keep(); st.sel = b.dataset.d; draw(); }));
        $$('[data-t]', box).forEach((b) => b.addEventListener('click', () => { keep(); st.type = b.dataset.t; draw(); }));
        $('#f', box).addEventListener('submit', async (e) => {
          e.preventDefault(); keep();
          try {
            const r = await api.addDuty({ duty_type: st.type, duty_date: st.sel, place: st.place.trim(), faculty_id: st.fac, created_by: S.me.id });
            r.faculty = { full_name: fac.find((f) => f.id === st.fac)?.full_name };
            all.push(r); all.sort((a, b) => a.duty_date.localeCompare(b.duty_date)); st.place = ''; toast('Duty added'); draw();
          } catch (er) { $('#m', box).innerHTML = `<div class="err" role="alert">${esc(er.message)}</div>`; }
        });
      };
      draw();
    },
  };
}

const DETAIL_KEYS = ['email', 'mobile', 'joining_date', 'faculty_inst_id', 'aicte_id', 'au_coe_no', 'affiliation_no', 'aadhaar_last4', 'pan_last4'];
const filled = (f) => DETAIL_KEYS.filter((k) => f[k]).length;

async function exportFaculty(list) {
  const XLSX = await import('xlsx');
  const rows = list.map((f) => ({ Name: f.full_name, Username: f.username, Designation: f.designation || '', Email: f.email || '', Mobile: f.mobile || '', 'Joining date': f.joining_date || '', 'Institution ID': f.faculty_inst_id || '', 'AICTE ID': f.aicte_id || '', 'AU COE no': f.au_coe_no || '', 'Affiliation no': f.affiliation_no || '', Aadhaar: f.aadhaar_last4 ? 'XXXX XXXX ' + f.aadhaar_last4 : '', PAN: f.pan_last4 ? 'XXXXXX' + f.pan_last4 : '', Login: f.active ? 'Active' : 'Disabled' }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Faculty');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  await saveFile(`faculty-details-${today()}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', new Blob([out]));
}

export async function facultyList() {
  const list = await api.faculty(true);
  const st = { q: '', f: 'all' };
  return {
    html: `${header('Faculty', { sub: 'Register and manage logins', right: `<a class="btn sec sm" href="#/faculty/bulk">${icon('plus', 18)}Bulk add</a>` })}<div class="pad" id="box"></div><a class="fab" href="#/faculty/new">${icon('plus', 22)}Register faculty</a>${nav('hod', '/faculty')}`,
    bind(root) {
      const box = $('#box', root);
      const draw = () => {
        const rows = list.filter((f) => (st.f === 'all' || (st.f === 'active') === f.active) && (`${f.full_name} ${f.username}`).toLowerCase().includes(st.q.toLowerCase()));
        const nAct = list.filter((f) => f.active).length, nInc = list.filter((f) => filled(f) < DETAIL_KEYS.length).length;
        box.innerHTML = `<div class="grid2"><div class="card tight stat"><b>${list.length}</b><span class="mut">Total faculty</span></div><div class="card tight stat"><b style="color:var(--grn)">${nAct}</b><span class="mut">Active logins</span></div><div class="card tight stat"><b style="color:var(--amb)">${nInc}</b><span class="mut">Details incomplete</span></div><div class="card tight stat"><b>${list.length - nAct}</b><span class="mut">Disabled</span></div></div>
<button class="btn sec" id="xp">Download all faculty details (Excel)</button>
<input id="q" type="search" placeholder="Search by name or username" aria-label="Search faculty" value="${esc(st.q)}">
<div class="row wrap" style="justify-content:flex-start;gap:8px">${['all', 'active', 'disabled'].map((k) => `<button class="pill f ${st.f === k ? 'on' : ''}" data-f="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
<div class="stack s10">${rows.length ? rows.map((f) => `<div class="card tight stack" style="gap:6px"><div class="row" style="align-items:flex-start"><a href="#/faculty/${f.id}/view" style="color:inherit"><div class="ttl">${esc(f.full_name)}</div><div class="mut" style="margin-top:2px">${esc(f.designation || '')}</div></a>${f.active ? chip('Active', 'grn') : chip('Disabled', 'amb')}</div>
<div class="mut">Username: <b style="color:var(--ink)">${esc(f.username)}</b></div>
<div class="row" style="justify-content:flex-start;gap:8px">${filled(f) === DETAIL_KEYS.length ? chip('Details complete', 'grn') : chip('Details ' + filled(f) + '/' + DETAIL_KEYS.length, 'amb')}<a href="#/faculty/${f.id}" style="font-size:13px;font-weight:600">${filled(f) === DETAIL_KEYS.length ? 'View' : 'Enter details'}</a></div>
<div class="tools"><a href="#/faculty/${f.id}/view" class="btn sm sec" style="border:0;height:44px;padding:0">Dashboard</a><a href="#/faculty/${f.id}" class="btn sm sec" style="border:0;height:44px;padding:0">Edit</a><button data-r="${f.id}">Reset password</button><button data-a="${f.id}">${f.active ? 'Disable login' : 'Enable login'}</button></div></div>`).join('') : '<div class="empty">No faculty found.</div>'}</div>`;
        $('#xp', box).addEventListener('click', async () => { try { await exportFaculty(list); } catch (e) { toast(e.message); } });
        const q = $('#q', box); q.addEventListener('input', () => { st.q = q.value; const p = q.selectionStart; draw(); const n = $('#q', box); n.focus(); n.setSelectionRange(p, p); });
        $$('[data-f]', box).forEach((b) => b.addEventListener('click', () => { st.f = b.dataset.f; draw(); }));
        $$('[data-r]', box).forEach((b) => b.addEventListener('click', () => resetPw(list.find((f) => f.id === b.dataset.r))));
        $$('[data-a]', box).forEach((b) => b.addEventListener('click', async () => {
          const f = list.find((x) => x.id === b.dataset.a);
          if (!(await ask({ title: `${f.active ? 'Disable' : 'Enable'} ${f.full_name}?`, body: `<p class="mut">${f.active ? 'They will not be able to sign in until you enable the login again.' : 'They will be able to sign in again.'}</p>`, ok: f.active ? 'Disable' : 'Enable', danger: f.active }))) return;
          try { await api.admin('set_active', { id: f.id, active: !f.active }); f.active = !f.active; toast('Updated'); draw(); } catch (e) { toast(e.message); }
        }));
      };
      draw();
    },
  };
}

async function resetPw(f) {
  const pw = genPassword();
  const r = await ask({ title: `Reset password for ${f.full_name}`, body: `<label class="l" for="np">New temporary password</label><input id="np" value="${pw}"><p class="mut" style="margin-top:8px">They must change it when they sign in.</p>`, ok: 'Reset' });
  if (!r) return;
  const v = $('#np', r.root).value;
  if (v.length < 8) { toast('Password must be at least 8 characters'); return; }
  try { await api.admin('reset_password', { id: f.id, password: v }); await showCreds(f.username, v, 'Password reset'); } catch (e) { toast(e.message); }
}
async function showCreds(username, password, title) {
  const r = await ask({ title, body: `<div class="stack s10"><div class="meta"><span>Username</span><span>${esc(username)}</span></div><div class="meta"><span>Temporary password</span><span>${esc(password)}</span></div><p class="mut">Share these with the faculty. They are shown only now.</p></div>`, ok: 'Copy and close', cancel: '' });
  if (r) copyText(`Username: ${username}\nPassword: ${password}`);
}

export async function facultyForm({ id }) {
  const edit = id && id !== 'new';
  const f = edit ? await api.facultyById(id) : {};
  const v = (k) => esc(f[k] ?? '');
  const inp = (i, l, k, extra = '') => `<div><label class="l" for="${i}">${l}</label><input id="${i}" value="${v(k)}" ${extra}></div>`;
  const pw = genPassword();
  return {
    html: `${header(edit ? 'Edit faculty' : 'Register faculty', { sub: edit ? f.username : 'Add details and create a login', back: '/faculty' })}
<form id="f" class="pad" style="padding-bottom:24px">
<div class="card stack"><h2>Faculty details</h2>${inp('full_name', 'Full name', 'full_name', 'required')}
<div><label class="l" for="designation">Designation</label><select id="designation">${['Assistant Professor', 'Associate Professor', 'Professor'].map((d) => `<option ${f.designation === d ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
${inp('joining_date', 'Joining date', 'joining_date', 'type="date"')}${inp('email', 'Email', 'email', 'type="email"')}${inp('mobile', 'Mobile', 'mobile', 'type="tel"')}</div>
<div class="card stack"><h2>Institution IDs</h2>${inp('faculty_inst_id', 'Faculty institution ID', 'faculty_inst_id')}${inp('aicte_id', 'AICTE ID', 'aicte_id')}${inp('au_coe_no', 'AU COE number', 'au_coe_no')}${inp('affiliation_no', 'Affiliation number', 'affiliation_no')}</div>
<div class="card stack"><h2>Identity</h2>
<div><label class="l" for="aadhaar">Aadhaar number</label><input id="aadhaar" inputmode="numeric" maxlength="14" placeholder="${f.aadhaar_last4 ? 'XXXX XXXX ' + esc(f.aadhaar_last4) + ' (leave blank to keep)' : '0000 0000 0000'}"><div class="mut" style="margin-top:5px">Stored encrypted. Shown masked. Only the HOD can reveal it.</div></div>
<div><label class="l" for="pan">PAN</label><input id="pan" maxlength="10" style="text-transform:uppercase" placeholder="${f.pan_last4 ? 'XXXXXX' + esc(f.pan_last4) + ' (leave blank to keep)' : 'ABCDE1234F'}"></div>
${edit ? '<button type="button" class="btn sec" id="rev">Reveal Aadhaar and PAN</button><div id="pii"></div>' : ''}</div>
${edit ? '' : `<div class="card stack"><h2>Login</h2>
<div><label class="l" for="username">Username</label><input id="username" required autocapitalize="none" placeholder="e.g. k.arun" pattern="[A-Za-z0-9._-]{3,30}"></div>
<div><label class="l" for="password">Temporary password</label><div class="row" style="gap:8px"><input id="password" value="${pw}" minlength="8" required><button type="button" class="btn sec sm" id="gen">Generate</button></div></div>
<label class="row" style="justify-content:flex-start;gap:10px;font-size:14px;min-height:44px"><input id="mcp" type="checkbox" checked style="width:20px">Ask to change password on first login</label></div>`}
<div id="m"></div><button class="btn" id="go">${edit ? 'Save changes' : 'Register and create login'}</button></form>`,
    bind(root) {
      const val = (i) => ($('#' + i, root)?.value ?? '').trim();
      const gen = $('#gen', root); if (gen) gen.addEventListener('click', () => { $('#password', root).value = genPassword(); });
      const rev = $('#rev', root);
      if (rev) rev.addEventListener('click', async () => {
        rev.disabled = true;
        try { const r = await api.admin('reveal_pii', { id }); $('#pii', root).innerHTML = `<div class="meta"><span>Aadhaar</span><span>${esc(r.aadhaar || 'Not stored')}</span></div><div class="meta"><span>PAN</span><span>${esc(r.pan || 'Not stored')}</span></div>`; } catch (e) { toast(e.message); }
        rev.disabled = false;
      });
      $('#f', root).addEventListener('submit', async (e) => {
        e.preventDefault();
        const body = { full_name: val('full_name'), designation: val('designation'), joining_date: val('joining_date'), email: val('email'), mobile: val('mobile'), faculty_inst_id: val('faculty_inst_id'), aicte_id: val('aicte_id'), au_coe_no: val('au_coe_no'), affiliation_no: val('affiliation_no'), aadhaar: val('aadhaar'), pan: val('pan') };
        const b = $('#go', root); b.disabled = true; $('#m', root).innerHTML = '';
        try {
          if (edit) { await api.admin('update_faculty', { id, ...body }); toast('Saved'); location.hash = '#/faculty'; }
          else {
            const password = val('password'), username = val('username');
            await api.admin('create_faculty', { ...body, username, password, must_change_password: $('#mcp', root).checked });
            await showCreds(username.toLowerCase(), password, 'Login created'); location.hash = '#/faculty';
          }
        } catch (er) { $('#m', root).innerHTML = `<div class="err" role="alert">${esc(er.message)}</div>`; b.disabled = false; }
      });
    },
  };
}

const kv = (k, v) => `<div class="meta"><span>${k}</span><span>${esc(v || '-')}</span></div>`;

export async function facultyView({ id }) {
  const [f, t, d] = await Promise.all([api.facultyById(id), api.tasks({ faculty_id: id }), api.duties({ faculty_id: id })]);
  const asg = t.filter((x) => x.kind === 'assigned'), reg = t.filter((x) => x.kind !== 'assigned');
  const td = today();
  const stat = (n, l) => `<div class="card tight" style="text-align:center"><div class="ttl" style="font-size:22px">${n}</div><div class="mut">${l}</div></div>`;
  const upcoming = d.filter((x) => x.duty_date >= td && !x.verified_at);
  const waiting = [...asg, ...d].filter((x) => x.submitted_at && !x.verified_at);
  return {
    html: `${header(f.full_name, { sub: `${f.designation || 'Faculty'} · ${f.username}`, back: '/faculty', right: reportBtn('?on=tasks') })}
<div class="pad stack" style="padding-bottom:90px">
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${stat(asg.filter((x) => !x.verified_at).length, 'Open work')}${stat(waiting.length, 'To verify')}${stat(upcoming.length, 'Duties ahead')}${stat(asg.filter((x) => x.verified_at).length + d.filter((x) => x.verified_at).length, 'Verified')}${stat(reg.length, 'Own tasks')}${stat(f.active ? 'Active' : 'Off', 'Login')}</div>
<div class="card stack"><h2>Details</h2>${kv('Email', f.email)}${kv('Mobile', f.mobile)}${kv('Joining date', f.joining_date ? fmtDate(f.joining_date) : '')}${kv('Institution ID', f.faculty_inst_id)}${kv('AICTE ID', f.aicte_id)}${kv('AU COE no.', f.au_coe_no)}${kv('Affiliation no.', f.affiliation_no)}${kv('Aadhaar', f.aadhaar_last4 ? 'XXXX XXXX ' + f.aadhaar_last4 : '')}${kv('PAN', f.pan_last4 ? 'XXXXXX' + f.pan_last4 : '')}
<div class="tools"><a href="#/faculty/${f.id}" class="btn sm sec" style="border:0;height:44px;padding:0">Edit</a><button id="rp">Reset password</button></div></div>
<section><h2 style="margin-bottom:10px">Assigned work (${asg.length})</h2><div class="stack s10">${asg.length ? asg.slice(0, 15).map((x) => row('#/task/' + x.id, x.description, `${x.due_date ? 'due ' + fmtDateShort(x.due_date) + ' · ' : ''}${seenInfo(x)}`, statusChip(x.status))).join('') : '<div class="empty">No work assigned.</div>'}</div></section>
<section><h2 style="margin-bottom:10px">Duties (${d.length})</h2><div class="stack s10">${d.length ? [...d].reverse().slice(0, 15).map((x) => row('#/duty/' + x.id, x.duty_type, `${fmtDateShort(x.duty_date)} · ${esc(x.place)}`, statusChip(x.status))).join('') : '<div class="empty">No duties.</div>'}</div></section>
<section><h2 style="margin-bottom:10px">Own regular tasks (${reg.length})</h2><div class="stack s10">${reg.length ? reg.slice(0, 15).map((x) => row('#/task/' + x.id, x.description, `${fmtDateShort(x.task_date)}${x.task_type ? ' · ' + esc(x.task_type) : ''}`, statusChip(x.status))).join('') : '<div class="empty">Nothing logged yet.</div>'}</div></section></div>${nav('hod', '/faculty')}`,
    bind(root) { $('#rp', root).addEventListener('click', () => resetPw(f)); },
  };
}

const TITLES = /^(dr|mr|mrs|ms|prof|er)\.?$/i;
function mkUsername(name, taken) {
  const toks = name.toLowerCase().replace(/[^a-z0-9 .]/g, ' ').split(/[ .]+/).filter((x) => x && !TITLES.test(x));
  let base = (toks.length > 1 ? toks.join('.') : toks[0] || 'faculty').slice(0, 26);
  if (base.length < 3) base += 'fac';
  let u = base, n = 1;
  while (taken.has(u)) u = base + ++n;
  taken.add(u);
  return u;
}

export async function facultyBulk() {
  const existing = new Set((await api.faculty(true)).map((f) => f.username.toLowerCase()));
  return {
    html: `${header('Bulk add faculty', { sub: 'Create many logins at once', back: '/faculty' })}
<form id="f" class="pad stack" style="padding-bottom:24px">
<div class="card stack"><h2>Paste faculty list</h2>
<p class="mut" style="line-height:1.45">One faculty per line: <b>Name, Email, Mobile, Designation</b>. Only the name is required. Put a name that has a comma inside quotes, like "Kumar, A.". Username and a temporary password are created automatically for each one. Other IDs can be added later with Edit.</p>
<textarea id="list" rows="9" placeholder="Dr. A. Kumar, kumar@jjcet.ac.in, 9876543210, Associate Professor&#10;S. Meena, meena@jjcet.ac.in&#10;R. Divya" style="width:100%"></textarea>
<div class="mut" id="cnt">0 faculty</div></div>
<div id="m"></div><button class="btn" id="go">Create all logins</button><div id="out"></div></form>${nav('hod', '/faculty')}`,
    bind(root) {
      const ta = $('#list', root);
      const splitCsv = (l) => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const c = l[i]; if (c === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if ((c === ',' || c === '\t' || c === ';') && !q) { out.push(cur.trim()); cur = ''; } else cur += c; } out.push(cur.trim()); return out; };
      const parse = () => ta.value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [name, email, mobile, des] = splitCsv(l); return { name, email, mobile, des }; }).filter((r) => r.name);
      ta.addEventListener('input', () => { $('#cnt', root).textContent = parse().length + ' faculty'; });
      $('#f', root).addEventListener('submit', async (e) => {
        e.preventDefault();
        const rows = parse(); if (!rows.length) { toast('Add at least one name'); return; }
        const b = $('#go', root); b.disabled = true; const done = [];
        const out = $('#out', root);
        const show = () => { out.innerHTML = `<div class="card stack" style="margin-top:14px"><h2>Created ${done.filter((x) => x.ok).length} of ${rows.length}</h2>${done.map((x) => `<div class="meta"><span>${esc(x.name)}</span><span>${x.ok ? esc(x.username) + ' / ' + esc(x.password) : '<b style="color:#b3261e">' + esc(x.err) + '</b>'}</span></div>`).join('')}${done.some((x) => x.ok) ? '<button type="button" class="btn sec" id="cp">Copy all logins</button>' : ''}</div>`; const cp = $('#cp', root); if (cp) cp.addEventListener('click', () => { copyText(done.filter((x) => x.ok).map((x) => `${x.name}\nUsername: ${x.username}\nPassword: ${x.password}`).join('\n\n')); toast('Copied'); }); };
        const jobs = rows.map((r) => ({ r, username: mkUsername(r.name, existing), password: genPassword() }));
        const work = async ({ r, username, password }) => {
          try {
            await api.admin('create_faculty', { full_name: r.name, designation: ['Assistant Professor', 'Associate Professor', 'Professor'].find((x) => x.toLowerCase() === (r.des || '').toLowerCase()) || 'Assistant Professor', email: r.email || '', mobile: r.mobile || '', joining_date: '', faculty_inst_id: '', aicte_id: '', au_coe_no: '', affiliation_no: '', aadhaar: '', pan: '', username, password, must_change_password: true });
            done.push({ ok: true, name: r.name, username, password });
          } catch (er) { done.push({ ok: false, name: r.name, err: er.message }); }
          show();
        };
        let next = 0;
        await Promise.all([0, 1, 2].map(async () => { while (next < jobs.length) await work(jobs[next++]); }));
        b.disabled = false; b.textContent = 'Create more';
        ta.value = ''; $('#cnt', root).textContent = '0 faculty';
      });
    },
  };
}
