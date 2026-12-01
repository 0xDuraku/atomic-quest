/** Entry point: sign-in screen, session handling and wiring the game to Supabase. */
import { createClient } from '@supabase/supabase-js';
import './style.css';
import { World } from './stage/world.js';
import { startGame } from './game.js';
import { createSync } from './sync.js';
import { supabaseStore } from './store.js';
import { supabaseSocial } from './social.js';
import { applyStatic, setLang } from './i18n.js';
import { RELEASE_LABEL } from './version.js';

const $ = (id) => document.getElementById(id);
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/* the message keeps its dictionary key so it follows the language switch */
function showMessage(messageKey) {
  $('loginMsg').dataset.i18n = messageKey;
  $('loginMsg').hidden = false;
  applyStatic();
}

function showLogin(messageKey) {
  $('login').hidden = false;
  /* a traveller and a monster greet new players; on wide screens the sign-in panel covers the right side */
  World.info = () => ({ level: 5, streak: 0, look: { skin: 1, hair: 1, shirt: 0, g: 'f', w: 'staff', t: 2, o: 'tunic', b: 'cape' }, foe: { id: 'greeter', type: 0, color: 0 } });
  World.cover = () => (innerWidth >= 900 ? document.querySelector('.login .body').offsetWidth : 0);
  World.init($('loginWorld'));
  if (/Instagram|FBAN|FBAV|Line\/|TikTok|musical_ly|; wv\)/i.test(navigator.userAgent)) $('inApp').hidden = false;
  if (messageKey) showMessage(messageKey);
}

async function boot() {
  if (!url || !key) {
    showLogin('login.noServer');
    $('googleBtn').disabled = true;
    return;
  }
  const supabase = createClient(url, key, { auth: { flowType: 'pkce' } });
  const params = new URLSearchParams(location.search + '&' + location.hash.slice(1));
  const oauthFailed = params.has('error');
  const { data, error } = await supabase.auth.getSession();
  const user = data?.session?.user;

  /* account switch or sign-out (also from another tab): reload so no state leaks across users */
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' && user) location.reload();
    if (event === 'SIGNED_IN' && user && session?.user.id !== user.id) location.reload();
  });

  if (!user) {
    showLogin(oauthFailed || error ? 'login.failed' : '');
    $('googleBtn').addEventListener('click', async () => {
      $('googleBtn').disabled = true;
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: location.origin },
      });
      if (err) {
        $('googleBtn').disabled = false;
        showMessage('login.openFailed');
      }
    });
    return;
  }

  const fx = new URLSearchParams(location.search).get('fx') || ''; /* read before the address is cleaned */
  if (location.search || location.hash) history.replaceState(null, '', location.pathname);
  const meta = user.user_metadata || {};
  startGame({
    fx,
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
    social: supabaseSocial(supabase, user.id),
    createSync: (hooks) => createSync({ store: supabaseStore(supabase, user.id), ...hooks }),
  });
}

document.addEventListener('click', (event) => {
  const choice = event.target.closest('[data-lang]');
  if (choice) setLang(choice.dataset.lang);
});
applyStatic();
$('version').textContent = RELEASE_LABEL;

boot().catch((e) => {
  console.error(e);
  showLogin('login.crashed');
});
