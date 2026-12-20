import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { storedZip } from '../scripts/build-reanime-catalogue.mjs';

test('partner CLI emits identical immutable ZIPs under different time zones', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'partner-zip-qa-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL('../scripts/build-partner-module.mjs', import.meta.url));
  const config = join(dir, 'config.json');
  const id = 'local-partner-packaging-fixture';
  await writeFile(config, JSON.stringify({
    id, name:'Packaging regression fixture', moduleVersion:'0.0.1-beta.1',
    moduleFamilyId:'local_partner_packaging_fixture', moduleIdentity:'LOCAL-PACKAGING-FIXTURE',
    moduleIdentityNumber:999999998, catalogueUrl:'https://partner.invalid/catalog.json',
    mediaOrigins:['https://media.partner.invalid'], artworkOrigins:['https://media.partner.invalid']
  }));
  const outputs = [join(dir, 'one.zip'), join(dir, 'two.zip')];
  for (const [i, tz] of ['UTC','Etc/GMT+10'].entries()) {
    execFileSync(process.execPath, [cli, config, outputs[i]], { env:{...process.env,TZ:tz} });
    execFileSync('unzip', ['-tqq', outputs[i]]);
    const entries = execFileSync('unzip', ['-Z1',outputs[i]],{encoding:'utf8'}).trim().split('\n');
    assert.deepEqual(entries,[id+'/module.json',id+'/index.js']);
  }
  const bytes = await readFile(outputs[0]);
  assert.ok(bytes.equals(await readFile(outputs[1])), 'Build time or time zone changed archive bytes');
  assert.equal(bytes.readUInt16LE(10), 0);
  assert.equal(bytes.readUInt16LE(12), 33);
  assert.throws(() => execFileSync(process.execPath,[cli,config,outputs[0]],{stdio:'pipe'}), /EEXIST/);
  assert.ok(bytes.equals(await readFile(outputs[0])), 'An existing ZIP was replaced');
});

test('stored module ZIP refuses repeated members and ambiguous path segments', () => {
  assert.throws(() => storedZip([['fixture/index.js','first'], ['fixture/index.js','second']]), /Duplicate ZIP entry/);
  for (const name of ['fixture//index.js','fixture/./index.js','fixture/index.js/']) {
    assert.throws(() => storedZip([[name,'payload']]), /Invalid ZIP entry/);
  }
  const zip = storedZip([['fixture/module.json','{}'], ['fixture/index.js','// fixture']]);
  assert.equal(zip.readUInt16LE(zip.length - 12), 2);
});
