import { BATCH_TWO_SPECIES, drawBatchTwo } from './animal-scenes-batch2.js';
import { REMAINING_SPECIES, drawRemaining } from './animal-scenes-remaining.js';
// 原创代码绘制的 SVG 插画。阶段为游戏叙事，不是精确发育学模型。
export const ANIMATION_SPECIES = [
  {id:'invertebrate_001',name:'南极磷虾',latin:'Euphausia superba',habitat:'冰下的微光',kind:'krill',scene:'icewater',color:'#d88775',actions:['初识洋流','轻摆游足','缓游歇息']},
  {id:'fish_030',name:'魔鬼洞鳉',latin:'Cyprinodon diabolis',habitat:'岩台边的小天地',kind:'fish',scene:'spring',color:'#619cab',actions:['浅水探索','摆尾巡游','岩边慢游']},
  {id:'bird_011',name:'帝企鹅',latin:'Aptenodytes forsteri',habitat:'南极的一小片晴天',kind:'penguin',scene:'ice',color:'#edbc66',actions:['绒羽小步','轻摆鳍肢','安静看雪']},
  {id:'bird_010',name:'大红鹳',latin:'Phoenicopterus roseus',habitat:'浅滩的粉色倒影',kind:'flamingo',scene:'lagoon',color:'#d98c91',actions:['灰羽探水','低头觅食','浅滩休憩']},
  {id:'mammal_003',name:'大熊猫',latin:'Ailuropoda melanoleuca',habitat:'竹林的午后',kind:'panda',scene:'bamboo',color:'#60836b',actions:['抱住一根竹','慢慢嚼竹叶','竹影下小憩']},
  {id:'mammal_015',name:'家猫',latin:'Felis catus',habitat:'有阳光的窗边',kind:'cat',scene:'home',color:'#ca9669',actions:['好奇的小尾巴','悠闲摇尾','晒太阳打盹']},
  {id:'mammal_017',name:'海獭',latin:'Enhydra lutris',habitat:'海藻间的漂浮日记',kind:'otter',scene:'kelp',color:'#9b775b',actions:['漂浮练习','抱石敲贝','轻轻随浪']},
  {id:'mammal_018',name:'蓝鲸',latin:'Balaenoptera musculus',habitat:'深蓝里的呼吸',kind:'whale',scene:'ocean',color:'#648f9d',actions:['小小的远航','深海巡游','从容游过']},
  {id:'mammal_012',name:'长颈鹿',latin:'Giraffa spp.',habitat:'树梢上的餐桌',kind:'giraffe',scene:'savanna',color:'#bf9451',actions:['长腿初体验','探向一片叶','树荫里歇脚']},
  {id:'mammal_005',name:'雪豹',latin:'Panthera uncia',habitat:'雪线之上的慢时光',kind:'snowleopard',scene:'mountain',color:'#8e9a9e',actions:['毛茸茸的探索','尾巴平衡术','围着尾巴休息']}
];
ANIMATION_SPECIES.push(...BATCH_TWO_SPECIES);
ANIMATION_SPECIES.push(...REMAINING_SPECIES);
export const ANIMATION_STAGES = ['幼年','成年','暮年'];
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ellipse=(x,y,rx,ry,fill,extra='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const circle=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const path=(d,fill,stroke='',w=3,extra='')=>`<path d="${d}" fill="${fill}" ${stroke?`stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`:''} ${extra}/>`;
function eye(x,y,old=false) {return old?path(`M${x-3} ${y}q3 3 6 0`,'none','#354643',2):`<g class="as-blink">${circle(x,y,3,'#354643')}${circle(x+1,y-1,.9,'#fffdf6')}</g>`;}
const sceneCSS=`
.animal-scene .as-float{animation:as-float var(--period,5s) ease-in-out infinite}
.animal-scene .as-breathe{animation:as-breathe var(--period,5s) ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
.animal-scene .as-tail{animation:as-tail calc(var(--period,5s)*.65) ease-in-out infinite;transform-box:fill-box;transform-origin:0% 50%}
.animal-scene .as-flipper{animation:as-fin calc(var(--period,5s)*.8) ease-in-out infinite;transform-box:fill-box;transform-origin:50% 0%}
.animal-scene .as-nod{animation:as-nod var(--period,5s) ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
.animal-scene .as-blink{animation:as-blink 6s infinite;transform-box:fill-box;transform-origin:center}
.animal-scene .as-bubble{animation:as-bubble 7s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.animal-scene .as-leaf{animation:as-leaf 6s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
.animal-scene .as-hammer{animation:as-hammer 2.5s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
.animal-scene .as-shell{animation:as-shell var(--period,5s) ease-in-out infinite;transform-box:fill-box;transform-origin:50% 0%}
.animal-scene .as-wave{animation:as-wave var(--period,5s) ease-in-out infinite;transform-box:fill-box;transform-origin:0% 100%}
.animal-scene.is-paused *, .is-paused .animal-scene *{animation-play-state:paused!important}
@keyframes as-float{0%,100%{transform:translate(-5px,1px)}50%{transform:translate(6px,-5px)}}
@keyframes as-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.015,1.025)}}
@keyframes as-tail{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(7deg)}}
@keyframes as-fin{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(9deg)}}
@keyframes as-nod{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(4deg)}}
@keyframes as-blink{0%,43%,47%,100%{transform:scaleY(1)}45%{transform:scaleY(.12)}}
@keyframes as-bubble{0%,100%{transform:translateY(4px);opacity:.2}50%{transform:translateY(-12px);opacity:.65}}
@keyframes as-leaf{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(4deg)}}
@keyframes as-hammer{0%,40%,100%{transform:translateY(0)}25%{transform:translateY(-7px)}35%{transform:translateY(2px)}}
@keyframes as-shell{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.94)}}
@keyframes as-wave{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(8deg)}}
@media(prefers-reduced-motion:reduce){.animal-scene *{animation:none!important}}
`;
function background(type) {
  const aquatic=['icewater','spring','kelp','ocean'].includes(type);
  const bg=({ice:'#eef5f4',icewater:'#e7f2f1',spring:'#e6eeeb',lagoon:'#f5ece7',bamboo:'#edf2e7',home:'#f5ecde',kelp:'#e9f2ed',ocean:'#e6eff2',savanna:'#f4efde',mountain:'#edf0f0'})[type];
  let art=`<rect width="420" height="280" rx="24" fill="${bg}"/>`;
  if(aquatic){
    art+=path('M0 210Q85 182 170 218T420 208V280H0Z',type==='ocean'?'#d2e3e9':'#cedfd9');
    art+=path('M30 60Q110 42 180 62M265 82Q320 70 382 79','none','#fffdf6',2,'opacity=".6"');
    art+=`<g class="as-bubble" fill="none" stroke="#91b7b7" stroke-width="2"><circle cx="72" cy="105" r="5"/><circle cx="342" cy="140" r="7"/><circle cx="350" cy="110" r="3"/></g>`;
    if(type==='icewater')art+=path('M0 0H420V27L345 38 310 26 248 45 203 27 150 39 89 23 34 39 0 26Z','#fcfdf8');
    if(type==='spring')art+=`${ellipse(75,238,55,17,'#b4c2b7')}${ellipse(330,235,60,18,'#b3c4be')}`;
    if(type==='kelp')art+=`<g class="as-leaf">${path('M49 251Q70 200 49 158M363 253Q337 213 363 176','none','#759b84',5)}${ellipse(47,183,10,24,'#8aac91','transform="rotate(-26 47 183)"')}${ellipse(65,217,10,23,'#9cb69c','transform="rotate(32 65 217)"')}${ellipse(352,209,9,25,'#86a98b','transform="rotate(-25 352 209)"')}</g>`;
  } else {
    art+=circle(338,59,26,type==='home'?'#edce91':'#e6d6aa');
    art+=path('M0 216Q95 191 196 218T420 213V280H0Z',type==='ice'||type==='mountain'?'#dce6e4':'#e0e4ce');
    if(type==='ice'||type==='mountain')art+=path('M0 202L84 92 153 190 238 78 342 195 420 145V233H0Z','#d3dfdf')+path('M53 133L84 92 114 137 87 128Z M206 121L238 78 275 127 241 113Z','#fffdf8');
    if(type==='bamboo')art+=`<g class="as-leaf" stroke="#9fb697" stroke-width="7">${path('M54 236V66M81 244V98M357 240V66','none','#9fb697',7)}</g><g fill="#7f9f7f">${path('M55 111Q17 77 26 70Q58 74 55 111M81 155Q119 111 126 126Q115 151 81 155M356 122Q319 87 320 107Q330 128 356 122','#8eaa87')}</g>`;
    if(type==='home')art+=`<rect x="39" y="38" width="94" height="115" rx="44" fill="#dbe5de"/><path d="M86 39V151M40 96H132" stroke="#fffaf0" stroke-width="6"/>${path('M70 153L34 234H202L129 153Z','#f5dcaa')}${ellipse(214,225,117,20,'#d9bf9e')}`;
    if(type==='savanna')art+=path('M352 221L342 82M341 128L306 92','none','#b0a082',8)+ellipse(333,76,65,23,'#a9b38b')+ellipse(303,85,34,15,'#b7c19c');
    if(type==='lagoon')art+=path('M0 227Q97 211 204 232T420 225V280H0Z','#d4e3dd')+path('M42 234L49 180M53 236L65 193M358 240L349 191','none','#a9b49b',3);
  }
  return art;
}
function animal(kind,young,old) {
  const extra=drawBatchTwo(kind,young,old,{ellipse,circle,path,eye});
  if(extra)return extra;
  const head=young?1.12:1;
  if(kind==='krill')return `<g class="as-float">${path('M-100 6Q-114-12-126-5L-114 13-133 25Q-113 30-96 17','#d99783')}<g class="as-tail">${path('M-103 12Q-55 24 15-3L40 15Q-22 58-103 12','#dc9681')}${[-72,-51,-30,-9].map(x=>path(`M${x} 17l8 13`,'none','#bc7867',2)).join('')}</g>${ellipse(40,6,38,23,young?'#e9af99':'#d98e78')}${path('M66-7L93-13 78 1','#d98e78')}${eye(66,-6,old)}${path('M76 2Q117-43 145-32M71 7Q116-16 144 1','none','#bf7c6d',2)}<g class="as-flipper">${[0,15,30,45,60].map(x=>path(`M${x} 24l-9 22 11 6`,'none','#bd806d',2)).join('')}</g>${ellipse(37,1,23,10,'#f5c9b4','opacity=".5"')}</g>`;
  if(kind==='fish')return `<g class="as-float"><g class="as-tail">${path('M-60 2L-107-31Q-98 0-107 32L-59 14Z',young?'#b4ceca':'#73a5aa')}</g>${path('M-18-22L3-48 37-25M-8 27L13 45 37 24',young?'#afc9c5':'#82b3b9')}${ellipse(0,4,77,35,young?'#a8c4bc':old?'#8caeaf':'#72a6b2')}${path('M-61 17Q-3 46 63 14Q30 42-25 36Z','#d8e4d8')}${path('M-43-8Q-1-21 39-10','none','#b3d4d5',3)}${eye(51,-2,old)}${path('M71 13l6-2M33-6Q27 8 35 20','none','#4f7d85',2)}<g class="as-flipper">${path('M12 4Q-10 10-17 25Q11 22 21 10','#57909b')}</g></g>`;
  if(kind==='penguin') { const coat=young?'#a6afb1':old?'#526368':'#34484d';return `<g class="as-breathe">${ellipse(-20,53,24,9,'#aa8970')}${ellipse(22,53,24,9,'#aa8970')}${ellipse(0,0,48,62,coat)}${ellipse(0,10,33,44,young?'#d7dcda':'#f7f6e8')}<g class="as-flipper">${path('M-40-22Q-78-1-59 33Q-43 20-32-7',coat)}${path('M40-22Q78-1 59 33Q43 20 32-7',coat)}</g><g class="as-nod"><g transform="translate(0 -48) scale(${head})">${circle(0,0,30,young?'#566568':coat)}${ellipse(0,9,23,20,young?'#eef1e9':'#f4efe0')}${!young?path('M-25 5Q-38 23-18 26L-13 13M25 5Q38 23 18 26L13 13','#e6b260'):''}${eye(-10,0,old)}${eye(10,0,old)}${path('M-6 10L0 18 7 10Z','#c59259')}</g></g></g>`;}
  if(kind==='flamingo'){const pink=young?'#b2b5ad':old?'#c99fa0':'#e4a1a5';return `<g class="as-breathe">${path(young?'M-5 25V67M17 24L18 66':'M-9 18L-12 78M12 18L23 50 5 56','none',young?'#9b9e8e':'#bd8583',4)}${path('M-12 78l14 0','none','#a77870',3)}${ellipse(0,-3,46,29,pink)}${path('M-35-8Q-7-5 17 15Q-18 24-35-8',young?'#c7c9bc':'#efd0c6')}<g class="as-nod">${path('M28-14C64-24 12-72 50-88','none',pink,16)}<g transform="translate(52 -89) scale(${head})">${ellipse(0,0,17,15,pink)}${path('M12 3Q36 3 29 24L20 26Q26 13 12 12','#f4e9d4')}${path('M27 14Q34 19 29 24L20 26 24 14Z','#414a48')}${eye(5,-3,old)}</g></g></g>`;}
  if(kind==='panda')return `<g class="as-breathe">${ellipse(0,14,52,45,'#f6f3e8')}${ellipse(-33,42,26,20,'#46534d')}${ellipse(33,42,26,20,'#46534d')}${ellipse(-38,5,16,33,'#46534d','transform="rotate(-22 -38 5)"')}${ellipse(37,8,16,30,'#46534d','transform="rotate(30 37 8)"')}<g class="as-nod"><g transform="translate(0 -35) scale(${head})">${circle(-29,-25,14,'#46534d')}${circle(29,-25,14,'#46534d')}${ellipse(0,0,43,36,old?'#e8e6d8':'#faf7eb')}${ellipse(-17,0,12,16,'#58665b','transform="rotate(27 -17 0)"')}${ellipse(17,0,12,16,'#58665b','transform="rotate(-27 17 0)"')}${circle(-15,-2,3,'#faf7eb')}${circle(15,-2,3,'#faf7eb')}${eye(-15,-2,old)}${eye(15,-2,old)}${ellipse(0,15,7,4,'#394e43')}${path('M0 19v5m-8 0q8 7 16 0','none','#6d7665',2)}</g></g><g class="as-leaf">${path('M17 48L62-37','none','#88a06d',5)}${path('M47-5Q58-31 81-29Q70-8 47-5M39 10Q17-18 14-5Q20 11 39 10','#71946a')}</g></g>`;
  if(kind==='cat'||kind==='snowleopard'){const snow=kind==='snowleopard',fur=snow?(old?'#c2c9c7':'#b8c4c3'):(old?'#c8ac8c':'#d8ab7c'),dark=snow?'#788d90':'#b68153';return `<g class="as-breathe"><g class="as-tail">${path(snow?'M38 30Q113 64 106 18Q102-2 84 10':'M38 29Q97 49 91-9Q88-34 75-19','none',fur,snow?20:13)}${snow?path('M96 39l10-7M94 16l10-4','none',dark,5):path('M89 1l-11-2M90 17l-12-1','none',dark,5)}</g>${ellipse(0,17,55,33,fur)}${ellipse(-30,44,23,10,fur)}${ellipse(24,44,25,10,fur)}${snow?[-25,0,25].map((x,i)=>`<g fill="none" stroke="${dark}" stroke-width="3">${ellipse(x,10+i%2*11,5,4,'none')}${ellipse(x+8,28,4,3,'none')}</g>`).join(''):path('M0-12l5 18M17-10l4 16M33-4l1 13','none',dark,5)}<g class="as-nod"><g transform="translate(-38 -14) scale(${head})">${path('M-27-7L-27-36-9-22M8-22L28-34 28-5',fur)}${path('M-23-23L-22-31-13-23M14-24L23-29 24-21','#d1aaa2')}${ellipse(0,0,35,28,fur)}${ellipse(0,12,21,12,snow?'#e3e7de':'#efdbc0')}${eye(-12,-1,old)}${eye(12,-1,old)}${path('M-4 8L0 12 4 8Z','#7b6259')}${path('M0 12v5m-6 0q6 5 12 0M-20 10l-22-4M-20 15l-22 2M20 10l19-4','none','#7e8274',1.5)}${snow?circle(-20,8,2,dark)+circle(21,9,2,dark):path('M-7-24l3 10M4-24l-1 9','none',dark,4)}</g></g></g>`;}
  if(kind==='otter')return `<g class="as-float">${path('M70 17Q116 19 113 33Q88 40 60 29','#927859')}${ellipse(12,14,75,27,old?'#b39c7f':'#9e8061')}${ellipse(0,5,44,18,'#c7ad89')}<g class="as-nod"><g transform="translate(-67 -3) scale(${head})">${circle(-21,-19,9,'#9b805f')}${circle(17,-22,9,'#9b805f')}${ellipse(0,0,30,26,young?'#c5b499':'#b7a284')}${ellipse(-2,12,20,11,'#e0d0b1')}${eye(-12,-3,old)}${eye(10,-4,old)}${ellipse(-1,9,5,3,'#4b5148')}${path('M-18 9l-20-5M-17 14l-20 2M16 10l16-5','none','#7c7d69',1.4)}</g></g>${ellipse(61,21,21,10,'#7d6d54')}<g class="${young||old?'as-breathe':'as-hammer'}">${ellipse(-1,-6,17,9,'#8c9c96')}${ellipse(-15,-1,14,7,'#8f7759')}${ellipse(15,-1,14,7,'#8f7759')}</g>${path('M36 2q12-18 24 0q-9 11-24 0','#e2cfad')}${path('M40 0l9 4 8-4','none','#b5a88b',1.5)}</g>`;
  if(kind==='whale')return `<g class="as-float"><g class="as-tail">${path('M64 2Q100 3 111-17Q123-24 145-18L126-4 146 11Q127 15 112 2Q99 32 68 32Z',old?'#8aa4ac':'#709ca9')}</g>${path('M-116-15C-91-56 13-47 68-5L94 17Q52 58-47 42Q-117 37-116-15Z',young?'#8cabb5':old?'#8da6ae':'#6d97a7')}${path('M-112 12Q-49 42 68 14Q19 55-53 39Q-103 33-112 12','#bacfd2')}${path('M-98 18Q-49 41 15 33M-91 26Q-48 43-3 37','none','#8fadb4',1.4)}<g class="as-flipper">${path('M-13 18Q1 68 30 63Q16 29 11 19','#6d94a1')}</g>${path('M52-11l5-17 12 23','#7299a7')}${eye(-84,3,old)}${path('M-112 11Q-93 21-68 17','none','#537b88',2)}${circle(-66,-20,3,'#aac5cb')}${circle(-48,-25,2,'#aac5cb')}${circle(-38,-18,2,'#aac5cb')}</g>`;
  if(kind==='giraffe')return `<g class="as-breathe">${path('M-40 20L-48 78M-22 25L-23 78M25 23L31 78M40 18L48 78','none','#c5a467',10)}${path('M-49 79h9M-26 79h9M28 79h9M45 79h9','none','#796d50',5)}${ellipse(-7,0,55,30,'#d8b879')}${path('M-58-5Q-80 4-73 37','none','#b28a51',3)}${ellipse(-73,39,5,9,'#7d6e4d')}<g class="as-nod">${path('M16 6L25-94 45-92 40 15Z','#d8b879')}<g transform="translate(40 -100) scale(${head})">${path('M-8-10l-3-20M10-10l2-20','none','#b28f5a',4)}${circle(-11,-31,4,'#7a7054')}${circle(12,-31,4,'#7a7054')}${ellipse(-18,-9,13,7,'#d8b879','transform="rotate(25 -18 -9)"')}${ellipse(27,-10,13,7,'#d8b879','transform="rotate(-25 27 -10)"')}${ellipse(7,3,28,18,'#d8b879')}${ellipse(29,11,16,10,'#e5cd9b')}${eye(11,-1,old)}${circle(37,9,2,'#8d7956')}</g></g>${[-32,-8,15].map((x,i)=>path(`M${x-6} ${-15+i%2*8}l10-3 6 9-7 8-10-5Z`,'#af8249')).join('')}${path('M29-76l10-3 0 12-12-1M27-52l12 1 1 12-14-3M25-26l11-1 0 12-13-2','#af8249')}</g>`;
  return '';
}
export function animalSVG(id,stage='成年',paused=false) {
  const item=ANIMATION_SPECIES.find(s=>s.id===id);
  if(!item)return '';
  if(!ANIMATION_STAGES.includes(stage))stage='成年';
  const young=stage==='幼年',old=stage==='暮年';
  const scale=young ? .74 : old ? .94 : 1;
  const water=item.aquatic||['krill','fish','otter','whale','sturgeon','catfish','star','swan','duck','swallow','hummingbird','damselfly'].includes(item.kind);
  const y=item.y??(item.kind==='giraffe'?165:item.kind==='flamingo'?153:item.kind==='penguin'?164:water?151:177);
  const artwork=item.kind==='catalog'?drawRemaining(item,young,old,{ellipse,circle,path,eye}):animal(item.kind,young,old);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 280" class="animal-scene ${paused?'is-paused':''}" role="img" aria-label="${item.name} · ${stage} · ${item.actions[ANIMATION_STAGES.indexOf(stage)]}" style="--period:${young?3.6:old?7.5:5}s"><title>${item.name} · ${stage}</title><style>${sceneCSS}</style>${background(young&&item.youngScene?item.youngScene:item.kind==='damselfly'&&young?'spring':item.scene)}${!water?ellipse(210,230,young?62:87,8,'#607970','opacity=".1"'):''}<g transform="translate(210 ${y}) scale(${scale})">${artwork}</g>${old?'<path d="M298 174q6-8 12 0m-4-10q5-7 10 0" fill="none" stroke="#94a89d" stroke-width="2" stroke-linecap="round" opacity=".6"/>':''}</svg>`;
}
export function animalScene(id,stage='成年',paused=false) {
  const svg=animalSVG(id,stage,paused);
  return svg?`<div class="species-animation ${paused?'is-paused':''}" data-animation-species="${esc(id)}" data-animation-stage="${esc(stage)}">${svg}</div>`:'';
}
