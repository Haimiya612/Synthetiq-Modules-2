import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=["reanime-cz-runtime.mjs","reanime-cz-quality.mjs","reanime-cz-artwork.mjs","reanime-cz-scheduling.mjs","reanime-cz-discovery-expansion.mjs","reanime-cz-discovery-overhaul.mjs"];
const parts=paths.map(p=>readFileSync(new URL('../src/anime/'+p,import.meta.url),'utf8'));
const end='\n})();\n';
if(!parts[0].endsWith(end))throw Error('Baseline changed');
const src=parts[0].slice(0,-end.length)+'\n'+parts.slice(1).join('\n')+end;
const init=f=>{const c=vm.createContext({fetchv2:f});vm.runInContext(src,c);return c;};
const base='https://reanime.cz',poster='https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1-a.jpg';
const rec=(i,tags=['Romance','Comedy'])=>'{anime_id:"item-'+i+'",title:{english:"Item '+i+'"},cover_image:{extra_large:'+JSON.stringify(poster)+'},genres:'+JSON.stringify(tags)+',description:"genres: [fake]"}';
const a=i=>'<a href="/anime/item-'+i+'"><img alt="Item '+i+'" src="'+poster+'"><h3>Item '+i+'</h3></a>';
const html=(records,other=[])=>'<main><img class="clearart-shadow" alt="Item 0" src="'+poster+'"><h2>Latest Episodes</h2><h3>Item 0</h3><h2>New on Site</h2>'+a(0)+'<h2>Upcoming</h2>'+a(1)+'</main><script>throw Error("do not execute");const x={latest_aired:['+records.join(',')+'],new_on_site:['+other.join(',')+'],trending:[],upcoming:[]};</script>';
const ok=h=>({ok:true,status:200,bodyBytes:h.length,text:async()=>h});
const eq=(a,b)=>{if(a!==b)throw Error('Expected '+b+', got '+a);};
async function run(init){
 const tests=[];async function check(n,fn){await fn();tests.push(n);}
 await check('real explicit genres generate useful rows without extra requests',async()=>{let calls=0;const h=init(async()=>{calls++;return ok(html(Array.from({length:15},(_,i)=>rec(i))));});const v=await h.discoveryHome();const row=id=>v.sections.find(s=>s.id===id);eq(row('genre-romance').items.length,12);eq(row('genre-comedy').items.length,12);eq(!!row('genre-action'),false);eq(calls,1);const p=await h.discoveryFeed('genre-romance',2);eq(p.items.length,3);eq(p.hasMore,false);eq(calls,1);});
 await check('Explore is canonical, deduplicated and paginated',async()=>{const h=init(async()=>ok(html(Array.from({length:25},(_,i)=>rec(i)),[rec(0),rec(1)])));await h.discoveryHome();const pages=await Promise.all([1,2,3].map(p=>h.discoveryFeed('explore',p)));const items=pages.flatMap(p=>p.items);eq(items.length,25);eq(new Set(items.map(x=>x.id)).size,25);eq(items.every(x=>x.id===x.href),true);eq(pages[2].hasMore,false);});
 await check('conflicting genre labels on one ID do not classify',async()=>{const h=init(async()=>ok(html([rec(0),rec(1),rec(2),rec(3)],[rec(0,['Action'])])));const v=await h.discoveryHome();const row=v.sections.find(s=>s.id==='genre-romance');eq(row.items.length,3);eq(row.items.some(x=>x.id===base+'/anime/item-0'),false);});
 await check('nested genre lookalikes and duplicate fields ignored',async()=>{const bad=rec(0,['Romance']).replace('genres:["Romance"]','extra:{genres:["Romance"]},genres:["Romance"],genres:["Action"]');const h=init(async()=>ok(html([bad,rec(1),rec(2)])));const v=await h.discoveryHome();eq(v.sections.some(s=>s.id==='genre-romance'),false);});
 await check('no unsupported ranking, genre empty rows or metadata-only fake availability',async()=>{const h=init(async()=>ok(html([rec(0,['Fantasy']),rec(1,['Mystery'])])));const v=await h.discoveryHome();eq(v.sections.some(s=>s.id.startsWith('genre-')),false);eq(v.sections.find(s=>s.id==='explore').title,'Explore Anime');eq((await h.extractEpisodes(base+'/anime/item-0')).length,0);});
 await check('home cap and section limit under dense catalogue',async()=>{const h=init(async()=>ok(html(Array.from({length:60},(_,i)=>rec(i,['Romance','Action','Comedy','Fantasy','Drama','Mystery'])))));const v=await h.discoveryHome();eq(v.sections.length<=12,true);eq(v.sections.reduce((n,s)=>n+s.items.length,0)<=120,true);eq(v.sections.filter(s=>s.id.startsWith('genre-')).length,4);});
 await check('failed Home does not become an invented catalogue',async()=>{const h=init(async()=>({ok:false,status:503}));const v=await h.discoveryHome();eq(v.sections.length,1);eq(v.sections[0].id,'qa');});
 return tests;
}
test('discovery overhaul — explicit genre grouping and Explore',async()=>{await run(init);});
