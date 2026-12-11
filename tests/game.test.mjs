import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createGame, beginLife, nextEvent, choose, resolveEvent, settleLife, advanceTime, togglePause } from '../src/engine.js';
import { weightedPick, drawSpecies, populationDistribution, drawDistribution } from '../src/gacha.js';
import { pickEvent, choicesFor } from '../src/events.js';
import { validSave, loadGame, saveGame, normalizeSave } from '../src/storage.js';
import { createProfile, loadProfile, saveProfile } from '../src/profile.js';
import { renderApp, collectionMarkup } from '../src/ui.js';
import { SAVE_KEY, LEGACY_SAVE_KEY, PREVIOUS_SAVE_KEY, PROFILE_KEY, TIME_CONFIG } from '../src/config.js';
import { formatAge, ageParts } from '../src/lifetime.js';

const species = JSON.parse(await readFile(new URL('../data/species.json', import.meta.url), 'utf8'));
const events = JSON.parse(await readFile(new URL('../data/events.json', import.meta.url), 'utf8'));
const zero = () => 0;
const survive = () => 0.999;
const roll = (...values) => { let i = 0; return () => values[i++ % values.length]; };
function startWaiting() { return nextEvent(beginLife(createGame(), species, zero), species, events, roll(0, 0.999)); }
function startEvent() { const state = startWaiting(); return advanceTime(state, state.life.eventRemainingMs); }
function finishLife(state) {
  state = beginLife(state, species, zero);
  state = nextEvent(state, species, events, roll(0, 0.999));
  while (['living','event'].includes(state.phase)) {
    if (state.phase === 'living') {
      state = advanceTime(state, state.life.eventId ? Math.max(1,state.life.eventRemainingMs) : 1e9, zero);
      continue;
    }
    const event = events.find(e => e.id === state.life.eventId);
    state = choose(state, event, 'safe');
    state = nextEvent(state, species, events, roll(0, 0.999));
  }
  return state;
}

