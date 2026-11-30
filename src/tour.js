/**
 * The step-by-step tutorial: the screen goes dark except for the part being explained.
 * It only explains. Everything under it is inert, because check-ins are final and a
 * stray tap during a lesson must never record one.
 */

/** `tab` is the screen to show, `at` the parts to light up (the first one present wins). */
export const STEPS = [
  { ch: 'basics', id: 'welcome', tab: 'quest' },
  { ch: 'basics', id: 'identity', tab: 'quest' },
  { ch: 'basics', id: 'laws', tab: 'quest' },
  { ch: 'basics', id: 'book', tab: 'quest' },
  { ch: 'screen', id: 'scene', tab: 'quest', at: ['#scene'] },
  { ch: 'screen', id: 'hud', tab: 'quest', at: ['#hud'] },
  { ch: 'screen', id: 'help', tab: 'quest', at: ['#helpBtn'] },
  { ch: 'screen', id: 'nav', tab: 'quest', at: ['#nav'] },
  { ch: 'card', id: 'scorecard', tab: 'card', at: ['#view .sc'] },
  { ch: 'card', id: 'rating', tab: 'card', at: ['#view .line', '#view .empty'] },
  { ch: 'quest', id: 'today', tab: 'quest', at: ['#view .head'] },
  { ch: 'quest', id: 'checkin', tab: 'quest', at: ['#view [data-card="quest"]', '#view .empty', '#view .stack'] },
  { ch: 'quest', id: 'monster', tab: 'quest', at: ['#view [data-card="foe"]', '#view [data-act="add"][data-id="bad"]'] },
  { ch: 'quest', id: 'add', tab: 'quest', at: ['#view [data-act="add"][data-id="good"]'] },
  { ch: 'quest', id: 'difficulty', tab: 'quest', at: ['#view [data-act="add"][data-id="good"]'] },
  { ch: 'quest', id: 'attribute', tab: 'quest', at: ['#view [data-act="add"][data-id="good"]'] },
  { ch: 'hero', id: 'avatar', tab: 'hero', at: ['#view [data-card="identity"]'] },
  { ch: 'hero', id: 'inventory', tab: 'hero', at: ['#view [data-card="inventory"]'] },
  { ch: 'hero', id: 'effects', tab: 'hero', at: ['#view [data-card="attributes"]'] },
  { ch: 'social', id: 'friends', tab: 'partner', at: ['#view .seg', '#view .card', '#view .empty'] },
  { ch: 'social', id: 'ranking', tab: 'partner', at: ['#view [data-id="board"]', '#view .card', '#view .empty'] },
  { ch: 'more', id: 'trophies', tab: 'ach', at: ['#view .badges'] },
  { ch: 'more', id: 'journal', tab: 'log', at: ['#view .card', '#view .empty'] },
  { ch: 'more', id: 'shop', tab: 'shop', at: ['#view .head'] },
  { ch: 'more', id: 'finish', tab: 'quest', at: ['#helpBtn'] },
];
export const CHAPTERS = [...new Set(STEPS.map((s) => s.ch))];
const CHAPTER_OF_TAB = { quest: 'quest', card: 'card', hero: 'hero', partner: 'social', ach: 'more', log: 'more', shop: 'more' };

const GAP = 12;
const EDGE = 10;
const PAD = 6;
/* the least height at which the text window is still usable (it scrolls) */
const LOWEST = 150;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/**
 * Where the lit hole and the text window go, so that the window never covers what it explains.
 * `target` is a rectangle {left, top, width, height} or null; `view` and `card` are sizes.
 * A `card.height` in the answer is the height the window has to shrink to.
 */
export function place(target, view, card) {
  const centre = { left: Math.round((view.width - card.width) / 2), top: Math.round(Math.max(EDGE, (view.height - card.height) / 2)) };
  if (!target) return { card: centre, hole: null };
  const left = clamp(target.left - PAD, 0, view.width);
  const top = clamp(target.top - PAD, 0, view.height);
  const hole = {
    left,
    top,
    width: Math.max(0, Math.min(view.width, target.left + target.width + PAD) - left),
    height: Math.max(0, Math.min(view.height, target.top + target.height + PAD) - top),
  };
  const bottom = hole.top + hole.height;
  const across = clamp(Math.round(hole.left + hole.width / 2 - card.width / 2), EDGE, view.width - card.width - EDGE);
  const along = clamp(hole.top, EDGE, Math.max(EDGE, view.height - card.height - EDGE));
  const room = card.width + GAP + EDGE;

  if (view.width >= 900 && hole.left >= room) return { hole, card: { left: hole.left - GAP - card.width, top: along } };
  if (view.width >= 900 && view.width - hole.left - hole.width >= room) return { hole, card: { left: hole.left + hole.width + GAP, top: along } };
  if (view.height - bottom >= card.height + GAP + EDGE) return { hole, card: { left: across, top: bottom + GAP } };
  if (hole.top >= card.height + GAP + EDGE) return { hole, card: { left: across, top: hole.top - GAP - card.height } };

  /* a window that gets shorter and scrolls is better than one that hides the part */
  const below = view.height - bottom - GAP - EDGE, above = hole.top - GAP - EDGE;
  if (hole.height <= view.height * 0.4 && Math.max(below, above) >= LOWEST) {
    return { hole, card: below >= above ? { left: across, top: bottom + GAP, height: below } : { left: across, top: EDGE, height: above } };
  }

  /* too tall for either side: the window takes the end that hides less, and the hole stops short of it */
  const low = view.height - card.height - EDGE;
  const keptAbove = low - GAP - hole.top;
  const keptBelow = bottom - (EDGE + card.height + GAP);
  if (keptAbove >= keptBelow) return { card: { left: across, top: low }, hole: { ...hole, height: Math.max(0, keptAbove) } };
  return { card: { left: across, top: EDGE }, hole: { ...hole, top: EDGE + card.height + GAP, height: Math.max(0, keptBelow) } };
}

