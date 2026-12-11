export const MAX_LIVES = 10;
export const EVENTS_PER_LIFE = 10;
export const SAVE_VERSION = 3;
export const SAVE_KEY = 'earth100.save.v3';
export const PREVIOUS_SAVE_KEY = 'earth100.save.v2';
export const LEGACY_SAVE_KEY = 'earth100.save.v1';
export const PROFILE_KEY = 'earth100.profile.v1';
// 修改这里即可调整现实时间与生命年龄的倍率；事件倒计时独立使用现实秒。
export const TIME_CONFIG = Object.freeze({
  REAL_SECONDS_PER_YEAR: 15,
  DEMO_LIFESPAN_YEARS: 10,
  DEFAULT_EVENT_COUNTDOWN_SECONDS: 10,
  DEFAULT_DECISION_SECONDS: 12,
  TICK_INTERVAL_MS: 200,
  SAVE_INTERVAL_MS: 1000
});
// 第一级使用游戏平衡权重；第二级按抽中类别内的 population_estimate 比例抽取。
// 类别权重 = base + max(0, 本轮阴德) * growth，随后归一化。
export const CATEGORIES = [
  { id: 'invertebrate', name: '无脊椎动物', base:55, growth:0, icon: 'bug' },
  { id: 'fish', name: '鱼类', base:26, growth:0.015, icon: 'fish' },
  { id: 'bird', name: '鸟类', base:13, growth:0.07, icon: 'bird' },
  { id: 'mammal', name: '哺乳动物', base:5.8, growth:0.15, icon: 'paw' },
  { id: 'human', name: '人类', base:0.2, growth:0.06, icon: 'human' }
];
