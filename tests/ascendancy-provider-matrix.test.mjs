import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const bytes = p => readFileSync(new URL(p, root));
const readJSON = p => JSON.parse(bytes(p));
const matrix = readJSON('catalog/ascendancy-provider-matrix.json');
const currentPath = 'catalog/intake/fmhy-anime-streaming-2026-12-20.csv';
const historyPath = 'catalog/fmhy-anime-intake.json';
const current = bytes(currentPath);
const old = readJSON(historyPath);
const grades = ['A', 'B', 'C', 'D', 'E', 'U'];
const notBlank = s => typeof s === 'string' && s.trim().length > 0;
const split = s => s ? s.split(' | ') : [];
const sum = (arr, pred) => arr.filter(pred).length;
const byName = name => matrix.rows.find(r => r.listedNames[0] === name);
const keys = objs => objs.map(row => row.row);
const lane = { anime: 'anime', donghua: 'donghua', directory: 'resource', 'app-directory': 'resource', search: 'resource' };

// This snapshot has a plain header and 7 quoted cells per row, no embedded newlines.
// Refuse to silently drop columns or lines if the archival representation changes.
function readSnapshot(csv) {
  const [header, ...lines] = csv.trimEnd().split(/\r?\n/);
  assert.equal(header, 'row,classification,listed_names,domains,numbered_mirrors,listing_sub_dub,native_qualification');
  const cell = '"((?:[^"]|"")*)"';
  const rowPattern = new RegExp('^' + Array(7).fill(cell).join(',') + '$');
  return lines.map(line => {
    const m = rowPattern.exec(line); assert.ok(m, 'malformed archived CSV row');
    return m.slice(1).map(s => s.replaceAll('""', '"'));
  });
}

test('snapshot provenance, complete coverage and exact listed names/domains/mirrors', () => {
  assert.equal(matrix.schemaVersion, 1);
  assert.equal(matrix.source, old.source);
  assert.equal(matrix.listingSnapshot.path, currentPath);
  assert.equal(matrix.listingSnapshot.sha256, createHash('sha256').update(current).digest('hex'));
  assert.equal(matrix.previousSnapshot.path, historyPath);
  assert.equal(matrix.previousSnapshot.date, old.snapshotDate);
  const historyBytes = bytes(historyPath);
  const historyBlob = createHash('sha1').update('blob ' + historyBytes.length + '\0').update(historyBytes).digest('hex');
  assert.equal(matrix.previousSnapshot.gitBlob, historyBlob);
  const rows = readSnapshot(current.toString('utf8'));
  assert.equal(rows.length, 72);
  assert.deepEqual(keys(matrix.rows), Array.from({length: rows.length}, (_, i) => i+1));
  rows.forEach(([row, kind, names, domains, mirrors, labels, qualification], i) => {
    const r = matrix.rows[i];
    assert.equal(r.row, Number(row)); assert.equal(r.kind, kind); assert.equal(r.lane, lane[kind]);
    assert.deepEqual(r.listedNames, split(names)); assert.deepEqual(r.domains, split(domains));
    assert.deepEqual(r.numberedMirrors, split(mirrors)); assert.equal(r.listingSubDub, labels || null);
    assert.equal(qualification, r.lane === 'resource' ? 'not media provider' : 'not verified');
  });
  assert.equal(new Set(matrix.rows.flatMap(r => r.listedNames)).size, matrix.rows.flatMap(r => r.listedNames).length);
});

test('all 71 previous listings reconciled exactly once; a listing relabel conveys no operator continuity', () => {
  const previous = matrix.rows.flatMap(r => r.previous ? [r.previous.ordinal] : []);
  assert.equal(new Set(previous).size, previous.length);
  assert.deepEqual(previous.toSorted((a,b) => a-b), old.rows.map(r => r.ordinal));
  const newRows = matrix.rows.filter(r => !r.previous);
  assert.deepEqual(keys(newRows), matrix.changes.addedListingRows);
  assert.deepEqual(newRows.map(r => r.listedNames), [['Aniraku']]);
  assert.deepEqual(matrix.changes.removedPreviousRows, []);
  const relabels = [];
  for (const r of matrix.rows.filter(r => r.previous)) {
    const o = old.rows.find(rec => rec.ordinal === r.previous.ordinal);
    const oldNames = [o.name, ...o.otherListedNames];
    if (r.previous.relation === 'same-listed-names') assert.deepEqual(r.listedNames, oldNames);
    else {
      assert.equal(r.previous.relation, 'listing-relabeled');
      assert.notDeepEqual(r.listedNames, oldNames);
      relabels.push({ previousRow: o.ordinal, row: r.row, oldNames, newNames: r.listedNames, operatorContinuity: 'unverified' });
    }
  }
  assert.deepEqual(relabels, matrix.changes.relabeledListingRows);
  assert.deepEqual(relabels.map(x => [x.oldNames, x.newNames]), [[['KotoPlay','Anisuge'],['Aniyan','Anisuge']]]);
});