/**
 * `game` supplies: tab() and openTab(id), the HTML for a step's illustration (extra), icons painting
 * (paint), the language switch, the player's name, sounds, and onEnd(finished).
 */
export function createTour({ t, game }) {
  let box = null, index = 0, menu = false, auto = false, ticking = null, returnTo = null;
  const $ = (selector) => document.querySelector(selector);

  function targetOf(step) {
    for (const selector of step.at || []) {
      const el = $(selector);
      if (el && el.getClientRects().length) return el;
    }
    return null;
  }

  /*
   * Scrolls page content to just below whatever stays stuck at the top. On a phone, when the text
   * window would not fit there, the part moves to the bottom instead so the window can sit above it.
   */
  function reveal(el, windowHeight) {
    if (!el.closest('#view')) { if (el.closest('.stage') && getComputedStyle($('.stage')).position === 'static') scrollTo(0, 0); return; }
    const wide = innerWidth >= 900, part = el.getBoundingClientRect();
    let want = (wide ? $('#nav').getBoundingClientRect().bottom : stuckStage()) + 14;
    const room = windowHeight + GAP + EDGE;
    if (!wide && want + part.height + room > innerHeight && want < room) {
      const low = innerHeight - $('#nav').offsetHeight - 14 - part.height;
      if (low >= room) want = Math.max(want, low);
    }
    if (Math.abs(part.top - want) > 2) scrollBy(0, part.top - want);
  }
  function stuckStage() {
    const stage = $('.stage');
    return getComputedStyle(stage).position === 'sticky' ? stage.getBoundingClientRect().height : 0;
  }

  function layout() {
    if (!box) return;
    const card = box.querySelector('.tour-card'), hole = box.querySelector('.tour-hole');
    const view = { width: box.clientWidth, height: box.clientHeight };
    /* measured at its natural height; the reading position survives */
    const scrolled = card.scrollTop;
    card.style.maxHeight = '';
    const el = menu ? null : targetOf(STEPS[index]);
    if (el) reveal(el, card.offsetHeight);
    const rect = el?.getBoundingClientRect();
    /* on a phone the menu bar lies over the page, so a part of the page is only lit down to it */
    const floor = el?.closest('#view') && innerWidth < 900 ? $('#nav').getBoundingClientRect().top : view.height;
    const at = place(rect ? { left: rect.left, top: rect.top, width: rect.width, height: Math.max(0, Math.min(rect.height, floor - rect.top - PAD)) } : null, view,
      { width: card.offsetWidth, height: card.offsetHeight });
    card.style.left = at.card.left + 'px';
    card.style.top = at.card.top + 'px';
    if (at.card.height) card.style.maxHeight = at.card.height + 'px';
    card.scrollTop = scrolled;
    const h = at.hole || { left: view.width / 2, top: view.height / 2, width: 0, height: 0 };
    Object.assign(hole.style, { left: h.left + 'px', top: h.top + 'px', width: h.width + 'px', height: h.height + 'px' });
    hole.classList.toggle('none', !at.hole);
  }

  const button = (action, label, cls = '') => `<button type="button" class="btn ${cls}" data-tour="${action}">${label}</button>`;

  function menuHtml() {
    const here = CHAPTER_OF_TAB[game.tab()];
    return `<h2 id="tourTitle">${t('tour.menu')}</h2><p class="sub">${t('tour.menuSub')}</p>
    <div class="tour-chapters">${CHAPTERS.map((ch, n) => button('ch:' + ch,
    `<span>${n + 1}. ${t('tour.ch.' + ch)}</span>${ch === here ? `<small>${t('tour.here')}</small>` : ''}`, ch === here ? 'here' : '')).join('')}</div>
    <div class="row">${button('all', t('tour.all'), 'gold')}${button('close', t('tour.close'), 'ghost')}</div>`;
  }
  function stepHtml() {
    const step = STEPS[index], first = index === 0, last = index === STEPS.length - 1;
    const paragraphs = t(`tour.${step.id}`, { name: game.name() }).split('\n').map((p) => `<p>${p}</p>`).join('');
    const nav = first && auto
      ? button('next', t('tour.begin'), 'gold') + button('close', t('tour.later'), 'ghost')
      : (first ? '' : button('back', t('tour.back'))) + button(last ? 'finish' : 'next', t(last ? 'tour.done' : 'tour.next'), 'gold')
        + (last ? '' : button('close', t('tour.skip'), 'ghost'));
    return `<div class="tour-head"><span class="cue">${t('tour.ch.' + step.ch)} · ${index + 1}/${STEPS.length}</span>
    ${first ? game.langSwitch() : button('menu', t('tour.chapters'), 'ghost sm')}</div>
    <div class="bar" style="--c:var(--gold)"><i style="width:${((index + 1) / STEPS.length) * 100}%"></i></div>
    <h2 id="tourTitle">${t(`tour.${step.id}.t`, { name: game.name() })}</h2>${paragraphs}${game.extra(step.id)}
    <div class="row">${nav}</div>`;
  }

  function draw(focus = true) {
    if (!menu) {
      const { tab } = STEPS[index];
      if (game.tab() !== tab) game.openTab(tab);
    }
    const card = box.querySelector('.tour-card');
    card.innerHTML = menu ? menuHtml() : stepHtml();
    card.scrollTop = 0;
    game.paint(card);
    layout();
    if (focus) card.querySelector('.btn.gold')?.focus({ preventScroll: true });
  }

  /* the pages under the tour cannot be clicked, tabbed into or read out while it runs */
  const freeze = (on) => ['#game', '#timerBox', '#modalBox'].forEach((id) => { const el = $(id); if (el) el.inert = on; });

  function open() {
    if (box) return;
    returnTo = { tab: game.tab(), focus: document.activeElement };
    box = document.createElement('div');
    box.className = 'tour';
    box.innerHTML = '<div class="tour-hole"></div><div class="tour-card frame" role="dialog" aria-modal="true" aria-labelledby="tourTitle"></div>';
    document.body.appendChild(box);
    box.addEventListener('click', (event) => {
      const action = event.target.closest('[data-tour]')?.dataset.tour;
      if (action) act(action);
    });
    /* the page must not slide away from under the light; the text window itself may scroll */
    const hold = (event) => { if (!event.target.closest('.tour-card')) event.preventDefault(); };
    box.addEventListener('wheel', hold, { passive: false });
    box.addEventListener('touchmove', hold, { passive: false });
    freeze(true);
    addEventListener('resize', layout);
    addEventListener('keydown', keys);
    /* screens redraw themselves while data arrives */
    ticking = setInterval(layout, 300);
  }

  function end(finished = false, restore = true) {
    if (!box) return;
    clearInterval(ticking);
    removeEventListener('resize', layout);
    removeEventListener('keydown', keys);
    box.remove();
    box = null;
    freeze(false);
    if (restore) {
      const tab = finished ? 'quest' : returnTo.tab;
      if (game.tab() !== tab) game.openTab(tab);
      scrollTo(0, 0);
      if (returnTo.focus?.isConnected) returnTo.focus.focus({ preventScroll: true });
    }
    game.onEnd(finished);
  }

  function go(to) {
    index = clamp(to, 0, STEPS.length - 1);
    menu = false;
    draw();
  }
  function act(action) {
    if (action === 'next') { game.play('cursor'); go(index + 1); }
    else if (action === 'back') { game.play('cursor'); go(index - 1); }
    else if (action === 'menu') { game.play('open'); menu = true; draw(); }
    else if (action === 'all') { game.play('confirm'); auto = false; go(0); }
    else if (action.startsWith('ch:')) { game.play('confirm'); auto = false; go(STEPS.findIndex((s) => s.ch === action.slice(3))); }
    else if (action === 'finish') { game.play('trophy'); end(true); }
    else if (action === 'close') { game.play('cancel'); end(false); }
  }
  function keys(event) {
    if (event.key === 'Escape') { event.preventDefault(); act('close'); }
    else if (!menu && event.key === 'ArrowRight' && index < STEPS.length - 1) act('next');
    else if (!menu && event.key === 'ArrowLeft' && index > 0) act('back');
  }

  return {
    /** The first visit: starts at the welcome step. */
    start() { auto = true; index = 0; menu = false; open(); draw(); },
    /** The always-present button: pick a chapter. */
    menu() { auto = false; menu = true; open(); draw(); },
    /** After a language change. */
    refresh() { if (box) draw(false); },
    isOpen: () => !!box,
    isFirstVisit: () => !!box && auto,
    end,
  };
}
