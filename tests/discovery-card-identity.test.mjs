import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAnimeDiscovery } from '../src/anime/shared-home.mjs';

// Two separate works can legitimately share a display title. The stable item
// reference, not the label, artwork or list position, determines identity.
const card = (slug, title = 'Twin Title', art = slug) => ({
  id: 'https://catalogue.invalid/title/' + slug,
  href: 'https://catalogue.invalid/title/' + slug,
  title,
  image: 'https://catalogue.invalid/art/' + art + '.jpg'
});
const first = card('first');
const second = card('second');
const repeated = card('first', 'Renamed in source', 'replacement');

const surfaces = {
  Home: {
    load: 'loadHome',
    wrap: items => ({ sections: [{ id: 'featured', title: 'Featured', style: 'hero', items }] }),
    read: async a => (await a.discoveryHome()).sections[0].items
  },
  feed: {
    load: 'loadFeed',
    wrap: items => ({ page: 1, items, hasMore: false }),
    read: async a => (await a.discoveryFeed('all', 1)).items
  },
  search: {
    load: 'loadSearch',
    wrap: items => items,
    read: a => a.searchResults('twin')
  }
};

for (const [name, { load, wrap, read }] of Object.entries(surfaces)) {
  test(name + ': reject a repeated ID despite changed metadata; accept homonyms on retry', async () => {
    let loads = 0;
    const adapter = createAnimeDiscovery({
      now: () => 0,
      feedIds: ['all'],
      loadHome: async () => ({ sections: [] }),
      loadFeed: async () => ({ page: 1, items: [], hasMore: false }),
      loadSearch: async () => [],
      [load]: async () => wrap(++loads === 1 ? [first, second, repeated] : [first, second])
    });

    await assert.rejects(() => read(adapter), /duplicate discovery card/i);
    // Same request and instant: the failed response must not be cached.
    assert.deepEqual(await read(adapter), [first, second]);
    assert.equal(loads, 2);
  });
}
