import { mkdir, cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import './validate.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = path.resolve(root, 'dist');
if (path.dirname(dist) !== path.resolve(root) || path.basename(dist) !== 'dist') throw new Error('构建目录越界');
await rm(dist, { recursive:true, force:true });
await mkdir(dist, { recursive:true });
for (const name of ['index.html','photos.html','animations.html','src','styles','data','assets']) await cp(path.join(root, name), path.join(dist, name), {recursive:true});
console.log('静态构建完成：dist/（可部署到静态托管服务）');
