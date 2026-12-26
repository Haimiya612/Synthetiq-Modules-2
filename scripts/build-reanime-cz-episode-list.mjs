import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {manifest as prior} from './build-reanime-cz-native-catalogue.mjs';
export const manifest={...prior,moduleVersion:'0.1.0-beta.15',config:{...prior.config,caps:{...prior.config.caps,homeMaxResults:84}}};
export async function discoveryRuntime(additions = []) {
  const files = [
    'reanime-cz-runtime.mjs', 'reanime-cz-quality.mjs', 'reanime-cz-artwork.mjs',
    'reanime-cz-scheduling.mjs', 'reanime-cz-discovery-expansion.mjs',
    'reanime-cz-discovery-overhaul.mjs', 'reanime-cz-native-catalogue.mjs',
    'reanime-cz-episode-list.mjs', 'reanime-cz-home-continuity.mjs'
  ];
  const parts = await Promise.all(files.map(file => readFile(new URL('../src/anime/' + file, import.meta.url), 'utf8')));
  const end = '\n})();\n';
  if (!parts[0].endsWith(end)) throw Error('Baseline changed');
  return parts[0].slice(0, -end.length) + '\n' + [...parts.slice(1), ...additions].join('\n') + end;
}

export async function build(output) {
  // Later source revisions can differ from the published build. Copy the
  // recorded release bytes when the historical package is requested.
  const archive = await readFile(new URL('../modules/reanime-0.1.0-beta.15.zip', import.meta.url));
  const checksum = createHash('sha256').update(archive).digest('hex');
  if (checksum !== '31a7ca03890baad39617894896b3de858946336e16c02fe4cf7db46809723b2c') {
    throw Error('Published Re:ANIME beta.15 package checksum changed');
  }
  await writeFile(resolve(output), archive, { flag: 'wx' });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await build(process.argv[2]);
