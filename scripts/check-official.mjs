import {readFile,mkdir,writeFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const tester=resolve(process.argv[2]||process.env.SYNTHETIQ_TESTER||join(root,".official-tester/bin/synthetiq-module-tester.js"));
const catalog=JSON.parse(await readFile(join(root,"catalog/local-modules.json"),"utf8"));
const results=[];
for(const module of catalog.modules){
  if(!/^[A-Za-z0-9][A-Za-z0-9._-]*\.zip$/.test(module.packageFile))throw Error("Unsafe package filename");
  const zip=join(root,"modules",module.packageFile);
  const args=[tester,zip,"--json"];
  console.log("COMMAND: "+JSON.stringify([process.execPath,...args]));
  const child=spawnSync(process.execPath,args,{encoding:"utf8",timeout:30000,maxBuffer:2*1024*1024});
  console.log(child.stdout||"");
  if(child.stderr)console.error(child.stderr);
  let report;
  try{report=JSON.parse(child.stdout);}catch{
    report={status:"TESTER_UNAVAILABLE",playback:"PLAYBACK_UNVERIFIED",reason:child.error?.message||"Tester did not return JSON"};
  }
  const pass=child.status===0&&report.status==="PASS"&&report.evidenceLevel==="CONTRACT_ONLY"&&report.playback==="PLAYBACK_UNVERIFIED"&&report.module?.id===module.moduleId;
  results.push({moduleId:module.moduleId,version:module.version,pass,report});
}
const pass=results.filter(r=>r.pass).length;
const report={schemaVersion:1,scope:"Official static module contract inspection; not native playback",testerRevision:"b4686e8c592a1e73eb0c940f4cc7730bf745dac3",playback:"PLAYBACK_UNVERIFIED",total:results.length,pass,fail:results.length-pass,results};
await mkdir(join(root,"reports"),{recursive:true});
await writeFile(join(root,"reports/official-contract.json"),JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify({total:report.total,pass:report.pass,fail:report.fail,playback:report.playback}));
if(!results.length||pass!==results.length)process.exitCode=1;
