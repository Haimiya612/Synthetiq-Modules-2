import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {generateKeyPairSync} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {buildCatalog} from '../scripts/catalog.mjs';
import {signIndex,verifyIndex} from '../scripts/signed-index.mjs';
const read=async p=>JSON.parse(await readFile(new URL('../'+p,import.meta.url),'utf8'));
const dir=p=>fileURLToPath(new URL('../'+p,import.meta.url));
const config=await read('catalog/signing.json');
const index=await read('repository.json');
const unsigned=await buildCatalog(await read('catalog/local-modules.json'),dir('modules'));
const verify=i=>verifyIndex(i,unsigned,config,dir('bundles'));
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
 await assert.rejects(()=>signIndex(unsigned,config,dir('bundles'),privateKey.export({format:'jwk'})),/does not match/);
 await assert.rejects(()=>verify({...index,publicKeyJwk:publicKey.export({format:'jwk'})}),/Unexpected publisher key/);
});
