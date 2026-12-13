// Local integration harness: logical approved origin maps ONLY to the TLS fixture.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {request} from 'node:https';
import {createPackagedRoute} from '../src/video/packaged-route.mjs';
import {createPlaybackBridge} from '../src/video/playback-bridge.mjs';

const [port, certPath] = process.argv.slice(2);
const ca = readFileSync(certPath);
const origin = 'https://assets.example';
const base = {titleId:'fixture',episodeId:'ep-1',number:1};
const assets = ['sub','dub'].map(language => ({...base,language,directory:'/fixture/'+language,audioLanguage:language==='sub'?'jpn':'eng'}));
function get(url, headers = {}) {
  const u = new URL(url);
  assert.equal(u.origin, origin);
  assert.equal(u.search+u.hash, '');
  return new Promise((resolve,reject) => {
    const r = request({hostname:'127.0.0.1',port:Number(port),path:u.pathname,ca,headers,timeout:10000}, res => {
      const chunks=[];
      let size=0;
      res.on('data', chunk => {
        size+=chunk.length;
        if(size>32*1024*1024)res.destroy(new Error('Fixture size cap'));
        else chunks.push(chunk);
      });
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,bytes:Buffer.concat(chunks)}));
      res.on('error',reject);
    });
    r.on('timeout',()=>r.destroy(new Error('Request timed out')));
    r.on('error',reject);
    r.end();
  });
}
const route = createPackagedRoute({assetOrigin:origin,assets,fetcher:async(url,headers,method,body,options)=>{
  assert.equal(method,'GET');assert.equal(options.followRedirects,true);
  const r=await get(url,headers);
  return {ok:r.status===200,status:r.status,bodyBytes:r.bytes.length,json:async()=>JSON.parse(r.bytes.toString('utf8')),text:async()=>{throw Error('JSON-only fixture route');}};
}});
const resolve = createPlaybackBridge({primary:route,fallback:{mediaOrigins:[origin],resolve:async q=>({...q,status:'unavailable'})},verify:async(stream,q)=>{
  const dir=origin+'/fixture/'+q.language+'/';
  assert.ok(stream.url.startsWith(dir));
  const m=await get(dir+'manifest.json');
  assert.equal(m.status,200);
  const manifest=JSON.parse(m.bytes);
  assert.equal(manifest.language,q.language);
  for(const [name,hash] of Object.entries(manifest.sha256)){
    const r=await get(dir+name);
    assert.equal(r.status,200);
    assert.equal(createHash('sha256').update(r.bytes).digest('hex'),hash);
  }
  return true;
}});
for(const language of ['sub','dub']){
  const s=await resolve({...base,language});
  assert.equal(s.url,origin+'/fixture/'+language+'/index.m3u8');
  assert.equal(s.streamType,'hls');
  assert.equal(s.subtitles.length,language==='sub'?1:0);
  assert.equal(s.isLive,false);
}
await assert.rejects(resolve({...base,episodeId:'ep-2',language:'sub'}),/No verified compatible/);
console.log('PASS: exact V4 route, both languages, actual TLS asset bytes and SHA-256, unknown episode rejected');
