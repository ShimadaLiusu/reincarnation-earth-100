import { TIME_CONFIG, SAVE_KEY, SAVE_VERSION, LEGACY_SAVE_KEY, PREVIOUS_SAVE_KEY, MAX_LIVES } from './config.js';
import { createGame } from './engine.js';
import { createLifeClock } from './lifetime.js';

export function validSave(state, species, events) {
  if (!state || state.version !== SAVE_VERSION) return false;
  const ids = new Set(species.map(s => s.id));
  const eventIds = new Set(events.map(e => e.id));
  if (!['home', 'reveal', 'living', 'event', 'outcome', 'reception', 'ending'].includes(state.phase)) return false;
  if (!Number.isInteger(state.generation) || state.generation < 0 || !Number.isFinite(state.karma) || state.karma < 0) return false;
  if (typeof state.won !== 'boolean' || 'exploring' in state) return false;
  if (state.won && state.phase !== 'ending') return false;
  if (!Array.isArray(state.collection) || !state.collection.every(id => ids.has(id)) || new Set(state.collection).size !== state.collection.length) return false;
  if (!Array.isArray(state.history) || !state.history.every((h, i) => h && h.generation === i + 1 && ids.has(h.speciesId) && Number.isFinite(h.karma) && Number.isInteger(h.steps) && h.steps >= 0 && h.steps <= 10 && typeof h.cause === 'string')) return false;
  if (state.memory && (typeof state.memory.text !== 'string' || typeof state.memory.hazard !== 'string' || !ids.has(state.memory.source))) return false;
  if (state.phase === 'home') return state.generation === 0 && state.life === null && state.history.length === 0 && state.karma === 0 && state.memory === null;
  if (state.generation < 1 || state.generation > MAX_LIVES) return false;
  if (state.phase === 'reception' && state.generation === MAX_LIVES) return false;
  if (state.phase === 'ending' && !state.won && state.generation !== MAX_LIVES) return false;
  const life = state.life;
  if (!life || !ids.has(life.speciesId) || !Number.isInteger(life.step) || life.step < 0 || life.step > 10) return false;
  if (!Number.isFinite(life.ageYears) || life.ageYears < 0 || !Number.isFinite(life.lifespanYears) || life.lifespanYears <= 0 || life.ageYears > life.lifespanYears) return false;
  if (!['species', 'demo'].includes(life.lifespanSource) || typeof life.paused !== 'boolean' || !Number.isFinite(life.eventRemainingMs) || life.eventRemainingMs < 0 || !Number.isFinite(life.decisionRemainingMs) || life.decisionRemainingMs < 0) return false;
  if ((species.find(s => s.id === life.speciesId).category === 'human') !== state.won) return false;
  if (!Number.isFinite(life.vitality) || life.vitality < 0 || life.vitality > 100 || !Number.isFinite(life.karma)) return false;
  if (!Array.isArray(life.usedEvents) || !life.usedEvents.every(id => eventIds.has(id)) || new Set(life.usedEvents).size !== life.usedEvents.length || typeof life.memoryUsed !== 'boolean') return false;
  if (!Array.isArray(life.records) || !life.records.every(r => r && eventIds.has(r.eventId) && typeof r.title === 'string' && typeof r.outcome === 'string' && typeof r.memory === 'string' && typeof r.hazard === 'string' && Number.isFinite(r.karma))) return false;
  if (life.records.length !== life.step || !state.collection.includes(life.speciesId)) return false;
  if (['event', 'outcome'].includes(state.phase) && (!eventIds.has(life.eventId) || !life.usedEvents.includes(life.eventId) || !Number.isFinite(life.riskRoll) || life.riskRoll < 0 || life.riskRoll >= 1)) return false;
  if (state.phase === 'event' && (life.step >= 10 || life.cause !== null || life.usedEvents.length !== life.step + 1)) return false;
  if (state.phase === 'reveal' && (life.step !== 0 || life.usedEvents.length !== 0)) return false;
  if (state.phase === 'living') {
    if (life.cause !== null || life.usedEvents.length !== life.step || life.ageYears >= life.lifespanYears) return false;
    if (life.step < 10 && (!eventIds.has(life.eventId) || life.usedEvents.includes(life.eventId) || !Number.isFinite(life.riskRoll) || life.riskRoll < 0 || life.riskRoll >= 1)) return false;
    if (life.step === 10 && (life.eventId !== null || life.riskRoll !== null || life.eventRemainingMs !== 0)) return false;
  }
  if (state.phase === 'outcome' && (!life.outcome || typeof life.outcome.text !== 'string' || !Number.isFinite(life.outcome.karma) || !Number.isFinite(life.outcome.vitality) || typeof life.outcome.dead !== 'boolean')) return false;
  return life.cause === null || typeof life.cause === 'string';
}

export function normalizeSave(input, species, events) {
  if (input?.version === SAVE_VERSION) {
    const state = structuredClone(input);
    if (state.life && state.life.decisionRemainingMs === undefined) {
      const event = events.find(event => event.id === state.life.eventId);
      state.life.decisionRemainingMs = ['living', 'event'].includes(state.phase)
        ? (event?.decision_seconds ?? TIME_CONFIG.DEFAULT_DECISION_SECONDS) * 1000 : 0;
    }
    return validSave(state, species, events) ? state : null;
  }
  if (![1, 2].includes(input?.version) || (input.version === 1 && typeof input.exploring !== 'boolean')) return null;
  const state = structuredClone(input);
  delete state.exploring;
  state.version = SAVE_VERSION;
  if (input.exploring) {
    // 旧自由探索不再属于有效单轮游戏，仅继承图鉴，不继承阴德。
    if (!Array.isArray(input.collection) || !input.collection.every(id => species.some(s => s.id === id))) return null;
    return createGame(input.collection);
  }
  if (state.life) {
    const current = species.find(s => s.id === state.life.speciesId);
    if (!current) return null;
    Object.assign(state.life, createLifeClock(current));
    // 旧版没有经过时间可恢复，不编造历史年龄；暂停等待用户继续。
    state.life.paused = ['event', 'outcome'].includes(state.phase);
    if (state.phase === 'event') state.life.decisionRemainingMs = (events.find(e => e.id === state.life.eventId)?.decision_seconds ?? TIME_CONFIG.DEFAULT_DECISION_SECONDS) * 1000;
  }
  return validSave(state, species, events) ? state : null;
}

export function loadGame(storage, species, events) {
  try {
    const current = storage.getItem(SAVE_KEY);
    const raw = current ?? storage.getItem(PREVIOUS_SAVE_KEY) ?? storage.getItem(LEGACY_SAVE_KEY);
    if (!raw) return { state: null };
    const parsed = JSON.parse(raw);
    const state = normalizeSave(parsed, species, events);
    if (!state) return { state: null, error: '旧档案无法读取，已为你准备新旅程。原存档尚未覆盖。' };
    return { state, migrated: parsed.version !== SAVE_VERSION, message: parsed.exploring ? '旧版自由探索已结束。图鉴保留，新一轮阴德从零开始。' : parsed.version !== SAVE_VERSION && state.life?.paused ? '旧版进度已保留。生命时钟从零开始，点击继续计时即可前进。' : null };
  } catch { return { state: null, error: '无法读取本地档案，本次可继续游玩。' }; }
}

export function saveGame(storage, state) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(state)); return true; }
  catch { return false; }
}
