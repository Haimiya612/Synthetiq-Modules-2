import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {storedZip} from './build-reanime-catalogue.mjs';
import {manifest as prior} from './build-reanime-cz.mjs';
export const manifest={...prior,moduleVersion:'0.1.0-beta.10'};
export async function build(output){const old=await readFile(new URL('../src/anime/reanime-cz-runtime.mjs',import.meta.url),'utf8'),quality=await readFile(new URL('../src/anime/reanime-cz-quality.mjs',import.meta.url),'utf8');const end='\n})();\n';if(!old.endsWith(end))throw Error('Baseline changed');const script=old.slice(0,-end.length)+'\n'+quality+end;await writeFile(resolve(output),storedZip([[manifest.id+'/module.json',JSON.stringify(manifest,null,2)+'\n'],[manifest.id+'/index.js',script]]),{flag:'wx'});}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await build(process.argv[2]);
