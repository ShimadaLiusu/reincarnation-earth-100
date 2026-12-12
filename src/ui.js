import { animalScene } from './animal-scenes.js';
import { CATEGORIES, EVENTS_PER_LIFE, MAX_LIVES, TIME_CONFIG } from './config.js';
import { choicesFor } from './events.js';
import { icon, orbitArt } from './icons.js';
import { formatAge, isLifeActive, lifeStage } from './lifetime.js';
import { activeSpecies, collectionCount } from './catalog.js';

export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const e = escapeHTML;
const sourceLink = (url, label) => /^https:\/\//i.test(url || '') ? `<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(label)}</a>` : e(label);
const sign = n => n > 0 ? `+${n}` : String(n);
const button = (action, text, style = 'primary', extra = '') => `<button class="button ${style}" data-action="${action}" ${extra}>${text}</button>`;
const categoryOf = species => CATEGORIES.find(c => c.id === species.category);
const nameOf = (species, id) => species.find(s => s.id === id)?.name || '未知生命';

function header(state, total, profile, collected) {
  return `<header class="site-header"><a class="brand" href="./" aria-label="投胎事务所首页"><span class="brand-mark">${icon('leaf')}</span><span>投胎事务所<small>REINCARNATION DEPARTMENT</small></span></a><nav aria-label="游戏工具"><span class="biomass-balance" title="局外生物质 · 保存在当前浏览器">${icon('leaf')}<span>生物质</span><b>${profile ? profile.biomass : '—'}</b></span><button class="nav-button" data-action="collection">${icon('book')}<span>生命图鉴</span><b>${collected}<em> / ${total}</em></b></button><button class="icon-button" data-action="help" aria-label="游玩指南与存档">${icon('help')}</button></nav></header>`;
}

function home(state, total) {
  return `<main class="home-screen" id="main-content"><section class="hero"><div class="hero-copy"><span class="eyebrow"><span class="tiny-leaf">${icon('leaf')}</span> 地球生命体验计划 · VOL. 01</span><h1>下辈子，<br>换一种<span>活法。</span></h1><p class="hero-description">也许是一只追光的飞蛾，也许是一尾深海的鱼。<br>带着一点善意，开启一段意想不到的生命。</p><div class="hero-actions">${button('draw', `${icon('spark')} 领取我的来世`)}<span class="small-note">无需登记，即刻投胎</span></div><div class="hero-caption"><span class="line"></span> 十次轮回，找到成为人类的路。</div></div>${orbitArt()}</section><section class="intro-grid" aria-label="玩法概览"><article><span class="feature-icon">${icon('cycle')}</span><div><h2>十世，慢慢来</h2><p>每一世都是新的起点。<br>十次机会，体验生命的不同模样。</p></div></article><article><span class="feature-icon">${icon('heart')}</span><div><h2>善意，会被记住</h2><p>生存还是帮助，选择由你。<br>积攒的阴德会影响下一段旅程。</p></div></article><article><span class="feature-icon">${icon('book')}</span><div><h2>收集你的地球</h2><p>${total} 种生命，${total} 种可能。<br>走过的每一世，都留下独特印记。</p></div></article></section><div class="reception-note">${icon('clock')} 事务所全天营业 · 不接受指定物种 · 但欢迎带着善意来</div></main>`;
}

function journeyBar(state) {
  return `<section class="journey-bar"><div class="journey-title"><span class="eyebrow">本轮轮回档案</span><strong>第 ${String(state.generation).padStart(2, '0')} 世 <span>/ ${MAX_LIVES}</span></strong></div><div class="life-dots" aria-label="已开始 ${state.generation} 世">${Array.from({ length: MAX_LIVES }, (_, i) => `<span class="${i < state.generation ? 'filled' : ''} ${i === state.generation - 1 ? 'current' : ''}"></span>`).join('')}</div><div class="karma-total">${icon('spark')}<div><small>本轮阴德</small><strong>${state.karma}</strong></div></div></section>`;
}

