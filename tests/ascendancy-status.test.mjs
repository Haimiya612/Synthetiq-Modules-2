import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { pendingScoutWork } from '../scripts/provider-queue.mjs';

const json = file => readFile(new URL('../' + file, import.meta.url), 'utf8').then(JSON.parse);

test('keeps historically assessed providers out of fresh scouting and preserves distinct aliases', async () => {
  const ledger = await json('catalog/PROVIDER_STATUS.json');
  const jobs = [
    { row: 6, names: ['animepahe'] },
    { row: 8, names: ['Re:ANIME', 'AniDream', 'Unscreened'], action: 'await-external-contract' },
    { row: 21, names: ['KickAssAnime'] }
  ];
  assert.deepEqual(pendingScoutWork(jobs, ledger), [{ ...jobs[1], names: ['Unscreened'] }]);
  assert.throws(() => pendingScoutWork(jobs, { ...ledger, providers: [...ledger.providers, ledger.providers[0]] }), /ambiguous status/);
});

test('current receipts cover the archived and newly discovered addresses without certifying native playback', async () => {
  const inventory = await json('catalog/PROVIDER_INVENTORY.json');
  const [ledger, receipt, candidate] = await Promise.all([
    json(inventory.statusLedger), json(inventory.browserReceipt), json('catalog/reanime-discovery-beta17-verification.json')
  ]);
  const observed = [...receipt.providers, ...receipt.listingChanges];
  const identity = record => record.provider + ' ' + (record.url ?? record.address);
  assert.deepEqual(ledger.providers.map(identity), observed.map(identity));
  assert.equal(ledger.providers.length, new Set(ledger.providers.map(identity)).size);
  assert.equal(receipt.trackedRows, inventory.trackedAnimeRows);
  assert.equal(receipt.providers.length, inventory.originalAnimeProviderAddresses);
  assert.equal(ledger.providers.find(item => item.provider === 'Itasha').status, 'SKIPPED_ACCESS_RESTRICTION');
  assert.equal(ledger.providers.find(item => item.provider === 'AnimeHeaven').status, 'SKIPPED_PERMISSION_UNCLEAR');
  const ready = ledger.providers.filter(item => item.status === 'READY_FOR_DEVICE_TEST');
  assert.equal(ready.length, 1);
  assert.equal(ready[0].module.version, candidate.version);
  assert.equal(ready[0].module.scope, 'discovery-only');
  assert.equal(ready[0].validation.playerImport, 'NOT TESTED');
  assert.ok(ledger.providers.every(item => item.validation.nativePlayback === 'NOT TESTED'));
});

test('fresh anime listing refresh accounts for the current page and does not reopen unchanged providers', async () => {
  const inventory = await json('catalog/PROVIDER_INVENTORY.json');
  const receipt = await json(inventory.latestListingRefresh);
  assert.equal(receipt.source, inventory.source);
  assert.equal(receipt.listingStatus, 200);
  assert.equal(receipt.renderedLinks, 152);
  assert.equal(receipt.trackedRows, 0);
  assert.deepEqual(receipt.providers, []);
  assert.deepEqual(receipt.listingChanges, []);
  assert.deepEqual(receipt.previouslyScreened.map(row => row.provider), ['KickAssAnime', 'Lunar', 'AnimeHeaven']);
  assert.ok(receipt.previouslyScreened.every(row => row.status && row.previous !== undefined));
});

test('supplemental screenshot intake stays separate and cannot imply provider playback', async () => {
  const receipt = await json('catalog/intake/screenshot-provider-reassessment-2026-12-27.json');
  assert.equal(receipt.source, 'owner-provided anime-provider screenshots');
  assert.deepEqual(receipt.candidates.map(item => item.provider), ['Kuudere', 'AnimeWorld', 'Animetsu', 'AniWorld']);
  assert.equal(new Set(receipt.candidates.map(item => item.provider)).size, receipt.candidates.length);
  assert.ok(receipt.candidates.every(item => item.module === null));
  assert.ok(receipt.candidates.every(item => item.validation.nativePlayback === 'NOT TESTED'));
  assert.equal(receipt.candidates.find(item => item.provider === 'AniWorld').currentStatus, 'SKIPPED_ACCESS_RESTRICTION');
  assert.match(receipt.candidates.find(item => item.provider === 'AniWorld').findings.join(' '), /automated content collection/);
  assert.equal(receipt.candidates.find(item => item.provider === 'Kuudere').validation.providerIdentity, 'BLOCKED');
  assert.equal(receipt.candidates.find(item => item.provider === 'Animetsu').validation.providerOwnedIntegration, 'NOT TESTED');
});

