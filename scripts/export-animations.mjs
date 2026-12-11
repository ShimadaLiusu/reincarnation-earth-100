import { mkdir, writeFile } from 'node:fs/promises';
import { ANIMATION_SPECIES, ANIMATION_STAGES, animalSVG } from '../src/animal-scenes.js';
const directory=new URL('../assets/animations/',import.meta.url);
await mkdir(directory,{recursive:true});
const names=['young','adult','elder'];
for(const item of ANIMATION_SPECIES)for(const [i,stage] of ANIMATION_STAGES.entries()) {
  await writeFile(new URL(`${item.id}-${names[i]}.svg`,directory),animalSVG(item.id,stage),'utf8');
}
console.log(`已导出 ${ANIMATION_SPECIES.length} 种动物 × ${ANIMATION_STAGES.length} 阶段，共 ${ANIMATION_SPECIES.length*ANIMATION_STAGES.length} 个独立 SVG 文件。`);
