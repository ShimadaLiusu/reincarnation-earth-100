import { lifeStage } from './lifetime.js';

export function stageFor(index) {
  return index < 3 ? '幼年' : index < 8 ? '成年' : '暮年';
}

export function pickEvent(events, species, life, random = Math.random) {
  const eligible = events.filter(event => !life.usedEvents.includes(event.id)
    && (!event.species_id || event.species_id === species.id)
    && (!event.categories?.length || event.categories.includes(species.category))
    && (!event.tags?.length || event.tags.some(tag => species.tags.includes(tag)))
    && (!event.stage || event.stage === '通用' || event.stage === (Number.isFinite(life.ageYears) ? lifeStage(life) : stageFor(life.step))));
  // 优先用物种专属事件，没有内容时降级到通用试玩事件。
  const specific = eligible.filter(event => event.species_id === species.id);
  const pool = specific.length ? specific : eligible;
  if (!pool.length) throw new Error('当前物种的可用事件不足，请补充事件库');
  return pool[Math.floor(random() * pool.length)];
}

export function choicesFor(event, memory, memoryUsed) {
  const choices = [...event.choices];
  if (memory && !memoryUsed && memory.hazard === event.hazard) {
    choices[0] = { id: 'memory', label: '循着前世记忆，带大家避开危险', karma_delta: 8,
      survival_risk: 0, vitality_delta: 5, outcome: '那份似曾相识救了你。你把记得的路，也留给了身后的生命。' };
  }
  return choices;
}
