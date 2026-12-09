import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {createAniPmCatalog} from "../src/anime/anipm-catalog.mjs";
const requests=[];
const client=createAniPmCatalog(async(url,{timeoutMs,maxBytes})=>{
  const parsed=new URL(url);
  assert.equal(parsed.origin,"https://ani.pm");
  assert.match(parsed.pathname,/^\/api\/partner\/v1\/(?:top|titles|series\/\d+)$/);
  assert.equal(parsed.searchParams.get("adult"),"0");
  const r=await fetch(url,{headers:{Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(timeoutMs)});
  requests.push({path:parsed.pathname,status:r.status});
  if(!r.ok){await r.body?.cancel();const e=Error("Catalogue HTTP "+r.status);e.httpStatus=r.status;throw e;}
  if(!r.headers.get("content-type")?.toLowerCase().includes("json")){await r.body?.cancel();throw Error("Expected JSON");}
  const reader=r.body.getReader(),chunks=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maxBytes)throw Error("Response cap exceeded");chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
});
const report={schemaVersion:1,provider:"ani-pm",scope:"Partner catalogue only. No playback URL, media request, iframe or device test.",requests,status:"FAIL"};
try{
 const home=await client.home(10);
 const search=await client.search("frieren",10);
 assert.ok(home.length>0&&search.length>0);
 const selected=search.find(t=>t.anilistId===154587);
 assert.ok(selected);
 const series=await client.series(selected.id);
 assert.ok(series.episodes.length>0);
 assert.ok(series.episodes.every(e=>e.metadataOnly&&!("href" in e)));
 report.status="PASS";report.homeCount=home.length;report.searchCount=search.length;report.seriesId=selected.anilistId;report.episodeCount=series.episodes.length;
 report.reportedSub=series.episodes.filter(e=>e.providerReportedAvailability.sub).length;
 report.reportedDub=series.episodes.filter(e=>e.providerReportedAvailability.dub).length;
}catch(e){report.status=[401,403,429,451].includes(e.httpStatus)?"BLOCKED":"FAIL";report.reason=String(e.message||e);process.exitCode=1;}
await mkdir(new URL("../reports/",import.meta.url),{recursive:true});
await writeFile(new URL("../reports/anipm-catalog.json",import.meta.url),JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify(report));