export function clockView(state) {
  const life = state.life;
  const active = isLifeActive(state);
  return {
    age: formatAge(life.ageYears),
    progress: Math.min(100, life.ageYears / life.lifespanYears * 100),
    stage: lifeStage(life),
    decisionCountdown: `${Math.ceil(life.decisionRemainingMs / 1000)} 秒`,
    countdown: life.eventId && state.phase === 'living' ? `${Math.ceil(life.eventRemainingMs / 1000)} 秒` : '—',
    status: !active ? state.phase === 'reveal' ? '等待开始这一生' : '此世已结束' : life.paused ? '时间已暂停' : '时间正在流动'
  };
}

function lifetimeBar(state) {
  const life = state.life;
  const view = clockView(state);
  const active = isLifeActive(state);
  return `<section class="lifetime-bar" aria-label="本世生命进度"><div class="lifetime-heading"><div><span class="eyebrow">这一世的时间</span><strong>已生活 <span data-clock-age>${view.age}</span></strong></div>${active ? `<button class="button secondary pause-button" data-action="pause" aria-pressed="${life.paused}">${icon('clock')}<span>${life.paused ? '继续计时' : '暂停时间'}</span></button>` : ''}</div><progress class="lifetime-progress" data-clock-progress max="100" value="${view.progress}" aria-label="本世寿命进度">${view.progress.toFixed(1)}%</progress><div class="lifetime-meta"><span data-clock-status>${view.status}</span><span>寿命参考 ${formatAge(life.lifespanYears)}${life.lifespanSource === 'demo' ? '（试玩占位）' : ''}</span></div><p class="time-scale">现实 ${TIME_CONFIG.REAL_SECONDS_PER_YEAR} 秒 = 生命 1 年${life.lifespanSource === 'demo' ? ' · 真实寿命资料待补充' : ''}</p></section>`;
}

function livingView(state, species) {
  const pending = Boolean(state.life.eventId);
  const latest = state.life.records.at(-1);
  const current = species.find(s => s.id === state.life.speciesId);
  return `<section class="life-layout">${lifeSidebar(state, species)}<article class="event-panel waiting-panel"><span class="eyebrow">${pending ? '下一段经历，正在靠近' : '平静也是生命的一部分'}</span>${animalScene(current.id, lifeStage(state.life), state.life.paused) || `<div class="life-animation ${state.life.paused ? 'is-paused' : ''}" data-animation-species="${e(current.id)}" aria-label="${e(current.name)}生活动画占位"><svg viewBox="0 0 320 110" aria-hidden="true"><path d="M10 90 Q90 70 160 90 T310 90" fill="none" stroke="currentColor" opacity=".25"/><circle cx="270" cy="25" r="15" fill="currentColor" opacity=".15"/></svg><span class="life-actor">${icon(categoryOf(current).icon)}</span></div>`}<h1 tabindex="-1">${pending ? '日子正慢慢走过。' : '安然度过余下时光。'}</h1><p>${pending ? '每一个平凡的瞬间，都可能遇见新的故事。' : '这一世的十段经历已走完。时间会继续前进，直到生命自然结束。'}</p>${pending ? `<div class="event-countdown"><small>下一随机事件倒计时</small><strong data-event-countdown>${clockView(state).countdown}</strong></div>` : '<div class="quiet-life">没有待触发事件 · 生命时钟继续运行</div>'}${latest ? `<div class="last-experience" role="status"><strong>${e(latest.title)}</strong><p>${e(latest.outcome)}</p><small>阴德 ${sign(latest.karma)}</small></div>` : ''}<p class="waiting-hint">暂停会同时停止年龄增长与事件倒计时。<br>事件出现后年龄仍会增长，可以随时暂停思考。</p></article></section>${state.life.records.length ? `<details class="life-log"><summary>此世足迹 · ${state.life.records.length} 段经历</summary><ol>${state.life.records.map(record => `<li><strong>${e(record.title)}</strong><span>${e(record.outcome)}</span><b>阴德 ${sign(record.karma)}</b></li>`).join('')}</ol></details>` : ''}`;
}

