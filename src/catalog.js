// 保留旧物种身份供已有存档和历史显示，新抽取只使用当前名录。
export const activeSpecies = catalog => catalog.filter(s => !s.retired);
export function collectionCount(state, catalog) {
  const activeIds = new Set(activeSpecies(catalog).map(s => s.id));
  return state.collection.filter(id => activeIds.has(id)).length;
}
export function combineCatalog(current, retired) {
  const ids = new Set(current.map(s => s.id));
  if (ids.size !== current.length || retired.some(s => ids.has(s.id))) throw new Error('当前名录与历史物种 ID 冲突');
  if (new Set(retired.map(s => s.id)).size !== retired.length) throw new Error('历史物种 ID 重复');
  return [...current, ...retired.map(s => ({ ...s, retired: true }))];
}