test('100 条稳定 ID 名录，只有一条人类记录', () => {
  assert.equal(species.length, 100);
  assert.equal(new Set(species.map(s => s.id)).size, 100);
  assert.equal(species.filter(s => s.category === 'human').length, 1);
});
test('加权随机处理边界、零权重和非法权重', () => {
  const values = [{w:0},{w:2},{w:8}];
  assert.equal(weightedPick(values, s => s.w, zero), values[1]);
  assert.equal(weightedPick(values, s => s.w, () => .2), values[2]);
  assert.equal(weightedPick(values, s => s.w, survive), values[2]);
  assert.throws(() => weightedPick([], () => 1));
  assert.throws(() => weightedPick([{w:-1}], s => s.w));
  assert.throws(() => weightedPick([{w:0}], s => s.w));
  assert.throws(() => weightedPick(values, s => s.w, () => 1));
});
test('先按类别权重抽取，再按类内数量抽取，不读取旧权重字段', () => {
  const pool=[{id:'a',category:'fish',population_estimate:2,population_weight:999},
    {id:'b',category:'fish',population_estimate:8,population_weight:1},
    {id:'c',category:'bird',population_estimate:1000000}];
  const d=drawDistribution(pool);
  assert.deepEqual(d.categories.map(c=>c.probability),[26/39,13/39]);
  assert.deepEqual(d.categories[0].entries.map(e=>e.conditionalProbability),[.2,.8]);
  for(const [first,second,id] of [[0,0,'a'],[0,.199,'a'],[0,.2,'b'],[.999,0,'c']]) {
    let calls=0;const values=[first,second];
    assert.equal(drawSpecies(pool,0,()=>values[calls++]).id,id);
    assert.equal(calls,2);
  }
  const counts={a:0,b:0,c:0};
  for(let i=0;i<39;i++)for(let j=0;j<10;j++)counts[drawSpecies(pool,0,roll((i+.5)/39,(j+.5)/10)).id]++;
  assert.deepEqual(counts,{a:52,b:208,c:130});
});
test('新增物种改变类内分母，历史物种排除，缺失数量不能回退等概率', () => {
  const pool=[{id:'a',category:'fish',population_estimate:25},{id:'b',category:'fish',population_estimate:75}];
  const d=drawDistribution([...pool,{id:'old',retired:true,population_estimate:null}]);
  assert.equal(d.categories[0].totalPopulation,100);
  assert.deepEqual(drawDistribution([...pool,{id:'new',category:'fish',population_estimate:100}]).entries.map(e=>e.probability),[.125,.375,.5]);
  for(const invalid of [null,undefined,0,-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])
    assert.throws(()=>drawSpecies([...pool,{id:'bad',category:'fish',population_estimate:invalid}],0,zero));
  assert.throws(()=>drawSpecies([],0,zero));
  assert.throws(()=>drawSpecies([{category:'unknown',population_estimate:1}],0,zero));
  assert.throws(()=>drawSpecies(pool,Infinity,zero));
  assert.throws(()=>populationDistribution([{population_estimate:Number.MAX_SAFE_INTEGER},{population_estimate:1}]));
});
test('阴德提高人类类别机会，但不改变类内数量占比', () => {
  const base=drawDistribution(species,0), boosted=drawDistribution(species,100);
  base.categories.forEach((c,i)=>assert(Math.abs(c.probability-[.55,.26,.13,.058,.002][i])<1e-12));
  assert(Math.abs(boosted.categories.find(c=>c.id==='human').probability-6.2/129.5)<1e-12);
  for(let i=0;i<base.entries.length;i++)assert.equal(base.entries[i].conditionalProbability,boosted.entries[i].conditionalProbability);
  assert.notEqual(beginLife(createGame(),species,roll(.99,0)).life.speciesId,'human_001');
  const won=beginLife({...createGame(),karma:100},species,roll(.99,0));
  assert.equal(won.life.speciesId,'human_001');assert(won.won);
  assert.deepEqual(drawDistribution(species,-10),base);
});
test('实际 100 种最终概率归一，每个物种均可经两级抽取选中', () => {
  const d=drawDistribution(species);
  assert.equal(d.entries.length,100);
  assert(Math.abs(d.entries.reduce((sum,e)=>sum+e.probability,0)-1)<1e-12);
  let categoryPrefix=0;
  for(const c of d.categories){
    let prefix=0;
    for(const e of c.entries){
      assert.equal(drawSpecies(species,0,roll(categoryPrefix+c.probability/2,(prefix+e.population/2)/c.totalPopulation)).id,e.species.id);
      assert.equal(e.probability,c.probability*e.population/c.totalPopulation);
      prefix+=e.population;
    }
    categoryPrefix+=c.probability;
  }
});

