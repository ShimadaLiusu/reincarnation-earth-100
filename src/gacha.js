import { activeSpecies } from './catalog.js';
import { CATEGORIES } from './config.js';

export function weightedPick(items, weightOf, random = Math.random) {
  const weights = items.map(weightOf);
  if (!items.length || weights.some(w => !Number.isFinite(w) || w < 0)) throw new Error('抽取权重无效');
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (!Number.isFinite(total) || total <= 0) throw new Error('抽取池没有可用权重');
  const roll = random();
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) throw new Error('随机源超出范围');
  let cursor = roll * total;
  for (let i = 0; i < items.length; i++) {
    cursor -= weights[i];
    if (cursor < 0) return items[i];
  }
  return items[items.length - 1];
}

export function populationDistribution(species) {
  const pool = activeSpecies(species);
  if (!pool.length || pool.some(s => !Number.isSafeInteger(s.population_estimate) || s.population_estimate <= 0)) {
    throw new Error('当前抽取池的每个物种都必须有有效的数量正整数');
  }
  const totalPopulation = pool.reduce((sum, s) => sum + s.population_estimate, 0);
  if (!Number.isSafeInteger(totalPopulation)) throw new Error('抽取池总数量超过安全整数范围');
  return { totalPopulation, entries: pool.map(s => ({ species: s, population: s.population_estimate,
    probability: s.population_estimate / totalPopulation })) };
}

export function drawDistribution(species, karma = 0) {
  if (!Number.isFinite(karma)) throw new Error('阴德必须为有限数值');
  const { entries } = populationDistribution(species);
  if (entries.some(e => !CATEGORIES.some(c => c.id === e.species.category))) throw new Error('抽取池包含未知类别');
  const categories = CATEGORIES.map(c => ({ ...c, entries: entries.filter(e => e.species.category === c.id),
    weight: c.base + Math.max(0, karma) * c.growth })).filter(c => c.entries.length);
  const totalWeight = categories.reduce((sum, c) => sum + c.weight, 0);
  if (!Number.isFinite(totalWeight) || totalWeight <= 0 || categories.some(c => !Number.isFinite(c.weight) || c.weight < 0)) {
    throw new Error('类别抽取权重无效');
  }
  for (const category of categories) {
    category.probability = category.weight / totalWeight;
    category.totalPopulation = category.entries.reduce((sum, e) => sum + e.population, 0);
    category.entries = category.entries.map(e => ({ ...e,
      conditionalProbability: e.population / category.totalPopulation,
      probability: category.probability * e.population / category.totalPopulation }));
  }
  return { categories, entries: categories.flatMap(c => c.entries) };
}

export function drawSpecies(species, karma = 0, random = Math.random) {
  const { categories } = drawDistribution(species, karma);
  const category = weightedPick(categories, c => c.weight, random);
  return weightedPick(category.entries, e => e.population, random).species;
}
