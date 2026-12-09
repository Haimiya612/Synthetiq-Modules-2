import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import test from "node:test";
const f="https://kinoger.bar/123-example.html", d='<h1 id="news-title">Example (2024)</h1>';
function runtime(routes){const ctx=vm.createContext({fetchv2:async(url)=>({ok:routes.has(url),status:routes.has(url)?200:404,finalUrlKnown:true,finalUrl:url,text:async()=>routes.get(url)})});vm.runInContext(readFileSync(new URL("../sources/kinoger/index.js",import.meta.url),"utf8"),ctx);return ctx}
test("KinoGer movie, direct media and origin validation",async()=>{const r=new Map([[f,d+'<video><source src="/feature.m3u8"></video>']]);const c=runtime(r);assert.equal((await c.extractDetails(f)).year,2024);assert.equal((await c.extractStreamUrl(f)).streamType,"hls");r.set(f,d+'<video src="https://kinoger.bar/feature.mp4"></video>');assert.equal((await c.extractStreamUrl(f)).streamType,"mp4");r.set(f,d+'<video src="https://evil.invalid/feature.mp4"></video>');await assert.rejects(c.extractStreamUrl(f),/No supported/);await assert.rejects(c.extractDetails("https://kinoger.bar.evil.invalid/1-x.html"),/Invalid/)});
test("KinoGer exact episode identities and explicit playback failure",async()=>{const c=runtime(new Map([[f,d+'<li id="serie-1_2"></li><li id="serie-1_1"></li><li id="serie-1_2"></li>']]));const rows=await c.extractEpisodes(f);assert.equal(rows.length,2);assert.equal(rows[0].number,1);await assert.rejects(c.extractStreamUrl(rows[1].href),/Series native/)});

test("KinoGer explicit V2 package inspector handler declarations",()=>{const src=readFileSync(new URL("../sources/kinoger/index.js",import.meta.url),"utf8");for(const name of ["searchResults","discoveryHome","extractDetails","extractEpisodes","extractStreamUrl"])assert.match(src,new RegExp("globalThis\\."+name+"\\s*=\\s*async\\s+function\\s*\\("));});
