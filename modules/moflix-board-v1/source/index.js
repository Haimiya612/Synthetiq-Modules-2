// Bundled into each module. No remote code or new runtime APIs.
globalThis.__trioMedia = (() => {
  const parked = Object.create(null);
  function absolute(value, base) {
    if (/^https?:\/\//i.test(value)) return value;
    if (value.indexOf('//') === 0) return 'https:' + value;
    const origin = (base.match(/^https?:\/\/[^/]+/i) || [''])[0];
    if (value[0] === '/') return origin + value;
    const joined = base.split('?')[0].replace(/[^/]*$/, '') + value;
    const suffix = joined.slice(origin.length), parts = suffix.split('/'), clean = [];
    for (const part of parts) { if (part === '..') clean.pop(); else if (part !== '.') clean.push(part); }
    return origin + clean.join('/');
  }
  async function get(url, headers, deadline, range) {
    for (let hop = 0; hop < 5; hop++) {
      const host = (url.match(/^https?:\/\/([^/]+)/i) || [])[1];
      if (!host || Date.now() >= deadline || parked[host] > Date.now()) return null;
      const h = Object.assign({}, headers, range ? { Range: 'bytes=0-1023' } : {});
      let timer;
      let r = await Promise.race([
        fetchv2(url, h, 'GET', null, { followRedirects: false, maxBytesHint: range ? 2048 : 1048576 }),
        new Promise(resolve => { timer = setTimeout(() => resolve(null), Math.max(1, deadline - Date.now())); })
      ]).finally(() => { if (typeof clearTimeout === 'function') clearTimeout(timer); });
      if (!r) return null;
      const status = Number(r.status), rh = r.headers || {};
      if (status === 429 || status === 403) { parked[host] = Date.now() + 900000; return null; }
      const loc = rh.location || rh.Location;
      if (status >= 300 && status < 400 && loc) { url = absolute(loc, url); continue; }
      if (!(status >= 200 && status < 300)) return null;
      if (!range && !r.body && Date.now() < deadline) {
        let bodyTimer;
        r = await Promise.race([
          fetchv2(url, h, 'GET', null, { followRedirects: true, maxBytesHint: 1048576 }),
          new Promise(resolve => { bodyTimer = setTimeout(() => resolve(null), Math.max(1, deadline - Date.now())); })
        ]).finally(() => { if (typeof clearTimeout === 'function') clearTimeout(bodyTimer); });
        if (!r || Number(r.status) < 200 || Number(r.status) >= 300) return null;
      }
      let body = typeof r.body === 'string' ? r.body : '';
      if (!body && typeof r.text === 'function') body = await r.text();
      return { url, body: body || '', type: String(rh['content-type'] || rh['Content-Type'] || '') };
    }
    return null;
  }
  async function check(candidate, deadline) {
    const headers = candidate.headers || {};
    const hls = candidate.streamType === 'hls' || /\.m3u8(?:[?#]|$)/i.test(candidate.url);
    const r = await get(candidate.url, headers, deadline, !hls);
    if (!r || /text\/html|image\//i.test(r.type) || /^\s*(?:<!doctype|<html)/i.test(r.body)) return null;
    if (!hls) {
      if (!/video\/|application\/octet-stream/i.test(r.type) && !/ftyp/.test(r.body.slice(0, 32))) return null;
      return Object.assign({}, candidate, { url: r.url, streamType: 'mp4', qualities: [{ label: 'Auto', url: r.url, headers }] });
    }
    if (!/^\s*#EXTM3U/.test(r.body)) return null;
    const variants = [];
    const re = /#EXT-X-STREAM-INF:([^\r\n]*)[\r\n]+([^#\r\n][^\r\n]*)/g;
    let m;
    while ((m = re.exec(r.body))) {
      const height = Number((m[1].match(/RESOLUTION=\d+x(\d+)/i) || [])[1]) || 0;
      variants.push({ label: height ? height + 'p' : 'Auto', height, url: absolute(m[2].trim(), r.url), headers });
    }
    const checked = [];
    for (const v of variants.length ? variants : [{ label: 'Auto', url: r.url, headers }]) {
      if (Date.now() >= deadline) break;
      const p = variants.length ? await get(v.url, headers, deadline, false) : r;
      if (!p || !/^\s*#EXTM3U/.test(p.body) || /\.(?:jpg|jpeg|png|webp)(?:[?#\s]|$)/i.test(p.body)) continue;
      const segment = p.body.split(/\r?\n/).map(x => x.trim()).find(x => x && x[0] !== '#');
      if (!segment || !/#EXTINF:/.test(p.body)) continue;
      const bytes = await get(absolute(segment, p.url), headers, deadline, true);
      if (!bytes || /image\/|text\/html/i.test(bytes.type) || /^\s*(?:<!doctype|<html)/i.test(bytes.body)) continue;
      if (!/video\/|application\/octet-stream/i.test(bytes.type) && bytes.body[0] !== 'G' && !/styp|ftyp|moof/.test(bytes.body.slice(0, 40))) continue;
      checked.push(Object.assign({}, v, { url: p.url }));
    }
    if (!checked.length) return null;
    checked.sort((a, b) => (b.height || 0) - (a.height || 0));
    const externalAudio = /#EXT-X-MEDIA:.*TYPE=AUDIO.*URI=/i.test(r.body);
    if (externalAudio) return Object.assign({}, candidate, { url: r.url, streamType: 'hls', qualities: [{ label: 'Auto', url: r.url, headers }] });
    return Object.assign({}, candidate, { url: checked[0].url, streamType: 'hls', qualities: checked });
  }
  function result(rows, lang) {
    const seen = Object.create(null);
    const servers = rows.filter(r => {
      const key = r.url + JSON.stringify(r.headers || {}) + JSON.stringify(r.subtitles || []);
      if (seen[key]) return false; seen[key] = true; return true;
    }).map((r, i) => Object.assign({}, r, {
      id: 'server-' + (i + 1),
      name: r.name || 'Server ' + (i + 1),
      lang,
      streams: r.qualities.flatMap(q => [q.label, q.url]),
      subtitles: r.subtitles || []
    }));
    if (!servers.length) return { streams: [], servers: [], subtitles: [], lang };
    const first = servers[0];
    return Object.assign({}, first, { servers, streams: first.qualities.flatMap(q => [q.label, q.url]) });
  }
  return { absolute, get, check, result };
})();

(() => {
  'use strict';

  const MODULE_NAME = 'Moflix Board';
  const SITES = [
    'https://moflix-board.forum',
    'https://www.moflix-board.forum',
    'https://moflix-board.link',
  ];
  const SITE = SITES[0];
  const USER_AGENT =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

  const LANG_LABELS = { '1': 'Deutsch', '2': 'EN Subs', '3': 'DE Subs' };
  const TRACK_KEYS = { de: '1', 'ja+en': '2', 'en+ja': '2', 'ja+de': '3' };
  const HOSTER_PRIORITY = ['Vidmoly', 'Filemoon', 'VOE', 'Doodstream'];
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  const SERIES_PREFIXES = ['serien', 'serie', 'anime', 'show', 'title', 'threads', 'thread'];
  const MOVIE_PREFIXES = ['filme', 'film', 'movie', 'title', 'threads', 'thread'];
  const HOME_PATHS = ['/', '/forum', '/serien', '/shows', '/catalog', '/katalog/A'];
  const POPULAR_PATHS = ['/beliebte-serien', '/trending', '/popular', '/top', '/serien', '/forum'];
  const GENRE_PREFIXES = ['/genre/', '/genres/', '/category/', '/categories/', '/serien/', '/filme/', '/forums/'];
  const SEARCH_PATHS = [
    '/suche?term={q}&type=shows',
    '/search?q={q}',
    '/search?term={q}',
    '/index.php?search={q}',
  ];
  const SUGGEST_PATHS = [
    '/api/search/suggest?term={q}',
    '/api/search?q={q}',
    '/search.json?q={q}',
  ];

  const streamCache = Object.create(null);
  const hostParked = Object.create(null);
  const slugAlias = Object.create(null);
  const catalogInFlight = Object.create(null);
  const HOST_COOLDOWN_MS = 10 * 60 * 1000;

  let activeBase = SITE;

  function log(msg) {
    try { console.log('[' + MODULE_NAME + '] ' + String(msg || '')); } catch (_) {}
  }

  function hostOf(url) {
    return (String(url || '').match(/^https?:\/\/([^/]+)/i) || [])[1] || '';
  }

  function originOf(url) {
    return (String(url || '').match(/^https?:\/\/[^/]+/i) || [''])[0];
  }

  function headerValue(headers, name) {
    if (!headers) return '';
    const lower = String(name || '').toLowerCase();
    if (typeof headers.get === 'function') {
      try {
        const v = headers.get(name) || headers.get(lower);
        if (v) return v;
      } catch (_) {}
    }
    if (typeof headers === 'object') {
      for (const k of Object.keys(headers)) {
        if (k.toLowerCase() === lower) return String(headers[k] || '');
      }
    }
    return '';
  }

  function retryAfterMs(headers) {
    const secs = Number(headerValue(headers, 'retry-after'));
    return Number.isFinite(secs) && secs > 0 ? Math.min(secs * 1000, HOST_COOLDOWN_MS) : 0;
  }

  function parkHost(host, ms, why) {
    if (!host) return;
    const wait = Math.max(60000, Math.min(Number(ms) || HOST_COOLDOWN_MS, HOST_COOLDOWN_MS));
    hostParked[host] = Date.now() + wait;
    log('cooldown ' + host + ' ' + Math.round(wait / 1000) + 's' + (why ? ' (' + why + ')' : ''));
  }

  function cleanText(value) {
    return String(value == null ? '' : value)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#0?39;|&apos;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&#8230;/gi, '...')
      .replace(/&auml;|&Auml;|&ouml;|&Ouml;|&uuml;|&Uuml;|&szlig;/gi, m => ({
        '&auml;': '\u00e4', '&Auml;': '\u00c4',
        '&ouml;': '\u00f6', '&Ouml;': '\u00d6',
        '&uuml;': '\u00fc', '&Uuml;': '\u00dc',
        '&szlig;': '\u00df',
      }[m]))
      .replace(/\s+/g, ' ')
      .trim();
  }

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function isSiteHost(url) {
    return /^https?:\/\/(?:www\.)?moflix-board\.(?:forum|link)\//i.test(String(url || ''));
  }

  function toAbsolute(value, base) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.indexOf('//') === 0) return 'https:' + raw;
    const root = base || activeBase || SITE;
    if (raw.charAt(0) === '/') return root + raw;
    return root + '/' + raw;
  }

  function titleRoute(input) {
    const raw = String(input || '');
    const m = raw.match(/\/(serie|serien|anime|film|filme|movie|show|title|threads|thread)\/(?:stream\/)?([a-z0-9][a-z0-9._-]*)(?=[\/?#"'\s]|$)/i);
    if (!m || !m[2]) return null;
    const prefix = m[1].toLowerCase();
    const slug = m[2].toLowerCase().replace(/\/+$/, '');
    if (slug === 'stream' || /^(?:staffel-\d+|episode-\d+|filme?|film-\d+)$/.test(slug)) return null;
    return { prefix, slug, isMovie: /^(?:film|filme|movie)$/.test(prefix) };
  }

  function slugFromHref(input) {
    const route = titleRoute(input);
    return route ? route.slug : '';
  }

  function titleUrl(slug, isMovie, base) {
    return (base || activeBase || SITE) + (isMovie ? '/filme/' : '/serien/') + slug;
  }

  function seriesUrl(slug, base) {
    return titleUrl(slug, false, base);
  }

  function parseEpisodeHref(input) {
    const raw = toAbsolute(String(input || '').trim());
    const m = raw.match(/^https?:\/\/(?:www\.)?moflix-board\.(?:forum|link)\/(?:serie|anime|film|movie|show|title|threads|thread)\/(?:stream\/)?([a-z0-9][a-z0-9._-]*)\/(?:staffel-(\d+)\/episode-(\d+)|s(\d+)e(\d+)|filme\/film-(\d+))(?:[\/?#].*)?$/i);
    if (!m) return null;
    if (m[6]) return { slug: m[1].toLowerCase(), legacyFilm: Number(m[6]) };
    const season = Number(m[2] || m[4] || 1);
    const episode = Number(m[3] || m[5] || 1);
    return { slug: m[1].toLowerCase(), season, episode };
  }

  function channelImage(id, base) {
    if (!id) return '';
    if (/^https?:\/\//i.test(id)) return id;
    return (base || activeBase || SITE) + '/media/images/channel/desktop/' + id + '?format=jpg';
  }

  function dedupeItems(items, limit) {
    const out = [], seen = Object.create(null);
    for (const it of items || []) {
      if (!it) continue;
      const key = slugFromHref(it.href || it.id || '') || String(it.title || '').toLowerCase();
      if (!key || seen[key]) continue;
      seen[key] = true;
      out.push(it);
      if (limit && out.length >= limit) break;
    }
    return out;
  }

  /* -------------------- HTTP -------------------- */

  async function readBody(res) {
    if (!res) return '';
    if (typeof res.body === 'string' && res.body.length) return res.body;
    if (typeof res.text === 'function') {
      try {
        const text = await res.text();
        if (typeof text === 'string' && text.length) return text;
      } catch (_) {}
    }
    if (typeof res.json === 'function') {
      try { return JSON.stringify(await res.json()); } catch (_) {}
    }
    return '';
  }

  async function rawRequest(url, options) {
    const cfg = options || {};
    const host = hostOf(url);
    if (host && hostParked[host] > Date.now()) {
      return { ok: false, status: 0, body: '', headers: {}, url, parked: true };
    }
    const headers = Object.assign({
      'User-Agent': USER_AGENT,
      Accept: cfg.accept || '*/*',
      'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8',
    }, cfg.headers || {});
    const method = cfg.method || 'GET';
    const body = cfg.body == null ? null : cfg.body;
    let res = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (typeof fetchv2 === 'function') {
          res = await fetchv2(url, headers, method, body, { followRedirects: cfg.followRedirects !== false });
        } else if (typeof fetch === 'function') {
          res = await fetch(url, { method, headers, body });
        } else {
          throw new Error('No fetch available');
        }
      } catch (_) { res = null; }
      const status = Number((res && res.status) || 0);
      if (res && attempt === 0 && (status === 429 || status === 403 || status >= 500)) {
        await sleep(Math.min(retryAfterMs(res.headers) || 700, 4000));
        continue;
      }
      if (res && (status === 429 || status === 403 || status >= 500)) {
        if (isSiteHost(url)) {
          log('site fetch failed HTTP ' + status + ' (not parked)');
        } else {
          parkHost(host, retryAfterMs(res.headers) || HOST_COOLDOWN_MS, 'HTTP ' + status);
        }
      }
      break;
    }
    const status = Number((res && res.status) || 0);
    const ok = res && (res.ok === true || res.ok === 1 || (!status && res.ok !== false) || (status >= 200 && status < 400));
    const text = await readBody(res);
    return { ok: !!ok, status, body: text || '', headers: (res && res.headers) || {}, url };
  }

  async function siteRequest(pathOrUrl, options) {
    const raw = String(pathOrUrl || '');
    if (/^https?:\/\//i.test(raw) && !isSiteHost(raw)) {
      return rawRequest(raw, options);
    }
    const path = raw.replace(/^https?:\/\/(?:www\.)?moflix-board\.(?:forum|link)/i, '');
    const order = [activeBase].concat(SITES.filter(s => s !== activeBase));
    let last = { ok: false, status: 0, body: '', headers: {}, url: activeBase + path };
    for (let i = 0; i < order.length; i++) {
      const base = order[i];
      const res = await rawRequest(base + path, options);
      last = res;
      if (res && res.status >= 200 && res.status < 300 && res.body) {
        activeBase = base;
        return res;
      }
      if (res && res.status === 404) return res;
    }
    return last;
  }

  async function firstSuccessfulPath(paths, options) {
    for (const p of paths) {
      const res = await siteRequest(p, options).catch(() => null);
      if (res && res.status >= 200 && res.status < 300 && res.body) return res;
    }
    return { ok: false, status: 0, body: '', headers: {}, url: activeBase };
  }

  async function followGet(url, options) {
    let current = url;
    let res = null;
    for (let i = 0; i < 6; i++) {
      res = await rawRequest(current, Object.assign({}, options || {}, { followRedirects: false }));
      const status = Number(res.status || 0);
      if (status >= 300 && status < 400) {
        const loc = headerValue(res.headers, 'location');
        if (loc) {
          current = globalThis.__trioMedia.absolute(loc, current);
          continue;
        }
      }
      if (!res.body && status >= 200 && status < 300) {
        res = await rawRequest(current, Object.assign({}, options || {}, { followRedirects: true }));
        res.url = current;
      }
      break;
    }
    return res;
  }

  /* -------------------- parsers & fallbacks -------------------- */

  function parseJsonLdCards(html) {
    const out = [];
    const blocks = String(html || '').match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
    for (const blk of blocks) {
      const raw = blk.replace(/^<script[^>]*>|<\/script>$/gi, '').trim();
      let data = null;
      try { data = JSON.parse(raw); } catch (_) { continue; }
      const queue = Array.isArray(data) ? data.slice() : [data];
      while (queue.length) {
        const node = queue.shift();
        if (!node || typeof node !== 'object') continue;
        if (Array.isArray(node['@graph'])) queue.push(...node['@graph']);
        if (Array.isArray(node.itemListElement)) queue.push(...node.itemListElement);
        const item = node.item && typeof node.item === 'object' ? node.item : node;
        const url = item.url || item['@id'] || '';
        const route = titleRoute(url);
        const slug = route && route.slug;
        const title = cleanText(item.name || item.headline || '');
        if (slug && title) {
          const img = Array.isArray(item.image) ? item.image[0] : (item.image || '');
          const image = typeof img === 'string' ? img : (img && img.url) || '';
          const href = titleUrl(slug, route.isMovie);
          const type = route.isMovie ? 'movie' : 'tv';
          out.push({ id: href, href, title, image, poster: image, type, mediaType: type, isMovie: route.isMovie });
        }
      }
    }
    return out;
  }

  function parseSeriesCards(html) {
    const src = String(html || '');
    const out = [], seen = Object.create(null);
    const re = /href=["'](?:https?:\/\/(?:www\.)?moflix-board\.(?:forum|link))?\/(serie|serien|anime|film|filme|movie|show|title|threads|thread)\/([a-z0-9][a-z0-9._-]*)\/?["']/gi;
    const hits = [];
    let m;
    while ((m = re.exec(src))) hits.push({ prefix: m[1].toLowerCase(), slug: m[2].toLowerCase(), at: m.index });
    for (let i = 0; i < hits.length; i++) {
      const slug = hits[i].slug, prefix = hits[i].prefix;
      const key = prefix + ':' + slug;
      if (i > 0 && hits[i - 1].slug === slug && hits[i - 1].prefix === prefix) continue;
      if (slug === 'stream' || seen[key]) continue;
      let end = src.length;
      for (let j = i + 1; j < hits.length; j++) {
        if (hits[j].slug !== slug) { end = hits[j].at; break; }
      }
      const win = src.slice(hits[i].at, Math.min(end, hits[i].at + 8000));
      const channelImageMatch = win.match(/\/media\/images\/channel\/[a-z0-9-]+\/([A-Za-z0-9_-]+)\?/i);
      const imageSource = (win.match(/(?:data-src|src)=["']([^"']+)["']/i) || [])[1] || '';
      const image = channelImageMatch
        ? channelImage(channelImageMatch[1])
        : (/^(?:https?:\/\/cdn\.moflix-board\.(?:forum|link)\/|https?:\/\/[^"']*(?:poster|cover|thumb|media|avatar|tmdb))/i.test(imageSource)
          ? toAbsolute(imageSource)
          : '');
      const title =
        cleanText((win.match(/<img\b[^>]*\balt="([^"]+)"/i) || [])[1] || '') ||
        cleanText((win.match(/class="[^"]*(?:v2-poster__title|show-title|card-title|thread-title)[^"]*"[^>]*\btitle="([^"]+)"/i) || [])[1] || '') ||
        cleanText((win.match(/<h[3456][^>]*>([\s\S]*?)<\/h[3456]>/i) || [])[1] || '') ||
        cleanText((win.match(/class="[^"]*(?:v2-poster__title|title)[^"]*"[^>]*>([\s\S]*?)<\/(?:span|div|a)>/i) || [])[1] || '') ||
        cleanText((win.match(/>([^<]{2,100})<\/a>/i) || [])[1] || '');
      if (!title || /^(?:mehr|weiter|details|stream|watch|reply)$/i.test(title)) continue;
      seen[key] = true;
      const isMovie = /^(?:film|filme|movie)$/.test(prefix);
      const href = titleUrl(slug, isMovie);
      const type = isMovie ? 'movie' : 'tv';
      out.push({ id: href, href, title, image, poster: image, type, mediaType: type, isMovie });
    }
    if (out.length) return out;

    // Fallback 1: JSON-LD structured items
    const ld = parseJsonLdCards(src);
    if (ld.length) return ld;

    // Fallback 2: Generic anchor scan for title/show/forum threads
    const altRe = /<a\b[^>]*href=["']([^"']*\/(?:serie|serien|anime|film|filme|movie|show|title|threads?)\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    const generic = [];
    while ((m = altRe.exec(src))) {
      const slug = slugFromHref(m[1]);
      const title = cleanText(m[2]);
      if (!slug || !title || title.length < 2 || seen[slug]) continue;
      seen[slug] = true;
      const route = titleRoute(m[1]);
      const href = titleUrl(slug, !!(route && route.isMovie));
      const type = route && route.isMovie ? 'movie' : 'tv';
      generic.push({ id: href, href, title, image: '', poster: '', type, mediaType: type, isMovie: type === 'movie' });
    }
    return generic;
  }

  function parseSitemapCards(xml) {
    const out = [];
    const locs = String(xml || '').match(/<loc>([^<]+)<\/loc>/gi) || [];
    for (const locTag of locs) {
      const loc = cleanText(locTag);
      const route = titleRoute(loc);
      if (!route) continue;
      const slug = route.slug;
      const title = slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      const href = titleUrl(slug, route.isMovie);
      const type = route.isMovie ? 'movie' : 'tv';
      out.push({ id: href, href, title, image: '', poster: '', type, mediaType: type, isMovie: route.isMovie });
    }
    return dedupeItems(out, 60);
  }

  function parseHeroCards(html, posterBySlug) {
    const src = String(html || '');
    const out = [], seen = Object.create(null);
    const re = /<a\s+href="(?:https?:\/\/(?:www\.)?moflix-board\.(?:forum|link))?\/(serie|serien|anime|film|filme|movie|show|title|threads?)\/([a-z0-9][a-z0-9._-]*)"[^>]*class="[^"]*hero[^"]*"[\s\S]*?<h[123][^>]*>([\s\S]*?)<\/h[123]>/gi;
    let m, last = 0;
    while ((m = re.exec(src))) {
      const prefix = m[1].toLowerCase(), slug = m[2].toLowerCase(), title = cleanText(m[3]);
      const before = src.slice(last, m.index);
      last = m.index + m[0].length;
      if (!title || seen[slug]) continue;
      seen[slug] = true;
      const backdropPath = (before.match(/\/media\/images\/backdrop\/hero-desktop\/[A-Za-z0-9_-]+/g) || []).pop() || '';
      const backdrop = backdropPath ? activeBase + backdropPath + '?format=jpg' : '';
      const image = posterBySlug[slug] || backdrop;
      const isMovie = /^(?:film|filme|movie)$/.test(prefix);
      const href = titleUrl(slug, isMovie);
      const type = isMovie ? 'movie' : 'tv';
      out.push({ id: href, href, title, image, poster: image, backdrop: backdrop || image, type, mediaType: type, isMovie });
    }
    return out;
  }

  function parseHomeSections(html) {
    const sections = [];
    const parts = String(html || '').split(/<h[23][^>]*>/i);
    for (let i = 1; i < parts.length; i++) {
      const chunk = parts[i];
      const heading = cleanText((chunk.match(/^([\s\S]{0,120}?)<\/h[23]>/i) || [])[1] || '');
      if (!heading) continue;
      const rest = chunk.replace(/^[\s\S]{0,120}?<\/h[23]>/i, '');
      const items = parseSeriesCards(rest).slice(0, 30);
      if (items.length) sections.push({ heading, items });
    }
    return sections;
  }

  function parseSeasonNumbers(html, slug) {
    const seasons = [];
    const seen = Object.create(null);
    const esc = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(
      `(?:\\/(?:serie|serien|anime|film|filme|movie|show|title|threads?)\\/${esc}\\/(?:staffel-(\\d+)|staffel\\/(\\d+))|\\bs(\\d+)e\\d+\\b|data-season=["']?(\\d+))`,
      'gi'
    );
    let m;
    while ((m = re.exec(String(html || '')))) {
      const n = Number(m[1] || m[2] || m[3] || m[4]);
      if (n >= 0 && !seen[n]) { seen[n] = true; seasons.push(n); }
    }
    return seasons.sort((a, b) => a - b);
  }

  function currentSeason(html) {
    const tags = String(html || '').match(/<a\b[^>]*data-season-pill="\d+"[^>]*>/gi) || [];
    for (let i = 0; i < tags.length; i++) {
      if (/\bis-current\b/.test(tags[i])) return Number((tags[i].match(/data-season-pill="(\d+)"/) || [])[1]);
    }
    return -1;
  }

  function parseEpisodeRows(html, slug, season) {
    const src = String(html || '');
    const out = [], seen = Object.create(null);
    function add(number, seasonNumber, title, href, subAvailable, dubAvailable) {
      const key = Number(seasonNumber) + ':' + Number(number);
      if (!number || seen[key]) return;
      seen[key] = true;
      out.push({
        number: Number(number),
        season: Number(seasonNumber),
        title: title || ('S' + seasonNumber + 'E' + number + ' - Episode ' + number),
        href,
        subAvailable: !!subAvailable,
        dubAvailable: !!dubAvailable,
      });
    }

    const rows = src.split(/<tr\b/i).slice(1);
    for (const rawRow of rows) {
      const row = rawRow.split(/<\/tr>/i)[0];
      if (!/episode-row/.test(row.slice(0, 200))) continue;
      const match = row.match(/\/(?:serie|serien|anime|film|filme|movie|show|title|threads?)\/([a-z0-9._-]+)\/staffel-(\d+)\/episode-(\d+)(?=["'?#\s]|$)/i);
      if (!match || match[1].toLowerCase() !== slug || Number(match[2]) !== Number(season)) continue;
      const episode = Number(match[3]);
      const deTitle = cleanText((row.match(/<strong[^>]*episode-title-ger[^>]*>([\s\S]*?)<\/strong>/i) || [])[1] || '');
      const origTitle = cleanText((row.match(/<span[^>]*episode-title-eng[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '');
      const label = deTitle ? (origTitle && origTitle !== deTitle ? deTitle + ' (' + origTitle + ')' : deTitle) : origTitle;
      add(episode, match[2], 'S' + match[2] + 'E' + episode + ' - ' + (label || 'Episode ' + episode), seriesUrl(slug) + '/staffel-' + match[2] + '/episode-' + episode, /lang-chip--sub/.test(row), /lang-chip--dub/.test(row));
    }

    const currentLinks = /<a\b[^>]*href=["']((?:https?:\/\/(?:www\.)?moflix-board\.(?:forum|link))?\/serien\/([a-z0-9][a-z0-9._-]*)\/staffel\/(\d+)\/episode\/(\d+)(?:[?#][^"']*)?)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let link;
    while ((link = currentLinks.exec(src))) {
      if (link[2].toLowerCase() !== slug || Number(link[3]) !== Number(season)) continue;
      const episode = Number(link[4]);
      const label = cleanText(link[5]) || ('Episode ' + episode);
      add(episode, link[3], 'S' + link[3] + 'E' + episode + ' - ' + label, toAbsolute(link[1]), false, false);
    }

    const linkRe = /href=["']([^"']*(?:staffel-\d+\/episode-\d+|s\d+e\d+)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = linkRe.exec(src))) {
      const ep = parseEpisodeHref(m[1]);
      if (!ep || ep.legacyFilm || Number(ep.season) !== Number(season)) continue;
      add(ep.episode, ep.season, 'S' + ep.season + 'E' + ep.episode + ' - ' + (cleanText(m[2]) || ('Episode ' + ep.episode)), seriesUrl(slug) + '/staffel-' + ep.season + '/episode-' + ep.episode, true, true);
    }

    return out.sort((a, b) => (Number(a.season) - Number(b.season)) || (Number(a.number) - Number(b.number)));
  }

  /* -------------------- search & details -------------------- */

  async function suggestShows(term) {
    for (const tmpl of SUGGEST_PATHS) {
      const path = tmpl.replace('{q}', encodeURIComponent(term));
      const res = await siteRequest(path, {
        accept: 'application/json',
        headers: { 'X-Requested-With': 'XMLHttpRequest', Referer: activeBase + '/' },
      }).catch(() => null);
      if (!res || !(res.status >= 200 && res.status < 300) || !res.body) continue;
      let data = null;
      try { data = JSON.parse(res.body); } catch (_) { continue; }
      const rawList = Array.isArray(data) ? data : (data.shows || data.results || data.items || data.threads || []);
      const out = [];
      for (const row of rawList) {
        if (!row || typeof row !== 'object') continue;
        const route = titleRoute(row.url || row.href || '');
        const slug = (route && route.slug) || slugFromHref(row.slug || '');
        const title = cleanText(row.name || row.title || '');
        if (!slug || !title) continue;
        const image = channelImage(String(row.poster || row.image || '').replace(/[^A-Za-z0-9_./:-]/g, ''));
        const isMovie = !!(route && route.isMovie) || /^(movie|film)$/i.test(String(row.type || row.mediaType || ''));
        const href = titleUrl(slug, isMovie);
        const type = isMovie ? 'movie' : 'tv';
        out.push({ id: href, href, title, image, poster: image, type, mediaType: type, isMovie });
      }
      if (out.length) return out;
    }
    return [];
  }

  function queryRelevance(query, title) {
    const q = String(query || '').toLowerCase().replace(/['’`´.]/g, '').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 1);
    const t = String(title || '').toLowerCase().replace(/['’`´.]/g, '').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 1);
    if (!q.length) return 0;
    let score = 0;
    for (const w of q) if (t.indexOf(w) >= 0) score += 1;
    if (t.join(' ').indexOf(q.join(' ')) >= 0) score += 3;
    return score;
  }

  async function fetchSeriesPage(slug, isMovie) {
    const target = slugAlias[slug] || slug;
    const prefixes = isMovie ? MOVIE_PREFIXES : SERIES_PREFIXES;
    let candidates = prefixes.map(p => '/' + p + '/' + target);
    let res = await firstSuccessfulPath(candidates, { accept: 'text/html,*/*' });
    if ((!res || !res.body) && !slugAlias[slug]) {
      let picked = '';
      try {
        const words = slug.replace(/-/g, ' ');
        const shows = await suggestShows(words);
        const exact = shows.filter(s => slugFromHref(s.href).indexOf(slug + '-') === 0);
        if (exact.length === 1) picked = slugFromHref(exact[0].href);
        else if (shows.length === 1 && queryRelevance(words, shows[0].title) >= 3) picked = slugFromHref(shows[0].href);
      } catch (_) {}
      if (picked && picked !== slug) {
        slugAlias[slug] = picked;
        candidates = prefixes.map(p => '/' + p + '/' + picked);
        res = await firstSuccessfulPath(candidates, { accept: 'text/html,*/*' });
      }
    }
    return {
      slug: slugAlias[slug] || slug,
      html: res && res.status >= 200 && res.status < 300 ? (res.body || '') : '',
      status: (res && res.status) || 0,
      url: (res && res.url) || (activeBase + candidates[0]),
    };
  }

  async function homeCards() {
    const res = await firstSuccessfulPath(HOME_PATHS, { accept: 'text/html,*/*' });
    let cards = parseSeriesCards((res && res.body) || '');
    if (!cards.length) {
      const sm = await siteRequest('/sitemap.xml', { accept: 'application/xml,text/xml,*/*' }).catch(() => null);
      cards = parseSitemapCards((sm && sm.body) || '');
    }
    return dedupeItems(cards, 40);
  }

  function searchForms(query) {
    const q = String(query || '').trim();
    const forms = [q];
    const noPunct = q.replace(/['’`´.]/g, '').replace(/\s+/g, ' ').trim();
    if (noPunct && noPunct !== q) forms.push(noPunct);
    const words = noPunct.split(/\s+/).filter(Boolean);
    if (words.length > 2) forms.push(words.slice(0, 2).join(' '));
    if (words.length > 1) forms.push(words[0]);
    if (words.length > 2) forms.push(words[words.length - 1]);
    const noArticle = noPunct.replace(/^(the|a|an|der|die|das)\s+/i, '');
    if (noArticle && noArticle !== noPunct) forms.push(noArticle);
    const seen = Object.create(null);
    return forms.filter(f => { if (!f || seen[f]) return false; seen[f] = true; return true; });
  }

  async function siteSearch(keyword) {
    const enc = encodeURIComponent(keyword);
    const collected = [];
    for (const tmpl of SEARCH_PATHS) {
      const res = await siteRequest(tmpl.replace('{q}', enc), {
        accept: 'text/html,*/*',
        headers: { Referer: activeBase + '/' },
      }).catch(() => null);
      if (res && res.status >= 200 && res.status < 300 && res.body) {
        collected.push(...parseSeriesCards(res.body));
        if (collected.length >= 10) break;
      }
    }
    if (!collected.length) {
      collected.push(...await suggestShows(keyword).catch(() => []));
    }
    if (!collected.length) {
      const fallbackCards = await homeCards().catch(() => []);
      const lower = String(keyword || '').toLowerCase();
      collected.push(...fallbackCards.filter(c => String(c.title || '').toLowerCase().indexOf(lower) >= 0));
    }
    return dedupeItems(collected, 40);
  }

  async function searchResults(query) {
    const q = String(query == null ? '' : query).trim();
    if (!q) return homeCards().catch(() => []);
    const forms = searchForms(q);
    const out = [], seen = Object.create(null);
    for (let fi = 0; fi < forms.length; fi++) {
      const rows = await siteSearch(forms[fi]).catch(() => []);
      if (!rows.length) continue;
      const isFallback = fi > 0;
      for (const row of rows) {
        const slug = slugFromHref(row.href);
        if (!slug || seen[slug]) continue;
        if (isFallback && queryRelevance(q, row.title) < 1) continue;
        seen[slug] = true;
        out.push(row);
      }
      if (out.length) break;
    }
    return out;
  }

  async function extractDetails(urlOrId) {
    const inputRoute = titleRoute(urlOrId);
    if (!inputRoute) throw new Error('Moflix Board: unrecognised title link');
    const page = await fetchSeriesPage(inputRoute.slug, inputRoute.isMovie);
    const slug = page.slug, html = page.html;
    if (!html) throw new Error('Moflix Board: title page unavailable (HTTP ' + (page.status || 0) + ')');
    const route = titleRoute(page.url) || inputRoute;
    const isMovie = !!route.isMovie;
    const title =
      cleanText((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '') ||
      cleanText((html.match(/<meta\s+property="og:title"\s+content="([^"]*)"/i) || [])[1] || '') ||
      slug;
    const description =
      cleanText((html.match(/<span[^>]*data-desc-body[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '') ||
      cleanText((html.match(/<meta\s+(?:name="description"|property="og:description")\s+content="([^"]*)"/i) || [])[1] || '') ||
      'No description available.';
    const heroPoster = (html.match(/series-hero__poster[\s\S]{0,1500}?\/media\/images\/channel\/[a-z0-9-]+\/([A-Za-z0-9_-]+)\?/i) || [])[1] || '';
    const ogImg = (html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i) || [])[1] || '';
    const image = channelImage(heroPoster) || ogImg;
    const backdrop = ogImg || image;
    const seasons = isMovie ? [] : parseSeasonNumbers(html, slug);
    const href = page.url || titleUrl(slug, isMovie);
    const type = isMovie ? 'movie' : 'tv';
    return {
      id: href, href, url: href, title, description, image, poster: image, backdrop,
      type, mediaType: type, seasons: isMovie ? 0 : (seasons.length || 1), seasonNumbers: seasons, isMovie,
      _html: html, _slug: slug,
    };
  }

  async function extractDetailsPublic(urlOrId) {
    const d = await extractDetails(urlOrId);
    delete d._html; delete d._slug;
    return d;
  }

  async function extractEpisodes(seriesId) {
    const inputRoute = titleRoute(seriesId);
    if (!inputRoute || inputRoute.isMovie) return [];
    const inSlug = inputRoute.slug;
    let seasons = [], slug = inSlug, baseHtml = '';
    try {
      const details = await extractDetails(seriesId);
      if (details.isMovie) return [];
      seasons = (details.seasonNumbers || []).slice();
      slug = details._slug || inSlug;
      baseHtml = details._html || '';
    } catch (_) {}
    if (!seasons.length) seasons = [1];
    const baseSeason = currentSeason(baseHtml);
    const episodes = [];
    const CONCURRENCY = 3;
    for (let i = 0; i < seasons.length; i += CONCURRENCY) {
      const chunk = seasons.slice(i, i + CONCURRENCY);
      const pages = await Promise.all(chunk.map(async season => {
        if (season === baseSeason && baseHtml) return parseEpisodeRows(baseHtml, slug, season);
        const res = await firstSuccessfulPath([
          '/serien/' + slug + '/staffel/' + season,
          '/serie/' + slug + '/staffel-' + season,
          '/show/' + slug + '/staffel-' + season,
          '/threads/' + slug + '/staffel-' + season,
        ], { accept: 'text/html,*/*' });
        return parseEpisodeRows((res && res.body) || '', slug, season);
      }));
      for (const rows of pages) for (const ep of rows) episodes.push(ep);
    }
    if (!episodes.length && baseHtml) {
      return parseEpisodeRows(baseHtml, slug, seasons[0] || 1);
    }
    episodes.sort((a, b) => (Number(a.season) - Number(b.season)) || (Number(a.number || 0) - Number(b.number || 0)));
    return episodes;
  }

  /* -------------------- hosters & decryption -------------------- */

  function attr(tag, name) {
    const m = String(tag || '').match(new RegExp('\\s' + name + '="([^"]*)"', 'i'));
    return m ? cleanText(m[1]) : '';
  }

  function parseHosterLinks(html) {
    const src = String(html || '');
    const byLang = Object.create(null);
    const tags = src.match(/<button\b[^>]*\bhb-host-item\b[^>]*>/gi) || [];
    for (const tag of tags) {
      const playUrl = attr(tag, 'data-play-url');
      const hoster = attr(tag, 'data-provider-name');
      const track = attr(tag, 'data-track-key').toLowerCase();
      const lang = TRACK_KEYS[track] || attr(tag, 'data-language-id') || '1';
      if (!playUrl || !hoster || !/^[123]$/.test(lang)) continue;
      if (!byLang[lang]) byLang[lang] = [];
      byLang[lang].push({ hoster, target: toAbsolute(playUrl), id: attr(tag, 'data-link-id') });
    }

    // Fallback: direct /r?t= links or known hoster iframes/anchors
    if (!Object.keys(byLang).length) {
      const redirectRe = /(?:href|data-url|data-play-url)=["']([^"']*\/r\?t=[^"']+)["']/gi;
      let m;
      while ((m = redirectRe.exec(src))) {
        const target = toAbsolute(m[1]);
        if (!byLang['1']) byLang['1'] = [];
        byLang['1'].push({ hoster: 'Mirror', target, directEmbed: false });
      }
      const embedRe = /(?:src|data-src)=["'](https?:\/\/[^"']*(?:vidmoly|filemoon|byse|voe|dood|playmogo|myvidplay)[^"']*)["']/gi;
      while ((m = embedRe.exec(src))) {
        const embed = m[1];
        const hoster = /vidmoly/i.test(embed) ? 'Vidmoly'
          : /filemoon|byse/i.test(embed) ? 'Filemoon'
          : /voe/i.test(embed) ? 'VOE' : 'Doodstream';
        if (!byLang['1']) byLang['1'] = [];
        byLang['1'].push({ hoster, target: embed, directEmbed: true });
      }
    }

    for (const k of Object.keys(byLang)) {
      byLang[k].sort((a, b) => {
        const ia = HOSTER_PRIORITY.indexOf(a.hoster);
        const ib = HOSTER_PRIORITY.indexOf(b.hoster);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
    }
    return byLang;
  }

  function redirectGateTier(html) {
    const tag = (String(html || '').match(/<[^>]*id="episode-redirect-gate-root"[^>]*>/i) || [])[0] || '';
    return tag ? (attr(tag, 'data-redirect-gate-tier') || 'none').toLowerCase() : 'none';
  }

  function isChallengePage(body) {
    return /<title>\s*(?:just a moment|attention required|nur einen moment)/i.test(String(body || '')) ||
      /cf-turnstile|challenges\.cloudflare\.com\/turnstile|altcha/i.test(String(body || '').slice(0, 20000));
  }

  async function openPlayLink(link, episodeUrl) {
    if (link.directEmbed) return { embed: link.target };
    const res = await rawRequest(link.target, {
      accept: 'text/html,*/*',
      followRedirects: false,
      headers: { Referer: episodeUrl },
    });
    const status = Number(res.status || 0);
    const loc = headerValue(res.headers, 'location');
    if (status >= 300 && status < 400 && loc) {
      const embed = globalThis.__trioMedia.absolute(loc, link.target);
      if (/^https:\/\//i.test(embed) && !isSiteHost(embed)) return { embed };
      return { gated: true };
    }
    if (status >= 200 && status < 300 && isChallengePage(res.body)) return { gated: true };
    return {};
  }

  function hosterHeaders(referer) {
    return {
      'User-Agent': USER_AGENT,
      Accept: 'application/vnd.apple.mpegurl,application/x-mpegURL,video/*,*/*',
      Referer: referer || activeBase + '/',
    };
  }

  function _fmB64u(str) {
    const s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const out = [];
    let buf = 0, bits = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charAt(i);
      if (c === '=') break;
      const v = chars.indexOf(c);
      if (v < 0) continue;
      buf = (buf << 6) | v;
      bits += 6;
      if (bits >= 8) { bits -= 8; out.push((buf >>> bits) & 0xff); }
    }
    return out;
  }

  function _fmUtf8(bytes) {
    let s = '', i = 0;
    while (i < bytes.length) {
      const b = bytes[i++];
      if (b < 0x80) s += String.fromCharCode(b);
      else if (b >= 0xc0 && b < 0xe0) s += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i++] & 0x3f));
      else if (b >= 0xe0 && b < 0xf0) s += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f));
      else {
        let cp = ((b & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
        cp -= 0x10000;
        s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      }
    }
    return s;
  }

  async function resolveVidmoly(embedUrl) {
    const res = await followGet(embedUrl, { accept: 'text/html,*/*', headers: { Referer: activeBase + '/' } });
    const body = (res && res.body) || '';
    if (!body || isChallengePage(body)) return null;
    const file = (body.match(/sources:\s*\[\s*\{[\s\S]*?file:\s*['"]([^'"]+)['"]/i) || [])[1] || '';
    if (!file || file.indexOf('http') !== 0) return null;
    const kind = /\.m3u8(\?|$)/i.test(file) ? 'hls' : 'mp4';
    const origin = originOf(res.url) || 'https://vidmoly.biz';
    return { url: file, kind, container: kind === 'hls' ? 'hls' : '', headers: hosterHeaders(origin + '/'), provider: 'vidmoly', playable: true };
  }

  function voeDecode(encoded) {
    try {
      let s = String(encoded || '').replace(/[a-zA-Z]/g, c => {
        const base = c <= 'Z' ? 65 : 97;
        return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
      });
      const junk = ['@$', '^^', '~@', '%?', '*~', '!!', '#&'];
      for (const j of junk) s = s.split(j).join('');
      const b1 = _fmB64u(s.replace(/\+/g, '-').replace(/\//g, '_'));
      let shifted = '';
      for (let i = 0; i < b1.length; i++) shifted += String.fromCharCode(b1[i] - 3);
      const reversed = shifted.split('').reverse().join('');
      const b2 = _fmB64u(reversed.replace(/\+/g, '-').replace(/\//g, '_'));
      return JSON.parse(_fmUtf8(b2));
    } catch (_) { return null; }
  }

  async function resolveVoe(embedUrl) {
    const first = await followGet(embedUrl, { accept: 'text/html,*/*', headers: { Referer: activeBase + '/' } });
    let body = (first && first.body) || '';
    let pageUrl = (first && first.url) || embedUrl;
    if (!body || isChallengePage(body)) return null;
    const mirror = (body.match(/window\.location\.href\s*=\s*['"](https?:\/\/[^'"]+)['"]/i) || [])[1] || '';
    if (mirror && body.length < 20000) {
      const embed = await followGet(mirror, { accept: 'text/html,*/*', headers: { Referer: activeBase + '/' } });
      body = (embed && embed.body) || '';
      pageUrl = (embed && embed.url) || mirror;
      if (!body || isChallengePage(body)) return null;
    }
    let file = '';
    const json = (body.match(/<script\s+type="application\/json">\s*([\s\S]*?)<\/script>/i) || [])[1] || '';
    if (json) {
      let arr = null;
      try { arr = JSON.parse(json); } catch (_) { arr = null; }
      const cfg = voeDecode(Array.isArray(arr) ? arr[0] : arr);
      if (cfg) file = String(cfg.source || cfg.direct_access_url || '');
    }
    if (!file) {
      file = (body.match(/sources:\s*\[[\s\S]*?file:\s*['"]([^'"]+)['"]/i) || [])[1] ||
        (body.match(/https?:\/\/[^"'\s<>]+\.m3u8[^"'\s<>]*/i) || [])[0] || '';
    }
    if (!file || file.indexOf('http') !== 0) return null;
    const kind = /\.m3u8(\?|$)/i.test(file) ? 'hls' : 'mp4';
    return { url: file, kind, container: kind === 'hls' ? 'hls' : '', headers: hosterHeaders(originOf(pageUrl) + '/'), provider: 'voe', playable: true };
  }

  async function resolveDoodstream(embedStart) {
    const res = await followGet(embedStart, { accept: 'text/html,*/*', headers: { Referer: activeBase + '/' } });
    const body = (res && res.body) || '';
    const embedUrl = (res && res.url) || '';
    if (!body || !/^https?:/i.test(embedUrl) || isChallengePage(body) || Number(res.status) >= 400) return null;
    const host = hostOf(embedUrl);
    if (!host) return null;
    const passPath = (body.match(/(\/pass_md5\/[A-Za-z0-9._\/-]+)/) || [])[1] || '';
    const token = (body.match(/[?&]token=([A-Za-z0-9._-]+)/) || [])[1] ||
      (body.match(/token['"]?\s*[:=]\s*['"]([A-Za-z0-9._-]+)['"]/i) || [])[1] || '';
    if (!passPath) return null;
    const pass = await followGet('https://' + host + passPath, { accept: '*/*', headers: { Referer: embedUrl, 'User-Agent': USER_AGENT } });
    const prefix = (((pass && pass.body) || '').trim().split('\n')[0] || '').trim();
    if (!/^https?:\/\//.test(prefix)) return null;
    let rnd = '';
    const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    for (let i = 0; i < 10; i++) rnd += alphabet[Math.floor(Math.random() * alphabet.length)];
    return { url: prefix + rnd + '?token=' + token + '&expiry=' + Date.now(), kind: 'mp4', container: '', headers: hosterHeaders(embedUrl), provider: 'doodstream', playable: true };
  }

  const _FM_SBOX = (() => {
    function rotl8(x, s) { return ((x << s) | (x >>> (8 - s))) & 0xff; }
    const sbox = new Array(256);
    let p = 1, q = 1;
    do {
      p = (p ^ ((p << 1) & 0xff) ^ ((p & 0x80) ? 0x1b : 0)) & 0xff;
      q = q ^ (q << 1); q = q ^ (q << 2); q = q ^ (q << 4); q &= 0xff;
      if (q & 0x80) q ^= 0x09;
      sbox[p] = (q ^ rotl8(q, 1) ^ rotl8(q, 2) ^ rotl8(q, 3) ^ rotl8(q, 4) ^ 0x63) & 0xff;
    } while (p !== 1);
    sbox[0] = 0x63;
    return sbox;
  })();
  const _FM_RCON = (() => {
    const r = [0];
    for (let i = 1; i <= 10; i++) { const v = r[i - 1] === 0 ? 1 : (r[i - 1] << 1); r[i] = v > 0xff ? (v ^ 0x11b) & 0xff : v; }
    return r;
  })();
  function _fmExpandKey(key) {
    const Nk = 8, Nr = 14, w = [];
    for (let i = 0; i < Nk; i++) w[i] = (((key[4 * i] << 24) | (key[4 * i + 1] << 16) | (key[4 * i + 2] << 8) | key[4 * i + 3]) >>> 0);
    for (let i = Nk; i < 4 * (Nr + 1); i++) {
      let t = w[i - 1];
      if (i % Nk === 0) t = (((_FM_SBOX[(t >>> 16) & 0xff] << 24) | (_FM_SBOX[(t >>> 8) & 0xff] << 16) | (_FM_SBOX[t & 0xff] << 8) | _FM_SBOX[(t >>> 24) & 0xff]) >>> 0) ^ (_FM_RCON[(i / Nk) | 0] << 24);
      else if (i % Nk === 4) t = (((_FM_SBOX[(t >>> 24) & 0xff] << 24) | (_FM_SBOX[(t >>> 16) & 0xff] << 16) | (_FM_SBOX[(t >>> 8) & 0xff] << 8) | _FM_SBOX[t & 0xff]) >>> 0);
      w[i] = (w[i - Nk] ^ t) >>> 0;
    }
    return w;
  }
  function _fmEncryptBlock(w, block) {
    const s = block.slice();
    const xt = b => ((b << 1) & 0xff) ^ ((b & 0x80) ? 0x1b : 0);
    const addRoundKey = round => {
      const wb = [w[round * 4], w[round * 4 + 1], w[round * 4 + 2], w[round * 4 + 3]];
      for (let k = 0; k < 4; k++) { s[4 * k] ^= (wb[k] >>> 24) & 0xff; s[4 * k + 1] ^= (wb[k] >>> 16) & 0xff; s[4 * k + 2] ^= (wb[k] >>> 8) & 0xff; s[4 * k + 3] ^= wb[k] & 0xff; }
    };
    const subShift = () => {
      for (let k = 0; k < 16; k++) s[k] = _FM_SBOX[s[k]];
      const t = s.slice();
      for (let ro = 0; ro < 4; ro++) for (let c = 0; c < 4; c++) s[4 * ro + c] = t[4 * ((ro + c) % 4) + c];
    };
    const mixColumns = () => {
      for (let c = 0; c < 4; c++) {
        const a0 = s[4 * c], a1 = s[4 * c + 1], a2 = s[4 * c + 2], a3 = s[4 * c + 3];
        const x0 = a0 ^ a1 ^ a2 ^ a3;
        s[4 * c] = (a0 ^ x0 ^ xt(a0 ^ a1)) & 0xff;
        s[4 * c + 1] = (a1 ^ x0 ^ xt(a1 ^ a2)) & 0xff;
        s[4 * c + 2] = (a2 ^ x0 ^ xt(a2 ^ a3)) & 0xff;
        s[4 * c + 3] = (a3 ^ x0 ^ xt(a3 ^ a0)) & 0xff;
      }
    };
    addRoundKey(0);
    for (let r = 1; r < 14; r++) { subShift(); mixColumns(); addRoundKey(r); }
    subShift(); addRoundKey(14);
    return s;
  }
  function _fmGfMul(x, y) {
    const z = new Array(16).fill(0), v = x.slice();
    for (let i = 0; i < 128; i++) {
      if ((y[i >> 3] >> (7 - (i & 7))) & 1) for (let j = 0; j < 16; j++) z[j] ^= v[j];
      const lsb = v[15] & 1;
      for (let j = 15; j > 0; j--) v[j] = ((v[j] >>> 1) | ((v[j - 1] & 1) << 7)) & 0xff;
      v[0] = v[0] >>> 1;
      if (lsb) v[0] ^= 0xe1;
    }
    return z;
  }
  function _fmGhash(H, ct) {
    let y = new Array(16).fill(0), off = 0;
    while (off < ct.length) {
      const blk = [], have = Math.min(16, ct.length - off);
      for (let j = 0; j < 16; j++) blk[j] = (j < have ? ct[off + j] : 0) ^ y[j];
      y = _fmGfMul(blk, H);
      off += 16;
    }
    const lenBlk = new Array(16).fill(0);
    let bitLen = ct.length * 8;
    for (let j = 15; j >= 8; j--) { lenBlk[j] = bitLen & 0xff; bitLen = Math.floor(bitLen / 256); }
    for (let j = 0; j < 16; j++) lenBlk[j] ^= y[j];
    return _fmGfMul(lenBlk, H);
  }
  function _fmInc32(counter) {
    const c = counter.slice();
    for (let i = 15; i >= 12; i--) { c[i] = (c[i] + 1) & 0xff; if (c[i] !== 0) break; }
    return c;
  }
  function _fmAesGcmOpen(key, iv, data) {
    if (key.length !== 32 || iv.length !== 12 || data.length < 16) return null;
    const w = _fmExpandKey(key);
    const H = _fmEncryptBlock(w, new Array(16).fill(0));
    const J0 = iv.concat([0, 0, 0, 1]);
    const tag = data.slice(data.length - 16), ct = data.slice(0, data.length - 16);
    const g = _fmGhash(H, ct);
    const ek = _fmEncryptBlock(w, J0);
    let diff = 0;
    for (let j = 0; j < 16; j++) diff |= (g[j] ^ ek[j] ^ tag[j]) & 0xff;
    if (diff !== 0) return null;
    const out = [];
    let counter = J0.slice();
    for (let off = 0; off < ct.length; off += 16) {
      counter = _fmInc32(counter);
      const ks = _fmEncryptBlock(w, counter);
      for (let j = 0; j < 16 && off + j < ct.length; j++) out.push(ct[off + j] ^ ks[j]);
    }
    return out;
  }
  function filemoonPlayback(pb) {
    try {
      if (!pb || String(pb.algorithm || '').toUpperCase().indexOf('GCM') < 0) return null;
      const parts = pb.key_parts;
      if (!parts || typeof parts.length !== 'number') return null;
      const v = Number(pb.version);
      if (!(v > 0 && v <= 20)) return null;
      const a = v, b = 31 - v;
      if (a < 1 || b < 1 || a > parts.length || b > parts.length) return null;
      const ka = _fmB64u(parts[a - 1]), kb = _fmB64u(parts[b - 1]);
      if (ka.length + kb.length !== 32) return null;
      const out = _fmAesGcmOpen(ka.concat(kb), _fmB64u(pb.iv), _fmB64u(pb.payload));
      return out ? JSON.parse(_fmUtf8(out)) : null;
    } catch (_) { return null; }
  }
  async function resolveFilemoon(embedUrl) {
    const res = await followGet(embedUrl, { accept: 'text/html,*/*', headers: { Referer: activeBase + '/' } });
    const finalUrl = (res && res.url) || embedUrl;
    const body = (res && res.body) || '';
    if (!finalUrl && !body) return null;
    const host = hostOf(finalUrl) || (body.match(/https?:\/\/([^/'"\s]+)\/(?:d|e)\//) || [])[1] || '';
    const code = (String(finalUrl).match(/\/(?:d|e)\/([A-Za-z0-9]+)/) || [])[1] || (body.match(/\/(?:d|e)\/([A-Za-z0-9]{6,})/) || [])[1] || '';
    if (!host || !code) return null;
    const origin = 'https://' + host;
    const apiRes = await followGet(origin + '/api/videos/' + code, {
      accept: 'application/json,*/*',
      headers: { Referer: finalUrl || (origin + '/d/' + code), Origin: origin },
    });
    const raw = (apiRes && apiRes.body) || '';
    if (!raw || raw.charAt(0) !== '{') return null;
    let info = null;
    try { info = JSON.parse(raw); } catch (_) { return null; }
    const dec = filemoonPlayback(info && info.playback);
    const sources = (dec && dec.sources) || [];
    let url = '', kind = '';
    for (const s of sources) {
      if (!s || typeof s.url !== 'string' || s.url.indexOf('http') !== 0) continue;
      if (/\.m3u8(\?|$)/i.test(s.url) || /mpegurl/i.test(String(s.mime_type || s.mimeType || ''))) { url = s.url; kind = 'hls'; break; }
    }
    if (!url) {
      for (const s of sources) {
        if (s && typeof s.url === 'string' && s.url.indexOf('http') === 0) { url = s.url; kind = 'mp4'; break; }
      }
    }
    if (!url) return null;
    return { url, kind, container: kind === 'hls' ? 'hls' : '', headers: hosterHeaders(origin + '/'), provider: 'filemoon', playable: true };
  }

  function resolverFor(hoster) {
    const h = String(hoster || '');
    if (/vidmoly/i.test(h)) return resolveVidmoly;
    if (/voe/i.test(h)) return resolveVoe;
    if (/dood|playmogo|myvidplay/i.test(h)) return resolveDoodstream;
    if (/filemoon|byse/i.test(h)) return resolveFilemoon;
    return null;
  }

  async function fetchEpisodePage(ep) {
    const slug = slugAlias[ep.slug] || ep.slug;
    const paths = [
      '/serie/' + slug + '/staffel-' + ep.season + '/episode-' + ep.episode,
      '/show/' + slug + '/staffel-' + ep.season + '/episode-' + ep.episode,
      '/threads/' + slug + '/staffel-' + ep.season + '/episode-' + ep.episode,
      '/serie/' + slug,
    ];
    const res = await firstSuccessfulPath(paths, { accept: 'text/html,*/*' });
    return {
      slug,
      url: (res && res.url) || (activeBase + paths[0]),
      html: res && res.status >= 200 && res.status < 300 ? (res.body || '') : '',
      status: (res && res.status) || 0,
    };
  }

  async function extractStreamUrl(episodeHref, lang) {
    const label = String(lang || 'sub').toLowerCase();
    const ep = parseEpisodeHref(episodeHref);
    if (!/^(sub|dub)$/.test(label) || !ep) return { streams: [] };
    if (ep.legacyFilm) throw new Error('Moflix Board: this saved film link uses the old site layout; open the series again and pick it from "Filme".');
    const cacheKey = label + '|' + (slugAlias[ep.slug] || ep.slug) + '|' + ep.season + '|' + ep.episode;
    const cached = streamCache[cacheKey];
    if (cached && cached.expires > Date.now()) return cached.value;

    const deadline = Date.now() + 24000;
    const page = await fetchEpisodePage(ep);
    if (!page.html) throw new Error('Moflix Board: episode page unavailable (HTTP ' + (page.status || 0) + ')');
    const tier = redirectGateTier(page.html);
    if (tier !== 'none') {
      throw new Error('Moflix Board: hoster links for this episode are behind a browser verification gate (tier "' + tier + '"), which the app does not support.');
    }
    const groups = parseHosterLinks(page.html);
    const keys = label === 'dub' ? ['1', '3', '2'] : ['3', '2', '1'];
    const candidates = [];
    for (const key of keys) {
      for (const link of groups[key] || []) {
        const resolver = resolverFor(link.hoster) || resolveVidmoly;
        candidates.push({ link, key, resolver });
      }
    }

    const resolved = [], seenRoute = Object.create(null);
    let cursor = 0, firstVerifiedAt = 0, gated = 0;
    async function worker() {
      while (true) {
        if (Date.now() >= deadline) return;
        if (firstVerifiedAt && Date.now() >= firstVerifiedAt + 3500) return;
        const c = candidates[cursor++];
        if (!c) return;
        try {
          const opened = await openPlayLink(c.link, page.url);
          if (opened.gated) { gated++; continue; }
          if (!opened.embed || Date.now() >= deadline) continue;
          const resolver = resolverFor(hostOf(opened.embed)) || c.resolver;
          const route = await resolver(opened.embed);
          if (!route || Date.now() >= deadline) continue;
          route.name = c.link.hoster + ' ' + (LANG_LABELS[c.key] || 'Stream');
          route.streamType = route.kind;
          route.subtitleLanguage = c.key === '3' ? 'de' : (c.key === '2' ? 'en' : undefined);
          route._tier = c.key === '3' ? 0 : 1;
          const checked = await globalThis.__trioMedia.check(route, deadline);
          if (checked && checked.url && !seenRoute[checked.url]) {
            seenRoute[checked.url] = true;
            resolved.push(checked);
            if (!firstVerifiedAt) firstVerifiedAt = Date.now();
          }
        } catch (_) {}
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, candidates.length) }, worker));

    // Fallback: direct media URLs inside the HTML body
    if (!resolved.length) {
      const directMatches = page.html.match(/https?:\/\/[^"'\s<>]+\.(?:m3u8|mp4)(?:\?[^"'\s<>]*)?/gi) || [];
      for (const rawUrl of directMatches.slice(0, 5)) {
        const isHls = /\.m3u8/i.test(rawUrl);
        const route = {
          url: rawUrl,
          kind: isHls ? 'hls' : 'mp4',
          streamType: isHls ? 'hls' : 'mp4',
          container: isHls ? 'hls' : '',
          headers: hosterHeaders(page.url),
          provider: 'direct',
          name: 'Direct ' + (LANG_LABELS[label === 'dub' ? '1' : '3'] || 'Stream'),
          playable: true,
        };
        const checked = await globalThis.__trioMedia.check(route, deadline);
        if (checked && checked.url) { resolved.push(checked); break; }
      }
    }

    if (!resolved.length && gated > 0) {
      throw new Error('Moflix Board: hoster links for this episode require browser verification, which the app does not support.');
    }
    const ordered = [];
    for (let t = 0; t < 3; t++) {
      for (const row of resolved) {
        if ((row._tier === undefined ? 2 : row._tier) === t) { delete row._tier; ordered.push(row); }
      }
    }
    const value = globalThis.__trioMedia.result(ordered, label);
    if (value && (value.streams || []).length) {
      streamCache[cacheKey] = { expires: Date.now() + 240000, value };
    }
    return value;
  }

  /* -------------------- discovery -------------------- */

  const HOME_LABEL_MAP = {
    'Angesagt': { id: 'home-trending', style: 'top10', feed: 'popular' },
    'Neu auf Moflix Board': { id: 'home-new', style: 'poster', feed: 'new' },
    'Neu auf SerienStream': { id: 'home-new', style: 'poster', feed: 'new' },
    'Neu auf s.to': { id: 'home-new', style: 'poster', feed: 'new' },
    'Entdecken': { id: 'home-discover', style: 'poster', feed: 'popular' },
    'Filme des Tages': { id: 'home-movies', style: 'poster', feed: 'movies' },
    'Serien des Tages': { id: 'home-series', style: 'poster', feed: 'series' },
    'Neueste': { id: 'home-new', style: 'poster', feed: 'new' },
    'Beliebteste Serien': { id: 'home-popular', style: 'top10', feed: 'popular' },
    'Silvester-Filme': { id: 'home-silvester', style: 'poster', feed: 'movies' },
    'Weihnachtszauber': { id: 'home-holidays', style: 'poster', feed: 'movies' },
    'Golden-Globe-Hits': { id: 'home-awards', style: 'poster', feed: 'movies' },
  };

  function posterMap(sections) {
    const map = Object.create(null);
    for (const s of sections) for (const it of s.items) {
      const slug = slugFromHref(it.href);
      if (slug && !map[slug]) map[slug] = it.image;
    }
    return map;
  }

  async function discoveryHome() {
    const [homeRes, popRes, kataRes, actionRes] = await Promise.all([
      firstSuccessfulPath(HOME_PATHS, { accept: 'text/html,*/*' }).catch(() => ({ body: '' })),
      firstSuccessfulPath(POPULAR_PATHS, { accept: 'text/html,*/*' }).catch(() => ({ body: '' })),
      firstSuccessfulPath(['/katalog/A', '/catalog', '/browse', '/sitemap.xml'], { accept: 'text/html,application/xml,*/*' }).catch(() => ({ body: '' })),
      firstSuccessfulPath(['/genre/action', '/genres/action', '/category/action'], { accept: 'text/html,*/*' }).catch(() => ({ body: '' })),
    ]);

    const sections = [];
    const homeHtml = (homeRes && homeRes.body) || '';
    const homeSections = parseHomeSections(homeHtml);
    const popular = dedupeItems(parseSeriesCards((popRes && popRes.body) || ''), 45);
    const posters = posterMap(homeSections.concat([{ items: popular }]));
    const hero = parseHeroCards(homeHtml, posters).slice(0, 8);
    if (hero.length) {
      sections.push({ id: 'home-popular', title: 'Highlights', style: 'hero', items: hero, viewAll: { mode: 'feed', feedId: 'popular' } });
    }
    for (const s of homeSections) {
      const cfg = HOME_LABEL_MAP[s.heading];
      if (!cfg || sections.some(x => x.id === cfg.id)) continue;
      const cap = cfg.style === 'hero' ? 8 : cfg.style === 'top10' ? 10 : 30;
      sections.push({ id: cfg.id, title: s.heading, style: cfg.style, items: s.items.slice(0, cap), viewAll: { mode: 'feed', feedId: cfg.feed } });
    }
    if (popular.length && !sections.some(x => x.id === 'home-popular')) {
      sections.push({ id: 'popular', title: 'Beliebte Serien', style: 'top10', items: popular.slice(0, 10), viewAll: { mode: 'feed', feedId: 'popular' } });
    }
    let catalog = parseSeriesCards((kataRes && kataRes.body) || '');
    if (!catalog.length && /<urlset|<sitemapindex/i.test((kataRes && kataRes.body) || '')) {
      catalog = parseSitemapCards(kataRes.body);
    }
    catalog = dedupeItems(catalog, 30);
    if (catalog.length) {
      sections.push({ id: 'catalog', title: 'Browse A-Z', style: 'poster', items: catalog, viewAll: { mode: 'feed', feedId: 'catalog' } });
    }
    const action = dedupeItems(parseSeriesCards((actionRes && actionRes.body) || ''), 30);
    if (action.length) {
      sections.push({ id: 'genre-action', title: 'Action Serien', style: 'poster', items: action, viewAll: { mode: 'feed', feedId: 'genre:action' } });
    }
    if (!sections.length) {
      const fallback = await homeCards().catch(() => []);
      if (fallback.length) {
        sections.push({ id: 'fallback-home', title: 'Katalog', style: 'poster', items: fallback.slice(0, 30), viewAll: { mode: 'feed', feedId: 'catalog' } });
      }
    }
    return { sections: sections.slice(0, 12) };
  }

  function hasNextPage(html, page) {
    return new RegExp('[?&](?:amp;)?page=' + (page + 1) + '(?![0-9])').test(String(html || ''));
  }

  const catalogCursors = { 1: { letter: 0, inner: 1 } };
  const catalogResults = Object.create(null);

  async function buildCatalogPage(pageNum) {
    if (catalogResults[pageNum]) return catalogResults[pageNum];
    const query = pageNum > 1 ? '?page=' + pageNum : '';
    const [seriesRes, movieRes] = await Promise.all([
      firstSuccessfulPath(['/serien' + query, '/katalog/' + LETTERS[0] + query], { accept: 'text/html,*/*' }),
      firstSuccessfulPath(['/filme' + query], { accept: 'text/html,*/*' }),
    ]);
    const seriesHtml = (seriesRes && seriesRes.body) || '';
    const movieHtml = (movieRes && movieRes.body) || '';
    let items = dedupeItems(parseSeriesCards(seriesHtml).concat(parseSeriesCards(movieHtml)), 60);
    if (!items.length && pageNum === 1) {
      const sm = await siteRequest('/sitemap.xml', { accept: 'application/xml,text/xml,*/*' }).catch(() => null);
      items = parseSitemapCards((sm && sm.body) || '');
    }
    const result = {
      items,
      page: pageNum,
      hasMore: hasNextPage(seriesHtml, pageNum) || hasNextPage(movieHtml, pageNum),
    };
    catalogResults[pageNum] = result;
    return result;
  }

  async function discoveryFeed(feedId, page) {
    const id = String(feedId || '');
    const pageNum = Math.max(1, Number(page) || 1);

    if (id === 'popular' || id === 'trending') {
      if (pageNum > 1) return { items: [], page: pageNum, hasMore: false };
      const home = await firstSuccessfulPath(HOME_PATHS, { accept: 'text/html,*/*' });
      const hs = parseHomeSections((home && home.body) || '');
      const hit = hs.find(s => /beliebteste|angesagt|popular|trending/i.test(s.heading));
      if (hit && hit.items.length) return { items: dedupeItems(hit.items, 60), page: 1, hasMore: false };
      const res = await firstSuccessfulPath(POPULAR_PATHS, { accept: 'text/html,*/*' });
      return { items: dedupeItems(parseSeriesCards((res && res.body) || ''), 60), page: 1, hasMore: false };
    }
    if (id === 'new') {
      if (pageNum > 1) return { items: [], page: pageNum, hasMore: false };
      const res = await firstSuccessfulPath(HOME_PATHS, { accept: 'text/html,*/*' });
      const hs = parseHomeSections((res && res.body) || '');
      let hit = hs.find(s => /neueste|neu auf|latest|new|aktuell/i.test(s.heading));
      if (!hit) {
        const latest = await firstSuccessfulPath(['/neueste', '/latest'], { accept: 'text/html,*/*' });
        hit = { items: parseSeriesCards((latest && latest.body) || '') };
      }
      return { items: dedupeItems((hit ? hit.items : []), 30), page: 1, hasMore: false };
    }
    if (id === 'movies' || id === 'series') {
      const path = id === 'movies' ? '/filme' : '/serien';
      const query = pageNum > 1 ? '?page=' + pageNum : '';
      const res = await firstSuccessfulPath([path + query], { accept: 'text/html,*/*' });
      const html = (res && res.body) || '';
      return {
        items: dedupeItems(parseSeriesCards(html), 60),
        page: pageNum,
        hasMore: hasNextPage(html, pageNum),
      };
    }
    if (id === 'catalog') {
      if (pageNum > 300) return { items: [], page: pageNum, hasMore: false };
      if (!catalogInFlight[pageNum]) {
        catalogInFlight[pageNum] = buildCatalogPage(pageNum).finally(() => { delete catalogInFlight[pageNum]; });
      }
      return catalogInFlight[pageNum];
    }
    if (id.indexOf('genre:') === 0) {
      const slug = id.slice(6);
      const q = pageNum > 1 ? '?page=' + pageNum : '';
      const res = await firstSuccessfulPath(
        GENRE_PREFIXES.map(p => p + encodeURIComponent(slug) + q),
        { accept: 'text/html,*/*' }
      );
      const html = (res && res.body) || '';
      const items = dedupeItems(parseSeriesCards(html), 60);
      return { items, page: pageNum, hasMore: items.length > 0 && hasNextPage(html, pageNum) };
    }
    return { items: [], page: pageNum, hasMore: false };
  }

  globalThis.searchResults = searchResults;
  globalThis.extractDetails = extractDetailsPublic;
  globalThis.extractEpisodes = extractEpisodes;
  globalThis.extractStreamUrl = extractStreamUrl;
  globalThis.discoveryHome = discoveryHome;
  globalThis.discoveryFeed = discoveryFeed;
})();