function speciesArt(species, large = false) {
  const category = categoryOf(species);
  // 只渲染本地照片路径；来源署名由资料字段提供。
  const path = species.photo_path;
  if (path && /^assets\/photos\/[a-zA-Z0-9_./-]+\.(jpg|jpeg|png|webp)$/i.test(path) && !path.includes('..')) {
    const credit = species.photo_credit || {};
    return `<figure class="species-photo ${large ? 'large' : ''}"><img src="./${e(path)}" alt="${e(species.name)}${credit.subject_type === 'specimen' ? '实物标本照片' : '真实照片'}" decoding="async"><figcaption>${sourceLink(credit.source_url, credit.author || '来源')} · ${sourceLink(credit.license_url, credit.license || '')}${credit.subject_type === 'specimen' ? ' · 标本照' : ''}</figcaption></figure>`;
  }
  return `<div class="species-art ${large ? 'large' : ''} cat-${species.category}" aria-hidden="true"><div class="art-ring"></div>${icon(category.icon)}<span class="art-spark s-one">✦</span><span class="art-spark s-two">✧</span></div>`;
}

function reveal(state, species) {
  const current = species.find(s => s.id === state.life.speciesId);
  return `<section class="reveal-screen"><div class="section-heading"><span class="eyebrow">你的新身份已送达</span><h1>这一世，请多关照。</h1><p>地球很大，刚好为你留了一个位置。</p></div><article class="identity-card">${speciesArt(current, true)}<div class="identity-copy"><span class="pill">地球居民档案</span><h2>${e(current.name)}</h2><p class="latin">${e(current.scientific_name || '每一种生命，都值得认真活一次。')}</p><div class="identity-facts"><div><small>生命资料</small><span>${e(current.lifespan_text || `${formatAge(state.life.lifespanYears)}${state.life.lifespanSource === 'demo' ? '（试玩占位）' : ''}`)}</span></div><div><small>档案编号</small><span>EARTH · ${String(species.indexOf(current) + 1).padStart(3, '0')}</span></div></div>${button('next', '开始这一生')}${current.data_status === 'draft' ? '<p class="data-note">试玩档案 · 生态资料持续补充</p>' : ''}</div></article></section>`;
}

function lifeSidebar(state, species) {
  const current = species.find(s => s.id === state.life.speciesId);
  return `<aside class="life-sidebar"><div class="resident">${speciesArt(current)}<span class="eyebrow">此世身份</span><h2>${e(current.name)}</h2><p><span data-clock-stage>${lifeStage(state.life)}</span> · ${state.phase === 'living' ? state.life.eventId ? `等待第 ${state.life.step + 1} 段经历` : `已走过 ${state.life.step} 段经历` : `第 ${Math.min(state.life.step + (state.phase === 'event' ? 1 : 0), 10)} 段经历`}</p></div><div class="stat"><div><span>${icon('heart')} 生命力</span><strong>${state.life.vitality}<small> / 100</small></strong></div><meter min="0" max="100" value="${state.life.vitality}">${state.life.vitality}%</meter></div><div class="stat"><div><span>${icon('spark')} 本世阴德</span><strong>${sign(state.life.karma)}</strong></div></div><div class="memory-box"><span>${icon('leaf')} 前世的回声</span><p>${state.memory ? e(state.memory.text) : '初来乍到，还没有前世记忆。认真活过的片段，会陪你走进下一世。'}</p>${state.memory ? `<small>来自 ${e(nameOf(species, state.memory.source))} 的一生${state.life.memoryUsed ? ' · 本世已使用' : ''}</small>` : ''}</div></aside>`;
}

