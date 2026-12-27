import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../catalog/',import.meta.url));
const receipts=readdirSync(root).filter(name=>/^media-playback-smoke-.*\.json$/.test(name)).sort();
const receipt=JSON.parse(readFileSync(join(root,receipts.at(-1)),'utf8'));

test('synthetic decoder smoke stays distinct from provider and native Player acceptance',()=>{
  assert.match(receipt.scope,/generated original media served over loopback HTTP/);
  assert.match(receipt.sourceRevision,/^[a-f0-9]{40}$/);
  assert.match(receipt.fixtureSha256,/^[a-f0-9]{64}$/);
  for(const name of ['hlsTs','hlsFmp4','mp4']){
    const result=receipt.results[name];
    assert.deepEqual(result.codecs,{video:'h264',audio:'aac'});
    assert.equal(result.decodeToEof.status,'PASS');
    assert.equal(result.seek5sDecode2s.status,'PASS');
    assert.ok(result.decodeToEof.videoFrames>0);
    assert.ok(result.decodeToEof.audioSamples>0);
  }
  assert.equal(receipt.results.webvtt,'PASS');
  assert.equal(receipt.providerMediaRequests,'NOT PERFORMED');
  assert.equal(receipt.playerImport,'NOT TESTED');
  assert.equal(receipt.nativeDevicePlayback,'NOT TESTED');
  assert.equal(receipt.physicalDeviceAcceptance,'NOT TESTED');
  for(const tool of Object.values(receipt.tools)) assert.match(tool.sha256,/^[a-f0-9]{64}$/);
});
