'use strict';
/* Mesélő – webes felület (sima JavaScript, nincs build lépés). */

// =========================================================================== segédfüggvények

const $ = (sel, root = document) => root.querySelector(sel);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const store = {
  get(k, d) { try { const v = localStorage.getItem('meselo.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('meselo.' + k, JSON.stringify(v)); } catch { /* privát mód */ } },
};
const isTouch = matchMedia('(pointer: coarse)').matches;
let UI_LANG = store.get('uiLang', 'hu');

function t(key, vars) {
  let s = (I18N[UI_LANG] && I18N[UI_LANG][key]) ?? I18N.hu[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  let value;
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'value') value = v;
      else if (k === 'checked' || k === 'selected') el[k] = !!v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  if (value !== undefined) el.value = value; // a min/max/step után, hogy ne vágódjon le
  return el;
}

const ICONS = {
  back: '<path d="M15 18l-6-6 6-6"/>',
  send: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  more: '<circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>',
  refresh: '<path d="M21 3v6h-6"/><path d="M21 9a9 9 0 10-2.6 6.4"/>',
  left: '<path d="M15 18l-6-6 6-6"/>',
  right: '<path d="M9 18l6-6-6-6"/>',
  upload: '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  rewind: '<path d="M11 19l-9-7 9-7v14zM22 19l-9-7 9-7v14z"/>',
  chat: '<path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>',
  user: '<path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 010 20M12 2a15 15 0 000 20"/>',
  logout: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>',
  play: '<path d="M6 4l14 8-14 8z" fill="currentColor"/>',
  branch: '<path d="M6 3v12"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 01-9 9"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L21 2M16 7l3 3M18.5 4.5l2 2"/>',
  users: '<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  mood: '<circle cx="12" cy="12" r="10"/><path d="M8 14.5s1.5 2 4 2 4-2 4-2"/><path d="M9 9.5h.01M15 9.5h.01" stroke-width="2.6"/>',
  down: '<path d="M12 5v14M5 12l7 7 7-7"/>',
};

function icon(name, cls = '') {
  const s = document.createElement('span');
  s.className = 'ic ' + cls;
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  return s;
}
function iconBtn(name, onclick, label, extra = {}) {
  return h('button', { class: 'icon-btn', type: 'button', title: label, 'aria-label': label, onclick, ...extra }, icon(name));
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Szerepjátékos szöveg formázása: *cselekvés*, **kiemelés**, „beszéd”, bekezdések. */
function formatText(raw, cursor = false) {
  let s = esc(raw || '');
  s = s.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*\n]+?)\*/g, '<em>$1</em>');
  s = s.replace(/(&quot;[^\n]*?&quot;|„[^\n]*?[”"]|“[^\n]*?”|»[^\n]*?«)/g, '<span class="q">$1</span>');
  const paras = s.split(/\n{2,}/).map((p) => p.replace(/\n/g, '<br>'));
  if (cursor) paras[paras.length - 1] += '<span class="cursor"></span>';
  return paras.map((p) => `<p>${p}</p>`).join('');
}

function ago(ts) {
  if (!ts) return '';
  const d = (Date.now() - ts) / 1000;
  const rtf = new Intl.RelativeTimeFormat(UI_LANG, { numeric: 'auto' });
  if (d < 60) return t('time.now');
  if (d < 3600) return rtf.format(-Math.round(d / 60), 'minute');
  if (d < 86400) return rtf.format(-Math.round(d / 3600), 'hour');
  if (d < 86400 * 7) return rtf.format(-Math.round(d / 86400), 'day');
  return new Date(ts).toLocaleDateString(UI_LANG);
}

const plainPreview = (s) => String(s || '').replace(/\*+/g, '').trim();

function hashHue(s) {
  let x = 0;
  for (const ch of String(s)) x = (x * 31 + ch.codePointAt(0)) >>> 0;
  return x % 360;
}
function initials(name) {
  return (String(name || '?').trim().split(/\s+/).map((w) => [...w][0] || '').join('').slice(0, 2) || '?').toUpperCase();
}
function avatarEl(c, size = 'md') {
  const el = h('div', { class: `avatar ${size}` });
  if (c && c.avatar) {
    el.append(h('img', { src: c.avatar, alt: '', loading: 'lazy', draggable: 'false' }));
  } else {
    const hue = hashHue(c?.name || '?');
    el.style.background = `linear-gradient(135deg, hsl(${hue} 65% 55%), hsl(${(hue + 50) % 360} 60% 38%))`;
    el.append(h('span', { class: 'av-txt' }, c?.emoji || initials(c?.name)));
  }
  return el;
}

function autosize(ta, max = 0.4) {
  ta.style.height = 'auto';
  const limit = Math.round(window.innerHeight * max);
  ta.style.height = Math.min(ta.scrollHeight + 2, limit) + 'px';
}

function toast(msg, kind = '') {
  const box = $('#toasts');
  const el = h('div', { class: 'toast ' + kind, role: 'status' }, msg);
  box.append(el);
  const life = kind === 'err' ? 6000 : 2600;
  setTimeout(() => el.classList.add('out'), life);
  setTimeout(() => el.remove(), life + 400);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = h('textarea', { style: 'position:fixed;opacity:0' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast(t('msg.copied'));
}

function download(data, filename, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// ---------------------------------------------------------------- lapok, párbeszédablakok

function sheet({ title = '', body, actions = [], onClose, cls = '' }) {
  const back = h('div', { class: 'sheet-back' });
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    back.classList.remove('open');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => back.remove(), 220);
    if (onClose) onClose();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const panel = h('div', { class: 'sheet ' + cls, role: 'dialog', 'aria-modal': 'true' },
    h('div', { class: 'sheet-head' }, h('h3', null, title), iconBtn('x', close, t('common.close'))),
    h('div', { class: 'sheet-body' }, body),
    actions.length ? h('div', { class: 'sheet-actions' }, actions) : null);
  back.append(panel);
  back.addEventListener('mousedown', (e) => { if (e.target === back) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(back);
  requestAnimationFrame(() => back.classList.add('open'));
  return { close, el: panel };
}

function confirmDialog(text, { ok = t('common.ok'), danger = false } = {}) {
  return new Promise((resolve) => {
    let answered = false;
    const done = (v) => { answered = true; s.close(); resolve(v); };
    const s = sheet({
      title: t('common.confirm'),
      body: h('p', { class: 'confirm-text' }, text),
      actions: [
        h('button', { class: 'btn ghost', onclick: () => done(false) }, t('common.cancel')),
        h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: () => done(true) }, ok),
      ],
      onClose: () => { if (!answered) resolve(false); },
    });
  });
}

function promptDialog(title, value = '', placeholder = '') {
  return new Promise((resolve) => {
    let answered = false;
    const input = h('input', { class: 'input', placeholder, value });
    const done = (v) => { answered = true; s.close(); resolve(v); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(input.value.trim()); });
    const s = sheet({
      title,
      body: input,
      actions: [
        h('button', { class: 'btn ghost', onclick: () => done(null) }, t('common.cancel')),
        h('button', { class: 'btn primary', onclick: () => done(input.value.trim()) }, t('common.save')),
      ],
      onClose: () => { if (!answered) resolve(null); },
    });
    setTimeout(() => input.focus(), 50);
  });
}

function actionSheet(title, items) {
  const s = sheet({
    title,
    cls: 'menu',
    body: h('div', { class: 'menu-list' }, items.filter(Boolean).map((it) =>
      h('button', { class: 'menu-item' + (it.danger ? ' danger' : ''), onclick: () => { s.close(); it.onClick(); } },
        icon(it.icon), h('span', null, it.label)))),
  });
  return s;
}

function segmented(options, value, onChange) {
  const wrap = h('div', { class: 'seg', role: 'radiogroup' });
  const render = () => {
    wrap.replaceChildren(...options.map((o) => h('button', {
      type: 'button', role: 'radio', 'aria-checked': String(o.v === value),
      class: 'seg-btn' + (o.v === value ? ' on' : ''),
      onclick: () => { value = o.v; render(); onChange(o.v); },
    }, o.badge ? h('span', { class: 'badge' }, o.badge) : null, o.label)));
  };
  render();
  return wrap;
}

function toggle(checked, onChange) {
  const input = h('input', { type: 'checkbox', checked, onchange: (e) => onChange(e.target.checked) });
  return h('label', { class: 'switch' }, input, h('span', { class: 'slider' }));
}

function field(label, control, hint) {
  return h('div', { class: 'field' }, h('span', { class: 'field-label' }, label), control, hint ? h('span', { class: 'hint' }, hint) : null);
}

// =========================================================================== állapot és API

const S = {
  chars: [],
  chats: [],
  settings: null,
  status: { state: 'unknown' },
  offline: false,
  chatCache: {},
  chat: null,
  gen: null,
  lastError: null,
  pendingOpening: null,
  homeQuery: '',
  hist: [],
  cpt: store.get('cpt', { hu: 2.9, en: 3.6 }),
};

class ApiError extends Error {
  constructor(msg, status, data) { super(msg); this.status = status; this.data = data; }
}

// Minden kéréshez: CSRF-védelem (X-Meselo) + az ngrok ingyenes figyelmeztető oldalának átugrása.
const XH = { 'X-Meselo': '1', 'ngrok-skip-browser-warning': '1' };
const xfetch = (url, opt = {}) => fetch(url, { ...opt, headers: { ...XH, ...(opt.headers || {}) } });

async function api(method, path, body) {
  const opt = { method, headers: { ...XH } };
  if (body !== undefined) {
    opt.headers['Content-Type'] = 'application/json';
    opt.body = JSON.stringify(body);
  }
  let r;
  try {
    r = await fetch(path, opt);
  } catch (e) {
    throw new ApiError(t('err.offline'), 0);
  }
  const txt = await r.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { /* nem JSON */ }
  if (r.status === 401 && !path.startsWith('/api/login') && !path.startsWith('/api/setup')) {
    showLogin();
    throw new ApiError('auth', 401, data);
  }
  if (!r.ok) {
    const msg = (data && data.error && (data.error.message || data.error)) || txt || r.statusText;
    throw new ApiError(typeof msg === 'string' ? msg : JSON.stringify(msg), r.status, data);
  }
  return data;
}

const getChar = (id) => S.chars.find((c) => c.id === id);

// ---------------------------------------------------------------- beállítások

const PRESETS = {
  precise: { temperature: 0.6, top_p: 0.9, top_k: 40, min_p: 0.05, repeat_penalty: 1.05, presence_penalty: 0, dry_multiplier: 0, xtc_probability: 0, xtc_threshold: 0.1 },
  balanced: { temperature: 0.85, top_p: 0.95, top_k: 40, min_p: 0.05, repeat_penalty: 1.03, presence_penalty: 0.2, dry_multiplier: 0.8, xtc_probability: 0, xtc_threshold: 0.1 },
  creative: { temperature: 1.0, top_p: 0.97, top_k: 0, min_p: 0.05, repeat_penalty: 1.02, presence_penalty: 0.3, dry_multiplier: 0.8, xtc_probability: 0.1, xtc_threshold: 0.1 },
  wild: { temperature: 1.2, top_p: 1.0, top_k: 0, min_p: 0.08, repeat_penalty: 1.0, presence_penalty: 0.4, dry_multiplier: 1.0, xtc_probability: 0.5, xtc_threshold: 0.1 },
};
const SLIDERS = [
  { key: 'top_p', min: 0.5, max: 1, step: 0.01, fmt: (v) => v.toFixed(2) },
  { key: 'top_k', min: 0, max: 100, step: 1, fmt: (v) => (v === 0 ? 'ki' : String(v)) },
  { key: 'min_p', min: 0, max: 0.3, step: 0.01, fmt: (v) => v.toFixed(2) },
  { key: 'repeat_penalty', min: 1, max: 1.3, step: 0.01, fmt: (v) => v.toFixed(2) },
  { key: 'presence_penalty', min: 0, max: 2, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'dry_multiplier', min: 0, max: 2, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'xtc_probability', min: 0, max: 1, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'xtc_threshold', min: 0.05, max: 0.5, step: 0.01, fmt: (v) => v.toFixed(2) },
  { key: 'max_tokens', min: 128, max: 4096, step: 64, fmt: (v) => String(v) },
];

function defaultSettings() {
  return {
    persona: { name: '', description: '' },
    preset: 'balanced',
    gen: { ...PRESETS.balanced, max_tokens: 1024 },
    thinking: false,
    length: 'medium',
    ctxSize: 0,
    autoMemory: true,
    customPrompt: '',
    defaultLang: 'hu',
    onboarded: false,
  };
}
function mergeSettings(s) {
  const d = defaultSettings();
  s = s && typeof s === 'object' ? s : {};
  return { ...d, ...s, persona: { ...d.persona, ...(s.persona || {}) }, gen: { ...d.gen, ...(s.gen || {}) } };
}
let settingsTimer = null;
function saveSettings() {
  clearTimeout(settingsTimer);
  settingsTimer = setTimeout(() => api('PUT', '/api/settings', S.settings).catch((e) => toast(e.message, 'err')), 400);
}

function userName(lang) {
  const n = (S.settings?.persona?.name || '').trim();
  if (n) return n;
  return (lang || S.chat?.lang || S.settings?.defaultLang || UI_LANG) === 'en' ? 'Traveler' : 'Vándor';
}
/** Egy beszélgetés-objektum tartalmának cseréje helyben (hogy mindenhol ugyanaz az objektum maradjon). */
function replaceChat(chat, fresh) {
  Object.keys(chat).forEach((k) => delete chat[k]);
  Object.assign(chat, fresh);
}
function userPersona() { return { name: userName(), emoji: '' }; }
const ctxSize = () => S.settings.ctxSize || S.status.n_ctx || 8192;

function applyUiPrefs() {
  document.documentElement.lang = UI_LANG;
  const fs = { s: '14px', m: '16px', l: '18px' }[store.get('fontSize', 'm')] || '16px';
  document.documentElement.style.setProperty('--chat-fs', fs);
}

// =========================================================================== útvonalválasztás

function go(hash) { if (location.hash !== hash) location.hash = hash; else route(); }
function goBack(fallback) {
  if (S.hist.length > 1) history.back();
  else go(fallback);
}

function route() {
  const hs = location.hash || '#/';
  const n = S.hist.length;
  if (n > 1 && S.hist[n - 2] === hs) S.hist.pop();
  else if (S.hist[n - 1] !== hs) S.hist.push(hs);
  let m;
  if ((m = hs.match(/^#\/char\/([\w-]+)/))) return viewCharacter(m[1]);
  if ((m = hs.match(/^#\/edit\/([\w-]+)/))) return viewEditor(m[1]);
  if ((m = hs.match(/^#\/chat\/([\w-]+)/))) return viewChat(m[1]);
  if (hs.startsWith('#/settings')) return viewSettings();
  return viewHome();
}

function mount(el, name) {
  const app = $('#app');
  app.replaceChildren(el);
  app.dataset.view = name;
  if (name !== 'chat') S.chat = null;
  window.scrollTo(0, 0);
}

function topbar({ back, title, sub, right = [], left }) {
  return h('header', { class: 'topbar' },
    back ? iconBtn('back', () => goBack(back), t('common.back')) : h('a', { class: 'brand', href: '#/' }, h('span', { class: 'logo' }, '✦'), 'Mesélő'),
    left || (title ? h('div', { class: 'tb-title' }, h('div', { class: 'tb-name' }, title), sub ? h('div', { class: 'tb-sub' }, sub) : null) : h('div', { class: 'grow' })),
    h('div', { class: 'tb-right' }, right));
}

function statusDot() {
  return h('span', { class: 'status-dot', 'data-state': S.offline ? 'offline' : S.status.state, title: statusText() });
}
function statusText() {
  if (S.offline) return t('status.offline');
  return t('status.' + (S.status.state || 'down')) || '';
}
function statusBanner() {
  const el = h('div', { class: 'status-banner' });
  renderStatusBanner(el);
  return el;
}
function renderStatusBanner(el) {
  const st = S.offline ? 'offline' : S.status.state;
  const show = st !== 'ready' && st !== 'unknown';
  el.hidden = !show;
  el.dataset.state = st;
  if (!show) return;
  el.replaceChildren(h('span', { class: 'spin' + (st === 'starting' ? '' : ' still') }), h('span', null, statusText()));
  if (st === 'starting' && S.status.detail) el.append(h('div', { class: 'status-detail mono' }, S.status.detail));
  if (S.status.log && S.status.log.length && (st === 'crashed' || st === 'missing')) {
    el.append(h('details', null, h('summary', null, 'log'), h('pre', null, S.status.log.join('\n'))));
  }
}
function updateStatusUI() {
  document.querySelectorAll('.status-dot').forEach((d) => { d.dataset.state = S.offline ? 'offline' : S.status.state; d.title = statusText(); });
  document.querySelectorAll('.status-banner').forEach(renderStatusBanner);
}

let statusTimer = null;
async function pollStatus() {
  clearTimeout(statusTimer);
  try {
    const r = await xfetch('/api/status', { cache: 'no-store' });
    S.status = await r.json();
    S.offline = false;
    if (S.status.authed === false && S.settings) { showLogin(); return; } // pl. kijelentkeztettek egy másik eszközről
  } catch {
    S.offline = true;
  }
  updateStatusUI();
  const fast = S.offline || S.status.state !== 'ready';
  statusTimer = setTimeout(pollStatus, fast ? 3000 : 20000);
}

// =========================================================================== nézetek: főoldal

function viewHome() {
  const grid = h('div', { class: 'char-grid' });
  const counts = {};
  for (const c of S.chats) counts[c.characterId] = (counts[c.characterId] || 0) + 1;

  const renderGrid = () => {
    const q = S.homeQuery.trim().toLowerCase();
    const list = S.chars.filter((c) => !q || [c.name, c.tagline, (c.tags || []).join(' ')].join(' ').toLowerCase().includes(q));
    if (!S.chars.length) {
      return grid.replaceChildren(h('div', { class: 'card empty-start' },
        h('div', { class: 'logo big' }, '✦'),
        h('h3', null, t('home.emptyTitle')),
        h('p', { class: 'hint' }, t('home.empty')),
        h('div', { class: 'row wrap center' },
          h('button', { class: 'btn primary', onclick: () => go('#/edit/new') }, icon('sparkles'), t('home.emptyCreate')),
          h('button', { class: 'btn ghost', onclick: () => fileInput.click() }, icon('upload'), t('home.import')))));
    }
    if (!list.length) return grid.replaceChildren(h('div', { class: 'empty' }, t('home.noResults')));
    grid.replaceChildren(...list.map((c) => h('a', { class: 'char-card', href: '#/char/' + c.id },
      avatarEl(c, 'tile'),
      h('div', { class: 'cc-body' },
        h('div', { class: 'cc-name' }, c.name),
        h('div', { class: 'cc-tag' }, c.tagline || ''),
        counts[c.id] ? h('div', { class: 'cc-meta' }, icon('chat'), t('home.chats', { n: counts[c.id] })) : null))));
  };

  const recent = S.chats.filter((c) => getChar(c.characterId) && c.count > 0).slice(0, 12);
  const fileInput = h('input', { type: 'file', accept: '.json,.png,application/json,image/png', multiple: true, hidden: true,
    onchange: (e) => { importFiles([...e.target.files]); e.target.value = ''; } });

  const page = h('div', { class: 'page' },
    topbar({ right: [statusDot(), iconBtn('settings', () => go('#/settings'), t('set.title'))] }),
    statusBanner(),
    h('main', { class: 'container' },
      recent.length ? h('section', { class: 'recent' },
        h('h2', null, t('home.continue')),
        h('div', { class: 'recent-row' }, recent.map((m) => {
          const c = getChar(m.characterId);
          return h('a', { class: 'recent-card', href: '#/chat/' + m.id },
            avatarEl(c, 'md'),
            h('div', { class: 'rc-body' },
              h('div', { class: 'rc-top' }, h('span', { class: 'rc-name' }, c.name), h('span', { class: 'badge' }, (m.lang || 'hu').toUpperCase())),
              h('div', { class: 'rc-prev' }, plainPreview(m.preview)),
              h('div', { class: 'rc-time' }, ago(m.updatedAt))));
        }))) : null,
      h('section', null,
        h('div', { class: 'section-head' },
          h('h2', null, t('home.characters')),
          h('div', { class: 'row' },
            h('button', { class: 'btn ghost sm', onclick: () => fileInput.click(), title: t('import.hint') }, icon('upload'), h('span', { class: 'hide-xs' }, t('home.import'))),
            h('button', { class: 'btn primary sm', onclick: () => go('#/edit/new') }, icon('plus'), t('home.new')))),
        S.chars.length > 4 ? h('div', { class: 'search-wrap' }, icon('search'),
          h('input', { class: 'search', type: 'search', placeholder: t('home.search'), value: S.homeQuery,
            oninput: (e) => { S.homeQuery = e.target.value; renderGrid(); } })) : null,
        grid,
        fileInput)));
  mount(page, 'home');
  renderGrid();
}

// =========================================================================== nézetek: karakter adatlap

function viewCharacter(id) {
  const c = getChar(id);
  if (!c) return go('#/');
  let lang = S.settings.defaultLang || 'hu';
  const chats = S.chats.filter((x) => x.characterId === id);

  const desc = h('div', { class: 'char-desc clamp' }, h('div', { html: formatText(macros(c.description, c)) }));
  const more = c.description && c.description.length > 280
    ? h('button', { class: 'link', onclick: (e) => { const open = desc.classList.toggle('clamp'); e.target.textContent = open ? t('common.more') : t('common.less'); } }, t('common.more'))
    : null;
  if (!more) desc.classList.remove('clamp');

  const list = h('div', { class: 'chat-list' });
  const renderList = () => {
    const items = S.chats.filter((x) => x.characterId === id);
    if (!items.length) return list.replaceChildren(h('div', { class: 'empty sm' }, t('char.noChats')));
    list.replaceChildren(...items.map((m) => h('div', { class: 'chat-item' },
      h('a', { class: 'ci-main', href: '#/chat/' + m.id },
        h('div', { class: 'ci-top' },
          h('span', { class: 'badge' }, (m.lang || 'hu').toUpperCase()),
          m.parent ? icon('branch', 'ci-branch') : null,
          h('span', { class: 'ci-title' }, m.title || t('chat.untitled')),
          h('span', { class: 'ci-time' }, ago(m.updatedAt))),
        h('div', { class: 'ci-prev' }, plainPreview(m.preview)),
        h('div', { class: 'ci-meta' }, t('char.messages', { n: m.count }))),
      iconBtn('trash', async () => {
        if (!(await confirmDialog(t('chat.deleteConfirm'), { ok: t('common.delete'), danger: true }))) return;
        await api('DELETE', '/api/chats/' + m.id);
        delete S.chatCache[m.id];
        S.chats = S.chats.filter((x) => x.id !== m.id);
        renderList();
      }, t('common.delete')))));
  };
  renderList();

  const page = h('div', { class: 'page' },
    topbar({ back: '#/', title: c.name, right: [
      iconBtn('edit', () => go('#/edit/' + id), t('char.edit')),
      iconBtn('more', () => actionSheet(c.name, [
        { icon: 'download', label: t('char.export'), onClick: () => exportChar(c) },
        { icon: 'copy', label: t('char.duplicate'), onClick: () => duplicateChar(c) },
        { icon: 'trash', label: t('char.delete'), danger: true, onClick: () => deleteChar(c) },
      ]), t('common.more')),
    ] }),
    statusBanner(),
    h('main', { class: 'container narrow' },
      h('div', { class: 'char-hero' },
        avatarEl(c, 'xl'),
        h('h1', null, c.name),
        c.tagline ? h('p', { class: 'tagline' }, c.tagline) : null,
        (c.tags || []).length ? h('div', { class: 'tags' }, c.tags.map((tg) => h('span', { class: 'tag' }, tg))) : null),
      h('div', { class: 'start-card' },
        h('div', { class: 'field-label' }, t('char.storyLang')),
        segmented([{ v: 'hu', label: 'Magyar', badge: 'HU' }, { v: 'en', label: 'English', badge: 'EN' }], lang, (v) => { lang = v; }),
        h('div', { class: 'hint' }, t('char.storyLangHint')),
        h('button', { class: 'btn primary big', onclick: () => newChat(c, lang) }, icon('chat'), t('char.newChat'))),
      c.description ? h('section', { class: 'card' }, desc, more) : null,
      h('section', null, h('h2', null, t('char.chats')), list)));
  mount(page, 'char');
}

async function newChat(c, lang) {
  const now = Date.now();
  const chat = { id: uid(), characterId: c.id, title: '', lang, memory: '', memoryUpTo: 0, ctxStart: 0, messages: [], createdAt: now, updatedAt: now, rev: 0 };
  const g = (c.greetings && c.greetings[lang] || '').trim();
  const alts = [g, ...((c.altGreetings && c.altGreetings[lang]) || [])].map((x) => String(x || '').trim()).filter(Boolean);
  if (alts.length) chat.messages.push({ id: uid(), role: 'assistant', alts, sel: 0, content: alts[0], ts: now, greeting: true });
  else S.pendingOpening = chat.id;
  S.chatCache[chat.id] = chat;
  await saveChat(chat);
  go('#/chat/' + chat.id);
}

async function deleteChar(c) {
  if (!(await confirmDialog(t('char.deleteConfirm', { name: c.name }), { ok: t('common.delete'), danger: true }))) return;
  await api('DELETE', '/api/characters/' + c.id);
  S.chars = S.chars.filter((x) => x.id !== c.id);
  S.chats = S.chats.filter((x) => x.characterId !== c.id);
  go('#/');
}

async function duplicateChar(c) {
  const copy = JSON.parse(JSON.stringify(c));
  copy.id = uid();
  copy.name = t('char.copyOf', { name: c.name });
  delete copy.createdAt;
  if (c.avatar) {
    try { copy.avatar = await blobToDataURL(await (await xfetch(c.avatar)).blob()); } catch { copy.avatar = ''; }
  }
  const saved = await api('PUT', '/api/characters/' + copy.id, copy);
  S.chars.push(saved);
  go('#/edit/' + saved.id);
}

// =========================================================================== nézetek: karakter szerkesztő

function viewEditor(id) {
  const isNew = id === 'new';
  const orig = isNew ? null : getChar(id);
  if (!isNew && !orig) return go('#/');
  const d = orig ? JSON.parse(JSON.stringify(orig)) : { name: '', tagline: '', description: '', scenario: '', greetings: { hu: '', en: '' }, examples: '', tags: [], emoji: '', avatar: '' };
  d.greetings = { hu: '', en: '', ...(d.greetings || {}) };
  const inputs = {};

  const bind = (key, el, get = (e) => e.target.value) => {
    el.addEventListener('input', (e) => {
      const v = get(e);
      if (key.startsWith('greetings.')) d.greetings[key.split('.')[1]] = v;
      else d[key] = v;
      if (el.tagName === 'TEXTAREA') autosize(el, 0.6);
      if (key === 'name' || key === 'emoji') renderAvatar();
    });
    inputs[key] = el;
    return el;
  };
  const inp = (key, ph, val) => bind(key, h('input', { class: 'input', placeholder: ph, value: val ?? d[key] ?? '' }));
  const area = (key, ph, val, rows = 4) => bind(key, h('textarea', { class: 'input', placeholder: ph, rows, value: val ?? d[key] ?? '' }));

  const avatarBox = h('div', { class: 'avatar-edit' });
  const fileInput = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    d.avatar = await imageToAvatar(f);
    renderAvatar();
    e.target.value = '';
  } });
  function renderAvatar() {
    avatarBox.replaceChildren(
      avatarEl(d, 'xl'),
      h('div', { class: 'col' },
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => fileInput.click() }, icon('upload'), t('editor.image')),
        d.avatar ? h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { d.avatar = ''; renderAvatar(); } }, icon('trash'), t('editor.removeImage')) : null),
      fileInput);
  }
  renderAvatar();

  const tagsInput = bind('tags', h('input', { class: 'input', placeholder: t('editor.tagsPh'), value: (d.tags || []).join(', ') }),
    (e) => e.target.value.split(',').map((x) => x.trim()).filter(Boolean));

  // AI generálás
  const idea = h('textarea', { class: 'input', rows: 2, placeholder: t('editor.aiPh') });
  const aiStatus = h('div', { class: 'hint' });
  const aiBtn = h('button', { class: 'btn primary sm', type: 'button', onclick: async () => {
    const text = idea.value.trim();
    if (!text) return idea.focus();
    const filled = d.name || d.description || d.greetings.hu || d.greetings.en;
    if (filled && !(await confirmDialog(t('editor.aiOverwrite')))) return;
    aiBtn.disabled = true;
    aiStatus.replaceChildren(h('span', { class: 'spin' }), ' ', t('editor.aiWorking'));
    try {
      const r = await generateCharacter(text);
      const set = (key, v) => {
        if (v == null) return;
        if (key.startsWith('greetings.')) d.greetings[key.split('.')[1]] = v;
        else d[key] = v;
        if (inputs[key]) { inputs[key].value = Array.isArray(v) ? v.join(', ') : v; if (inputs[key].tagName === 'TEXTAREA') autosize(inputs[key], 0.6); }
      };
      set('name', r.name); set('emoji', r.emoji); set('tagline', r.tagline); set('description', r.description);
      set('scenario', r.scenario); set('greetings.hu', r.greeting_hu); set('greetings.en', r.greeting_en);
      set('tags', Array.isArray(r.tags) ? r.tags.slice(0, 6) : d.tags);
      renderAvatar();
      aiStatus.textContent = t('editor.aiDone');
    } catch (e) {
      aiStatus.textContent = t('err.generic', { msg: e.message });
    } finally {
      aiBtn.disabled = false;
    }
  } }, icon('sparkles'), t('editor.aiBtn'));

  const save = async () => {
    d.name = (d.name || '').trim();
    if (!d.name) { toast(t('editor.nameRequired'), 'err'); inputs.name.focus(); return; }
    const cid = orig ? orig.id : uid();
    try {
      const saved = await api('PUT', '/api/characters/' + cid, d);
      const i = S.chars.findIndex((x) => x.id === cid);
      if (i >= 0) S.chars[i] = saved; else S.chars.push(saved);
      toast(t('common.saved'));
      if (isNew) { history.replaceState(null, '', '#/char/' + cid); S.hist[S.hist.length - 1] = '#/char/' + cid; route(); }
      else goBack('#/char/' + cid);
    } catch (e) { toast(e.message, 'err'); }
  };

  const page = h('div', { class: 'page' },
    topbar({ back: orig ? '#/char/' + orig.id : '#/', title: isNew ? t('editor.new') : t('editor.edit'),
      right: [h('button', { class: 'btn primary sm', onclick: save }, t('common.save'))] }),
    h('main', { class: 'container narrow editor' },
      h('section', { class: 'card ai-card' },
        h('div', { class: 'field-label' }, t('editor.ai')),
        idea,
        h('div', { class: 'row between' }, aiStatus, aiBtn)),
      avatarBox,
      h('div', { class: 'grid2' },
        field(t('editor.name'), inp('name', t('editor.namePh'))),
        field(t('editor.emoji'), inp('emoji', '🧙'))),
      field(t('editor.tagline'), inp('tagline', t('editor.taglinePh'))),
      field(t('editor.description'), area('description', t('editor.descriptionPh'), null, 7)),
      field(t('editor.scenario'), area('scenario', t('editor.scenarioPh'), null, 3)),
      field(t('editor.greetingHu'), area('greetings.hu', '*…* „…”', d.greetings.hu, 5), t('editor.greetingHint')),
      field(t('editor.greetingEn'), area('greetings.en', '*…* "…"', d.greetings.en, 5)),
      h('details', { class: 'more-opts' },
        h('summary', null, t('editor.advanced')),
        field(t('editor.examples'), area('examples', t('editor.examplesPh'), null, 5)),
        field(t('editor.tags'), tagsInput)),
      h('p', { class: 'hint' }, t('editor.macroHint')),
      h('div', { class: 'row end' },
        h('button', { class: 'btn ghost', onclick: () => goBack(orig ? '#/char/' + orig.id : '#/') }, t('common.cancel')),
        h('button', { class: 'btn primary', onclick: save }, t('common.save')))));
  mount(page, 'editor');
  page.querySelectorAll('textarea').forEach((ta) => autosize(ta, 0.6));
  if (isNew) setTimeout(() => idea.focus(), 50);
}

// =========================================================================== nézetek: beszélgetés

const msgText = (m) => (m.role === 'assistant' && Array.isArray(m.alts) ? (m.alts[m.sel] ?? '') : (m.content ?? ''));
function setMsgText(m, v) {
  if (m.role === 'assistant' && Array.isArray(m.alts)) m.alts[m.sel] = v;
  m.content = v;
}
function macros(s, c) {
  if (!s) return '';
  const u = userName();
  return String(s).replace(/\{\{\s*char\s*\}\}|<BOT>/gi, c?.name || '').replace(/\{\{\s*user\s*\}\}|<USER>/gi, u);
}

async function viewChat(id) {
  let chat = S.chatCache[id];
  const busy = S.gen && S.gen.chatId === id;
  if (!busy) {
    try {
      const fresh = await api('GET', '/api/chats/' + id);
      if (!chat) chat = S.chatCache[id] = fresh;
      else if ((fresh.rev || 0) > (chat.rev || 0)) replaceChat(chat, fresh);
    } catch (e) {
      if (!chat) {
        if (e.status === 404) toast(t('chat.notFound'), 'err'); else if (e.status !== 401) toast(e.message, 'err');
        if (e.status !== 401) go('#/');
        return;
      }
    }
  }
  if (location.hash !== '#/chat/' + id) return; // közben máshová navigáltunk
  const c = getChar(chat.characterId);
  if (!c) { toast(t('chat.notFound'), 'err'); return go('#/'); }

  const input = h('textarea', { id: 'input', rows: 1, placeholder: t('chat.placeholderContinue'), enterkeyhint: store.get('enterSends', !isTouch) ? 'send' : 'enter' });
  input.addEventListener('input', () => autosize(input));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && store.get('enterSends', !isTouch)) { e.preventDefault(); onSend(); }
    if (e.key === 'Escape' && S.gen) S.gen.ac.abort();
  });
  const draftKey = 'draft.' + id;
  input.value = store.get(draftKey, '');
  input.addEventListener('input', () => store.set(draftKey, input.value));

  const langBadge = h('button', { class: 'badge btn-badge', title: t('chat.lang'), onclick: () => switchLang(chat) }, (chat.lang || 'hu').toUpperCase());

  const page = h('div', { class: 'chat-view' },
    topbar({ back: '#/char/' + c.id,
      left: h('a', { class: 'tb-char', href: '#/char/' + c.id }, avatarEl(c, 'sm'),
        h('div', { class: 'tb-title' }, h('div', { class: 'tb-name' }, c.name), h('div', { class: 'tb-sub' }, chat.title || c.tagline || ''))),
      right: [langBadge, iconBtn('mood', () => openStyle(chat), t('style.title')), iconBtn('book', () => openMemory(chat), t('chat.memory')),
        iconBtn('more', () => chatMenu(chat, c), t('common.more'))] }),
    statusBanner(),
    h('div', { class: 'messages', id: 'msgs' }),
    h('div', { class: 'composer' },
      h('button', { class: 'jump-btn', id: 'jumpBtn', type: 'button', hidden: true, title: t('chat.jump'),
        onclick: () => { S.follow = true; const b = $('#msgs'); if (b) b.scrollTo({ top: b.scrollHeight, behavior: 'smooth' }); } }, icon('down')),
      h('div', { class: 'mood-bar', id: 'moodBar', hidden: true }),
      h('div', { class: 'composer-inner' },
        input,
        h('button', { class: 'send-btn', id: 'sendBtn', type: 'button', onclick: onSend }))));
  mount(page, 'chat');
  S.chat = chat;
  renderMessages();
  updateComposer();
  updateMoodBar();
  autosize(input);
  watchScroll($('#msgs'));
  scrollBottom(true);
  if (!isTouch) input.focus();

  if (S.pendingOpening === chat.id) {
    S.pendingOpening = null;
    generate(chat, 'opening');
  }
}

function switchLang(chat) {
  const next = chat.lang === 'en' ? 'hu' : 'en';
  const name = next === 'en' ? 'English' : 'Magyar';
  confirmDialog(t('chat.langSwitch', { lang: name })).then(async (ok) => {
    if (!ok) return;
    chat.lang = next;
    await saveChat(chat);
    if (S.chat === chat) viewChat(chat.id);
    toast(t('chat.langSwitched', { lang: name }));
  });
}

function chatMenu(chat, c) {
  actionSheet(chat.title || c.name, [
    { icon: 'plus', label: t('chat.new'), onClick: () => newChat(c, chat.lang) },
    { icon: 'edit', label: t('chat.rename'), onClick: async () => {
      const v = await promptDialog(t('chat.rename'), chat.title || '', t('chat.renamePh'));
      if (v == null) return;
      chat.title = v;
      await saveChat(chat);
      if (S.chat === chat) viewChat(chat.id);
    } },
    { icon: 'mood', label: t('style.title'), onClick: () => openStyle(chat) },
    { icon: 'globe', label: `${t('chat.lang')}: ${chat.lang === 'en' ? 'English' : 'Magyar'}`, onClick: () => switchLang(chat) },
    { icon: 'settings', label: t('chat.settings'), onClick: () => go('#/settings') },
    { icon: 'user', label: t('chat.editChar'), onClick: () => go('#/edit/' + c.id) },
    { icon: 'trash', label: t('chat.delete'), danger: true, onClick: async () => {
      if (!(await confirmDialog(t('chat.deleteConfirm'), { ok: t('common.delete'), danger: true }))) return;
      if (S.gen && S.gen.chatId === chat.id) S.gen.ac.abort();
      await api('DELETE', '/api/chats/' + chat.id);
      delete S.chatCache[chat.id];
      S.chats = S.chats.filter((x) => x.id !== chat.id);
      go('#/char/' + c.id);
    } },
  ]);
}

function renderMessages() {
  const box = $('#msgs');
  const chat = S.chat;
  if (!box || !chat) return;
  const c = getChar(chat.characterId);
  const frag = document.createDocumentFragment();
  const n = chat.messages.length;
  if (chat.branchOf && chat.branchOf.chatId) {
    const parent = S.chats.find((x) => x.id === chat.branchOf.chatId);
    const label = t('chat.branchFrom', { title: (parent && parent.title) || chat.branchOf.title || t('chat.untitled') });
    frag.append(h('div', { class: 'branch-note' }, icon('branch'),
      parent ? h('a', { href: '#/chat/' + parent.id }, label) : h('span', null, label)));
  }
  chat.messages.forEach((m, i) => {
    if (i === chat.ctxStart && i > 0) frag.append(h('div', { class: 'ctx-divider' }, h('span', null, t('chat.ctxDivider'))));
    frag.append(messageEl(chat, c, m, i, i === n - 1));
  });
  if (S.lastError && S.lastError.chatId === chat.id) {
    frag.append(h('div', { class: 'gen-error' },
      h('div', null, S.lastError.message),
      h('button', { class: 'btn ghost sm', onclick: () => { S.lastError = null; onSend(); } }, icon('refresh'), t('common.retry'))));
  }
  box.replaceChildren(frag);
}

function messageEl(chat, c, m, i, isLast) {
  const isAI = m.role === 'assistant';
  const generating = !!(S.gen && S.gen.msgId === m.id);
  const textEl = h('div', { class: 'text' });
  paintText(textEl, m, generating, c);
  const bubble = h('div', { class: 'bubble' }, textEl);
  const body = h('div', { class: 'body' }, isAI ? h('div', { class: 'name' }, c.name) : null, bubble);
  const row = h('div', { class: `msg ${isAI ? 'ai' : 'user'}${generating ? ' generating' : ''}`, id: 'm-' + m.id },
    isAI ? avatarEl(c, 'sm') : null, body);

  if (isAI && isLast && !generating && Array.isArray(m.alts)) {
    const cur = m.sel || 0, total = m.alts.length;
    body.append(h('div', { class: 'swipes' },
      iconBtn('left', () => selectAlt(chat, m, cur - 1), t('msg.prev'), { disabled: cur === 0 }),
      h('span', { class: 'count' }, `${cur + 1}/${total}`),
      iconBtn('right', () => (cur < total - 1 ? selectAlt(chat, m, cur + 1) : generate(chat, 'regen')), t('msg.next')),
      iconBtn('refresh', () => generate(chat, 'regen'), t('msg.regen'))));
    // húzás (swipe) telefonon
    let x0 = null, y0 = null;
    bubble.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    bubble.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6 || S.gen) return;
      if (dx < 0) { if (cur < total - 1) selectAlt(chat, m, cur + 1); else generate(chat, 'regen'); }
      else if (cur > 0) selectAlt(chat, m, cur - 1);
    });
  }

  if (!generating) {
    const actions = h('div', { class: 'msg-actions' },
      iconBtn('branch', () => branchFrom(chat, i), t('msg.branch')),
      iconBtn('edit', () => editMessage(chat, m), t('msg.edit')),
      iconBtn('copy', () => copyText(macros(msgText(m), c)), t('msg.copy')),
      !isLast ? iconBtn('rewind', () => rewindTo(chat, i), t('msg.rewind')) : null,
      iconBtn('trash', () => deleteMessage(chat, i), t('msg.delete')));
    body.append(actions);
    bubble.addEventListener('click', (e) => {
      if (row.classList.contains('editing') || e.target.closest('a,button')) return;
      if (window.getSelection && String(window.getSelection()).length) return;
      const open = !row.classList.contains('show-actions');
      document.querySelectorAll('.msg.show-actions').forEach((x) => x.classList.remove('show-actions'));
      row.classList.toggle('show-actions', open);
    });
  }
  return row;
}

function paintText(el, m, generating, c) {
  const txt = msgText(m);
  if (generating && !txt) {
    el.innerHTML = S.gen && S.gen.thinking
      ? `<span class="thinking">${esc(t('chat.thinking'))}</span>`
      : '<span class="dots"><i></i><i></i><i></i></span>';
  } else {
    let shown = macros(txt, c);
    // generálás közben a még le nem zárt *cselekvést* is dőlten mutatjuk
    if (generating && ((shown.replace(/\*\*/g, '').match(/\*/g) || []).length % 2 === 1)) shown += '*';
    el.innerHTML = formatText(shown, generating);
  }
}

function selectAlt(chat, m, k) {
  if (S.gen) return;
  m.sel = clamp(k, 0, m.alts.length - 1);
  m.content = m.alts[m.sel];
  renderMessages();
  saveChat(chat);
}

function editMessage(chat, m) {
  const row = document.getElementById('m-' + m.id);
  if (!row) return;
  row.classList.remove('show-actions');
  row.classList.add('editing');
  const ta = h('textarea', { class: 'edit-area', value: msgText(m) });
  const bubble = row.querySelector('.bubble');
  const done = async (saveIt) => {
    if (saveIt) {
      setMsgText(m, ta.value.trim());
      await saveChat(chat);
    }
    renderMessages();
  };
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') done(false);
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) done(true);
  });
  bubble.replaceChildren(ta, h('div', { class: 'edit-actions' },
    h('button', { class: 'btn ghost sm', onclick: () => done(false) }, t('common.cancel')),
    h('button', { class: 'btn primary sm', onclick: () => done(true) }, t('common.save'))));
  autosize(ta, 0.6);
  ta.addEventListener('input', () => autosize(ta, 0.6));
  ta.focus();
}

