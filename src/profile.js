import { PROFILE_KEY } from './config.js';

// 局外资产独立于单轮存档。重开、结局、导入单轮存档均不得覆盖此记录。
export function createProfile() {
  return { version: 1, biomass: 0 };
}

export function validProfile(profile) {
  return profile?.version === 1 && Number.isSafeInteger(profile.biomass) && profile.biomass >= 0;
}

export function loadProfile(storage) {
  try {
    const raw = storage.getItem(PROFILE_KEY);
    if (!raw) return { profile: createProfile(), fresh: true };
    const profile = JSON.parse(raw);
    if (!validProfile(profile)) throw new Error('invalid profile');
    return { profile: { version: 1, biomass: profile.biomass }, fresh: false };
  } catch {
    return { profile: null, error: '生物质档案暂时无法读取，原记录未被覆盖。请检查浏览器存储后刷新。' };
  }
}

export function saveProfile(storage, profile) {
  if (!validProfile(profile)) return false;
  try {
    storage.setItem(PROFILE_KEY, JSON.stringify({ version: 1, biomass: profile.biomass }));
    return true;
  } catch { return false; }
}
