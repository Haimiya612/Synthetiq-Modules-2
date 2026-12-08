import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectPlayerEnvelope as inspect} from '../scripts/player-preflight.mjs';
const base={schemaVersion:1,repositoryId:'fixture',name:'Fixture',enabled:true,publishedAtMs:1,publicKeyJwk:{kty:'EC',crv:'P-256',x:'a'.repeat(43),y:'b'.repeat(43)},signature:'YQ==',bundle:{version:1,minAppVersion:'9.0.112',packageUrl:'https://example.test/b.zip',packagePath:'/b.zip',sha256:'a'.repeat(64),signature:'YQ=='},defaultModules:{video:'a'},defaultModulesSignature:'YQ==',modules:[{moduleId:'a',name:'A',moduleFamilyId:'a',moduleIdentity:'fixture',moduleIdentityNumber:1,contentType:'video',version:'0.1.0',minAppVersion:'9.0.112',packageUrl:'https://example.test/a.zip',packagePath:'/a.zip',sha256:'b'.repeat(64),signature:'YQ==',publishedAtMs:1}]};
// Fake values are local shape-only fixtures, never distributed in a release index.
test('shape-only fixture',()=>assert.deepEqual(inspect(base),[]));
test('null index',()=>assert.deepEqual(inspect(null),['index.object']));
test('unsigned starter blocked',()=>{const issues=inspect({schemaVersion:1,repositoryId:'fixture',name:'Fixture',enabled:true,modules:[]});for(const key of ['signature','publicKeyJwk.public-P256','bundle','modules.nonempty'])assert.ok(issues.includes(key));});
test('reject missing signature',()=>assert.ok(inspect({...base,signature:''}).includes('signature')));
test('reject private JWK',()=>assert.ok(inspect({...base,publicKeyJwk:{...base.publicKeyJwk,d:'private'}}).includes('publicKeyJwk.public-P256')));
test('reject bad checksum',()=>assert.ok(inspect({...base,bundle:{...base.bundle,sha256:'bad'}}).includes('bundle.sha256')));
test('reject duplicates',()=>assert.ok(inspect({...base,modules:[base.modules[0],base.modules[0]]}).includes('modules[1].moduleId.duplicate')));
test('reject non-HTTPS package',()=>assert.ok(inspect({...base,modules:[{...base.modules[0],packageUrl:'http://example.test/a.zip'}]}).includes('modules[0].packageUrl')));
test('reject invalid module',()=>assert.ok(inspect({...base,modules:[null]}).includes('modules[0].object')));

test('reject array default module map',()=>assert.ok(inspect({...base,defaultModules:[]}).includes('defaultModules')));
