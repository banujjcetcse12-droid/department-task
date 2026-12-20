import { S, signIn, signInGoogle, signOut, isNative, sb } from './api.js';
import { nativeGoogle } from './native.js';
import { $, icon, toast, esc } from './ui.js';

export async function login() {
  return {
    html: `<div class="login"><div><div class="logo">${icon('work', 30)}</div>
<h1 style="margin:20px 0 6px">Department Task and Duty Manager</h1>
<p class="mut" style="font-size:15px;line-height:1.5">Assign work, plan exam duties and track every task in one place.</p></div>
<form id="f" class="stack" autocomplete="on">
<div><label class="l" for="u">Username</label><input id="u" name="username" autocomplete="username" autocapitalize="none" required></div>
<div><label class="l" for="p">Password</label><input id="p" name="password" type="password" autocomplete="current-password" required></div>
<div id="e">${S.notice ? `<div class="err" role="alert">${esc(S.notice)}</div>` : ''}</div>
<button class="btn" id="go">Sign in</button>
<div class="mut" style="text-align:center">or</div><button type="button" class="btn sec" id="gg">Sign in with Google (Gmail)</button>
<p class="mut">First time with Gmail? Sign in once, then the HOD approves your access. Forgot your password? Ask the HOD to reset it.</p></form></div>`,
    bind(root) {
      const gg = $('#gg', root);
      if (gg) gg.addEventListener('click', async () => {
        gg.disabled = true;
        try { await (isNative() ? nativeGoogle() : signInGoogle()); } catch (e) { $('#e', root).innerHTML = `<div class="err" role="alert">${esc(e.message)}</div>`; gg.disabled = false; }
      });
      $('#f', root).addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const b = $('#go', root); b.disabled = true; $('#e', root).innerHTML = '';
        try {
          const me = await signIn($('#u', root).value, $('#p', root).value);
          const next = sessionStorage.getItem('next');
          sessionStorage.removeItem('next');
          location.hash = me.must_change_password ? '#/change-password' : (next || '#/');
        } catch (e) { $('#e', root).innerHTML = `<div class="err" role="alert">${esc(e.message)}</div>`; b.disabled = false; }
      });
    },
  };
}

export async function changePassword() {
  return {
    html: `<div class="login"><div><h1>Set a new password</h1><p class="mut" style="font-size:15px;margin-top:8px">${S.me.must_change_password ? 'You are using a temporary password. Choose your own to continue.' : 'Choose a new password.'}</p></div>
<form id="f" class="stack">
<div><label class="l" for="n1">New password</label><input id="n1" type="password" autocomplete="new-password" minlength="8" required></div>
<div><label class="l" for="n2">Confirm password</label><input id="n2" type="password" autocomplete="new-password" minlength="8" required></div>
<div id="e"></div><button class="btn" id="go">Save password</button>
${S.me.must_change_password ? '' : '<a class="btn sec" href="#/">Cancel</a>'}</form></div>`,
    bind(root) {
      $('#f', root).addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const a = $('#n1', root).value, c = $('#n2', root).value;
        if (a !== c) { $('#e', root).innerHTML = '<div class="err" role="alert">Passwords do not match</div>'; return; }
        const b = $('#go', root); b.disabled = true;
        const { error } = await sb.auth.updateUser({ password: a });
        if (error) { $('#e', root).innerHTML = `<div class="err" role="alert">${esc(error.message)}</div>`; b.disabled = false; return; }
        const { error: e2 } = await sb.rpc('clear_must_change');
        if (e2) { $('#e', root).innerHTML = `<div class="err" role="alert">Password was changed, but saving that failed: ${esc(e2.message)}. Tap Save password again.</div>`; b.disabled = false; return; }
        S.me.must_change_password = false;
        toast('Password updated'); location.hash = '#/';
      });
    },
  };
}

export async function pending() {
  const rej = S.me.approval === 'rejected';
  return {
    html: `<div class="login"><div><div class="logo">${icon('work', 30)}</div>
<h1 style="margin:20px 0 6px">${rej ? 'Access not approved' : 'Waiting for HOD approval'}</h1>
<p class="mut" style="font-size:15px;line-height:1.5">${esc(S.me.full_name)} (${esc(S.me.email || '')})<br>${rej ? 'The HOD has not approved this account. Please contact the HOD.' : 'Your Gmail is registered. You can use the app as soon as the HOD approves it.'}</p></div>
<div class="stack"><button class="btn" id="chk">Check again</button><button class="btn sec" id="so">Sign out</button></div></div>`,
    bind(root) {
      $('#chk', root).addEventListener('click', async () => { S.me = null; location.hash = '#/'; location.reload(); });
      $('#so', root).addEventListener('click', async () => { await signOut(); location.hash = '#/login'; });
    },
  };
}
