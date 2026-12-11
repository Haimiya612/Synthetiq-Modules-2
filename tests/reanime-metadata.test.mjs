import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHome,parseDetails,parseSearch} from '../src/anime/reanime-metadata.mjs';
const origin='https://www.re-anime.live';
const poster='/public/uploads/animes/posters/original-poster.webp';
const ref=origin+'/details/original';
const card=(href='/details/original',src=poster,alt='Original &amp; Friends',heading='')=>`<a href="${href}"><img src="${src}" alt="${alt}">${heading}</a>`;
const home=(a,b)=>`<main><h2>Latest Episodes</h2>${card('/watch/original?ep=latest')}<h2>New on Site</h2>${a}<h2>Top Trending</h2>${b}</main>`;
test('new and trending preserve explicit provider identity and titles',()=>{const {sections}=parseHome(home(card(),card('/details/original',poster,'','<h3 data-en-title="Original &amp; Friends">fallback</h3>')));assert.equal(sections.length,2);assert.deepEqual(sections[0].items,sections[1].items);assert.deepEqual(sections[0].items[0],{id:ref,href:ref,title:'Original & Friends',image:origin+poster});});
test('duplicate cards removed within a section',()=>assert.equal(parseHome(home(card()+card(),'')).sections[0].items.length,1));
test('foreign, watch, query and deceptive authority references not accepted',()=>{const bad=['https://other.invalid/details/original','/watch/original?ep=latest','/details/original?x=1','https://www.re-anime.live@other.invalid/details/original'];assert.equal(parseHome(home(bad.map(x=>card(x)).join('')+card(),'')).sections[0].items.length,1);});
test('reject foreign artwork and traversal',()=>assert.throws(()=>parseHome(home(card('/details/original','https://other.invalid'+poster)+card('/details/original','/public/uploads/animes/posters/../x.webp'),'')),/No recognized/));
test('script and comment cards ignored',()=>assert.throws(()=>parseHome(home('<script>'+card()+'</script><!--'+card()+'-->','')),/No recognized/));
test('detail page extracts exact title and synopsis without guessing episode identity',()=>{const result=parseDetails(`<main><img alt="Original &amp; Friends" src="${poster}"><h1 data-en-title="Original &amp; Friends">Original</h1><p class="text-sm leading-6">Original &lt;story&gt;.</p></main>`,ref);assert.deepEqual(result,{id:ref,href:ref,title:'Original & Friends',image:origin+poster,description:'Original <story>.'});});
test('reject invalid detail reference or absent page',()=>{assert.throws(()=>parseDetails('<main></main>','https://other.invalid/details/original'),/Unknown/);assert.throws(()=>parseDetails('<main></main>',ref),/Missing/);});
test('challenge and oversize inputs fail explicitly',()=>{assert.throws(()=>parseHome('<html>Access denied</html>'),/Missing/);assert.throws(()=>parseHome('x'.repeat(2_000_001)),/Invalid/);});

