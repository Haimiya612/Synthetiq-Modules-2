import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createContext,runInContext} from 'node:vm';
import {buildRecovery,manifest} from '../scripts/build-reanime-recovery.mjs';
const dir=await mkdtemp(join(tmpdir(),'reanime-qa-'));
after(()=>rm(dir,{recursive:true,force:true}));
const zip=join(dir,'test.zip');await buildRecovery(zip);
const files=execFileSync('unzip',['-Z1',zip],{encoding:'utf8'}).trim().split('\n');
const source=execFileSync('unzip',['-p',zip,'reanime-v1/index.js'],{encoding:'utf8'});
let calls=0;
function context(){
 const c=createContext({fetchv2(){calls++;return new Promise(()=>{});},fetch(){calls++;throw Error('Network forbidden');}});
 runInContext(source,c);return c;
}
const deadline=async work=>{let timer;try{return await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Handler stalled')),200);})]);}finally{clearTimeout(timer);}};
test('V4 immutable package and stable module identity',async()=>{
 assert.deepEqual(files,['reanime-v1/module.json','reanime-v1/index.js']);
 const m=JSON.parse(execFileSync('unzip',['-p',zip,files[0]],{encoding:'utf8'}));
 assert.deepEqual(m,manifest);assert.equal(m.moduleVersion,'0.1.0-beta.4');assert.equal(m.moduleIdentityNumber,985732);assert.equal(m.config.capabilities.discovery_v1,true);
 await assert.rejects(buildRecovery(zip),/EEXIST/);
});
test('all handlers settle without native request or timer capability',async()=>{
 const c=context();assert.equal(runInContext('typeof setTimeout',c),'undefined');
 const home=await deadline(c.discoveryHome());const card=home.sections[0].items[0];
 assert.match(card.title,/temporarily paused/);
 assert.equal((await deadline(c.discoveryFeed('runtime-qa',1))).items.length,1);
 assert.equal((await deadline(c.discoveryFeed('runtime-qa',2))).items.length,0);
 assert.match((await deadline(c.extractDetails(card.href))).description,/makes no provider requests/);
 assert.equal((await deadline(c.extractEpisodes(card.href))).length,0);
 await assert.rejects(deadline(c.extractStreamUrl(card.href,'sub')),/temporarily unavailable/);
 assert.equal(calls,0);
});
test('ordinary global searches are empty and never contact provider',async()=>{
 const c=context();const results=await deadline(Promise.all(Array.from({length:50},()=>c.searchResults('the cold sato'))));
 assert.ok(results.every(x=>x.length===0));
 assert.equal((await deadline(c.searchResults('runtime qa'))).length,1);
 assert.equal((await deadline(c.searchResults(' ReAnime Status '))).length,1);
 assert.equal(calls,0);
});
test('stale saved references, invalid feed and rapid repeated discovery do not hang',async()=>{
 const c=context();await assert.rejects(deadline(c.extractDetails('https://www.re-anime.live/details/old')), /temporarily unavailable/);
 await assert.rejects(deadline(c.discoveryFeed('new',1)),/Invalid/);
 await assert.rejects(deadline(c.discoveryFeed('runtime-qa',0)),/Invalid/);
 assert.equal((await deadline(Promise.all(Array.from({length:50},()=>c.discoveryHome())))).length,50);
 assert.equal((await deadline(c.extractEpisodes('stale'))).length,0);assert.equal(calls,0);
});
