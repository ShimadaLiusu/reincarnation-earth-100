const {chromium}=require('C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'});
 try{
 const page=await browser.newPage({viewport:{width:1380,height:1000}});const errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)});
 await page.goto('http://127.0.0.1:4173/animations.html');await page.locator('.animal-scene').last().waitFor();
 assert.equal(await page.locator('.animal-scene').count(),100);
 await page.screenshot({path:'research/animations/adult-desktop.png',fullPage:false});
 for(const stage of ['幼年','成年','暮年']){
 await page.locator(`#global-stages [data-stage="${stage}"]`).click();
 assert.equal(await page.locator('.stage-label').allTextContents().then(a=>a.filter(x=>x===stage).length),100);
 const valid=await page.locator('.animal-scene').evaluateAll(svgs=>svgs.every(svg=>!new DOMParser().parseFromString(new XMLSerializer().serializeToString(svg),'image/svg+xml').querySelector('parsererror')));
 assert.ok(valid);
 const overflow=await page.locator('.animal-scene').evaluateAll(svgs=>svgs.flatMap(svg=>{
 const frame=svg.getBoundingClientRect();return [...svg.querySelectorAll('path,ellipse,circle,rect')].filter(el=>{
 const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&(r.left<frame.left-3||r.right>frame.right+3||r.top<frame.top-3||r.bottom>frame.bottom+3);
 }).map(el=>({species:svg.getAttribute('aria-label'),path:el.getAttribute('d')}));
 }));assert.deepEqual(overflow,[],`out-of-frame shapes in ${stage}`);
 await page.screenshot({path:`research/animations/${stage}-desktop.png`,fullPage:false});
 }
 await page.locator('#pause').click();
 const playing=await page.evaluate(()=>[...document.querySelectorAll('.animal-scene *')].filter(e=>getComputedStyle(e).animationName!=='none').some(e=>getComputedStyle(e).animationPlayState!=='paused'));
 assert.equal(playing,false);
 await page.locator('.card-controls').first().locator('[data-local-stage="幼年"]').click();
 assert.equal(await page.locator('.stage-label').first().textContent(),'幼年');
 assert.equal(await page.locator('.stage-label').nth(1).textContent(),'暮年');
 await page.locator('#pause').click();
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'research/animations/mobile.png',fullPage:false});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.animal-scene *')].some(e=>getComputedStyle(e).animationName!=='none')),false);
 // Catalog filters retain stage selections and handle empty results.
 await page.locator('#batch-filter').selectOption('3');
 assert.equal(await page.locator('.animation-card:visible').count(),70);
 await page.locator('#category-filter').selectOption('fish');
 assert.equal(await page.locator('.animation-card:visible').count(),22);
 await page.locator('#species-search').fill('绿鲟');
 assert.equal(await page.locator('.animation-card:visible').count(),1);
 await page.locator('#species-search').fill('不存在的动物');
 assert.equal(await page.locator('.animation-card:visible').count(),0);
 assert.ok(await page.locator('#no-results').isVisible());
 await page.locator('#species-search').fill('');
 await page.locator('#category-filter').selectOption('all');
 await page.locator('#batch-filter').selectOption('all');
 assert.equal(await page.locator('.animation-card:visible').count(),100);
 // Independent SVG assets parse as SVG XML.
 const exports=await page.evaluate(async()=>{
 const {ANIMATION_SPECIES}=await import('/src/animal-scenes.js');let count=0;
 for(const sp of ANIMATION_SPECIES)for(const stage of ['young','adult','elder']){
 const r=await fetch(`/assets/animations/${sp.id}-${stage}.svg`);if(!r.ok)throw Error(r.url);
 if(new DOMParser().parseFromString(await r.text(),'image/svg+xml').querySelector('parsererror'))throw Error('invalid SVG');count++;
 }return count;});assert.equal(exports,300);
 // Real game phase crossing updates only the scene, and pause/guide freeze motion.
 await page.addInitScript(()=>{const s=sessionStorage.getItem('animation-test');if(s){localStorage.setItem('earth100.save.v3',s);sessionStorage.removeItem('animation-test')}});
 await page.evaluate(async()=>{
 const en=await import('/src/engine.js');const sp=await(await fetch('/data/species.json')).json();const ev=await(await fetch('/data/events.json')).json();
 let s=en.nextEvent(en.beginLife(en.createGame(),sp.filter(x=>x.id==='bird_011'),()=>.5),sp,ev,()=>.5);
 s.life.ageYears=2.99;s.life.eventRemainingMs=100000;
 sessionStorage.setItem('animation-test',JSON.stringify(s));});
 await page.goto('http://127.0.0.1:4173/index.html');
 await page.locator('[data-animation-stage="成年"]').waitFor();
 await page.locator('[data-action="pause"]').click();assert.equal(await page.locator('.species-animation.is-paused').count(),1);
 await page.locator('[data-action="pause"]').click();
 await page.locator('[data-action="help"]').click();assert.equal(await page.locator('.species-animation.is-paused').count(),1);
 await page.locator('#help [data-action="close-modal"]').click();assert.equal(await page.locator('.species-animation.is-paused').count(),0);
 assert.deepEqual(errors,[]);console.log('PASS: 100 entries / 300 stages; SVG XML; local/global switches; pause; reduced motion; mobile; live game stage change; guide pause; no console errors.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