test('all screenshot names are deduplicated against the complete FMHY provider ledger', async () => {
  const intake = await json('catalog/intake/screenshot-provider-inventory-2026-12-27.json');
  const ledger = await json('catalog/PROVIDER_STATUS.json');
  const inventory = await json('catalog/PROVIDER_INVENTORY.json');
  const normalize = value => value.toLocaleLowerCase('en-US').replace(/[^a-z0-9]/g, '');
  const names = intake.candidates.map(item => normalize(item.name));
  const ledgerNames = new Map(ledger.providers.map(item => [normalize(item.provider), item.provider]));
  const exactMatches = intake.candidates.filter(item => item.fmhyMatch !== null);
  assert.equal(names.length, 66);
  assert.equal(new Set(names).size, names.length);
  assert.equal(intake.exactNormalizedMatches, 19);
  assert.equal(intake.unmatchedNames, 47);
  assert.deepEqual(inventory.supplementalScreenshotIntake, {
    file: 'catalog/intake/screenshot-provider-inventory-2026-12-27.json',
    distinctNames: 66,
    exactNormalizedMatchesToFmhyLedger: 19,
    unmatchedNamesAndAliases: 47,
    assessedUnmatchedNames: 32,
    newUninvestigatedNames: 11,
    possibleAliasesPendingConfirmation: 2,
    scopeReviewNames: 2,
    ownerAuthorizationClaim: 'Retained as owner assertion; provider-controlled routes, contrary terms exceptions, and exact media rights still require evidence.'
  });
  assert.equal(exactMatches.length, intake.exactNormalizedMatches);
  assert.ok(exactMatches.every(item => ledgerNames.get(normalize(item.name)) === item.fmhyMatch));
  assert.ok(intake.candidates.every(item => item.status !== 'PASS_MODULE'));
});

test('screenshot provider follow-up evidence preserves unresolved ownership and playback gates', async () => {
  const files = [
    'catalog/intake/screenshot-anikoto-reassessment-2026-12-27.json',
    'catalog/intake/screenshot-anikuro-anibd-animeyubi-reassessment-2026-12-27.json',
    'catalog/intake/screenshot-animeyy-senshi-reassessment-2026-12-27.json',
    'catalog/intake/screenshot-anime-realms-animehub-fireanime-reassessment-2026-12-27.json',
    'catalog/intake/screenshot-animeloads-1anime-fanime-reassessment-2026-12-27.json',
    'catalog/intake/screenshot-animedao-anime-dunya-anime-episode-series-reassessment-2026-12-27.json',
    'catalog/intake/screenshot-animegers-animeya-animelons-reassessment-2026-12-27.json',
    'catalog/intake/screenshot-aniversehd-voxani-streamx-reassessment-2026-12-27.json',
    'catalog/intake/screenshot-anitaro-animovitch-kayoanimetv-reassessment-2026-12-27.json',
    'catalog/intake/screenshot-animedekho-reassessment-2026-12-27.json',
    'catalog/intake/screenshot-rive-anime-ramenflix-anivibe-reassessment-2026-12-27.json'
  ];
  const receipts = await Promise.all(files.map(json));
  const anikoto = receipts[0];
  const providers = receipts.slice(1).flatMap(receipt => receipt.candidates);
  assert.deepEqual([anikoto.provider, ...providers.map(item => item.provider)].sort(), ['1Anime', 'Anibd', 'Anikoto', 'Anikuro', 'Anime-Loads', 'Anime Realms', 'Anime-Dunya', 'AnimeDao', 'AnimeDekho', 'AnimeEpisodeSeries', 'Animegers', 'AnimeHub', 'AnimeYY', 'Animeya', 'Animeyubi', 'Animelons', 'AniverseHD', 'Anitaro', 'Animovitch', 'AniVibe', 'Fanime', 'FireAnime', 'Kayoanimetv', 'RamenFlix', 'Rive Anime', 'Senshi', 'StreamX', 'VoxAni'].sort());
  assert.ok(providers.every(item => item.module === undefined));
  assert.ok(providers.every(item => item.nativePlayback === 'NOT TESTED'));
  assert.ok(providers.every(item => item.providerPermission === 'NOT_ESTABLISHED'));
  assert.equal(anikoto.providerPermission, 'NOT ESTABLISHED');
  assert.equal(anikoto.nativePlayback, 'NOT TESTED');
});
