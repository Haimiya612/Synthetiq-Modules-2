import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {assemble} from '../scripts/build-bridge-diagnostic.mjs';
const {source:src}=await assemble();
const base='https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/74bf9379052749628250abcfca1a5097d1c93303/examples/bridge-control-v1/sub/';
function init(){const calls=[];const h=vm.createContext({fetchv2:async(url)=>{calls.push(url);return {ok:true,status:200,bodyBytes:1240,text:async()=>''};},JSON:{parse(){throw Error('JSON Parse error: Unexpected EOF');},stringify:JSON.stringify}});vm.runInContext(src,h);return {h,calls};}
async function refs(h){return (await h.discoveryHome()).sections[0].items;}
async function play(h,row,language='sub',fresh=false){const ep=(await h.extractEpisodes(row.id))[0];return h.extractStreamUrl(ep.href,language,fresh);}
test('original controls unchanged; discovery/search stable',async()=>{const {h,calls}=init();const rows=await refs(h);assert.equal(rows.length,4);assert.equal((await play(h,rows[0])).streamType,'hls');assert.ok((await play(h,rows[1])).endsWith('.mpd'));assert.equal((await h.searchResults('bridge')).length,2);assert.equal((await h.discoveryFeed('format-tests',2)).items.length,0);assert.equal(calls.length,0);});
test('bridge HLS survives empty fetch body and broken JSON parser',async()=>{const {h,calls}=init();const row=(await refs(h))[2];const s=await play(h,row);assert.equal(s.url,base+'index.m3u8');assert.equal(s.streamType,'hls');assert.equal(s.subtitles[0].url,base+'captions.vtt');assert.equal(s.isLive,false);assert.equal(calls.length,0);});
test('direct MP4 stays independent and fresh retries resolve identically',async()=>{const {h,calls}=init();const row=(await refs(h))[3];const s=await play(h,row);assert.equal(s.url,base+'video.mp4');assert.equal(s.streamType,'mp4');assert.equal(s.subtitles[0].kind,'subtitles');assert.equal(JSON.stringify(await play(h,row,'sub',true)),JSON.stringify(s));assert.equal(calls.length,0);});
test('unknown identity and wrong language rejected without network',async()=>{const {h,calls}=init();await assert.rejects(h.extractStreamUrl(base+'fake','sub'),/Unknown/);await assert.rejects(play(h,(await refs(h))[2],'dub'),/dub/);await assert.rejects(h.extractDetails(base+'fake'),/Unknown/);assert.equal(calls.length,0);});
