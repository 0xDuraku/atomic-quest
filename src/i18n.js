/**
 * Tiny i18n layer: two dictionaries, a `t()` lookup and a per-device language preference.
 * Dictionary values are either strings with {placeholders} or functions (used for plurals).
 * Callers must escape user-provided params before putting the result into HTML.
 */
import en from './lang/en.js';
import id from './lang/id.js';

export const DICTS = { en, id };
export const LANGS = ['en', 'id'];
const STORE = 'atomic-quest-lang';
const listeners = new Set();

export function pickLang(saved, preferred = []) {
  if (LANGS.includes(saved)) return saved;
  return preferred.some((code) => /^(id|in)\b/i.test(code)) ? 'id' : 'en';
}

function readSaved() {
  try { return localStorage.getItem(STORE); } catch { return null; }
}

let lang = pickLang(readSaved(), globalThis.navigator?.languages);

export const getLang = () => lang;
export const locale = () => (lang === 'id' ? 'id-ID' : 'en-US');
export const onLangChange = (fn) => listeners.add(fn);

export function t(key, params) {
  const entry = DICTS[lang][key] ?? DICTS.en[key];
  if (entry === undefined) return key;
  if (typeof entry === 'function') return entry(params || {});
  if (!params) return entry;
  return entry.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
}

/** Translate the static markup in index.html and sync the language buttons. */
export function applyStatic(root = globalThis.document) {
  if (!root) return;
  root.documentElement.lang = lang;
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-label]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nLabel)));
  root.querySelector('meta[name="description"]')?.setAttribute('content', t('app.description'));
  root.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
}

export function setLang(next) {
  if (!LANGS.includes(next) || next === lang) return;
  lang = next;
  try { localStorage.setItem(STORE, next); } catch { /* private mode: keep it for this visit only */ }
  applyStatic();
  listeners.forEach((fn) => fn(next));
}
