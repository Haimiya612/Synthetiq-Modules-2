import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=["reanime-cz-runtime.mjs","reanime-cz-quality.mjs","reanime-cz-artwork.mjs","reanime-cz-scheduling.mjs","reanime-cz-discovery-expansion.mjs","reanime-cz-discovery-overhaul.mjs","reanime-cz-native-catalogue.mjs","reanime-cz-episode-list.mjs","reanime-cz-home-continuity.mjs"];
const parts=paths.map(p=>readFileSync(new URL('../src/anime/'+p,import.meta.url),'utf8'));
const end='\n})();\n';
if(!parts[0].endsWith(end))throw Error('Baseline changed');
const src=parts[0].slice(0,-end.length)+'\n'+parts.slice(1).join('\n')+end;
const init=(f,now=()=>Date.now())=>{const c=vm.createContext({fetchv2:f,Date:{now}});vm.runInContext(src,c);return c;};
const base='https://reanime.cz',poster='https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1-a.jpg';
const rec=(i,tags=['Romance','Comedy'])=>'{anime_id:"item-'+i+'",title:{english:"Item '+i+'"},cover_image:{extra_large:'+JSON.stringify(poster)+'},genres:'+JSON.stringify(tags)+'}';
const anchor=i=>'<a href="/anime/item-'+i+'"><img alt="Item '+i+'" src="'+poster+'"><h3>Item '+i+'</h3></a>';
const home=()=>'<main><img class="clearart-shadow" alt="Item 100" src="'+poster+'"><h2>Latest Episodes</h2><h3>Item 100</h3><h2>New on Site</h2>'+anchor(100)+'<h2>Upcoming</h2>'+anchor(101)+'</main><script>const x={latest_aired:['+Array.from({length:24},(_,i)=>rec(i+100,['Romance','Comedy'])).join(',')+'],new_on_site:['+Array.from({length:24},(_,i)=>rec(i+130,['Action','Fantasy'])).join(',')+'],trending:['+Array.from({length:24},(_,i)=>rec(i+160,['Romance','Action'])).join(',')+'],upcoming:['+Array.from({length:24},(_,i)=>rec(i+190,['Fantasy','Comedy'])).join(',')+']};</script>';
const catalogue=()=>'<main><h2>Results</h2><span>100</span> results found</main><script>const x={initial:{results:['+Array.from({length:24},(_,i)=>rec(i)).join(',')+'],total:100}};</script>';
const ok=h=>({ok:true,status:200,bodyBytes:h.length,text:async()=>h});
const eq=(a,b)=>{if(a!==b)throw Error('Expected '+b+', got '+a);};
async function run(init){
 const tests=[];async function check(n,fn){try{await fn();tests.push(n);}catch(e){throw Error(n+': '+e.message);}}
 await check('home reentry and concurrent home requests reuse one stable snapshot',async()=>{let calls=0;const h=init(async url=>{calls++;return ok(url===base+'/home'?home():catalogue());});const [a,b]=await Promise.all([h.discoveryHome(),h.discoveryHome()]);const c=await h.discoveryHome();eq(JSON.stringify(a),JSON.stringify(b));eq(JSON.stringify(a),JSON.stringify(c));eq(calls,2);});
 await check('expanded previews preserve distinct cards and final grid',async()=>{const h=init(async url=>ok(url===base+'/home'?home():catalogue()));const v=await h.discoveryHome();const rows=v.sections.filter(s=>s.style==='poster'&&s.id!=='all-anime');const total=v.sections.reduce((n,s)=>n+s.items.length,0);eq(total<=84,true);eq(total>60,true);eq(rows.every(s=>s.items.length<=8&&s.viewAll.feedId===s.id),true);eq(v.sections.at(-1).id,'all-anime');eq(v.sections.at(-1).items.length,24);const ids=rows.flatMap(s=>s.items.map(c=>c.id));eq(new Set(ids).size,ids.length);});
 await check('failed Home and finite fallback are not cached',async()=>{let calls=0;const h=init(async url=>{calls++;return url===base+'/home'?ok(home()):calls===2?{ok:false,status:503}:ok(catalogue());});eq((await h.discoveryHome()).sections.at(-1).id,'explore');eq((await h.discoveryHome()).sections.at(-1).id,'all-anime');eq(calls,4);});
 await check('fresh snapshot after expiration',async()=>{let calls=0,now=1000;const h=init(async url=>{calls++;return ok(url===base+'/home'?home():catalogue());},()=>now);await h.discoveryHome();now+=30001;await h.discoveryHome();eq(calls,4);});
 return tests;
}
test('Home preview continuity and bounded expansion',async()=>{await run(init);});
