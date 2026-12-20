import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareReleases } from '../scripts/release-preflight.mjs';
const m = {moduleId:'demo',moduleIdentity:'DEMO-1',moduleIdentityNumber:1,moduleFamilyId:'demo',
  version:'0.1.0-beta.1',packagePath:'/modules/demo-0.1.0-beta.1.zip',sha256:'1'.repeat(64)};
const before = {schemaVersion:1,repositoryId:'synthetiq-modules-2',enabled:true,publishedAtMs:10,
  publicKeyJwk:{kty:'EC',crv:'P-256',x:'A'.repeat(43),y:'B'.repeat(43)},
  bundle:{version:23,packagePath:'/bundles/23.zip',sha256:'a'.repeat(64)},modules:[m]};
function candidate() {
  const next=structuredClone(before); next.publishedAtMs++; next.bundle={version:24,packagePath:'/bundles/24.zip',sha256:'b'.repeat(64)}; return next;
}
test('unchanged current revision, including different object key order',()=>{
  const reordered=Object.fromEntries(Object.entries(before).reverse());
  assert.match(compareReleases(before,reordered),/Unchanged release/);
});
test('new versioned module and deliberate removal without identity reuse',()=>{
  const n=candidate(); Object.assign(n.modules[0],{version:'0.1.0-beta.2',packagePath:'/modules/demo-0.1.0-beta.2.zip',sha256:'2'.repeat(64)});
  assert.match(compareReleases(before,n),/23 -> 24/);
  n.modules=[{...m,moduleId:'other',moduleFamilyId:'other',moduleIdentity:'OTHER-2',moduleIdentityNumber:2,packagePath:'/modules/other.zip'}];
  assert.match(compareReleases(before,n),/23 -> 24/);
});
test('metadata-only catalogue change can keep unchanged module bytes under a new bundle version',()=>{
  const n=candidate(); n.modules[0].name='Updated label'; assert.match(compareReleases(before,n),/23 -> 24/);
});
test('rejects bundle rollback, stale timestamp or overwritten bundle path',()=>{
  for (const [change,reason] of [[n=>n.bundle.version=22,/bundle version/],[n=>n.publishedAtMs=10,/publication time/],
    [n=>n.bundle.packagePath=before.bundle.packagePath,/bundle needs a new package path/]]) {
    const n=candidate(); change(n); assert.throws(()=>compareReleases(before,n),reason);
  }
});
test('rejects module ZIP overwrite, unchanged version at a new path or new version at old path',()=>{
  for (const [change,reason] of [[x=>x.sha256='f'.repeat(64),/different bytes/],[x=>x.packagePath='/modules/renamed.zip',/Same module version/],
    [x=>x.version='0.1.0-beta.2',/New module version/]]) {
    const n=candidate(); change(n.modules[0]); assert.throws(()=>compareReleases(before,n),reason);
  }
});
test('rejects changes to the identity of a retained module and reassignment to a new module ID',()=>{
  for (const patch of [{moduleFamilyId:'new'},{moduleIdentityNumber:9},{moduleIdentity:'NEW-1'},{moduleId:'retitled'}]){
    const n=candidate();Object.assign(n.modules[0],patch);assert.throws(()=>compareReleases(before,n),/Identity changed|identity reassigned/);
  }
});
test('refuses duplicate identities or ambiguous duplicate ZIP paths',()=>{
  for (const patch of [{moduleIdentityNumber:1},{packagePath:m.packagePath}]) {
    const n=candidate();n.modules.push({...m,moduleId:'two',moduleFamilyId:'two',moduleIdentity:'TWO',moduleIdentityNumber:2,packagePath:'/modules/two.zip',...patch});
    assert.throws(()=>compareReleases(before,n),/duplicate/);
  }
});
test('rejects publisher key drift or private fields in the public index',()=>{
  const rotate=candidate(); rotate.publicKeyJwk.x='C'.repeat(43);
  assert.throws(()=>compareReleases(before,rotate),/Publisher key changed/);
  const leaked=candidate(); leaked.publicKeyJwk.d='Z'.repeat(43);
  assert.throws(()=>compareReleases(before,leaked),/Expected a public P-256 publisher key/);
});
