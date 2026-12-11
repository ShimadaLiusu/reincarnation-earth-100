const { chromium } = require('C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({headless:true, channel:'msedge'});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:900}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:4173/');
    await page.locator('[data-action="draw"]').waitFor();
    await page.addInitScript(()=>{const seed=sessionStorage.getItem('test-event-seed');if(seed){localStorage.setItem('earth100.save.v3',seed);sessionStorage.removeItem('test-event-seed');}});
    async function seed(decisionMs,paused) {
      await page.evaluate(async ({decisionMs,paused})=>{
        const engine=await import('/src/engine.js');
        const sp=await (await fetch('/data/species.json')).json();
        const ev=await (await fetch('/data/events.json')).json();
        let state=engine.nextEvent(engine.beginLife(engine.createGame(),sp,()=>0),sp,ev,()=>0.5);
        state=engine.advanceTime(state,state.life.eventRemainingMs);
        state.life.decisionRemainingMs=decisionMs;state.life.paused=paused;state.life.riskRoll=0.99;
        sessionStorage.setItem('test-event-seed',JSON.stringify(state));
      },{decisionMs,paused});
      await page.reload();await page.locator('#life-event[open]').waitFor();
    }
    await seed(12000,true);
    assert.equal(await page.locator('#life-event [data-action="choose"]').count(),2);
    await page.keyboard.press('Escape');assert.equal(await page.locator('#life-event[open]').count(),1);
    await page.screenshot({path:'research/events/event-desktop.png'});
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:'research/events/event-mobile.png'});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.locator('#life-event [data-choice="safe"]').click();
    assert.equal(await page.locator('#life-event').count(),0);
    assert.equal(await page.locator('.last-experience').count(),1);
    assert.equal(await page.locator('.life-animation').count(),1);
    await page.screenshot({path:'research/events/living-mobile.png'});
    await seed(1400,true);
    await page.waitForTimeout(1800);
    assert.equal(await page.locator('[data-decision-countdown]').innerText(),'2 秒');
    await page.locator('#life-event [data-action="pause"]').click();
    await page.waitForTimeout(350);
    await page.reload();
    await page.locator('.last-experience').waitFor({timeout:5000});
    assert.equal(await page.locator('#life-event').count(),0);
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('earth100.save.v3')));
    assert.equal(saved.life.records[0].choiceId,'timeout');assert.equal(saved.life.step,1);
    await page.locator('#life-event[open]').waitFor({timeout:15000});
    assert.equal(await page.locator('#life-event [data-action="choose"]').count(),2);
    assert.deepEqual(errors,[]);
    console.log('PASS: desktop/mobile modal, two choices, Escape guard, manual close, pause, reload, timeout, next event; no browser errors');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
