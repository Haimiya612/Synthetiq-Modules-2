import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createContext,runInContext} from 'node:vm';
import {buildReanimeMetadata,manifest} from '../scripts/build-reanime-metadata.mjs';
const origin=manifest.config.baseUrl,ref=origin+'/details/original',watch=origin+'/watch/original-episode-3',poster=origin+'/public/uploads/animes/posters/original.webp';
const card=`<a href="${ref}"><img src="${poster}" alt="Original"></a>`;
const home=`<main><h2>New on Site</h2>${card}</main>`;
const search=`<main><span id="results-count">1</span><div id="results-area">${card}</div></main>`;
const details=(link=watch)=>`<main><img alt="Original" src="${poster}"><h1 data-en-title="Original">Original</h1><p class="leading-6">Original story.</p><a href="${link}">Watch Now</a></main>`;
const listing='<main><div data-episodes-container=""><div data-ep-item="" data-ep-number="3" data-ep-title="Episode 3" data-has-sub="1" data-has-dub="1" data-ep-future="0"></div></div></main>';
async function runtime(t, overrides={}){
 const dir=await mkdtemp(join(tmpdir(),'reanime-qa-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const archive=join(dir,'test.zip');await buildReanimeMetadata(archive);
 const entries=execFileSync('unzip',['-Z1',archive],{encoding:'utf8'}).trim().split('\n');assert.deepEqual(entries,[manifest.id+'/module.json',manifest.id+'/index.js']);
 const m=JSON.parse(execFileSync('unzip',['-p',archive,entries[0]],{encoding:'utf8'}));assert.deepEqual(m,manifest);
 const requests=[];const docs={[origin+'/']:home,[origin+'/search?q=original']:search,[ref]:details(),[watch]:listing,...overrides};
 const c=createContext({fetchv2:async(url)=>{requests.push(url);if(docs[url]&&typeof docs[url]==='object')return docs[url];return {ok:typeof docs[url]==='string',status:typeof docs[url]==='string'?200:404,text:async()=>docs[url]};}});
 assert.equal(runInContext('typeof URL',c),'undefined');runInContext(execFileSync('unzip',['-p',archive,entries[1]],{encoding:'utf8'}),c);
 return {c,requests};
}
test('standalone V4 package: search, discovery, title, observed episode metadata',async t=>{
 const {c}=await runtime(t);assert.equal((await c.searchResults('original'))[0].id,ref);assert.equal((await c.discoveryHome()).sections[0].items[0].id,ref);assert.equal((await c.discoveryFeed('new',1)).items[0].id,ref);assert.match((await c.extractDetails(ref)).description,/METADATA BETA/);
 const [ep]=await c.extractEpisodes(ref);assert.equal(ep.number,3);assert.equal(ep.href,ref+'#metadata-episode-3');assert.equal(ep.subAvailable,false);assert.equal(ep.dubAvailable,false);
 await assert.rejects(c.extractStreamUrl(ep.href,'sub'),/native playback is not implemented/);
});
test('episode handler rejects unrelated links and performs no guessed request',async t=>{
 const {c,requests}=await runtime(t,{[ref]:details(origin+'/watch/unrelated-episode-3')});await assert.rejects(c.extractEpisodes(ref),/No unambiguous/);assert.deepEqual(requests,[ref]);await assert.rejects(c.extractEpisodes('https://other.invalid/details/original'),/Unknown/);assert.deepEqual(requests,[ref]);
});
test('unavailable listing fails explicitly',async t=>{
 const {c}=await runtime(t,{[watch]:null});await assert.rejects(c.extractEpisodes(ref),/Metadata HTTP 404/);
});

test('home failure exposes diagnostic card, not fake catalogue; search remains independent',async t=>{
 const {c}=await runtime(t,{[origin+'/']:{ok:false,status:403,bodyBytes:42,contentType:'text/html',text:async()=>{throw Error('must not read');}}});
 const h=await c.discoveryHome();assert.equal(h.sections[0].id,'runtime-qa');assert.match(h.sections[0].title,/unavailable/);
 const q=h.sections[0].items[0];assert.match((await c.extractDetails(q.href)).description,/home: HTTP_403/);
 assert.equal((await c.searchResults('original'))[0].id,ref);
 assert.match((await c.extractDetails(q.href)).description,/search: PASS/);
 assert.equal((await c.extractEpisodes(q.href)).length,0);
});
test('explicit runtime qa works without transport and exposes only safe metadata',async t=>{
 const {c,requests}=await runtime(t,{[origin+'/']:{ok:true,status:200,bodyDropped:true,bodyBytes:2000001,contentType:'text/html',headers:{secret:'never-show'},text:async()=>{throw Error('secret');}}});
 const [q]=await c.searchResults('runtime qa');assert.equal(requests.length,0);assert.match((await c.extractDetails(q.href)).description,/home: NOT RUN/);
 await c.discoveryHome();const report=(await c.extractDetails(q.href)).description;assert.match(report,/BODY_DROPPED/);assert.doesNotMatch(report,/never-show|secret/);
 assert.equal((await c.discoveryFeed('runtime-qa',1)).items.length,1);assert.equal((await c.discoveryFeed('runtime-qa',2)).items.length,0);
});
test('classifies invalid HTML and independent search parser failure',async t=>{
 const {c}=await runtime(t,{[origin+'/']:'<html>shell</html>',[origin+'/search?q=original']:'<main></main>'});
 await c.discoveryHome();await assert.rejects(c.searchResults('original'),/NO_SEARCH_COUNT/);
 const [q]=await c.searchResults('runtime qa');const report=(await c.extractDetails(q.href)).description;assert.match(report,/MISSING_MAIN/);assert.match(report,/NO_SEARCH_COUNT/);
});

test('recognized access interstitial is classified and independent QA probe stops',async t=>{
 const {c,requests}=await runtime(t,{[origin+'/']:'<html><title>Just a moment...</title></html>'});
 await c.discoveryHome();const [q]=await c.searchResults('runtime qa search');
 assert.match((await c.extractDetails(q.href)).description,/ACCESS_INTERSTITIAL/);assert.deepEqual(requests,[origin+'/']);
});
test('explicit independent QA search returns a report even when no main is present',async t=>{
 const {c,requests}=await runtime(t,{[origin+'/search?q=the%20cold%20sato']:'<html>loading</html>'});
 const [q]=await c.searchResults('runtime qa search');assert.match((await c.extractDetails(q.href)).description,/search: MISSING_MAIN/);
 assert.deepEqual(requests,[origin+'/search?q=the%20cold%20sato']);
});
