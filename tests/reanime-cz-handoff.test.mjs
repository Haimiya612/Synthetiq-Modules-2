import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=["reanime-cz-runtime.mjs","reanime-cz-quality.mjs","reanime-cz-artwork.mjs","reanime-cz-scheduling.mjs","reanime-cz-discovery-expansion.mjs","reanime-cz-discovery-overhaul.mjs","reanime-cz-native-catalogue.mjs","reanime-cz-episode-list.mjs","reanime-cz-home-continuity.mjs","reanime-cz-handoff.mjs"];
const parts=paths.map(p=>readFileSync(new URL('../src/anime/'+p,import.meta.url),'utf8'));
const end='\n})();\n';
if(!parts[0].endsWith(end))throw Error('Baseline changed');
const src=parts[0].slice(0,-end.length)+'\n'+parts.slice(1).join('\n')+end;
const init=f=>{const c=vm.createContext({fetchv2:f});vm.runInContext(src,c);return c;};
const base='https://reanime.cz',canonical=base+'/anime/alpha-abc123',watch=base+'/watch/alpha-abc123',ep=canonical+'#metadata-episode-ep-1',api=base+'/api/flix/1234/1';
const detail='<main><h1>Alpha</h1><p class="leading-6">Description</p><a href="'+watch+'">Watch Now</a></main>';
const listing=(mapping='anilist_id:1234',sub=true,dub=false)=>'<main><h1>Alpha</h1></main><script>const x={data:{anime:{anime_id:"alpha-abc123",'+mapping+'},episodes:[{episode_number:1,number:1,episodeId:"ep-1",title:"Episode 1",subbed:'+sub+',dubbed:'+dub+',playable:true}]}};</script>';
const row=(lang='sub',href='https://flixcloud.cc/e/example123?v=1')=>({serverName:'HD-1',dataType:lang,dataLink:href,softsub:false,hardsub:false});
const payload=servers=>JSON.stringify({success:true,servers});
const ok=h=>({ok:true,status:200,bodyBytes:h.length,text:async()=>h,json:async()=>JSON.parse(h)});
const jsonOK=h=>({ok:true,status:200,bodyBytes:h.length,text:async()=>{throw Error('JSON route must not use text');},json:async()=>JSON.parse(h)});
const eq=(a,b)=>{if(a!==b)throw Error('Expected '+b+', got '+a);};
async function run(init){
 const tests=[];async function check(n,fn){try{await fn();tests.push(n);}catch(e){throw Error(n+': '+e.message);}}
 async function rejects(fn,re){try{await fn();}catch(e){if(re.test(e.message))return;throw e;}throw Error('Expected rejection');}
 function build(rows=[row()],html=listing()){
  const calls=[];const h=init(async (url,headers,method,body,options)=>{calls.push(url);if(url===canonical)return ok(detail);if(url===watch)return ok(html);if(url===api){eq(headers.Accept,'application/json');eq(options.followRedirects,true);eq(options.maxBytesHint,65536);return jsonOK(payload(rows));}throw Error('Unexpected request');});
  return {h,calls};
 }
 await check('exact mapped title and episode connect to public server list',async()=>{const {h,calls}=build();const v=await h.extractEpisodes(canonical);eq(v[0].href,ep);eq(v[0].subAvailable,false);await rejects(()=>h.extractStreamUrl(ep,'sub'),/1 matching host handoff/);eq(calls.join(','),[canonical,watch,api].join(','));});
 await check('cold stream request obtains exact mapping without prior details',async()=>{const {h,calls}=build();await rejects(()=>h.extractStreamUrl(ep,'sub'),/1 matching host/);eq(calls.join(','),[canonical,watch,api].join(','));});
 await check('provider language mismatch stops before server lookup',async()=>{const {h,calls}=build();await rejects(()=>h.extractStreamUrl(ep,'dub'),/language unavailable/);eq(calls.includes(api),false);});
 await check('unknown episode stops before server lookup',async()=>{const {h,calls}=build();await rejects(()=>h.extractStreamUrl(canonical+'#metadata-episode-ep-999','sub'),/Unknown episode/);eq(calls.includes(api),false);});
 await check('conflicting external IDs never guessed; episode listing preserved',async()=>{const {h,calls}=build([row()],listing('anilist_id:1234,anilist:5678'));eq((await h.extractEpisodes(canonical)).length,1);await rejects(()=>h.extractStreamUrl(ep,'sub'),/mapping unavailable/);eq(calls.includes(api),false);});
 await check('only exact requested language and allowed ordinary host handoffs retained',async()=>{const {h}=build([row('dub'),row('sub'),row('sub'),row('sub','https://outside.example/e/x'),row('sub','https://flixcloud.cc/e/x?token=abc'),row('sub','https://flixcloud.cc/d/x')]);await rejects(()=>h.extractStreamUrl(ep,'sub'),/1 matching host/);});
 await check('fresh selection revalidates the public episode listing',async()=>{const {h,calls}=build();await h.extractEpisodes(canonical);await rejects(()=>h.extractStreamUrl(ep,'sub',true),/1 matching host/);eq(calls.filter(x=>x===watch).length,2);});
 await check('no matching handoff, invalid selection and malformed server schema fail closed',async()=>{const {h}=build([row('dub')]);await rejects(()=>h.extractStreamUrl(ep,'sub'),/No matching/);await rejects(()=>h.extractStreamUrl('https://outside.example/ep','sub'),/Invalid episode/);const bad=init(async url=>ok(url===canonical?detail:url===watch?listing():'not-json'));await rejects(()=>bad.extractStreamUrl(ep,'sub'),/HANDOFF_SCHEMA/);});
 await check('same URL concurrent SUB and DUB share raw list, then filter independently',async()=>{
   let calls=0;let release;
   const gate=new Promise(r=>release=r);
   const h=init(async url=>{if(url===canonical)return ok(detail);if(url===watch)return ok(listing('anilist_id:1234',true,true));if(url===api){calls++;await gate;return jsonOK(payload([row('sub'),row('dub'),row('dub','https://flixcloud.cc/e/example456?v=1')]));}throw Error('Unexpected request');});
   await h.extractEpisodes(canonical);
   const a=rejects(()=>h.extractStreamUrl(ep,'sub'),/1 matching host/),b=rejects(()=>h.extractStreamUrl(ep,'dub'),/2 matching host/);
   await Promise.resolve();release();await Promise.all([a,b]);eq(calls,1);
 });
 await check('JSON body drop, oversized response and changed final URL stop before native handoff',async()=>{for(const [patch,re] of [[{bodyDropped:true},/BODY_INVALID/],[{bodyBytes:65537},/BODY_INVALID/],[{finalUrlKnown:true,finalUrl:'https://outside.example'},/REDIRECT/]]){const h=init(async url=>url===canonical?ok(detail):url===watch?ok(listing()):{...jsonOK(payload([row()])),...patch,json:async()=>{throw Error('Unexpected body read');}});await rejects(()=>h.extractStreamUrl(ep,'sub'),re);}});
 return tests;
}
test('exact Re:ANIME hosting handoff and native fail-closed boundary',async()=>{await run(init);});
