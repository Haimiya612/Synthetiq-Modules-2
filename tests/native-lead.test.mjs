import test from 'node:test';
import assert from 'node:assert/strict';
import {validateNativeLead} from '../src/anime/native-lead.mjs';

function entry() {
  return {
    permission: {
      metadata: {basis:'public-terms',receipt:'evidence-metadata-permission'},
      nativePlayback: {basis:'operator-approval',receipt:'evidence-native-permission'}
    },
    interface: {
      metadataReceipt:'evidence-metadata-api',nativePlaybackReceipt:'evidence-native-api',
      paging:{mode:'page',receipt:'evidence-paging-semantics'}
    },
    fixture: {
      kind:'provider-approved',receipt:'evidence-specific-episode',titleId:'title-7',season:2,
      episodeId:'episode-23',episodeNumber:4.5,language:'sub',audioLanguage:'ja-JP',
      delivery:'direct-https',format:'hls'
    }
  };
}
function check(change, blocker) {
  const x = entry();
  change(x);
  assert.deepEqual(validateNativeLead(x), {ready:false, blockers:[blocker]});
}
test('exact HLS and MP4 fixtures return a frozen verdict without modifying input',()=>{
  const x=entry(), before=structuredClone(x);
  const verdict=validateNativeLead(x);
  assert.deepEqual(verdict,{ready:true,blockers:[]});
  assert.deepEqual(x,before);
  assert.throws(()=>{verdict.ready=false;},TypeError);
  assert.throws(()=>verdict.blockers.push('fake'),TypeError);
  Object.assign(x.fixture,{format:'mp4',language:'dub',audioLanguage:'en',season:0});
  x.interface.paging.mode='cursor';
  assert.equal(validateNativeLead(x).ready,true);
});
test('software licensing and public embeds do not supply a native grant',()=>{
  check(x=>{x.permission.metadata.basis='software-license';},'METADATA_PERMISSION');
  check(x=>{x.permission.metadata.receipt='https://provider.invalid/terms';},'METADATA_PERMISSION');
  check(x=>{x.permission.nativePlayback.basis='public-embed';},'NATIVE_PERMISSION');
  check(x=>{delete x.permission.nativePlayback;},'NATIVE_PERMISSION');
});
test('catalogue, paging, and native endpoint documentation are separately required',()=>{
  check(x=>{delete x.interface.metadataReceipt;},'METADATA_INTERFACE');
  check(x=>{delete x.interface.nativePlaybackReceipt;},'NATIVE_INTERFACE');
  check(x=>{x.interface.paging.mode='infinite-scroll';},'PAGING_CONTRACT');
});
test('synthetic media and ambiguous episode or audio identity do not qualify',()=>{
  check(x=>{x.fixture.kind='synthetic';},'FIXTURE_AUTHORIZATION');
  check(x=>{x.fixture.episodeId='';},'FIXTURE_IDENTITY');
  check(x=>{delete x.fixture.season;},'FIXTURE_IDENTITY');
  check(x=>{x.fixture.episodeNumber=NaN;},'FIXTURE_IDENTITY');
  check(x=>{x.fixture.episodeNumber=0;},'FIXTURE_IDENTITY');
  check(x=>{x.fixture.language='sub-or-dub';},'FIXTURE_LANGUAGE');
  check(x=>{x.fixture.audioLanguage='und';},'FIXTURE_LANGUAGE');
});
test('iframe, guessed route and unsupported formats do not pass delivery',()=>{
  check(x=>{x.fixture.delivery='iframe';},'FIXTURE_DELIVERY');
  check(x=>{x.fixture.delivery='guess';},'FIXTURE_DELIVERY');
  check(x=>{x.fixture.format='dash';},'FIXTURE_DELIVERY');
});
test('extra fields and accessors are rejected without copying or reading them',()=>{
  check(x=>{x.fixture.streamUrl='https://provider.invalid/playlist?private=example';},'FIXTURE_SHAPE');
  check(x=>{x.permission.token='unsafe-to-copy';},'PERMISSION_SHAPE');
  check(x=>{Object.defineProperty(x.interface,'metadataReceipt',{get(){throw Error('Do not call');}});},'INTERFACE_SHAPE');
  assert.deepEqual(validateNativeLead({url:'desc@example.test'}),{ready:false,blockers:['LEAD_SHAPE']});
});
test('multiple missing evidence types remain blocked',()=>{
  assert.deepEqual(validateNativeLead({permission:{},interface:{},fixture:{}}),{
    ready:false,blockers:['METADATA_PERMISSION','NATIVE_PERMISSION','METADATA_INTERFACE','NATIVE_INTERFACE',
      'PAGING_CONTRACT','FIXTURE_AUTHORIZATION','FIXTURE_IDENTITY','FIXTURE_LANGUAGE','FIXTURE_DELIVERY']
  });
});