function fixIndices(chat) {
  const n = chat.messages.length;
  chat.ctxStart = Math.min(chat.ctxStart || 0, Math.max(0, n - 1));
  chat.memoryUpTo = Math.min(chat.memoryUpTo || 0, n);
}

async function deleteMessage(chat, i) {
  if (S.gen) return;
  chat.messages.splice(i, 1);
  if (i < (chat.ctxStart || 0)) chat.ctxStart--;
  if (i < (chat.memoryUpTo || 0)) chat.memoryUpTo--;
  fixIndices(chat);
  renderMessages();
  await saveChat(chat);
}

/** Új beszélgetés (ág) az eddigi történetből, az i-edik üzenetig bezárólag – mint a ChatGPT-ben. */
async function branchFrom(chat, i) {
  if (S.gen && S.gen.chatId === chat.id) return;
  const c = getChar(chat.characterId);
  const now = Date.now();
  const messages = JSON.parse(JSON.stringify(chat.messages.slice(0, i + 1))).map((m) => ({ ...m, id: uid() }));
  const base = String(chat.title || (c ? c.name : '') || t('chat.untitled')).replace(/ – (ág|branch)$/, '');
  const memUpTo = chat.memoryUpTo || 0;
  const nc = {
    id: uid(), characterId: chat.characterId, title: t('chat.branchTitle', { title: base }), lang: chat.lang,
    memory: chat.memory || '', memoryUpTo: Math.min(memUpTo, messages.length),
    ctxStart: Math.min(chat.ctxStart || 0, Math.max(0, messages.length - 1)),
    messages, createdAt: now, updatedAt: now, rev: 0,
    branchOf: { chatId: chat.id, title: chat.title || base, at: i },
    style: chat.style ? JSON.parse(JSON.stringify(chat.style)) : undefined,
  };
  S.chatCache[nc.id] = nc;
  await saveChat(nc);
  toast(i + 1 < memUpTo && (chat.memory || '').trim() ? t('chat.branchMemory') : t('chat.branched'));
  go('#/chat/' + nc.id);
}

