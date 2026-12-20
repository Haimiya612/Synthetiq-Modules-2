import test from 'node:test';
import assert from 'node:assert/strict';
import {createOffsetFeedLoader} from '../src/anime/offset-feed.mjs';
import {createAnimeDiscovery} from '../src/anime/shared-home.mjs';

// Fabricated metadata only. No hosts are contacted.
function card(id) {
  const ref = 'https://catalogue.invalid/items/' + id;
  return {id: ref, href: ref, title: 'Title ' + id, image: '', extra: 'internal'};
}
const rows = Array.from({length: 6}, (_, i) => card(i));
const baseline = ({id, href, title, image}) => ({id, href, title, image});
function fixture(total, calls) {
  return createOffsetFeedLoader({pageSize: 2, readWindow: async (id, {offset, limit}) => {
    calls.push([id, offset, limit]);
    return {offset, total, items: rows.slice(0, total).slice(offset, offset + limit)};
  }});
}
test('matches one-based V4 Home and feed without a network or Player dependency', async () => {
  const calls = [];
  const d = createAnimeDiscovery({feedIds: ['all', 'season'], loadFeed: fixture(5, calls),
    loadHome: async () => ({sections: []}), loadSearch: async () => []});
  const all = (await d.discoveryHome()).sections[0];
  assert.deepEqual(all.items, rows.slice(0, 2).map(baseline));
  assert.deepEqual(all.viewAll, {mode: 'feed', feedId: 'all'});
  assert.equal((await d.discoveryFeed('all', 1)).hasMore, true);
  assert.deepEqual(await d.discoveryFeed('season', 3), {items: [baseline(rows[4])], page: 3, hasMore: false});
  assert.deepEqual(await d.discoveryFeed('season', 4), {items: [], page: 4, hasMore: false});
  assert.deepEqual(calls, [['all', 0, 2], ['season', 4, 2], ['season', 6, 2]]);
});
test('full final page and a truly empty source do not advertise a next page', async () => {
  assert.deepEqual(await fixture(4, [])('all', 2),
    {items: rows.slice(2, 4).map(baseline), page: 2, hasMore: false});
  assert.deepEqual(await fixture(0, [])('all', 1), {items: [], page: 1, hasMore: false});
});
test('bad configuration, page and feed identifier do not trigger reads', async () => {
  let reads = 0;
  const readWindow = () => { reads++; };
  for (const pageSize of [0, -1, 0.5, 51, '2', NaN])
    assert.throws(() => createOffsetFeedLoader({pageSize, readWindow}), /configuration/);
  assert.throws(() => createOffsetFeedLoader({pageSize: 2}), /configuration/);
  const load = createOffsetFeedLoader({pageSize: 50, readWindow});
  for (const p of [0, -1, 1.5, '2', 1000001, NaN]) await assert.rejects(load('all', p), /request/);
  for (const id of ['', '../feed', ':other', 2]) await assert.rejects(load(id, 1), /request/);
  assert.equal(reads, 0);
});
test('wrong offsets, noninteger/missing totals and inconsistent row counts fail closed', async () => {
  const invalid = [
    null, {total: 4, items: rows.slice(0, 2)}, {offset: 0, total: 4, items: rows.slice(0, 2)},
    {offset: 2, total: '4', items: []}, {offset: 2, total: -1, items: []},
    {offset: 2, total: 4.5, items: []}, {offset: 2, total: 2 ** 53, items: []},
    {offset: 2, total: 4, items: []}, {offset: 2, total: 5, items: [rows[2]]},
    {offset: 2, total: 3, items: rows.slice(2, 4)}, {offset: 2, total: 6, items: rows.slice(2, 5)},
    {offset: 2, total: 2, items: [rows[2]]}, {offset: 2, total: 2, items: null}
  ];
  for (const w of invalid) {
    const load = createOffsetFeedLoader({pageSize: 2, readWindow: () => w});
    await assert.rejects(load('all', 2), /offset|total|count/);
  }
});
test('requires complete, distinct stable card refs inside each window', async () => {
  const bad = [null, {}, {...rows[1], href: rows[2].href}, {...rows[1], id: '', href: ''},
    {...rows[1], image: null}, {...rows[1], title: '  '}, rows[0]];
  for (const second of bad) {
    const load = createOffsetFeedLoader({pageSize: 2, readWindow: () => ({offset: 0, total: 2, items: [rows[0], second]})});
    await assert.rejects(load('all', 1), /provider card/);
  }
});
test('does not convert a source failure into a misleading empty or cached terminal page', async () => {
  let attempts = 0;
  const load = createOffsetFeedLoader({pageSize: 1, readWindow: () => {
    if (!attempts++) throw Error('Catalogue unavailable');
    return {offset: 0, total: 1, items: [rows[0]]};
  }});
  await assert.rejects(load('all', 1), /unavailable/);
  const first = await load('all', 1);
  first.items[0].title = 'mutated';
  assert.deepEqual((await load('all', 1)).items, [baseline(rows[0])]);
});