test('单世十次选择后自然结算，不重复事件', () => {
  const state = finishLife(createGame());
  assert.equal(state.phase, 'reception');
  assert.equal(state.life.step, 10);
  assert.equal(state.life.usedEvents.length, 10);
  assert.equal(new Set(state.life.usedEvents).size, 10);
  assert.equal(state.history.length, 1);
  assert.match(state.life.cause, /平静/);
  assert.ok(state.memory);
});
test('危险选择可以提前死亡，阴德只结算一次', () => {
  let state = nextEvent(beginLife(createGame(), species, zero), species, events, zero);
  state = advanceTime(state, state.life.eventRemainingMs);
  const event = events.find(e => e.id === state.life.eventId);
  state = choose(state, event, 'kind');
  assert.equal(state.life.outcome.dead, true);
  assert.equal(state.karma, 0);
  state = nextEvent(state, species, events, zero);
  assert.equal(state.phase, 'reception');
  assert.equal(state.karma, 12);
  assert.equal(settleLife(state), state);
  assert.equal(state.history.length, 1);
});
test('生命力归零，即使风险掷骰存活也会结束', () => {
  let state = startEvent(); state.life.vitality = 5;
  state = choose(state, events.find(e => e.id === state.life.eventId), 'kind');
  assert.equal(state.life.vitality, 0);
  assert.equal(state.life.outcome.dead, true);
});
test('十世未成人类也结束本轮，不能开始第十一世', () => {
  let state = createGame();
  for (let i = 0; i < 10; i++) state = finishLife(state);
  assert.equal(state.generation, 10);
  assert.equal(state.phase, 'ending');
  assert.equal(state.won, false);
  assert.equal(beginLife(state, species), state);
  const reopened = {...state, phase:'reception'};
  assert.equal(beginLife(reopened, species, zero), reopened);
  assert.equal(validSave(reopened, species, events), false);
  const restarted = beginLife(createGame(state.collection), species, zero);
  assert.equal(restarted.generation, 1);
  assert.equal(restarted.karma, 0);
});
test('人类直接结束本轮，不能继续抽卡或事件', () => {
  let state = beginLife(createGame(), species, () => 1-Number.EPSILON);
  assert.equal(state.phase, 'ending');
  assert.equal(state.won, true);
  assert.equal(state.history.length, 1);
  assert.ok(state.collection.includes('human_001'));
  assert.equal(beginLife(state, species, zero), state);
  assert.equal(nextEvent(state, species, events, zero), state);
  const reopened = {...state, phase:'reception'};
  assert.equal(beginLife(reopened, species, zero), reopened);
  assert.equal(validSave(reopened, species, events), false);
});
test('记忆必须匹配危险，只能使用一次且能避险', () => {
  let state = startEvent();
  const event = events.find(e => e.id === state.life.eventId);
  state.memory = {hazard:event.hazard,text:'前世记忆',source:state.life.speciesId};
  state.life.riskRoll = 0;
  assert.equal(choicesFor(event, state.memory, false).length, 2);
  state = choose(state, event, 'memory');
  assert.equal(state.life.outcome.dead, false);
  assert.equal(state.life.memoryUsed, true);
  assert.equal(choicesFor(event, state.memory, true).length, 2);
  assert.equal(choicesFor(event, {...state.memory,hazard:'unmatched'}, false).length, 2);
});
test('非法动作、重复点击不会重复计分或覆盖身份', () => {
  let state = startEvent();
  const event = events.find(e => e.id === state.life.eventId);
  assert.equal(beginLife(state, species), state);
  assert.equal(nextEvent(state, species, events), state);
  assert.equal(choose(state, event, 'bad'), state);
  assert.equal(choose(state, {...event,id:'bad'}, 'kind'), state);
  const old = structuredClone(state);
  state = choose(state, event, 'kind');
  assert.equal(choose(state, event, 'kind'), state);
  assert.equal(old.life.step, 0);
  assert.equal(state.life.step, 1);
});
test('物种专属事件、阶段和标签条件都生效', () => {
  const current = {...species[0],tags:['marine']};
  const own = {...events[0],id:'own',species_id:current.id,tags:['marine'],stage:'幼年'};
  const other = {...own,id:'other',species_id:'human_001'};
  assert.equal(pickEvent([...events.filter(e=>!e.species_id),own,other],current,{step:0,usedEvents:[]},zero).id,'own');
  assert.notEqual(pickEvent([...events.filter(e=>!e.species_id),own],current,{step:5,usedEvents:[]},zero).id,'own');
  assert.notEqual(pickEvent([...events.filter(e=>!e.species_id),own],{...current,tags:[]},{step:0,usedEvents:[]},zero).id,'own');
});
test('每次游戏阶段都能往返保存，刷新事件不重掷生死', () => {
  const memory = new Map(); const storage = {getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
  const states = [createGame(),beginLife(createGame(), species, zero),startWaiting(),startEvent(),finishLife(createGame()),beginLife(createGame(),species,() => 1-Number.EPSILON)];
  const current = startEvent(); states.push(choose(current, events.find(e=>e.id===current.life.eventId),'safe'));
  for (const state of states) {
    assert.equal(validSave(state,species,events),true, state.phase);
    assert.equal(saveGame(storage,state),true);
    assert.deepEqual(loadGame(storage,species,events).state,state);
  }
  saveGame(storage,current);
  const restored = loadGame(storage,species,events).state;
  const event = events.find(e=>e.id===current.life.eventId);
  assert.deepEqual(choose(restored,event,'kind'),choose(current,event,'kind'));
});
test('损坏、未知版本、无效物种存档以及不可用存储可恢复', () => {
  const storage = {getItem:()=>'{bad json',setItem:()=>{throw new Error('quota');}};
  assert.ok(loadGame(storage,species,events).error);
  assert.equal(saveGame(storage,createGame()),false);
  assert.equal(validSave({...createGame(),version:999},species,events),false);
  assert.equal(validSave({...createGame(),collection:['bad']},species,events),false);
  const bad = startEvent(); bad.life.riskRoll = NaN;
  assert.equal(validSave(bad,species,events),false);
  assert.ok(loadGame(null,species,events).error);
  assert.equal(typeof SAVE_KEY,'string');
});
test('重新挑战保留图鉴，其他进度清零', () => {
  const old = finishLife(createGame());
  const state = createGame(old.collection);
  assert.deepEqual(state.collection,old.collection);
  assert.equal(state.karma,0); assert.equal(state.memory,null); assert.equal(state.generation,0);
});
test('导入校验拒绝无法渲染的结算事件和不一致的进度', () => {
  const state = startEvent();
  const outcome = choose(state, events.find(e=>e.id===state.life.eventId), 'safe');
  outcome.life.eventId = null;
  assert.equal(validSave(outcome, species, events), false);
  const mismatched = structuredClone(state); mismatched.life.records = [];
  mismatched.life.step = 4;
  assert.equal(validSave(mismatched, species, events), false);
  const duplicated = structuredClone(state); duplicated.collection.push(duplicated.collection[0]);
  assert.equal(validSave(duplicated, species, events), false);
});
test('所有界面可渲染，抽卡结果不展示算法细节', () => {
  const state = beginLife(createGame(),species,zero);
  const html = renderApp(state,species,events);
  assert.ok(html.includes(species[0].name));
  for (const word of ['population_weight','先抽','五类','加权','真实比例']) assert.equal(html.includes(word),false);
  const current = startEvent();
  for (const s of [createGame(),current,choose(current,events[0],'kind'),finishLife(createGame()),beginLife(createGame(),species,() => 1-Number.EPSILON)]) assert.ok(renderApp(s,species,events).includes('site-footer'));
  assert.ok(collectionMarkup(state,species,{category:'human',search:'',unlocked:false}).includes('人类'));
  assert.ok(collectionMarkup(state,species,{category:'human',search:'',unlocked:true}).includes('还没有找到'));
});

function memoryStorage() {
  const map = new Map();
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key) };
}
test('生物质跨重开、刷新、结局和导入轮回存档保留，阴德不跨局', () => {
  const storage = memoryStorage();
  assert.equal(saveProfile(storage, {version:1,biomass:321}), true);
  let state = startEvent();
  state = choose(state, events.find(e => e.id === state.life.eventId), 'kind');
  state.life.cause = '测试结算';
  state = settleLife(state, zero);
  assert.equal(state.karma, 12);
  saveGame(storage, state);
  assert.equal(loadGame(storage,species,events).state.karma,12);
  assert.equal(loadProfile(storage).profile.biomass,321);
  state = createGame(state.collection);
  saveGame(storage,state);
  assert.equal(loadGame(storage,species,events).state.karma,0);
  assert.equal(loadProfile(storage).profile.biomass,321);
  saveGame(storage,beginLife(state,species,survive));
  assert.equal(loadProfile(storage).profile.biomass,321);
  const imported = normalizeSave({...startEvent(),biomass:99999},species,events);
  assert.ok(imported);
  saveGame(storage,imported);
  assert.equal(loadProfile(storage).profile.biomass,321);
});
test('生物质按浏览器存储隔离，清除对应数据后回到零', () => {
  const a = memoryStorage(), b = memoryStorage();
  saveProfile(a,{version:1,biomass:75});
  assert.equal(loadProfile(a).profile.biomass,75);
  assert.equal(loadProfile(b).profile.biomass,0);
  a.removeItem(PROFILE_KEY);
  assert.equal(loadProfile(a).profile.biomass,0);
  assert.equal(createProfile().biomass,0);
});
test('生物质坏档不会被自动清零或覆写，非法余额不可保存', () => {
  const storage = memoryStorage();
  storage.setItem(PROFILE_KEY,'broken');
  assert.equal(loadProfile(storage).profile,null);
  assert.ok(loadProfile(storage).error);
  assert.equal(storage.getItem(PROFILE_KEY),'broken');
  for(const balance of [-1,NaN,Infinity,1.5,Number.MAX_SAFE_INTEGER+1]) assert.equal(saveProfile(storage,{version:1,biomass:balance}),false);
  assert.equal(saveProfile(null,createProfile()),false);
});
test('旧版正常轮回迁移保留本轮阴德，旧版自由探索重开且保留图鉴', () => {
  const storage = memoryStorage();
  const old = {...startEvent(),version:1,exploring:false,karma:24};
  storage.setItem(LEGACY_SAVE_KEY,JSON.stringify(old));
  const loaded = loadGame(storage,species,events);
  assert.equal(loaded.state.karma,24);
  assert.equal(loaded.migrated,true);
  assert.equal(validSave(loaded.state,species,events),true);
  saveGame(storage,loaded.state);
  assert.equal(JSON.parse(storage.getItem(LEGACY_SAVE_KEY)).version,1);
  assert.equal(loadGame(storage,species,events).migrated,false);
  const exploration = {...old,exploring:true,generation:15};
  const migrated = normalizeSave(exploration,species,events);
  assert.equal(migrated.phase,'home');
  assert.equal(migrated.karma,0);
  assert.deepEqual(migrated.collection,old.collection);
});
test('结局界面仅提供重开与图鉴，局外余额由独立档案显示', () => {
  const state = beginLife(createGame(),species,() => 1-Number.EPSILON);
  const html = renderApp(state,species,events,{biomass:456});
  assert.ok(html.includes('生物质'));
  assert.ok(html.includes('<b>456</b>'));
  assert.ok(html.includes('重新开始十世挑战'));
  assert.equal(html.includes('data-action="explore"'),false);
  assert.equal(html.includes('无尽旅程'),false);
  assert.equal(validSave({...state,generation:11},species,events),false);
  assert.equal(validSave({...state,exploring:true},species,events),false);
});

