import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAnimeDiscovery} from '../src/anime/shared-home.mjs';
const card=i=>({id:'id-'+i,href:'https://example.invalid/title/'+i,title:'Fixture '+i,image:'https://example.invalid/art/'+i+'.jpg'});
const seq=(start,n)=>Array.from({length:n},(_,i)=>card(start+i));
const section=(id,start,n,style='poster')=>({id,title:id,style,items:seq(start,n),...(style==='hero'?{}:{feedId:id})});
function setup({sections=[section('featured',100,12,'hero'),section('latest',200,30),section('seasonal',300,30),section('trending',400,30)],pages,home,search}={}){
  let time=0,homeCalls=0,feedCalls=0,searchCalls=0;
  const a=createAnimeDiscovery({now:()=>time,feedIds:['all',...sections.filter(s=>s.feedId).map(s=>s.feedId)],loadHome:async()=>{homeCalls++;return home?home():{sections}},loadFeed:async(id,page)=>{feedCalls++;return pages?pages(id,page):{page,items:page<=2?seq((page-1)*24,24):[],hasMore:page<2}},loadSearch:async q=>{searchCalls++;return search?search(q):[card(999)]}});
  return {a,advance:n=>time+=n,counts:()=>[homeCalls,feedCalls,searchCalls]};
}
test('hero + provider rows + final grid match V4 bounds and preserve order',async()=>{
  const {a}=setup();const h=await a.discoveryHome();assert.deepEqual(h.sections.map(s=>s.id),['featured','latest','seasonal','trending','all-anime']);assert.equal(h.sections[0].items.length,8);assert.equal(h.sections.at(-1).items.length,24);assert.equal(h.sections.at(-1).viewAll.feedId,'all');assert.ok(h.sections.slice(1,-1).every(s=>s.style==='poster'&&s.items.length===8));
});
test('library or archive without a genuine featured row never invents a hero',async()=>{
  for(const rows of [[],[section('genres',100,18)],[section('latest',100,20)]]){const {a}=setup({sections:rows});const h=await a.discoveryHome();assert.ok(h.sections.every(s=>s.style!=='hero'));assert.equal(h.sections.at(-1).id,'all-anime');}
});
test('84-card budget, 12 sections, fairness and unique previews',async()=>{
  const sections=[section('featured',1000,8,'hero'),...Array.from({length:15},(_,i)=>section('row-'+i,2000+i*20,20))];const {a}=setup({sections});const h=await a.discoveryHome();assert.equal(h.sections.length,12);assert.equal(h.sections.flatMap(s=>s.items).length,84);const rows=h.sections.slice(1,-1);assert.ok(rows.every(r=>r.items.length>=5&&r.items.length<=8));assert.equal(new Set(h.sections.flatMap(s=>s.items.map(c=>c.id))).size,84);
});
test('duplicate cards across preview rows and missing artwork are omitted, not fabricated',async()=>{
  const sections=[section('latest',100,12),section('seasonal',104,12)];sections[0].items[0].image='';const {a}=setup({sections});const h=await a.discoveryHome();const items=h.sections.flatMap(s=>s.items);assert.equal(new Set(items.map(c=>c.id)).size,items.length);assert.ok(!items.some(c=>c.id==='id-100'));
});
test('Home request coalescing, defensive copies, refresh and first-page reuse',async()=>{
  const b=setup();const [x,y]=await Promise.all([b.a.discoveryHome(),b.a.discoveryHome()]);assert.deepEqual(x,y);x.sections[0].items.length=0;assert.equal((await b.a.discoveryHome()).sections[0].items.length,8);await b.a.discoveryFeed('all',1);assert.deepEqual(b.counts(),[1,1,0]);b.advance(30001);await b.a.discoveryHome();assert.deepEqual(b.counts(),[2,2,0]);
});
test('independent remote search and real page sizes, not a local Home filter',async()=>{
  for(const size of [14,20,40]){const {a,counts}=setup({pages:(_,p)=>({page:p,items:p<=2?seq((p-1)*size,size):[],hasMore:p<2})});const h=await a.discoveryHome();const p=await a.discoveryFeed('all',2);assert.equal(p.items.length,size);assert.equal(p.hasMore,false);assert.equal(h.sections.at(-1).items.length,Math.min(size,24));assert.equal((await a.searchResults(' outside '))[0].id,'id-999');assert.equal(counts()[2],1);}
});
test('repeated, oversized and empty nonterminal pages fail closed',async()=>{
  const {a}=setup({pages:(_,p)=>({page:p,items:seq(0,20),hasMore:true})});await a.discoveryFeed('all',1);await assert.rejects(a.discoveryFeed('all',2),/Repeated/);for(const items of [[],seq(0,51)]){const b=setup({pages:(_,page)=>({page,items,hasMore:true})});await assert.rejects(b.a.discoveryFeed('all',1),/Empty|Invalid/);}
});
test('partially overlapping pages may retry without affecting separate feeds', async () => {
  let corrected = false;
  const { a } = setup({ pages: (_, page) => ({
    page, items: seq(page === 1 ? 1 : corrected ? 3 : 2, 2), hasMore: page === 1
  }) });
  await a.discoveryFeed('all', 1);
  assert.equal((await a.discoveryFeed('latest', 1)).items[0].id, 'id-1');
  await assert.rejects(a.discoveryFeed('all', 2), /Repeated title across provider pages/);
  corrected = true;
  const last = await a.discoveryFeed('all', 2);
  assert.deepEqual(last.items.map(item => item.id), ['id-3', 'id-4']);
  assert.equal(last.hasMore, false);
});
test('bad feed and section contracts reject; no false viewAll',async()=>{
  const b=setup({sections:[{...section('latest',100,4),feedId:undefined}]});assert.equal((await b.a.discoveryHome()).sections[0].viewAll,undefined);await assert.rejects(b.a.discoveryFeed('invented',1),/Invalid/);await assert.rejects(b.a.discoveryFeed('all',0),/Invalid/);const bad=setup({home:()=>({sections:[{...section('latest',100,4),feedId:'missing'}]})});await assert.rejects(bad.a.discoveryHome(),/Unknown/);
});
test('failed Home and feed retry without caching failure',async()=>{
  let count=0;const b=setup({home:()=>{if(++count===1)throw Error('unavailable');return {sections:[]}}});await assert.rejects(b.a.discoveryHome(),/unavailable/);assert.equal((await b.a.discoveryHome()).sections.at(-1).id,'all-anime');let n=0;const c=setup({pages:(_,page)=>{if(++n===1)throw Error('unavailable');return {page,items:seq(0,1),hasMore:false}}});await assert.rejects(c.a.discoveryFeed('all',1),/unavailable/);assert.equal((await c.a.discoveryFeed('all',1)).items.length,1);
});

