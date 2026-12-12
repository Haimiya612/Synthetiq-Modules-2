import {readFile,mkdtemp,writeFile,mkdir,rm,copyFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
export const manifest={
  id:'reanime-v1',name:'Re:ANIME · Metadata Beta',contentType:'video',contractVersion:4,
  moduleVersion:'0.1.0-beta.4',moduleFamilyId:'reanime-v1',moduleIdentity:'REANIME-VID-985732',moduleIdentityNumber:985732,releaseTrack:'beta',
  config:{baseUrl:'https://www.re-anime.live',runtime:{mode:'local',entry:'index.js'},caps:{homeMaxResults:60,maxResponseBytes:2000000,timeoutMs:15000,maxConcurrentRequests:2},capabilities:{discovery_v1:true}}
};
export async function buildRecovery(output){
  if(!output.endsWith('.zip'))throw Error('Output must be a ZIP');
  const script=await readFile(new URL('../src/anime/reanime-recovery-runtime.mjs',import.meta.url),'utf8');
  const tmp=await mkdtemp(join(tmpdir(),'reanime-recovery-'));
  try{
    const folder=join(tmp,manifest.id);await mkdir(folder);
    await writeFile(join(folder,'module.json'),JSON.stringify(manifest,null,2)+'\n');
    await writeFile(join(folder,'index.js'),script);
    execFileSync(process.execPath,['--check',join(folder,'index.js')]);
    const zip=join(tmp,'package.zip');
    execFileSync('zip',['-q','-X',zip,manifest.id+'/module.json',manifest.id+'/index.js'],{cwd:tmp});
    execFileSync('unzip',['-tqq',zip]);
    await copyFile(zip,resolve(output),1);
  }finally{await rm(tmp,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.length!==3)throw Error('Usage: node scripts/build-reanime-recovery.mjs output.zip');
  await buildRecovery(process.argv[2]);
}
