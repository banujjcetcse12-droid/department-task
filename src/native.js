import { sb, isNative } from './api.js';

export const NATIVE_REDIRECT = 'in.dept.tasks://auth';

export async function nativeGoogle() {
  const { data, error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: NATIVE_REDIRECT, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } } });
  if (error) throw new Error(error.message);
  const { Browser } = await import('@capacitor/browser');
  await Browser.open({ url: data.url });
}

export async function initNativeAuth() {
  if (!isNative()) return;
  const { App } = await import('@capacitor/app');
  App.addListener('appUrlOpen', async ({ url }) => {
    if (!url || !url.startsWith(NATIVE_REDIRECT)) return;
    try {
      const code = new URL(url).searchParams.get('code');
      if (code) { const { error } = await sb.auth.exchangeCodeForSession(code); if (error) throw error; }
      const { Browser } = await import('@capacitor/browser');
      await Browser.close().catch(() => {});
    } catch (_) { /* fall through to reload */ }
    location.hash = '#/';
    location.reload();
  });
}
