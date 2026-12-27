import {test} from 'node:test';
import {createPlaybackBridge} from '../src/video/playback-bridge.mjs';

const req={titleId:'original',episodeId:'ep-1',number:1,language:'sub'};
const primaryOrigin='https://primary.example',fallbackOrigin='https://fallback.example';
const media=(o,h=1080,format='hls')=>({url:o+'/original-'+h+(format==='mp4'?'.mp4':format==='mkv'?'.mkv':format==='dash'?'.mpd':'.m3u8'),height:h,streamType:format,subtitles:[]});
const reply=(q,status='available',renditions=[])=>({...q,status,renditions});
const eq=(a,b)=>{if(a!==b)throw Error('Expected '+b+', got '+a);};
async function run(create){
 const done=[];
 async function test(name,fn){await fn();done.push(name);}
 async function rejects(fn,pattern){try{await fn();}catch(e){if(pattern.test(e.message))return;throw e;}throw Error('Expected rejection');}
 function build(p,f,v=async()=>true){let calls=[];const bridge=create({primary:{mediaOrigins:[primaryOrigin],resolve:async q=>{calls.push('primary');return p(q);}},fallback:{mediaOrigins:[fallbackOrigin],resolve:async q=>{calls.push('fallback');return f(q);}},verify:v});return {bridge,calls};}
 await test('highest compatible primary quality wins without fallback',async()=>{const {bridge,calls}=build(q=>reply(q,'available',[media(primaryOrigin,720),media(primaryOrigin,2160,'mkv'),media(primaryOrigin,1080)]),()=>{throw Error('unexpected fallback');});eq((await bridge(req)).url,media(primaryOrigin).url);eq(calls.join(','),'primary');});
 await test('primary unavailable selects approved fallback',async()=>{const {bridge,calls}=build(q=>reply(q,'unavailable'),q=>reply(q,'available',[media(fallbackOrigin,2160,'mp4')]));eq((await bridge(req)).streamType,'mp4');eq(calls.join(','),'primary,fallback');});
 await test('MKV and DASH only use fallback without probing incompatible formats',async()=>{let probes=[];const {bridge}=build(q=>reply(q,'available',[media(primaryOrigin,2160,'mkv'),media(primaryOrigin,1080,'dash')]),q=>reply(q,'available',[media(fallbackOrigin)]),async s=>{probes.push(s.streamType);return true;});await bridge(req);eq(probes.join(','),'hls');});
 await test('failed compatible rendition tries lower quality first',async()=>{const {bridge,calls}=build(q=>reply(q,'available',[media(primaryOrigin,2160),media(primaryOrigin,1080)]),q=>reply(q,'available',[media(fallbackOrigin)]),async s=>!s.url.includes('2160'));eq((await bridge(req)).url,media(primaryOrigin).url);eq(calls.length,1);});
 await test('fallback after all primary candidates fail verification',async()=>{const {bridge,calls}=build(q=>reply(q,'available',[media(primaryOrigin)]),q=>reply(q,'available',[media(fallbackOrigin)]),async s=>s.url.startsWith(fallbackOrigin));eq((await bridge(req)).url,media(fallbackOrigin).url);eq(calls.length,2);});
 await test('denial and transport exceptions never trigger fallback',async()=>{for(const p of [q=>reply(q,'denied'),()=>{throw Error('Transport failed');}]){const {bridge,calls}=build(p,q=>reply(q,'available',[media(fallbackOrigin)]));await rejects(()=>bridge(req),/denied|Transport/);eq(calls.length,1);}});
 await test('mismatched episode number, id or audio never trigger fallback',async()=>{for(const changed of [{titleId:'other'},{episodeId:'ep-2'},{number:2},{language:'dub'}]){const {bridge,calls}=build(q=>({...reply(q,'available',[media(primaryOrigin)]),...changed}),q=>reply(q,'available',[media(fallbackOrigin)]));await rejects(()=>bridge(req),/mismatch/);eq(calls.length,1);}});
 await test('unapproved URL or token rejected before verification',async()=>{for(const url of ['https://outside.example/test.mp4',primaryOrigin+'/test.mp4?token=abc',primaryOrigin+'/test.mkv']){let n=0;const {bridge,calls}=build(q=>reply(q,'available',[{...media(primaryOrigin,1080,'mp4'),url}]),q=>reply(q,'unavailable'),async()=>{n++;return true;});await rejects(()=>bridge(req),/origin|tokenized|contradicts/);eq(n,0);eq(calls.length,1);}});
 await test('known playlist/container mismatches fail before verification while extensionless routes remain valid',async()=>{
  for(const [streamType,suffix] of [['hls','.MP4'],['hls','.m4v'],['mp4','.m3u8'],['mp4','.m3u'],['hls','.ts'],['mp4','.m4s'],['hls','.webm'],['mp4','.mov']]){
   let verified=0;const url=primaryOrigin+'/fixture'+suffix;
   const {bridge,calls}=build(q=>reply(q,'available',[{...media(primaryOrigin,1080,streamType),url,streamType}]),q=>reply(q,'unavailable'),async()=>{verified++;return true;});
   await rejects(()=>bridge(req),/contradicts/);eq(verified,0);eq(calls.join(','),'primary');
  }
  for(const streamType of ['hls','mp4']){
   const url=primaryOrigin+'/playback/episode';
   const {bridge}=build(q=>reply(q,'available',[{...media(primaryOrigin,1080,streamType),url,streamType}]),q=>reply(q,'unavailable'));
   eq((await bridge(req)).url,url);
  }
 });
 await test('explicit freshness and language forwarded to both routes; captions preserved',async()=>{const {bridge}=build(q=>{eq(q.fresh,true);eq(q.language,'dub');return reply(q,'unsupported');},q=>{eq(q.fresh,true);eq(q.language,'dub');return reply(q,'available',[{...media(fallbackOrigin),subtitles:[{url:fallbackOrigin+'/original.vtt',label:'English',lang:'en'}]}]);});const s=await bridge({...req,language:'dub',fresh:true});eq(s.subtitles[0].lang,'en');eq(s.isLive,false);eq(s.subtitles[0].kind,'subtitles');});
 await test('no route and invalid request fail closed',async()=>{const {bridge,calls}=build(q=>reply(q,'unavailable'),q=>reply(q,'unavailable'));await rejects(()=>bridge({...req,language:'auto'}),/Invalid/);eq(calls.length,0);await rejects(()=>bridge(req),/No verified compatible/);eq(calls.length,2);});
 return done;
}

test('approved primary/fallback playback routing',async()=>{await run(createPlaybackBridge);});
