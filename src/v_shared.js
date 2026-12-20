import * as api from './api.js';
import { S, PUBLIC_URL } from './api.js';
import { $, $$, esc, header, nav, chip, statusChip, fmtDate, fmtDateTs, fmtTime, fmtStamp, toast, copyText, ask, today, addDays, saveFile, reportBtn } from './ui.js';

const meta = (k, v) => `<div class="meta"><span>${k}</span><span>${v}</span></div>`;

async function detail(kind, id) {
  const isTask = kind === 'tasks';
  const it = isTask ? await api.task(id) : await api.duty(id);
  const me = S.me, isHod = me.role === 'hod', mine = it.faculty_id === me.id;
  if (mine && !it.seen_at) api.markSeen(kind, id);
  if (mine && !it.fb_seen_at && (it.verified_at || it.returned_at)) api.markFeedbackSeen(kind, id);
  const needsVerify = true;
  const awaiting = needsVerify && it.submitted_at && !it.verified_at;
  const sts = isTask ? ['Pending', 'In progress', 'Completed'] : ['Pending', 'Acknowledged', 'Completed'];
  const title = isTask ? it.description : it.duty_type;
  const link = `${PUBLIC_URL}/#/${isTask ? 'task' : 'duty'}/${id}`;
  const chips = isTask
    ? (it.kind === 'regular' ? chip('Regular', 'grn') : chip(`Assigned by ${it.assigned_by || '-'}`)) + statusChip(it.status)
    : chip('Duty', 'amb') + statusChip(it.status);
  const vchip = !needsVerify ? '' : it.verified_at ? chip('Verified by HOD', 'grn') : awaiting ? chip('Awaiting HOD verification', 'amb') : it.returned_at ? chip('Returned for rework', 'red') : '';
  const rows = isTask
    ? meta('Faculty', esc(it.faculty?.full_name)) + meta('Date', fmtDate(it.task_date) + (it.task_time ? ' · ' + fmtTime(it.task_time) : '')) + (it.due_date ? meta('Due date', fmtDate(it.due_date)) : '') + meta('Assigned by', esc(it.assigned_by || 'Self')) 
    : meta('Faculty', esc(it.faculty?.full_name)) + meta('Date', fmtDate(it.duty_date)) + meta('Place', esc(it.place));
  const seen = isHod ? meta('Opened by faculty', it.seen_at ? fmtStamp(it.seen_at) : 'Not opened yet') : '';
  const vinfo = it.verified_at ? meta('Verified by HOD', fmtStamp(it.verified_at)) + (it.verify_note ? meta('HOD note', esc(it.verify_note)) : '') : it.returned_at ? meta('Returned by HOD', fmtStamp(it.returned_at)) + (it.verify_note ? meta('HOD note', esc(it.verify_note)) : '') : '';
  const sub = it.submitted_at ? meta('Status submitted', fmtStamp(it.submitted_at)) : '';
  const rem = it.remarks ? meta('Remarks', esc(it.remarks)) : '';
  const proof = it.proof_path ? `<div class="meta"><span>Proof</span><span><a href="#" id="proof">View file</a></span></div>` : '';
  const form = (mine && it.verified_at) ? `<div class="ok" role="status">The HOD has verified this. No further changes needed.</div>` : mine ? `<div class="card stack"><h2>Update status</h2>
<div class="grid3" role="group" aria-label="Status">${sts.map((s) => `<button type="button" class="pill ${s === it.status ? 'on' : ''}" data-s="${s}" style="border-radius:12px;height:48px;padding:0 4px">${s}</button>`).join('')}</div>
<div><label class="l" for="rm">Remarks (optional)</label><textarea id="rm" placeholder="Add a note for the HOD">${esc(it.remarks || '')}</textarea></div>
<div><label class="l" for="pf">Attach proof (optional)</label><input id="pf" type="file" accept=".pdf,.doc,.docx,image/png,image/jpeg,image/webp" style="height:auto;padding:10px 14px"></div>
<div id="msg"></div><button class="btn" id="submit">Submit status</button></div>` : '';
  const verifyCard = (isHod && awaiting) ? `<div class="card stack"><h2>Verify submission</h2>
<div><label class="l" for="vn">Note to faculty (optional)</label><textarea id="vn" placeholder="e.g. Good work, or what to correct"></textarea></div>
<div id="vmsg"></div><div class="grid2"><button class="btn sec" id="vret">Return for rework</button><button class="btn" id="vok">Verify</button></div>
<p class="mut" style="line-height:1.45">After you verify or return, the faculty gets a banner with a link to this item.</p></div>` : '';
  const hodTools = isHod ? `<div class="grid2"><button class="btn sec" id="copy">Copy link</button><button class="btn danger" id="del">Delete</button></div>` : '';
  return {
    html: `${header(isTask ? 'Task details' : 'Duty details', { back: isHod ? (isTask ? '/work' : '/duties') : (isTask ? '/' : '/duties'), right: reportBtn(isHod ? '' : '?on=' + (isTask ? 'tasks' : 'duties')) })}
<div class="pad"><div class="card stack s10"><div class="row wrap" style="justify-content:flex-start;gap:8px">${chips}${vchip}</div>
<h2 style="font-size:20px;line-height:1.3">${esc(title)}</h2>
<div style="border-top:1px solid var(--bd)">${rows}${seen}${sub}${rem}${proof}${vinfo}</div></div>${verifyCard}${form}${hodTools}</div>${nav(me.role, isTask && !isHod ? '/' : (isHod ? (isTask ? '/work' : '/duties') : '/duties'))}`,
    bind(root) {
      let cur = it.status;
      $$('[data-s]', root).forEach((b) => b.addEventListener('click', () => { cur = b.dataset.s; $$('[data-s]', root).forEach((x) => x.classList.toggle('on', x === b)); }));
      const pr = $('#proof', root);
      if (pr) pr.addEventListener('click', async (e) => { e.preventDefault(); try { window.open(await api.proofUrl(it.proof_path), '_blank'); } catch (er) { toast(er.message); } });
      const doVerify = (okFlag) => async () => {
        const btns = [$('#vok', root), $('#vret', root)]; btns.forEach((b) => (b.disabled = true));
        try { await api.verifyItem(kind, id, okFlag, $('#vn', root).value.trim()); toast(okFlag ? 'Verified. Faculty notified.' : 'Returned to faculty.'); location.reload(); }
        catch (e) { $('#vmsg', root).innerHTML = `<div class="err" role="alert">${esc(e.message)}</div>`; btns.forEach((b) => (b.disabled = false)); }
      };
      if ($('#vok', root)) { $('#vok', root).addEventListener('click', doVerify(true)); $('#vret', root).addEventListener('click', doVerify(false)); }
      const sb2 = $('#submit', root);
      if (sb2) sb2.addEventListener('click', async () => {
        sb2.disabled = true;
        try {
          const f = $('#pf', root).files[0];
          const path = f ? await api.uploadProof(f, id) : null;
          await api.submitStatus(kind, id, cur, $('#rm', root).value.trim(), path);
          $('#msg', root).innerHTML = '<div class="ok" role="status">Status submitted. The HOD can see it now.</div>'; toast('Status submitted'); setTimeout(() => location.reload(), 700); return;
        } catch (e) { $('#msg', root).innerHTML = `<div class="err" role="alert">${esc(e.message)}</div>`; }
        sb2.disabled = false;
      });
      const cp = $('#copy', root); if (cp) cp.addEventListener('click', () => copyText(link));
      const dl = $('#del', root);
      if (dl) dl.addEventListener('click', async () => {
        if (!(await ask({ title: 'Delete this?', body: '<p class="mut">This cannot be undone.</p>', ok: 'Delete', danger: true }))) return;
        try { isTask ? await api.delTask(id) : await api.delDuty(id); toast('Deleted'); location.hash = isTask ? '#/work' : '#/duties'; } catch (e) { toast(e.message); }
      });
    },
  };
}
export const taskDetail = ({ id }) => detail('tasks', id);
export const dutyDetail = ({ id }) => detail('duties', id);

