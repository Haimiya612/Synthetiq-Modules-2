import {test} from "node:test";
import {readFile} from "node:fs/promises";
import {installIptv} from "../src/iptv-runtime.mjs";
const configs=JSON.parse(await readFile(new URL("../src/iptv-configs.json",import.meta.url),"utf8"));
async function verifyRuntime(c,source){
  let checks=0;
  const ok=(v,m)=>{if(!v)throw new Error(c.id+": "+m);checks++;};
  const rejects=async(fn,pattern)=>{let error;try{await fn();}catch(e){error=e;}ok(error&&pattern.test(String(error.message)),String(error&&error.message)+" expected "+pattern);};
  const first=c.channels[0].urls[0],second=c.channels[0].urls[1],news=c.channels[1].urls[0];
  const unknown="https://not-reviewed.example.invalid/stream.m3u8";
  const playlist="#EXTM3U\r\n#EXTINF:-1,Unknown\r\n"+unknown+"\r\n#EXTINF:-1,Das Erste\r\n"+first+"\r\n#EXTINF:-1,Das Erste duplicated\r\n"+first+"\r\n#EXTINF:-1,Das Erste alternate\r\n"+second+"\r\n#EXTINF:-1,News\r\n"+news+"\r\n";
  const master="#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-STREAM-INF:BANDWIDTH=2000000\nvariant.m3u8";
  const media="#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\nsegment.ts";
  const hits=[];
  let list=playlist, streamA=master, statusA=200,streamB=media, statusB=200,redirectLocation="";
  const g={fetchv2:async(url,headers,method,body,options)=>{
    hits.push(url);
    if(method!=="GET"||options.followRedirects!==false)throw Error("HTTP contract");
    if(url===c.playlistUrl)return {status:200,body:list,url};
    if((c.additionalPlaylistUrls||[]).includes(url))return {status:200,body:"#EXTM3U\n",url};
    if(url===first)return {status:statusA,text:async()=>streamA,url,headers:{location:redirectLocation}};
    if(url===first.replace(/master\.m3u8$/,"redirected.m3u8"))return {status:200,body:master,url};
    if(url===second)return {status:statusB,json:async()=>streamB,url};
    if(url===news)return {status:200,body:media,url};
    throw Error("Unexpected HTTP request");
  }};
  new Function("globalThis",source)(g);
  ok(["searchResults","extractDetails","extractEpisodes","extractStreamUrl"].every(k=>typeof g[k]==="function"),"handler export");
  const [home,match]=await Promise.all([g.searchResults(""),g.searchResults("ERSTE")]);
  ok(home.length===2&&match.length===1&&match[0].id==="das-erste","search/dedup/allowlist");
  ok(hits.filter(x=>x===c.playlistUrl).length===1,"concurrent load coalesced");
  const details=await g.extractDetails(match[0].href);
  ok(details.title==="Das Erste"&&details.href===match[0].href,"details");
  const eps=await g.extractEpisodes(details.id);
  ok(eps.length===1&&eps[0].number===1&&eps[0].href===details.href,"live episode");
  const resolved=await g.extractStreamUrl(eps[0].href);
  ok(resolved.streamType==="hls"&&resolved.streams.length===2&&resolved.streams[0]==="Live"&&resolved.streams[1]===first,"flat stream contract");
  streamA="<html>not media</html>";
  ok((await g.extractStreamUrl("das-erste")).streams[1]===second,"HTML rejected; reviewed fallback");
  statusA=403;const before=hits.length;
  await rejects(()=>g.extractStreamUrl("das-erste"),/refused access/);
  ok(!hits.slice(before).includes(second),"no fallback on access denial");
  statusA=200;streamA="#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXT-X-KEY:METHOD=SAMPLE-AES,URI=\"x\"\n#EXTINF:6,\nsegment.ts";
  streamB="<html>";
  await rejects(()=>g.extractStreamUrl("das-erste"),/No valid live HLS/);
  const old=hits.length;
  await rejects(()=>g.extractStreamUrl(unknown),/Unknown channel/);
  ok(hits.length===old&&!hits.includes(unknown),"no arbitrary URL requests");
  list="<html>challenge</html>";
  await rejects(()=>g.extractStreamUrl("das-erste"),/Expected IPTV/);
  list="#EXTM3U\n#EXTINF:-1,Unreviewed\n"+unknown;
  await rejects(()=>g.extractStreamUrl("das-erste"),/No reviewed broadcaster/);
  list=playlist;
  ok((await g.extractStreamUrl("tagesschau24")).streams[1]===news,"recover after failure");
  statusA=302;redirectLocation=first.replace(/master\.m3u8$/,"redirected.m3u8");
  ok((await g.extractStreamUrl("das-erste")).streams[1]===first,"same-origin redirect accepted");
  redirectLocation="https://not-reviewed.example.invalid/stream.m3u8";
  await rejects(()=>g.extractStreamUrl("das-erste"),/refused access/);
  ok(!hits.includes(redirectLocation),"cross-origin redirect not requested");
  return checks;
}
for(const c of configs)test(c.id+" dynamic playlist compatibility",async()=>{
 const fixture={...c,snapshot:false,channels:configs[0].channels};
 const checks=await verifyRuntime(fixture,"("+installIptv.toString()+")("+JSON.stringify(fixture)+");");
 if(checks!==18)throw Error("Unexpected assertion count: "+checks);
});
async function verifySnapshot(c,source){
  let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++};
  let hits=[],deny=false,invalid=false;
  const g={fetchv2:async(url)=>{hits.push(url);if(!c.channels.some(ch=>ch.urls.includes(url)))throw Error("unexpected endpoint");return {status:deny?403:200,url,body:invalid?"<html>": "#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\nsegment.ts"};}};
  new Function("globalThis",source)(g);
  const items=await g.searchResults("");ok(items.length===c.channels.length,"snapshot search");
  ok((await g.liveHome()).length===items.length,"liveHome");
  const item=items[0],detail=await g.extractDetails(item.href),episodes=await g.extractEpisodes(detail.id);
  ok(detail.id===item.id&&episodes.length===1&&episodes[0].href===item.href,"details and episode");
  ok(hits.length===0,"catalogue has no network dependency");
  const stream=await g.extractStreamUrl(item.href);
  ok(stream.streams.length===2&&stream.streams[1]===c.channels[0].urls[0]&&stream.streamType==="hls","flat stream");
  deny=true;let caught=false;try{await g.extractStreamUrl(item.id)}catch(e){caught=/refused access/.test(e.message)}ok(caught,"access denial");
  deny=false;invalid=true;caught=false;try{await g.extractStreamUrl(item.id)}catch(e){caught=/No valid live HLS/.test(e.message)}ok(caught,"HTML rejection");
  caught=false;try{await g.extractStreamUrl("https://example.invalid/")}catch(e){caught=/Unknown channel/.test(e.message)}ok(caught,"unknown ref");
  return assertions;
}
for(const c of configs)test(c.id+" published snapshot runtime",async()=>{
 const checks=await verifySnapshot(c,"("+installIptv.toString()+")("+JSON.stringify(c)+");");
 if(checks!==8)throw Error("Unexpected snapshot assertion count "+checks);
});

