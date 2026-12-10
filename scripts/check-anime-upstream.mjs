import {readFile,mkdir,writeFile,mkdtemp,rm} from "node:fs/promises";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {checkFocusedManifest} from "../src/anime/focus-manifest.mjs";
import {spawnSync} from "node:child_process";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const review=JSON.parse(await readFile(join(root,"catalog/anime-upstream-review.json"),"utf8"));
const tester=resolve(root,".official-tester/bin/synthetiq-module-tester.js");
const dir=await mkdtemp(join(tmpdir(),"anime-static-"));
const results=[];
const focused=process.argv.includes("--focus");
const focus=focused?JSON.parse(await readFile(join(root,"catalog/anime-focus.json"),"utf8")):null;
const requireTester=createRequire(resolve(root,".official-tester/package.json"));
const AdmZip=focused?requireTester("adm-zip"):null;
try{
 for(const p of review.packages.filter(p=>!focused||focus.providers.some(x=>x.candidateId===p.candidateId))){
  const r={moduleId:p.moduleId,version:p.version,sha256:p.sha256,track:p.track,status:"FAIL",playback:"UNVERIFIED"};
  try{
   if(!/^https:\/\/(?:github\.com\/kas021\/Synthetiq-Modules\/releases\/download\/[A-Za-z0-9._-]+\/|raw\.githubusercontent\.com\/kas021\/Module-Testing-PL\/[a-f0-9]{40}\/modules\/)[A-Za-z0-9._-]+\.zip$/.test(p.url))throw Error("Unapproved archive URL");
   const response=await fetch(p.url,{redirect:"follow",signal:AbortSignal.timeout(20000)});
   if(!response.ok){await response.body?.cancel();r.status=[401,403,429,451].includes(response.status)?"BLOCKED":"FAIL";throw Error("Archive HTTP "+response.status);}
   const final=new URL(response.url);
   if(final.protocol!=="https:"||!["github.com","raw.githubusercontent.com","release-assets.githubusercontent.com","objects.githubusercontent.com"].includes(final.hostname)){await response.body?.cancel();throw Error("Unexpected archive redirect");}
   const reader=response.body.getReader(),chunks=[];let size=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2*1024*1024)throw Error("Archive limit exceeded");chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
   const bytes=Buffer.concat(chunks);
   if(createHash("sha256").update(bytes).digest("hex")!==p.sha256)throw Error("Digest mismatch");
   const path=join(dir,p.moduleId+"-"+p.sha256+".zip");await writeFile(path,bytes);
   const child=spawnSync(process.execPath,[tester,path,"--json"],{encoding:"utf8",timeout:20000,maxBuffer:1024*1024});
   let report;try{report=JSON.parse(child.stdout);}catch{throw Error("Official tester returned no JSON");}
   r.digest="PASS";r.contract=report.module?.contractVersion;r.handlers=report.exports||[];r.errorCodes=(report.errors||[]).map(e=>e.code);
   if(child.status!==0||report.status!=="PASS"||report.module?.id!==p.moduleId||report.evidenceLevel!=="CONTRACT_ONLY"){throw Error("Official static contract failed");}
   if(focused){
    const expected=focus.providers.find(x=>x.candidateId===p.candidateId)?.packageReferences.find(x=>x.sha256===p.sha256);
    if(!expected)throw Error("Missing exact focus reference");
    const entries=new AdmZip(bytes).getEntries().filter(e=>!e.isDirectory);
    if(entries.some(e=>e.header.size>2*1024*1024)||entries.reduce((n,e)=>n+e.header.size,0)>4*1024*1024)throw Error("Expanded archive exceeds focus limit");
    const json=entries.find(e=>/\.json$/i.test(e.entryName));
    const js=entries.find(e=>/(^|\/)index\.js$/.test(e.entryName));
    if(!json||!js)throw Error("Missing manifest or entry");
    r.manifest=checkFocusedManifest(JSON.parse(json.getData().toString("utf8")),expected,entries.map(e=>e.entryName),js.getData().toString("utf8"));
    if(r.manifest.errors.length)throw Error("Focused manifest check failed");
   }
   r.status="PASS";
  }catch(e){r.reason=String(e.message||"Archive inspection failed").replace(/https?:\/\/\S+/g,"[redacted]");}
  results.push(r);console.log(JSON.stringify(r));
 }
}finally{await rm(dir,{recursive:true,force:true});}
const result={schemaVersion:1,scope:"Archive SHA-256 and official static inspection only; no module execution, media or provider requests.",total:results.length,pass:results.filter(x=>x.status==="PASS").length,blocked:results.filter(x=>x.status==="BLOCKED").length,results};
await mkdir(join(root,"reports"),{recursive:true});await writeFile(join(root,focused?"reports/anime-focus-static.json":"reports/anime-upstream-static.json"),JSON.stringify(result,null,2)+"\n");
if(result.pass!==result.total)process.exitCode=1;
