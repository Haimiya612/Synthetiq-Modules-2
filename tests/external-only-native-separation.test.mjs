import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

// Drop into tests/ or use ASC_REPO_ROOT to run this isolated test against a checkout.
const root = process.env.ASC_REPO_ROOT
  ? pathToFileURL(resolve(process.env.ASC_REPO_ROOT) + '/')
  : new URL('../', import.meta.url);
const local = path => new URL(path, root);
const json = async path => JSON.parse(await readFile(local(path), 'utf8'));
const [{ planProviderWork }, { validateNativeLead }, { createPlaybackBridge }, matrix, links] =
  await Promise.all([
    import(local('scripts/provider-queue.mjs')),
    import(local('src/anime/native-lead.mjs')),
    import(local('src/video/playback-bridge.mjs')),
    json('catalog/ascendancy-provider-matrix.json'),
    json('catalog/intake/fmhy-anime-direct-links-2026-12-20.json')
  ]);

const group = new Map([
  [12, ['Ani.pm', 'https://ani.nz/developers']],
  [17, ['AniXo', 'https://anixo.buzz/#docs']],
  [24, ['Kuroko', 'https://kuroko.cc/developers']],
  [41, ['Yenime', 'https://api.yenime.net/']],
  [51, ['Shonen', 'https://shonen.to/embed-info']]
]);
const animeSource = 'https://fmhy.net/video#anime-streaming';
const request = { titleId: 'original-test', episodeId: 'episode-2', number: 2, language: 'sub' };

const metadataOnly = {
  permission: { metadata: { basis: 'public-terms', receipt: 'evidence-offline-metadata' } },
  interface: { metadataReceipt: 'evidence-offline-api', paging: { mode: 'page', receipt: 'evidence-offline-paging' } },
  fixture: {}
};
// This positive shape is purely synthetic. It proves the queue would accept
// the same shape for a Grade B row, not that any real provider supplied it.
const completeShape = {
  permission: { ...metadataOnly.permission, nativePlayback: { basis: 'operator-approval', receipt: 'evidence-offline-native' } },
  interface: { ...metadataOnly.interface, nativePlaybackReceipt: 'evidence-offline-playback' },
  fixture: {
    kind: 'provider-approved', receipt: 'evidence-offline-exact-episode', titleId: request.titleId, season: 1,
    episodeId: request.episodeId, episodeNumber: request.number, language: request.language,
    audioLanguage: 'ja', delivery: 'direct-https', format: 'hls'
  }
};

test('five documented web embeds remain ineligible for native engineering in the real FMHY intake', () => {
  assert.equal(links.source, animeSource);
  assert.equal(validateNativeLead(completeShape).ready, true);
  const control = {
    schemaVersion: 1, source: animeSource,
    rows: [{ row: 1, kind: 'anime', lane: 'anime', grade: 'B', listedNames: ['Offline control'] }]
  };
  assert.equal(planProviderWork(control, [{ row: 1, provider: 'Offline control', evidence: completeShape }])[0].action,
    'engineering-review');
  const reports = planProviderWork(matrix, [...group].map(([row, [provider]]) => ({ row, provider, evidence: completeShape })));
  for (const [n, [provider, doc]] of group) {
    const row = matrix.rows.find(r => r.row === n);
    const record = links.rows.find(r => r.row === n);
    assert.ok(record.links.some(l => l.role === 'provider' && l.label === provider));
    assert.deepEqual(row.evidence.externalOnly, { type: 'documented-iframe', source: doc });
    assert.equal(row.nativeEvidence, null);
    const report = reports.find(r => r.row === n);
    assert.equal(report.action, 'web-embed-only');
    assert.equal(report.grade, 'C');
    assert.equal(report.provider, undefined);
    assert.doesNotMatch(JSON.stringify(report), /evidence-offline-|episode-2/);
  }
});

test('public metadata permission cannot replace native permission, contract or a cleared fixture', () => {
  const evaluation = validateNativeLead(metadataOnly);
  assert.equal(evaluation.ready, false);
  for (const code of ['NATIVE_PERMISSION', 'NATIVE_INTERFACE', 'FIXTURE_AUTHORIZATION', 'FIXTURE_DELIVERY']) {
    assert.ok(evaluation.blockers.includes(code));
  }
  // An embed authorization is not a direct-HTTPS fixture, even with exact
  // episode and language identity and the desired native format label.
  const iframe = structuredClone(completeShape);
  iframe.fixture.delivery = 'iframe';
  assert.deepEqual(validateNativeLead(iframe), { ready: false, blockers: ['FIXTURE_DELIVERY'] });
});

test('the bridge does not treat an iframe, browser URL or unapproved origin as native media', async () => {
  for (const [url, pattern] of [
    ['https://web-only.invalid/embed/exact-episode', /Unapproved media origin/],
    ['https://native.invalid/player.html', /Media URL contradicts format/],
    ['blob:https://native.invalid/browser-local', /Unapproved media origin/]
  ]) {
    let verifications = 0, fallbacks = 0;
    const resolveMedia = createPlaybackBridge({
      primary: {
        mediaOrigins: ['https://native.invalid'],
        resolve: async q => ({ ...q, status: 'available', renditions: [{url, streamType: 'hls', subtitles: []}] })
      },
      fallback: {
        mediaOrigins: ['https://fallback.invalid'],
        resolve: async q => { fallbacks++; return { ...q, status: 'unavailable' }; }
      },
      verify: async () => { verifications++; return true; }
    });
    await assert.rejects(resolveMedia(request), pattern);
    assert.equal(verifications, 0);
    assert.equal(fallbacks, 0);
  }
});