test("TVAtlas documented upstream snapshot: every channel round-trips with exact reviewed URL",async()=>{
 const c=configs.find(x=>x.candidateId==="tvatlas-app");
 if(!c||!c.sourceAttribution.notice.includes("MIT License")||c.channels.length!==9)throw Error("source provenance missing");
 let hits=0;
 const g={fetchv2:async url=>{hits++;if(!c.channels.some(ch=>ch.urls.includes(url)))throw Error("Unreviewed URL");return {status:200,url,body:"#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\nsegment.ts"};}};
 new Function("globalThis","("+installIptv.toString()+")("+JSON.stringify(c)+");")(g);
 for(const item of await g.liveHome()){
  const d=await g.extractDetails(item.href);
  const episodes=await g.extractEpisodes(d.id);
  const s=await g.extractStreamUrl(episodes[0].href);
  if(s.streamType!=="hls"||s.streams[1]!==c.channels.find(ch=>ch.id===item.id).urls[0])throw Error("Channel round-trip failed");
 }
 if(hits!==c.channels.length)throw Error("Unexpected request count");
});

for(const c of configs.filter(x=>["globalfreetv-com","iptv-web-app"].includes(x.candidateId)))test(c.id+" all channel round trips",async()=>{
 const requests=[];
 const g={fetchv2:async url=>{requests.push(url);if(!c.channels.some(ch=>ch.urls.includes(url)))throw Error("Unexpected URL");return{status:200,url,body:"#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\nsegment.ts"}}};
 new Function("globalThis","("+installIptv.toString()+")("+JSON.stringify(c)+");")(g);
 const cards=await g.liveHome();
 if(cards.length!==c.channels.length||requests.length)throw Error("Unexpected home catalogue");
 for(const card of cards){const d=await g.extractDetails(card.href),e=await g.extractEpisodes(d.id),s=await g.extractStreamUrl(e[0].href);if(s.streamType!=="hls"||s.streams[1]!==c.channels.find(ch=>ch.id===card.id).urls[0])throw Error("Round-trip failed");}
 if(requests.length!==cards.length)throw Error("Unexpected network count");
});