async function rewindTo(chat, i) {
  if (S.gen) return;
  if (!(await confirmDialog(t('msg.rewindConfirm'), { ok: t('msg.rewind'), danger: true }))) return;
  chat.messages.splice(i + 1);
  fixIndices(chat);
  renderMessages();
  await saveChat(chat);
}

function updateComposer() {
  const b = $('#sendBtn');
  if (!b || !S.chat) return;
  const busy = !!(S.gen && S.gen.chatId === S.chat.id);
  b.replaceChildren(icon(busy ? 'stop' : 'send'));
  b.classList.toggle('busy', busy);
  b.title = busy ? t('chat.stop') : t('chat.send');
  b.setAttribute('aria-label', b.title);
}

function nearBottom(box, px = 140) { return box.scrollHeight - box.scrollTop - box.clientHeight < px; }
function scrollBottom(force = false) {
  const box = $('#msgs');
  if (box && (force || nearBottom(box))) {
    box.scrollTop = box.scrollHeight;
    S.follow = true;
  }
  updateJump();
}
function updateJump() {
  const box = $('#msgs'), btn = $('#jumpBtn');
  if (box && btn) btn.hidden = nearBottom(box, 120);
}
/**
 * Görgetés generálás közben: amíg a lista alján vagy, az új szöveget követjük; ha felfelé görgetsz,
 * nem rántunk vissza (S.follow = false), amíg vissza nem érsz az aljára (vagy a ↓ gombra nem koppintasz).
 */
