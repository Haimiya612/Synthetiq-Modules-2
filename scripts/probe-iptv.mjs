import {readFile,writeFile,mkdir} from "node:fs/promises";
import {probeHls} from "../src/hls-probe.mjs";
const configs=JSON.parse(await readFile(new URL("../src/iptv-configs.json",import.meta.url),"utf8"));
const unique=new Map();
for(const c of configs)for(const channel of c.channels)for(const url of channel.urls)unique.set(url,{channel:channel.title,country:channel.country,url});
const targets=[...unique.values()];
const results=[];
for(let i=0;i<targets.length;i+=3){
  results.push(...await Promise.all(targets.slice(i,i+3).map(async target=>({...target,...await probeHls(target.url)}))));
}
const totals=Object.fromEntries(["PASS","FAIL","BLOCKED"].map(status=>[status,results.filter(r=>r.status===status).length]));
const report={generatedAt:new Date().toISOString(),scope:"Direct public-broadcaster endpoints; manifest and segment bytes only; not device playback",totals,results};
await mkdir(new URL("../reports/",import.meta.url),{recursive:true});
await writeFile(new URL("../reports/iptv-live.json",import.meta.url),JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify(totals));
if(totals.PASS===0||totals.FAIL>0)process.exitCode=1;
