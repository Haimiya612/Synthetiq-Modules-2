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
 const c=createContext({fetchv2:async(url)=>{requests.push(url);return {ok:typeof docs[url]==='string',status:typeof docs[url]==='string'?200:404,text:async()=>docs[url]};}});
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
