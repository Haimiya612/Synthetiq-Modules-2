// Offline readiness review. Does not resolve streams or certify playback.
export const REQUIRED_CHECKS = Object.freeze([
  "liveSearch", "artwork", "titleDetails", "episodeOrMovieEntries",
  "nativeResolution", "mediaBytes", "segmentOrFileDecode", "qualityLabels",
  "audioAndSubtitles", "errorHandling", "bridgePayloadBudget",
  "freshContent", "unitSuite", "olderAppRuntime", "currentAppRuntime"
]);
const statuses = new Set(["PASS","FAIL","BLOCKED","NOT TESTED"]);
const sha = v => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const proof = v => typeof v === "string" && v.trim().length > 0;
const object = v => !!v && typeof v === "object" && !Array.isArray(v);
export function inspectStreamResult(value) {
  if (!object(value)) return "invalid_response_shape";
  if (value.metadataOnly === true) return "metadata_only";
  if (value.error || value.success === false) return "resolver_error";
  if (typeof value.url !== "string") return "missing_media_url";
  // Conservative shape check only; not a URL authorization or network safety check.
  if (!/^https:\/\/[a-z0-9.-]+(?::[0-9]{1,5})?\/[^\s\\#]*$/i.test(value.url)) return "invalid_media_url";
  if (!["hls","mp4","ts"].includes(value.streamType)) return "unknown_media_type";
  return "SHAPE_ONLY";
}
export function evaluateReadiness(index, evidence, actualHashes = {}) {
  if (!object(index) || !Array.isArray(index.modules) || !index.modules.length ||
      !object(evidence) || !Array.isArray(evidence.modules)) throw Error("Invalid readiness inputs");
  const byId = new Map(), indexIds = new Set();
  for (const e of evidence.modules) {
    if (!object(e) || !proof(e.moduleId) || byId.has(e.moduleId)) throw Error("Invalid or duplicate evidence identity");
    byId.set(e.moduleId,e);
  }
  const modules = index.modules.map(m => {
    if (!object(m) || !proof(m.moduleId) || indexIds.has(m.moduleId) || !sha(m.sha256)) throw Error("Invalid index identity or hash");
    indexIds.add(m.moduleId);
    const e=byId.get(m.moduleId), gaps=[];
    const validEvidence = !!e && e.version === m.version && e.sha256 === m.sha256;
    if (!validEvidence) gaps.push("missing_or_stale_evidence");
    if (actualHashes[m.moduleId] !== m.sha256) gaps.push("package_bytes_not_verified");
    const checks=object(e?.checks)?e.checks:{};
    const results=Object.fromEntries(REQUIRED_CHECKS.map(key => {
      const row=validEvidence?checks[key]:undefined;
      const status=statuses.has(row?.status)?row.status:"NOT TESTED";
      if(status!=="PASS" || !proof(row?.evidence)) gaps.push(key);
      return [key,status==="PASS"&&!proof(row?.evidence)?"NOT TESTED":status];
    }));
    const samples=validEvidence&&Array.isArray(e.samples)?e.samples:[];
    const passing=samples.filter(s=>object(s)&&proof(s.titleId)&&s.status==="PASS"&&
      s.mediaDecoded===true&&s.nativePlayed===true&&proof(s.evidence));
    if(new Set(passing.map(s=>s.titleId)).size<3)gaps.push("three_distinct_playback_samples");
    if(!passing.some(s=>s.fresh===true))gaps.push("fresh_playback_sample");
    if(!passing.some(s=>s.ownerReported===true))gaps.push("owner_reported_playback_sample");
    const blocked=Object.values(results).some(s=>s==="BLOCKED"||s==="FAIL");
    return {moduleId:m.moduleId,name:m.name,version:m.version,status:gaps.length?(blocked?"BLOCKED":"NOT READY"):"REVIEW READY",checks:results,gaps};
  });
  const unknown=[...byId.keys()].filter(id=>!indexIds.has(id));
  if(unknown.length)throw Error("Evidence contains modules outside active index: "+unknown.join(", "));
  return {bundle:index.bundle?.version,reviewReady:modules.filter(m=>m.status==="REVIEW READY").length,total:modules.length,modules,
    note:"Review readiness requires separately inspected evidence. This offline gate does not certify playback, signatures, or native installation."};
}
