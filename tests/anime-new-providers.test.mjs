import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const read=async p=>JSON.parse(await readFile(new URL("../"+p,import.meta.url),"utf8"));
test("new anime scope excludes Modules 1 identities and preserves historical focus",async()=>{
 const [plan,anime,experimental,original,old,pub]=await Promise.all(["catalog/anime-new-providers.json","catalog/anime-streaming.json","experimental.json","catalog/provider-candidates.json","catalog/anime-focus.json","repository.json"].map(read));
 assert.equal(plan.status,"active");assert.equal(old.status,"retired-existing-upstream-modules");
 assert.equal(plan.unmatchedCount,59);assert.deepEqual(plan.unmatchedByType,{anime:52,donghua:7});
 assert.equal(plan.decisions.length,70);assert.equal(plan.counts["excluded-existing-modules-1"],5);
 assert.equal(plan.counts["hold-possible-upstream-overlap"]??0,0);assert.equal(plan.counts["excluded-discovery-only"],5);
 assert.equal(plan.firstBatch.length,7);
 for(const id of plan.firstBatch){const row=anime.providers.find(p=>p.id===id);assert.ok(["no-match-in-reviewed-indexes","related-reference-only"].includes(row.upstreamReview.classification));assert.equal(row.developmentTrack.state,"priority-new-provider");assert.equal(row.enabled,false);}
 for(const row of anime.providers.filter(p=>p.upstreamReview.classification==="upstream-name-match"))assert.equal(row.developmentTrack.state,"excluded-existing-modules-1");
 for(const m of pub.modules)assert.ok(!plan.modules1.allModuleIds.includes(m.moduleId));
 assert.deepEqual(experimental.animeCandidates,anime.providers);assert.deepEqual(experimental.modules,pub.modules);
 assert.equal(original.roadmap.animeStreaming.developmentPolicy,"new-providers-only");
});
