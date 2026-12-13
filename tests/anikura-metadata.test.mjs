import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAnikuraMetadata } from '../src/anime/anikura-metadata.mjs';
const fixture = () => ({ ok: true, data: { id: 69, title: 'Synthetic metadata fixture', synopsis: 'Test only', url: 'https://anikura.club/anime/69/example', poster: 'https://www.anikura.club/media/anime/69/poster.jpg?v=abc', banner: 'https://www.anikura.club/media/anime/69/background.jpg?v=def', episode_count: 64, episodes: Array.from({length:64}, (_,i) => ({number:i+1,title:'Episode '+(i+1),title_japanese:null})) } });
function setup(patch = {}) {
  let calls = [], time = 0;
  const adapter = createAnikuraMetadata({now:()=>time,fetcher:async(url,headers,method,body,options)=>{
    calls.push(url); assert.equal(headers.Accept,'application/json'); assert.equal(method,'GET'); assert.equal(body,null); assert.equal(options.followRedirects,true); assert.equal(options.maxBytesHint,1048576);
    return {ok:true,status:200,bodyBytes:5607,finalUrlKnown:true,finalUrl:url,text:async()=>{throw Error('text must not run')},json:async()=>fixture(),...patch};
  }});
  return {adapter,calls,advance:n=>time+=n};
}
test('native JSON lookup, exact numbered episodes and artwork; no invented playback',async()=>{
  const {adapter,calls}=setup();const v=await adapter.lookup('mal',5114);
  assert.deepEqual(calls,['https://anikura.club/api/v1/catalog?mal=5114']);assert.equal(v.id,69);assert.equal(v.requested.echoed,false);assert.equal(v.episodes.length,64);assert.equal(new Set(v.episodes.map(e=>e.href)).size,64);assert.ok(v.episodes.every(e=>!e.subAvailable&&!e.dubAvailable));assert.equal(v.nativePlayback,false);assert.ok(v.image.endsWith('poster.jpg?v=abc'));
});
test('coalescing, defensive copies, cache expiry and explicit provider id',async()=>{
  const {adapter,calls,advance}=setup();const [a,b]=await Promise.all([adapter.lookup('id',69),adapter.lookup('id',69)]);assert.equal(calls.length,1);assert.equal(a.requested.echoed,true);a.episodes[0].number=999;assert.equal(b.episodes[0].number,1);assert.equal((await adapter.lookup('id',69)).episodes[0].number,1);advance(600001);await adapter.lookup('id',69);assert.equal(calls.length,2);
});
test('known lookup namespaces only; invalid IDs do not reach network',async()=>{
  const {adapter,calls}=setup();for(const [kind,id] of [['url',1],['mal',-1],['mal','5114'],['id',0]])await assert.rejects(adapter.lookup(kind,id),/Invalid catalogue lookup/);assert.equal(calls.length,0);
});
test('transport, permission, dropped body, oversized body and final URL mismatch reject',async()=>{
  for(const p of [{ok:false,status:403},{ok:false,status:404},{bodyDropped:true},{bodyBytes:1048577},{finalUrl:'https://other.invalid/api'}])await assert.rejects(setup(p).adapter.lookup('id',69),/transport/);
});
test('JSON errors and failure envelopes reject; failures are not cached',async()=>{
  let count=0;const b=setup({json:async()=>{if(++count===1)throw Error('EOF');return fixture()}});await assert.rejects(b.adapter.lookup('id',69),/JSON invalid/);assert.equal((await b.adapter.lookup('id',69)).id,69);assert.equal(b.calls.length,2);await assert.rejects(setup({json:async()=>({ok:false,error:'series_not_found'})}).adapter.lookup('id',69),/Invalid catalogue response/);
});
test('identity mismatch, hostile title URLs and duplicate episodes fail closed',async()=>{
  for(const mutate of [d=>d.id=70,d=>d.url='https://other.invalid/anime/69/example',d=>d.episodes.push(d.episodes[0]),d=>d.episodes[0].number=0]){const f=fixture();mutate(f.data);await assert.rejects(setup({json:async()=>f}).adapter.lookup('id',69),/identity|URL|episode/);}
});
test('optional external identifiers: contradictory echoes rejected, missing echoes remain unknown',async()=>{
  const f=fixture();f.data.ids={anikura:69,mal:5114};const a=setup({json:async()=>f}).adapter;assert.equal((await a.lookup('mal',5114)).requested.echoed,true);await assert.rejects(a.lookup('mal',7),/identity mismatch/);
});
test('unapproved artwork is omitted instead of fetched',async()=>{
  const f=fixture();f.data.poster='https://other.invalid/image.jpg';const v=await setup({json:async()=>f}).adapter.lookup('id',69);assert.equal(v.image,'');assert.equal(v.episodes.length,64);
});
test('distinct lookup concurrency is bounded and recovers after failure',async()=>{
  let release;const gate=new Promise(r=>release=r);const {adapter}=setup({json:async()=>{await gate;return fixture()}});const a=adapter.lookup('mal',1),b=adapter.lookup('anilist',1);await assert.rejects(adapter.lookup('tmdb',1),/busy/);release();await Promise.all([a,b]);assert.equal((await adapter.lookup('id',69)).id,69);
});