test('现实 15 秒为 1 年，月份边界不受浮点累积影响', () => {
  assert.equal(TIME_CONFIG.REAL_SECONDS_PER_YEAR,15);
  const state = advanceTime(startWaiting(),15000);
  assert.equal(state.life.ageYears,1);
  assert.equal(formatAge(state.life.ageYears),'1 年 0 个月');
  assert.deepEqual(ageParts(1/12),{years:0,months:1});
  assert.equal(formatAge(1.5),'1 年 6 个月');
});

test('事件由库中倒计时自动触发，期间没有事件可选且只触发一次', () => {
  let state = startWaiting();
  const event = events.find(e=>e.id===state.life.eventId);
  assert.equal(state.phase,'living');
  assert.equal(state.life.eventRemainingMs,event.countdown_seconds*1000);
  assert.equal(choose(state,event,'safe'),state);
  state = advanceTime(state,state.life.eventRemainingMs-1);
  assert.equal(state.phase,'living');
  assert.equal(state.life.eventRemainingMs,1);
  state = advanceTime(state,1);
  assert.equal(state.phase,'event');
  assert.equal(state.life.usedEvents.length,1);
  const age = state.life.ageYears;
  state = advanceTime(state,1250);
  assert.equal(state.life.usedEvents.length,1);
  assert.ok(Math.abs(state.life.ageYears-age-1/12)<1e-10);
});

