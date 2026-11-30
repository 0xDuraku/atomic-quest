/** The Social tab: player profile, friends, timeline, reactions and the leaderboard. Server access is in social.js. */
import { t } from './i18n.js';
import { play } from './audio.js';
import { paintHero } from './stage/sprites.js';
import { boardDays, cleanName, isValidName, parseFeat, publication, sharedHabits } from './share.js';
import { normalizeLook } from './items.js';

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
  /* the leaderboard: rows, whether loading them failed, and the days already reported */
  let ranks = null, ranksFailed = false, reported = '';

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
    const snapshot = () => JSON.stringify([status, me, links, people, feed, ranks, ranksFailed]);
    const before = snapshot();
    try {
      me = await social.profile();
      if (me) {
        ({ links, people } = await social.connections());
        feed = await social.feed();
        game.adoptName(me.name);
        view ||= partners().length ? 'feed' : 'people';
      }
      await loadRanks();
      status = 'ready';
    } catch (e) {
      warn(e);
      if (status !== 'ready') status = 'error';
    }
    if (before !== snapshot()) game.changed();
    if (me) publish();
  }
  /* a leaderboard that cannot be loaded must not take the rest of the tab with it */
  async function loadRanks() {
    if (!me?.board) { ranks = null; ranksFailed = false; return; }
    try { ranks = await social.leaderboard(); ranksFailed = false; } catch (e) { warn(e); ranksFailed = true; }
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
    /* nothing that happened before this moment is shown to friends */
    if (!game.core().featsFrom) game.startFeats();
    const data = publication(game.core(), game.months(), game.today());
    const signature = JSON.stringify(data);
    if (signature !== published) {
      await social.publish(data);
      published = signature;
      feed = await social.feed();
      game.changed();
    }
    const level = game.level(), look = normalizeLook(game.core().look);
    const same = me.level === level && Object.entries(look).every(([k, v]) => me.look?.[k] === v);
    if (!same) me = await social.updateProfile({ level, look });
    if (me.board) await report();
  }
  async function report() {
    const days = boardDays(game.core(), game.months(), game.today());
    const signature = JSON.stringify(days);
    if (signature === reported) return;
    for (const day of days) await social.reportDay(day);
    reported = signature;
    await loadRanks();
    game.changed();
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
    const ok = await claim(raw, (name) => social.createProfile({ name, level: game.level(), look: normalizeLook(game.core().look) }));
    if (!ok) return;
    view = 'people';
    play('confirm');
    toast(t('partner.activated'));
    game.startFeats();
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
  async function join(on) {
    const ok = await once(async () => { me = await social.updateProfile({ board: on }); });
    if (!ok) { await refresh(); game.changed(); return; }
    reported = '';
    ranks = null;
    play(on ? 'trophy' : 'cancel');
    toast(t(on ? 'board.joined' : 'board.left'));
    game.changed();
    if (on) { await publish(); await loadRanks(); game.changed(); }
  }
  async function showFeats(on) {
    if (on) { game.setFeats(true); play('confirm'); published = ''; return; }
    /* switched off here first, so a publish that is waiting cannot put them back */
    game.setFeats(false);
    play('cancel');
    queue = queue.then(() => social.hideMilestones()).then(() => {
      published = '';
      feed = feed.filter((i) => !(i.type === 'milestone' && i.user_id === myId));
      game.changed();
    }).catch((e) => { game.setFeats(true); failed(e); });
    await queue;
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
    if (action === 'p-sub') { view = id; play('cursor'); game.changed(); if (id === 'board') refresh(); }
    else if (action === 'p-refresh') { play('cursor'); published = ''; reported = ''; refresh(); }
    else if (action === 'p-join') join(true);
    else if (action === 'p-leave') ask(t('board.leaveAsk'), t('board.leave'), () => join(false));
    else if (action === 'p-feats') showFeats(id === 'on');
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
  const avatar = (id) => `<canvas class="face" width="64" height="68" data-player="${esc(id)}" aria-hidden="true"></canvas>`;
  const nameOf = (id) => (id === myId ? t('partner.you') : people[id]?.name || t('partner.someone'));
  function person(id, actions) {
    const p = people[id] || {};
    return `<div class="line person">${avatar(id)}<div class="name"><b>${esc(p.name || '')}</b><div class="cue">${p.level ? t('partner.level', { level: +p.level }) + ' · ' : ''}${esc(p.player_id || '')}</div></div><div class="row">${actions}</div></div>`;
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
    let milestone = '';
    if (item.type === 'milestone') {
      const feat = parseFeat(item.kind, item.ref);
      milestone = feat ? game.featText(feat) : '';
      if (!milestone) return '';
    }
    const body = milestone ? `<div class="status feat"><b><span aria-hidden="true">✦</span> ${milestone}</b></div>`
      : item.type === 'review'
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
  /* how the player stands with someone listed in the search or on the leaderboard */
  function relation(id, addLabel) {
    const link = links.find((l) => otherId(l) === id);
    if (!link) return { state: 'none', html: btn('p-add', addLabel, 'gold sm', id) };
    const tag = (state, text) => `<span class="rel-tag ${state}">${text}</span>`;
    if (link.status === 'accepted') return { state: 'friend', html: tag('friend', `<span aria-hidden="true">✓</span> ${t('partner.already')}`) };
    if (link.addressee !== myId) return { state: 'waiting', html: tag('waiting', t('partner.waiting')) };
    return { state: 'invited', html: tag('invited', t('board.invited')) + btn('p-accept', t('partner.accept'), 'gold sm', String(link.id)) };
  }
  function found(p) {
    return `<div class="line person"><div class="name"><b>${esc(p.name)}</b><div class="cue">${esc(p.player_id)}</div></div><div class="row">${relation(p.user_id, t('partner.add')).html}</div></div>`;
  }
  function standing(row) {
    const mine = row.user_id === myId;
    const { state, html: action } = mine ? { state: 'own', html: '' } : relation(row.user_id, t('board.add'));
    const place = +row.place;
    return `<li class="line rank-row ${state}"><b class="place${place <= 3 ? ' top' + place : ''}">${place}</b>${avatar(row.user_id)}
    <div class="name"><b>${esc(mine ? `${row.name} (${t('partner.you')})` : row.name)}</b><div class="cue">${t('partner.level', { level: +row.level })} · ${t('board.days', { n: +row.days })}</div>${action ? `<div class="row">${action}</div>` : ''}</div>
    <div class="points"><b>${game.num(+row.points, 1)}</b><span>${t('board.points')}</span></div></li>`;
  }
  const scoring = () => `<details class="card frame how"><summary>${t('board.how')}</summary><p class="sub">${t('board.howText')}</p></details>`;
  function board() {
    if (!me.board) {
      return `<div class="card frame"><h3>${t('board.title')}</h3><p>${t('board.intro')}</p><p class="sub">${t('board.privacy')}</p>
      <div class="row">${btn('p-join', t('board.join'), 'gold')}</div></div>${scoring()}`;
    }
    if (ranksFailed) return `<div class="empty frame"><p>${t('board.failed')}</p>${btn('p-refresh', t('btn.retry'), 'gold')}</div>`;
    if (!ranks) return `<div class="empty frame">${t('load.busy')}</div>`;
    const others = ranks.some((r) => r.user_id !== myId);
    return `<div><h3>${t('board.title')}</h3><p class="sub">${t('board.sub', { n: +ranks[0]?.players || ranks.length })}</p><p class="sub">${t(others ? 'board.meet' : 'board.alone')}</p></div>
    <ol class="ranks">${ranks.map(standing).join('')}</ol>${scoring()}
    <div class="row">${btn('p-leave', t('board.leave'), 'ghost sm')}</div>`;
  }
  function feats() {
    const on = game.core().showFeats !== false;
    const choice = (id, label, pressed) => btn('p-feats', label, 'sm', id, `aria-pressed="${pressed}"`);
    return `<div class="card frame"><h3>${t('feat.title')}</h3><p class="sub">${t('feat.help')}</p>
    <div class="seg" role="group" aria-label="${t('feat.title')}">${choice('on', t('set.on'), on)}${choice('off', t('set.off'), !on)}</div></div>`;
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
    : `<p class="sub">${t('partner.sharingNone')}</p>`}<p class="sub">${t('partner.reviewsShared')}</p></div>
    ${feats()}`;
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
        reported = '';
        ranks = null;
        if (me) me = { ...me, board: false };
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
      <div class="seg">${tabButton('feed', t('partner.timeline'))}${tabButton('board', t('board.tab'))}${tabButton('people', t('partner.people', { n: partners().length }))}</div>
      ${requests()}${view === 'feed' ? timeline() : view === 'board' ? board() : managing()}`;
    },
    /** Draws the little characters after the HTML is on screen. */
    paint(root) {
      root.querySelectorAll('canvas[data-player]').forEach((canvas) => {
        const id = canvas.dataset.player;
        /* other players' looks are repaired by the painter, so anything odd falls back to the plain start */
        paintHero(canvas, id === myId ? game.core().look : people[id]?.look || ranks?.find((r) => r.user_id === id)?.look);
      });
    },
  };
}
