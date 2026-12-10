// Static checks for the five existing upstream packages; no evaluation or networking.
export function checkFocusedManifest(manifest,expected,files,source){
 const errors=[],warnings=[];
 const fail=(code)=>errors.push(code);
 const warn=(code)=>warnings.push(code);
 if(!manifest||typeof manifest!=="object"||Array.isArray(manifest))return{errors:["INVALID_MANIFEST"],warnings};
 for(const [key,value] of [["id",expected.moduleId],["moduleFamilyId",expected.moduleFamilyId],["moduleIdentity",expected.moduleIdentity],["moduleIdentityNumber",expected.moduleIdentityNumber],["moduleVersion",expected.version]]){
  if((key==="id"?(manifest.id||manifest.moduleId):manifest[key])!==value)fail("IDENTITY_"+key);
 }
 if(manifest.id&&manifest.moduleId&&manifest.id!==manifest.moduleId)fail("CONFLICTING_IDS");
 if(manifest.contractVersion!==4||manifest.contentType!=="video")fail("VIDEO_V4");
 if(!["stable","beta","nightly"].includes(manifest.releaseTrack))fail("RELEASE_TRACK");
 if(!manifest.config||manifest.config.runtime?.mode!=="local"||manifest.config.runtime?.entry!=="index.js"||manifest.scriptUrl||manifest.config?.scriptUrl)fail("LOCAL_RUNTIME");
 const caps=manifest.config?.caps||{};
 for(const [key,min,max] of [["homeMaxResults",1,120],["maxResponseBytes",16384,5242880],["timeoutMs",500,30000],["maxConcurrentRequests",1,8]])if(!Number.isInteger(caps[key])||caps[key]<min||caps[key]>max)fail("CAP_"+key);
 const flags=manifest.config?.capabilities||{};
 const discovery=flags.discovery_v1===true;
 if(discovery&&(!/globalThis\.discoveryHome\s*=/.test(source)||!/globalThis\.discoveryFeed\s*=/.test(source)))fail("DISCOVERY_EXPORTS");
 if(!discovery)warn("DISCOVERY_NOT_NEGOTIATED");
 if(!Array.isArray(files)||files.length<2||new Set(files).size!==files.length||files.some(s=>typeof s!=="string"||s.startsWith("/")||s.includes("\\")||s.split("/").includes("..")))fail("ARCHIVE_PATHS");
 else if(files.every(s=>!s.includes("/")))warn("LEGACY_FLAT_LAYOUT");
 else if(new Set(files.map(s=>s.split("/")[0])).size!==1||files.some(s=>s.split("/").length!==2))warn("NON_BASELINE_LAYOUT");
 return{errors,warnings,discovery,layout:files.every(s=>!s.includes("/"))?"flat":"folder",caps:Object.fromEntries(["homeMaxResults","maxResponseBytes","timeoutMs","maxConcurrentRequests"].map(k=>[k,Number.isInteger(caps[k])?caps[k]:null])),releaseTrack:manifest.releaseTrack};
}