test('暂停同时冻结年龄和倒计时，恢复从剩余时间继续', () => {
  let state = advanceTime(startWaiting(),1250);
  const age = state.life.ageYears, remaining = state.life.eventRemainingMs;
  state = togglePause(state);
  assert.equal(advanceTime(state,90000),state);
  assert.equal(state.life.ageYears,age);
  assert.equal(state.life.eventRemainingMs,remaining);
  state = advanceTime(togglePause(state),1250);
  assert.equal(state.life.eventRemainingMs,remaining-1250);
  assert.equal(formatAge(state.life.ageYears),'0 年 2 个月');
});

test('倒计时和暂停状态可恢复，刷新不重选事件或生死掷骰', () => {
  const storage = memoryStorage();
  const state = togglePause(advanceTime(startWaiting(),1750));
  saveGame(storage,state);
  const loaded = loadGame(storage,species,events).state;
  assert.deepEqual(loaded,state);
  assert.equal(advanceTime(loaded,100000),loaded);
  const fired = advanceTime(togglePause(loaded),loaded.life.eventRemainingMs);
  assert.equal(fired.life.eventId,state.life.eventId);
  assert.equal(fired.life.riskRoll,state.life.riskRoll);
});

test('物种寿命支持小数；寿命早于事件到达时直接寿终，未选事件不记分', () => {
  const pool = [{...species[0],lifespan_years:1/12}];
  let state = nextEvent(beginLife(createGame(),pool,zero),pool,events,zero);
  assert.equal(state.life.lifespanSource,'species');
  state = advanceTime(state,1250,zero);
  assert.equal(state.phase,'reception');
  assert.equal(state.life.step,0); assert.equal(state.karma,0); assert.equal(state.memory,null);
  assert.equal(state.life.ageYears,1/12);
  assert.equal(state.history.length,1);
  assert.equal(validSave(state,pool,events),true);
  assert.equal(advanceTime(state,10000),state);
});

