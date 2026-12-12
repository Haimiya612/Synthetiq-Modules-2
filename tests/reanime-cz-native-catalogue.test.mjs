import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=["reanime-cz-runtime.mjs","reanime-cz-quality.mjs","reanime-cz-artwork.mjs","reanime-cz-scheduling.mjs","reanime-cz-discovery-expansion.mjs","reanime-cz-discovery-overhaul.mjs","reanime-cz-native-catalogue.mjs"];
const parts=paths.map(p=>readFileSync(new URL('../src/anime/'+p,import.meta.url),'utf8'));
const end='\n})();\n';
if(!parts[0].endsWith(end))throw Error('Baseline changed');
const src=parts[0].slice(0,-end.length)+'\n'+parts.slice(1).join('\n')+end;
const init=f=>{const c=vm.createContext({fetchv2:f});vm.runInContext(src,c);return c;};
const base='https://reanime.cz',poster='https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1-a.jpg';
const rec=(i,tags=['Romance','Comedy'])=>'{anime_id:"item-'+i+'",title:{english:"Item '+i+'"},cover_image:{extra_large:'+JSON.stringify(poster)+'},genres:'+JSON.stringify(tags)+'}';
const anchor=i=>'<a href="/anime/item-'+i+'"><img alt="Item '+i+'" src="'+poster+'"><h3>Item '+i+'</h3></a>';
const home=()=>'<main><img class="clearart-shadow" alt="Item 100" src="'+poster+'"><h2>Latest Episodes</h2><h3>Item 100</h3><h2>New on Site</h2>'+anchor(100)+'<h2>Upcoming</h2>'+anchor(101)+'</main><script>const x={latest_aired:['+Array.from({length:24},(_,i)=>rec(i+100,['Romance','Comedy'])).join(',')+'],new_on_site:['+Array.from({length:12},(_,i)=>rec(i+130,['Action','Fantasy'])).join(',')+'],trending:['+Array.from({length:12},(_,i)=>rec(i+150,['Romance','Action'])).join(',')+'],upcoming:['+Array.from({length:12},(_,i)=>rec(i+170,['Fantasy','Comedy'])).join(',')+']};</script>';
const catalogue=(offset,total=53,tags=['Romance'],repeat=false)=>{const count=Math.min(24,Math.max(0,total-offset)),records=Array.from({length:count},(_,i)=>rec(i+(repeat?0:offset),tags));return '<main><h2>Results</h2><span>'+total+'</span> results found</main><script>const x={initial:{results:['+records.join(',')+'],total:'+total+'}};</script>';};
const ok=h=>({ok:true,status:200,bodyBytes:h.length,text:async()=>h});
const eq=(a,b)=>{if(a!==b)throw Error('Expected '+b+', got '+a);};
async function run(init){
 const tests=[];async function check(n,fn){try{await fn();tests.push(n);}catch(e){throw Error(n+': '+e.message);}}
 await check('native last poster grid, exact viewAll and bounded Home',async()=>{let calls=[];const h=init(async url=>{calls.push(url);return ok(url===base+'/home'?home():catalogue(0));});const v=await h.discoveryHome();const all=v.sections.at(-1);eq(all.id,'all-anime');eq(all.style,'poster');eq(all.viewAll.mode,'feed');eq(all.viewAll.feedId,'all');eq(all.items.length,24);eq(v.sections.reduce((n,s)=>n+s.items.length,0)<=60,true);const genres=v.sections.filter(s=>s.id.startsWith('genre-'));eq(genres.length,4);eq(v.sections.some(s=>s.id==='latest'),true);eq(genres.every(s=>s.style==='poster'&&s.viewAll.feedId===s.id),true);eq(calls.length,2);const first=await h.discoveryFeed('all',1);eq(first.items[0].id,all.items[0].id);eq(calls.length,2);});
 await check('remote offset pagination distinct through final partial page',async()=>{const calls=[];const h=init(async url=>{calls.push(url);const offset=Number(url.match(/offset=(\d+)/)[1]);return ok(catalogue(offset));});const a=await h.discoveryFeed('all',1),b=await h.discoveryFeed('all',2),c=await h.discoveryFeed('all',3),d=await h.discoveryFeed('all',4);eq(a.items.length,24);eq(b.items.length,24);eq(c.items.length,5);eq(d.items.length,0);eq(a.hasMore,true);eq(b.hasMore,true);eq(c.hasMore,false);eq(d.hasMore,false);eq(new Set([...a.items,...b.items,...c.items].map(x=>x.id)).size,53);eq(calls[1],base+'/search?limit=24&offset=24');});
 await check('genre route is explicit and validates actual tags',async()=>{const h=init(async url=>{eq(url,base+'/search?genre=Romance&limit=24&offset=24');return ok(catalogue(24));});eq((await h.discoveryFeed('genre-romance',2)).items.length,24);const bad=init(async()=>ok(catalogue(0,53,['Action'])));let denied=false;try{await bad.discoveryFeed('genre-romance',1);}catch{denied=true;}eq(denied,true);});
 await check('provider repeat page stops rather than loops',async()=>{const h=init(async()=>ok(catalogue(0)));await h.discoveryFeed('all',1);let rejected=false;try{await h.discoveryFeed('all',2);}catch{rejected=true;}eq(rejected,true);});
 await check('incorrect count or short page rejects',async()=>{for(const bad of [catalogue(0).replace('total:53','total:54'),catalogue(0,53).replace(rec(0,['Romance'])+',','')]){const h=init(async()=>ok(bad));let denied=false;try{await h.discoveryFeed('all',1);}catch{denied=true;}eq(denied,true);}});
 await check('Home survives remote catalogue failure without invented all titles',async()=>{const h=init(async url=>url===base+'/home'?ok(home()):{ok:false,status:503});const v=await h.discoveryHome();eq(v.sections.at(-1).id,'explore');eq(v.sections.at(-1).viewAll.feedId,'explore');eq(v.sections.some(s=>s.id==='featured'),true);});
 await check('canonical IDs and real display titles retained',async()=>{const h=init(async()=>ok(catalogue(0)));const p=await h.discoveryFeed('all',1);eq(p.items[0].title,'Item 0');eq(p.items[0].href,p.items[0].id);eq(p.items[0].image,poster);});
 return tests;
}
test('native poster catalogue and remote offset pagination',async()=>{await run(init);});
