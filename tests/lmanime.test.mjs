import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const origin = 'https://lmanime.com';
const ref = origin+'/sample-title/';
const poster = origin+'/wp-content/uploads/2026/01/example.jpg';
const source = readFileSync(new URL('../sources/lmanime/index.js',import.meta.url),'utf8');
function install(transport) { const ctx=vm.createContext({fetchv2:transport}); vm.runInContext(source,ctx); return ctx; }
const response = (html,extra={})=>({ok:true,status:200,text:async()=>html,...extra});
function card(href=ref,title='Example &amp; Story',img=poster) { return `<article class="bs" itemscope itemtype="http://schema.org/CreativeWork"><div class="bsx"><a href="${href}" itemprop="url"><img src="${img}"><div class="tt"><h2 itemprop="headline">${title}</h2></div></a></div></article>`; }
const detail = `<meta property="og:image" content="${poster}"><h1 class="entry-title" itemprop="name">Example &#8217; Story</h1><div class="spe"><span><b>Status:</b> Ongoing</span><span><b>Country:</b> <a>China</a></span></div><div class="genxed"><a>Fantasy</a><a>Adventure</a></div>`;
test('search uses the public form, validates references, decodes entities, deduplicates',async()=>{
 let calls=[];const a=install(async (url,headers,method,body,options)=>{calls.push(url);assert.equal(method,'GET');assert.equal(options.followRedirects,false);return response(card()+card()+card('https://other.invalid/sample-title/')+card(origin+'/the-land-of-miracles/')+card(origin+'/wp-admin/')+card(origin+'/sample2/','Other','https://other.invalid/p.png'));});
 let r=await a.searchResults('Example & Story');assert.equal(r.length,2);assert.equal(r[0].title,'Example & Story');assert.equal(r[0].image,poster);assert.equal(r[1].image,'');assert.deepEqual(calls,[origin+'/?s=Example%20%26%20Story']);assert.equal((await a.searchResults('')).length,0);
});
test('discovery deduplicates concurrent requests and caches',async()=>{let calls=0;let a=install(async()=>{calls++;return response(card());});let r=await Promise.all([a.discoveryHome(),a.discoveryHome(),a.discoveryHome()]);assert.equal(r[0].sections[0].items[0].href,ref);assert.equal(calls,1);await a.discoveryHome();assert.equal(calls,1);});
test('details expose public genres and metadata without episode or playback calls',async()=>{let calls=[];let a=install(async url=>{calls.push(url);return response(detail);});let r=await a.extractDetails(ref);assert.equal(r.title,'Example ’ Story');assert.equal(r.image,poster);assert.equal(r.genres.join(','),'Fantasy,Adventure');assert.match(r.description,/Status: Ongoing/);assert.match(r.description,/Country: China/);await assert.rejects(a.extractDetails(origin+'/the-land-of-miracles/'),/Unknown/);await assert.rejects(a.extractDetails('https://other.invalid/sample-title/'),/Unknown/);await assert.rejects(a.extractEpisodes(ref),/not qualified/);await assert.rejects(a.extractStreamUrl(ref),/no qualified/);assert.deepEqual(calls,[ref,ref]);});
test('empty results, challenge, transport failure, redirect and oversized body are explicit',async()=>{assert.equal((await install(async()=>response('<h1>Nothing found</h1>')).searchResults('x')).length,0);await assert.rejects(install(async()=>response('<title>Just a moment</title>')).searchResults('x'),/verification/);await assert.rejects(install(async()=>response('',{ok:false,status:503})).searchResults('x'),/503/);await assert.rejects(install(async()=>response(card(),{finalUrlKnown:true,finalUrl:'https://other.invalid/'})).searchResults('x'),/unavailable/);await assert.rejects(install(async()=>response('x'.repeat(2097153))).searchResults('x'),/exceeds/);});
