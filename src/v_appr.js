import * as api from './api.js';
import { $, $$, esc, header, nav, chip, fmtStamp, toast, ask } from './ui.js';

export async function pendingBanner() {
  const pend = await api.pendingUsers().catch(() => []);
  return pend.length ? `<a class="card tight row" href="#/approvals" style="color:inherit;border-color:var(--amb)"><div><div class="ttl">${pend.length} faculty waiting for access approval</div><div class="mut" style="margin-top:2px">Signed in with Gmail. Tap to approve.</div></div>${chip('Approve', 'amb')}</a>` : '';
}

export async function approvals() {
  const [pend, fac] = await Promise.all([api.pendingUsers(), api.faculty(true)]);
  const unlinked = fac.filter((f) => f.approval === 'approved');
  return {
    html: `${header('Access approvals', { sub: 'Faculty who signed in with Gmail', back: '/' })}<div class="pad stack" id="box" style="padding-bottom:90px"></div>${nav('hod', '/')}`,
    bind(root) {
      const box = $('#box', root);
      const draw = () => {
        box.innerHTML = pend.length ? pend.map((p) => `<div class="card stack" style="gap:8px"><div><div class="ttl">${esc(p.full_name)}</div><div class="mut">${esc(p.email || '')} · ${fmtStamp(p.created_at)}</div></div>
<div><label class="l" for="l${p.id}">Link to a faculty you already registered (keeps tasks and details). Same Gmail is selected automatically.</label>
<select id="l${p.id}"><option value="">New faculty (no link)</option>${unlinked.map((f) => `<option value="${f.id}" ${f.email && p.email && f.email.toLowerCase() === p.email.toLowerCase() ? 'selected' : ''}>${esc(f.full_name)} (${esc(f.username)})</option>`).join('')}</select></div>
<div class="tools"><button data-ok="${p.id}">Approve</button><button data-no="${p.id}">Reject</button></div></div>`).join('') : '<div class="empty">No one is waiting for approval.</div>';
        $$('[data-ok]', box).forEach((b) => b.addEventListener('click', async () => {
          const id = b.dataset.ok, link = $('#l' + id, box).value;
          try { if (link) await api.linkGoogle(id, link); else await api.approveUser(id, true); pend.splice(pend.findIndex((x) => x.id === id), 1); toast('Approved'); draw(); } catch (e) { toast(e.message); }
        }));
        $$('[data-no]', box).forEach((b) => b.addEventListener('click', async () => {
          const id = b.dataset.no;
          if (!(await ask({ title: 'Reject this sign-in?', body: '<p class="mut">They will not get access.</p>', ok: 'Reject', danger: true }))) return;
          try { await api.approveUser(id, false); pend.splice(pend.findIndex((x) => x.id === id), 1); toast('Rejected'); draw(); } catch (e) { toast(e.message); }
        }));
      };
      draw();
    },
  };
}
