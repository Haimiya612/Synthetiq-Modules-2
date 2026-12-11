import {readFile,mkdtemp,writeFile,mkdir,rm,copyFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';

export const manifest = {
  id:'reanime-v1',name:'Re:ANIME · Metadata Beta',contentType:'video',contractVersion:4,
  moduleVersion:'0.1.0-beta.1',moduleFamilyId:'reanime-v1',moduleIdentity:'REANIME-VID-985732',moduleIdentityNumber:985732,releaseTrack:'beta',
  config:{baseUrl:'https://www.re-anime.live',runtime:{mode:'local',entry:'index.js'},caps:{homeMaxResults:60,maxResponseBytes:2000000,timeoutMs:15000,maxConcurrentRequests:2},capabilities:{discovery_v1:true}}
};
export async function buildReanimeMetadata(output){
  const source = await Promise.all(['reanime-metadata.mjs','reanime-episode-metadata.mjs','reanime-metadata-runtime.mjs'].map(p=>readFile(new URL('../src/anime/'+p,import.meta.url),'utf8')));
  const script=source.map(s=>s.replaceAll('export function','function')).join('\n');
  const tmp=await mkdtemp(join(tmpdir(),'reanime-metadata-'));
  try{
    const dir=join(tmp,manifest.id);await mkdir(dir);
    await writeFile(join(dir,'module.json'),JSON.stringify(manifest,null,2)+'\n');
    await writeFile(join(dir,'index.js'),script);
    execFileSync(process.execPath,['--check',join(dir,'index.js')]);
    const zip=join(tmp,'package.zip');
    execFileSync('zip',['-q','-X',zip,manifest.id+'/module.json',manifest.id+'/index.js'],{cwd:tmp});
    execFileSync('unzip',['-tqq',zip]);
    await copyFile(zip,resolve(output),1);
  }finally{await rm(tmp,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.length!==3||!process.argv[2].endsWith('.zip'))throw Error('Usage: node scripts/build-reanime-metadata.mjs output.zip');
  await buildReanimeMetadata(process.argv[2]);
}