import {createMetadataAdapter} from '../src/anime/reanime-metadata.mjs';
function fixture(options={}) {
  let time=0, requests=[];
  const body=home(card()+card('/details/second',poster,'Second'),card('/details/original')+card('/details/third',poster,'Third'));
  const details=`<main><img alt="Original &amp; Friends" src="${poster}"><h1 data-en-title="Original &amp; Friends">Original</h1><p class="leading-6">Original story.</p></main>`;
  const adapter=createMetadataAdapter({now:()=>time,ttlMs:1000,pageSize:1,fetcher:async(...args)=>{
    requests.push(args);return {ok:true,status:200,bodyDropped:false,text:async()=>args[0]===origin+'/'?body:details,...options};
  }});
  return {adapter,requests,advance:n=>time+=n};
}
test('homepage search deduplicates titles, handles Unicode, and ranks exact matches first',async()=>{
  const {adapter,requests}=fixture();assert.deepEqual(await adapter.searchHomepage(' '),[]);assert.equal(requests.length,0);
  const [result]=await adapter.searchHomepage('Ｏｒｉｇｉｎａｌ & Friends');assert.equal(result.id,ref);assert.equal((await adapter.searchHomepage('original')).length,1);assert.deepEqual(await adapter.searchHomepage('not-in-home'),[]);
});
test('discovery pagination is one-based and bounded to observed section cards',async()=>{
  const {adapter}=fixture();const p1=await adapter.discoveryFeed('new',1),p2=await adapter.discoveryFeed('new',2),p3=await adapter.discoveryFeed('new',3);
  assert.equal(p1.hasMore,true);assert.equal(p2.hasMore,false);assert.equal(p1.items[0].id,ref);assert.equal(p2.items[0].id,origin+'/details/second');assert.deepEqual(p3,{items:[],page:3,hasMore:false});
  await assert.rejects(adapter.discoveryFeed('new',0),/Invalid/);await assert.rejects(adapter.discoveryFeed('fake',1),/Invalid/);
});
test('overlapping reads coalesce and refresh after TTL, including rollback of clock',async()=>{
  const f=fixture(),a=f.adapter;await Promise.all([a.discoveryHome(),a.searchHomepage('original'),a.discoveryFeed('new',1)]);assert.equal(f.requests.length,1);
  f.advance(1001);await a.discoveryHome();assert.equal(f.requests.length,2);f.advance(-2000);await a.discoveryHome();assert.equal(f.requests.length,3);
});
test('returned cards cannot mutate the metadata cache',async()=>{
  const {adapter:a}=fixture();const h=await a.discoveryHome();h.sections[0].items[0].title='Tampered';assert.equal((await a.discoveryHome()).sections[0].items[0].title,'Original & Friends');
});
test('saved exact title references survive homepage rotation; foreign URLs are rejected',async()=>{
  const {adapter:a,requests}=fixture();await assert.rejects(a.extractDetails('https://other.invalid/details/original'),/Unknown/);assert.equal(requests.length,0);
  const saved=origin+'/details/saved-title';const result=await a.extractDetails(saved);assert.equal(result.id,saved);assert.equal(result.description,'Original story.');assert.equal(requests[0][0],saved);assert.deepEqual(requests[0][4],{followRedirects:false,maxBytesHint:2_000_000});
});
test('HTTP denial and redirects never trigger alternate requests',async()=>{
  for(const status of [0,401,403,429,302]){const f=fixture({ok:false,status});await assert.rejects(f.adapter.discoveryHome(),/Metadata HTTP/);assert.equal(f.requests.length,1);}
  const f=fixture({finalUrlKnown:true,finalUrl:'https://other.invalid/'});await assert.rejects(f.adapter.discoveryHome(),/Unexpected metadata redirect/);assert.equal(f.requests.length,1);
});
test('dropped, oversized and invalid bodies fail without reading dropped text',async()=>{
  await assert.rejects(fixture({bodyDropped:true,text:()=>{throw Error('read dropped body');}}).adapter.discoveryHome(),/too large/);
  await assert.rejects(fixture({bodyBytes:2_000_001}).adapter.discoveryHome(),/too large/);
  await assert.rejects(fixture({text:async()=>null}).adapter.discoveryHome(),/Invalid/);
});
test('failed pending read clears and permits explicit retry',async()=>{
  let count=0;const a=createMetadataAdapter({fetcher:async()=>{if(++count===1)return {ok:false,status:503};return {ok:true,status:200,text:async()=>home(card(),'')};}});
  await assert.rejects(a.discoveryHome(),/503/);assert.equal((await a.discoveryHome()).sections[0].items.length,1);assert.equal(count,2);
});

const searchPage=(total,contents,extra='')=>`<main><h1>Search anime</h1><span id="results-count">${total}</span> results found<div id="results-area"><div>${contents}</div></div>${extra}</main>`;
test('public search parses result region only and preserves provider ranking',()=>{
  const result=parseSearch(searchPage(3,card('/details/second',poster,'Second')+card()+card(),card('/details/unrelated',poster,'Other')));
  assert.deepEqual(result.items.map(x=>x.title),['Second','Original & Friends']);assert.equal(result.total,3);
});
test('confirmed zero results differ from missing or inconsistent markup',()=>{
  assert.deepEqual(parseSearch(searchPage(0,'No anime found.')),{items:[],total:0});
  assert.throws(()=>parseSearch(searchPage(3,'')),/count does not match/);
  assert.throws(()=>parseSearch(searchPage(0,card())),/count does not match/);
  assert.throws(()=>parseSearch('<main>Loading...</main>'),/result count/);
  assert.throws(()=>parseSearch('<main><span id="results-count">1</span></main>'),/result area/);
});
test('search requests the observed public query and returns titles outside homepage',async()=>{
  const requests=[];const a=createMetadataAdapter({fetcher:async(...args)=>{requests.push(args);return {ok:true,status:200,text:async()=>searchPage(1,card('/details/outside-home',poster,'Outside Home'))};}});
  assert.deepEqual(await a.searchResults(' '),[]);assert.equal(requests.length,0);
  const [result]=await a.searchResults('Ｏｕｔｓｉｄｅ & Home');assert.equal(result.id,origin+'/details/outside-home');
  assert.equal(requests[0][0],origin+'/search?q=outside%20%26%20home');assert.equal(requests[0][4].followRedirects,false);
});
test('search failures do not silently fall back to homepage',async()=>{
  let count=0;const a=createMetadataAdapter({fetcher:async()=>{count++;return {ok:false,status:403};}});
  await assert.rejects(a.searchResults('Original'),/HTTP 403/);assert.equal(count,1);
});
test('search rejects malformed or ambiguous result areas',()=>{
  assert.throws(()=>parseSearch('<main><span id="results-count">1</span><div id="results-area">'+card()+'</main>'),/Incomplete/);
  assert.throws(()=>parseSearch(searchPage(1,card(),'<div id="results-area"></div>')),/ambiguous/);
});
