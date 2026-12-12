import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {storedZip} from './build-reanime-catalogue.mjs';
import {manifest as prior} from './build-reanime-cz-native-catalogue.mjs';
export const manifest={...prior,moduleVersion:'0.1.0-beta.15',config:{...prior.config,caps:{...prior.config.caps,homeMaxResults:84}}};
export async function build(output){const files=["reanime-cz-runtime.mjs","reanime-cz-quality.mjs","reanime-cz-artwork.mjs","reanime-cz-scheduling.mjs","reanime-cz-discovery-expansion.mjs","reanime-cz-discovery-overhaul.mjs","reanime-cz-native-catalogue.mjs","reanime-cz-episode-list.mjs","reanime-cz-home-continuity.mjs"];const parts=await Promise.all(files.map(p=>readFile(new URL('../src/anime/'+p,import.meta.url),'utf8')));const end='\n})();\n';if(!parts[0].endsWith(end))throw Error('Baseline changed');const script=parts[0].slice(0,-end.length)+'\n'+parts.slice(1).join('\n')+end;await writeFile(resolve(output),storedZip([[manifest.id+'/module.json',JSON.stringify(manifest,null,2)+'\n'],[manifest.id+'/index.js',script]]),{flag:'wx'});}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await build(process.argv[2]);
