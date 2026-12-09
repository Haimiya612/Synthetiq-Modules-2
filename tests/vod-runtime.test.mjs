import {test} from "node:test";
import {readFile} from "node:fs/promises";
import {installVod} from "../src/vod-runtime.mjs";
const config=JSON.parse(await readFile(new URL("../src/vod-reference.json",import.meta.url),"utf8"));
async function verifyVod(config,install){
 const mp4=Uint8Array.from([0,0,0,24,102,116,121,112,105,115,111,109,0,0,0,0,105,115,111,109,0,0,0,0]);
 const hls="#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2000000\nvariant.m3u8";
 const fixture=JSON.parse(JSON.stringify(config));
 const base=fixture.allowedOrigins[0]+"/fixture/";
 fixture.titles.push({id:"anime-fixture",title:"Anime fixture",kind:"anime",description:"Synthetic test only",attribution:"Test",license:"Test",episodes:[{id:"fixture-3",number:3,title:"Episode 3",sources:[{url:base+"sub.m3u8",language:"sub",type:"hls",label:"Sub"},{url:base+"dub.mp4",language:"dub",type:"mp4",label:"Dub"}]},{id:"fixture-4",number:4,title:"Episode 4",sources:[{url:base+"bad.mp4",language:"original",type:"mp4",label:"Broken"},{url:base+"good.mp4",language:"original",type:"mp4",label:"Fallback"}]}]});
 let calls=[],deny=false,assertions=0;
 const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
 const reject=async(fn,pattern)=>{let e;try{await fn()}catch(x){e=x}ok(e&&pattern.test(e.message),"Expected "+pattern)};
 const g={fetchv2:async(url,headers,method,body,options)=>{
   calls.push(url);if(method!=="GET"||options.followRedirects!==false)throw Error("Transport contract");
   const binary=Uint8Array.from(mp4);
   if(deny)return{status:403,url};
   if(url.endsWith(".m3u8"))return{status:200,url,text:async()=>hls};
   if(url.endsWith("bad.mp4"))return{status:200,url,body:"<html>"};
   return{status:206,url,arrayBuffer:async()=>binary.buffer};
 }};
 new Function("globalThis","("+install.toString()+")("+JSON.stringify(fixture)+");")(g);
 const home=await g.searchResults("");ok(home.length===4&&calls.length===0,"Home");
 const match=await g.searchResults("sintel");ok(match.length===1,"Search");
 const detail=await g.extractDetails(match[0].href);ok(detail.metadataKind==="movie"&&detail.description.includes("CC BY"),"Details");
 const movie=await g.extractEpisodes(detail.id);ok(movie.length===1&&movie[0].number===1,"Movie episode");
 ok((await g.extractStreamUrl(movie[0].href,"sub")).streamType==="mp4","Original film playback");
 const ep=await g.extractEpisodes("anime-fixture");ok(ep.length===2&&ep[0].number===3&&ep[1].number===4&&ep[0].dubAvailable,"Episode ordering and flags");
 ok((await g.extractStreamUrl(ep[0].href,"sub")).streamType==="hls","HLS sub");
 ok((await g.extractStreamUrl(ep[0].id,"dub")).streams[1].endsWith("dub.mp4"),"Dub");
 ok((await g.extractStreamUrl(ep[1].id)).streams[1].endsWith("good.mp4"),"Validated fallback");
 await reject(()=>g.extractStreamUrl(ep[1].id,"dub"),/unavailable/);
 const n=calls.length;await reject(()=>g.extractStreamUrl("https://unknown.invalid/file.mp4"),/Unknown/);ok(calls.length===n,"No arbitrary network");
 deny=true;const before=calls.length;await reject(()=>g.extractStreamUrl(ep[1].id),/access denied/);ok(calls.length===before+1,"No fallback after access denial");
 await reject(()=>g.extractStreamUrl("anime-fixture"),/Select an episode/);
 return assertions;
}
test("VOD movie, episodic anime, HLS/MP4, language selection and failure paths",async()=>{if(await verifyVod(config,installVod)!==15)throw Error("Assertion count mismatch");});
