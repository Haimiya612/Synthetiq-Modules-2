// Adapt already-authorized, offset-based catalogue reads to createAnimeDiscovery.loadFeed.
// readWindow is a local boundary, not a provider API: map documented fields to
// {offset, total, items}. The offset must come from the response, not the request.
// Only use sources with exact totals, stable ordering, and fixed-size windows.
export function createOffsetFeedLoader({pageSize, readWindow} = {}) {
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 50 || typeof readWindow !== 'function') {
    throw Error('Invalid offset feed configuration');
  }

  return async function loadFeed(feedId, page) {
    if (typeof feedId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(feedId) ||
        !Number.isSafeInteger(page) || page < 1 || page > 1000000) {
      throw Error('Invalid offset feed request');
    }
    const offset = (page - 1) * pageSize;
    const window = await readWindow(feedId, {offset, limit: pageSize});
    if (!window || window.offset !== offset || !Number.isSafeInteger(window.total) ||
        window.total < 0 || !Array.isArray(window.items)) {
      throw Error('Invalid provider offset or total');
    }
    const remaining = Math.max(0, window.total - offset);
    if (window.items.length !== Math.min(pageSize, remaining)) {
      throw Error('Provider row count disagrees with offset and total');
    }
    const seen = new Set(), items = [];
    // Project only baseline card fields. Never expose provider response envelopes.
    for (const card of window.items) {
      if (!card || typeof card.id !== 'string' || !card.id.trim() || card.id.length > 1024 ||
          card.id !== card.href || seen.has(card.id) || typeof card.title !== 'string' ||
          !card.title.trim() || card.title.length > 400 || typeof card.image !== 'string' ||
          card.image.length > 4096) {
        throw Error('Invalid or duplicate provider card');
      }
      seen.add(card.id);
      items.push({id: card.id, href: card.href, title: card.title, image: card.image});
    }
    return {items, page, hasMore: remaining > items.length};
  };
}
