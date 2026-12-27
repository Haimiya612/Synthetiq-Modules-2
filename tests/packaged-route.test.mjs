import {test} from 'node:test';
import {createPackagedRoute} from '../src/video/packaged-route.mjs';
import {createPlaybackBridge} from '../src/video/playback-bridge.mjs';

const origin='https://assets.example',id={titleId:'fixture',episodeId:'ep-1',number:1,language:'sub'};
const digest='a'.repeat(64);
const manifest={schemaVersion:1,...id,audioLanguage:'jpn',height:1080,videoCodec:'h264',audioCodec:'aac',decodeToEOF:'PASS',renditions:[{path:'index.m3u8',streamType:'hls'},{path:'video.mp4',streamType:'mp4'}],subtitles:[{path:'captions.vtt',lang:'eng',kind:'subtitles'}],sha256:Object.fromEntries(['index.m3u8','video.mp4','init.mp4','segment-00000.m4s','captions.vtt'].map(x=>[x,digest]))};
const eq=(a,b)=>{if(a!==b)throw Error('Expected '+b+', got '+a);};
async function run(create,bridge){
 const checks=[];async function check(n,fn){await fn();checks.push(n);}
 async function rejects(fn,re){try{await fn();}catch(e){if(re.test(e.message))return;throw e;}throw Error('Expected rejection');}
 function make(m=manifest,patch={}){let n=0;const route=create({assetOrigin:origin,assets:[{...id,directory:'/fixture/sub',audioLanguage:'jpn'}],fetcher:async(url,headers,method,body,opts)=>{n++;eq(url,origin+'/fixture/sub/manifest.json');eq(opts.followRedirects,true);return {ok:true,status:200,bodyBytes:1240,text:async()=>'',json:async()=>m,...patch};}});return {route,count:()=>n};}
 await check('registered identity resolves exactly through V4 bridge, HLS preferred',async()=>{const {route}=make();const resolve=bridge({primary:route,fallback:{mediaOrigins:[origin],resolve:async()=>{throw Error('unexpected fallback');}},verify:async s=>s.url===origin+'/fixture/sub/index.m3u8'});const s=await resolve(id);eq(s.streamType,'hls');eq(s.subtitles[0].url,origin+'/fixture/sub/captions.vtt');eq(s.isLive,false);});
 await check('unknown episode or language does not fetch another asset',async()=>{const {route,count}=make();eq((await route.resolve({...id,language:'dub'})).status,'unavailable');eq((await route.resolve({...id,episodeId:'ep-2'})).status,'unavailable');eq(count(),0);});
 await check('mismatched manifest identity or audio rejected',async()=>{for(const m of [{...manifest,number:2},{...manifest,audioLanguage:'eng'}])await rejects(()=>make(m).route.resolve(id),/identity mismatch/);});
 await check('reject traversal, invented format and missing hashes',async()=>{for(const m of [{...manifest,renditions:[{path:'../other.mp4',streamType:'mp4'},manifest.renditions[0]]},{...manifest,videoCodec:'vp9'},{...manifest,sha256:{}}])await rejects(()=>make(m).route.resolve(id),/Invalid packaged|Unsupported|Missing/);});
 await check('denied, redirects and malformed response fail closed',async()=>{eq((await make(manifest,{status:403,ok:false}).route.resolve(id)).status,'denied');await rejects(()=>make(manifest,{finalUrlKnown:true,finalUrl:'https://other.example/manifest.json'}).route.resolve(id),/transport/);await rejects(()=>make(manifest,{json:async()=>{throw Error('Unexpected EOF');}}).route.resolve(id),/JSON invalid/);});
 await check('native JSON only, body-drop and oversized responses rejected',async()=>{for(const patch of [{bodyDropped:true},{bodyBytes:65537}])await rejects(()=>make(manifest,patch).route.resolve(id),/transport/);await rejects(()=>make(manifest,{json:async()=>null}).route.resolve(id),/identity mismatch/);});
 await check('strict status and reported body bounds fail before JSON; optional bridge metadata stays compatible',async()=>{
  const invalid=[{status:undefined},{status:'200'},{status:200.5},{ok:'true'},{bodyBytes:0},{bodyBytes:-1},{bodyBytes:NaN},{bodyBytes:'1024'},{bodyBytes:65537},{bodyDropped:'false'},{bodyDropped:null},{finalUrlKnown:'false'},{finalUrlKnown:0},{finalUrlKnown:null},{finalUrlKnown:true,finalUrl:'https://other.example/manifest.json'}];
  for(const patch of invalid){let reads=0;await rejects(()=>make(manifest,{json:async()=>{reads++;return manifest;},...patch}).route.resolve(id),/transport/);eq(reads,0);}
  let reads=0;const exact=make(manifest,{bodyBytes:65536,finalUrlKnown:false,finalUrl:'https://stale.example/manifest.json',json:async()=>{reads++;return manifest;}});
  eq((await exact.route.resolve(id)).status,'available');eq(reads,1);
  const legacy=make(manifest,{bodyDropped:undefined,bodyBytes:undefined,finalUrlKnown:undefined,finalUrl:'https://stale.example/manifest.json'});eq((await legacy.route.resolve(id)).status,'available');
  eq((await make(manifest,{finalUrlKnown:true,finalUrl:origin+'/fixture/sub/manifest.json'}).route.resolve(id)).status,'available');
 });
 await check('invalid asset configuration rejected',async()=>{for(const directory of ['/../bad','//host','/a?token=x'])await rejects(async()=>create({assetOrigin:origin,assets:[{...id,directory,audioLanguage:'jpn'}],fetcher:async()=>{}}),/Invalid/);});
 return checks;
}

test('prepared asset route and V4 bridge',async()=>{await run(createPackagedRoute,createPlaybackBridge);});