function watchScroll(box) {
  if (!box) return;
  S.follow = true;
  S.touching = false;
  let lastTop = box.scrollTop;
  box.addEventListener('touchstart', () => { S.touching = true; }, { passive: true });
  const release = () => { S.touching = false; if (nearBottom(box, 30)) S.follow = true; };
  box.addEventListener('touchend', release, { passive: true });
  box.addEventListener('touchcancel', release, { passive: true });
  box.addEventListener('wheel', (e) => { if (e.deltaY < 0) S.follow = false; }, { passive: true });
  box.addEventListener('scroll', () => {
    const top = box.scrollTop;
    if (top < lastTop - 2) S.follow = false; // felfelé görgettél
    else if (nearBottom(box, 30)) S.follow = true; // visszaértél az aljára
    lastTop = top;
    updateJump();
  }, { passive: true });
}

async function onSend() {
  const chat = S.chat;
  if (!chat) return;
  if (S.gen) {
    if (S.gen.chatId === chat.id) S.gen.ac.abort();
    return;
  }
  const input = $('#input');
  const text = (input?.value || '').trim();
  S.lastError = null;
  if (text) {
    input.value = '';
    store.set('draft.' + chat.id, '');
    autosize(input);
    chat.messages.push({ id: uid(), role: 'user', content: text, ts: Date.now() });
    if (!chat.title) chat.title = text.replace(/\s+/g, ' ').slice(0, 48);
    return generate(chat, 'reply');
  }
  const last = chat.messages[chat.messages.length - 1];
  if (!last) return generate(chat, 'opening');
  return generate(chat, last.role === 'user' ? 'reply' : 'continue');
}

// ---------------------------------------------------------------- mentés (sorba állítva, ütközéskezeléssel)

const saveChains = {};
function saveChat(chat) {
  const run = async () => {
    chat.updatedAt = Date.now();
    try {
      const r = await api('PUT', '/api/chats/' + chat.id, chat);
      chat.rev = r.rev;
      const i = S.chats.findIndex((x) => x.id === chat.id);
      if (i >= 0) S.chats[i] = r.meta; else S.chats.unshift(r.meta);
      S.chats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    } catch (e) {
      if (e.status === 409 && e.data && e.data.chat) {
        replaceChat(chat, e.data.chat);
        toast(t('chat.conflict'), 'err');
        if (S.chat === chat) renderMessages();
      } else if (e.status !== 401) {
        toast(e.message, 'err');
      }
    }
  };
  saveChains[chat.id] = (saveChains[chat.id] || Promise.resolve()).then(run, run);
  return saveChains[chat.id];
}

// =========================================================================== prompt és generálás

const LANGS = {
  hu: {
    name: 'Hungarian',
    rule: (u) => `The whole story is written in HUNGARIAN. Write every reply exclusively in natural, fluent, grammatically correct Hungarian – even if the character description, the examples or ${u}'s messages are in another language. Never switch to English or any other language (keep proper names as they are).\nFONTOS: Minden válaszodat kizárólag magyarul írd, természetes, igényes magyar nyelven.`,
    reminder: (c, u, hint) => `[Válaszolj magyarul, ${c} szerepében${hint ? ` (${hint})` : ''}. Ne írj ${u} helyett.]`,
    cont: (c, u) => `[Folytasd a történetet onnan, ahol abbamaradt: írd meg ${c} következő üzenetét, és vidd előre a jelenetet. Ne írj ${u} helyett. Magyarul válaszolj.]`,
    opening: (c, u, base, same) => base
      ? `[Kezdd el a történetet: írd meg ${c} nyitó üzenetét magyarul. Alapul ezt az eredeti nyitányt használd, ${same ? 'kisebb változtatásokkal, új megfogalmazásban' : 'természetes, igényes magyarsággal átültetve'}:\n"""\n${base}\n"""]`
      : `[Kezdd el a történetet: írd meg ${c} nyitó üzenetét magyarul. Teremts hangulatot, vezesd fel a jelenetet, és hagyj teret ${u} válaszának.]`,
  },
  en: {
    name: 'English',
    rule: (u) => `The whole story is written in ENGLISH. Write every reply exclusively in natural, fluent English – even if the character description, the examples or ${u}'s messages are in another language (e.g. Hungarian). Never switch to another language.`,
    reminder: (c, u, hint) => `[Reply in English, as ${c}${hint ? ` (${hint})` : ''}. Do not write for ${u}.]`,
    cont: (c, u) => `[Continue the story from where it left off: write ${c}'s next message and move the scene forward. Do not write for ${u}.]`,
    opening: (c, u, base, same) => base
      ? `[Begin the story: write ${c}'s opening message in English. Use this original opening as the basis, ${same ? 'reworded with small variations' : 'translated into natural, idiomatic English'}:\n"""\n${base}\n"""]`
      : `[Begin the story: write ${c}'s opening message in English. Set the mood, introduce the scene and leave room for ${u} to respond.]`,
  },
};
const LENGTH_RULES = {
  short: 'Keep replies short: 1–2 short paragraphs (roughly 40–100 words).',
  medium: 'Keep replies medium length: 2–3 paragraphs (roughly 100–200 words).',
  long: 'Write long, rich replies: 3–5 paragraphs (roughly 200–400 words).',
  xlong: 'Write very long, detailed replies: 5–8 paragraphs (roughly 400–700 words) with rich descriptions, inner thoughts and dialogue.',
};
const LENGTH_HINT = {
  hu: { short: 'röviden', long: 'hosszan', xlong: 'nagyon hosszan, részletesen' },
  en: { short: 'briefly', long: 'at length', xlong: 'very long and detailed' },
};

