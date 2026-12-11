import { TIME_CONFIG } from './config.js';

export function createLifeClock(species) {
  const verified = Number.isFinite(species.lifespan_years) && species.lifespan_years > 0;
  return { ageYears: 0, lifespanYears: verified ? species.lifespan_years : TIME_CONFIG.DEMO_LIFESPAN_YEARS,
    lifespanSource: verified ? 'species' : 'demo', paused: false, eventRemainingMs: 0, decisionRemainingMs: 0 };
}

export function ageParts(ageYears) {
  const totalMonths = Math.floor(Math.max(0, ageYears) * 12 + 1e-8);
  return { years: Math.floor(totalMonths / 12), months: totalMonths % 12 };
}

export function formatAge(ageYears) {
  const { years, months } = ageParts(ageYears);
  return `${years} 年 ${months} 个月`;
}

export function isLifeActive(state) {
  return Boolean(state && !state.won && ['living', 'event', 'outcome'].includes(state.phase) && !state.life.cause);
}

export function lifeStage(life) {
  const progress = life.ageYears / life.lifespanYears;
  return progress < 0.3 ? '幼年' : progress < 0.8 ? '成年' : '暮年';
}
