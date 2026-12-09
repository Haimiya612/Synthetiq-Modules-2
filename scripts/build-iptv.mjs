import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { installIptv } from "../src/iptv-runtime.mjs";
const configs=JSON.parse(await readFile(new URL("../src/iptv-configs.json",import.meta.url),"utf8"));
const functionSource=installIptv.toString();
const runtimeSource=c => "("+functionSource+")("+JSON.stringify(c)+");\n";
function manifest(c){
 return {id:c.id,moduleId:c.id,name:c.name,contractVersion:3,contentType:"video",moduleVersion:c.version,releaseTrack:"beta",moduleFamilyId:c.id.replace(/-/g,"_"),moduleIdentity:"STQ-VID-"+c.identityNumber,moduleIdentityNumber:c.identityNumber,config:{baseUrl:c.baseUrl,runtime:{entry:"index.js",mode:"local"},caps:{homeMaxResults:c.homeMaxResults,maxResponseBytes:c.maxResponseBytes,timeoutMs:c.timeoutMs,maxConcurrentRequests:c.maxConcurrentRequests}}};
}
function utf8(str){return Uint8Array.from(unescape(encodeURIComponent(str)),c=>c.charCodeAt(0));}
function crc32(bytes){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function zipStored(entries){
 const out=[],central=[];
 const le=(array,n,v)=>{for(let i=0;i<n;i++)array.push((v>>>(i*8))&255)};
 const add=(a,b)=>{for(const x of b)a.push(x)};
 for(const entry of entries){
  const n=utf8(entry.name),d=utf8(entry.content),crc=crc32(d),offset=out.length;
  le(out,4,0x04034b50);le(out,2,20);le(out,2,0x800);le(out,2,0);le(out,2,0);le(out,2,33);le(out,4,crc);le(out,4,d.length);le(out,4,d.length);le(out,2,n.length);le(out,2,0);add(out,n);add(out,d);
  le(central,4,0x02014b50);le(central,2,20);le(central,2,20);le(central,2,0x800);le(central,2,0);le(central,2,0);le(central,2,33);le(central,4,crc);le(central,4,d.length);le(central,4,d.length);le(central,2,n.length);le(central,2,0);le(central,2,0);le(central,2,0);le(central,2,0);le(central,4,0);le(central,4,offset);add(central,n);
 }
 const offset=out.length;add(out,central);
 le(out,4,0x06054b50);le(out,2,0);le(out,2,0);le(out,2,entries.length);le(out,2,entries.length);le(out,4,central.length);le(out,4,offset);le(out,2,0);
 return Uint8Array.from(out);
}
function packageBytes(c){return zipStored([{name:c.id+"/"+c.id+".json",content:JSON.stringify(manifest(c),null,2)+"\n"},{name:c.id+"/index.js",content:runtimeSource(c)}]);}
await mkdir(new URL("../testing/",import.meta.url),{recursive:true});
await mkdir(new URL("../modules/",import.meta.url),{recursive:true});
for(const c of configs){const bytes=packageBytes(c);const file=new URL("../modules/"+c.id+"-"+c.version+".zip",import.meta.url);if(process.argv.includes("--check")){const previous=await readFile(file);if(!previous.equals(Buffer.from(bytes)))throw Error("Outdated ZIP "+c.id);}else{await writeFile(file,bytes);}console.log(c.id+" SHA-256 "+createHash("sha256").update(bytes).digest("hex"));}
