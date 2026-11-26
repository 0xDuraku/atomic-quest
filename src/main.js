import { createClient } from '@supabase/supabase-js';
import './style.css';
import { World } from './art.js';
import { startGame } from './game.js';
import { createSync } from './sync.js';
import { supabaseStore } from './store.js';

const $ = (id) => document.getElementById(id);
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

function showLogin(message) {
  $('login').hidden = false;
  World.init($('loginWorld'));
  if (/Instagram|FBAN|FBAV|Line\/|TikTok|musical_ly|; wv\)/i.test(navigator.userAgent)) $('inApp').hidden = false;
  if (message) {
    $('loginMsg').textContent = message;
    $('loginMsg').hidden = false;
  }
}

async function boot() {
  if (!url || !key) {
    showLogin('Server belum disetel. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY, lalu deploy ulang.');
    $('googleBtn').disabled = true;
    return;
  }
  const supabase = createClient(url, key, { auth: { flowType: 'pkce' } });
  const params = new URLSearchParams(location.search + '&' + location.hash.slice(1));
  const oauthFailed = params.has('error');
  const { data, error } = await supabase.auth.getSession();
  const user = data?.session?.user;

  /* pindah akun atau keluar (termasuk dari tab lain): muat ulang biar state bersih */
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' && user) location.reload();
    if (event === 'SIGNED_IN' && user && session?.user.id !== user.id) location.reload();
  });

  if (!user) {
    showLogin(oauthFailed || error ? 'Login belum berhasil. Coba sekali lagi.' : '');
    $('googleBtn').addEventListener('click', async () => {
      $('googleBtn').disabled = true;
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: location.origin },
      });
      if (err) {
        $('googleBtn').disabled = false;
        $('loginMsg').textContent = 'Nggak bisa membuka login Google. Cek koneksi, lalu coba lagi.';
        $('loginMsg').hidden = false;
      }
    });
    return;
  }

  if (location.search || location.hash) history.replaceState(null, '', location.pathname);
  const meta = user.user_metadata || {};
  startGame({
    account: {
      id: user.id,
      email: user.email || '',
      firstName: String(meta.full_name || meta.name || '').split(' ')[0].slice(0, 24),
      async signOut() {
        await supabase.auth.signOut({ scope: 'local' });
        location.reload();
      },
      async deleteAccount() {
        const { error: err } = await supabase.rpc('delete_my_account');
        if (err) throw err;
      },
    },
    createSync: (hooks) => createSync({ store: supabaseStore(supabase, user.id), ...hooks }),
  });
}

boot().catch((e) => {
  console.error(e);
  showLogin('Aplikasi gagal dimuat. Muat ulang halaman ini.');
});