function eventView(state, species, events) {
  if (state.phase === 'outcome') return `${livingView(state, species)}${button('next', '继续这段生命')}`;
  const event = events.find(ev => ev.id === state.life.eventId);
  const choices = choicesFor(event, state.memory, state.life.memoryUsed);
  return `${livingView(state, species)}<dialog id="life-event" class="event-modal" aria-labelledby="event-heading" aria-describedby="event-description"><div class="event-topline"><span class="eyebrow">第 ${state.life.step + 1} 段经历 / ${EVENTS_PER_LIFE}</span><span>剩余 <strong data-decision-countdown>${clockView(state).decisionCountdown}</strong></span></div><h2 id="event-heading">${e(event.title)}</h2><p id="event-description">${e(event.text)}</p><div class="choices">${choices.map((choice, i) => `<button class="choice ${choice.id === 'memory' ? 'memory-choice' : ''}" data-action="choose" data-event="${e(event.id)}" data-choice="${e(choice.id)}"><span class="choice-letter">${String.fromCharCode(65 + i)}</span><span><strong>${e(choice.label)}</strong><small>${choice.id === 'memory' ? '前世记忆 · 本世可用一次' : '每一个选择，都是生命的一部分'}</small></span></button>`).join('')}</div><div class="event-modal-footer"><small>${state.life.paused ? '时间已暂停' : '时间到了，故事也会继续。'}</small>${button('pause', state.life.paused ? '继续计时' : '暂停时间', 'secondary', `aria-pressed="${state.life.paused}"`)}</div></dialog>`;
}

function historyView(state, species) {
  return `<details class="life-log" ${state.phase === 'ending' ? 'open' : ''}><summary>轮回记录 · ${state.history.length} 世</summary><ol>${state.history.map(h => `<li><strong>第 ${h.generation} 世 · ${e(nameOf(species, h.speciesId))}</strong><span>${e(h.cause)}</span><b>阴德 ${sign(h.karma)}</b></li>`).join('')}</ol></details>`;
}

function reception(state, species) {
  const current = species.find(s => s.id === state.life.speciesId);
  const ending = state.phase === 'ending';
  const victory = ending && state.won;
  return `<section class="reception-screen"><div class="reception-emblem">${icon(victory ? 'human' : 'leaf')}</div><span class="eyebrow">${ending ? '地球生命体验报告' : '投胎事务所 · 接待处'}</span><h1>${ending ? victory ? '你好，人类。' : '十世已过，善意还在。' : '辛苦了，欢迎回来。'}</h1><p class="reception-subtitle">${ending ? victory ? '你终于拿到了人类的号码牌。这一次，记得善待那些曾经的自己。' : '你还没成为人类，但已经认真地做过许多次自己。' : '把这一生轻轻放下。下一段故事，正在等你。'}</p><div class="receipt"><div class="receipt-header"><span>此世结算</span><span>档案 ${String(state.generation).padStart(3, '0')}</span></div><h2>${e(current.name)}</h2><p>${e(victory ? '成功投胎为人类，十世挑战达成。' : state.life.cause || '你的下一段旅程即将开始')}</p><p class="lived-age">本世生活了 ${formatAge(state.life.ageYears)}</p><div class="receipt-stats"><div><small>走过的经历</small><strong>${state.life.step}<em> / 10</em></strong></div><div><small>本世阴德</small><strong>${sign(state.life.karma)}</strong></div><div><small>本轮阴德</small><strong>${state.karma}</strong></div></div>${state.memory ? `<div class="receipt-memory">${icon('spark')}<div><small>${ending ? '本轮最后的记忆' : '带往来世的一条记忆'}</small><p>${e(state.memory.text)}</p></div></div>` : ''}<div class="receipt-stamp">${victory ? '圆满' : '已归档'}</div></div><div class="reception-actions">${ending ? `${button('restart-prompt', '重新开始十世挑战')}` : button('draw', '出发，去下一世')}${button('collection', '翻开生命图鉴', 'text-button')}</div></section>${historyView(state, species)}`;
}

