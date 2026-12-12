import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {storedZip} from './build-reanime-catalogue.mjs';
export const manifest={id:'reanime-v1',name:'Re:ANIME · Discovery Beta',contentType:'video',contractVersion:4,moduleVersion:'0.1.0-beta.9',moduleFamilyId:'reanime-v1',moduleIdentity:'REANIME-VID-985732',moduleIdentityNumber:985732,releaseTrack:'beta',config:{baseUrl:'https://reanime.cz',runtime:{mode:'local',entry:'index.js'},caps:{homeMaxResults:60,maxResponseBytes:2000000,timeoutMs:15000,maxConcurrentRequests:1},capabilities:{discovery_v1:true}}};
export async function build(output){const script=await readFile(new URL('../src/anime/reanime-cz-runtime.mjs',import.meta.url));await writeFile(resolve(output),storedZip([[manifest.id+'/module.json',JSON.stringify(manifest,null,2)+'\n'],[manifest.id+'/index.js',script]]),{flag:'wx'});}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await build(process.argv[2]);
