import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile, mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateKeyPairSync} from 'node:crypto';
import {buildCatalog} from '../scripts/catalog.mjs';
import {signIndex,verifyIndex} from '../scripts/signed-index.mjs';
const read=async p=>JSON.parse(await readFile(new URL('../'+p,import.meta.url),'utf8'));
const dir = await mkdtemp(join(tmpdir(),'synthetiq-signing-test-'));
after(() => rm(dir,{recursive:true,force:true}));
await mkdir(join(dir,'modules'));
const example = await read('examples/catalog-entry.json');
const fixture = Buffer.from('UEsDBBQAAAAAAAAAIQBVAzN+JgAAACYAAAAKAAAAUkVBRE1FLnR4dFN5bnRoZXRpYyBaSVAgb25seS4gTm90IGEgcmVhbCBtb2R1bGUuUEsBAhQDFAAAAAAAAAAhAFUDM34mAAAAJgAAAAoAAAAAAAAAAAAAAIABAAAAAFJFQURNRS50eHRQSwUGAAAAAAEAAQA4AAAATgAAAAAA','base64');
await writeFile(join(dir,'modules',example.packageFile),fixture);
const bundleFile = 'Synthetiq-Modules-2-Bundle-1.zip';
execFileSync('zip',['-qj',bundleFile,'modules/'+example.packageFile],{cwd:dir});
const fixtureKey = generateKeyPairSync('ec',{namedCurve:'P-256'});
const config = {bundleVersion:1,bundleFile,minAppVersion:'9.0.112',publicKeyJwk:fixtureKey.publicKey.export({format:'jwk'})};
const unsigned = await buildCatalog({...await read('catalog/local-modules.json'),enabled:true,modules:[example]},join(dir,'modules'));
const index = await signIndex(unsigned,config,dir,fixtureKey.privateKey.export({format:'jwk'}));
const verify = i=>verifyIndex(i,unsigned,config,dir);
test('complete signed index, bundle and module hashes verify',async()=>assert.equal(await verify(index),true));
test('modified signed index and bundle fail verification',async()=>{
 for(const field of ['signature','bundle','modules']){
  const i=structuredClone(index);
  if(field==='signature')i.signature=Buffer.alloc(64).toString('base64');
  else if(field==='bundle')i.bundle.signature=Buffer.alloc(64).toString('base64');
  else i.modules[0].signature=Buffer.alloc(64).toString('base64');
  await assert.rejects(()=>verify(i),/Invalid .* signature/);
 }
});
test('modified module metadata and replacement key rejected',async()=>{
 const i=structuredClone(index);i.modules[0].sha256='0'.repeat(64);
 await assert.rejects(()=>verify(i),/metadata differs/);
 const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'P-256'});
 await assert.rejects(()=>signIndex(unsigned,config,dir,privateKey.export({format:'jwk'})),/does not match/);
 await assert.rejects(()=>verify({...index,publicKeyJwk:publicKey.export({format:'jwk'})}),/Unexpected publisher key/);
});
