import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const paths=["reanime-cz-runtime.mjs","reanime-cz-quality.mjs","reanime-cz-artwork.mjs","reanime-cz-scheduling.mjs"];
const parts=paths.map(p=>readFileSync(new URL('../src/anime/'+p,import.meta.url),'utf8'));
const end='\n})();\n';
if(!parts[0].endsWith(end))throw Error('Baseline changed');
const src=parts[0].slice(0,-end.length)+'\n'+parts.slice(1).join('\n')+end;
const init=f=>{const c=vm.createContext({fetchv2:f});vm.runInContext(src,c);return c;};
const base='https://reanime.cz';
const card=i=>'<a href="/anime/item-'+i+'"><h3>Item '+i+'</h3></a>';
const page=(n,rows=n)=>'<main><h2>Results</h2><span>'+n+'</span> results found'+Array.from({length:rows},(_,i)=>card(i)).join('')+'</main>';
const ok=h=>({ok:true,status:200,bodyBytes:h.length,text:async()=>h});
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
const eq=(a,b)=>{if(a!==b)throw Error('Expected '+b+', got '+a);};
async function run(init){
 const tests=[];
 async function check(name,fn){await fn();tests.push(name);}
 await check('all 140 unique results from a single response',async()=>{const h=init(async()=>ok(page(140)));eq((await h.searchResults('item')).length,140);});
 await check('partial provider response does not fabricate results or pages',async()=>{let count=0;const h=init(async()=>{count++;return ok(page(400,36));});eq((await h.searchResults('item')).length,36);eq(count,1);});
 await check('same URL coalesces, distinct URL serializes',async()=>{let active=0,peak=0,calls=0;const gate=deferred();const h=init(async()=>{calls++;active++;peak=Math.max(peak,active);if(calls===1)await gate.promise;active--;return ok(page(1));});const a=h.searchResults('a'),b=h.searchResults('a'),c=h.searchResults('c');await Promise.resolve();eq(calls,1);gate.resolve();await Promise.all([a,b,c]);eq(calls,2);eq(peak,1);});
 await check('failed request does not poison subsequent search',async()=>{let count=0;const h=init(async()=>++count===1?{ok:false,status:503}:ok(page(1)));const [a,b]=await Promise.all([h.searchResults('a'),h.searchResults('b')]);eq(a[0].title,'Re:ANIME — HTTP');eq(b[0].title,'Item 0');});
 await check('bounded overflow and recovery',async()=>{const gate=deferred();let count=0;const h=init(async()=>{if(++count===1)await gate.promise;return ok(page(1));});const a=h.searchResults('a'),b=h.searchResults('b'),c=h.searchResults('c');const d=await h.searchResults('d');eq(d[0].title,'Re:ANIME — BUSY');gate.resolve();await Promise.all([a,b,c]);eq((await h.searchResults('d'))[0].title,'Item 0');eq(count,4);});
 await check('invalid count and empty result semantics retained',async()=>{let calls=0;const h=init(async()=>ok(++calls===1?page(0,1):page(0)));eq((await h.searchResults('a'))[0].title,'Re:ANIME — SEARCH_SCHEMA');eq((await h.searchResults('b')).length,0);});
 await check('native playback remains fail closed without provider media route',async()=>{let calls=0;const h=init(async()=>{calls++;return ok(page(0));});eq((await h.extractEpisodes(base+'/anime/item-1')).length,0);let failed=false;try{await h.extractStreamUrl(base+'/anime/item-1');}catch(e){failed=/not available/.test(e.message);}eq(failed,true);eq(calls,0);});
 return tests;
}

test('candidate search completeness and scheduling',async()=>{await run(init);});
