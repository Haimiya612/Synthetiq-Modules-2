import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planProviderWork } from '../scripts/provider-queue.mjs';
import { overlayProviderCoverage, prioritizeScoutWork } from '../src/anime/provider-coverage.mjs';
const catalog = name => JSON.parse(readFileSync(new URL('../catalog/' + name, import.meta.url), 'utf8'));
const jobs=planProviderWork(catalog('ascendancy-provider-matrix.json'));
const snap=catalog('ascendancy-upstream-coverage.json');
const report=overlayProviderCoverage(jobs,snap);
const at=(r,n)=>r.find(j=>j.row===n);

test('current external snapshots cover five exact Modules 1 names and two separate profiles',()=>{
  const counts=Object.groupBy(snap.matches.filter(m=>m.confidence==='verified-listed'),m=>m.collection);
  assert.equal(counts['modules-1'].length,5);
  assert.equal(counts.shionami.length,2);
  assert.equal(counts['modules-2'].length,1);
  assert.equal(report.length,59);
  assert.deepEqual(at(report,36).coverage.otherAppCoveredNames,['Anikage']);
  assert.deepEqual(at(report,36).coverage.playerCoveredNames,['Anikage']);
});
test('does not silently exclude unverified aliases and near-names',()=>{
  assert.equal(at(report,9).coverage.priority,'uncovered-alias-first');
  assert.deepEqual(at(report,9).coverage.uncoveredNames,['AniVault']);
  assert.equal(at(report,61).coverage.priority,'verify-possible-overlap');
  assert.deepEqual(at(report,61).coverage.playerCoveredNames,[]);
  assert.deepEqual(at(report,61).coverage.uncoveredNames,['KoToTV']);
});
test('separate-app coverage never becomes an existing Player package or a native grant',()=>{
  const s=structuredClone(snap);
  s.matches=s.matches.filter(m=>m.collection==='shionami'&&m.row===36);
  const c=at(overlayProviderCoverage(jobs,s),36);
  assert.equal(c.coverage.priority,'covered-in-another-app');
  assert.deepEqual(c.coverage.playerCoveredNames,[]);
  assert.equal(c.action,at(jobs,36).action);
  assert.equal(at(report,8).action,'hold-owner-paused');
  assert.deepEqual(report.map(j=>j.grade),jobs.map(j=>j.grade));
});
test('rejects duplicate or mismatched coverage records and unpinned collection references',()=>{
  const s=structuredClone(snap);
  s.matches[0].name='Unlisted provider';
  assert.throws(()=>overlayProviderCoverage(jobs,s),/Invalid coverage/);
  const d=structuredClone(snap);
  d.matches.push({...d.matches[0]});
  assert.throws(()=>overlayProviderCoverage(jobs,d),/Duplicate collection/);
  const p=structuredClone(snap);
  p.collections['modules-1'].revision='main';
  assert.throws(()=>overlayProviderCoverage(jobs,p),/Invalid coverage/);
});

test('scout order surfaces uncovered aliases, not owner holds, exact coverage, or browser-only rows',()=>{
  const queue=prioritizeScoutWork(report);
  assert.deepEqual(queue[0].names,['AniVault']);
  assert.deepEqual(queue.find(j=>j.row===11).names,['All Manga']);
  assert.ok(queue.every(j=>![8,12,17,20,21,24,36,51,64].includes(j.row)));
  assert.ok(queue.every(j=>j.names.length));
});
