import {createServer,request} from 'node:https';
import {readFile,mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import assert from 'node:assert/strict';
import {createPlaybackBridge} from '../src/video/playback-bridge.mjs';
// Standalone opt-in smoke test. Requires FFmpeg, FFprobe, OpenSSL and an
// available loopback TCP port 443. No external traffic or persistent keys.
const run=promisify(execFile), exec=(file,args)=>run(file,args,{timeout:20000});
const original=process.cwd(), work=await mkdtemp(join(tmpdir(),'signed-delivery-'));
try{
process.chdir(work);
await mkdir('fixture');
await exec('openssl',['req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout','fixture/local.key','-out','fixture/local.crt']);
await exec('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x96:rate=24','-f','lavfi','-i','sine=frequency=440:sample_rate=48000','-t','6','-c:v','libx264','-pix_fmt','yuv420p','-g','24','-keyint_min','24','-sc_threshold','0','-c:a','aac','-movflags','+faststart','-y','fixture/video.mp4']);
await exec('ffmpeg',['-hide_banner','-loglevel','error','-i','fixture/video.mp4','-c','copy','-hls_time','2','-hls_playlist_type','vod','-hls_segment_filename','fixture/segment-%02d.ts','-y','fixture/variant.m3u8']);
await writeFile('fixture/caption.vtt','WEBVTT\n\n00:00:00.000 --> 00:00:03.000\nOriginal test caption\n');
const origin='https://127.0.0.1', secret=randomBytes(32), expiry=Date.now()+600000;
const digest=(p,e)=>createHmac('sha256',secret).update(p+'|'+e).digest('hex');
const signed=p=>origin+p+'?exp='+expiry+'&sig='+digest(p,expiry);
const cert=await readFile('fixture/local.crt'), key=await readFile('fixture/local.key');
const files=new Map();
for(const f of ['video.mp4','segment-00.ts','segment-01.ts','segment-02.ts','caption.vtt'])files.set('/owned/'+f,await readFile('fixture/'+f));
files.set('/owned/master.m3u8',Buffer.from('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=400000,RESOLUTION=160x96\n'+signed('/owned/variant.m3u8')+'\n'));
files.set('/owned/variant.m3u8',Buffer.from((await readFile('fixture/variant.m3u8','utf8')).replace(/^segment-\d+\.ts$/gm,s=>signed('/owned/'+s))));
const counters={allowed:0,denied:0,ranges:0,segments:new Set()};
const server=createServer({cert,key},(req,res)=>{
  const u=new URL(req.url,origin), exp=u.searchParams.get('exp'),sig=u.searchParams.get('sig');
  if(!exp||Number(exp)<=Date.now()||!sig||!/^[a-f0-9]{64}$/.test(sig)||!timingSafeEqual(Buffer.from(sig),Buffer.from(digest(u.pathname,exp)))){counters.denied++;res.writeHead(403).end();return;}
  const b=files.get(u.pathname);if(!b){res.writeHead(404).end();return;}
  counters.allowed++;if(u.pathname.endsWith('.ts'))counters.segments.add(u.pathname);
  const headers={'Accept-Ranges':'bytes','Content-Type':u.pathname.endsWith('.m3u8')?'application/vnd.apple.mpegurl':u.pathname.endsWith('.mp4')?'video/mp4':u.pathname.endsWith('.vtt')?'text/vtt':'video/mp2t'};
  let body=b,status=200;
  if(req.headers.range){const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);if(!m){res.writeHead(416).end();return;}const start=Number(m[1]),end=m[2]?Math.min(Number(m[2]),b.length-1):b.length-1;if(start>end){res.writeHead(416).end();return;}body=b.subarray(start,end+1);headers['Content-Range']=`bytes ${start}-${end}/${b.length}`;status=206;counters.ranges++;}
  headers['Content-Length']=body.length;res.writeHead(status,headers).end(req.method==='HEAD'?undefined:body);
});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(443,'127.0.0.1',ok);});
const get=(url,headers={})=>new Promise((resolve,reject)=>{const r=request(url,{ca:cert,headers},s=>{const chunks=[];s.on('data',b=>chunks.push(b));s.on('end',()=>resolve({status:s.statusCode,body:Buffer.concat(chunks)}));});r.on('error',reject);r.end();});
const req={titleId:'original',episodeId:'one',number:1,language:'sub'};
const subtitle={url:signed('/owned/caption.vtt'),label:'English',lang:'en',expiresAtMs:expiry};
try{
  assert.equal((await get(origin+'/owned/video.mp4')).status,403);
  const altered=signed('/owned/video.mp4').replace(/sig=[a-f0-9]/,'sig=z');assert.equal((await get(altered)).status,403);
  const expired=Date.now()-1;assert.equal((await get(origin+'/owned/video.mp4?exp='+expired+'&sig='+digest('/owned/video.mp4',expired))).status,403);
  for(const [format,path] of [['hls','/owned/master.m3u8'],['mp4','/owned/video.mp4']]){
    const bridge=createPlaybackBridge({primary:{mediaOrigins:[origin],signedDelivery:{scopes:[{origin,pathPrefix:'/owned/'}],minValidityMs:60000,maxValidityMs:3600000},resolve:async q=>({...q,status:'available',renditions:[{url:signed(path),expiresAtMs:expiry,streamType:format,height:96,subtitles:[subtitle]}]})},fallback:{mediaOrigins:[origin],resolve:async()=>{throw Error('unexpected fallback');}},verify:async s=>{
      const a=await get(s.url,format==='mp4'?{Range:'bytes=0-31'}:{});assert.equal(a.status,format==='mp4'?206:200);assert.equal((await get(s.subtitles[0].url)).body.toString(),files.get('/owned/caption.vtt').toString());return true;
    }});
    const s=await bridge({...req,fresh:true});assert.equal(s.url,signed(path));
    const tls=['-tls_verify','1','-ca_file','fixture/local.crt'];
    const probe=await exec('ffprobe',['-v','error',...tls,'-show_entries','stream=codec_name,codec_type','-of','json',s.url]);const streams=JSON.parse(probe.stdout).streams;assert.ok(streams.some(x=>x.codec_name==='h264'));assert.ok(streams.some(x=>x.codec_name==='aac'));
    await exec('ffmpeg',['-v','error','-xerror',...tls,'-i',s.url,'-f','null','-']);
    await exec('ffmpeg',['-v','error','-xerror','-ss','3',...tls,'-i',s.url,'-t','1','-f','null','-']);
    console.log(format.toUpperCase()+': signed TLS startup / decode-to-EOF / seek / H264+AAC / external VTT retrieval PASS');
  }
  assert.equal(counters.denied,3);assert.ok(counters.ranges>0);assert.equal(counters.segments.size,3);
  console.log(JSON.stringify({denied:counters.denied,authorizedRequests:counters.allowed,rangeRequests:counters.ranges,distinctSegments:counters.segments.size}));
}finally{await new Promise(ok=>server.close(ok));}
}finally{process.chdir(original);await rm(work,{recursive:true,force:true});}
