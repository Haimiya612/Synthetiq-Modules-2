// Diagnostic comparison with observed official Player release envelope.
// NOT a signature verifier, native parser, or publisher implementation.
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
export function inspectPlayerEnvelope(index){
 const issues=[];
 const require=(condition,field)=>{if(!condition)issues.push(field)};
 const string=x=>typeof x==="string"&&x.trim().length>0;
 const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
 const sig=x=>string(x)&&/^[A-Za-z0-9+/]+={0,2}$/.test(x);
 const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/i.test(x);
 const https=x=>typeof x==="string"&&/^https:\/\/[^/\s]+\/\S+$/.test(x);
 if(!object(index))return ["index.object"];
 require(index.schemaVersion===1,"schemaVersion");
 require(string(index.repositoryId),"repositoryId");require(string(index.name),"name");require(typeof index.enabled==="boolean","enabled");
 require(Number.isSafeInteger(index.publishedAtMs)&&index.publishedAtMs>0,"publishedAtMs");
 const key=index.publicKeyJwk;
 require(object(key)&&key.kty==="EC"&&key.crv==="P-256"&&/^[A-Za-z0-9_-]{43}$/.test(key.x||"")&&/^[A-Za-z0-9_-]{43}$/.test(key.y||"")&&!Object.hasOwn(key,"d"),"publicKeyJwk.public-P256");
 require(sig(index.signature),"signature");
 const bundle=index.bundle;
 require(object(bundle),"bundle");
 if(object(bundle)){require(Number.isSafeInteger(bundle.version)&&bundle.version>0,"bundle.version");require(string(bundle.minAppVersion),"bundle.minAppVersion");require(https(bundle.packageUrl),"bundle.packageUrl");require(string(bundle.packagePath),"bundle.packagePath");require(sha(bundle.sha256),"bundle.sha256");require(sig(bundle.signature),"bundle.signature");}
 require(object(index.defaultModules)&&Object.values(index.defaultModules).every(string),"defaultModules");
 require(sig(index.defaultModulesSignature),"defaultModulesSignature");
 require(Array.isArray(index.modules)&&index.modules.length>0,"modules.nonempty");
 if(Array.isArray(index.modules)){const ids=new Set(),numbers=new Set(),identities=new Set();index.modules.forEach((m,i)=>{
 const p="modules["+i+"].";
 if(!object(m)){issues.push(p+"object");return}
 for(const field of ["moduleId","name","moduleFamilyId","moduleIdentity","contentType","version","minAppVersion","packagePath"])require(string(m[field]),p+field);
 require(Number.isSafeInteger(m.moduleIdentityNumber)&&m.moduleIdentityNumber>0,p+"moduleIdentityNumber");
 require(https(m.packageUrl),p+"packageUrl");require(sha(m.sha256),p+"sha256");require(sig(m.signature),p+"signature");require(Number.isSafeInteger(m.publishedAtMs)&&m.publishedAtMs>0,p+"publishedAtMs");
 require(!ids.has(m.moduleId),p+"moduleId.duplicate");ids.add(m.moduleId);
 require(!numbers.has(m.moduleIdentityNumber),p+"moduleIdentityNumber.duplicate");numbers.add(m.moduleIdentityNumber);
 require(!identities.has(m.moduleIdentity),p+"moduleIdentity.duplicate");identities.add(m.moduleIdentity);
 });}
 return issues;
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try {
  const path=process.argv[2]||fileURLToPath(new URL('../repository.json',import.meta.url));
  const issues=inspectPlayerEnvelope(JSON.parse(await readFile(path,'utf8')));
  console.log(JSON.stringify({profile:'observed-official-player-envelope',status:issues.length?'BLOCKED':'SHAPE_ONLY',issues,cryptographicVerification:'NOT_TESTED',nativeImport:'NOT_TESTED'},null,2));
  if(issues.length)process.exitCode=1;
 } catch(e){console.error('Cannot inspect index:',e.message);process.exitCode=1;}
}
