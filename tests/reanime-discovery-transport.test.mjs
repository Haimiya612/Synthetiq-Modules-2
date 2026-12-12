import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGuardedDiscovery} from '../src/anime/reanime-discovery-transport.mjs';
const HOME='https://www.re-anime.live/';
const REF=HOME+'details/original';
const html='<main>Original test metadata</main>';
const card={id:REF,href:REF,title:'Original fixture',image:''};
const home={sections:[{id:'new',title:'New on Site',style:'row',items:[card]}]};
const verify=h=>{if(h!==html)throw Error('wrong schema');};
const parseHome=h=>{verify(h);return home;};
const parseSearch=h=>{verify(h);return {items:[card],total:1};};
const parseDetails=h=>{verify(h);return {...card,description:'Fixture only'};};
// A test double of the existing adapter's fetcher interface, not the live Player.
function createMetadataAdapter({fetcher}){
 let pending;
 const read=async url=>(await fetcher(url)).text();
 return {discoveryHome(){if(!pending)pending=read(HOME).then(parseHome).finally(()=>pending=null);return pending;},async discoveryFeed(){return {items:(await this.discoveryHome()).sections[0].items,page:1,hasMore:false};},async searchResults(q){if(!q.trim())return [];return parseSearch(await read(HOME+'search?q='+encodeURIComponent(q))).items;},async extractDetails(ref){return parseDetails(await read(ref));}};
}
function make(fetcher,options={}){return createGuardedDiscovery({fetcher,createMetadataAdapter,parseHome,parseSearch,parseDetails,deadlineMs:500,...options});}
const ok=(body=html,extra={})=>({ok:true,status:200,bodyBytes:body.length,text:async()=>body,...extra});
test('current home, search and details response shape is preserved',async()=>{const calls=[];const a=make(async(...args)=>{calls.push(args);return ok();});assert.deepEqual(await a.discoveryHome(),home);assert.deepEqual((await a.discoveryFeed('new',1)).items,[card]);assert.deepEqual(await a.searchResults('original'),[card]);assert.equal((await a.extractDetails(REF)).id,REF);assert.deepEqual(calls.map(x=>x[0]),[HOME,HOME,HOME+'search?q=original',REF]);assert.ok(calls.every(x=>x[4].followRedirects===true));});
test('missing timers blocks before any native request',async()=>{let calls=0;const a=make(()=>{calls++;},{schedule:null,cancel:null});await assert.rejects(a.discoveryHome(),/DEADLINE_UNAVAILABLE/);assert.equal(calls,0);});
test('coalesced home and busy search cannot create concurrent requests',async()=>{let calls=0,resolve;const a=make(()=>{calls++;return new Promise(r=>resolve=r);});const x=a.discoveryHome(),y=a.discoveryHome();await assert.rejects(a.searchResults('original'),/METADATA_BUSY/);resolve(ok());assert.deepEqual(await x,await y);assert.equal(calls,1);});
test('beta.2-like HTTP 200 without main is classified and latched',async()=>{let calls=0;const a=make(async()=>{calls++;return ok('<html>loading</html>',{bodyBytes:6592});});await assert.rejects(a.discoveryHome(),/MISSING_MAIN/);await assert.rejects(a.searchResults('original'),/MISSING_MAIN/);assert.equal(calls,1);assert.deepEqual(a.status().last,{kind:'home',status:200,bodyBytes:6592,hasMain:false});});
test('permanently stalled native call fails closed and cannot repeat',async()=>{let calls=0;const a=make(()=>{calls++;return new Promise(()=>{});});await assert.rejects(a.discoveryHome(),/METADATA_DEADLINE/);const results=await Promise.allSettled(Array.from({length:50},()=>a.searchResults('original')));assert.ok(results.every(x=>x.status==='rejected'&&x.reason.message==='METADATA_DEADLINE'));assert.equal(calls,1);});
test('late response does not read body or clear fault',async()=>{let resolve,reads=0;const a=make(()=>new Promise(r=>resolve=r));await assert.rejects(a.discoveryHome(),/METADATA_DEADLINE/);resolve(ok(html,{text:async()=>{reads++;return html;}}));await new Promise(r=>setImmediate(r));assert.equal(reads,0);assert.equal(a.status().fault,'METADATA_DEADLINE');});
test('body read stalls within the deadline too',async()=>{const a=make(async()=>ok(html,{text:()=>new Promise(()=>{})}));await assert.rejects(a.discoveryHome(),/METADATA_DEADLINE/);});
test('explicit interstitial, denial, redirect and body limit stop without retries',async()=>{for(const [response,error] of [[ok('<html><title>Just a moment...</title></html>'),'ACCESS_INTERSTITIAL'],[{ok:false,status:403},'METADATA_HTTP_403'],[{ok:false,status:429},'METADATA_HTTP_429'],[ok(html,{finalUrlKnown:true,finalUrl:'https://other.invalid/'}),'METADATA_REDIRECT'],[ok(html,{bodyDropped:true}),'METADATA_BODY_LIMIT']]){let calls=0;const a=make(async()=>{calls++;return response;});await assert.rejects(a.discoveryHome(),new RegExp(error));await assert.rejects(a.discoveryHome(),new RegExp(error));assert.equal(calls,1);}});
test('unexpected document and arbitrary URLs rejected',async()=>{let calls=0;const a=make(async()=>{calls++;return ok('<main>wrong structure</main>');});await assert.rejects(a.extractDetails('https://other.invalid/details/original'),/UNAPPROVED_METADATA_URL/);assert.equal(calls,0);await assert.rejects(a.discoveryHome(),/METADATA_DOCUMENT_UNEXPECTED/);assert.equal(calls,1);});
test('empty search remains network-free and error does not disclose bridge secrets',async()=>{let calls=0;const a=make(async()=>{calls++;throw Error('secret');});assert.deepEqual(await a.searchResults(' '),[]);await assert.rejects(a.discoveryHome(),e=>e.message==='METADATA_TRANSPORT_FAILED');assert.equal(calls,1);});

test('timer setup failure dispatches no native request',async()=>{let calls=0;const a=make(()=>{calls++;},{schedule(){throw Error('not supported');},cancel(){}});await assert.rejects(a.discoveryHome(),/DEADLINE_UNAVAILABLE/);assert.equal(calls,0);});
