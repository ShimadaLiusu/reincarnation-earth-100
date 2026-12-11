import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from '../src/clock.js';

test('时钟使用经过时间，启动幂等，后台停表，恢复不补算，停止清除定时器', t => {
  t.mock.timers.enable({apis:['setInterval','Date'], now:0});
  const ticks = [], logs = [];
  let active = true;
  const clock = createClock({ now:() => Date.now(), onTick:ms=>ticks.push(ms), canRun:()=>active,
    intervalMs:200, logger:{info:(...args)=>logs.push(args),error:()=>assert.fail('unexpected error')} });
  clock.start(); clock.start();
  t.mock.timers.tick(200);
  assert.deepEqual(ticks,[200]);
  active = false;
  t.mock.timers.tick(5000);
  assert.equal(ticks.length,1);
  active = true; clock.reset();
  t.mock.timers.tick(200);
  assert.equal(ticks.at(-1),200);
  clock.stop(); clock.stop();
  const count = ticks.length;
  t.mock.timers.tick(5000);
  assert.equal(ticks.length,count);
  assert.deepEqual(logs.map(log=>log[0]),['[life-clock] service started','[life-clock] service stopped']);
});

test('时钟使用 unref，防重入，异常被记录且后续 tick 仍能运行', () => {
  let callback, now = 0, called = 0, unref = 0, cancelled = 0;
  const errors = [];
  const handle = {unref:()=>unref++};
  const clock = createClock({ now:()=>now, schedule:fn=>{callback=fn;return handle;},
    cancel:value=>{assert.equal(value,handle);cancelled++;},
    logger:{info:()=>{},error:(...args)=>errors.push(args)},
    onTick:()=>{called++;clock.flush();if(called===1)throw new Error('expected');} });
  clock.start(); now=200; callback();
  assert.equal(called,1); assert.equal(errors.length,1); assert.equal(unref,1);
  now=400; callback(); assert.equal(called,2);
  clock.stop(); assert.equal(cancelled,1);
  now=600; callback(); assert.equal(called,2);
});
