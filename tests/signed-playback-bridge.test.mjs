import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPlaybackBridge} from '../src/video/playback-bridge.mjs';

const origin='https://media.example.test', t0=1700000000000;
const req={titleId:'original',episodeId:'one',number:1,language:'sub'};
const policy=()=>({scopes:[{origin,pathPrefix:'/owned/'}],minValidityMs:60000,maxValidityMs:3600000});
const asset=()=>({url:origin+'/owned/master.m3u8?signature=synthetic%2B%2F&expires=example',streamType:'hls',height:1080,expiresAtMs:t0+120000,subtitles:[{url:origin+'/owned/caption.vtt?signature=synthetic%2F',label:'English',lang:'en',expiresAtMs:t0+120000}]});
function setup({renditions=[asset()],signedDelivery=policy(),resolve,verify=async()=>true,clock=()=>t0}={}){
  const calls=[];
  const bridge=createPlaybackBridge({now:clock,primary:{mediaOrigins:[origin],signedDelivery,resolve:async q=>{calls.push(['resolve',q]);return resolve?resolve(q):{...q,status:'available',renditions};}},fallback:{mediaOrigins:[origin],resolve:async q=>{calls.push(['fallback',q]);return {...q,status:'unavailable'};}},verify:async(s,q)=>{calls.push(['verify',q]);return verify(s,q);}});
  return {bridge,calls};
}
test('approved signed URLs and captions retain exact bytes and native output shape',async()=>{
  const a=asset();const {bridge,calls}=setup({renditions:[a],verify:async(s,q)=>{assert.equal(s.url,a.url);assert.equal(s.subtitles[0].url,a.subtitles[0].url);assert.deepEqual(q,req);return true;}});
  const s=await bridge({...req,fresh:true});assert.deepEqual(s,{url:a.url,streamType:'hls',headers:{},subtitles:[{url:a.subtitles[0].url,label:'English',lang:'en',kind:'subtitles',headers:{}}],isLive:false});assert.equal(calls[0][1].fresh,true);
});
test('signed scope is opt-in and configuration is validated before requests',async()=>{
  for(const p of [null,{}, {...policy(),scopes:[{origin,pathPrefix:'/'}]}, {...policy(),scopes:[{origin:'https://other.example.test',pathPrefix:'/owned/'}]}, {...policy(),minValidityMs:1},{...policy(),maxValidityMs:86400001}])assert.throws(()=>setup({signedDelivery:p}),/Invalid signed/);
});
test('reject wrong origin, scope, credentials, unsafe paths and ambiguous query before verification',async()=>{
  for(const url of ['http://media.example.test/owned/a.mp4?sig=x',origin+'/unowned/a.mp4?sig=x',origin+'/owned-other/a.mp4?sig=x',origin+'/owned/../a.mp4?sig=x',origin+'/owned/%2e%2e/a.mp4?sig=x',origin+'/owned//a.mp4?sig=x',origin+'/owned/a.mp4?sig=%0d',origin+'/owned/a.mp4?sig=%gg',origin+'/owned/a.mp4?',origin+'/owned/a.mp4?sig=x#fragment','https://user@media.example.test/owned/a.mp4?sig=x',origin+'/owned/a.mkv?sig=x']){
    const {bridge,calls}=setup({renditions:[{...asset(),url}]});await assert.rejects(bridge(req),/Invalid|Unapproved|contradicts/);assert.deepEqual(calls.map(x=>x[0]),['resolve']);
  }
});
test('expiry is required and bounded for each media and caption URL',async()=>{
  for(const expiresAtMs of [undefined,NaN,t0-1,t0+59999,t0+3600001,'1700000120000']){
    for(const caption of [false,true]){const a=asset();if(caption)a.subtitles[0].expiresAtMs=expiresAtMs;else a.expiresAtMs=expiresAtMs;const {bridge,calls}=setup({renditions:[a]});await assert.rejects(bridge(req),/validity/);assert.equal(calls.length,1);}
  }
});
test('expiry rechecked after verification, including captions',async()=>{
  let time=t0;const a=asset();a.subtitles[0].expiresAtMs=t0+60001;const {bridge,calls}=setup({renditions:[a],clock:()=>time,verify:async()=>{time+=2;return true;}});await assert.rejects(bridge(req),/validity/);assert.deepEqual(calls.map(x=>x[0]),['resolve','verify']);
});
test('signed route cannot leak raw verifier/resolver exceptions or switch on denial',async()=>{
  for(const options of [{resolve:async()=>{throw Error('SECRET');}},{verify:async()=>{throw Error('SECRET');}},{resolve:async q=>({...q,status:'denied'})}]){const {bridge,calls}=setup(options);await assert.rejects(bridge(req),e=>!e.message.includes('SECRET')&&/failed|denied/.test(e.message));assert.ok(!calls.some(x=>x[0]==='fallback'));}
});
test('signed route scope also applies to query-free URLs and external captions',async()=>{
  for(const a of [{...asset(),url:origin+'/outside/file.mp4'},{...asset(),subtitles:[{...asset().subtitles[0],url:origin+'/outside/caption.vtt'}]}]){const {bridge}=setup({renditions:[a]});await assert.rejects(bridge(req),/scope/);}
});
test('scope configuration is copied, not mutable after initialization',async()=>{
  const p=policy();const {bridge}=setup({signedDelivery:p,renditions:[{...asset(),url:origin+'/outside/file.mp4?sig=x'}]});p.scopes[0].pathPrefix='/outside/';await assert.rejects(bridge(req),/scope/);
});
test('wrong identity cannot be rescued by signed delivery',async()=>{
  const {bridge,calls}=setup({resolve:async q=>({...q,episodeId:'other',status:'available',renditions:[asset()]})});await assert.rejects(bridge(req),/mismatch/);assert.equal(calls.length,1);
});
test('compatible signed MP4, quality ordering and repeated fresh resolutions',async()=>{
  let count=0;const {bridge}=setup({resolve:async q=>{assert.equal(q.fresh,true);count++;const a=asset();return {...q,status:'available',renditions:[{...a,height:720},{...a,url:origin+'/owned/file.mp4?signature=fixture'+count,streamType:'mp4',height:1080}]};}});assert.equal((await bridge({...req,fresh:true})).url,origin+'/owned/file.mp4?signature=fixture1');assert.equal((await bridge({...req,fresh:true})).url,origin+'/owned/file.mp4?signature=fixture2');assert.equal(count,2);
});
