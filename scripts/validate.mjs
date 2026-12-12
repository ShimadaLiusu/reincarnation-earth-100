import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { CATEGORIES } from '../src/config.js';
import { pickEvent } from '../src/events.js';
import { combineCatalog } from '../src/catalog.js';
import { drawDistribution } from '../src/gacha.js';
const species = JSON.parse(await readFile(new URL('../data/species.json', import.meta.url), 'utf8'));
const retired = JSON.parse(await readFile(new URL('../data/retired-species.json', import.meta.url), 'utf8'));
const catalog = combineCatalog(species, retired);
drawDistribution(catalog); // 当前名录数量或类别无效时拒绝构建，不回退等概率。
const events = JSON.parse(await readFile(new URL('../data/events.json', import.meta.url), 'utf8'));
assert(species.length >= 100, '初版名录至少包含 100 个生物');
assert.equal(new Set(species.map(s => s.id)).size, species.length, '物种 ID 重复');
assert.equal(new Set(species.map(s => s.name)).size, species.length, '物种名称重复');
assert.equal(new Set(events.map(e => e.id)).size, events.length, '事件 ID 重复');
assert(species.every(s => !s.retired), '当前名录不能包含已退出物种');
const lifespanYearFactors = { 年: 1, 月: 12, 天: 365.25 };
const lifespanMethods = ['mean', 'typical', 'range_midpoint', 'subgroup_midpoint'];
for (const s of species) {
  const d = s.lifespan_details;
  assert(d && typeof d.scope === 'string' && d.scope.trim(), `${s.id} 缺少寿命资料口径`);
  assert(/^\d{4}-\d{2}-\d{2}$/.test(d.checked_at) && Number.isFinite(Date.parse(d.checked_at)));
  assert(Object.hasOwn(lifespanYearFactors, d.source_unit));
  const hasPlayableLifespan = lifespanMethods.includes(d.method);
  assert(hasPlayableLifespan || ['maximum_only', 'minimum', 'partial', 'unknown'].includes(d.method));
  assert(typeof s.lifespan_text === 'string' && s.lifespan_text.trim());
  for (const limit of [d.source_lower, d.source_upper]) {
    assert(limit === null || Number.isFinite(limit) && limit > 0);
  }
  if (d.source_lower !== null && d.source_upper !== null) assert(d.source_upper >= d.source_lower);
  if (d.source_url !== null) assert(['http:', 'https:'].includes(new URL(d.source_url).protocol));
  if (hasPlayableLifespan) {
    assert(d.source_url && d.source_lower !== null, `${s.id} 缺少寿命数值或来源`);
    const takesMidpoint = ['range_midpoint', 'subgroup_midpoint'].includes(d.method);
    assert.equal(d.source_upper !== null, takesMidpoint);
    const expected = takesMidpoint ? (d.source_lower + d.source_upper) / 2 : d.source_lower;
    assert.equal(s.lifespan_years, expected / lifespanYearFactors[d.source_unit]);
  } else {
    assert.equal(s.lifespan_years, null, `${s.id} 只有非平均寿命参考`);
  }
}

