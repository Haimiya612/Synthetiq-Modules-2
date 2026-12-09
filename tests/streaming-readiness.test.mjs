import test from "node:test";
import assert from "node:assert/strict";
import {evaluateReadiness,inspectStreamResult,REQUIRED_CHECKS} from "../scripts/streaming-readiness.mjs";
const hash="a".repeat(64),id="fixture",version="0.1.0",index={bundle:{version:1},modules:[{moduleId:id,name:"Fixture",version,sha256:hash}]};
function record(){return {moduleId:id,version,sha256:hash,checks:Object.fromEntries(REQUIRED_CHECKS.map(k=>[k,{status:"PASS",evidence:"synthetic test fixture"}])),samples:[1,2,3].map(n=>({titleId:"sample-"+n,status:"PASS",mediaDecoded:true,nativePlayed:true,evidence:"synthetic test fixture",fresh:n===1,ownerReported:n===2}))};}
const run=(e,actual=hash)=>evaluateReadiness(index,{modules:[e]},{[id]:actual}).modules[0];
test("metadata-only result never qualifies as stream",()=>assert.equal(inspectStreamResult({metadataOnly:true,url:"https://example.test/video.mp4",streamType:"mp4"}),"metadata_only"));
test("scalar, error, bad URL and unrecognized format are rejected",()=>{assert.equal(inspectStreamResult("https://example.test/video.mp4"),"invalid_response_shape");assert.equal(inspectStreamResult({error:"failed"}),"resolver_error");assert.equal(inspectStreamResult({url:"file:///video.mp4",streamType:"mp4"}),"invalid_media_url");assert.equal(inspectStreamResult({url:"https://example.test/video",streamType:"auto"}),"unknown_media_type");});
test("HTTPS stream shape alone is not proof of playability",()=>assert.equal(inspectStreamResult({url:"https://example.test/video",streamType:"hls"}),"SHAPE_ONLY"));
test("complete synthetic record is review ready only",()=>assert.equal(run(record()).status,"REVIEW READY"));
test("stale version or package hash cannot pass",()=>{let e=record();e.version="old";assert.equal(run(e).status,"NOT READY");assert.ok(run(record(),"b".repeat(64)).gaps.includes("package_bytes_not_verified"));});
test("metadata pass does not override blocked playback",()=>{let e=record();e.checks.nativeResolution={status:"BLOCKED",evidence:"unavailable"};assert.equal(run(e).status,"BLOCKED");});
test("missing proof or native runtime prevents readiness",()=>{let e=record();delete e.checks.currentAppRuntime;e.checks.mediaBytes.evidence="";assert.ok(run(e).gaps.includes("currentAppRuntime"));assert.ok(run(e).gaps.includes("mediaBytes"));});
test("duplicate title IDs and missing fresh or owner sample cannot pass",()=>{let e=record();e.samples.forEach(s=>{s.titleId="same";s.fresh=false;s.ownerReported=false;});const g=run(e).gaps;for(const k of ["three_distinct_playback_samples","fresh_playback_sample","owner_reported_playback_sample"])assert.ok(g.includes(k));});
test("unknown, duplicate or missing evidence identities are rejected or nonready",()=>{assert.throws(()=>evaluateReadiness(index,{modules:[record(),record()]}));assert.throws(()=>evaluateReadiness(index,{modules:[{...record(),moduleId:"retired"}]}));assert.equal(evaluateReadiness(index,{modules:[]},{[id]:hash}).reviewReady,0);});
