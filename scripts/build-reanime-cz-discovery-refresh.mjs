import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoveryRuntime, manifest as priorManifest } from './build-reanime-cz-episode-list.mjs';
import { storedZip } from './stored-zip.mjs';

export const manifest = { ...priorManifest, moduleVersion: '0.1.0-beta.17' };

export async function build(output) {
  if (typeof output !== 'string' || !output.endsWith('.zip')) throw Error('Provide a new ZIP output path');
  const overlay = await readFile(new URL('../src/anime/reanime-cz-catalogue-pagination.mjs', import.meta.url), 'utf8');
  const script = await discoveryRuntime([overlay]);
  execFileSync(process.execPath, ['--check', '--input-type=commonjs'], { input: script });
  const archive = storedZip([
    [manifest.id + '/module.json', JSON.stringify(manifest, null, 2) + '\n'],
    [manifest.id + '/index.js', script]
  ]);
  await writeFile(resolve(output), archive, { flag: 'wx' });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await build(process.argv[2]);
}