// Hangulatok / személyiség – a beszélgetés közben bármikor váltható (chat.style).
const MOODS = [
  { id: 'cheerful', e: '😊', hu: 'Vidám', en: 'Cheerful', p: 'cheerful, upbeat and optimistic – warm, light-hearted energy' },
  { id: 'funny', e: '😂', hu: 'Vicces', en: 'Funny', p: 'funny and witty – jokes, playful teasing, comic situations, clever wordplay' },
  { id: 'sad', e: '😢', hu: 'Szomorú', en: 'Sad', p: 'sad and melancholic – quiet, wistful, vulnerable' },
  { id: 'emotional', e: '🥺', hu: 'Érzelmes', en: 'Emotional', p: 'deeply emotional and heartfelt – openly shows feelings, inner thoughts and tenderness' },
  { id: 'romantic', e: '💕', hu: 'Romantikus', en: 'Romantic', p: 'romantic and affectionate – tender gestures, longing, warm closeness' },
  { id: 'flirty', e: '😘', hu: 'Flörtölős', en: 'Flirty', p: 'flirty and teasing – playful compliments, charming innuendo' },
  { id: 'dramatic', e: '🎭', hu: 'Drámai', en: 'Dramatic', p: 'dramatic and intense – high stakes, strong reactions, tension' },
  { id: 'mysterious', e: '🌙', hu: 'Titokzatos', en: 'Mysterious', p: 'mysterious and enigmatic – hints, secrets, says less than they know' },
  { id: 'adventurous', e: '⚔️', hu: 'Kalandos', en: 'Adventurous', p: 'adventurous and action-packed – fast pace, danger, bold decisions' },
  { id: 'dark', e: '🖤', hu: 'Sötét', en: 'Dark', p: 'dark and brooding – grim atmosphere, moral ambiguity, gritty details' },
  { id: 'scary', e: '👻', hu: 'Ijesztő', en: 'Scary', p: 'creepy and frightening – suspense, dread, horror atmosphere' },
  { id: 'calm', e: '🍃', hu: 'Nyugodt', en: 'Calm', p: 'calm, gentle and soothing – slow pace, cozy details, kind words' },
  { id: 'angry', e: '😠', hu: 'Ingerült', en: 'Angry', p: 'irritable and angry – short temper, sharp words, frustration' },
  { id: 'shy', e: '😳', hu: 'Félénk', en: 'Shy', p: 'shy and nervous – hesitant speech, blushing, stammering' },
  { id: 'sarcastic', e: '😏', hu: 'Szarkasztikus', en: 'Sarcastic', p: 'sarcastic and sassy – dry wit, ironic remarks, playful snark' },
  { id: 'wise', e: '🦉', hu: 'Bölcs', en: 'Wise', p: 'wise and thoughtful – calm insight, meaningful advice, philosophical touches' },
];
const moodById = (id) => MOODS.find((m) => m.id === id);
function chatStyle(chat) {
  const s = (chat && chat.style) || {};
  return {
    moods: (Array.isArray(s.moods) ? s.moods : []).filter(moodById),
    length: LENGTH_RULES[s.length] ? s.length : '',
    custom: String(s.custom || '').trim(),
  };
}
/** Rövid emlékeztető a hangulatról a kérés végére (a történet nyelvén), pl. "hangulat: vidám, vicces; hosszan". */
function styleHint(chat, lang) {
  const st = chatStyle(chat);
  const bits = [];
  if (st.moods.length) bits.push((lang === 'en' ? 'mood: ' : 'hangulat: ') + st.moods.map((id) => moodById(id)[lang === 'en' ? 'en' : 'hu'].toLowerCase()).join(', '));
  const lh = (LENGTH_HINT[lang] || LENGTH_HINT.hu)[st.length];
  if (lh) bits.push(lh);
  if (st.custom && st.custom.length <= 140) bits.push(st.custom);
  return bits.join('; ');
}

function buildSystemPrompt(chat, c) {
  const L = LANGS[chat.lang] || LANGS.hu;
  const u = userName(chat.lang);
  const M = (s) => macros(s, c).trim();
  const parts = [`You are ${c.name}. This is an immersive, ongoing interactive roleplay story between ${c.name} and ${u}. Write ${c.name}'s next reply.`];
  if (c.description) parts.push(`## About ${c.name}\n${M(c.description)}`);
  if (c.scenario) parts.push(`## Scenario\n${M(c.scenario)}`);
  const pd = (S.settings.persona.description || '').trim();
  if (pd) parts.push(`## About ${u}\n${M(pd)}`);
  if (c.examples) parts.push(`## Example dialogue (style reference only – do not repeat it)\n${M(c.examples)}`);
  if ((chat.memory || '').trim()) parts.push(`## Story memory (earlier events – stay consistent with these)\n${M(chat.memory)}`);
  parts.push(['## Writing rules',
    `- Stay in character as ${c.name} at all times. Never mention being an AI or a language model.`,
    `- Write only ${c.name}'s words, actions and thoughts (plus narration and side characters when the story needs them). NEVER write ${u}'s dialogue, actions, thoughts or decisions – leave those to ${u}.`,
    '- Put actions and narration between *asterisks*, spoken dialogue in quotation marks.',
    '- Be vivid and immersive: sensory details, emotions, body language. Show, don\'t tell.',
    `- Be proactive: move the story forward with new events, twists and choices, and react meaningfully to ${u}. Never repeat earlier sentences or phrases.`,
    `- Text in (parentheses) or starting with "OOC:" from ${u} is an out-of-character note: follow it.`,
    `- ${LENGTH_RULES[chatStyle(chat).length || S.settings.length] || LENGTH_RULES.medium}`].join('\n'));
  if ((S.settings.customPrompt || '').trim()) parts.push(`## Extra instructions\n${M(S.settings.customPrompt)}`);
  const st = chatStyle(chat);
  if (st.moods.length || st.custom) {
    const lines = [`## Current mood & style (IMPORTANT – chosen by ${u} during the story; from now on it overrides the usual tone, even if earlier replies sounded different)`];
    if (st.moods.length) lines.push(`- ${c.name}'s current mood and the tone of the writing: ${st.moods.map((id) => moodById(id).p).join('; ')}.`);
    if (st.custom) lines.push(`- ${M(st.custom)}`);
    lines.push(`- Make this clearly felt in ${c.name}'s words, actions and in the narration, while staying true to ${c.name}'s core identity and the story so far.`);
    parts.push(lines.join('\n'));
  }
  parts.push(`## Language\n${L.rule(u)}`);
  return parts.join('\n\n');
}

const cpt = (lang) => clamp(S.cpt[lang] || 3.2, 1.8, 6);
const estTokens = (s, lang) => Math.ceil((s || '').length / cpt(lang)) + 5;

/** Melyik üzenettől fér bele a történet a kontextusba (hiszterézissel, hogy a prompt-cache ritkán sérüljön). */
function fitStart(chat, msgs, budget, lang) {
  const toks = msgs.map((m) => estTokens(m.content, lang));
  const sumFrom = (k) => toks.slice(k).reduce((a, b) => a + b, 0);
  let start = Math.min(chat.ctxStart || 0, Math.max(0, msgs.length - 1));
  if (sumFrom(0) <= budget) return 0;
  let s = sumFrom(start);
  if (s > budget) {
    while (start < msgs.length - 1 && s > budget * 0.7) { s -= toks[start]; start++; }
  }
  return start;
}

function buildRequest(chat, c, history, instruction) {
  const lang = chat.lang || 'hu';
  const L = LANGS[lang] || LANGS.hu;
  const u = userName(lang);
  const g = S.settings.gen;
  const sys = buildSystemPrompt(chat, c);
  const msgs = history.map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: macros(msgText(m), c) }));
  const hint = styleHint(chat, lang);
  if (instruction && hint) instruction = instruction.replace(/\]\s*$/, ` (${lang === 'en' ? 'Mood and style' : 'Hangulat és stílus'}: ${hint})]`);
  const lenKey = chatStyle(chat).length || S.settings.length;
  const maxTok = lenKey === 'xlong' ? Math.max(g.max_tokens, 1800) : lenKey === 'long' ? Math.max(g.max_tokens, 1024) : g.max_tokens;
  const budget = Math.max(512, ctxSize() - maxTok - estTokens(sys, lang) - (instruction ? estTokens(instruction, lang) : 0) - 160);
  const start = fitStart(chat, msgs, budget, lang);
  chat.ctxStart = start;
  const sent = msgs.slice(start);
  if (instruction) sent.push({ role: 'user', content: instruction });
  else if (sent.length && sent[sent.length - 1].role === 'user') {
    const last = sent[sent.length - 1];
    sent[sent.length - 1] = { role: 'user', content: `${last.content}\n\n${L.reminder(c.name, u, hint)}` };
  }
  const messages = [{ role: 'system', content: sys }, ...sent];
  const body = {
    messages,
    stream: true,
    stream_options: { include_usage: true },
    cache_prompt: true,
    temperature: g.temperature,
    top_p: g.top_p,
    top_k: g.top_k,
    min_p: g.min_p,
    repeat_penalty: g.repeat_penalty,
    presence_penalty: g.presence_penalty,
    dry_multiplier: g.dry_multiplier,
    dry_base: 1.75,
    dry_allowed_length: 2,
    xtc_probability: g.xtc_probability,
    xtc_threshold: g.xtc_threshold,
    max_tokens: maxTok,
    stop: [`\n${u}:`, `\n**${u}:**`, `\n${u} :`],
    chat_template_kwargs: { enable_thinking: !!S.settings.thinking },
  };
  const chars = messages.reduce((a, m) => a + m.content.length, 0);
  return { body, chars, count: messages.length };
}

function reRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

function cleanOutput(text, c, final = false) {
  let s = String(text || '');
  s = s.replace(/<think>[\s\S]*?(<\/think>|$)/g, '');
  s = s.replace(new RegExp(`^\\s*(\\*\\*)?${reRe(c.name)}(\\*\\*)?\\s*:\\s*`, 'i'), '');
  s = s.replace(/^\s+/, '');
  if (final) {
    const u = userName();
    const cut = s.search(new RegExp(`\\n\\s*(\\*\\*)?${reRe(u)}(\\*\\*)?\\s*:`, 'i'));
    if (cut > 0) s = s.slice(0, cut);
    s = s.replace(/\[(Válaszolj magyarul|Reply in English)[^\]]*\]\s*$/i, '').trim();
  }
  return s;
}

async function readSSE(resp, onEvent) {
  const ct = resp.headers.get('content-type') || '';
  if (!ct.includes('event-stream')) {
    const j = await resp.json();
    if (j.error) throw new Error(j.error.message || String(j.error));
    onEvent({ choices: [{ delta: { content: j.choices?.[0]?.message?.content || '' } }], usage: j.usage });
    return;
  }
  const reader = resp.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).replace(/\r$/, '');
      buf = buf.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      let j;
      try { j = JSON.parse(data); } catch { continue; }
      if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
      onEvent(j);
    }
  }
}

async function errorFromResponse(r) {
  const txt = await r.text();
  try {
    const j = JSON.parse(txt);
    const e = j.error;
    return (e && (e.message || (typeof e === 'string' ? e : ''))) || txt;
  } catch { return txt || r.statusText; }
}

function friendlyError(e) {
  const msg = String(e && e.message || e);
  if (/exceed|context|n_ctx|too long/i.test(msg)) return t('err.ctx');
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return t('err.offline');
  return t('err.generic', { msg });
}

