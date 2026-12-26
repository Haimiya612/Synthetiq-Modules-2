// Offset-based pages share a catalogue revision until the user refreshes it.
// The existing Home reset clears this state, including in-flight results.
const catalogueState17 = Symbol('Re:ANIME catalogue revision');
const catalogueFreshness17 = 60_000;

remoteCatalogue = async function (id, page) {
  const genre = remoteGenres.get(id);
  if (id !== 'all' && !genre) throw Error('Invalid catalogue feed');
  if (!Number.isSafeInteger(page) || page < 1) throw Error('Invalid page');
  const offset = (page - 1) * cataloguePageSize;
  if (!Number.isSafeInteger(offset)) throw Error('Invalid page');

  let generation = remotePages.get(catalogueState17);
  if (!generation) {
    generation = new Map();
    remotePages.set(catalogueState17, generation);
  }
  const now = Date.now();
  let feed = generation.get(id);
  const age = feed ? now - feed.startedAt : 0;
  if (!feed || (page === 1 && (feed.changed || age < 0 || age >= catalogueFreshness17))) {
    feed = { startedAt: now, total: undefined, changed: false, accepted: new Map(), seen: new Set(), pending: new Map() };
    generation.set(id, feed);
  }
  if (feed.changed) throw Error('Catalogue changed. Reopen this feed to refresh.');
  if (feed.accepted.has(page)) return feed.accepted.get(page);
  if (feed.pending.has(page)) return feed.pending.get(page);

  const url = base + '/search?' + (genre ? 'genre=' + encodeURIComponent(genre.title) + '&' : '')
    + 'limit=' + cataloguePageSize + '&offset=' + offset;
  const pending = (async () => {
    const result = await read(url, html => cataloguePage(html, offset, genre));
    if (remotePages.get(catalogueState17) !== generation || generation.get(id) !== feed) {
      throw Error('Catalogue changed. Reopen this feed to refresh.');
    }
    if (feed.changed || (feed.total !== undefined && result.total !== feed.total)
        || result.items.some(item => feed.seen.has(item.id))) {
      feed.changed = true;
      throw Error('Catalogue changed. Reopen this feed to refresh.');
    }
    feed.total = result.total;
    for (const item of result.items) feed.seen.add(item.id);
    const value = {
      items: result.items, page,
      hasMore: result.items.length > 0 && offset + result.items.length < result.total
    };
    feed.accepted.set(page, value);
    return value;
  })();
  feed.pending.set(page, pending);
  try { return await pending; }
  finally { feed.pending.delete(page); }
};
