import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { build as buildPublished, discoveryRuntime } from '../scripts/build-reanime-cz-episode-list.mjs';
import { build } from '../scripts/build-reanime-cz-discovery-refresh.mjs';

const overlay = await readFile(new URL('../src/anime/reanime-cz-catalogue-pagination.mjs', import.meta.url), 'utf8');
const source = await discoveryRuntime([overlay]);
const origin = 'https://reanime.cz';

function page(ids, total = 53) {
  const rows = ids.map(id => '{anime_id:"title-' + id + '",title:{english:"Title ' + id +
    '"},cover_image:{extra_large:"https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/cover.jpg"},genres:["Romance"]}');
  const html = '<main><h2>Results</h2><span>' + total + '</span> results found</main>' +
    '<script>const response={initial:{results:[' + rows.join(',') + '],total:' + total + '}};</script>';
  return { ok: true, status: 200, bodyBytes: html.length, text: async () => html };
}

function ids(offset, count = 24) { return Array.from({ length: count }, (_, index) => offset + index); }

function runtime(fetcher, clock = () => 1, code = source) {
  const context = vm.createContext({
    Date: { now: clock },
    fetchv2: (url, ...args) => fetcher(new URL(url), ...args)
  });
  vm.runInContext(code, context);
  return context;
}

test('rejects partly overlapping and reordered pages, then reopens from an exact fresh first page', async () => {
  let first = 0;
  const player = runtime(url => {
    const offset = Number(url.searchParams.get('offset'));
    if (offset === 0) return page(ids(first));
    if (offset === 24) return page(first ? ids(first + 24) : [...ids(24, 23), 3].reverse());
    throw Error('Unexpected request');
  });
  const initial = await player.discoveryFeed('all', 1);
  assert.equal(initial.items[0].id, origin + '/anime/title-0');
  await assert.rejects(player.discoveryFeed('all', 2), /Catalogue changed/);
  await assert.rejects(player.discoveryFeed('all', 3), /Catalogue changed/);
  first = 200;
  const one = await player.discoveryFeed('all', 1);
  const two = await player.discoveryFeed('all', 2);
  assert.equal(one.items[0].href, origin + '/anime/title-200');
  assert.equal(two.items[0].href, origin + '/anime/title-224');
  assert.equal(new Set([...one.items, ...two.items].map(item => item.id)).size, 48);
});

test('keeps independent feed identities, coalesces requests and reports genuine exhaustion', async () => {
  const calls = [];
  const player = runtime(url => {
    calls.push(url.href);
    const offset = Number(url.searchParams.get('offset'));
    const total = url.searchParams.has('genre') ? 30 : 53;
    return page(ids(offset, Math.max(0, Math.min(24, total - offset))), total);
  });
  const [a, b] = await Promise.all([player.discoveryFeed('all', 1), player.discoveryFeed('all', 1)]);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(calls.length, 1);
  assert.equal((await player.discoveryFeed('genre-romance', 1)).items[0].id, a.items[0].id);
  const last = await player.discoveryFeed('genre-romance', 2);
  assert.equal(last.items.length, 6);
  assert.equal(last.hasMore, false);
  const end = await player.discoveryFeed('genre-romance', 3);
  assert.equal(end.items.length, 0);
  assert.equal(end.hasMore, false);
  assert.equal((await player.discoveryFeed('all', 2)).hasMore, true);
  assert.equal((await player.discoveryFeed('all', 3)).items.length, 5);
});

test('rejects changed totals, while a transport error allows retry of the same page', async () => {
  let response = 0;
  const player = runtime(url => {
    const offset = Number(url.searchParams.get('offset'));
    if (offset === 0) return page(ids(0));
    response++;
    if (response === 1) return { ok: false, status: 503 };
    if (response === 2) return page(ids(24));
    return page(ids(48, 6), 54);
  });
  await player.discoveryFeed('all', 1);
  await assert.rejects(player.discoveryFeed('all', 2), /HTTP/);
  assert.equal((await player.discoveryFeed('all', 2)).items.length, 24);
  await assert.rejects(player.discoveryFeed('all', 3), /Catalogue changed/);
});

test('late response from an expired feed cannot populate the replacement', async () => {
  let now = 1;
  let release;
  let started;
  const entered = new Promise(resolve => { started = resolve; });
  const player = runtime(url => {
    const offset = Number(url.searchParams.get('offset'));
    if (offset === 0) return page(ids(now > 60_000 ? 200 : 0));
    if (release) return page(ids(224));
    return new Promise(resolve => { release = resolve; started(); });
  }, () => now);
  await player.discoveryFeed('all', 1);
  const obsolete = assert.rejects(player.discoveryFeed('all', 2), /Catalogue changed/);
  await entered;
  now += 60_001;
  const replacement = player.discoveryFeed('all', 1);
  release(page(ids(24)));
  await obsolete;
  assert.equal((await replacement).items[0].id, origin + '/anime/title-200');
  assert.equal((await player.discoveryFeed('all', 2)).items[0].id, origin + '/anime/title-224');
});

test('packs the actual V4 candidate without changing beta.15 bytes or package identity', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'reanime-candidate-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const published = join(directory, 'published.zip');
  const candidate = join(directory, 'candidate.zip');
  await buildPublished(published);
  assert.ok((await readFile(published)).equals(await readFile(new URL('../modules/reanime-0.1.0-beta.15.zip', import.meta.url))));
  await build(candidate);
  await assert.rejects(() => build(candidate), /EEXIST/);
  execFileSync('unzip', ['-tqq', candidate]);
  const read = (file, entry) => execFileSync('unzip', ['-p', file, 'reanime-v1/' + entry], { encoding: 'utf8' });
  const previous = JSON.parse(read(published, 'module.json'));
  const next = JSON.parse(read(candidate, 'module.json'));
  assert.deepEqual(next, { ...previous, moduleVersion: '0.1.0-beta.17' });
  assert.equal(next.contractVersion, 4);
  assert.equal(next.config.capabilities.discovery_v1, true);
  const actual = runtime(() => page(ids(0)), () => 1, read(candidate, 'index.js'));
  assert.equal((await actual.discoveryFeed('all', 1)).items.length, 24);
  await assert.rejects(actual.extractStreamUrl(origin + '/anime/title-0#metadata-episode-one', 'sub'), /Authorized playback is not available/);
});
