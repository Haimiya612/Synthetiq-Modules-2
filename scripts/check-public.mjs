import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const base="https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/";
const read=async path=>JSON.parse(await readFile(new URL("../"+path,import.meta.url),"utf8"));
async function download(url){const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(20000),headers:{Accept:"*/*","Cache-Control":"no-cache"}});if(response.status!==200)throw Error("Public request returned "+response.status+" for "+url);return Buffer.from(await response.arrayBuffer());}
for(const path of ["repository.json","experimental.json"]){
 const local=await read(path),remote=JSON.parse((await download(base+path+"?check="+encodeURIComponent(process.env.GITHUB_SHA||Date.now()))).toString("utf8"));
 assert.deepEqual(remote,local);assert.equal(remote.enabled,true);assert.equal(remote.schemaVersion,1);
 for(const entry of remote.modules){
  assert.ok(entry.packageUrl.startsWith(base+"modules/"));
  const bytes=await download(entry.packageUrl+"?check="+encodeURIComponent(process.env.GITHUB_SHA||Date.now()));
  assert.equal(bytes.subarray(0,4).toString("hex"),"504b0304");
  assert.equal(createHash("sha256").update(bytes).digest("hex"),entry.sha256);
 }
 console.log(path+" public HTTPS, schema, "+remote.modules.length+" package downloads and hashes: PASS");
}
