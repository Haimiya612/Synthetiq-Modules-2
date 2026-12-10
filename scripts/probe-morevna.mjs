import {readFile,mkdir,writeFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
const c=JSON.parse(await readFile(new URL("../src/anime/morevna-config.json",import.meta.url),"utf8"));
const results=[];
for(const title of c.titles)for(const e of title.episodes)for(const s of e.sources){
 const row={episode:e.number,language:s.language,status:"FAIL"};
 try{
  // FFmpeg is an independent decoder, not Player's native engine. Check early and later samples.
  for(const offset of [0,60]){
   const p=spawnSync("ffmpeg",["-nostdin","-v","error","-xerror","-rw_timeout","15000000","-ss",String(offset),"-i",s.url,"-t","5","-map","0:v:0","-map","0:a:0","-f","null","-"],{timeout:45000,encoding:"utf8",maxBuffer:65536});
   if(p.status!==0)throw Error("FFmpeg sample failed at "+offset+" seconds");
  }
  row.status="PASS";row.samplesSeconds=[0,60];row.sampleDuration=5;
 }catch(e){row.reason=String(e.message||e);}
 results.push(row);console.log(JSON.stringify(row));
}
const bytes=await readFile(new URL("../testing/"+c.id+"-"+c.version+".zip",import.meta.url));
const report={moduleId:c.id,version:c.version,sha256:createHash("sha256").update(bytes).digest("hex"),scope:"Independent FFmpeg early and later audio/video decode samples, not app playback or EOF.",nativePlayback:"UNVERIFIED",results};
await mkdir(new URL("../reports/",import.meta.url),{recursive:true});await writeFile(new URL("../reports/morevna-native-contract.json",import.meta.url),JSON.stringify(report,null,2)+"\n");
if(results.some(r=>r.status!=="PASS"))process.exitCode=1;
