import * as api from './api.js';
import { $, $$, esc, header, nav, icon, chip, toast, copyText, ask, saveFile, today, genPassword } from './ui.js';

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
  const list = (await api.faculty(true)).filter((f) => !f.username.endsWith('.old'));
  const st = { q: '', f: 'all' };
  return {
    html: `${header('Faculty', { sub: 'Gmail logins appear here after approval', right: `<a class="btn sec sm" href="#/faculty/bulk">${icon('plus', 18)}Bulk add</a>` })}<div class="pad" id="box"></div><a class="fab" href="#/faculty/new">${icon('plus', 22)}Register faculty</a>${nav('hod', '/faculty')}`,
    bind(root) {
      const box = $('#box', root);
      const draw = () => {
        const rows = list.filter((f) => (st.f === 'all' || (st.f === 'active') === f.active) && (`${f.full_name} ${f.username} ${f.email || ''}`).toLowerCase().includes(st.q.toLowerCase()));
        const nAct = list.filter((f) => f.active).length, nInc = list.filter((f) => filled(f) < DETAIL_KEYS.length).length;
        box.innerHTML = `<div class="grid2"><div class="card tight stat"><b>${list.length}</b><span class="mut">Total faculty</span></div><div class="card tight stat"><b style="color:var(--grn)">${nAct}</b><span class="mut">Active logins</span></div><div class="card tight stat"><b style="color:var(--amb)">${nInc}</b><span class="mut">Details incomplete</span></div><div class="card tight stat"><b>${list.length - nAct}</b><span class="mut">Disabled</span></div></div>
<button class="btn sec" id="xp">Download all faculty details (Excel)</button>
<input id="q" type="search" placeholder="Search by name, username or Gmail" aria-label="Search faculty" value="${esc(st.q)}">
<div class="row wrap" style="justify-content:flex-start;gap:8px">${['all', 'active', 'disabled'].map((k) => `<button class="pill f ${st.f === k ? 'on' : ''}" data-f="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
<div class="stack s10">${rows.length ? rows.map((f) => `<div class="card tight stack" style="gap:6px"><div class="row" style="align-items:flex-start"><a href="#/faculty/${f.id}/view" style="color:inherit"><div class="ttl">${esc(f.full_name)}</div><div class="mut" style="margin-top:2px">${esc(f.designation || '')}</div></a>${f.google ? chip('Gmail', '') + ' ' : ''}${f.active ? chip('Active', 'grn') : chip('Disabled', 'amb')}</div>
<div class="mut">${f.google ? 'Gmail: <b style="color:var(--ink)">' + esc(f.email || 'not entered yet') + '</b>' : 'Username: <b style="color:var(--ink)">' + esc(f.username) + '</b>'}</div>
<div class="row" style="justify-content:flex-start;gap:8px">${filled(f) === DETAIL_KEYS.length ? chip('Details complete', 'grn') : chip('Details ' + filled(f) + '/' + DETAIL_KEYS.length, 'amb')}<a href="#/faculty/${f.id}" style="font-size:13px;font-weight:600">${filled(f) === DETAIL_KEYS.length ? 'View' : 'Enter details'}</a></div>
<div class="tools"><a href="#/faculty/${f.id}/view" class="btn sm sec" style="border:0;height:44px;padding:0">Dashboard</a><a href="#/faculty/${f.id}" class="btn sm sec" style="border:0;height:44px;padding:0">Edit</a>${f.google ? '' : `<button data-r="${f.id}">Reset password</button>`}<button data-a="${f.id}">${f.active ? 'Disable' : 'Enable'}</button></div></div>`).join('') : '<div class="empty">No faculty found.</div>'}</div>`;
        $('#xp', box).addEventListener('click', async () => { try { await exportFaculty(list); } catch (e) { toast(e.message); } });
        const q = $('#q', box); let deb; q.addEventListener('input', () => { st.q = q.value; clearTimeout(deb); deb = setTimeout(() => { const p = q.selectionStart; draw(); const n = $('#q', box); n.focus(); n.setSelectionRange(p, p); }, 200); });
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
    html: `${header(edit ? 'Edit faculty' : 'Register faculty', { sub: edit ? (f.google ? (f.email || 'Gmail login') : f.username) : 'Enter profile details. Login is optional.', back: '/faculty' })}
<form id="f" class="pad" style="padding-bottom:24px">
<div class="card stack"><h2>Faculty details</h2>${inp('full_name', 'Full name', 'full_name', 'required')}
<div><label class="l" for="designation">Designation</label><select id="designation">${['Assistant Professor', 'Associate Professor', 'Professor'].map((d) => `<option ${f.designation === d ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
${inp('joining_date', 'Joining date', 'joining_date', 'type="date"')}${inp('email', 'Email', 'email', 'type="email"')}${inp('mobile', 'Mobile', 'mobile', 'type="tel"')}</div>
<div class="card stack"><h2>Institution IDs</h2>${inp('faculty_inst_id', 'Faculty institution ID', 'faculty_inst_id')}${inp('aicte_id', 'AICTE ID', 'aicte_id')}${inp('au_coe_no', 'AU COE number', 'au_coe_no')}${inp('affiliation_no', 'Affiliation number', 'affiliation_no')}</div>
<div class="card stack"><h2>Identity</h2>
<div><label class="l" for="aadhaar">Aadhaar number</label><input id="aadhaar" inputmode="numeric" maxlength="14" placeholder="${f.aadhaar_last4 ? 'XXXX XXXX ' + esc(f.aadhaar_last4) + ' (leave blank to keep)' : '0000 0000 0000'}"><div class="mut" style="margin-top:5px">Stored encrypted. Shown masked. Only the HOD can reveal it.</div></div>
<div><label class="l" for="pan">PAN</label><input id="pan" maxlength="10" style="text-transform:uppercase" placeholder="${f.pan_last4 ? 'XXXXXX' + esc(f.pan_last4) + ' (leave blank to keep)' : 'ABCDE1234F'}"></div>
${edit ? '<button type="button" class="btn sec" id="rev">Reveal Aadhaar and PAN</button><div id="pii"></div>' : ''}</div>
${edit ? '' : `<div class="card stack"><h2>Login (optional)</h2>
<p class="mut" style="line-height:1.45">Leave both empty if the faculty will sign in with Gmail. Enter the Gmail in the Email field above. When they sign in, approve them and the Gmail login joins this profile.</p>
<div><label class="l" for="username">Username</label><input id="username" autocapitalize="none" placeholder="e.g. k.arun (optional)" pattern="[A-Za-z0-9._-]{3,30}"></div>
<div><label class="l" for="password">Temporary password</label><div class="row" style="gap:8px"><input id="password" placeholder="optional" minlength="8"><button type="button" class="btn sec sm" id="gen">Generate</button></div></div>
<label class="row" style="justify-content:flex-start;gap:10px;font-size:14px;min-height:44px"><input id="mcp" type="checkbox" checked style="width:20px">Ask to change password on first login</label></div>`}
<div id="m"></div><button class="btn" id="go">${edit ? 'Save changes' : 'Save profile'}</button></form>`,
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
            if (!username && !password) {
              const gu = 'gmail.' + Math.random().toString(36).slice(2, 8);
              const r = await api.admin('create_faculty', { ...body, username: gu, password: genPassword() + genPassword(), must_change_password: false });
              await api.setGoogle(r.id);
              toast('Profile saved. Faculty can now sign in with Gmail.'); location.hash = '#/faculty';
            } else {
              if (!username || !password) throw new Error('Enter both username and password, or leave both empty');
              await api.admin('create_faculty', { ...body, username, password, must_change_password: $('#mcp', root).checked });
              await showCreds(username.toLowerCase(), password, 'Login created'); location.hash = '#/faculty';
            }
          }
        } catch (er) { $('#m', root).innerHTML = `<div class="err" role="alert">${esc(er.message)}</div>`; b.disabled = false; }
      });
    },
  };
}