test('事件及结果展示期间仍增长年龄，寿终不会重复结算或追加选择', () => {
  for (const phase of ['event','outcome']) {
    let state = startEvent();
    if (phase==='outcome') state=choose(state,events.find(e=>e.id===state.life.eventId),'kind');
    state.life.ageYears=state.life.lifespanYears-1/12;
    state=advanceTime(state,2000,zero);
    assert.equal(state.phase,'reception');
    assert.equal(state.history.length,1);
    assert.equal(state.karma,phase==='outcome'?12:0);
    assert.equal(choose(state,events[0],'kind'),state);
    assert.equal(settleLife(state),state);
  }
});

test('走完十个事件后等待寿终，不提前结束生命或新增第十一个事件', () => {
  let state=startWaiting();
  for(let i=0;i<10;i++) {
    state=advanceTime(state,state.life.eventRemainingMs);
    state=choose(state,events.find(e=>e.id===state.life.eventId),'safe');
    state=nextEvent(state,species,events,roll(0,.999));
  }
  assert.equal(state.phase,'living');
  assert.equal(state.life.eventId,null);
  assert.equal(state.life.cause,null);
  assert.equal(validSave(state,species,events),true);
  state=advanceTime(state,1e6,zero);
  assert.equal(state.phase,'reception');
  assert.equal(state.life.step,10);
});

test('暂停中的事件仍可选择；意外死亡、揭晓和结局均不继续计时', () => {
  let state=togglePause(startEvent());
  state.life.riskRoll=0;
  state=choose(state,events.find(e=>e.id===state.life.eventId),'kind');
  assert.equal(state.life.outcome.dead,true);
  assert.equal(advanceTime(state,1000),state);
  const reveal=beginLife(createGame(),species,zero);
  assert.equal(advanceTime(reveal,1000),reveal);
  assert.equal(togglePause(reveal),reveal);
  const won=beginLife(createGame(),species,() => 1-Number.EPSILON);
  assert.equal(advanceTime(won,1000),won);
});

