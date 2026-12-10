import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {installMorevna} from "../src/anime/morevna-runtime.mjs";
const config=JSON.parse(await readFile(new URL("../src/anime/morevna-config.json",import.meta.url),"utf8"));
const original=JSON.parse(await readFile(new URL("../src/vod-anime.json",import.meta.url),"utf8"));
function boot(c=config){const g={fetchv2(){throw Error("Binary media must not go through the JS bridge");},fetch(){throw Error("Unexpected network");}};new Function("globalThis","("+installMorevna.toString()+")("+JSON.stringify(c)+");")(g);return g;}
test("Morevna native resolver preserves the installed module and exact episode references",async()=>{
 assert.equal(config.id,original.id);assert.equal(config.identityNumber,original.identityNumber);
 assert.deepEqual(config.titles,original.titles);
 const g=boot(),rows=await g.searchResults("morevna");
 assert.equal(rows.length,1);assert.equal(rows[0].id,"morevna");
 assert.equal(rows[0].href,"https://morevnaproject.org/#title=morevna");
 assert.deepEqual(await g.searchResults("missing title"),[]);
 const d=await g.extractDetails(rows[0].href);assert.equal(d.id,rows[0].id);assert.match(d.license,/CC BY-SA/);
 const episodes=await g.extractEpisodes(d.id);assert.deepEqual(episodes.map(e=>e.number),[3,4]);assert.deepEqual(episodes.map(e=>e.dubAvailable),[true,false]);
 assert.equal(episodes[0].href,"https://morevnaproject.org/#episode=morevna-ep3");
 for(const [ep,lang,url,count] of [[episodes[0],"sub",config.titles[0].episodes[0].sources[0].url,2],[episodes[0],"dub",config.titles[0].episodes[0].sources[1].url,0],[episodes[1],"softsub",config.titles[0].episodes[1].sources[0].url,2]]){
  const media=await g.extractStreamUrl(ep.href,lang,true);
  assert.equal(media.url,url);assert.equal(media.streamType,"mp4");assert.equal(media.isLive,false);assert.deepEqual(media.headers,{});assert.equal(media.subtitles.length,count);
  for(const t of media.subtitles){assert.equal(t.kind,"subtitles");assert.match(t.lang,/^[a-z]{2}$/);assert.deepEqual(t.headers,{});}
 }
 await assert.rejects(g.extractStreamUrl(episodes[1].href,"dub"),/unavailable/);
 await assert.rejects(g.extractStreamUrl("https://unknown.invalid/media.mp4","sub"),/Unknown/);
 await assert.rejects(g.extractStreamUrl(rows[0].href,"sub"),/Select an episode/);
 await assert.rejects(g.extractDetails("no-such-title"),/Unknown/);
});
test("Morevna rejects media outside reviewed origins",()=>{
 const c=structuredClone(config);c.titles[0].episodes[0].sources[0].url="https://invalid.example/file.mp4";
 assert.throws(()=>boot(c),/Invalid episode/);
});