async function generate(chat, mode) {
  if (S.gen) return;
  const c = getChar(chat.characterId);
  if (!c) return;
  S.lastError = null;
  let target, history;
  if (mode === 'regen') {
    target = chat.messages[chat.messages.length - 1];
    if (!target || target.role !== 'assistant') return;
    if (!Array.isArray(target.alts)) { target.alts = [target.content || '']; target.sel = 0; }
    history = chat.messages.slice(0, -1);
    target.alts.push('');
    target.sel = target.alts.length - 1;
    target.content = '';
  } else {
    history = chat.messages.slice();
    target = { id: uid(), role: 'assistant', alts: [''], sel: 0, content: '', ts: Date.now() };
    chat.messages.push(target);
  }
  const lang = chat.lang || 'hu';
  const L = LANGS[lang] || LANGS.hu;
  const u = userName(lang);
  let instruction = null;
  if (!history.length) {
    const own = (c.greetings && c.greetings[lang] || '').trim();
    const other = (c.greetings && c.greetings[lang === 'hu' ? 'en' : 'hu'] || '').trim();
    instruction = L.opening(c.name, u, macros(own || other, c), !!own);
  } else if (mode === 'continue' || history[history.length - 1].role === 'assistant') {
    instruction = L.cont(c.name, u);
  }

  const req = buildRequest(chat, c, history, instruction);
  const ac = new AbortController();
  S.gen = { chatId: chat.id, msgId: target.id, ac, thinking: false };
  if (S.chat === chat) { renderMessages(); updateComposer(); scrollBottom(true); }
  let text = '', error = null, usage = null, raf = 0;
  const paint = () => {
    raf = 0;
    const el = document.querySelector(`#m-${target.id} .text`);
    if (!el) return;
    const box = $('#msgs');
    paintText(el, target, true, c);
    // Csak akkor követjük az új szöveget, ha alul vagy, és épp nem görgetsz az ujjaddal.
    if (box && S.follow && !S.touching) box.scrollTop = box.scrollHeight;
    else updateJump();
  };
  try {
    const r = await xfetch('/api/llm/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(req.body), signal: ac.signal });
    if (r.status === 401) { showLogin(); throw new Error('auth'); }
    if (!r.ok) throw new Error(await errorFromResponse(r));
    await readSSE(r, (j) => {
      const d = (j.choices && j.choices[0] && j.choices[0].delta) || {};
      if (d.reasoning_content && !S.gen.thinking) { S.gen.thinking = true; if (!raf) raf = requestAnimationFrame(paint); }
      if (d.content) {
        text += d.content;
        setMsgText(target, cleanOutput(text, c));
        if (!raf) raf = requestAnimationFrame(paint);
      }
      if (j.usage) usage = j.usage;
    });
  } catch (e) {
    if (e.name !== 'AbortError') error = e;
  }
  if (raf) cancelAnimationFrame(raf);
  S.gen = null;

  const final = cleanOutput(text, c, true);
  if (!final) {
    if (mode === 'regen') {
      target.alts.pop();
      target.sel = Math.max(0, target.alts.length - 1);
      target.content = target.alts[target.sel] || '';
    } else {
      chat.messages.splice(chat.messages.indexOf(target), 1);
    }
    if (error) S.lastError = { chatId: chat.id, message: friendlyError(error) };
  } else {
    setMsgText(target, final);
    if (error) toast(friendlyError(error), 'err');
  }
  if (usage && usage.prompt_tokens > req.count * 6) {
    const measured = req.chars / Math.max(1, usage.prompt_tokens - req.count * 5);
    S.cpt[lang] = clamp(0.6 * cpt(lang) + 0.4 * measured, 1.8, 6);
    store.set('cpt', S.cpt);
  }
  if (S.chat === chat) {
    const box = $('#msgs');
    const top = box ? box.scrollTop : 0;
    renderMessages();
    updateComposer();
    if (box) box.scrollTop = S.follow ? box.scrollHeight : top; // ne ugorjon a képernyő
    updateJump();
  }
  await saveChat(chat);
  if (final && S.settings.autoMemory) autoMemory(chat, c);
}

// ---------------------------------------------------------------- hangulat és stílus

function updateMoodBar() {
  const el = $('#moodBar');
  const chat = S.chat;
  if (!el || !chat) return;
  const st = chatStyle(chat);
  const label = (m) => `${m.e} ${UI_LANG === 'en' ? m.en : m.hu}`;
  const parts = [...st.moods.map((id) => label(moodById(id))),
    st.length ? t('set.len.' + st.length) : null, st.custom ? t('style.customShort') : null].filter(Boolean);
  el.hidden = !parts.length;
  el.replaceChildren(...(parts.length ? [
    h('button', { class: 'mood-pill', type: 'button', onclick: () => openStyle(chat) }, h('span', null, parts.join(' · '))),
    iconBtn('x', async () => {
      chat.style = { moods: [], length: '', custom: '' };
      updateMoodBar();
      toast(t('style.cleared'));
      await saveChat(chat);
    }, t('style.reset')),
  ] : []));
}

function openStyle(chat) {
  const st = chatStyle(chat);
  let moods = [...st.moods];
  let length = st.length;
  const chips = h('div', { class: 'mood-grid' });
  const renderChips = () => chips.replaceChildren(...MOODS.map((m) => h('button', {
    type: 'button', class: 'mood-chip' + (moods.includes(m.id) ? ' on' : ''), 'aria-pressed': String(moods.includes(m.id)),
    onclick: () => { moods = moods.includes(m.id) ? moods.filter((x) => x !== m.id) : [...moods, m.id]; renderChips(); },
  }, h('span', { class: 'emo' }, m.e), h('span', null, UI_LANG === 'en' ? m.en : m.hu))));
  renderChips();
  const lenSeg = segmented([{ v: '', label: t('style.lenDefault') }, ...['short', 'medium', 'long', 'xlong'].map((v) => ({ v, label: t('set.len.' + v) }))],
    length, (v) => { length = v; });
  const custom = h('textarea', { class: 'input', rows: 2, value: st.custom, placeholder: t('style.customPh') });
  const apply = async (regen) => {
    chat.style = { moods, length, custom: custom.value.trim() };
    s.close();
    if (S.chat === chat) updateMoodBar();
    const active = moods.length || length || custom.value.trim();
    toast(active ? t('style.applied') : t('style.cleared'));
    await saveChat(chat);
    if (regen) generate(chat, 'regen');
  };
  const last = chat.messages[chat.messages.length - 1];
  const canRegen = last && last.role === 'assistant' && !S.gen && chat.messages.length > 1;
  const s = sheet({
    title: t('style.title'),
    cls: 'style-sheet',
    body: h('div', { class: 'col gap' },
      h('p', { class: 'hint' }, t('style.hint')),
      field(t('style.mood'), chips),
      field(t('style.length'), lenSeg),
      field(t('style.custom'), custom)),
    actions: [
      h('button', { class: 'btn ghost', onclick: () => { moods = []; length = ''; custom.value = ''; apply(false); } }, t('style.reset')),
      canRegen ? h('button', { class: 'btn ghost', onclick: () => apply(true) }, icon('refresh'), h('span', null, t('style.applyRegen'))) : null,
      h('button', { class: 'btn primary', onclick: () => apply(false) }, t('common.save')),
    ].filter(Boolean),
  });
  setTimeout(() => autosize(custom, 0.25), 0);
}

// ---------------------------------------------------------------- memória / összefoglalás

async function llmOnce(messages, { max_tokens = 700, temperature = 0.3, extra = {} } = {}) {
  const body = { messages, stream: false, temperature, top_p: 0.9, min_p: 0.05, max_tokens, cache_prompt: false,
    chat_template_kwargs: { enable_thinking: false }, ...extra };
  const r = await api('POST', '/api/llm/chat', body);
  const msg = r && r.choices && r.choices[0] && r.choices[0].message;
  return String((msg && msg.content) || '').replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim();
}

function transcript(chat, c, msgs, maxChars) {
  let s = msgs.map((m) => `${m.role === 'user' ? userName(chat.lang) : c.name}: ${macros(msgText(m), c)}`).join('\n\n');
  if (maxChars && s.length > maxChars) s = '…' + s.slice(s.length - maxChars);
  return s;
}

async function summarize(chat, c, msgs, { full = false } = {}) {
  const L = LANGS[chat.lang] || LANGS.hu;
  const u = userName(chat.lang);
  const maxChars = Math.floor(ctxSize() * 0.55 * cpt(chat.lang));
  const prev = (chat.memory || '').trim();
  const task = full
    ? `Write an updated, complete story memory for an ongoing roleplay between ${c.name} and ${u}, merging the existing memory (if any) with the story below.`
    : `Summarize the following part of a roleplay story between ${c.name} and ${u}. Do not repeat what is already in the existing memory.`;
  const prompt = `${task}
Write in ${L.name}. Use short bullet points ("- ") covering key events, decisions, facts, names, places, items, relationships, promises, and how ${c.name} currently feels about ${u}. At most ${full ? 250 : 150} words. Output only the bullet points.
${prev ? `\nExisting memory:\n${prev}\n` : ''}
--- STORY ---
${transcript(chat, c, msgs, maxChars)}`;
  return llmOnce([
    { role: 'system', content: 'You are a precise assistant that writes concise story summaries.' },
    { role: 'user', content: prompt },
  ]);
}

async function autoMemory(chat, c) {
  const upTo = chat.memoryUpTo || 0;
  const target = chat.ctxStart || 0;
  if (target <= upTo + 1) return;
  try {
    const summary = await summarize(chat, c, chat.messages.slice(upTo, target));
    if (!summary) return;
    chat.memory = ((chat.memory || '').trim() + '\n' + summary).trim();
    chat.memoryUpTo = target;
    // ha a memória túl nagyra nő, tömörítjük
    if (estTokens(chat.memory, chat.lang) > ctxSize() * 0.12) {
      const L = LANGS[chat.lang] || LANGS.hu;
      const condensed = await llmOnce([
        { role: 'system', content: 'You are a precise assistant that writes concise story summaries.' },
        { role: 'user', content: `Condense this story memory into at most 250 words of bullet points in ${L.name}. Keep the most important facts, names, relationships and open threads. Output only the bullet points.\n\n${chat.memory}` },
      ]);
      if (condensed) chat.memory = condensed;
    }
    await saveChat(chat);
    toast(t('chat.memoryAuto'));
  } catch { /* nem kritikus */ }
}

function openMemory(chat) {
  const c = getChar(chat.characterId);
  const ta = h('textarea', { class: 'input', rows: 8, placeholder: t('chat.memoryPh'), value: chat.memory || '' });
  const total = chat.messages.length;
  const remembered = total - (chat.ctxStart || 0);
  const status = h('div', { class: 'hint' });
  const sumBtn = h('button', { class: 'btn ghost sm', onclick: async () => {
    sumBtn.disabled = true;
    status.replaceChildren(h('span', { class: 'spin' }), ' ', t('chat.memoryWorking'));
    try {
      const s = await summarize({ ...chat, memory: ta.value }, c, chat.messages, { full: true });
      if (s) { ta.value = s; autosize(ta, 0.5); }
      status.textContent = '';
    } catch (e) {
      status.textContent = friendlyError(e);
    } finally { sumBtn.disabled = false; }
  } }, icon('sparkles'), t('chat.memorySummarize'));
  const s = sheet({
    title: t('chat.memory'),
    body: h('div', { class: 'col gap' },
      h('p', { class: 'hint' }, t('chat.memoryHint')),
      ta,
      h('div', { class: 'row between wrap' }, sumBtn, status),
      total ? h('p', { class: 'hint' }, t('chat.memoryStats', { n: remembered, total })) : null),
    actions: [
      h('button', { class: 'btn ghost', onclick: () => s.close() }, t('common.cancel')),
      h('button', { class: 'btn primary', onclick: async () => {
        chat.memory = ta.value.trim();
        chat.memoryUpTo = Math.max(chat.memoryUpTo || 0, chat.ctxStart || 0);
        s.close();
        await saveChat(chat);
        toast(t('chat.memorySaved'));
      } }, t('common.save')),
    ],
  });
  setTimeout(() => autosize(ta, 0.5), 30);
  ta.addEventListener('input', () => autosize(ta, 0.5));
}

// ---------------------------------------------------------------- karakter generálása ötletből

async function generateCharacter(idea) {
  const uiLangName = UI_LANG === 'en' ? 'English' : 'Hungarian';
  const schema = {
    type: 'object',
    properties: {
      name: { type: 'string' }, emoji: { type: 'string' }, tagline: { type: 'string' },
      description: { type: 'string' }, scenario: { type: 'string' },
      greeting_hu: { type: 'string' }, greeting_en: { type: 'string' },
      tags: { type: 'array', items: { type: 'string' } },
    },
    required: ['name', 'emoji', 'tagline', 'description', 'scenario', 'greeting_hu', 'greeting_en', 'tags'],
  };
  const prompt = `Create an original, memorable roleplay character from this idea: "${idea}"

Return JSON with these fields:
- name: the character's name
- emoji: one fitting emoji
- tagline: one catchy sentence in ${uiLangName}
- description: personality, appearance, background, motivations, quirks and way of speaking, in ${uiLangName} (150–250 words)
- scenario: the starting situation where the character meets {{user}}, in ${uiLangName} (2–4 sentences)
- greeting_hu: the character's opening message in natural Hungarian, roleplay style: actions in *asterisks*, speech in „Hungarian quotes”, 60–150 words, addressing {{user}}
- greeting_en: the same opening message in natural English, actions in *asterisks*, speech in "quotes"
- tags: 3–5 short tags in ${uiLangName}`;
  const text = await llmOnce([
    { role: 'system', content: 'You are a creative writer who designs vivid characters for interactive fiction. You answer with JSON only.' },
    { role: 'user', content: prompt },
  ], { max_tokens: 2000, temperature: 0.9, extra: { response_format: { type: 'json_schema', json_schema: { name: 'character', schema } } } });
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new Error('JSON?');
  }
}

// =========================================================================== nézetek: beállítások

