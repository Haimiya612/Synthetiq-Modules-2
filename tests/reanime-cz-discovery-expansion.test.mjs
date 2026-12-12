import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=["reanime-cz-runtime.mjs","reanime-cz-quality.mjs","reanime-cz-artwork.mjs","reanime-cz-scheduling.mjs","reanime-cz-discovery-expansion.mjs"];
const parts=paths.map(p=>readFileSync(new URL('../src/anime/'+p,import.meta.url),'utf8'));
const end='\n})();\n';
if(!parts[0].endsWith(end))throw Error('Baseline changed');
const src=parts[0].slice(0,-end.length)+'\n'+parts.slice(1).join('\n')+end;
const init=f=>{const c=vm.createContext({fetchv2:f});vm.runInContext(src,c);return c;};
const base='https://reanime.cz',poster='https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1-a.jpg';
const rec=(i,title='Item '+i)=>'{anime_id:"item-'+i+'",title:{english:'+JSON.stringify(title)+'},cover_image:{extra_large:'+JSON.stringify(poster)+'}}';
const anchor=i=>'<a href="/anime/item-'+i+'"><img alt="Item '+i+'" src="'+poster+'"><h3>Item '+i+'</h3></a>';
const html=(n=25,ranked=true)=>'<main><img class="clearart-shadow" alt="Item 0" src="'+poster+'"><h2>Latest Episodes</h2><h3>Item 0</h3><h2>New on Site</h2>'+anchor(0)+'<h2>Upcoming</h2>'+anchor(1)+(ranked?'<h2>Top Trending</h2><button><img src="'+poster+'"><h3>Item 0</h3></button>':'')+'</main><script>const x={latest_aired:['+Array.from({length:n},(_,i)=>rec(i)).join(',')+'],new_on_site:['+Array.from({length:n},(_,i)=>rec(i)).join(',')+'],upcoming:['+rec(1)+'],trending:['+Array.from({length:n},(_,i)=>rec(i)).join(',')+']};</script>';
const ok=h=>({ok:true,status:200,bodyBytes:h.length,text:async()=>h});
const eq=(a,b)=>{if(a!==b)throw Error('Expected '+b+', got '+a);};
async function run(init){
 const checks=[];async function check(n,f){await f();checks.push(n);}
 await check('fill partially populated sections and keep home budget',async()=>{let calls=0;const h=init(async()=>{calls++;return ok(html());});const v=await h.discoveryHome();const row=id=>v.sections.find(s=>s.id===id);eq(row('new').items.length,12);eq(row('latest').items.length,12);eq(row('trending').items.length,12);eq(row('trending').style,'row');eq(row('trending').title,'Trending');eq(calls,1);eq(v.sections.reduce((sum,s)=>sum+s.items.length,0)<=60,true);});
 await check('same-snapshot pages complete unique observed row',async()=>{let calls=0;const h=init(async()=>{calls++;return ok(html());});const home=await h.discoveryHome();const p1=await h.discoveryFeed('new',1),p2=await h.discoveryFeed('new',2),p3=await h.discoveryFeed('new',3),p4=await h.discoveryFeed('new',4);eq(p1.items.length,12);eq(p1.items[0].id,home.sections.find(s=>s.id==='new').items[0].id);eq(p1.hasMore,true);eq(p2.hasMore,true);eq(p3.items.length,1);eq(p3.hasMore,false);eq(p4.items.length,0);eq(new Set([...p1.items,...p2.items,...p3.items].map(x=>x.id)).size,25);eq(calls,1);});
 await check('a genuinely complete ranked row stays ranked',async()=>{const h=init(async()=>ok(html(1)));const row=(await h.discoveryHome()).sections.find(s=>s.id==='trending');eq(row.style,'top10');eq((await h.discoveryFeed('trending',1)).hasMore,false);});
 await check('missing snapshot does not manufacture later page',async()=>{let calls=0;const h=init(async()=>{calls++;return ok(html());});const p=await h.discoveryFeed('new',2);eq(p.items.length,0);eq(p.hasMore,false);eq(calls,0);});
 await check('fresh home replaces old snapshot',async()=>{let calls=0;const h=init(async()=>ok(html(++calls===1?25:2)));await h.discoveryHome();eq((await h.discoveryFeed('new',2)).items.length,12);await h.discoveryHome();eq((await h.discoveryFeed('new',2)).items.length,0);eq(calls,2);});
 await check('empty query remains empty; exact search alias and provider order retained',async()=>{const h=init(async()=>ok('<main><h2>Results</h2><span>2</span> results found'+anchor(1)+anchor(0)+'</main>'));eq((await h.searchResults('')).length,0);eq((await h.searchResults('waguri'))[0].title,'Item 1');eq((await h.searchResults('Item 0'))[0].title,'Item 0');});
 return checks;
}
test('expanded observed catalogue and snapshot pagination',async()=>{await run(init);});
