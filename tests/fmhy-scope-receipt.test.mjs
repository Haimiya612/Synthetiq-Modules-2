import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditDirectLinks,reconcileListedRows} from '../scripts/fmhy-scope-receipt.mjs';
const catalog = name => JSON.parse(readFileSync(new URL('../catalog/' + name,import.meta.url),'utf8'));
const matrix=catalog('ascendancy-provider-matrix.json');
const newReviews=catalog('ascendancy-donghua-qualification.json');

test('covers all requested rows once without promoting resources or catalogue evidence',()=>{
  const report=reconcileListedRows(matrix,newReviews);
  assert.deepEqual(report.counts,{total:72,anime:59,donghua:7,resource:6,nativeQualified:0});
  assert.equal(new Set(report.rows.map(r=>r.row)).size,72);
  assert.equal(report.rows.find(r=>r.row===72).grade,'D');
  assert.ok(report.rows.filter(r=>r.lane==='resource').every(r=>r.grade===null));
  assert.equal(report.rows.filter(r=>r.lane==='donghua'&&r.grade==='B').length,6);
});
test('rejects silent omission, duplicate review and external or guessed URL',()=>{
  const variant = change => {const a=structuredClone(newReviews);change(a);return a;};
  for (const x of [
    variant(a=>a.entries.pop()),variant(a=>a.entries.push({...a.entries[0]})),
    variant(a=>a.entries[0].url='https://outside.invalid/'),
    variant(a=>a.entries[0].url+='api/guessed')
  ]) assert.throws(()=>reconcileListedRows(matrix,x),/Missing|Invalid or unverified/);
});
test('cannot promote a Donghua catalogue or membership landing page to native evidence',()=>{
  for (const x of [{grade:'A'},{nativeEvidence:'catalog/unverified.json'}]) {
    const a=structuredClone(newReviews);Object.assign(a.entries[0],x);
    assert.throws(()=>reconcileListedRows(matrix,a),/unverified/);
  }
});

test('audits all inline links and never admits resource, auxiliary, or guessed hrefs',()=>{
  const snap=catalog('intake/fmhy-anime-direct-links-2026-12-20.json');
  const a=auditDirectLinks(matrix,snap);
  assert.deepEqual(a.stats,{provider:73,'numbered-mirror':10,resource:7,auxiliary:63});
  assert.ok(a.allows(12,'https://ani.vg/'));
  assert.ok(a.allows(10,'https://gotaku.ch'));
  assert.ok(!a.allows(10,'https://gotaku.ch/')); // literal directory version, no URL guessing
  assert.ok(!a.allows(7,'https://animesuge.bid/')); // backup directory link, not an inline mirror
  assert.ok(!a.allows(2,'https://wotaku.wiki/websites'));
  assert.ok(!a.allows(12,'https://ani.vg/guessed-api'));
  assert.ok(newReviews.entries.every(r=>a.allows(r.row,r.url)));
  const bad=structuredClone(snap);
  bad.rows[65].links[0].url='https://outside.invalid/';
  assert.throws(()=>auditDirectLinks(matrix,bad),/named destination/);
});

test('latest direct HTTP listing refresh cannot be mistaken for provider or playback qualification',()=>{
  const inventory=catalog('PROVIDER_INVENTORY.json');
  assert.match(inventory.latestDirectHttpRefresh,/^catalog\/intake\/fmhy-direct-http-refresh-.*\.json$/);
  const receipt=catalog(inventory.latestDirectHttpRefresh.slice('catalog/'.length));
  assert.equal(receipt.source,'https://fmhy.net/video#anime-streaming');
  assert.equal(receipt.request.httpStatus,200);
  assert.ok(receipt.listing.anchorCountBetweenAnimeAndCartoonSections>0);
  assert.deepEqual(receipt.listing.newNamedProviderAddresses,[]);
  assert.match(receipt.providerHomepageChecks,/^NOT PERFORMED/);
  assert.match(receipt.renderedBrowser,/^NOT TESTED/);
  assert.match(receipt.challengeAssessment,/^NOT TESTED/);
  assert.equal(receipt.mediaRequests,'NOT PERFORMED');
});
