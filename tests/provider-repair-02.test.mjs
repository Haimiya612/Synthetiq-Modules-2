import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const runtime=(slug,transport)=>{const s=vm.createContext({fetchv2:transport});vm.runInContext(readFileSync(new URL("../sources/"+slug+"/index.js",import.meta.url),"utf8"),s);return s;};
const res=(body,url)=>({ok:true,status:200,finalUrlKnown:true,finalUrl:url,text:async()=>body});
test("animeTVplus migrated search, artwork, legacy reference and verified details",async()=>{
 const title="https://animetvplus.com/anime/test-123",poster="https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/test.jpg",calls=[];
 const card='<a href="'+title+'"><div><img src="'+poster+'" alt="Test &amp; Story"></div></a>';
 const a=runtime("animetvplus",async u=>{calls.push(u);return res(u===title?'<script type="application/ld+json">'+JSON.stringify({"@type":"TVSeries",url:title,name:"Test &amp; Story",image:poster,numberOfEpisodes:4,genre:["Drama"]})+"</script>":card,u);});
 assert.equal((await a.searchResults("Test & Story"))[0].image,poster);
 assert.equal(calls[0],"https://animetvplus.com/search?q=Test%20%26%20Story");
 assert.equal((await a.extractDetails(title.replace(".com",".xyz"))).episodeCount,4);
 assert.equal((await a.discoveryHome()).sections[0].items.length,1);
 await assert.rejects(a.extractDetails("https://elsewhere.test/anime/test-123"));
 await assert.rejects(a.extractStreamUrl(title));
});
test("Movy extracts only displayed episode records, retaining season and deduplication",async()=>{
 const href="https://www.movy.sx/tv/123",h='<div id="episodes-section"><span>Season 2</span><h3>Third &amp; final</h3><p>Episode 3 · 10 min</p><h3>First</h3><p>Episode 1</p><h3>Duplicate</h3><p>Episode 1</p></div>';
 const m=runtime("movy",async u=>res(h,u));const rows=await m.extractEpisodes(href);
 assert.equal(rows.length,2);assert.equal(rows[0].number,1);assert.equal(rows[1].title,"Third & final");assert.equal(rows[1].season,2);assert.ok(rows.every(x=>x.metadataOnly));await assert.rejects(m.extractStreamUrl(href));
});
test("AnimeXin does not renumber explicit season 7 to season 1",async()=>{
 const href="https://animexin.dev/anime/test-title/",h='<h1>Test Season 7</h1><div class="eplister"><ul><li><div class="epl-num">2</div><div class="epl-title">Episode 2</div></li></ul></div>';
 const x=runtime("animexin",async u=>res(h,u));assert.equal((await x.extractEpisodes(href))[0].season,7);await assert.rejects(x.extractStreamUrl(href));
});
