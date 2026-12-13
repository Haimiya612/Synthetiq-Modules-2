// Read-only lookup using Anikura's documented public catalogue API.
// This is metadata, not a discovery feed, provider module or media resolver.
const ORIGIN = 'https://anikura.club';
const LIMIT = 1048576;
const TTL = 600000;
const isId = n => Number.isSafeInteger(n) && n > 0;
const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const kinds = ['mal', 'anilist', 'tmdb', 'id'];
function text(value, max, required = false) {
  if (value == null && !required) return '';
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw Error('Invalid metadata text');
  return value.trim();
}
function artwork(value, id) {
  if (value == null || value === '') return '';
  if (typeof value !== 'string' || value.length > 512 || !new RegExp('^https://(?:www\\.)?anikura\\.club/media/anime/' + id + '/(?:poster|background)\\.(?:jpg|jpeg|png|webp)(?:\\?v=[A-Za-z0-9_-]{1,64})?$').test(value)) return '';
  return value;
}
function normalize(reply, kind, requestedId) {
  if (!isObject(reply) || reply.ok !== true || !isObject(reply.data)) throw Error('Invalid catalogue response');
  const d = reply.data;
  if (!isId(d.id) || (kind === 'id' && d.id !== requestedId)) throw Error('Catalogue identity mismatch');
  const ids = { anikura: d.id };
  if (d.ids != null) {
    if (!isObject(d.ids)) throw Error('Invalid catalogue IDs');
    if (d.ids.anikura != null && d.ids.anikura !== d.id) throw Error('Catalogue identity mismatch');
    for (const key of ['mal', 'anilist', 'tmdb']) {
      if (d.ids[key] == null) continue;
      if (!isId(d.ids[key])) throw Error('Invalid catalogue IDs');
      ids[key] = d.ids[key];
    }
    if (kind !== 'id' && ids[kind] !== undefined && ids[kind] !== requestedId) throw Error('Catalogue identity mismatch');
  }
  if (typeof d.url !== 'string' || d.url.length > 512 || !new RegExp('^https://anikura\\.club/anime/' + d.id + '/[A-Za-z0-9_-]{1,240}$').test(d.url)) throw Error('Invalid catalogue title URL');
  if (!Array.isArray(d.episodes) || d.episodes.length > 5000) throw Error('Invalid episode metadata');
  const seen = new Set();
  const episodes = d.episodes.map(e => {
    if (!isObject(e) || !isId(e.number) || e.number > 10000 || seen.has(e.number)) throw Error('Invalid or duplicate episode number');
    seen.add(e.number);
    return { number: e.number, href: d.url + '#metadata-episode-' + e.number, title: text(e.title, 400) || 'Episode ' + e.number, titleJapanese: text(e.title_japanese, 400), subAvailable: false, dubAvailable: false };
  }).sort((a, b) => a.number - b.number);
  return { id: d.id, ids, requested: { kind, id: requestedId, echoed: kind === 'id' || ids[kind] === requestedId }, href: d.url, title: text(d.title, 400, true), description: text(d.synopsis, 12000), image: artwork(d.poster, d.id), banner: artwork(d.banner, d.id), episodeCount: isId(d.episode_count) ? d.episode_count : null, episodes, nativePlayback: false };
}
export function createAnikuraMetadata({ fetcher, now = Date.now }) {
  if (typeof fetcher !== 'function' || typeof now !== 'function') throw Error('Invalid metadata configuration');
  const cache = new Map(), pending = new Map();
  const copy = x => JSON.parse(JSON.stringify(x));
  return { async lookup(kind, id) {
    if (!kinds.includes(kind) || !isId(id)) throw Error('Invalid catalogue lookup');
    const key = kind + '=' + id;
    const saved = cache.get(key), age = saved ? now() - saved.at : -1;
    if (saved && age >= 0 && age < TTL) return copy(saved.value);
    if (pending.has(key)) return copy(await pending.get(key));
    if (pending.size >= 2) throw Error('Catalogue busy');
    const endpoint = ORIGIN + '/api/v1/catalog?' + key;
    const task = Promise.resolve().then(async () => {
      const r = await fetcher(endpoint, { Accept: 'application/json' }, 'GET', null, { followRedirects: true, maxBytesHint: LIMIT });
      if (r?.status !== 200 || !r.ok || r.bodyDropped || r.bodyBytes > LIMIT || (r.finalUrlKnown && r.finalUrl !== endpoint)) throw Error('Catalogue transport failed');
      let reply; try { reply = await r.json(); } catch { throw Error('Catalogue JSON invalid'); }
      const value = normalize(reply, kind, id);
      cache.delete(key); cache.set(key, { value, at: now() });
      while (cache.size > 16) cache.delete(cache.keys().next().value);
      return value;
    });
    pending.set(key, task);
    try { return copy(await task); } finally { if (pending.get(key) === task) pending.delete(key); }
  } };
}
