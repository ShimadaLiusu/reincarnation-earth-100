import { animalScene } from './animal-scenes.js';
import { createGame, beginLife, nextEvent, resolveEvent, advanceTime, togglePause } from './engine.js';
import { loadGame, saveGame, normalizeSave } from './storage.js';
import { loadProfile, saveProfile } from './profile.js';
import { PROFILE_KEY, TIME_CONFIG } from './config.js';
import { renderApp, collectionMarkup, helpMarkup, confirmationMarkup, escapeHTML, clockView } from './ui.js';
import { icon } from './icons.js';
import { createClock } from './clock.js';
import { isLifeActive } from './lifetime.js';
import { combineCatalog, collectionCount } from './catalog.js';

const app = document.querySelector('#app');
const collectionDialog = document.querySelector('#collection');
const helpDialog = document.querySelector('#help');
const notice = document.querySelector('#notice');
let state, species, events, storage, profile = null, busy = false, pendingImport = null, noticeTimer;
const filters = { category: '', search: '', unlocked: false, selected: null };
let saveElapsedMs = 0, saveWarningShown = false;

function persist() {
  saveElapsedMs = 0;
  if (saveGame(storage, state)) saveWarningShown = false;
  else if (!saveWarningShown) {
    saveWarningShown = true;
    notify('浏览器未能保存档案。当前仍可游玩，建议从指南中导出存档。');
  }
}

function updateTimeUI() {
  const view = clockView(state);
  for (const [selector, text] of [['[data-clock-age]', view.age], ['[data-clock-stage]', view.stage],
    ['[data-clock-status]', view.status], ['[data-event-countdown]', view.countdown], ['[data-decision-countdown]', view.decisionCountdown]]) {
    const element = app.querySelector(selector);
    if (element && element.textContent !== text) element.textContent = text;
  }
  const scene = app.querySelector('.species-animation');
  if (scene && scene.dataset.animationStage !== view.stage) {
    scene.outerHTML = animalScene(state.life.speciesId, view.stage, state.life.paused);
    syncSceneMotion();
  }
  const progress = app.querySelector('[data-clock-progress]');
  if (progress) { progress.value = view.progress; progress.textContent = `${view.progress.toFixed(1)}%`; }
}

const gameClock = createClock({
  canRun: () => !busy && !document.hidden && !collectionDialog.open && !helpDialog.open && isLifeActive(state) && !state.life.paused,
  onTick: elapsedMs => {
    const next = advanceTime(state, elapsedMs, Math.random, species, events);
    if (next === state) return;
    if (next.phase !== state.phase) commit(next);
    else {
      state = next;
      updateTimeUI(); // 保留按钮、输入框及焦点，不每帧重建页面。
      saveElapsedMs += elapsedMs;
      if (saveElapsedMs >= TIME_CONFIG.SAVE_INTERVAL_MS) persist();
    }
  }
});

function notify(message) {
  notice.textContent = message;
  notice.classList.add('visible');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => notice.classList.remove('visible'), 6000);
  noticeTimer.unref?.();
}

function syncSceneMotion() {
  const paused = Boolean(state?.life?.paused || document.hidden || collectionDialog.open || helpDialog.open);
  app.querySelectorAll('.species-animation').forEach(scene => scene.classList.toggle('is-paused', paused));
}

function render(focus = false) {
  app.innerHTML = renderApp(state, species, events, profile);
  syncSceneMotion();
  app.querySelectorAll('img').forEach(img => img.addEventListener('error', () => {
    const fallback = document.createElement('div');
    fallback.className = 'photo-fallback';
    fallback.textContent = '照片暂不可用 · 生命档案仍在';
    img.replaceWith(fallback);
  }, { once: true }));
  const eventDialog = app.querySelector('#life-event');
  if (eventDialog) {
    eventDialog.addEventListener('cancel', event => event.preventDefault());
    eventDialog.showModal();
  }
  if (focus && !eventDialog) {
    const heading = app.querySelector('main h1');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
  }
}

function commit(next, focus = true) {
  if (next === state) return;
  state = next;
  persist();
  gameClock.reset();
  render(focus);
}

function openDialog(dialog) {
  if (!dialog.open) dialog.showModal();
  syncSceneMotion();
  gameClock.reset();
}
function closeDialogs() {
  collectionDialog.close();
  helpDialog.close();
  syncSceneMotion();
  gameClock.reset();
}
function renderCollection() {
  collectionDialog.innerHTML = collectionMarkup(state, species, filters);
}

async function draw() {
  if (busy || !['home', 'reception'].includes(state.phase)) return;
  busy = true;
  try {
    const next = beginLife(state, species);
    if (next === state) return;
    // 先落盘身份，再做纯表现动画，刷新不能重抽。
    state = next;
    if (!saveGame(storage, state)) notify('暂时无法保存，请在指南中导出档案备份。');
    app.innerHTML = `<main class="drawing-screen" aria-live="polite"><div class="draw-orbit">${icon('leaf')}</div><span class="eyebrow">投胎事务所正在为你办理</span><h1>一段新的生命，正在靠近。</h1><p>把上一世轻轻放下，把这一世好好接住。</p></main>`;
    await new Promise(resolve => { const t = setTimeout(resolve, matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 1350); t.unref?.(); });
    render(true);
  } finally { busy = false; }
}