for (const s of catalog) {
  assert(/^[a-z]+_\d+$/.test(s.id), '无效物种 ID');
  assert(typeof s.name === 'string' && s.name.length > 0, '名称不能为空');
  assert(CATEGORIES.some(c => c.id === s.category), `未知类别：${s.category}`);
  assert(Array.isArray(s.tags), 'tags 必须是数组');
  assert(s.population_weight === null || Number.isFinite(s.population_weight) && s.population_weight > 0, '数量权重必须为空或正数');
  if ('population_estimate' in s || 'population_details' in s) {
    const p = s.population_details;
    const positiveInteger = n => Number.isSafeInteger(n) && n > 0;
    assert(p && typeof p === 'object', `${s.id} 缺少数量来源详情`);
    const numericStatuses = ['estimate', 'range_midpoint', 'model_estimate', 'assessment_band_midpoint'];
    assert([...numericStatuses, 'not_found', 'taxon_pending', 'qualitative_only', 'bound_only'].includes(p.status), `${s.id} 数量状态无效`);
    assert(numericStatuses.includes(p.status) ? positiveInteger(s.population_estimate) : s.population_estimate === null, `${s.id} 数量状态与点值不符，数量必须为安全正整数或 null`);
    assert(p.unit === 'individuals', `${s.id} 数量单位必须为个体，不能填吨数或繁殖对数`);
    for (const field of ['scope', 'method', 'notes', 'followup_search_query']) assert(typeof p[field] === 'string' && p[field].trim(), `${s.id} 缺少 ${field}`);
    assert(p.reference_period === null || typeof p.reference_period === 'string' && p.reference_period.trim(), `${s.id} 统计时期无效`);
    assert(/^\d{4}-\d{2}-\d{2}$/.test(p.checked_at) && Number.isFinite(Date.parse(p.checked_at)), `${s.id} 核对日期无效`);
    assert(Array.isArray(p.source_urls) && p.source_urls.every(url => {
      try { return ['http:', 'https:'].includes(new URL(url).protocol); } catch { return false; }
    }), `${s.id} 来源链接无效`);
    if (!['not_found', 'taxon_pending'].includes(p.status)) assert(p.source_urls.length, `${s.id} 有数量结论必须附来源`);
    for (const field of ['lower_bound', 'upper_bound']) assert(p[field] === null || positiveInteger(p[field]), `${s.id} 数量边界无效`);
    if (p.lower_bound !== null && p.upper_bound !== null) assert(p.lower_bound <= p.upper_bound, `${s.id} 数量区间颠倒`);
    if (s.population_estimate !== null) {
      if (p.lower_bound !== null) assert(s.population_estimate >= p.lower_bound, `${s.id} 点值低于区间`);
      if (p.upper_bound !== null) assert(s.population_estimate <= p.upper_bound, `${s.id} 点值高于区间`);
    }
    if (p.status === 'bound_only') assert(p.lower_bound !== null || p.upper_bound !== null, `${s.id} 缺少数量边界`);
    if (p.status === 'range_midpoint') {
      assert(p.lower_bound !== null && p.upper_bound !== null && p.method === 'rounded_range_midpoint', `${s.id} 中点须保留原始区间`);
      assert.equal(s.population_estimate, Math.round(p.lower_bound + (p.upper_bound - p.lower_bound) / 2), `${s.id} 中点计算错误`);
    }
    if (p.status === 'assessment_band_midpoint') {
      assert(p.lower_bound !== null && p.upper_bound !== null && p.method === 'rounded_assessment_band_midpoint', `${s.id} 粗略档位须保留原始范围及独立方法标记`);
      assert.equal(s.population_estimate, Math.round(p.lower_bound + (p.upper_bound - p.lower_bound) / 2), `${s.id} 档位中点计算错误`);
    }
    if (p.status === 'model_estimate') assert(p.method === 'published_model_median' && p.lower_bound !== null && p.upper_bound !== null, `${s.id} 模型值须保留不确定区间`);
  }
  assert(s.lifespan_years === null || Number.isFinite(s.lifespan_years) && s.lifespan_years > 0, '寿命年数必须为空或正数（可填小数）');
  assert(['draft','verified'].includes(s.data_status), '资料状态无效');
  if (s.photo_path) {
    assert(/^assets\/photos\/[\w./-]+\.(jpg|jpeg|png|webp)$/i.test(s.photo_path) && !s.photo_path.includes('..'), '照片必须使用本地路径');
    assert(s.photo_credit?.author && s.photo_credit?.license && s.photo_credit?.source_url, '照片必须有作者、许可及来源');
  }
  const life = { usedEvents:[], step:0 };
  for (let i = 0; i < 10; i++) {
    life.step = i;
    const event = pickEvent(events, s, life, () => 0);
    life.usedEvents.push(event.id);
  }
}
for (const event of events) {
  assert(Number.isFinite(event.countdown_seconds) && event.countdown_seconds >= 0, `${event.id} 必须有非负的现实秒倒计时 countdown_seconds`);
  assert(Number.isFinite(event.decision_seconds) && event.decision_seconds > 0, `${event.id} 作答时限必须为正数`);
  assert(event.timeout_choice?.id === 'timeout', `${event.id} 缺少隐藏超时选项`);
  assert(event.choices.every(c => !['timeout', 'memory'].includes(c.id)), '基本选项不能使用保留 ID');
  assert(event.choices.length === 2, `${event.id} 必须有两个基本选项`);
  assert.equal(new Set(event.choices.map(c => c.id)).size, 2);
  for (const key of ['id','title','text','hazard','memory','death_text']) assert(typeof event[key] === 'string' && event[key].length, `${event.id} 缺少 ${key}`);
  if (event.species_id) {
    const current = catalog.find(s => s.id === event.species_id);
    assert(current, '专属事件物种不存在');
    assert.equal(event.species_name, current.name, `${event.id} 物种名与 ID 不匹配`);
    assert(current.category !== 'human', '人类立即结束，不配置普通专属事件');
    assert(typeof event.ecology_note === 'string' && event.ecology_note.trim(), '专属事件须说明生态依据');
    assert(Array.isArray(event.source_urls) && event.source_urls.length > 0 && event.source_urls.every(url => {
      try { return new URL(url).protocol === 'https:'; } catch { return false; }
    }), '专属事件须保留可追溯来源');
    assert(event.narrative_status === 'fictional_game_scenario' && event.balance_status === 'game_design_values', '剧情与平衡值须标注为游戏设计');
  } else assert.equal(event.species_name, null, '通用事件物种名应为 null');
  assert(['通用','幼年','成年','暮年'].includes(event.stage), '事件阶段无效');
  for (const choice of [...event.choices, event.timeout_choice]) {
    assert(choice.id !== 'memory', 'memory 是引擎保留的选项 ID');
    assert(choice.survival_risk >= 0 && choice.survival_risk <= 1, '风险必须在 0 到 1 之间');
    assert(Number.isFinite(choice.karma_delta) && Number.isFinite(choice.vitality_delta), '数值无效');
    assert((choice.id === 'timeout' || typeof choice.label === 'string') && typeof choice.outcome === 'string' && choice.outcome.trim().length > 0, '选项文本无效');
  }
}
assert(events.filter(e => !e.species_id && !e.categories?.length && !e.tags?.length && e.stage === '通用').length >= 10, '至少保留十个无条件通用事件，确保所有抽取路径可完成一生');
console.log(`数据校验通过：${species.length} 个当前名录条目、${retired.length} 个历史物种、${events.length} 个事件，每种生物均可抽取 10 个不重复事件。`);
