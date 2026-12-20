import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {storedZip} from './stored-zip.mjs';
export {storedZip};
export const manifest={id:'reanime-v1',name:'Re:ANIME · Discovery Beta',contentType:'video',contractVersion:4,moduleVersion:'0.1.0-beta.8',moduleFamilyId:'reanime-v1',moduleIdentity:'REANIME-VID-985732',moduleIdentityNumber:985732,releaseTrack:'beta',config:{baseUrl:'https://www.re-anime.live',runtime:{mode:'local',entry:'index.js'},caps:{homeMaxResults:60,maxResponseBytes:2000000,timeoutMs:15000,maxConcurrentRequests:1},capabilities:{discovery_v1:true}}};
export async function build(output){
  const sources=await Promise.all(['reanime-metadata.mjs','reanime-episode-metadata.mjs','reanime-presentation.mjs','reanime-catalogue-runtime.mjs'].map(p=>readFile(new URL('../src/anime/'+p,import.meta.url),'utf8')));
  const script=sources.map(s=>s.replaceAll('export function','function')).join('\n');
  await writeFile(resolve(output),storedZip([[manifest.id+'/module.json',JSON.stringify(manifest,null,2)+'\n'],[manifest.id+'/index.js',script]]),{flag:'wx'});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){if(process.argv.length!==3||!process.argv[2].endsWith('.zip'))throw Error('Usage: node scripts/build-reanime-catalogue.mjs output.zip');await build(process.argv[2]);}