document.addEventListener('click', async event => {
  const target = event.target.closest('[data-action]');
  if (!target || busy) return;
  const action = target.dataset.action;
  try {
    gameClock.flush();
    if (action === 'draw') await draw();
    else if (action === 'next') commit(nextEvent(state, species, events));
    else if (action === 'pause') commit(togglePause(state), false);
    else if (action === 'choose') {
      const current = events.find(ev => ev.id === state.life?.eventId);
      if (current && target.dataset.event === current.id) commit(resolveEvent(state, current, target.dataset.choice, species, events));
    } else if (action === 'collection') { renderCollection(); openDialog(collectionDialog); }
    else if (action === 'help') { helpDialog.innerHTML = helpMarkup(); openDialog(helpDialog); }
    else if (action === 'close-modal') closeDialogs();
    else if (action === 'filter') { filters.category = target.dataset.category; filters.selected = null; renderCollection(); collectionDialog.querySelector(`[data-category="${filters.category}"]`)?.focus(); }
    else if (action === 'species-detail') { filters.selected = target.dataset.id; renderCollection(); collectionDialog.querySelector('[data-action="clear-detail"]')?.focus(); }
    else if (action === 'clear-detail') { const id = filters.selected; filters.selected = null; renderCollection(); collectionDialog.querySelector(`[data-id="${id}"]`)?.focus(); }
    else if (action === 'restart-prompt') {
      closeDialogs();
      helpDialog.innerHTML = confirmationMarkup('开启新的十世挑战？', '本轮进度、阴德与记忆将归零。局外生物质和已收集的生命图鉴会保留。', 'restart', '开启新挑战');
      openDialog(helpDialog);
    } else if (action === 'restart') { closeDialogs(); commit(createGame(state.collection)); }
    else if (action === 'export') {
      const blob = new Blob([JSON.stringify(state, null, 2)], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = `earth100-save-${new Date().toISOString().slice(0,10)}.json`; link.click();
      const timer = setTimeout(() => URL.revokeObjectURL(url), 1000); timer.unref?.();
      notify('轮回存档已导出；生物质仍保存在本浏览器中。');
    } else if (action === 'confirm-import' && pendingImport) {
      const imported = pendingImport; pendingImport = null; closeDialogs(); commit(imported); notify('档案已恢复，欢迎回来。');
    }
  } catch (error) { console.error(error); notify('办理时遇到问题，你的当前进度仍在。请重试或导出档案。'); render(); }
});

function updateSearch(event) {
  if (event.target.id !== 'species-search' || event.isComposing) return;
  filters.search = event.target.value;
  filters.selected = null;
  // 保留输入节点，避免打断中文输入法组合或移动正在编辑的光标。
  const template = document.createElement('template');
  template.innerHTML = collectionMarkup(state, species, filters);
  collectionDialog.querySelector('.collection-detail')?.remove();
  collectionDialog.querySelector('.collection-grid').replaceWith(template.content.querySelector('.collection-grid'));
}
document.addEventListener('input', updateSearch);
document.addEventListener('compositionend', updateSearch);
document.addEventListener('change', async event => {
  if (event.target.id === 'unlocked-only') { filters.unlocked = event.target.checked; renderCollection(); collectionDialog.querySelector('#unlocked-only').focus(); }
  if (event.target.id === 'import-save') {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw new Error('文件过大');
      const parsed = normalizeSave(JSON.parse(await file.text()), species, events);
      if (!parsed) throw new Error('存档格式不匹配');
      pendingImport = parsed;
      helpDialog.innerHTML = confirmationMarkup('恢复这份档案？', `这份存档处于第 ${parsed.generation} 世，已收集 ${collectionCount(parsed, species)} 种当前名录生命（另保留旧版相遇记录）。恢复将替换本轮进度和图鉴，不改变本浏览器的生物质。`, 'confirm-import', '恢复档案');
    } catch { notify('无法导入：请选择此游戏导出的完整 JSON 存档。'); event.target.value = ''; }
  }
});
for (const dialog of [collectionDialog, helpDialog]) {
  dialog.addEventListener('close', () => { gameClock.reset(); syncSceneMotion(); });
  dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close(); } });
}

document.addEventListener('visibilitychange', () => {
  syncSceneMotion();
  gameClock.reset();
  if (state && document.hidden) persist();
});
window.addEventListener('pagehide', () => {
  gameClock.flush();
  if (state) persist();
  gameClock.stop();
});
window.addEventListener('pageshow', () => { if (state) { gameClock.reset(); gameClock.start(); } });

window.addEventListener('storage', event => {
  if (event.key !== PROFILE_KEY && event.key !== null) return;
  const loaded = loadProfile(storage);
  profile = loaded.profile;
  if (!busy) render();
  if (loaded.error) notify(loaded.error);
});

async function boot() {
  try {
    const [currentSpecies, eventLibrary, retiredSpecies] = await Promise.all(['species', 'events', 'retired-species'].map(async name => {
      const response = await fetch(new URL(`../data/${name}.json`, import.meta.url));
      if (!response.ok) throw new Error(`无法读取 ${name} 数据`);
      return response.json();
    }));
    species = combineCatalog(currentSpecies, retiredSpecies);
    events = eventLibrary;
    try { storage = window.localStorage; } catch { storage = null; }
    const loaded = loadGame(storage, species, events);
    state = loaded.state || createGame();
    const account = loadProfile(storage);
    profile = account.profile;
    const profileSaved = !account.fresh || saveProfile(storage, profile);
    const migrationSaved = !loaded.migrated || saveGame(storage, state);
    render();
    gameClock.start();
    const messages = [loaded.error, loaded.message, account.error,
      !profileSaved && '生物质档案暂时无法保存，请检查浏览器存储。',
      !migrationSaved && '旧存档已读取，升级后的进度暂时无法保存。'].filter(Boolean);
    if (messages.length) notify(messages.join(' '));
  } catch (error) {
    app.innerHTML = `<main class="loading"><h1>事务所暂时没有打开</h1><p>${escapeHTML(error.message)}</p><p>请在项目目录运行 npm run dev，通过本地网址访问。</p><button class="button primary" onclick="location.reload()">重新尝试</button></main>`;
  }
}
boot();
