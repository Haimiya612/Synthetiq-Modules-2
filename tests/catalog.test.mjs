import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { buildCatalog } from '../scripts/catalog.mjs';

const read = async url => JSON.parse(await readFile(new URL(url, import.meta.url)));
const base = await read('../catalog/local-modules.json');
const example = await read('../examples/catalog-entry.json');
const fixture = Buffer.from('UEsDBBQAAAAAAAAAIQBVAzN+JgAAACYAAAAKAAAAUkVBRE1FLnR4dFN5bnRoZXRpYyBaSVAgb25seS4gTm90IGEgcmVhbCBtb2R1bGUuUEsBAhQDFAAAAAAAAAAhAFUDM34mAAAAJgAAAAoAAAAAAAAAAAAAAIABAAAAAFJFQURNRS50eHRQSwUGAAAAAAEAAQA4AAAATgAAAAAA', 'base64');

test('empty catalog has the same schema and no modules', async () => {
  assert.deepEqual(await buildCatalog({...base, modules: []}, 'modules'), {...base, modules: []});
});
test('a real ZIP yields its exact hash and this repo’s URL', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'modules-test-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  await writeFile(join(dir,example.packageFile), fixture);
  const {modules:[module]} = await buildCatalog({...base,modules:[example]},dir);
  assert.equal(module.sha256, createHash('sha256').update(fixture).digest('hex'));
  assert.equal(module.packageUrl, 'https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/modules/' + example.packageFile);
  assert.equal(module.moduleId, example.moduleId);
  assert.equal(module.packageFile, undefined);
  await assert.rejects(() => buildCatalog({...base,modules:[example,example]},dir), /Duplicate/);
});
test('rejects stray paths and caller-supplied checksums', async () => {
  await assert.rejects(() => buildCatalog({...base,modules:[{...example,packageFile:'../escape.zip'}]},'modules'), /inside modules/);
  await assert.rejects(() => buildCatalog({...base,modules:[{...example,sha256:'fake'}]},'modules'), /generated/);
});
test('rejects corrupt/missing packages', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'modules-test-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  await assert.rejects(() => buildCatalog({...base,modules:[example]},dir), /ENOENT/);
  await writeFile(join(dir,example.packageFile), 'not a ZIP');
  await assert.rejects(() => buildCatalog({...base,modules:[example]},dir), /Not a nonempty ZIP/);
});

test('index includes release compatibility metadata and exact URL pathname', async () => {
  const published = await read('../repository.json');
  assert.equal(published.publishedAtMs, base.publishedAtMs);
  for (const entry of published.modules) {
    assert.match(entry.minAppVersion, /^\d+\.\d+\.\d+$/);
    assert.equal(entry.packagePath, new URL(entry.packageUrl).pathname);
    assert.ok(entry.publishedAtMs > 0 && entry.publishedAtMs <= published.publishedAtMs);
  }
  await assert.rejects(() => buildCatalog({...base, publishedAtMs: 0}, 'modules'), /publication timestamp/);
  await assert.rejects(() => buildCatalog({...base, modules: [{...example, minAppVersion: undefined}]}, 'modules'), /compatibility/);
  await assert.rejects(() => buildCatalog({...base, modules: [{...example, packagePath: '/wrong'}]}, 'modules'), /generated/);
});
