import { ANIMATION_SPECIES, ANIMATION_STAGES, animalSVG } from './animal-scenes.js';
const gallery=document.querySelector('#gallery');
const stages=new Map(ANIMATION_SPECIES.map(s=>[s.id,'成年']));
let paused=false;
const search=document.querySelector('#species-search');
const category=document.querySelector('#category-filter');
const batch=document.querySelector('#batch-filter');
// Only animate cards near the viewport; the complete gallery remains searchable.
const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)entry.target.classList.toggle('is-offscreen',!entry.isIntersecting);
},{rootMargin:'180px'});
function card(item,index){
  const stage=stages.get(item.id);
  return `<article id="${item.id}" class="animation-card" data-species="${item.id}"><div class="art-frame"><span class="art-number">${String(index+1).padStart(2,'0')} / ${ANIMATION_SPECIES.length}</span><div data-art>${animalSVG(item.id,stage,paused)}</div></div><div class="card-copy"><div class="card-heading"><h2>${item.name}</h2><span class="stage-label">${stage}</span></div><p class="latin">${item.latin}</p><div class="scene-caption"><span>${item.habitat}</span><b>${item.actions[ANIMATION_STAGES.indexOf(stage)]}</b></div></div><div class="card-controls" role="group" aria-label="${item.name}生长阶段">${ANIMATION_STAGES.map(s=>`<button data-local-stage="${s}" aria-pressed="${s===stage}">${s}</button>`).join('')}</div></article>`;
}
function applyFilters(){
  const query=search.value.trim().toLocaleLowerCase();let count=0;
  gallery.querySelectorAll('.animation-card').forEach((article,index)=>{
    const item=ANIMATION_SPECIES[index];
    const itemBatch=index<10?'1':index<30?'2':'3';
    article.hidden=!(category.value==='all'||item.id.split('_')[0]===category.value)||!(batch.value==='all'||itemBatch===batch.value)||!`${item.name} ${item.latin} ${item.id}`.toLocaleLowerCase().includes(query);
    if(!article.hidden)count++;
  });
  document.querySelector('#filter-count').textContent=`显示 ${count} / ${ANIMATION_SPECIES.length} 个条目`;
  document.querySelector('#no-results').hidden=count>0;
}
function render(){
  observer.disconnect();gallery.innerHTML=ANIMATION_SPECIES.map(card).join('');
  gallery.querySelectorAll('.animation-card').forEach(article=>{article.classList.add('is-offscreen');observer.observe(article);});
  applyFilters();syncPause();
}
function syncPause(){gallery.classList.toggle('is-paused',paused||document.hidden);}
document.querySelector('#global-stages').addEventListener('click',event=>{
  const button=event.target.closest('[data-stage]');if(!button)return;
  for(const item of ANIMATION_SPECIES)stages.set(item.id,button.dataset.stage);
  document.querySelectorAll('[data-stage]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  render();
});
gallery.addEventListener('click',event=>{
  const button=event.target.closest('[data-local-stage]');if(!button)return;
  const article=button.closest('[data-species]');const id=article.dataset.species;
  stages.set(id,button.dataset.localStage);
  article.querySelector('[data-art]').innerHTML=animalSVG(id,stages.get(id),paused);
  article.querySelector('.stage-label').textContent=stages.get(id);
  article.querySelector('.scene-caption b').textContent=ANIMATION_SPECIES.find(s=>s.id===id).actions[ANIMATION_STAGES.indexOf(stages.get(id))];
  article.querySelectorAll('[data-local-stage]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  document.querySelectorAll('[data-stage]').forEach(b=>b.setAttribute('aria-pressed',String([...stages.values()].every(s=>s===b.dataset.stage))));
});
document.querySelector('#pause').addEventListener('click',event=>{
  paused=!paused;event.currentTarget.setAttribute('aria-pressed',String(paused));event.currentTarget.textContent=paused?'▷ 继续动画':'Ⅱ 暂停动画';
  gallery.querySelectorAll('.animal-scene').forEach(svg=>svg.classList.toggle('is-paused',paused));syncPause();
});
document.addEventListener('visibilitychange',syncPause);
search.addEventListener('input',applyFilters);
category.addEventListener('change',applyFilters);
batch.addEventListener('change',applyFilters);
render();
const anchor=document.getElementById(decodeURIComponent(location.hash.slice(1)));
if(anchor?.classList.contains('animation-card'))anchor.scrollIntoView();
