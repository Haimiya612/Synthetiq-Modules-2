import {test} from "node:test";
import assert from "node:assert/strict";
import {installPartnerAnime} from "../src/anime/partner-v4-runtime.mjs";
const api="https://api.example.invalid",media="https://media.example.invalid",captions="https://captions.example.invalid";
const base={catalogueUrl:api+"/catalogue",identityOrigin:"https://identity.example.invalid",apiOrigins:[api],mediaOrigins:[media],captionOrigins:[captions],caps:{homeMaxResults:60,maxResponseBytes:16384,timeoutMs:12000,maxConcurrentRequests:2},mediaHeaderPolicy:{referer:api+"/"},captionHeaderPolicy:{},catalogueTtlMs:60000};
const title={id:"t1",title:"Original test title",adult:false,rating:"PG",description:"Synthetic catalogue",episodes:[{id:"s1e1",season:1,number:1,title:"First",variants:{sub:api+"/resolve/a",dub:api+"/resolve/b"}},{id:"s2e1",season:2,number:1,variants:{sub:api+"/resolve/c"}}]};
const payload={schemaVersion:1,titles:[title,{...title,id:"adult",adult:true},{...title,id:"unknown",rating:null}]};
const result={titleId:"t1",episodeId:"s1e1",language:"sub",url:media+"/original.m3u8",streamType:"hls",headers:{Referer:api+"/"},subtitles:[{url:captions+"/en.vtt",label:"English",lang:"en",kind:"subtitles",headers:{}}],isLive:false};
function boot(transport,config=base){const g={fetchv2:transport};new Function("globalThis","("+installPartnerAnime.toString()+")("+JSON.stringify(config)+");")(g);return g;}
function response(value,overrides={}){return {status:200,ok:true,headers:{"Content-Type":"application/json"},json:async()=>structuredClone(value),...overrides};}
test("V4 search, discovery, exact identity and episode/language availability",async()=>{
 let calls=0;
 const g=boot(async(url,h,m,b,o)=>{calls++;assert.equal(url,base.catalogueUrl);assert.equal(m,"GET");assert.equal(o.followRedirects,false);return response(payload);});
 assert.deepEqual(await g.searchResults(""),[]);
 const [rows,home]=await Promise.all([g.searchResults("original"),g.discoveryHome()]);
 assert.equal(calls,1);assert.equal(rows.length,1);assert.equal(rows[0].id,rows[0].href);assert.deepEqual(home.sections[0].items,rows);
 const d=await g.extractDetails(rows[0].href);assert.equal(d.id,rows[0].id);
 const episodes=await g.extractEpisodes(d.id);assert.equal(episodes.length,2);assert.notEqual(episodes[0].href,episodes[1].href);assert.deepEqual(episodes.map(e=>e.dubAvailable),[true,false]);
 assert.deepEqual(await g.discoveryFeed("catalogue",2),{items:[],page:2,hasMore:false});
 await assert.rejects(g.discoveryFeed("catalogue",0),/Unknown/);
 await assert.rejects(g.extractStreamUrl(episodes[1].href,"dub"),/unavailable/);assert.equal(calls,1);
});
test("fresh native media resolution validates exact episode, separate headers and captions",async()=>{
 let resolves=0;
 const g=boot(async url=>url===base.catalogueUrl?response(payload):(resolves++,response({...result,url:media+"/sample-"+resolves+".m3u8"})));
 const [row]=await g.searchResults("original"),[e]=await g.extractEpisodes(row.id);
 const a=await g.extractStreamUrl(e.href,"sub"),b=await g.extractStreamUrl(e.href,"sub",true);
 assert.equal(resolves,2);assert.notEqual(a.url,b.url);assert.equal(a.streamType,"hls");assert.deepEqual(a.headers,{Referer:api+"/"});assert.deepEqual(a.subtitles[0].headers,{});assert.equal(a.subtitles[0].lang,"en");
});
test("mismatch, foreign origin and forbidden headers fail closed",async()=>{
 for(const bad of [{...result,episodeId:"other"},{...result,language:"dub"},{...result,url:"https://foreign.invalid/a.mp4"},{...result,headers:{Cookie:"forbidden"}},{...result,subtitles:[{...result.subtitles[0],url:"https://foreign.invalid/en.vtt"}]}]){
  const g=boot(async url=>response(url===base.catalogueUrl?payload:bad));
  const [row]=await g.searchResults("original"),[e]=await g.extractEpisodes(row.id);
  await assert.rejects(g.extractStreamUrl(e.href,"sub"),/Mismatched|Unapproved|Invalid captions/);
 }
});
test("bridge denial, dropped body, malformed JSON and redirects never fall back",async()=>{
 for(const bad of [response(null,{status:403,ok:false}),response(null,{status:0,ok:false}),response(null,{bodyDropped:true}),response(null,{headers:{"Content-Type":"text/html"}}),response(null,{finalUrlKnown:true,finalUrl:api+"/other"}),response(null,{json:async()=>{throw Error("invalid");}})]){
  let count=0;const g=boot(async()=>{count++;return bad;});
  await assert.rejects(g.searchResults("original"),/Provider|JSON|redirect/);assert.equal(count,1);
 }
});
test("feed pagination is one-based, capped, and no fabricated results",async()=>{
 const titles=Array.from({length:61},(_,i)=>({...title,id:"t"+i,title:"Title "+i}));
 const g=boot(async()=>response({schemaVersion:1,titles}));
 const a=await g.discoveryFeed("catalogue",1),b=await g.discoveryFeed("catalogue",2),c=await g.discoveryFeed("catalogue",3);
 assert.deepEqual([a.items.length,b.items.length,c.items.length],[30,30,1]);assert.deepEqual([a.hasMore,b.hasMore,c.hasMore],[true,true,false]);assert.equal(new Set([...a.items,...b.items,...c.items].map(x=>x.id)).size,61);
});
test("invalid episode catalogue and arbitrary references fail closed",async()=>{
 const bad={...payload,titles:[{...title,episodes:[title.episodes[0],{...title.episodes[0],id:"dup"}]}]};
 const g=boot(async()=>response(bad));await assert.rejects(g.searchResults("original"),/Invalid episode/);
 const h=boot(async()=>response(payload));await assert.rejects(h.extractStreamUrl("https://foreign.invalid/anything","sub"),/Unknown episode/);
});
