import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const raw = 'https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/bundles/';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const message = values => values.join('\n');
export const moduleMessage = m => message([m.moduleId,m.version,m.moduleFamilyId,m.moduleIdentity,String(m.moduleIdentityNumber),m.contentType,m.minAppVersion,String(m.publishedAtMs),m.packagePath,m.sha256]);
export const bundleMessage = (b,stamp) => message(['bundle',String(b.version),b.minAppVersion,String(stamp),b.packagePath,b.sha256]);
export const indexMessage = i => message([String(i.schemaVersion),i.repositoryId,i.name,String(i.enabled),String(i.publishedAtMs),i.bundle.signature,...i.modules.map(m=>m.signature)]);
function publicKey(config) {
  const j=config.publicKeyJwk;
  if (!j || j.kty!=='EC'||j.crv!=='P-256'||Object.keys(j).sort().join(',')!=='crv,kty,x,y') throw Error('Expected independent public P-256 JWK');
  return createPublicKey({key:j,format:'jwk'});
}
function signMessage(key, data) {
  return sign('sha256',Buffer.from(data),{key,dsaEncoding:'ieee-p1363'}).toString('base64');
}
function verifyMessage(key,data,sig) {
  if(typeof sig!=='string') return false;
  const b=Buffer.from(sig,'base64');
  return b.length===64&&b.toString('base64')===sig&&verify('sha256',Buffer.from(data),{key,dsaEncoding:'ieee-p1363'},b);
}
export async function buildBundleDescriptor(unsigned, config, bundlesDir) {
  if(!Number.isSafeInteger(config.bundleVersion)||config.bundleVersion<1||!/^\d+\.\d+\.\d+$/.test(config.minAppVersion)||!/^Synthetiq-Modules-2-Bundle-\d+\.zip$/.test(config.bundleFile)||config.bundleFile!==`Synthetiq-Modules-2-Bundle-${config.bundleVersion}.zip`)throw Error('Invalid bundle config');
  if(!unsigned.modules.length)throw Error('Do not publish an empty signed bundle');
  const file=join(bundlesDir,config.bundleFile), bytes=await readFile(file);
  execFileSync('unzip',['-tqq',file],{stdio:'pipe'});
  const names=execFileSync('unzip',['-Z1',file],{encoding:'utf8'}).trim().split('\n');
  const expected=unsigned.modules.map(m=>decodeURIComponent(new URL(m.packageUrl).pathname.split('/').pop()));
  assert.deepEqual([...names].sort(),[...expected].sort(),'Bundle membership mismatch');
  for(const [i,name] of expected.entries()){
    if(!/^[A-Za-z0-9][A-Za-z0-9._-]*\.zip$/.test(name))throw Error('Unsafe package filename');
    const child=execFileSync('unzip',['-p',file,name],{maxBuffer:64*1024*1024});
    assert.equal(digest(child),unsigned.modules[i].sha256,'Bundle member digest mismatch');
  }
  const packageUrl=raw+encodeURIComponent(config.bundleFile);
  return {version:config.bundleVersion,minAppVersion:config.minAppVersion,packageUrl,packagePath:new URL(packageUrl).pathname,sha256:digest(bytes)};
}
export async function signIndex(unsigned,config,bundlesDir,privateJwk){
  const expected=publicKey(config),key=createPrivateKey({key:privateJwk,format:'jwk'});
  assert.deepEqual(createPublicKey(key).export({format:'jwk'}),expected.export({format:'jwk'}),'Signing key does not match pinned publisher key');
  const bundle=await buildBundleDescriptor(unsigned,config,bundlesDir);
  bundle.signature=signMessage(key,bundleMessage(bundle,unsigned.publishedAtMs));
  const modules=unsigned.modules.map(m=>({...m,signature:signMessage(key,moduleMessage(m))}));
  const {modules:_,...header}=unsigned;
  const index={...header,publicKeyJwk:config.publicKeyJwk,bundle,modules};
  index.signature=signMessage(key,indexMessage(index));
  return index;
}
export async function verifyIndex(index,unsigned,config,bundlesDir){
  const key=publicKey(config);
  assert.deepEqual(index.publicKeyJwk,config.publicKeyJwk,'Unexpected publisher key');
  const {signature,publicKeyJwk,bundle,modules,...header}=index;
  const {modules:expectedModules,...expectedHeader}=unsigned;
  assert.deepEqual(header,expectedHeader,'Index header differs from local catalogue');
  const {signature:bundleSig,...bundleData}=bundle;
  assert.deepEqual(bundleData,await buildBundleDescriptor(unsigned,config,bundlesDir),'Bundle descriptor mismatch');
  assert.ok(verifyMessage(key,bundleMessage(bundle,index.publishedAtMs),bundleSig),'Invalid bundle signature');
  assert.deepEqual(modules.map(({signature,...m})=>m),expectedModules,'Module metadata differs from local catalogue');
  for(const m of modules)assert.ok(verifyMessage(key,moduleMessage(m),m.signature),'Invalid module signature');
  assert.ok(verifyMessage(key,indexMessage(index),signature),'Invalid index signature');
  return true;
}