function viewSettings() {
  const st = S.settings;
  const sliderRefs = {};
  const presetBox = h('div', { class: 'chips' });
  const renderPresets = () => {
    presetBox.replaceChildren(...['precise', 'balanced', 'creative', 'wild'].map((p) => h('button', {
      class: 'chip' + (st.preset === p ? ' on' : ''), type: 'button',
      onclick: () => {
        st.preset = p;
        Object.assign(st.gen, PRESETS[p]);
        for (const [k, ref] of Object.entries(sliderRefs)) { ref.input.value = st.gen[k]; ref.val.textContent = ref.fmt(st.gen[k]); }
        renderPresets();
        saveSettings();
      },
    }, t('set.preset.' + p))));
    if (st.preset === 'custom') presetBox.append(h('span', { class: 'chip on ghost' }, t('set.preset.custom')));
  };
  renderPresets();

  const slider = ({ key, min, max, step, fmt, label, hint }) => {
    const val = h('span', { class: 'val' }, fmt(st.gen[key]));
    const input = h('input', { type: 'range', min, max, step, value: st.gen[key], oninput: (e) => {
      st.gen[key] = parseFloat(e.target.value);
      val.textContent = fmt(st.gen[key]);
      if (key !== 'max_tokens' && st.preset !== 'custom') { st.preset = 'custom'; renderPresets(); }
      saveSettings();
    } });
    sliderRefs[key] = { input, val, fmt };
    return h('div', { class: 'slider-row' },
      h('div', { class: 'slider-head' }, h('span', null, label || t('set.' + key)), val),
      input,
      h('div', { class: 'hint' }, hint || t('set.' + key + 'Hint')));
  };

  const nctx = S.status.n_ctx || 0;
  const ctxOptions = [0, 4096, 8192, 16384, 24576, 32768, 49152, 65536, 98304, 131072].filter((v) => v === 0 || !nctx || v <= nctx);
  const ctxSelect = h('select', { class: 'input', value: String(st.ctxSize || 0), onchange: (e) => { st.ctxSize = parseInt(e.target.value, 10) || 0; saveSettings(); } },
    ctxOptions.map((v) => h('option', { value: String(v) }, v === 0 ? `${t('set.ctxAuto')}${nctx ? ` (${nctx})` : ''}` : `${v} token`)));

  const phoneBox = h('div', { class: 'phone-box' }, h('span', { class: 'spin' }));
  api('GET', '/api/addresses').then((r) => {
    const remote = r.addresses.filter((a) => a.kind !== 'local');
    const local = r.addresses.find((a) => a.kind === 'local');
    const ng = r.ngrok || {};
    phoneBox.replaceChildren(...[
      ng.enabled && ng.state !== 'online' ? h('p', { class: 'hint warn' }, ng.state === 'starting' ? t('set.ngrokStarting') : t('set.ngrokError', { err: ng.error || ng.state })) : null,
      remote.length ? h('div', { class: 'qr-row' }, remote.map((a) => h('div', { class: 'qr-card' },
        h('img', { src: '/api/qr?text=' + encodeURIComponent(a.url), alt: 'QR', width: 168, height: 168 }),
        h('div', { class: 'qr-label' }, t('set.addr.' + a.kind)),
        h('button', { class: 'link mono', onclick: () => copyText(a.url) }, a.url)))) : h('p', { class: 'hint' }, t('set.phoneNone')),
      local ? h('p', { class: 'hint' }, `${t('set.addr.local')}: `, h('span', { class: 'mono' }, local.url)) : null,
      h('p', { class: 'hint' }, t('set.addToHome'))].filter(Boolean));
  }).catch(() => phoneBox.replaceChildren());

  const modelInfo = h('div', { class: 'model-info' }, statusDot(), h('span', null, statusText()),
    S.status.model ? h('span', { class: 'mono dim' }, S.status.model) : null);

  const page = h('div', { class: 'page' },
    topbar({ back: '#/', title: t('set.title') }),
    h('main', { class: 'container narrow settings' },
      accountSection(),
      S.status.user && S.status.user.admin ? usersSection() : null,
      h('section', { class: 'card' },
        h('h2', null, icon('user'), t('set.persona')),
        field(t('set.personaName'), h('input', { class: 'input', value: st.persona.name, placeholder: t('set.personaNamePh'),
          oninput: (e) => { st.persona.name = e.target.value; saveSettings(); } })),
        field(t('set.personaDesc'), h('textarea', { class: 'input', rows: 3, value: st.persona.description, placeholder: t('set.personaDescPh'),
          oninput: (e) => { st.persona.description = e.target.value; saveSettings(); } }))),

      h('section', { class: 'card' },
        h('h2', null, icon('book'), t('set.story')),
        field(t('set.defaultLang'), segmented([{ v: 'hu', label: 'Magyar', badge: 'HU' }, { v: 'en', label: 'English', badge: 'EN' }], st.defaultLang,
          (v) => { st.defaultLang = v; saveSettings(); })),
        field(t('set.length'), segmented(['short', 'medium', 'long'].map((v) => ({ v, label: t('set.len.' + v) })), st.length,
          (v) => { st.length = v; saveSettings(); })),
        field(t('set.custom'), h('textarea', { class: 'input', rows: 3, value: st.customPrompt, placeholder: t('set.customPh'),
          oninput: (e) => { st.customPrompt = e.target.value; saveSettings(); } })),
        h('div', { class: 'toggle-row' },
          h('div', null, h('div', null, t('set.autoMemory')), h('div', { class: 'hint' }, t('set.autoMemoryHint'))),
          toggle(st.autoMemory, (v) => { st.autoMemory = v; saveSettings(); }))),

      h('section', { class: 'card' },
        h('h2', null, icon('sparkles'), t('set.creativity')),
        presetBox,
        slider({ key: 'temperature', min: 0.1, max: 2, step: 0.05, fmt: (v) => v.toFixed(2), label: t('set.temperature'), hint: t('set.temperatureHint') }),
        h('details', { class: 'more-opts' },
          h('summary', null, t('set.advanced')),
          SLIDERS.map(slider),
          h('div', { class: 'toggle-row' },
            h('div', null, h('div', null, t('set.thinking')), h('div', { class: 'hint' }, t('set.thinkingHint'))),
            toggle(st.thinking, (v) => { st.thinking = v; saveSettings(); })),
          h('button', { class: 'btn ghost sm', onclick: () => {
            const d = defaultSettings();
            st.preset = d.preset; st.gen = d.gen; st.thinking = false;
            saveSettings();
            viewSettings();
          } }, icon('refresh'), t('set.reset')))),

      h('section', { class: 'card' },
        h('h2', null, icon('play'), t('set.model')),
        modelInfo,
        field(t('set.ctx'), ctxSelect, t('set.ctxHint', { n: nctx || '?' }))),

      h('section', { class: 'card' },
        h('h2', null, icon('phone'), t('set.phone')),
        h('p', { class: 'hint' }, t('set.phoneHint')),
        phoneBox),

      h('section', { class: 'card' },
        h('h2', null, icon('globe'), t('set.ui')),
        field(t('set.uiLang'), segmented([{ v: 'hu', label: 'Magyar' }, { v: 'en', label: 'English' }], UI_LANG,
          (v) => { UI_LANG = v; store.set('uiLang', v); applyUiPrefs(); viewSettings(); })),
        field(t('set.fontSize'), segmented(['s', 'm', 'l'].map((v) => ({ v, label: t('set.font.' + v) })), store.get('fontSize', 'm'),
          (v) => { store.set('fontSize', v); applyUiPrefs(); })),
        h('div', { class: 'toggle-row' },
          h('div', null, h('div', null, t('set.enterSends')), h('div', { class: 'hint' }, t('set.enterSendsHint'))),
          toggle(store.get('enterSends', !isTouch), (v) => store.set('enterSends', v)))),

      h('p', { class: 'about' }, t('set.about', { v: S.status.version || '' }))));
  mount(page, 'settings');
  page.querySelectorAll('textarea').forEach((ta) => { autosize(ta, 0.4); ta.addEventListener('input', () => autosize(ta, 0.4)); });
}

function accountSection() {
  const u = S.status.user || {};
  return h('section', { class: 'card' },
    h('h2', null, icon('lock'), t('acc.title')),
    h('div', { class: 'acc-row' },
      avatarEl({ name: u.name || '?' }, 'sm'),
      h('div', { class: 'grow' },
        h('div', { class: 'acc-name' }, u.name || '', u.admin ? h('span', { class: 'badge' }, t('acc.admin')) : null),
        h('div', { class: 'hint' }, t('acc.encrypted')))),
    h('div', { class: 'row wrap acc-actions' },
      h('button', { class: 'btn ghost sm', onclick: changePasswordSheet }, icon('key'), t('acc.changePw')),
      h('button', { class: 'btn ghost sm', onclick: devicesSheet }, icon('phone'), t('acc.devices')),
      h('button', { class: 'btn ghost sm', onclick: logout }, icon('logout'), t('set.logout'))));
}

function changePasswordSheet() {
  const old = h('input', { class: 'input', type: 'password', autocomplete: 'current-password', placeholder: t('acc.oldPw') });
  const pw = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', placeholder: t('acc.newPw') });
  const pw2 = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', placeholder: t('acc.newPw2') });
  const err = h('div', { class: 'hint err' });
  const save = async () => {
    err.textContent = '';
    if (pw.value !== pw2.value) { err.textContent = t('err.mismatch'); return; }
    try {
      await api('POST', '/api/account/password', { old: old.value, new: pw.value });
      s.close();
      toast(t('acc.pwChanged'));
    } catch (e) { err.textContent = authErrText(e); }
  };
  const s = sheet({
    title: t('acc.changePw'),
    body: h('form', { class: 'col gap', onsubmit: (e) => { e.preventDefault(); save(); } }, old, pw, pw2,
      h('p', { class: 'hint' }, t('acc.pwHint')), err, h('button', { type: 'submit', hidden: true })),
    actions: [h('button', { class: 'btn ghost', onclick: () => s.close() }, t('common.cancel')),
      h('button', { class: 'btn primary', onclick: save }, t('common.save'))],
  });
  setTimeout(() => old.focus(), 60);
}

function deviceName(agent) {
  const a = agent || '';
  const os = /iPhone|iPad/.test(a) ? 'iPhone/iPad' : /Android/.test(a) ? 'Android' : /Windows/.test(a) ? 'Windows' : /Mac OS/.test(a) ? 'Mac' : /Linux/.test(a) ? 'Linux' : '';
  const br = /Edg\//.test(a) ? 'Edge' : /SamsungBrowser/.test(a) ? 'Samsung Internet' : /Firefox\//.test(a) ? 'Firefox' : /Chrome\//.test(a) ? 'Chrome' : /Safari\//.test(a) ? 'Safari' : '';
  return [br, os].filter(Boolean).join(' · ') || t('acc.unknownDevice');
}

async function devicesSheet() {
  const list = h('div', { class: 'dev-list' }, h('span', { class: 'spin' }));
  const render = async () => {
    try {
      const rows = await api('GET', '/api/account/sessions');
      list.replaceChildren(...rows.map((d) => h('div', { class: 'dev-row' },
        icon(/iPhone|Android|Mobile/.test(d.agent) ? 'phone' : 'globe'),
        h('div', { class: 'grow' },
          h('div', null, deviceName(d.agent), d.current ? h('span', { class: 'badge' }, t('acc.thisDevice')) : null),
          h('div', { class: 'hint' }, `${ago(d.seen * 1000)}${d.ip ? ' · ' + d.ip : ''}`)),
        d.current ? null : iconBtn('x', async () => { await api('DELETE', '/api/account/sessions/' + d.id); render(); }, t('acc.revoke')))));
    } catch (e) { list.replaceChildren(h('p', { class: 'hint err' }, authErrText(e))); }
  };
  render();
  sheet({
    title: t('acc.devices'),
    body: list,
    actions: [h('button', { class: 'btn ghost', onclick: async () => {
      const r = await api('DELETE', '/api/account/sessions');
      toast(t('acc.loggedOutOthers', { n: r.ended }));
      render();
    } }, icon('logout'), t('acc.logoutOthers'))],
  });
}

function usersSection() {
  const box = h('div', { class: 'user-list' }, h('span', { class: 'spin' }));
  const me = S.status.user || {};
  const render = async () => {
    try {
      const users = await api('GET', '/api/users');
      box.replaceChildren(...users.map((u) => h('div', { class: 'user-row' },
        avatarEl({ name: u.name }, 'sm'),
        h('div', { class: 'grow' },
          h('div', null, u.name, u.admin ? h('span', { class: 'badge' }, t('acc.admin')) : null, u.id === me.id ? h('span', { class: 'dim' }, ' · ' + t('users.you')) : null),
          h('div', { class: 'hint' }, u.lastSeen ? t('users.lastSeen', { ago: ago(u.lastSeen * 1000) }) : t('users.never'))),
        u.id === me.id ? null : iconBtn('more', () => actionSheet(u.name, [
          { icon: 'key', label: u.admin ? t('users.unmakeAdmin') : t('users.makeAdminShort'), onClick: async () => {
            try { await api('PUT', '/api/users/' + u.id, { admin: !u.admin }); render(); } catch (e) { toast(authErrText(e), 'err'); }
          } },
          { icon: 'trash', label: t('users.delete'), danger: true, onClick: async () => {
            if (!(await confirmDialog(t('users.deleteConfirm', { name: u.name }), { ok: t('common.delete'), danger: true }))) return;
            try { await api('DELETE', '/api/users/' + u.id); toast(t('users.deleted', { name: u.name })); render(); } catch (e) { toast(authErrText(e), 'err'); }
          } },
        ]), t('common.more')))));
    } catch (e) { box.replaceChildren(h('p', { class: 'hint err' }, authErrText(e))); }
  };
  render();
  return h('section', { class: 'card' },
    h('h2', null, icon('users'), t('users.title')),
    h('p', { class: 'hint' }, t('users.hint')),
    box,
    h('button', { class: 'btn ghost sm', onclick: () => addUserSheet(render) }, icon('plus'), t('users.add')),
    h('p', { class: 'hint' }, t('users.forgotHint')));
}

function addUserSheet(onDone) {
  const name = h('input', { class: 'input', autocomplete: 'off', autocapitalize: 'none', placeholder: t('login.name') });
  const pw = h('input', { class: 'input', type: 'text', autocomplete: 'off', placeholder: t('login.password'), value: genPassword() });
  let admin = false;
  const err = h('div', { class: 'hint err' });
  const save = async () => {
    err.textContent = '';
    try {
      const u = await api('POST', '/api/users', { name: name.value.trim(), password: pw.value, admin });
      s.close();
      toast(t('users.added', { name: u.name }));
      onDone();
    } catch (e) { err.textContent = authErrText(e); }
  };
  const s = sheet({
    title: t('users.add'),
    body: h('div', { class: 'col gap' },
      field(t('login.name'), name),
      field(t('users.initialPw'), h('div', { class: 'row' }, pw, iconBtn('refresh', () => { pw.value = genPassword(); }, t('users.genPw')), iconBtn('copy', () => copyText(pw.value), t('msg.copy'))), t('users.initialPwHint')),
      h('div', { class: 'toggle-row' }, h('div', null, t('users.makeAdmin')), toggle(false, (v) => { admin = v; })),
      err),
    actions: [h('button', { class: 'btn ghost', onclick: () => s.close() }, t('common.cancel')),
      h('button', { class: 'btn primary', onclick: save }, icon('plus'), t('users.addBtn'))],
  });
  setTimeout(() => name.focus(), 60);
}

function genPassword() {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint32Array(12));
  const p = Array.from(r, (x) => abc[x % abc.length]).join('');
  return `${p.slice(0, 4)}-${p.slice(4, 8)}-${p.slice(8)}`;
}

// =========================================================================== importálás / exportálás

function blobToDataURL(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
}

async function imageToAvatar(blob, size = 384) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const w = img.naturalWidth, hh = img.naturalHeight, s = Math.min(w, hh);
    const sx = (w - s) / 2;
    const sy = hh > w ? (hh - s) * 0.15 : (hh - s) / 2; // álló képnél inkább a felső rész (arc)
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, s, s, 0, 0, size, size);
    return cv.toDataURL('image/jpeg', 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const latin1 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return s; };
const b64ToUtf8 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.trim()), (ch) => ch.charCodeAt(0)));
const utf8ToB64 = (str) => { const u8 = new TextEncoder().encode(str); return btoa(latin1(u8)); };

function pngTextChunks(bytes) {
  const out = {};
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 8;
  while (p + 12 <= bytes.length) {
    const len = dv.getUint32(p);
    const type = latin1(bytes.subarray(p + 4, p + 8));
    if (type === 'tEXt') {
      const data = bytes.subarray(p + 8, p + 8 + len);
      const z = data.indexOf(0);
      if (z > 0) out[latin1(data.subarray(0, z))] = latin1(data.subarray(z + 1));
    }
    if (type === 'IEND') break;
    p += 12 + len;
  }
  return out;
}

