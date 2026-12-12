import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {assemble} from '../scripts/build-bridge-diagnostic.mjs';
const {source:src}=await assemble();
const base='https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/74bf9379052749628250abcfca1a5097d1c93303/examples/bridge-control-v1/sub/';
const raw=readFileSync(new URL('../examples/bridge-control-v1/sub/manifest.json',import.meta.url),'utf8');
const playlist=readFileSync(new URL('../examples/bridge-control-v1/sub/index.m3u8',import.meta.url),'utf8');
function init(opts={}){const calls=[];const h=vm.createContext({fetchv2:async(url)=>{calls.push(url);const isManifest=url===base+'manifest.json';assert.ok(isManifest||url===base+'index.m3u8');const content=isManifest?(opts.manifest??raw):(opts.playlist??playlist);return {ok:!opts.deny,status:opts.deny?403:200,bodyBytes:content.length,finalUrlKnown:true,finalUrl:url,text:async()=>content};}});vm.runInContext(src,h);return {h,calls};}
async function refs(h){return (await h.discoveryHome()).sections[0].items;}
async function play(h,row,language='sub'){const ep=(await h.extractEpisodes(row.id))[0];return h.extractStreamUrl(ep.href,language);}
test('original controls unchanged, plus two independent bridge cases',async()=>{const {h,calls}=init();const rows=await refs(h);assert.equal(rows.length,4);assert.equal((await play(h,rows[0])).streamType,'hls');assert.ok((await play(h,rows[1])).endsWith('.mpd'));assert.equal(calls.length,0);assert.equal((await h.searchResults('bridge')).length,2);assert.equal((await h.discoveryFeed('format-tests',2)).items.length,0);});
test('bridge HLS uses exact manifest, playlist and captions',async()=>{const {h,calls}=init();const s=await play(h,(await refs(h))[2]);assert.equal(s.url,base+'index.m3u8');assert.equal(s.streamType,'hls');assert.equal(s.subtitles[0].url,base+'captions.vtt');assert.deepEqual(calls,[base+'manifest.json',base+'index.m3u8']);});
test('direct MP4 stays independent of HLS',async()=>{const {h,calls}=init();const s=await play(h,(await refs(h))[3]);assert.equal(s.url,base+'video.mp4');assert.equal(s.streamType,'mp4');assert.deepEqual(calls,[base+'manifest.json']);});
test('wrong identity, wrong language, denial, lock mismatch and wrong playlist rejected',async()=>{let {h,calls}=init();await assert.rejects(h.extractStreamUrl(base+'fake','sub'),/Unknown/);await assert.rejects(play(h,(await refs(h))[2],'dub'),/dub/);assert.equal(calls.length,0);({h}=init({deny:true}));await assert.rejects(play(h,(await refs(h))[2]),/denied/);const m=JSON.parse(raw);m.sha256['video.mp4']='0'.repeat(64);({h}=init({manifest:JSON.stringify(m)}));await assert.rejects(play(h,(await refs(h))[3]),/lock mismatch/);({h}=init({playlist:'<html>not HLS</html>'}));await assert.rejects(play(h,(await refs(h))[2]),/playlist mismatch/);});
