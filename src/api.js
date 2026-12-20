import { createClient } from '@supabase/supabase-js';

const URL = 'https://rgtjaiogrrbstqktbdck.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJndGphaW9ncnJic3Rxa3RiZGNrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc3MjA1OTcsImV4cCI6MjExMzI5NjU5N30.hbcTnPz8IESE4nQmHaYPkbcs-CEX2jJV_Lq_uAmBS9Y';
export const AUTH_DOMAIN = 'dept-tasks.app';
export const PUBLIC_URL = (import.meta.env.VITE_PUBLIC_URL || location.origin).replace(/\/$/, '');

export const sb = createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, flowType: 'pkce' } });
export const S = { me: null };
const COLS = 'id,role,full_name,username,email,designation,mobile,joining_date,faculty_inst_id,aicte_id,au_coe_no,affiliation_no,aadhaar_last4,pan_last4,active,approval,google,must_change_password,created_at';

export async function loadMe() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { S.me = null; return null; }
  const { data, error, status } = await sb.from('profiles').select(COLS).eq('id', session.user.id).single();
  if (error) {
    // Auth/permission problems mean no usable profile. Anything else (network, 5xx) keeps the user signed in.
    if (status === 401 || status === 403 || status === 404 || error.code === 'PGRST301' || error.code === 'PGRST116') { S.me = null; return null; }
    if (S.me) return S.me;
    const e = new Error('Network problem. Check your connection and try again.'); e.net = true; throw e;
  }
  if (!data.active && data.approval === 'approved') {
    await sb.auth.signOut(); S.me = null; S.notice = 'This login is disabled. Contact the HOD.'; return null;
  }
  S.me = data;
  return S.me;
}

export async function signIn(username, password) {
  const email = `${username.trim().toLowerCase()}@${AUTH_DOMAIN}`;
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error('Wrong username or password');
  const me = await loadMe();
  if (!me || !me.active) { await sb.auth.signOut(); S.me = null; throw new Error('This login is disabled. Contact the HOD.'); }
  return me;
}

export const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
export async function signInGoogle() {
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: PUBLIC_URL + '/', queryParams: { prompt: 'select_account' } } });
  if (error) throw new Error(error.message);
}

export async function signOut() { await sb.auth.signOut(); S.me = null; }

export async function admin(action, body = {}) {
  const { data, error } = await sb.functions.invoke('admin-users', { body: { action, ...body } });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); if (j.error) msg = j.error; } catch (_) { /* keep message */ }
    throw new Error(msg);
  }
  if (data && data.error) throw new Error(data.error);
  return data;
}

const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

export async function faculty(all = false) {
  let q = sb.from('profiles').select(COLS).eq('role', 'faculty').order('full_name');
  q = all ? q.neq('approval', 'pending') : q.eq('active', true);
  return ok(await q);
}
export async function pendingUsers() { return ok(await sb.from('profiles').select(COLS).eq('role', 'faculty').eq('approval', 'pending').order('created_at')); }
export async function approveUser(id, okFlag) { ok(await sb.rpc('hod_approve', { p_id: id, p_ok: okFlag })); }
export async function linkGoogle(newId, oldId) { ok(await sb.rpc('hod_link_google', { p_new: newId, p_old: oldId })); }
export async function setGoogle(id) { ok(await sb.rpc('hod_set_google', { p_id: id })); }
export async function facultyById(id) { return ok(await sb.from('profiles').select(COLS).eq('id', id).single()); }

export async function tasks(f = {}) {
  let q = sb.from('tasks').select('*, faculty:profiles!faculty_id(full_name)').order('created_at', { ascending: false });
  if (f.faculty_id) q = q.eq('faculty_id', f.faculty_id);
  if (f.kind) q = q.eq('kind', f.kind);
  if (f.status) q = q.eq('status', f.status);
  if (f.from) q = q.gte('task_date', f.from);
  if (f.to) q = q.lte('task_date', f.to);
  return ok(await q.limit(f.limit || 1000));
}
export async function task(id) { return ok(await sb.from('tasks').select('*, faculty:profiles!faculty_id(full_name)').eq('id', id).single()); }
export async function addTask(row) { return ok(await sb.from('tasks').insert(row).select().single()); }
export async function delTask(id) { return ok(await sb.from('tasks').delete().eq('id', id)); }

export async function duties(f = {}) {
  let q = sb.from('duties').select('*, faculty:profiles!faculty_id(full_name)').order('duty_date', { ascending: true });
  if (f.faculty_id) q = q.eq('faculty_id', f.faculty_id);
  if (f.status) q = q.eq('status', f.status);
  if (f.from) q = q.gte('duty_date', f.from);
  if (f.to) q = q.lte('duty_date', f.to);
  return ok(await q.limit(f.limit || 1000));
}
export async function duty(id) { return ok(await sb.from('duties').select('*, faculty:profiles!faculty_id(full_name)').eq('id', id).single()); }
export async function addDuty(row) { return ok(await sb.from('duties').insert(row).select().single()); }
export async function delDuty(id) { return ok(await sb.from('duties').delete().eq('id', id)); }

export async function markSeen(table, id) { await sb.rpc('mark_seen', { p_table: table, p_id: id }); }
export async function markFeedbackSeen(table, id) { await sb.rpc('mark_feedback_seen', { p_table: table, p_id: id }); }
export async function verifyItem(table, id, okFlag, note) { ok(await sb.rpc('verify_item', { p_table: table, p_id: id, p_ok: okFlag, p_note: note || null })); }
export async function submitStatus(table, id, status, remarks, proof) {
  const fn = table === 'tasks' ? 'submit_task_status' : 'submit_duty_status';
  ok(await sb.rpc(fn, { p_id: id, p_status: status, p_remarks: remarks || null, p_proof: proof || null }));
}
export const PROOF_MAX = 5 * 1024 * 1024;
const PROOF_OK = /^(image\/(png|jpe?g|webp)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document))$/;
export async function uploadProof(file, key) {
  if (file.size > PROOF_MAX) throw new Error('File is larger than 5 MB');
  if (!PROOF_OK.test(file.type)) throw new Error('Only PDF, Word or image files are allowed');
  const path = `${S.me.id}/${key}-${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`;
  const { error } = await sb.storage.from('proofs').upload(path, file);
  if (error) throw new Error(error.message);
  return path;
}
export async function proofUrl(path) {
  const { data, error } = await sb.storage.from('proofs').createSignedUrl(path, 600);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

export async function filesFn(body) {
  const { data, error } = await sb.functions.invoke('files', { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); if (j.error) msg = j.error; } catch (_) { /* keep message */ }
    throw new Error(msg);
  }
  if (data && data.error) throw new Error(data.error);
  return data;
}
export async function attachments(table, id) {
  const col = table === 'tasks' ? 'task_id' : 'duty_id';
  return ok(await sb.from('attachments').select('id,phase,name,mime,size,store,created_at').eq(col, id).order('created_at'));
}
