import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { collectionMarkup } from '../src/ui.js';
import { createGame } from '../src/engine.js';

const species = JSON.parse(await readFile(new URL('../data/species.json', import.meta.url), 'utf8'));
const manifest = JSON.parse(await readFile(new URL('../data/photo-manifest.json', import.meta.url), 'utf8'));

test('每个当前物种都有真实照片来源，已接入图片具有完整许可与匹配的本地文件', async () => {
  assert.equal(manifest.length, species.length);
  assert.equal(new Set(manifest.map(r => r.id)).size, species.length);
  const files = new Set();
  for (const s of species) {
    const r = manifest.find(r => r.id === s.id);
    assert.equal(r.scientific_name, s.scientific_name);
    assert.match(r.source_url, /^https:\/\//);
    assert(r.author && r.license);
    if (r.status === 'downloaded') {
      assert.equal(s.photo_path, r.path);
      assert.match(r.license, /^(CC BY(?:-SA)? [0-9.]+(?: [a-z]{2})?|CC0|Public domain|PDM)$/);
      const data = await readFile(new URL(`../${r.path}`, import.meta.url));
      assert.equal(createHash('sha256').update(data).digest('hex'), r.sha256);
      assert(data.length > 1000);
      files.add(r.path.split('/').at(-1));
    } else {
      assert.equal(r.status, 'reference_only');
      assert.equal(s.photo_path, null);
      assert.equal(s.photo_credit, null);
    }
  }
  const actual = (await readdir(new URL('../assets/photos/', import.meta.url))).filter(f => /\.(jpe?g|png|webp)$/i.test(f));
  assert.deepEqual(new Set(actual), files, '不能打包已淘汰的插图或未署名图片');
});

test('图鉴详情显示实物照片与署名链接，待授权图片只显示来源链接', () => {
  const state = createGame();
  const photo = species.find(s => s.photo_credit?.subject_type === 'specimen');
  const markup = collectionMarkup(state, species, { search:'', category:'', unlocked:false, selected:photo.id });
  assert(markup.includes(photo.photo_path));
  assert(markup.includes('标本照'));
  assert(markup.includes('noopener noreferrer'));
  const pending = species.find(s => s.photo_reference.status === 'reference_only');
  const fallback = collectionMarkup(state, species, { search:'', category:'', unlocked:false, selected:pending.id });
  assert(fallback.includes('使用授权待确认'));
  assert(fallback.includes(pending.photo_reference.source_url));
  assert(!fallback.includes(`src="${pending.photo_reference.image_url}`));
});
