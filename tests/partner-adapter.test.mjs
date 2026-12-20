import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPartnerAdapter} from '../src/video/partner-adapter.mjs';
const origin='https://partner.invalid', cdn='https://media.partner.invalid';
const mk=(i)=>({id:'title-'+i,title:'Anime '+i,description:'Original fixture '+i,image:cdn+'/cover.png',episodes:[{id:'ep1',number:1,title:'Episode 1',audio:{sub:{url:cdn+'/test.m3u8',streamType:'hls',subtitles:[{url:cdn+'/en.vtt',label:'English',lang:'en'}]}}}]});
const build=(options={})=>{
 let data={schemaVersion:1,titles:Array.from({length:25},(_,i)=>mk(i+1))};let count=0,time=0;
 const adapter=createPartnerAdapter({catalogueUrl:origin+'/catalog.json',mediaOrigins:[cdn],artworkOrigins:[cdn],now:()=>time,fetcher:async(...args)=>{count++;assert.equal(args[0],origin+'/catalog.json');assert.equal(args[4].followRedirects,true);return {ok:true,status:200,bodyDropped:false,bodyBytes:1240,text:async()=>'',json:async()=>data,...options};}});
 return {adapter,data,count:()=>count,advance:n=>time+=n};
};
test('homepage and one-based pagination, stable references',async()=>{const {adapter:a}=build();const home=await a.discoveryHome();const p1=await a.discoveryFeed('catalogue',1);const p2=await a.discoveryFeed('catalogue',2);assert.equal(home.sections[0].items.length,20);assert.deepEqual(home.sections[0].items,p1.items);assert.equal(p1.hasMore,true);assert.equal(p2.items.length,5);assert.equal(p2.hasMore,false);assert.equal((await a.discoveryFeed('catalogue',3)).items.length,0);assert.equal(new Set([...p1.items,...p2.items].map(x=>x.id)).size,25);});
test('full exact title, episode, HLS and subtitles chain',async()=>{const {adapter:a}=build();const [card]=await a.searchResults('Anime 12');assert.equal(card.id,card.href);assert.equal((await a.extractDetails(card.href)).description,'Original fixture 12');const [ep]=await a.extractEpisodes(card.href);assert.equal(ep.subAvailable,true);assert.equal(ep.dubAvailable,false);const s=await a.extractStreamUrl(ep.href,'sub');assert.equal(s.url,cdn+'/test.m3u8');assert.equal(s.streamType,'hls');assert.equal(s.isLive,false);assert.equal(s.subtitles[0].url,cdn+'/en.vtt');await assert.rejects(a.extractStreamUrl(ep.href,'dub'),/unavailable/);});
test('request coalescing, TTL and explicit fresh playback',async()=>{const b=build(),a=b.adapter;await Promise.all([a.discoveryHome(),a.searchResults('anime'),a.discoveryFeed('catalogue',1)]);assert.equal(b.count(),1);const [c]=await a.searchResults('Anime 12');const [ep]=await a.extractEpisodes(c.href);await a.extractStreamUrl(ep.href,'sub',true);assert.equal(b.count(),2);b.advance(60001);await a.discoveryHome();assert.equal(b.count(),3);});
test('empty search and invalid refs or feed rejected',async()=>{const {adapter:a}=build();assert.deepEqual(await a.searchResults(''),[]);await assert.rejects(a.extractDetails(origin+'/#bad'),/Unknown/);await assert.rejects(a.extractStreamUrl('https://unrelated.invalid/ep'),/Unknown/);await assert.rejects(a.discoveryFeed('catalogue',0),/Invalid/);await assert.rejects(a.discoveryFeed('other',1),/Invalid/);});
test('401 stops without retries; dropped body fails',async()=>{const b=build({ok:false,status:401});await assert.rejects(b.adapter.discoveryHome(),/HTTP 401/);assert.equal(b.count(),1);await assert.rejects(build({bodyDropped:true}).adapter.discoveryHome(),/too large/);});
test('reject DASH, unapproved media origins and credential-bearing URLs',async()=>{for(const patch of [{streamType:'dash'},{url:'https://other.invalid/a.m3u8'},{url:'https://x:y@media.partner.invalid/a.m3u8'},{url:cdn+'/a.m3u8?token=x'}]){const b=build();Object.assign(b.data.titles[0].episodes[0].audio.sub,patch);await assert.rejects(b.adapter.discoveryHome(),/Unsupported|Unexpected|tokenized/);}});
test('duplicate identities and episode numbers rejected',async()=>{const b=build();b.data.titles.push(mk(1));await assert.rejects(b.adapter.discoveryHome(),/Duplicate title/);const c=build();c.data.titles[0].episodes.push({...c.data.titles[0].episodes[0],id:'ep2'});await assert.rejects(c.adapter.discoveryHome(),/episode number/);});
test('MP4 and explicit dub routes supported without substituting languages',async()=>{const b=build();b.data.titles[0].episodes[0].audio.dub={streamType:'mp4',url:cdn+'/dub.mp4',subtitles:[]};const [c]=await b.adapter.searchResults('Anime 1');const [e]=await b.adapter.extractEpisodes(c.href);assert.equal(e.dubAvailable,true);assert.equal((await b.adapter.extractStreamUrl(e.href,'dub')).url,cdn+'/dub.mp4');});

