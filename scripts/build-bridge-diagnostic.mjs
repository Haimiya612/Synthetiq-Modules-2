import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {storedZip} from './build-reanime-catalogue.mjs';
export async function assemble(){
  const base=new URL('../src/video/',import.meta.url);
  const parts=await Promise.all(['playback-bridge.mjs','packaged-route.mjs','diagnostic-bridge-control.js'].map(p=>readFile(new URL(p,base),'utf8')));
  const source=parts.map((p,i)=>i<2?p.replace('export function ','function '):p).join('\n');
  const manifest=await readFile(new URL('diagnostic-bridge-control.json',base),'utf8');
  return {source,manifest};
}
export async function build(output){
  const {source,manifest}=await assemble();
  await writeFile(resolve(output),storedZip([['player-format-diagnostic/index.js',source],['player-format-diagnostic/module.json',manifest]]),{flag:'wx'});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await build(process.argv[2]);
