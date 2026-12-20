import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planProviderWork } from '../scripts/provider-queue.mjs';
const m=(...rows)=>({schemaVersion:1,source:'https://fmhy.net/video#anime-streaming',rows});
const r=(row,grade,other={})=>({row,grade,kind:'anime',lane:'anime',listedNames:['Example '+row],...other});
test('routes all grades deterministically; A goes to review, not publish or playback',()=>{
  const grades=['U','E','D','C','B','A'];
  const jobs=planProviderWork(m(...grades.map((g,i)=>r(6-i,g,g==='A'?{nativeEvidence:'catalog/audit/native-receipt.json'}:{}))));
  assert.deepEqual(jobs.map(j=>j.row),[1,2,3,4,5,6]);
  assert.deepEqual(jobs.map(j=>j.action),['review-native-evidence','await-external-contract','web-embed-only','stop-restricted','stop-unavailable','research-documentation']);
});
test('excludes Donghua and resources and never copies provider data or links',()=>{
  const jobs=planProviderWork(m(r(1,'B',{listedNames:['Grouped A','Grouped B'],domains:['a.invalid','b.invalid'],evidence:{asOf:'2026-12-20',finding:'irrelevant body',sources:['https://a.invalid']}}),r(2,null,{kind:'donghua',lane:'donghua'}),r(3,null,{kind:'search',lane:'resource'})));
  assert.deepEqual(jobs,[{row:1,names:['Grouped A','Grouped B'],grade:'B',action:'await-external-contract',reviewedAt:'2026-12-20'}]);
});
test('fails closed on wrong FMHY section, duplicates, malformed grades and unevidenced A',()=>{
  assert.throws(()=>planProviderWork({...m(), source:'https://fmhy.net/video'}),/matrix/);
  assert.throws(()=>planProviderWork(m(r(1,'U'),r(1,'U'))),/duplicate/);
  assert.throws(()=>planProviderWork(m(r(1,'X'))),/qualification/);
  assert.throws(()=>planProviderWork(m(r(1,'A'))),/Native evidence/);
});

const fixtureLead={
  permission:{metadata:{basis:'operator-approval',receipt:'evidence-perm-meta-1'},nativePlayback:{basis:'operator-approval',receipt:'evidence-perm-play-1'}},
  interface:{metadataReceipt:'evidence-api-meta-1',nativePlaybackReceipt:'evidence-api-play-1',paging:{mode:'offset',receipt:'evidence-api-paging-1'}},
  fixture:{kind:'provider-approved',delivery:'direct-https',receipt:'evidence-fixture-1',titleId:'title-1',season:1,episodeId:'episode-2',episodeNumber:2,language:'sub',audioLanguage:'ja',format:'hls'}
};
test('routes only the explicitly named metadata lead to engineering review',()=>{
  const matrix=m(r(1,'B',{listedNames:['Provider','Grouped other']}),r(2,'C',{listedNames:['Embed only']}));
  const jobs=planProviderWork(matrix,[{row:1,provider:'Provider',evidence:fixtureLead},{row:2,provider:'Embed only',evidence:fixtureLead}]);
  assert.equal(jobs[0].action,'engineering-review');
  assert.equal(jobs[0].provider,'Provider');
  assert.equal(jobs[1].action,'web-embed-only');
  assert.doesNotMatch(JSON.stringify(jobs),/evidence-|episode-2/);
});
test('incomplete evidence stays blocked and aliases cannot inherit a packet implicitly',()=>{
  const matrix=m(r(1,'B',{listedNames:['Provider','Grouped other']}));
  const incomplete=planProviderWork(matrix,[{row:1,provider:'Provider',evidence:{}}]);
  assert.equal(incomplete[0].action,'await-external-contract');
  assert.ok(incomplete[0].blockers.length);
  assert.throws(()=>planProviderWork(matrix,[{row:1,provider:'Different operator',evidence:fixtureLead}]),/does not match/);
  assert.throws(()=>planProviderWork(matrix,[{row:2,provider:'Provider',evidence:fixtureLead}]),/does not name/);
});

test('owner-paused providers cannot enter review even with an otherwise valid lead',()=>{
  const matrix=m(r(1,'B',{listedNames:['Provider'],queue:'owner-paused'}));
  const jobs=planProviderWork(matrix,[{row:1,provider:'Provider',evidence:fixtureLead}]);
  assert.equal(jobs[0].action,'hold-owner-paused');
});

test('an exact-name restriction blocks that packet, not its grouped alternative',()=>{
  const matrix={...m(r(1,'B',{listedNames:['Restricted','Independent']})),aliasRestrictions:[
    {row:1,name:'Restricted',route:'external-automation',evidence:'https://example.invalid/terms',asOf:'2026-12-20'}
  ]};
  const held=planProviderWork(matrix,[{row:1,provider:'Restricted',evidence:fixtureLead}])[0];
  const next=planProviderWork(matrix,[{row:1,provider:'Independent',evidence:fixtureLead}])[0];
  assert.deepEqual(held.blockers,['ALIAS_ROUTE_RESTRICTED']);
  assert.deepEqual(held.restrictedNames,['Restricted']);
  assert.equal(held.action,'await-external-contract');
  assert.equal(next.action,'engineering-review');
  matrix.aliasRestrictions[0].name='Different provider';
  assert.throws(()=>planProviderWork(matrix),/Restricted name does not match/);
});