test('旧 v2 存档保留选择进度并以暂停时钟迁移，不猜测旧年龄', () => {
  const storage=memoryStorage();
  const old={...startEvent(),version:2};
  for(const field of ['ageYears','lifespanYears','lifespanSource','paused','eventRemainingMs']) delete old.life[field];
  storage.setItem(PREVIOUS_SAVE_KEY,JSON.stringify(old));
  const loaded=loadGame(storage,species,events);
  assert.equal(loaded.migrated,true);
  assert.equal(loaded.state.life.ageYears,0);
  assert.equal(loaded.state.life.paused,true);
  assert.equal(loaded.state.life.eventId,old.life.eventId);
  assert.equal(loaded.state.phase,'event');
});

test('无效时间和损坏时钟字段不能推进或导入', () => {
  const state=startWaiting();
  for(const elapsed of [-1,0,NaN,Infinity]) assert.equal(advanceTime(state,elapsed),state);
  for(const [key,value] of [['ageYears',-1],['lifespanYears',0],['paused','false'],['eventRemainingMs',NaN]]) {
    const bad=structuredClone(state); bad.life[key]=value;
    assert.equal(validSave(bad,species,events),false);
  }
});


test('事件弹窗只有两个按钮，隐藏超时结果不可提前主动选择', () => {
  const state = startEvent(), event = events.find(e => e.id === state.life.eventId);
  state.memory = {hazard:event.hazard,text:'记忆',source:state.life.speciesId};
  const html = renderApp(state,species,events);
  assert.equal((html.match(/data-action="choose"/g)||[]).length,2);
  assert.ok(html.includes('<dialog id="life-event"'));
  assert.ok(!html.includes('data-choice="timeout"'));
  assert.equal(choose(state,event,'timeout'),state);
});

test('主动选择立即进入无弹窗生活状态，下一个事件等待独立倒计时', () => {
  const state=startEvent(), event=events.find(e=>e.id===state.life.eventId);
  const next=resolveEvent(state,event,'safe',species,events,survive);
  assert.equal(next.phase,'living'); assert.equal(next.life.step,1);
  assert.equal(next.life.records[0].choiceId,'safe');
  assert.ok(next.life.eventRemainingMs>0);
  assert.ok(!renderApp(next,species,events).includes('<dialog id="life-event"'));
  assert.equal(resolveEvent(next,event,'safe',species,events),next);
  const fired=advanceTime(next,next.life.eventRemainingMs,survive,species,events);
  assert.equal(fired.phase,'event'); assert.notEqual(fired.life.eventId,event.id);
});

test('倒计时到零自动执行隐藏结果并仅记录一次', () => {
  let state=startEvent(); const event=events.find(e=>e.id===state.life.eventId);
  state=advanceTime(state,state.life.decisionRemainingMs-1,survive,species,events);
  assert.equal(state.phase,'event');assert.equal(state.life.decisionRemainingMs,1);
  state=advanceTime(state,1,survive,species,events);
  assert.equal(state.phase,'living');assert.equal(state.life.step,1);
  assert.equal(state.life.records[0].choiceId,'timeout');
  assert.equal(state.life.records[0].outcome,event.timeout_choice.outcome);
  assert.equal(state.life.vitality,100+event.timeout_choice.vitality_delta);
  assert.ok(validSave(state,species,events));
});

