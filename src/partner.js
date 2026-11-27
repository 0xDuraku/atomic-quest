/** The Partner tab: player profile, requests, timeline and reactions. Server access is in social.js. */
import { t } from './i18n.js';
import { play } from './audio.js';
import { drawHero } from './art.js';
import { cleanName, isValidName, publication, sharedHabits } from './share.js';

const EMOJI = { love: '❤️', break: '💔' };
const KIND_STYLE = { full: 'good', mini: 'good', resist: 'good', slip: 'bad' };

/**
 * `ui` holds the game's HTML helpers, `game` the few things this tab needs to know or change in the save.
 */
export function createPartner({ social, ui, game }) {
  const { esc, btn, fmtDate, toast, ask } = ui;
  const myId = social.userId;
  let status = 'idle', me = null, links = [], people = {}, feed = [];
  let view = null, query = '', results = null, nameDraft = null, busy = false;
  let published = '', timer = null, queue = Promise.resolve(), loading = Promise.resolve();

  const otherId = (link) => (link.requester === myId ? link.addressee : link.requester);
  const partners = () => links.filter((l) => l.status === 'accepted');
  const incoming = () => links.filter((l) => l.status === 'pending' && l.addressee === myId);
  const outgoing = () => links.filter((l) => l.status === 'pending' && l.requester === myId);
  const warn = (e) => console.warn('[partner]', e?.message || e);
  const failed = (e) => { warn(e); play('error'); toast(t('partner.failed')); };

  /* ---------- loading and publishing ---------- */
  /* loads run one after another, so the last one always reflects the latest action */
  function refresh() {
    loading = loading.then(load).catch(warn);
    return loading;
  }
  async function load() {
    if (status !== 'ready') { status = 'loading'; game.changed(); }
    const before = JSON.stringify([status, me, links, people, feed]);
    try {
      me = await social.profile();
      if (me) {
        ({ links, people } = await social.connections());
        feed = await social.feed();
        game.adoptName(me.name);
        view ||= partners().length ? 'feed' : 'people';
      }
      status = 'ready';
    } catch (e) {
      warn(e);
      if (status !== 'ready') status = 'error';
    }
    if (before !== JSON.stringify([status, me, links, people, feed])) game.changed();
    if (me) publish();
  }

  /* send shared check-ins after the save itself is on the server */
  function publish() {
    queue = queue.then(doPublish).catch(warn);
    return queue;
  }
  async function doPublish() {
    if (!me || !game.ready()) return;
    /* another device may have changed what is shared, so merge with the server first */
    await game.sync();
    if (!game.ready()) return;
    const data = publication(game.core(), game.months(), game.today());
    const signature = JSON.stringify(data);
    if (signature !== published) {
      await social.publish(data);
      published = signature;
      feed = await social.feed();
      game.changed();
    }
    const level = game.level(), look = game.core().look;
    const same = me.level === level && ['skin', 'hair', 'shirt'].every((k) => me.look?.[k] === look[k]);
    if (!same) me = await social.updateProfile({ level, look });
  }

  /* ---------- actions ---------- */
  async function once(task) {
    if (busy) return false;
    busy = true;
    try { await task(); return true; } catch (e) { failed(e); return false; } finally { busy = false; }
  }
  async function claim(raw, save) {
    const name = cleanName(raw);
    if (!isValidName(name)) { play('error'); toast(t('partner.nameRule')); return false; }
    if (busy) return false;
    busy = true;
    try {
      me = await save(name);
      return true;
    } catch (e) {
      if (e?.code === '23505') { play('error'); toast(t('partner.nameTaken')); } else failed(e);
      return false;
    } finally { busy = false; }
  }
  async function activate(raw) {
    const ok = await claim(raw, (name) => social.createProfile({ name, level: game.level(), look: game.core().look }));
    if (!ok) return;
    view = 'people';
    play('confirm');
    toast(t('partner.activated'));
    game.adoptName(me.name);
    await refresh();
    game.changed();
  }
  async function search(raw) {
    query = raw.trim();
    if (query.length < 2) { play('error'); toast(t('partner.searchShort')); return; }
    await once(async () => { results = await social.find(query); play('cursor'); });
    game.changed();
  }
  async function change(action, sound, message) {
    const ok = await once(action);
    if (ok) { play(sound); if (message) toast(t(message)); }
    await refresh();
    game.changed();
  }
  async function react(target) {
    const [type, id, emoji] = target.split(':');
    const item = feed.find((i) => i.type === type && String(i.id) === id);
    if (!item || busy) return;
    const mine = item.reactions.find((r) => r.user_id === myId);
    const next = mine?.emoji === emoji ? null : emoji;
    const before = item.reactions;
    /* show it right away, roll back if the server refuses */
    item.reactions = before.filter((r) => r.user_id !== myId).concat(next ? [{ user_id: myId, emoji: next }] : []);
    play(next ? (next === 'love' ? 'coin' : 'hurt') : 'cancel');
    game.changed();
    const ok = await once(() => social.react(type, item.id, next));
    if (!ok) { item.reactions = before; await refresh(); game.changed(); }
  }
  function act(action, id) {
    const link = links.find((l) => String(l.id) === id);
    if (action === 'p-sub') { view = id; play('cursor'); game.changed(); }
    else if (action === 'p-refresh') { play('cursor'); published = ''; refresh(); }
    else if (action === 'p-copy') copyId();
    else if (action === 'p-add') change(() => social.request(id), 'confirm', 'partner.sent');
    else if (action === 'p-accept') change(() => social.accept(link.id), 'trophy', 'partner.accepted');
    else if (action === 'p-decline' || action === 'p-cancel') change(() => social.remove(link.id), 'cancel');
    else if (action === 'p-end' && link) {
      ask(t('partner.endAsk', { name: people[otherId(link)]?.name || '' }), t('partner.end'), () => change(() => social.remove(link.id), 'cancel'));
    } else if (action === 'p-stop') {
      const shared = sharedHabits(game.core().habits).find((s) => s.key === id);
      if (shared) ask(t('partner.stopAsk', { name: shared.habit.name }), t('partner.stop'), () => { play('cancel'); game.stopSharing(id); });
    } else if (action === 'p-react') react(id);
  }
  function copyId() {
    const done = () => { play('confirm'); toast(t('partner.copied')); };
    navigator.clipboard?.writeText(me.player_id).then(done, () => toast(me.player_id));
  }

  /* ---------- screens ---------- */
  const avatar = (id) => `<canvas class="face" width="26" height="30" data-player="${esc(id)}" aria-hidden="true"></canvas>`;
  const nameOf = (id) => (id === myId ? t('partner.you') : people[id]?.name || t('partner.someone'));
  function person(id, actions) {
    const p = people[id] || {};
    return `<div class="line">${avatar(id)}<div class="name"><b>${esc(p.name || '')}</b><div class="cue">${p.level ? t('partner.level', { level: +p.level }) + ' · ' : ''}${esc(p.player_id || '')}</div></div><div class="row">${actions}</div></div>`;
  }
  function reactions(item) {
    if (item.user_id === myId) {
      const list = Object.keys(EMOJI).map((e) => {
        const who = item.reactions.filter((r) => r.emoji === e).map((r) => esc(nameOf(r.user_id)));
        return who.length ? `<span><span aria-label="${t('partner.' + e)}">${EMOJI[e]}</span> ${who.join(', ')}</span>` : '';
      }).join('');
      return list ? `<div class="reacts">${list}</div>` : '';
    }
    return `<div class="reacts">${Object.keys(EMOJI).map((e) => {
      const n = item.reactions.filter((r) => r.emoji === e).length;
      const on = item.reactions.some((r) => r.emoji === e && r.user_id === myId);
      return btn('p-react', `<span aria-hidden="true">${EMOJI[e]}</span> ${n || ''}`, 'sm react', `${item.type}:${item.id}:${e}`,
        `aria-pressed="${on}" aria-label="${t('partner.' + e)} ${n}"`);
    }).join('')}</div>`;
  }
  function entry(item) {
    const body = item.type === 'review'
      ? `<div class="status"><b>${t('partner.review')}</b>${['q1', 'q2', 'q3', 'q4'].filter((q) => item.answers?.[q])
        .map((q) => `<span>${t('log.' + q)}</span><p>${esc(String(item.answers[q]))}</p>`).join('')}</div>`
      : KIND_STYLE[item.kind]
        ? `<div class="status ${KIND_STYLE[item.kind]}"><b>${item.kind === 'slip' ? '✕' : '✓'} ${t('partner.kind.' + item.kind, { habit: esc(item.habit_name) })}</b></div>`
        : '';
    return `<article class="card frame ${item.user_id === myId ? 'own' : ''}"><div class="top">${avatar(item.user_id)}<div><h3>${esc(nameOf(item.user_id))}</h3><div class="cue">${fmtDate(String(item.day))}</div></div></div>${body}${reactions(item)}</article>`;
  }
  function requests() {
    return incoming().length ? `<div class="card frame"><h3>${t('partner.incoming')}</h3>${incoming().map((l) => person(l.requester,
      btn('p-accept', t('partner.accept'), 'gold sm', String(l.id)) + btn('p-decline', t('partner.decline'), 'ghost sm', String(l.id)))).join('')}</div>` : '';
  }
  function timeline() {
    const hint = partners().length ? '' : `<div class="empty frame"><p>${t('partner.feedNoPartner')}</p>${btn('p-sub', t('partner.findBtn'), 'gold', 'people')}</div>`;
    const list = feed.length ? `<div class="list">${feed.map(entry).join('')}</div>` : partners().length ? `<div class="empty frame">${t('partner.feedEmpty')}</div>` : '';
    return hint + list;
  }
  function found(p) {
    const link = links.find((l) => otherId(l) === p.user_id);
    const action = !link ? btn('p-add', t('partner.add'), 'gold sm', p.user_id)
      : link.status === 'accepted' ? `<span class="cue">${t('partner.already')}</span>`
        : link.addressee === myId ? btn('p-accept', t('partner.accept'), 'gold sm', String(link.id))
          : `<span class="cue">${t('partner.waiting')}</span>`;
    return `<div class="line"><div class="name"><b>${esc(p.name)}</b><div class="cue">${esc(p.player_id)}</div></div>${action}</div>`;
  }
  function managing() {
    const habits = sharedHabits(game.core().habits);
    return `<div class="card frame"><h3>${t('partner.myId')}</h3><div class="row"><b class="pid">${esc(me.player_id)}</b>${btn('p-copy', t('partner.copy'), 'sm')}</div><p class="sub">${esc(me.name)}</p></div>
    <div class="card frame"><h3>${t('partner.search')}</h3><form data-form="p-search"><label><span class="sr">${t('partner.search')}</span><input id="pq" name="q" maxlength="120" autocomplete="off" data-pdraft="query" value="${esc(query)}" placeholder="${t('partner.searchPh')}"></label><button class="btn gold">${t('partner.searchBtn')}</button></form>
    ${results ? (results.length ? `<div class="stack">${results.map(found).join('')}</div>` : `<p class="sub">${t('partner.noResult')}</p>`) : ''}</div>
    <div class="card frame"><h3>${t('partner.list')}</h3>${partners().length ? partners().map((l) => person(otherId(l), btn('p-end', t('partner.end'), 'ghost sm', String(l.id)))).join('') : `<p class="sub">${t('partner.none')}</p>`}</div>
    ${outgoing().length ? `<div class="card frame"><h3>${t('partner.outgoing')}</h3>${outgoing().map((l) => person(l.addressee, btn('p-cancel', t('partner.cancel'), 'ghost sm', String(l.id)))).join('')}</div>` : ''}
    <div class="card frame"><h3>${t('partner.sharing')}</h3>${habits.length ? habits.map(({ key, habit }) =>
    `<div class="line"><div class="name">${esc(habit.name)}${habit.archived ? `<div class="cue">${t('partner.deleted')}</div>` : ''}</div>${btn('p-stop', t('partner.stop'), 'ghost sm', key)}</div>`).join('')
    : `<p class="sub">${t('partner.sharingNone')}</p>`}<p class="sub">${t('partner.reviewsShared')}</p></div>`;
  }
  function activation() {
    const suggestion = nameDraft ?? cleanName(game.core().name);
    return `<div><h2>${t('partner.title')}</h2><p class="sub">${t('partner.intro')}</p></div>
    <div class="card frame"><form data-form="p-activate"><label>${t('partner.name')}<input id="pname" name="name" required maxlength="24" data-pdraft="name" value="${esc(suggestion)}"><small>${t('partner.nameRule')}</small></label>
    <p class="sub">${t('partner.privacy')}</p><button class="btn gold">${t('partner.activate')}</button></form></div>`;
  }

  return {
    refresh,
    act,
    rename: (raw) => claim(raw, (name) => social.updateProfile({ name })),
    /** Call after anything in the save changed. */
    changed() {
      if (!me) return;
      clearTimeout(timer);
      timer = setTimeout(publish, 800);
    },
    /** Erase what partners could see. Rejects when the server cannot confirm it. */
    clear() {
      clearTimeout(timer);
      /* waits for a publish that is already running, so it cannot bring the rows back */
      const done = queue.then(async () => {
        if (status === 'ready' && !me) return;
        await social.clear();
        published = '';
        feed = feed.filter((i) => i.user_id !== myId);
      });
      queue = done.catch(() => {});
      return done;
    },
    submit(kind, data) {
      if (kind === 'p-activate') activate(data.name);
      else if (kind === 'p-search') search(data.q);
    },
    draft(field, value) {
      if (field === 'query') query = value;
      else nameDraft = value;
    },
    active: () => !!me,
    name: () => me?.name || '',
    playerId: () => me?.player_id || '',
    pending: () => (me ? incoming().length : 0),
    view() {
      if (status === 'idle' || status === 'loading') return `<div class="empty frame">${t('load.busy')}</div>`;
      if (status === 'error') return `<div class="empty frame"><p>${t('partner.loadFailed')}</p>${btn('p-refresh', t('btn.retry'), 'gold')}</div>`;
      if (!me) return activation();
      const tabButton = (id, label) => btn('p-sub', label, 'sm', id, `aria-pressed="${view === id}"`);
      return `<div class="head"><h2>${t('partner.title')}</h2>${btn('p-refresh', t('partner.refresh'), 'ghost sm')}</div>
      <div class="seg">${tabButton('feed', t('partner.timeline'))}${tabButton('people', t('partner.people', { n: partners().length }))}</div>
      ${requests()}${view === 'feed' ? timeline() : managing()}`;
    },
    /** Draws the little characters after the HTML is on screen. */
    paint(root) {
      root.querySelectorAll('canvas[data-player]').forEach((canvas) => {
        const id = canvas.dataset.player;
        const p = id === myId ? { look: game.core().look, level: game.level() } : people[id];
        const pick = (v) => (Number.isInteger(v) && v >= 0 && v < 12 ? v : 0);
        const look = { skin: pick(p?.look?.skin), hair: pick(p?.look?.hair), shirt: pick(p?.look?.shirt) };
        const g = canvas.getContext('2d');
        g.clearRect(0, 0, canvas.width, canvas.height);
        drawHero(g, 3, 6, look, +p?.level || 1, 0, false, 0);
      });
    },
  };
}
