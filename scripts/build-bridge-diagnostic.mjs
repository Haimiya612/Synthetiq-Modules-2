import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {storedZip} from './build-reanime-catalogue.mjs';
const pins = {"manifest.json":"974a81283b19fd8533a84742812211a8dee9a64a","captions.vtt":"2200c4bde8cb36eb2a757b57c6656bde17248db8","index.m3u8":"a6a03b9e9aca0a66fc29fc08d3f29b35395d0ab8","init.mp4":"1458297bbf28ca998d9e9841ae2a7cc772a160fb","segment-00000.m4s":"ce658d17d35a3ea548e9de6445ae3cbaaab43992","segment-00001.m4s":"8bcc97569e9c1e5be96bb83c72c2ff13f25c7c54","video.mp4":"163adc004541b0bcb501b5d8ac5ac3ceb3a707b5"};
export async function assemble(){
  const base=new URL('../src/video/',import.meta.url);
  const source=await readFile(new URL('diagnostic-bridge-control.js',base),'utf8');
  const manifest=await readFile(new URL('diagnostic-bridge-control.json',base),'utf8');
  return {source,manifest};
}
export async function validateAssets(){
  const base=new URL('../examples/bridge-control-v1/sub/',import.meta.url);
  for(const [name,expected] of Object.entries(pins)){
    const bytes=await readFile(new URL(name,base));
    const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
    if(hash!==expected)throw Error('Original control asset changed: '+name);
  }
}
export async function build(output){
  await validateAssets();
  const {source,manifest}=await assemble();
  await writeFile(resolve(output),storedZip([['player-format-diagnostic/index.js',source],['player-format-diagnostic/module.json',manifest]]),{flag:'wx'});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await build(process.argv[2]);
