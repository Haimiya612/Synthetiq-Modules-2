import {test} from "node:test";
import assert from "node:assert/strict";
import {probeHls} from "../src/hls-probe.mjs";
const u="https://example.invalid/master.m3u8";
const master="#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2000000\nvariant.m3u8";
const media="#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\nsegment.ts";
const ts=new Uint8Array(4096);ts[0]=ts[188]=ts[376]=0x47;
const fixtures={"master.m3u8":master,"variant.m3u8":media,"segment.ts":ts};
const run=(overrides={})=>probeHls(u,{fetchImpl:async url=>{const key=url.split("/").pop();const data=Object.hasOwn(overrides,key)?overrides[key]:fixtures[key];return typeof data==="number"?new Response("",{status:data}):new Response(data);}});
test("master to variant to verified media",async()=>assert.equal((await run()).status,"PASS"));
test("HTML cannot pass as a segment",async()=>assert.equal((await run({"segment.ts":"<html>"})).status,"FAIL"));
test("denied requests are blocked",async()=>assert.equal((await run({"variant.m3u8":403})).status,"BLOCKED"));
test("encryption is blocked",async()=>assert.equal((await run({"variant.m3u8":"#EXTM3U\n#EXT-X-KEY:METHOD=SAMPLE-AES,URI=\"key\"\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\nsegment.ts"})).status,"BLOCKED"));
test("cross-origin requests are never made",async()=>assert.equal((await run({"master.m3u8":"#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nhttps://other.invalid/stream.m3u8"})).status,"BLOCKED"));

test("same-origin redirect resolves relative child paths from the final URL",async()=>{
  const visited=[];
  const result=await probeHls(u,{fetchImpl:async url=>{visited.push(url);if(url===u)return new Response("",{status:302,headers:{Location:"/next/master.m3u8"}});if(url.endsWith("/next/master.m3u8"))return new Response(master);if(url.endsWith("/next/variant.m3u8"))return new Response(media);if(url.endsWith("/next/segment.ts"))return new Response(ts);throw Error("Unexpected URL");}});
  assert.equal(result.status,"PASS");assert.equal(visited.length,4);
});
test("cross-origin redirect is blocked before fetching target",async()=>{
  let hits=0;const result=await probeHls(u,{fetchImpl:async()=>{hits++;return new Response("",{status:302,headers:{Location:"https://other.invalid/master.m3u8"}});}});
  assert.equal(result.status,"BLOCKED");assert.equal(hits,1);
});