const CRC_TABLE = (() => { const tbl = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; tbl[n] = c >>> 0; } return tbl; })();
function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

function pngWithText(pngBytes, key, text) {
  const enc = new TextEncoder();
  const payload = new Uint8Array([...enc.encode(key), 0, ...Uint8Array.from(text, (ch) => ch.charCodeAt(0))]);
  const chunk = new Uint8Array(12 + payload.length);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, payload.length);
  chunk.set(enc.encode('tEXt'), 4);
  chunk.set(payload, 8);
  dv.setUint32(8 + payload.length, crc32(chunk.subarray(4, 8 + payload.length)));
  const iend = pngBytes.length - 12; // az IEND chunk elé szúrjuk be
  const out = new Uint8Array(pngBytes.length + chunk.length);
  out.set(pngBytes.subarray(0, iend), 0);
  out.set(chunk, iend);
  out.set(pngBytes.subarray(iend), iend + chunk.length);
  return out;
}

function looksHungarian(s) {
  if (!s) return false;
  if (/[őűŐŰ]/.test(s)) return true;
  const letters = (s.match(/\p{L}/gu) || []).length || 1;
  const acc = (s.match(/[áéíóöúüÁÉÍÓÖÚÜ]/g) || []).length;
  return acc / letters > 0.03;
}

function cardToChar(card) {
  const d = card && card.data && typeof card.data === 'object' && (card.spec || card.data.name) ? card.data : card;
  if (!d || !d.name) throw new Error('not a character card');
  const ext = (d.extensions && d.extensions.meselo) || {};
  let greetings = ext.greetings, altGreetings = ext.altGreetings;
  if (!greetings) {
    const first = d.first_mes || '';
    const hu = looksHungarian(first);
    greetings = { hu: hu ? first : '', en: hu ? '' : first };
    const alts = (d.alternate_greetings || []).filter(Boolean);
    altGreetings = { hu: hu ? alts : [], en: hu ? [] : alts };
  }
  const description = ext.greetings ? (d.description || '') : [d.description, d.personality ? `Personality: ${d.personality}` : ''].filter(Boolean).join('\n\n');
  const notes = String(d.creator_notes || '').split('\n').map((x) => x.trim()).find(Boolean) || '';
  return {
    name: String(d.name).trim(),
    tagline: ext.tagline ?? notes.slice(0, 140),
    description,
    scenario: d.scenario || '',
    greetings: { hu: greetings.hu || '', en: greetings.en || '' },
    altGreetings: altGreetings || { hu: [], en: [] },
    examples: d.mes_example || '',
    tags: Array.isArray(d.tags) ? d.tags.slice(0, 8) : [],
    emoji: ext.emoji || '',
    avatar: '',
  };
}

function charToCard(c) {
  return {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    data: {
      name: c.name,
      description: c.description || '',
      personality: '',
      scenario: c.scenario || '',
      first_mes: (c.greetings && (c.greetings.en || c.greetings.hu)) || '',
      mes_example: c.examples || '',
      creator_notes: c.tagline || '',
      system_prompt: '',
      post_history_instructions: '',
      alternate_greetings: (c.altGreetings && c.altGreetings.en) || [],
      tags: c.tags || [],
      creator: '',
      character_version: '',
      extensions: { meselo: { greetings: c.greetings || {}, altGreetings: c.altGreetings || {}, tagline: c.tagline || '', emoji: c.emoji || '' } },
    },
  };
}

async function exportChar(c) {
  const card = charToCard(c);
  const json = JSON.stringify(card, null, 2);
  const base = (c.name || 'karakter').replace(/[\\/:*?"<>|]+/g, '_');
  if (c.avatar) {
    try {
      const blob = await (await xfetch(c.avatar)).blob();
      const url = URL.createObjectURL(blob);
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const cv = document.createElement('canvas');
      cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      cv.getContext('2d').drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      const png = new Uint8Array(await (await new Promise((res) => cv.toBlob(res, 'image/png'))).arrayBuffer());
      download(new Blob([pngWithText(png, 'chara', utf8ToB64(json))], { type: 'image/png' }), base + '.png');
      return;
    } catch { /* JSON-ra esünk vissza */ }
  }
  download(json, base + '.json', 'application/json');
}

async function importFiles(files) {
  let n = 0;
  for (const f of files) {
    try {
      let card, avatar = '';
      if (f.type === 'image/png' || /\.png$/i.test(f.name)) {
        const chunks = pngTextChunks(new Uint8Array(await f.arrayBuffer()));
        const raw = chunks.ccv3 || chunks.chara;
        if (!raw) throw new Error('no card data');
        card = JSON.parse(b64ToUtf8(raw));
        avatar = await imageToAvatar(f);
      } else {
        card = JSON.parse(await f.text());
      }
      const c = cardToChar(card);
      c.avatar = avatar;
      const saved = await api('PUT', '/api/characters/' + uid(), c);
      S.chars.push(saved);
      n++;
    } catch (e) {
      if (e.status === 401) return;
      toast(t('import.bad', { name: f.name }), 'err');
    }
  }
  if (n) { toast(t('import.ok', { n })); route(); }
}

// =========================================================================== belépés, üdvözlés, indulás

function authErrText(e) {
  const code = (e && e.data && e.data.error) || (e && e.message) || '';
  if (code === 'too_many') return t('login.tooMany', { m: Math.max(1, Math.ceil(((e.data && e.data.wait) || 60) / 60)) });
  const key = 'err.' + code;
  const txt = t(key);
  return txt !== key ? txt : (e && e.status === 0 ? t('err.offline') : String(code || t('err.offline')));
}

/** Közös váz a belépés / első indítás képernyőhöz. */
function authCard(title, kids, onsubmit) {
  return h('div', { class: 'login' },
    h('form', { class: 'card login-card', onsubmit, autocomplete: 'on' },
      h('div', { class: 'logo big' }, '✦'),
      h('h1', null, title),
      kids));
}

function showLogin() {
  if ($('#app').dataset.view === 'login') return;
  document.querySelectorAll('.sheet-back').forEach((x) => x.remove());
  const name = h('input', { class: 'input', name: 'username', placeholder: t('login.name'), autocomplete: 'username', autocapitalize: 'none', value: store.get('lastUser', '') });
  const pw = h('input', { class: 'input', type: 'password', name: 'password', placeholder: t('login.password'), autocomplete: 'current-password' });
  const err = h('div', { class: 'hint err' });
  const btn = h('button', { class: 'btn primary big', type: 'submit' }, t('login.btn'));
  const submit = async (e) => {
    e.preventDefault();
    if (!name.value.trim() || !pw.value) return;
    btn.disabled = true;
    err.textContent = '';
    try {
      await api('POST', '/api/login', { name: name.value.trim(), password: pw.value });
      store.set('lastUser', name.value.trim());
      init();
    } catch (ex) {
      err.textContent = ex.data && ex.data.error === 'bad_login' ? t('login.bad') : authErrText(ex);
      pw.select();
    } finally { btn.disabled = false; }
  };
  mount(authCard('Mesélő', [name, pw, err, btn], submit), 'login');
  setTimeout(() => (name.value ? pw : name).focus(), 50);
}

function showSetup(st, code) {
  const codeIn = h('input', { class: 'input mono', placeholder: 'XXXX-XXXX', value: code || '', autocomplete: 'off', autocapitalize: 'characters' });
  const name = h('input', { class: 'input', name: 'username', placeholder: t('login.name'), autocomplete: 'username', autocapitalize: 'none' });
  const pw = h('input', { class: 'input', type: 'password', name: 'new-password', placeholder: t('login.password'), autocomplete: 'new-password' });
  const pw2 = h('input', { class: 'input', type: 'password', placeholder: t('setup.password2'), autocomplete: 'new-password' });
  const err = h('div', { class: 'hint err' });
  const btn = h('button', { class: 'btn primary big', type: 'submit' }, t('setup.btn'));
  const submit = async (e) => {
    e.preventDefault();
    err.textContent = '';
    if (pw.value !== pw2.value) { err.textContent = t('err.mismatch'); return; }
    btn.disabled = true;
    try {
      const r = await api('POST', '/api/setup', { code: codeIn.value, name: name.value.trim(), password: pw.value });
      store.set('lastUser', name.value.trim());
      if (r && r.migrated) toast(t('setup.migrated', { c: r.migrated.characters, n: r.migrated.chats }));
      init();
    } catch (ex) {
      if (ex.data && ex.data.error === 'already_set_up') return init();
      err.textContent = authErrText(ex);
    } finally { btn.disabled = false; }
  };
  mount(authCard(t('setup.title'), [
    h('p', { class: 'hint' }, t('setup.text')),
    code ? null : field(t('setup.code'), codeIn, t('setup.codeHint')),
    name, pw, pw2,
    st.legacy ? h('p', { class: 'hint' }, t('setup.legacy')) : null,
    h('p', { class: 'hint warn' }, icon('lock'), ' ', t('setup.warn')),
    err, btn].filter(Boolean), submit), 'login');
  setTimeout(() => (code ? name : codeIn).focus(), 50);
}

async function logout() {
  $('#app').dataset.view = 'login'; // a még futó kérések 401-es válasza ne nyisson belépő képernyőt
  try { await api('POST', '/api/logout'); } catch { /* offline */ }
  // A piszkozatok ne maradjanak a böngészőben a következő felhasználónak.
  try { Object.keys(localStorage).filter((k) => k.startsWith('meselo.draft.')).forEach((k) => localStorage.removeItem(k)); } catch { /* */ }
  history.replaceState(null, '', location.pathname); // hashchange nélkül, hogy ne villanjon fel semmi
  location.reload();
}

function showWelcome() {
  const st = S.settings;
  const name = h('input', { class: 'input', placeholder: t('set.personaNamePh'), value: st.persona.name });
  const s = sheet({
    title: t('welcome.title'),
    cls: 'welcome',
    body: h('div', { class: 'col gap' },
      h('p', null, t('welcome.text')),
      field(t('welcome.name'), name),
      field(t('welcome.lang'), segmented([{ v: 'hu', label: 'Magyar', badge: 'HU' }, { v: 'en', label: 'English', badge: 'EN' }], st.defaultLang, (v) => { st.defaultLang = v; })),
      field(t('set.uiLang'), segmented([{ v: 'hu', label: 'Magyar' }, { v: 'en', label: 'English' }], UI_LANG, (v) => { UI_LANG = v; store.set('uiLang', v); applyUiPrefs(); }))),
    actions: [h('button', { class: 'btn primary big', onclick: () => s.close() }, t('welcome.start'))],
    onClose: () => {
      st.persona.name = name.value.trim();
      st.onboarded = true;
      saveSettings();
      route();
    },
  });
  setTimeout(() => name.focus(), 80);
}

async function loadAll() {
  const [chars, chats, settings] = await Promise.all([api('GET', '/api/characters'), api('GET', '/api/chats'), api('GET', '/api/settings')]);
  S.chars = chars || [];
  S.chats = chats || [];
  S.settings = mergeSettings(settings);
}

async function init() {
  applyUiPrefs();
  try {
    const st = await (await xfetch('/api/status', { cache: 'no-store' })).json();
    S.status = st;
    const m = (location.hash || '').match(/^#setup=([\w-]+)/);
    if (m) history.replaceState(null, '', location.pathname + '#/');
    if (!st.authed) return st.setup ? showSetup(st, m ? m[1] : '') : showLogin();
    await loadAll();
  } catch (e) {
    if (e.status === 401) return;
    S.offline = true;
    mount(h('div', { class: 'login' }, h('div', { class: 'card login-card' }, h('div', { class: 'logo big' }, '✦'),
      h('h1', null, t('offline.title')), h('p', { class: 'hint' }, t('offline.text')),
      h('div', { class: 'row', style: 'justify-content:center' }, h('span', { class: 'spin' }), h('span', { class: 'hint' }, t('offline.waiting'))),
      h('button', { class: 'btn primary', onclick: () => location.reload() }, t('common.retry')))), 'offline');
    // Amint a gépen elindul a Mesélő, magától újracsatlakozunk.
    clearTimeout(S.retryTimer);
    S.retryTimer = setTimeout(() => { if ($('#app').dataset.view === 'offline') init(); }, 5000);
    return;
  }
  S.hist = [];
  route();
  pollStatus();
  if (!S.settings.onboarded) showWelcome();
}

window.addEventListener('hashchange', () => { if (S.settings && $('#app').dataset.view !== 'login') route(); });

// Ha a telefonon visszatérsz az apphoz: friss adatok (pl. ha közben a gépen írtál).
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !S.settings || $('#app').dataset.view === 'login') return;
  pollStatus();
  const view = $('#app').dataset.view;
  try {
    if (view === 'chat' && S.chat && !S.gen) {
      const fresh = await api('GET', '/api/chats/' + S.chat.id);
      if ((fresh.rev || 0) > (S.chat.rev || 0)) {
        replaceChat(S.chat, fresh);
        renderMessages();
        scrollBottom(true);
      }
    } else if (view === 'home' || view === 'char') {
      await loadAll();
      route();
    }
  } catch { /* offline */ }
});

// Telefonos billentyűzet: a látható terület magasságához igazítjuk a csevegőt.
if (window.visualViewport) {
  const setVh = () => {
    document.documentElement.style.setProperty('--vvh', window.visualViewport.height + 'px');
    if ($('#app').dataset.view === 'chat' && S.follow) scrollBottom(true); // pl. kinyílt a billentyűzet
  };
  window.visualViewport.addEventListener('resize', setVh);
  setVh();
}

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* nem baj */ });
}

init();
