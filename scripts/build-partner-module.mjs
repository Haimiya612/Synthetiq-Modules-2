// Build only from a real provider configuration; do not modify the catalogue.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createPartnerAdapter} from '../src/video/partner-adapter.mjs';
import {storedZip} from './stored-zip.mjs';

export async function buildPartnerModule(config,output) {
  const {id,name,moduleVersion,moduleFamilyId,moduleIdentity,moduleIdentityNumber,catalogueUrl,mediaOrigins,artworkOrigins}=config;
  const simple=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(v);
  if(![id,moduleFamilyId,moduleIdentity].every(simple)||typeof name!=='string'||!name.trim()||name.length>100||!/^\d+\.\d+\.\d+-beta\.\d+$/.test(moduleVersion)||!Number.isSafeInteger(moduleIdentityNumber)||moduleIdentityNumber<1)throw Error('Invalid beta module identity');
  if(!output.endsWith('.zip'))throw Error('Output must be a ZIP');
  const options={catalogueUrl,mediaOrigins,artworkOrigins};
  createPartnerAdapter({...options,fetcher:()=>{throw Error('Unexpected build network request');}});
  const manifest={id,name,contentType:'video',contractVersion:4,moduleVersion,moduleFamilyId,moduleIdentity,moduleIdentityNumber,releaseTrack:'beta',config:{baseUrl:new URL(catalogueUrl).origin,runtime:{mode:'local',entry:'index.js'},caps:{homeMaxResults:120,maxResponseBytes:1048576,timeoutMs:15000,maxConcurrentRequests:2},capabilities:{discovery_v1:true}}};
  const source=(await readFile(new URL('../src/video/partner-adapter.mjs',import.meta.url),'utf8')).replace('export function createPartnerAdapter','function createPartnerAdapter');
  const script=source+'\nconst adapter = createPartnerAdapter({...'+JSON.stringify(options)+',fetcher:(...args)=>fetchv2(...args)});\n'+['searchResults','extractDetails','extractEpisodes','extractStreamUrl','discoveryHome','discoveryFeed'].map(key=>'globalThis.'+key+' = adapter.'+key+';').join('\n')+'\n';
  execFileSync(process.execPath,['--check','--input-type=commonjs'],{input:script});
  const archive=storedZip([[id+'/module.json',JSON.stringify(manifest,null,2)+'\n'],[id+'/index.js',script]]);
  await writeFile(resolve(output),archive,{flag:'wx'});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.length!==4)throw Error('Usage: node scripts/build-partner-module.mjs provider-config.json output.zip');
  await buildPartnerModule(JSON.parse(await readFile(process.argv[2],'utf8')),process.argv[3]);
}
