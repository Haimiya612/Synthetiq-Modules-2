import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const read=async p=>JSON.parse(await readFile(new URL("../"+p,import.meta.url),"utf8"));
test("anime-only scope preserves original inventory and separates unqualified entries",async()=>{
 const [anime,original,pub,experimental]=await Promise.all(["catalog/anime-streaming.json","catalog/provider-candidates.json","repository.json","experimental.json"].map(read));
 assert.equal(original.roadmap.activeTrack,"anime-streaming");
 assert.equal(original.roadmap.liveTV.status,"paused");
 assert.equal(original.roadmap.moviesAndSeries.status,"paused");
 assert.equal(original.providers.length,78);
 assert.equal(anime.listedGroups,anime.providers.length);
 assert.equal(new Set(anime.providers.map(x=>x.id)).size,anime.providers.length);
 for(const type of ["anime","donghua","directory","search-index"])assert.equal(anime.counts[type],anime.providers.filter(p=>p.type===type).length);
 assert.equal(anime.counts.donghua,7);
 assert.deepEqual(experimental.animeCandidates,anime.providers);
 assert.equal(experimental.animeCandidateCount,anime.providers.length);
 assert.deepEqual(experimental.modules,pub.modules);
 assert.equal(pub.enabled,true);
 assert.ok(anime.providers.every(p=>!p.enabled&&p.adapter===null&&p.nativePlayback==="not-tested"));
 assert.ok(anime.providers.filter(p=>p.type==="directory"||p.type==="search-index").every(p=>p.status==="discovery-only"));
 assert.equal(anime.providers.find(p=>p.id==="animepahe").status,"content-safety-review");
});

test("direct anime inspection covers all primary groups and 17 alternate domains without enabling adapters",async()=>{
 const anime=await read("catalog/anime-streaming.json");
 assert.equal(anime.directAudit.primaryChecked,70);
 assert.equal(anime.directAudit.alternateChecked,17);
 assert.equal(anime.directAudit.http200,87);
 assert.equal(anime.directAudit.searchEngineSkipped,true);
 assert.equal(anime.directAudit.mediaTests,0);
 const checked=anime.providers.flatMap(p=>[p.directInspection,...p.directInspection.alternates]);
 assert.equal(checked.length,87);
 assert.equal(new Set(checked.map(p=>p.url)).size,87);
 assert.ok(checked.every(p=>p.httpStatus===200&&p.method==="direct-page-fetch"&&p.mediaTest==="not-tested"&&new URL(p.url).protocol==="https:"));
 assert.ok(checked.every(p=>!["google.com","cse.google.com"].includes(new URL(p.url).hostname)));
 assert.equal(anime.providers.find(p=>p.id==="koianime").directInspection.pageKind,"sample-data");
 assert.equal(anime.providers.find(p=>p.id==="anidap").delivery,"multi-provider-site-claim");
 assert.equal(anime.providers.find(p=>p.id==="yumezone").delivery,"third-party-aggregator-site-claim");
 assert.ok(anime.providers.every(p=>p.authorization==="not-established"&&!p.enabled&&p.adapter===null));
});


test("upstream AniPM evidence is not an independent playable package or duplicate identity",async()=>{
 const [anime,experimental,pub,evidence]=await Promise.all(["catalog/anime-streaming.json","experimental.json","repository.json","catalog/anipm-verification.json"].map(read));
 const record=anime.providers.find(p=>p.id==="ani-pm");
 const upstream=record.catalogQualification.upstreamReference;
 assert.deepEqual(upstream,evidence.upstreamReference);
 assert.equal(upstream.moduleId,"anipm-v1");
 assert.equal(upstream.moduleIdentityNumber,84);
 assert.match(upstream.sha256,/^[a-f0-9]{64}$/);
 assert.equal(upstream.independent.nativePlayback,"UNVERIFIED");
 assert.equal(record.nativePlayback,"not-tested");
 assert.equal(record.enabled,false);
 assert.equal(record.adapter,null);
 assert.equal(evidence.installable,false);
 assert.ok([...pub.modules,...experimental.modules].every(p=>p.moduleId!==upstream.moduleId&&p.moduleIdentityNumber!==upstream.moduleIdentityNumber));
});


test("all anime groups have pinned upstream review decisions without publishing unqualified identities",async()=>{
 const [anime,review,pub,experimental]=await Promise.all(["catalog/anime-streaming.json","catalog/anime-upstream-review.json","repository.json","experimental.json"].map(read));
 assert.equal(review.providerCount,70);
 assert.equal(review.reviewedCatalogues.length,4);
 const counts={};const mapped=new Set();
 for(const row of anime.providers){
  const r=row.upstreamReview;assert.ok(r);counts[r.classification]=(counts[r.classification]||0)+1;
  assert.equal(r.publicationDecision,"research-only");assert.equal(r.independentNativePlayback,"UNVERIFIED");assert.equal(r.authorization,"not-established");
  for(const entry of r.references){assert.match(entry.revision,/^[a-f0-9]{40}$/);assert.match(entry.sha256,/^[a-f0-9]{64}$/);assert.ok(review.reviewedCatalogues.some(s=>s.repository===entry.repository&&s.revision===entry.revision));mapped.add(entry.moduleIdentityNumber);}
 }
 assert.deepEqual(counts,review.counts);assert.equal(counts["upstream-name-match"],5);assert.equal(counts["related-reference-only"],1);assert.equal(counts["discovery-only"],5);assert.equal(counts["no-match-in-reviewed-indexes"],59);
 assert.deepEqual(experimental.animeCandidates,anime.providers);assert.ok(pub.modules.every(m=>!mapped.has(m.moduleIdentityNumber)));
 assert.equal(review.uniquePackageReferences,review.packages.length);assert.equal(new Set(review.packages.map(p=>p.moduleId+":"+p.sha256)).size,review.packages.length);
});


test("static upstream evidence is exact-digest scoped and retains version conflicts",async()=>{
 const [anime,review]=await Promise.all(["catalog/anime-streaming.json","catalog/anime-upstream-review.json"].map(read));
 assert.equal(review.verification.officialStaticContract,"PASS");
 assert.equal(review.verification.archiveResults.length,10);
 assert.ok(review.verification.archiveResults.every(r=>r.status==="PASS"&&r.digest==="PASS"&&r.contract===4&&r.playback==="UNVERIFIED"&&review.packages.some(p=>p.moduleId===r.moduleId&&p.version===r.version&&p.sha256===r.sha256)));
 for(const row of anime.providers.filter(p=>p.upstreamReview.staticEvidence)){assert.ok(row.upstreamReview.staticEvidence.results.every(r=>review.verification.archiveResults.some(v=>v.moduleId===r.moduleId&&v.sha256===r.sha256)));assert.equal(row.upstreamReview.independentNativePlayback,"UNVERIFIED");}
 assert.equal(review.versionDigestConflicts.length,1);const conflict=review.versionDigestConflicts[0];assert.equal(conflict.moduleId,"anikoto-v4");assert.equal(new Set(conflict.variants.map(x=>x.sha256)).size,2);
});
