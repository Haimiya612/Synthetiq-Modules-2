import {readFile,mkdir,writeFile} from "node:fs/promises";
import {probeHls} from "../src/hls-probe.mjs";
const configs=await Promise.all(["vod-reference.json","vod-anime.json"].map(async name=>JSON.parse(await readFile(new URL("../src/"+name,import.meta.url),"utf8"))));
async function probeMP4(url){
  try{
    const response=await fetch(url,{headers:{Range:"bytes=0-65535",Accept:"video/mp4"},redirect:"error",signal:AbortSignal.timeout(20000)});
    if(response.status!==206){await response.body?.cancel();return {status:[401,403,429,451].includes(response.status)?"BLOCKED":"FAIL",reason:"Expected byte range HTTP 206; got "+response.status};}
    const reader=response.body.getReader(), chunks=[];let total=0;
    try{while(total<65536){const {done,value}=await reader.read();if(done)break;const part=value.subarray(0,65536-total);chunks.push(part);total+=part.length;}}finally{await reader.cancel().catch(()=>{});}
    const bytes=Buffer.concat(chunks.map(x=>Buffer.from(x)));
    if(bytes.length<16||bytes.subarray(4,8).toString("ascii")!=="ftyp")return {status:"FAIL",reason:"MP4 signature missing"};
    return {status:"PASS",bytes:bytes.length,range:response.headers.get("content-range"),reason:"MP4 byte range and ISO BMFF signature"};
  }catch(e){return{status:"BLOCKED",reason:String(e.cause?.code||e.message)};}
}
const results=[];
for(const config of configs)for(const title of config.titles)for(const ep of title.episodes)for(const source of ep.sources){
 const result=source.type==="mp4"?await probeMP4(source.url):await probeHls(source.url);
 results.push({moduleId:config.id,title:title.title,episode:ep.number,url:source.url,...result});console.log(JSON.stringify(results[results.length-1]));
}
const subtitleResults=[];
const tracks=new Map();
for(const config of configs)for(const title of config.titles)for(const ep of title.episodes)for(const source of ep.sources)for(const track of source.subtitles||[])tracks.set(track.url,track);
for(const track of tracks.values()){
 let result;
 try{
  const response=await fetch(track.url,{redirect:"error",signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error("HTTP "+response.status);
  const text=await response.text();
  if(text.length>100000||!/\d{2}:\d{2}:\d{2},\d{3}\s+-->\s+\d{2}:\d{2}:\d{2},\d{3}/.test(text))throw Error("Invalid SRT");
  result={status:"PASS",url:track.url};
 }catch(e){result={status:"FAIL",url:track.url,reason:String(e.message||e)};}
 subtitleResults.push(result);console.log(JSON.stringify(result));
}
const totals=Object.fromEntries(["PASS","FAIL","BLOCKED"].map(k=>[k,results.filter(x=>x.status===k).length]));
await mkdir(new URL("../reports/",import.meta.url),{recursive:true});
await writeFile(new URL("../reports/vod-reference.json",import.meta.url),JSON.stringify({scope:"MP4 prefix/HLS media probe only; not native decode or full playback",totals,results,subtitleResults},null,2)+"\n");
console.log(JSON.stringify(totals));
if(totals.FAIL||totals.BLOCKED||!totals.PASS||subtitleResults.some(x=>x.status!=="PASS"))process.exitCode=1;