export function renderApp(state, species, events, profile = { biomass: 0 }) {
  const total = activeSpecies(species).length;
  let content;
  if (state.phase === 'home') content = home(state, total);
  else {
    content = `<main class="game-screen" id="main-content">${journeyBar(state)}${lifetimeBar(state)}${state.phase === 'reveal' ? reveal(state, species) : state.phase === 'living' ? livingView(state, species) : ['event','outcome'].includes(state.phase) ? eventView(state, species, events) : reception(state, species)}</main>`;
  }
  return `${header(state, total, profile, collectionCount(state, species))}${content}<footer class="site-footer"><span>万物有灵，每一世都有意义。</span><span>EARTH ${total}<i></i> 初版试玩</span></footer>`;
}

export function collectionMarkup(state, species, filters) {
  const archived = species.filter(s => s.retired && state.collection.includes(s.id));
  species = activeSpecies(species);
  const collected = collectionCount(state, species);
  const found = species.filter(s => (!filters.category || s.category === filters.category) && (!filters.unlocked || state.collection.includes(s.id)) && s.name.includes(filters.search));
  const selected = species.find(s => s.id === filters.selected);
  return `<div class="modal-heading"><div><span class="eyebrow">THE EARTH COLLECTION</span><h2 id="collection-title">你曾成为的生命 <span>${collected} / ${species.length}</span></h2></div><button class="icon-button" data-action="close-modal" aria-label="关闭图鉴">${icon('close')}</button></div><p class="modal-description">每一次重生，都是与地球重新认识。点亮的档案会一直保留。</p><div class="collection-toolbar"><label class="search-label"><span class="sr-only">搜索生物名称</span><input type="search" id="species-search" placeholder="寻找一个生命…" value="${e(filters.search)}"></label><label class="checkbox-label"><input type="checkbox" id="unlocked-only" ${filters.unlocked ? 'checked' : ''}> 只看已遇见</label></div><div class="filter-tabs" role="group" aria-label="生物分类"><button data-action="filter" data-category="" class="${!filters.category ? 'active' : ''}">全部</button>${CATEGORIES.map(c => `<button data-action="filter" data-category="${c.id}" class="${filters.category === c.id ? 'active' : ''}">${c.name}</button>`).join('')}</div>${selected ? `<article class="collection-detail"><div class="collection-photo">${speciesArt(selected)}</div><section><h3>${e(selected.name)} <span class="pill">${state.collection.includes(selected.id) ? '已遇见' : '尚未遇见'}</span></h3><p>${e(selected.fun_fact || '此条目已加入初版名录，详细生态资料等待补录。')}</p>${selected.photo_reference?.status === 'reference_only' ? `<p class="photo-pending">照片已找到，使用授权待确认：${sourceLink(selected.photo_reference.source_url, '查看原图来源')}</p>` : ''}<small>学名：${e(selected.scientific_name || '待补充')} · 寿命：${e(selected.lifespan_text || '待补充')}${selected.lifespan_details?.source_url ? ` · ${sourceLink(selected.lifespan_details.source_url, '寿命来源')}` : ''}</small></section><button class="icon-button" data-action="clear-detail" aria-label="关闭档案详情">${icon('close')}</button></article>` : ''}<div class="collection-grid">${found.length ? found.map(s => {const unlocked = state.collection.includes(s.id); return `<button class="collection-card ${unlocked ? 'unlocked' : 'locked'}" data-action="species-detail" data-id="${s.id}" aria-label="${e(s.name)}，${unlocked ? '已遇见' : '尚未遇见'}"><span class="collection-illustration">${icon(categoryOf(s).icon)}</span><strong>${e(s.name)}</strong><small>${icon(unlocked ? 'check' : 'lock')}${unlocked ? '曾是此间生命' : '等待相遇'}</small></button>`;}).join('') : '<p class="empty-state">还没有找到这样的生命。试试其他名称或分类。</p>'}</div>${archived.length ? `<details class="life-log"><summary>旧版已遇见档案 · ${archived.length} 种</summary><p>这些生命已退出当前名录，你与它们的相遇仍然保留。</p><ul>${archived.map(s => `<li>${e(s.name)}${s.scientific_name ? ` · ${e(s.scientific_name)}` : ''}</li>`).join('')}</ul></details>` : ''}`;
}

