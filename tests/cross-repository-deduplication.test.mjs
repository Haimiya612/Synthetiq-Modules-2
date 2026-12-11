// Pinned cross-repository gate. Refresh the registry before each provider release.
// This does not discover unknown aliases or verify media playback.
import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
const read=path=>JSON.parse(readFileSync(new URL("../"+path,import.meta.url),"utf8"));
const registry=read("catalog/cross-repository-deduplication.json");
const local=read("catalog/local-modules.json").modules;
const published=read("repository.json").modules;
function validateProviderSeparation(entries, registry, published) {
  const issues=[], normalized=value=>typeof value==="string"?value.toLowerCase().replace(/[^a-z0-9]/g,""):"";
  const fields=["moduleId","moduleFamilyId","moduleIdentity","moduleIdentityNumber","sha256"], upstream=registry.upstream.modules;
  const legacy=new Map(registry.local.modules.map(m=>[m.moduleId,m.name])), reserved=new Map();
  function reserve(name,reason){for(const part of name.split(/\s*\/\s*/)){const key=normalized(part);if(key)reserved.set(key,reason);}}
  for(const m of upstream)reserve(m.name,"upstream "+m.moduleId);
  for(const m of registry.excludedProviderMatches)reserve(m.provider,"excluded "+m.upstreamModuleId);
  for(const m of registry.possibleOverlapHold)reserve(m.provider,"hold "+m.upstreamModuleId);
  for(const m of registry.groupedListingReview)reserve(m.provider,"hold grouped with "+m.relatedExcludedProvider);
  const localFields=new Map(),localNames=new Map();
  for(const m of entries){
    const owner=m.moduleId;
    for(const key of fields){
      const value=key==="sha256"?published.find(x=>x.moduleId===owner&&x.version===m.version)?.sha256:m[key];
      if(value===undefined||value===null||value==="")continue;
      if(upstream.some(x=>x[key]===value))issues.push(owner+": upstream "+key+" collision");
      const fingerprint=key+":"+value;
      if(localFields.has(fingerprint))issues.push(owner+": local "+key+" collision");
      localFields.set(fingerprint,owner);
    }
    const meta=m.presentation?.provider, grandfathered=legacy.get(owner)===m.name;
    if(!grandfathered){
      if(!meta||typeof meta.canonicalName!=="string"||!normalized(meta.canonicalName)||!Array.isArray(meta.aliases)||meta.aliases.some(x=>typeof x!=="string"||!normalized(x))||!registry.scope.includes(meta.category)||!Array.isArray(meta.origins)||!meta.origins.length||meta.origins.some(x=>typeof x!=="string"||!/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(x))||typeof meta.reviewReference!=="string"||!meta.reviewReference.trim())issues.push(owner+": new provider requires canonical name, aliases, HTTPS origins, in-scope category and review reference");
    }
    const names=[m.name,...(typeof meta?.canonicalName==="string"?[meta.canonicalName]:[]),...(Array.isArray(meta?.aliases)?meta.aliases:[])];
    for(const name of new Set(names.map(normalized).filter(Boolean))){
      if(reserved.has(name))issues.push(owner+": provider overlap ("+reserved.get(name)+")");
      if(localNames.has(name)&&localNames.get(name)!==owner)issues.push(owner+": local provider-name overlap");
      localNames.set(name,owner);
    }
    if(Array.isArray(meta?.origins))for(const origin of new Set(meta.origins)){
      const key="origin:"+origin;
      if(localFields.has(key)&&localFields.get(key)!==owner)issues.push(owner+": local provider-origin overlap");
      localFields.set(key,owner);
    }
  }
  return issues;
}
function cases(registry,local,published){
  const fresh=(id,name,provider)=>({moduleId:id,name,moduleFamilyId:id,moduleIdentity:"NEW-"+id,moduleIdentityNumber:990001,version:"0.1.0",presentation:{provider:{canonicalName:provider,aliases:[],origins:["https://partner.example.invalid"],category:"Anime Streaming",reviewReference:"synthetic test only"}}});
  const candidate=fresh("test-new","Independent Provider","Independent Provider");
  return [
    ["existing catalogue remains compatible",validateProviderSeparation(local,registry,published).length===0],
    ["unrelated reviewed provider accepted",validateProviderSeparation([...local,candidate],registry,published).length===0],
    ["upstream identity collision rejected",validateProviderSeparation([...local,{...candidate,moduleIdentity:registry.upstream.modules[0].moduleIdentity}],registry,published).some(s=>s.includes("upstream moduleIdentity collision"))],
    ["confirmed provider alias rejected",validateProviderSeparation([...local,{...candidate,presentation:{provider:{...candidate.presentation.provider,aliases:["Streaming Unity"]}}}],registry,published).some(s=>s.includes("provider overlap"))],
    ["ambiguous alias held",validateProviderSeparation([...local,fresh("test-koto","Independent Brand","Anisuge")],registry,published).some(s=>s.includes("provider overlap (hold"))],
    ["grouped listing held",validateProviderSeparation([...local,fresh("test-racz","Independent Brand","Racz")],registry,published).some(s=>s.includes("provider overlap (hold grouped"))],
    ["missing provider review rejected",validateProviderSeparation([...local,{...candidate,presentation:{}}],registry,published).some(s=>s.includes("requires canonical name"))],
    ["local duplicate provider rejected",validateProviderSeparation([...local,{...candidate,name:local[0].name}],registry,published).some(s=>s.includes("local provider-name overlap"))],
    ["out-of-scope category rejected",validateProviderSeparation([...local,{...candidate,presentation:{provider:{...candidate.presentation.provider,category:"Cartoon Streaming"}}}],registry,published).some(s=>s.includes("requires canonical name"))],
    ["new package digest collision rejected",validateProviderSeparation([...local,candidate],registry,[...published,{moduleId:candidate.moduleId,version:candidate.version,sha256:registry.upstream.modules[0].sha256}]).some(s=>s.includes("upstream sha256 collision"))]
  ];
}
for(const [name,ok] of cases(registry,local,published))test("cross-repository: "+name,()=>assert.equal(ok,true));
