import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {ANIMATION_SPECIES,ANIMATION_STAGES,animalSVG} from '../src/animal-scenes.js';
const species=JSON.parse(await readFile(new URL('../data/species.json',import.meta.url),'utf8'));
test('animation catalog covers every current ID exactly once and matches names',()=>{
 assert.deepEqual(ANIMATION_SPECIES.map(x=>x.id).sort(),species.map(x=>x.id).sort());
 for(const s of species)assert.equal(ANIMATION_SPECIES.find(x=>x.id===s.id).name,s.name);
});
test('all three stages export complete distinct art and no invalid coordinates',async()=>{
 const files=['young','adult','elder'];
 for(const item of ANIMATION_SPECIES){
  const frames=ANIMATION_STAGES.map(stage=>animalSVG(item.id,stage));
  assert.equal(new Set(frames).size,3,item.id);
  for(const [i,svg] of frames.entries()){
   assert.ok(svg.includes('<path')&&svg.includes('<title>'),item.id);
   assert.doesNotMatch(svg,/NaN|undefined|Infinity/,item.id);
   assert.equal(await readFile(new URL(`../assets/animations/${item.id}-${files[i]}.svg`,import.meta.url),'utf8'),svg,`stale exported asset: ${item.id}`);
  }
 }
});
test('unknown IDs fall back safely and invalid stage uses adult art',()=>{
 assert.equal(animalSVG('missing_species'),'');
 assert.equal(animalSVG('mammal_001','unknown'),animalSVG('mammal_001','成年'));
 assert.match(animalSVG('human_001','成年',true),/class="animal-scene is-paused"/);
});