test('empty first catalogue page remains retryable while continuation pages still cache',async()=>{
  let populated=false;
  const {a,counts}=setup({sections:[],pages:(_,page)=>({
    page,items:populated&&page===1?[card(1)]:[],hasMore:false
  })});
  const empty=await Promise.all([a.discoveryHome(),a.discoveryHome()]);
  assert.deepEqual(empty,[{sections:[]},{sections:[]}]);
  assert.deepEqual(counts(),[1,1,0]);
  populated=true;
  const home=await a.discoveryHome();
  assert.equal(home.sections.at(-1).items[0].id,'id-1');
  assert.deepEqual(await a.discoveryFeed('all',2),{items:[],page:2,hasMore:false});
  assert.deepEqual(await a.discoveryFeed('all',2),{items:[],page:2,hasMore:false});
  assert.deepEqual(counts(),[2,3,0]);
});

test('preview-only Home is not frozen when its live catalogue grid was empty',async()=>{
  let populated=false;
  const {a,counts}=setup({sections:[section('featured',100,1,'hero')],pages:(_,page)=>({
    page,items:populated?[card(1)]:[],hasMore:false
  })});
  assert.deepEqual((await a.discoveryHome()).sections.map(s=>s.id),['featured']);
  populated=true;
  assert.deepEqual((await a.discoveryHome()).sections.map(s=>s.id),['featured','all-anime']);
  assert.deepEqual(counts(),[2,2,0]);
});

test('sparse feed, search and Home card lists fail closed rather than returning null cards',async()=>{
  const sparse=[card(1),,card(3)];
  const {a}=setup({
    sections:[{...section('latest',100,2),items:sparse}],
    pages:(_,p)=>({page:p,items:p===1?[card(4)]:sparse,hasMore:false}),
    search:()=>sparse
  });
  await assert.rejects(a.discoveryFeed('all',2),/Invalid or duplicate discovery card/);
  await assert.rejects(a.searchResults('sparse'),/Invalid or duplicate discovery card/);
  await assert.rejects(a.discoveryHome(),/Invalid or duplicate discovery card/);
});

test('sparse configured feed IDs fail before any provider read',()=>{
  let reads=0;
  const load=()=>{reads++;};
  assert.throws(()=>createAnimeDiscovery({
    loadHome:load,loadFeed:load,loadSearch:load,feedIds:['all',,'latest']
  }),/Invalid discovery configuration/);
  assert.equal(reads,0);
});
