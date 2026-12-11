import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { activeSpecies, collectionCount, combineCatalog } from '../src/catalog.js';
import { drawSpecies } from '../src/gacha.js';
import { createGame, beginLife, nextEvent, advanceTime, choose } from '../src/engine.js';
import { normalizeSave, saveGame, loadGame } from '../src/storage.js';
import { collectionMarkup, renderApp } from '../src/ui.js';
const read = async name => JSON.parse(await readFile(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const current = await read('species');
const retired = await read('retired-species');
const events = await read('events');
const catalog = combineCatalog(current, retired);

test('同类替换恰好 61 条：类别数量固定、所有当前条目有数量记录、新旧 ID 不重用', () => {
  assert.deepEqual(Object.fromEntries(['invertebrate','fish','bird','mammal','human'].map(c => [c,current.filter(s => s.category === c).length])),
    {invertebrate:30,fish:25,bird:24,mammal:20,human:1});
  assert.equal(retired.length, 61);
  assert.equal(new Set(catalog.map(s => s.id)).size, 161);
  assert(current.every(s => Number.isSafeInteger(s.population_estimate) && s.population_estimate > 0));
  assert.equal(new Set(current.map(s => s.scientific_name)).size, 100);
  assert.deepEqual(activeSpecies(catalog),current);
  assert.throws(() => combineCatalog(current,[current[0]]));
});

test('退出的物种不再被抽到，旧图鉴不会自动解锁替代物种', () => {
  for (const c of ['invertebrate','fish','bird','mammal']) {
    const pool=catalog.filter(s => s.category===c);
    for (const v of [0,0.1,0.5,0.999999]) assert(!drawSpecies(pool,0,()=>v).retired);
  }
  const state=createGame([retired[0].id,current[0].id]);
  assert.equal(collectionCount(state,catalog),1);
  const markup=collectionMarkup(state,catalog,{search:'',category:'',unlocked:false,selected:null});
  assert(markup.includes('1 / 100'));
  assert(markup.includes('旧版已遇见档案 · 1 种'));
  assert(markup.includes(retired[0].name));
  assert(!markup.includes(`data-id="${retired[0].id}"`));
  const home=renderApp(state,catalog,events);
  assert(home.includes('EARTH 100'));
  assert(!home.includes('EARTH 161'));
});

test('旧物种正在经历的一世、历史、阴德与图鉴可原样恢复并继续', () => {
  // 用历史物种构造旧流程状态；仅在构造时补临时数量，旧存档本身不保存该数量。
  let state=beginLife(createGame(),[{...retired[0],population_estimate:1}],()=>0);
  state=nextEvent(state,[retired[0]],events,()=>0.9);
  state=advanceTime(state,state.life.eventRemainingMs);
  const values=new Map();
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  saveGame(storage,state);
  const restored=loadGame(storage,catalog,events).state;
  assert.deepEqual(restored,state);
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify(state)),catalog,events),state);
  assert(renderApp(restored,catalog,events).includes(retired[0].name));
  const event=events.find(e=>e.id===restored.life.eventId);
  state=choose(restored,event,'safe');
  assert.equal(state.life.step,1);
  assert.equal(state.life.speciesId,retired[0].id);
  const next=nextEvent(state,catalog,events,()=>0.9);
  assert.equal(next.life.speciesId,retired[0].id);
  assert.deepEqual(next.collection,[retired[0].id]);
});
