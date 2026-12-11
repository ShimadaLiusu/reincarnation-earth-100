import fs from 'node:fs';
import {createGame,beginLife,nextEvent,advanceTime,resolveEvent} from '../../src/engine.js';
import {choicesFor} from '../../src/events.js';
import {TIME_CONFIG} from '../../src/config.js';
const species=JSON.parse(fs.readFileSync(new URL('../../data/species.json',import.meta.url)));
const events=JSON.parse(fs.readFileSync(new URL('../../data/events.json',import.meta.url)));
let seed=20261210;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const summary=a=>{a.sort((a,b)=>a-b);return {mean:+(a.reduce((s,x)=>s+x,0)/a.length).toFixed(1),median:a[Math.floor(a.length*.5)],p10:a[Math.floor(a.length*.1)],p90:a[Math.floor(a.length*.9)]}};
for(const mode of ['good','random','safe']){
 const first=[],final=[],allLives=[];let wins=0;
 for(let run=0;run<1000;run++){
  let s=createGame();let counted=0;
  while(s.phase!=='ending'){
   if(s.phase==='home'||s.phase==='reception')s=beginLife(s,species,rng);
   else if(s.phase==='reveal')s=nextEvent(s,species,events,rng);
   else if(s.phase==='living')s=advanceTime(s,s.life.eventId?s.life.eventRemainingMs:(s.life.lifespanYears-s.life.ageYears)*TIME_CONFIG.REAL_SECONDS_PER_YEAR*1000+1,rng,species,events);
   else if(s.phase==='event'){
    s=advanceTime(s,2000,rng,species,events);
    if(s.phase==='event'){
     const event=events.find(e=>e.id===s.life.eventId),choices=choicesFor(event,s.memory,s.life.memoryUsed);
     const choice=mode==='random'?choices[Math.floor(rng()*choices.length)]:[...choices].sort((a,b)=>mode==='good'?b.karma_delta-a.karma_delta:a.survival_risk-b.survival_risk||b.vitality_delta-a.vitality_delta)[0];
     s=resolveEvent(s,event,choice.id,species,events,rng);
    }
   }else throw Error(s.phase);
   while(counted<s.history.length){const life=s.history[counted];if(life.speciesId!=='human_001'){allLives.push(life.karma);if(counted===0)first.push(life.karma)}counted++}
  }
  wins+=s.won?1:0;final.push(s.karma);
 }
 console.log(JSON.stringify({mode,runs:1000,firstLife:summary(first),allNonhumanLives:summary(allLives),endOfRun:summary(final),wins}));
}
console.log(JSON.stringify({visibleRewardRange:[Math.min(...events.flatMap(e=>e.choices.map(c=>c.karma_delta))),Math.max(...events.flatMap(e=>e.choices.map(c=>c.karma_delta)))]}));