test('作答暂停和刷新保留剩余时间，旧 v3 事件补充作答时限', () => {
  let state=advanceTime(startEvent(),1500,survive,species,events);
  state=togglePause(state);
  assert.equal(advanceTime(state,50000,survive,species,events),state);
  const restored=normalizeSave(JSON.parse(JSON.stringify(state)),species,events);
  assert.equal(restored.life.decisionRemainingMs,state.life.decisionRemainingMs);
  const old=structuredClone(state);delete old.life.decisionRemainingMs;
  assert.equal(normalizeSave(old,species,events).life.decisionRemainingMs,events.find(e=>e.id===old.life.eventId).decision_seconds*1000);
});

test('隐藏选择致死立即结算，最后一段经历后不再安排弹窗', () => {
  let state=startEvent();state.life.riskRoll=0;
  state=advanceTime(state,state.life.decisionRemainingMs,survive,species,events);
  assert.equal(state.phase,'reception');assert.equal(state.history.length,1);
  assert.equal(state.life.records[0].choiceId,'timeout');
  state=startEvent();
  for(let i=0;i<10;i++) {
    const ev=events.find(e=>e.id===state.life.eventId);
    state=resolveEvent(state,ev,'safe',species,events,()=>0.5);
    if(i<9)state=advanceTime(state,state.life.eventRemainingMs,()=>0.5,species,events);
  }
  assert.equal(state.phase,'living');assert.equal(state.life.eventId,null);
  assert.equal(state.life.step,10);assert.equal(state.life.decisionRemainingMs,0);
});


test('扩充事件池物种名匹配、来源齐全，所有隐藏结果独立且可结算', () => {
  const dedicated=events.filter(e=>e.species_id);
  assert.ok(dedicated.length>=120);
  const batch=dedicated.filter(e=>e.content_batch==='species_batch_02');
  assert.equal(batch.length,60);
  const newSpecies=new Set(batch.map(e=>e.species_id));
  assert.equal(newSpecies.size,20);
  for(const id of newSpecies) {
    assert.equal(batch.filter(e=>e.species_id===id).length,3);
    assert.ok(!dedicated.some(e=>e.species_id===id&&e.content_batch!=='species_batch_02'));
  }
  assert.ok(new Set(dedicated.map(e=>e.species_id)).size>=40);
  assert.equal(new Set(events.map(e=>e.timeout_choice.outcome)).size,events.length);
  for(const ev of events) {
    const sp=species.find(s=>s.id===ev.species_id)||species[0];
    assert.equal(ev.species_name,ev.species_id?sp.name:null);
    if(ev.species_id){assert.ok(ev.ecology_note);assert.ok(ev.source_urls.length);}
    for(const option of [...ev.choices,ev.timeout_choice]) {
      let state=beginLife(createGame(),[sp],()=>0.5);
      state.phase='event';Object.assign(state.life,{eventId:ev.id,usedEvents:[ev.id],riskRoll:0.99,decisionRemainingMs:0});
      const next=resolveEvent(state,ev,option.id,species,events,()=>0.5);
      assert.equal(next.life.records.length,1,ev.id);
      assert.equal(next.life.records[0].outcome,option.outcome,ev.id);
      assert.equal(next.life.karma,option.karma_delta,ev.id);
      assert.equal(next.life.vitality,Math.min(100,100+option.vitality_delta),ev.id);
      assert.equal(next.phase,'living',ev.id);
      assert.ok(validSave(next,species,events),ev.id);
    }
  }
});

test('所有专属事件可在所属物种与对应阶段被抽到，不泄漏给其他物种', () => {
  for(const ev of events.filter(e=>e.species_id)) {
    const sp=species.find(s=>s.id===ev.species_id);
    const ageYears=ev.stage==='成年'?5:ev.stage==='暮年'?9:1;
    const life={ageYears,lifespanYears:10,step:0,usedEvents:events.filter(e=>e.id!==ev.id).map(e=>e.id)};
    assert.equal(pickEvent(events,sp,life,()=>0).id,ev.id);
    const other=species.find(s=>s.id!==sp.id&&s.category!=='human');
    assert.throws(()=>pickEvent([ev],other,{...life,usedEvents:[]},()=>0));
  }
});