export function helpMarkup() {
  return `<div class="modal-heading"><div><span class="eyebrow">WELCOME TO EARTH</span><h2 id="help-title">一份小小的游玩指南</h2></div><button class="icon-button" data-action="close-modal" aria-label="关闭指南">${icon('close')}</button></div><div class="help-content"><h3>十次轮回，试着成为人类</h3><p>领取一个随机生命，点击开始后时间持续前进。随机事件按各自倒计时出现，每世最多 10 段经历；走完事件后仍会生活到寿命结束。意外可能让这一世提前结束。每轮最多十世，变成人类立即结束本轮。结束后可以重新开局，继续收集图鉴。</p><h3>每一秒，都在认真生活</h3><p>现实 ${TIME_CONFIG.REAL_SECONDS_PER_YEAR} 秒对应生命 1 年，年龄和进度条会持续增长。暂停同时停止年龄和事件倒计时。事件以弹窗出现，作答倒计时结束会按未选择的结果继续；选择后立即关闭弹窗，结果显示在生活画面中。事件期间年龄仍增长，可随时暂停思考。查看图鉴、指南或切到后台会自动停表；关闭页面期间不计算离线年龄。刷新恢复已保存的年龄、倒计时和暂停状态。</p><h3>善意与生存，都有重量</h3><p>帮助别的生命可以积攒阴德，也可能承担风险。本轮积攒的阴德会提高成为人类的机会，重新开局后归零。生命力归零或遇到致命意外时，你会返回接待处。</p><h3>有些事，下一世还记得</h3><p>每世结束随机保留一条经历中的记忆。下一世遇到相似的危险时，记忆会替换其中一个选项，本世可使用一次。</p><h3>你的档案会留在这里</h3><p>每次操作后自动保存在当前浏览器。重新挑战保留已解锁图鉴和局外生物质；本轮阴德与记忆归零。生物质独立保存在当前浏览器的本地存储中，清除本站数据会移除余额。下方导入导出只处理轮回存档与图鉴，不改动生物质。</p><div class="save-tools">${button('export', '导出轮回存档', 'secondary')}<label class="button secondary file-button">导入轮回存档<input type="file" id="import-save" accept="application/json,.json"></label>${button('restart-prompt', '重新挑战', 'text-button')}</div><div class="build-note"><strong>关于这个试玩版本</strong><p>已收录 100 个名录条目，事件包含通用样例和部分物种专属故事；剧情和风险数值为游戏设计。名录附有数量估计及来源，部分区间较宽、统计年份和口径不同；已接入许可明确的真实照片，少数物种仅提供待授权的照片来源；部分照片为实物标本照。图鉴附有寿命来源及统计口径。资料不足的条目沿用试玩寿命。投胎规则使用当前名录中的数量参考。生物质的获取与消费规则待定，当前仅保存和展示余额。</p></div></div>`;
}

export function confirmationMarkup(title, text, action, label) {
  return `<div class="modal-heading"><h2 id="help-title">${e(title)}</h2><button class="icon-button" data-action="close-modal" aria-label="取消">${icon('close')}</button></div><p class="confirm-text">${e(text)}</p><div class="save-tools">${button(action, e(label))}${button('close-modal', '取消', 'secondary')}</div>`;
}