// ---------- Reports ----------
export async function reports({ q }) {
  const me = S.me, isHod = me.role === 'hod';
  const fac = isHod ? await api.faculty(true) : [];
  const st = { on: q.on === 'duties' ? 'duties' : 'tasks', kind: '', faculty: '', from: q.from || addDays(today(), -30), to: q.to || addDays(today(), 30), status: '', ver: isHod ? 'verified' : 'all', rows: null, shown: 50 };
  const tcols = ['Date', 'Faculty', 'Description', 'Type', 'Assigned by', 'Due', 'Status', 'Remarks', 'Verified'];
  const dcols = ['Date', 'Faculty', 'Duty', 'Place', 'Status', 'Remarks', 'Verified'];
  const pill = (k, v, l) => `<button type="button" class="pill f ${st[k] === v ? 'on' : ''}" data-k="${k}" data-v="${v}">${l}</button>`;
  const statuses = st.on === 'tasks' ? ['Pending', 'In progress', 'Completed'] : ['Pending', 'Acknowledged', 'Completed'];
  const toRows = () => st.on === 'tasks'
    ? st.rows.map((t) => [fmtDate(t.task_date), t.faculty?.full_name || '', t.description, t.kind === 'regular' ? 'Regular' : 'Assigned', t.assigned_by || 'Self', fmtDate(t.due_date), t.status, t.remarks || '', t.verified_at ? 'Verified ' + fmtDateTs(t.verified_at) : 'Not yet'])
    : st.rows.map((d) => [fmtDate(d.duty_date), d.faculty?.full_name || '', d.duty_type, d.place, d.status, d.remarks || '', d.verified_at ? 'Verified ' + fmtDateTs(d.verified_at) : 'Not yet']);
  const summary = () => `${st.on === 'tasks' ? 'Work report' : 'Duty report'} · ${fmtDate(st.from)} to ${fmtDate(st.to)}${st.kind ? ' · ' + st.kind : ''}${st.status ? ' · ' + st.status : ''}${st.ver !== 'all' ? ' · ' + (st.ver === 'verified' ? 'HOD verified' : 'Not verified') : ''}${st.faculty ? ' · ' + (fac.find((f) => f.id === st.faculty)?.full_name || '') : ''}`;
  return {
    html: `${header('Reports', { sub: 'Filter, then generate', back: '/' })}<div class="pad" id="rp"></div>${nav(me.role, '/reports')}`,
    bind(root) {
      const box = $('#rp', root);
      const draw = () => {
        const sts = st.on === 'tasks' ? ['Pending', 'In progress', 'Completed'] : ['Pending', 'Acknowledged', 'Completed'];
        const cols = st.on === 'tasks' ? tcols : dcols;
        const rows = st.rows ? toRows() : [];
        box.innerHTML = `<div class="card stack">
<div><div class="l">Report on</div><div class="row wrap" style="justify-content:flex-start;gap:8px">${pill('on', 'tasks', 'Work')}${pill('on', 'duties', 'Duties')}</div></div>
${st.on === 'tasks' ? `<div><div class="l">Work type</div><div class="row wrap" style="justify-content:flex-start;gap:8px">${pill('kind', '', 'All')}${pill('kind', 'regular', 'Regular')}${pill('kind', 'assigned', 'Assigned')}</div></div>` : ''}
${isHod ? `<div><label class="l" for="rf">Faculty</label><select id="rf"><option value="">All faculty</option>${fac.map((f) => `<option value="${f.id}" ${st.faculty === f.id ? 'selected' : ''}>${esc(f.full_name)}</option>`).join('')}</select></div>` : ''}
<div class="grid2"><div><label class="l" for="fr">From</label><input id="fr" type="date" value="${st.from}"></div><div><label class="l" for="to">To</label><input id="to" type="date" value="${st.to}"></div></div>
<div><div class="l">HOD verification</div><div class="row wrap" style="justify-content:flex-start;gap:8px">${pill('ver', 'verified', 'Verified')}${pill('ver', 'pending', 'Not verified')}${pill('ver', 'all', 'All')}</div></div>
<div><div class="l">Status</div><div class="row wrap" style="justify-content:flex-start;gap:8px">${pill('status', '', 'All')}${sts.map((s) => pill('status', s, s)).join('')}</div></div>
<button class="btn" id="gen">Generate report</button></div>
${st.rows ? `<section><h2 style="margin-bottom:10px">Preview · ${rows.length} result${rows.length === 1 ? '' : 's'}</h2>
<div class="stack s10">${rows.length ? rows.slice(0, st.shown).map((r, i) => `<div class="card tight"><div class="row" style="align-items:flex-start"><div style="min-width:0"><div class="ttl">${esc(r[2])}</div><div class="mut" style="margin-top:3px">${esc(r[1])} · ${esc(r[0])}${st.on === 'duties' ? ' · ' + esc(r[3]) : ''}</div></div>${st.on === 'tasks' ? statusChip(r[6]) : statusChip(r[4])}</div></div>`).join('') : '<div class="empty">Nothing matches these filters.</div>'}</div>
${rows.length > st.shown ? `<button class="btn sec" id="more" style="margin-top:12px">Show more (${st.shown} of ${rows.length})</button>` : ''}
${rows.length ? `<div class="grid2" style="margin-top:12px"><button class="btn sec" id="pdf">Download PDF</button><button class="btn sec" id="xls">Download Excel</button></div>` : ''}</section>` : ''}`;
        const more = $('#more', box); if (more) more.addEventListener('click', () => { st.shown += 50; draw(); });
        $$('[data-k]', box).forEach((b) => b.addEventListener('click', () => { readInputs(); st[b.dataset.k] = b.dataset.v; if (b.dataset.k === 'on') { st.status = ''; st.kind = ''; } st.rows = null; st.shown = 50; draw(); }));
        $('#gen', box).addEventListener('click', run);
        const p = $('#pdf', box), x = $('#xls', box);
        if (p) p.addEventListener('click', async () => {
          const { jsPDF } = await import('jspdf'); const at = (await import('jspdf-autotable')).default;
          const doc = new jsPDF({ orientation: 'landscape' });
          doc.setFontSize(14); doc.text('Department Task and Duty Report', 14, 14);
          doc.setFontSize(9); doc.text(summary(), 14, 20); doc.text(`Generated ${fmtDate(today())}`, 14, 25);
          at(doc, { head: [cols], body: rows, startY: 30, styles: { fontSize: 8 }, headStyles: { fillColor: [43, 63, 160] } });
          await saveFile(`${st.on === 'tasks' ? 'work' : 'duty'}-report-${today()}.pdf`, 'application/pdf', doc.output('blob'));
        });
        if (x) x.addEventListener('click', async () => {
          const XLSX = await import('xlsx');
          const ws = XLSX.utils.aoa_to_sheet([[summary()], [], cols, ...rows]);
          ws['!cols'] = cols.map((c) => ({ wch: c === 'Description' ? 40 : 16 }));
          const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Report');
          const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
          await saveFile(`${st.on === 'tasks' ? 'work' : 'duty'}-report-${today()}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', new Blob([out]));
        });
      };
      const readInputs = () => { const g = (i) => $(i, box); if (g('#fr')) { st.from = g('#fr').value; st.to = g('#to').value; } if (g('#rf')) st.faculty = g('#rf').value; };
      const run = async () => {
        readInputs();
        const b = $('#gen', box); b.disabled = true;
        try {
          const f = { from: st.from, to: st.to, status: st.status || undefined, faculty_id: isHod ? (st.faculty || undefined) : me.id };
          if (st.on === 'tasks') { f.kind = st.kind || undefined; st.rows = await api.tasks(f); } else st.rows = await api.duties(f);
          st.shown = 50; if (st.ver === 'verified') st.rows = st.rows.filter((x) => x.verified_at); else if (st.ver === 'pending') st.rows = st.rows.filter((x) => !x.verified_at);
        } catch (e) { toast(e.message); }
        draw();
      };
      draw();
    },
  };
}