function receiptPath(s) {
  return typeof s === 'string' && /^catalog\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.json$/.test(s);
}
// Future A needs a traceable, redacted, repository-local acceptance receipt. Reviewers
// must inspect the underlying evidence; a status string in this matrix is not a receipt.
function assertGrade(r, load = readJSON) {
  if (r.lane !== 'anime') {
    assert.equal(r.grade, null);
    assert.equal(r.queue, 'out-of-scope');
    assert.equal(r.nativeEvidence, undefined);
    return;
  }
  assert.ok(grades.includes(r.grade));
  assert.ok(notBlank(r.evidence?.finding) && /^\d{4}-\d{2}-\d{2}$/.test(r.evidence?.asOf));
  assert.ok(Array.isArray(r.evidence.sources));
  if (r.grade === 'C') {
    const e = r.evidence.externalOnly;
    assert.ok(e && ['documented-iframe','documented-referral'].includes(e.type));
    assert.ok(/^https:\/\//.test(e.source) && r.evidence.sources.includes(e.source));
  }
  if (r.grade === 'E') {
    assert.equal(r.evidence.unavailability?.basis, 'operator-confirmed');
    assert.ok(r.evidence.sources.includes(r.evidence.unavailability.source));
  }
  if (r.grade !== 'A') { assert.equal(r.nativeEvidence, null); return; }
  assert.ok(receiptPath(r.nativeEvidence), 'missing provider-native acceptance receipt');
  const receipt = load(r.nativeEvidence);
  assert.ok(r.listedNames.includes(receipt.provider));
  for (const field of ['titleId','episodeId','language','clearedAssetId','authorizedNativeContractRef','mediaValidationRef','deviceAcceptanceRef']) {
    assert.ok(notBlank(receipt[field]), 'missing evidence field ' + field);
  }
  assert.equal(receipt.assetType, 'provider-cleared-episode');
  assert.equal(receipt.client, 'Synthetiq Player on physical iOS');
  assert.ok(['HLS','MP4'].includes(receipt.format));
  assert.equal(receipt.playbackStarted, true); assert.equal(receipt.seekVerified, true);
  assert.equal(receipt.audioVerified, true); assert.equal(receipt.expectedCaptionsVerified, true);
}

test('classes cannot promote documentation, listings or diagnostic fixtures to provider playback', () => {
  matrix.rows.forEach(r => assertGrade(r));
  const a = byName('Aniraku'), fakeA = {...a, grade:'A'};
  assert.throws(() => assertGrade(fakeA));
  assert.throws(() => assertGrade({...fakeA,nativeEvidence:'https://example.invalid/fixture.m3u8'}));
  assert.throws(() => assertGrade({...fakeA,nativeEvidence:'catalog/mock.json'}, () => ({provider:'another provider'})));
  assert.throws(() => assertGrade({...a,grade:'C'}));
  assert.throws(() => assertGrade({...a,grade:'E'}));
});

test('row counts, exclusions, holds and native status agree across the snapshot', () => {
  const s = matrix.summary;
  assert.equal(s.directoryRows, matrix.rows.length);
  assert.equal(s.resourceRows, sum(matrix.rows, r => r.lane === 'resource'));
  assert.equal(s.donghuaRows, sum(matrix.rows, r => r.lane === 'donghua'));
  assert.equal(s.animeRows, sum(matrix.rows, r => r.lane === 'anime'));
  assert.deepEqual([s.animeRows,s.donghuaRows,s.resourceRows], [59,7,6]);
  assert.deepEqual(s.animeGrades, Object.fromEntries(grades.map(g => [g, sum(matrix.rows, r => r.grade === g)])));
  assert.equal(s.animeGrades.A, 0, '20 December intake contains no qualified provider-native playback');
  for (const r of matrix.rows.filter(r => r.previous)) {
    if (old.rows.find(o => o.ordinal === r.previous.ordinal).disposition === 'upstream-name-overlap') {
      assert.equal(r.queue, 'upstream-overlap-review');
    }
  }
  for (const name of ['Anikura','Gotaku','9anime','Re:ANIME']) assert.equal(byName(name).queue, 'owner-paused');
  assert.equal(byName('Aniyan').queue,'label-change-review');
});

test('follow-up covers the 13 previously insufficient anime rows without claiming native access', () => {
  const review = matrix.latestEvidencePass;
  assert.equal(review.date, matrix.snapshotDate);
  assert.deepEqual(review.reviewedRows, [9,15,20,21,23,33,36,37,39,55,59]);
  assert.deepEqual(review.carriedSameDayRows, [47,54]);
  const seen = review.reviewedRows.concat(review.carriedSameDayRows);
  assert.equal(new Set(seen).size, 13);
  const rows = new Map(matrix.rows.map(r => [r.row,r]));
  const expectedGrades = { 9:'B', 15:'U', 20:'B', 21:'U', 23:'B', 33:'B', 36:'B', 37:'D', 39:'D', 47:'U', 54:'U', 55:'D', 59:'B' };
  for (const n of seen) {
    const row = rows.get(n);
    assert.equal(row.lane, 'anime');
    assert.equal(row.grade, expectedGrades[n]);
    assert.equal(row.evidence.asOf, review.date);
    assert.ok(row.evidence.sources.some(source => source.startsWith('https://')));
    assert.equal(row.evidence.externalOnly, undefined);
    assert.equal(row.nativeEvidence, null);
  }
  assert.deepEqual(review.stillInsufficientRows, [15,21,47,54]);
  assert.deepEqual(keys(matrix.rows.filter(r => r.grade === 'U')), review.stillInsufficientRows);
});
test('upstream coverage is separate from rights and links the scoped restrictions', () => {
  const follow=matrix.coverageReview;
  assert.equal(follow.date,matrix.snapshotDate);
  assert.equal(follow.source,'catalog/ascendancy-upstream-coverage.json');
  assert.deepEqual(follow.restrictedOrdinaryRoutes,[18,34,61]);
  for (const id of follow.restrictedOrdinaryRoutes) {
    const row=matrix.rows.find(r=>r.row===id);
    assert.equal(row.grade,'D');
    assert.equal(row.nativeEvidence,null);
    assert.ok(row.evidence.sources.some(s=>s.includes('/terms')));
  }
  assert.deepEqual(matrix.summary.animeGrades, { A:0, B:36, C:5, D:14, E:0, U:4 });
});