test('standalone V4 ZIP runs in a VM without browser URL or Node APIs',async(t)=>{
 const {buildPartnerModule}=await import('../scripts/build-partner-module.mjs');
 const {mkdtemp,rm}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const {join}=await import('node:path');const {execFileSync}=await import('node:child_process');const {createContext,runInContext}=await import('node:vm');
 const dir=await mkdtemp(join(tmpdir(),'partner-qa-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const out=join(dir,'fixture.zip'),config={id:'local-partner-fixture',name:'Local fixture only',moduleVersion:'0.0.1-beta.1',moduleFamilyId:'local_partner_fixture',moduleIdentity:'LOCAL-FIXTURE-ONLY',moduleIdentityNumber:999999999,catalogueUrl:origin+'/catalog.json',mediaOrigins:[cdn],artworkOrigins:[cdn]};
 await buildPartnerModule(config,out);await assert.rejects(buildPartnerModule(config,out),/EEXIST/);
 const entries=execFileSync('unzip',['-Z1',out],{encoding:'utf8'}).trim().split('\n');assert.deepEqual(entries,[config.id+'/module.json',config.id+'/index.js']);
 const manifest=JSON.parse(execFileSync('unzip',['-p',out,entries[0]],{encoding:'utf8'}));assert.equal(manifest.contractVersion,4);assert.equal(manifest.config.capabilities.discovery_v1,true);
 const context=createContext({fetchv2:async()=>({ok:true,status:200,text:async()=>'',json:async()=>({schemaVersion:1,titles:[mk(1)],discovery:[{id:'featured',title:'Featured',style:'hero',titleIds:['title-1']}]})})});
 assert.equal(runInContext('typeof URL',context),'undefined');runInContext(execFileSync('unzip',['-p',out,entries[1]],{encoding:'utf8'}),context);
 const home=await context.discoveryHome();assert.equal(home.sections[0].style,'hero');assert.equal(home.sections[1].id,'catalogue');const [ep]=await context.extractEpisodes(home.sections[0].items[0].href);assert.equal((await context.extractStreamUrl(ep.href,'sub')).url,cdn+'/test.m3u8');
});
test('strict URL parser rejects ambiguous and non-HTTPS authorities',async()=>{for(const u of ['https://media.partner.invalid@other.invalid/test.m3u8','https://media.partner.invalid\\@other.invalid/test.m3u8','http://media.partner.invalid/test.m3u8','https://media.partner.invalid:443/test.m3u8','https://%6dedia.partner.invalid/test.m3u8']){const b=build();b.data.titles[0].episodes[0].audio.sub.url=u;await assert.rejects(b.adapter.discoveryHome(),/URL/);}});

test('native JSON parse errors, redirects and oversized bodies fail closed',async()=>{await assert.rejects(build({json:async()=>{throw Error('EOF');}}).adapter.discoveryHome(),/JSON invalid/);await assert.rejects(build({json:async()=>null}).adapter.discoveryHome(),/schema/);await assert.rejects(build({finalUrlKnown:true,finalUrl:'https://other.invalid/catalog.json'}).adapter.discoveryHome(),/redirect/);await assert.rejects(build({bodyBytes:1048577}).adapter.discoveryHome(),/too large/);});

test('editorial hero, trending and genre rows respect exact provider ordering and expose one-based feeds', async()=>{
 const b=build(), ids=b.data.titles.map(t=>t.id).reverse();
 b.data.discovery=[
   {id:'featured',title:'Featured',style:'hero',titleIds:ids},
   {id:'trending',title:'Trending',style:'top10',titleIds:ids},
   {id:'adventure',title:'Adventure',style:'poster',titleIds:[ids[0],'missing',...ids]}
 ];
 const home=await b.adapter.discoveryHome();
 assert.deepEqual(home.sections.map(s=>s.id),['featured','trending','adventure','catalogue']);
 assert.equal(home.sections[0].items.length,8);
 assert.equal(home.sections[0].items[0].title,'Anime 25');
 assert.equal(home.sections[0].viewAll,undefined);
 assert.equal(home.sections[1].items.length,10);
 assert.deepEqual(home.sections[2].viewAll,{mode:'feed',feedId:'adventure'});
 const first=await b.adapter.discoveryFeed('adventure',1), second=await b.adapter.discoveryFeed('adventure',2);
 assert.deepEqual(first.items,home.sections[2].items);
 assert.equal(first.hasMore,true);
 assert.equal(second.hasMore,false);
 assert.equal(second.items.length,5);
 assert.equal(new Set([...first.items,...second.items].map(x=>x.href)).size,25);
 await assert.rejects(b.adapter.discoveryFeed('featured',1),/Invalid feed/);
});

test('bad optional editorial data does not affect valid details, exact playback or plain catalogue', async()=>{
 const b=build();
 b.data.discovery=[
   {id:'catalogue',title:'Counterfeit',style:'poster',titleIds:['title-25']},
   {id:'g',title:'Not real',style:'unknown',titleIds:['title-1']},
   {id:'empty',title:'Empty',style:'poster',titleIds:['unknown']},
   null
 ];
 const [catalogue]= (await b.adapter.discoveryHome()).sections;
 assert.equal(catalogue.title,'Catalogue');
 const [ep]=await b.adapter.extractEpisodes(catalogue.items[0].href);
 assert.equal((await b.adapter.extractStreamUrl(ep.href,'sub')).url,cdn+'/test.m3u8');
});

test('more than eleven valid editorial feeds cannot hide the complete catalogue',async()=>{
 const b=build();
 b.data.discovery=Array.from({length:20},(_,i)=>({id:'section-'+i,title:'Section '+i,style:'poster',titleIds:['title-1']}));
 const home=await b.adapter.discoveryHome();
 assert.equal(home.sections.length,12);
 assert.equal(home.sections[11].id,'catalogue');
});
