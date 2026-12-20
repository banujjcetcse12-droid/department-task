import * as api from './api.js';
import { $, $$, esc, toast, saveFile } from './ui.js';

const MAX = 5 * 1024 * 1024;
const OK = /^(image\/(png|jpe?g|webp)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document))$/;
const PH = { assigned: 'Attached when assigned', completed: 'Attached on completion' };

export const attachField = (id = 'af', label = 'Attach files (optional)') =>
  `<div><label class="l" for="${id}">${label}</label><input id="${id}" type="file" multiple accept=".pdf,.doc,.docx,image/png,image/jpeg,image/webp" style="height:auto;padding:10px 14px"><div class="mut" style="margin-top:5px">PDF, Word or image. Up to 5 MB each.</div></div>`;

const b64 = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = () => rej(new Error('Could not read the file')); r.readAsDataURL(f); });

export function checkFiles(input) {
  for (const f of Array.from(input?.files || [])) {
    if (f.size > MAX) throw new Error(`${f.name} is larger than 5 MB`);
    if (!OK.test(f.type)) throw new Error(`${f.name}: only PDF, Word or image files are allowed`);
  }
}

// Uploads every chosen file. Throws on the first failure.
export async function uploadFiles(input, table, id, phase) {
  const files = Array.from(input?.files || []);
  checkFiles(input);
  for (const f of files) await api.filesFn({ action: 'upload', table, id, phase, name: f.name, mime: f.type, data: await b64(f) });
  return files.length;
}

export async function openFile(a) {
  const r = await api.filesFn({ action: 'get', id: a.id });
  if (r.url) { window.open(r.url, '_blank'); return; }
  const bin = atob(r.data); const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const blob = new Blob([u], { type: r.mime });
  if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) { await saveFile(r.name, r.mime, blob); return; }
  window.open(URL.createObjectURL(blob), '_blank');
}

const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

export async function loadAttachments(box, table, id) {
  if (!box) return;
  let list = [];
  try { list = await api.attachments(table, id); } catch (_) { box.innerHTML = ''; return; }
  if (!list.length) { box.innerHTML = ''; return; }
  const grp = (p) => { const g = list.filter((a) => a.phase === p); return g.length ? `<div class="l" style="margin-top:8px">${PH[p]}</div>${g.map((a) => `<div class="meta"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(a.name)} <span class="mut">${kb(a.size)}</span></span><span><a href="#" data-at="${a.id}">Open</a></span></div>`).join('')}` : ''; };
  box.innerHTML = `<div class="card stack s10"><h2>Attachments (${list.length})</h2>${grp('assigned')}${grp('completed')}</div>`;
  $$('[data-at]', box).forEach((l) => l.addEventListener('click', async (e) => { e.preventDefault(); try { await openFile(list.find((a) => a.id === l.dataset.at)); } catch (er) { toast(er.message); } }));
}
