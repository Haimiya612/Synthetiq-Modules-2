import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=["reanime-cz-runtime.mjs","reanime-cz-quality.mjs","reanime-cz-artwork.mjs","reanime-cz-scheduling.mjs","reanime-cz-discovery-expansion.mjs","reanime-cz-discovery-overhaul.mjs","reanime-cz-native-catalogue.mjs","reanime-cz-episode-list.mjs"];
const parts=paths.map(p=>readFileSync(new URL('../src/anime/'+p,import.meta.url),'utf8'));
const end='\n})();\n';
if(!parts[0].endsWith(end))throw Error('Baseline changed');
const src=parts[0].slice(0,-end.length)+'\n'+parts.slice(1).join('\n')+end;
const init=f=>{const c=vm.createContext({fetchv2:f});vm.runInContext(src,c);return c;};
const base='https://reanime.cz',canonical=base+'/anime/alpha-abc123',watch=base+'/watch/alpha-abc123';
const detail=(link=watch)=>'<main><h1>Alpha</h1><p class="leading-6">Description</p>'+(link?'<a href="'+link+'">Watch Now</a>':'')+'</main>';
const rec=(n,id='ep-'+n)=>'{episode_number:'+n+',number:'+n+',episodeId:'+JSON.stringify(id)+',title:"Episode '+n+'",subbed:true,dubbed:false,playable:true}';
const listing=(rows,slug='alpha-abc123')=>'<main><h1>Alpha</h1></main><script>throw Error("must not execute");const x={data:{anime:{anime_id:'+JSON.stringify(slug)+'},episodes:['+rows.join(',')+']}};</script>';
const ok=h=>({ok:true,status:200,bodyBytes:h.length,text:async()=>h});
const eq=(a,b)=>{if(a!==b)throw Error('Expected '+b+', got '+a);};
async function run(init){
 const tests=[];async function check(n,fn){try{await fn();tests.push(n);}catch(e){throw Error(n+': '+e.message);}}
 async function rejects(fn){let no=false;try{await fn();}catch{no=true;}eq(no,true);}
 await check('exact listed episode identities sorted, no native flags claimed',async()=>{const calls=[];const h=init(async url=>{calls.push(url);return ok(url===canonical?detail():listing([rec(3),rec(1)]));});const v=await h.extractEpisodes(canonical);eq(v.length,2);eq(v[0].number,1);eq(v[1].number,3);eq(v[0].href,canonical+'#metadata-episode-ep-1');eq(v[0].subAvailable,false);eq(v[0].dubAvailable,false);eq(v[0].title,'Episode 1');eq(calls.join(','),canonical+','+watch);await rejects(()=>h.extractStreamUrl(v[0].href,'sub'));});
 await check('concurrent details and episodes coalesce safely',async()=>{const calls=[];const h=init(async url=>{calls.push(url);return ok(url===canonical?detail():listing([rec(1)]));});const [d,e]=await Promise.all([h.extractDetails(canonical),h.extractEpisodes(canonical)]);eq(d.title,'Alpha');eq(e.length,1);eq(calls.length,2);await h.extractDetails(canonical);await h.extractEpisodes(canonical);eq(calls.length,2);});
 await check('no navigation and mismatched navigation never guessed',async()=>{for(const link of ['',base+'/watch/other','https://other.invalid/watch/alpha-abc123']){let n=0;const h=init(async()=>{n++;return ok(detail(link));});eq((await h.extractEpisodes(canonical)).length,0);eq(n,1);}});
 await check('reject mismatched title, duplicate numbers, conflicting aliases',async()=>{for(const html of [listing([rec(1)],'other'),listing([rec(1),rec(1,'ep-alt')]),listing([rec(1).replace('number:1,episodeId','number:2,episodeId')])]){const h=init(async url=>ok(url===canonical?detail():html));await rejects(()=>h.extractEpisodes(canonical));}});
 await check('missing listing or access interstitial fails closed',async()=>{for(const html of ['<main>nothing</main>','<title>Just a moment</title><main></main>']){const h=init(async url=>ok(url===canonical?detail():html));await rejects(()=>h.extractEpisodes(canonical));}});
 await check('empty provider list remains empty',async()=>{const h=init(async url=>ok(url===canonical?detail():listing([])));eq((await h.extractEpisodes(canonical)).length,0);});
 return tests;
}
test('public episode metadata and fail-closed native playback',async()=>{await run(init);});
