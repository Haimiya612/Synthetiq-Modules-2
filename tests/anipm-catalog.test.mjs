import {test} from "node:test";
import assert from "node:assert/strict";
import {createAniPmCatalog} from "../src/anime/anipm-catalog.mjs";
const row={anilistId:123,title:"Fixture Anime",format:"TV",adult:false,rating:"PG-13",genres:["Adventure"],episodes:{total:3,sub:3,dub:1},embed:"https://example.invalid/never-export"};
const episodeList=[{number:3,available:{sub:true,dub:false}},{number:1,title:"First",available:{sub:true,dub:true,subHard:true}},{number:1,available:{sub:true}},{number:2,available:{sub:false,dub:false}},{number:4.5,available:{dub:true}},{number:-1,available:{sub:true}}];
test("search and home exclude adult, missing ratings, invalid rows, duplicates and never export embeds",async()=>{
 const urls=[];
 const client=createAniPmCatalog(async u=>{urls.push(u);return {data:[row,row,{...row,anilistId:124,adult:true},{...row,anilistId:125,rating:null},{...row,anilistId:126,genres:["Ecchi"]},{...row,anilistId:127,adult:undefined}]};});
 const result=await client.search("test & query");
 assert.equal(result.length,1);assert.equal(result[0].metadataOnly,true);assert.ok(!("embed" in result[0]));assert.ok(!("href" in result[0]));
 assert.ok(urls[0].includes("q=test%20%26%20query&limit=25&adult=0"));
 assert.equal((await client.home()).length,1);assert.match(urls[1],/\/top\?range=week&limit=25&adult=0$/);
 assert.deepEqual(await client.search("x"),[]);
});
test("series validates identity and keeps actual episode numbers and explicit availability",async()=>{
 const client=createAniPmCatalog(async()=>({data:{...row,episodeList}}));
 const value=await client.series("anipm:123");
 assert.deepEqual(value.episodes.map(e=>e.number),[1,3,4.5]);
 assert.deepEqual(value.episodes[0].providerReportedAvailability,{sub:true,dub:true,subHard:true,dubHard:false});
 assert.ok(value.episodes.every(e=>e.metadataOnly&&!Object.hasOwn(e,"href")));
 await assert.rejects(client.series(456),/unavailable/);
 await assert.rejects(client.series("https://example.invalid"),/Invalid/);
});
test("requests coalesce and expire; errors recover",async()=>{
 let time=100,calls=0,fail=true;
 const client=createAniPmCatalog(async()=>{calls++;if(fail)throw Error("503");return {data:{...row,episodeList}};},{now:()=>time,ttlMs:100});
 await assert.rejects(client.series(123),/503/);fail=false;
 await Promise.all([client.series(123),client.details(123),client.episodeList(123)]);
 assert.equal(calls,2);await client.series(123);assert.equal(calls,2);
 time+=101;await client.series(123);assert.equal(calls,3);
});
test("transport concurrency is capped at two",async()=>{
 let active=0,peak=0;const resolvers=[];
 const client=createAniPmCatalog(async url=>{active++;peak=Math.max(peak,active);await new Promise(r=>resolvers.push(r));active--;return {data:{...row,anilistId:Number(url.match(/\/series\/(\d+)/)[1]),episodeList}};});
 const all=Promise.all([client.series(123),client.series(124),client.series(125)]);
 await new Promise(r=>setImmediate(r));assert.equal(peak,2);assert.equal(resolvers.length,2);
 resolvers.shift()();await new Promise(r=>setImmediate(r));assert.equal(resolvers.length,2);
 resolvers.splice(0).forEach(r=>r());await all;assert.equal(peak,2);
});
test("malformed and rejected upstream responses fail closed",async()=>{
 for(const data of [null,{error:{code:"fail"}},{data:{...row,adult:true,episodeList}},{data:{...row,episodeList:"invalid"}}]){
  const client=createAniPmCatalog(async()=>data);await assert.rejects(client.series(123));
 }
});
