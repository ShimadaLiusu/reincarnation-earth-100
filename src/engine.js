import { EVENTS_PER_LIFE, MAX_LIVES, SAVE_VERSION, TIME_CONFIG } from './config.js';
import { drawSpecies } from './gacha.js';
import { pickEvent, choicesFor } from './events.js';
import { createLifeClock, isLifeActive } from './lifetime.js';

export function createGame(collection = []) {
  return { version: SAVE_VERSION, phase: 'home', generation: 0, karma: 0, collection: [...new Set(collection)],
    history: [], memory: null, life: null, won: false };
}

export function beginLife(state, species, random = Math.random) {
  if (!['home', 'reception'].includes(state.phase)) return state;
  if (state.won || state.generation >= MAX_LIVES) return state;
  const selected = drawSpecies(species, state.karma, random);
  const next = structuredClone(state);
  next.generation++;
  next.collection = [...new Set([...next.collection, selected.id])];
  next.life = { speciesId: selected.id, step: 0, vitality: 100, karma: 0, usedEvents: [],
    records: [], memoryUsed: false, eventId: null, riskRoll: null, outcome: null, cause: null, ...createLifeClock(selected) };
  next.phase = 'reveal';
  if (selected.category === 'human') {
    next.won = true;
    next.phase = 'ending';
    next.history.push({ generation: next.generation, speciesId: selected.id, karma: 0, steps: 0, cause: '成为人类，新的故事开始了' });
  }
  return next;
}

export function nextEvent(state, species, events, random = Math.random) {
  if (state.won || !['reveal', 'outcome'].includes(state.phase)) return state;
  if (state.life.cause) return settleLife(state, random);
  const next = structuredClone(state);
  next.life.outcome = null;
  next.life.eventId = null;
  next.life.riskRoll = null;
  next.life.eventRemainingMs = 0;
  next.life.decisionRemainingMs = 0;
  if (next.life.step < EVENTS_PER_LIFE) {
    const current = species.find(s => s.id === next.life.speciesId);
    const event = pickEvent(events, current, next.life, random);
    next.life.eventId = event.id;
    next.life.decisionRemainingMs = (event.decision_seconds ?? TIME_CONFIG.DEFAULT_DECISION_SECONDS) * 1000;
    next.life.riskRoll = random(); // 提前存下下次事件及生死判定，刷新不重抽。
    next.life.eventRemainingMs = (event.countdown_seconds ?? TIME_CONFIG.DEFAULT_EVENT_COUNTDOWN_SECONDS) * 1000;
  }
  next.phase = 'living';
  return next;
}

export function choose(state, event, choiceId) {
  if (state.won || state.phase !== 'event' || event.id !== state.life.eventId) return state;
  const choice = choiceId === 'timeout'
    ? (state.life.decisionRemainingMs === 0 ? event.timeout_choice : null)
    : choicesFor(event, state.memory, state.life.memoryUsed).find(c => c.id === choiceId);
  if (!choice) return state;
  const next = structuredClone(state);
  next.life.step++;
  next.life.karma += choice.karma_delta;
  next.life.vitality = Math.max(0, Math.min(100, next.life.vitality + choice.vitality_delta));
  const dead = next.life.riskRoll < choice.survival_risk || next.life.vitality === 0;
  if (dead) next.life.cause = event.death_text;
  if (choice.id === 'memory') next.life.memoryUsed = true;
  next.life.outcome = { text: choice.outcome, karma: choice.karma_delta, vitality: choice.vitality_delta, dead };
  next.life.records.push({ eventId: event.id, title: event.title, hazard: event.hazard,
    memory: event.memory, choiceId, karma: choice.karma_delta, outcome: choice.outcome, ageYears: next.life.ageYears });
  next.phase = 'outcome';
  return next;
}

// 一次决策完成后立即返回生活场景；死亡则直接结算，结果保存在经历记录中。
export function resolveEvent(state, event, choiceId, species, events, random = Math.random) {
  const resolved = choose(state, event, choiceId);
  return resolved === state ? state : nextEvent(resolved, species, events, random);
}

export function settleLife(state, random = Math.random) {
  if (state.phase !== 'outcome' || !state.life.cause) return state;
  const next = structuredClone(state);
  next.karma = Math.max(0, next.karma + next.life.karma);
  next.history.push({ generation: next.generation, speciesId: next.life.speciesId, karma: next.life.karma,
    steps: next.life.step, cause: next.life.cause, ageYears: next.life.ageYears });
  const records = next.life.records;
  const remembered = records[Math.floor(random() * records.length)];
  next.memory = remembered ? { hazard: remembered.hazard, text: remembered.memory, source: next.life.speciesId } : null;
  next.phase = next.generation >= MAX_LIVES ? 'ending' : 'reception';
  return next;
}

export function togglePause(state) {
  if (!isLifeActive(state)) return state;
  const next = structuredClone(state);
  next.life.paused = !next.life.paused;
  return next;
}

export function advanceTime(state, elapsedMs, random = Math.random, species = [], events = []) {
  if (!isLifeActive(state) || state.life.paused || !Number.isFinite(elapsedMs) || elapsedMs <= 0) return state;
  const next = structuredClone(state);
  next.life.ageYears = Math.min(next.life.lifespanYears, next.life.ageYears + elapsedMs / (TIME_CONFIG.REAL_SECONDS_PER_YEAR * 1000));
  if (next.life.ageYears >= next.life.lifespanYears) {
    next.life.cause = '走完了这一生，在平静中告别世界';
    next.life.eventRemainingMs = 0;
    next.life.decisionRemainingMs = 0;
    next.phase = 'outcome';
    return settleLife(next, random);
  }
  if (next.phase === 'event') {
    next.life.decisionRemainingMs = Math.max(0, next.life.decisionRemainingMs - elapsedMs);
    if (next.life.decisionRemainingMs === 0) {
      const event = events.find(event => event.id === next.life.eventId);
      if (!event) throw new Error('事件作答超时，但找不到对应事件数据');
      return resolveEvent(next, event, 'timeout', species, events, random);
    }
  }
  if (next.phase === 'living' && next.life.eventId) {
    next.life.eventRemainingMs = Math.max(0, next.life.eventRemainingMs - elapsedMs);
    if (next.life.eventRemainingMs === 0) {
      next.phase = 'event';
      next.life.usedEvents.push(next.life.eventId);
    }
  }
  return next;
}
