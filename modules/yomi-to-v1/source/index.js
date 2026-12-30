(() => {
  'use strict';

  const MODULE_NAME = 'Yomi';
  const BASE = 'https://yomi.to';
  const ANI_PM = 'https://ani.pm';
  const ANIPM = 'https://anipm.pk';
  const SETTLAR = 'https://embed.settlar.io';
  const MAX_FEED_ITEMS = 50;
  const MAX_SECTION_ITEMS = 30;
  const MAX_PAGE_BYTES = 5242880;
  const homeFeedRoutes = Object.create(null);
  let lastDetailPage = null;

  function fail(message) {
    throw new Error('[' + MODULE_NAME + '] ' + message);
  }

  function absolute(value, base) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    try { return new URL(raw, base || BASE).href; } catch (_) { return ''; }
  }

  function decodeEntities(text) {
    return String(text || '')
      .replace(/&nbsp;|&#160;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#0?39;|&apos;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&#(\d+);/g, (_, n) => {
        const code = Number(n);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
      })
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => {
        const code = parseInt(n, 16);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
      });
  }

  function cleanText(value) {
    return decodeEntities(String(value || '')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, ' ')
      .replace(/<(?:br|\/p|\/div|\/h[1-6]|\/li|\/span|\/time)\b[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' '))
      .replace(/[\t\f\v ]+/g, ' ')
      .replace(/\r/g, '')
      .replace(/\n\s*\n+/g, '\n')
      .trim();
  }

  function attr(attributes, name) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = String(attributes || '').match(new RegExp('(?:^|\\s)' + escaped + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'));
    return decodeEntities(match ? (match[1] || match[2] || match[3] || '') : '').trim();
  }

  function metaContent(html, key) {
    const tags = String(html || '').match(/<meta\b[^>]*>/gi) || [];
    for (const tag of tags) {
      const marker = attr(tag, 'property') || attr(tag, 'name') || attr(tag, 'itemprop');
      if (marker.toLowerCase() === String(key).toLowerCase()) return attr(tag, 'content');
    }
    return '';
  }

  function validAnimePath(path) {
    return /^\/anime\/[a-z0-9][a-z0-9-]*-\d+\/?$/i.test(String(path || ''));
  }

  function cardFromAnchor(attributes, inner) {
    const hrefValue = attr(attributes, 'href');
    if (!hrefValue) return null;
    const href = absolute(hrefValue, BASE);
    if (!href || !validAnimePath(new URL(href).pathname)) return null;

    const imageTag = (String(inner || '').match(/<img\b[^>]*>/i) || [])[0] || '';
    const title = attr(imageTag, 'alt') || attr(attributes, 'aria-label') || attr(attributes, 'title') || cleanText(inner);
    const imageValue = attr(imageTag, 'src') || attr(imageTag, 'data-src') || attr(imageTag, 'data-lazy-src') ||
      (attr(imageTag, 'srcset').split(',')[0] || '').trim().split(/\s+/)[0];
    const image = absolute(imageValue, BASE);
    if (!title) return null;
    return { id: href, href, title: title.slice(0, 240), image };
  }

  function parseCards(html, limit) {
    const result = [];
    const seen = Object.create(null);
    const source = String(html || '');
    const anchorRe = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
    let match;
    while ((match = anchorRe.exec(source))) {
      const card = cardFromAnchor(match[1], match[2]);
      if (!card || seen[card.href]) continue;
      seen[card.href] = true;
      result.push(card);
      if (result.length >= (Number(limit) || MAX_FEED_ITEMS)) break;
    }
    return result;
  }

  function slugKey(text) {
    return String(text || '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'feed';
  }

  function parseHomeSections(html) {
    for (const key of Object.keys(homeFeedRoutes)) delete homeFeedRoutes[key];
    const sections = [];
    const seen = Object.create(null);
    const re = /<section\b([^>]*)>([\s\S]*?)<\/section\s*>/gi;
    let match;
    while ((match = re.exec(String(html || '')))) {
      if (!/\bscroll-row-section\b/i.test(attr(match[1], 'class'))) continue;
      const headingTag = (match[2].match(/<h[23]\b[^>]*>[\s\S]*?<\/h[23]\s*>/i) || [])[0] || '';
      const heading = cleanText(headingTag);
      if (!heading) continue;
      const id = 'home-' + slugKey(heading);
      if (seen[id]) continue;
      const items = parseCards(match[2], MAX_SECTION_ITEMS);
      if (!items.length) continue;
      const viewAllAnchor = (match[2].match(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi) || [])
        .map(anchor => ({
          attributes: anchor.match(/^<a\b([^>]*)>/i)?.[1] || '',
          text: cleanText(anchor.replace(/^<a\b[^>]*>/i, '').replace(/<\/a\s*>$/i, '')),
        }))
        .find(anchor => /\bview\s+all\b/i.test(anchor.text));
      let viewAllHref = '';
      if (viewAllAnchor) {
        const candidate = absolute(attr(viewAllAnchor.attributes, 'href'), BASE);
        try {
          const parsed = new URL(candidate);
          if (parsed.protocol === 'https:' && parsed.hostname === 'yomi.to' &&
              (parsed.pathname === '/browse' || parsed.pathname === '/seasonal')) viewAllHref = parsed.href;
        } catch (_) {}
      }
      homeFeedRoutes[id] = viewAllHref;
      seen[id] = true;
      const section = {
        id,
        title: heading,
        style: 'poster',
        items,
      };
      if (viewAllHref) section.viewAll = { mode: 'feed', feedId: id };
      sections.push(section);
      if (sections.length >= 11) break;
    }
    return sections;
  }

  function normalizeItemRef(itemRef) {
    const raw = typeof itemRef === 'string'
      ? itemRef
      : itemRef && (itemRef.href || itemRef.id || itemRef.url) || '';
    const href = absolute(raw, BASE);
    if (!href) fail('The selected anime reference is invalid.');
    let parsed;
    try { parsed = new URL(href); } catch (_) { fail('The selected anime reference is invalid.'); }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'yomi.to' || !validAnimePath(parsed.pathname)) {
      fail('The selected reference is not a Yomi anime page.');
    }
    return parsed.origin + parsed.pathname.replace(/\/$/, '');
  }

  function parseEpisodeRows(html, itemHref) {
    const result = [];
    const byHref = Object.create(null);
    const re = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
    let match;
    while ((match = re.exec(String(html || '')))) {
      const rawHref = attr(match[1], 'href');
      if (!rawHref) continue;
      const href = absolute(rawHref, BASE);
      let parsed;
      try { parsed = new URL(href); } catch (_) { continue; }
      if (parsed.protocol !== 'https:' || parsed.hostname !== 'yomi.to') continue;
      const path = parsed.pathname.replace(/\/$/, '');
      const episodeMatch = path.match(/^\/watch\/(.+)\/([0-9]+(?:\.[0-9]+)?)$/i);
      if (!episodeMatch || BASE + '/anime/' + episodeMatch[1] !== itemHref) continue;

      const number = Number(episodeMatch[2]);
      if (!Number.isFinite(number) || number <= 0) continue;
      const content = match[2];
      const explicitTitle = attr(match[1], 'title') || attr(match[1], 'aria-label');
      const lines = cleanText(content).split('\n').map(s => s.trim()).filter(Boolean);
      const titleLine = lines.find(line =>
        !/^\d+$/.test(line) &&
        !/^ep(?:isode)?\s*\d+(?:\.\d+)?$/i.test(line) &&
        !/^watch\s+ep\s*\d+/i.test(line) &&
        !/^\w{3,9}\s+\d{1,2},\s+\d{4}$/.test(line)
      );
      let title = explicitTitle || titleLine || cleanText(content) || ('Episode ' + number);
      title = title.replace(/^ep(?:isode)?\s*\d+(?:\.\d+)?\s*[:\-–·]?\s*/i, '').trim();
      const episodeHref = BASE + path;
      // Yomi's title page provides exact episode routes but no bulk per-episode dub map.
      // Advertise the page's default sub route; the resolver still checks an explicit dub request.
      const row = { number, href: episodeHref, title: title.slice(0, 240), subAvailable: true, dubAvailable: false };
      const existing = byHref[episodeHref];
      if (!existing || (existing.title.startsWith('Watch Ep ') && !row.title.startsWith('Watch Ep '))) {
        byHref[episodeHref] = row;
      }
    }
    for (const href of Object.keys(byHref)) result.push(byHref[href]);
    result.sort((a, b) => a.number - b.number || a.href.localeCompare(b.href));
    return result;
  }

  async function getText(url, accept, maxBytes) {
    const response = await fetchv2(url, { Accept: accept || 'text/html,application/json;q=0.9,*/*;q=0.8' }, 'GET', null, {
      followRedirects: true,
      maxBytesHint: maxBytes || 3000000,
      timeoutMs: 20000,
    });
    if (!response || Number(response.status) === 0) fail('Yomi could not be reached.');
    if (!response.ok) fail('Yomi returned HTTP ' + Number(response.status) + '.');
    if (response.bodyDropped) fail('Yomi returned a page that is too large to read.');
    let body = typeof response.body === 'string' ? response.body : '';
    if (!body && typeof response.text === 'function') body = await response.text();
    return { body: String(body || ''), finalUrl: response.finalUrlKnown && response.finalUrl ? response.finalUrl : url };
  }

  async function getJson(url, maxBytes) {
    const result = await getText(url, 'application/json,text/plain;q=0.9,*/*;q=0.8', maxBytes || 512000);
    try { return JSON.parse(result.body); } catch (_) { fail('The playback service returned invalid JSON.'); }
  }

  function uniqueCards(cards, limit) {
    const seen = Object.create(null);
    const result = [];
    for (const card of cards || []) {
      if (!card || !card.href || seen[card.href]) continue;
      seen[card.href] = true;
      result.push(card);
      if (result.length >= (limit || MAX_FEED_ITEMS)) break;
    }
    return result;
  }

  async function fetchHomeData() {
    const [home, browse] = await Promise.all([
      getText(BASE + '/', 'text/html,*/*', MAX_PAGE_BYTES),
      getText(BASE + '/browse', 'text/html,*/*', MAX_PAGE_BYTES).catch(() => ({ body: '' })),
    ]);
    const sections = parseHomeSections(home.body);
    const browseItems = parseCards(browse.body, 30);
    if (browseItems.length && !sections.some(s => s.id === 'browse-anime')) {
      sections.push({
        id: 'browse-anime',
        title: 'Browse Anime',
        style: 'poster',
        items: browseItems.slice(0, MAX_SECTION_ITEMS),
        viewAll: { mode: 'feed', feedId: 'browse-anime' },
      });
    }
    return sections.slice(0, 12);
  }

  async function searchResults(query) {
    const term = String(query || '').trim();
    if (!term) return [];
    const url = BASE + '/search?q=' + encodeURIComponent(term);
    const page = await getText(url, 'text/html,*/*', MAX_PAGE_BYTES);
    return uniqueCards(parseCards(page.body, MAX_FEED_ITEMS), MAX_FEED_ITEMS);
  }

  async function detailHtml(href) {
    const now = Date.now();
    if (lastDetailPage && lastDetailPage.href === href && lastDetailPage.expiresAt > now) return lastDetailPage.body;
    const page = await getText(href, 'text/html,*/*', MAX_PAGE_BYTES);
    lastDetailPage = { href, body: page.body, expiresAt: now + 5 * 60 * 1000 };
    return page.body;
  }

  async function extractDetails(itemRef) {
    const href = normalizeItemRef(itemRef);
    const html = await detailHtml(href);
    const h1 = (html.match(/<h1\b[^>]*>[\s\S]*?<\/h1\s*>/i) || [])[0] || '';
    const title = cleanText(h1) || metaContent(html, 'og:title').replace(/\s*[|–-]\s*Yomi\s*$/i, '') ||
      (typeof itemRef === 'object' && itemRef && itemRef.title) || 'Anime';
    const description = metaContent(html, 'description') || metaContent(html, 'og:description');
    const image = (typeof itemRef === 'object' && itemRef && itemRef.image) || metaContent(html, 'og:image') || '';
    return { id: href, href, title: String(title).trim(), image: absolute(image, BASE), description: String(description || '').trim() };
  }

  async function extractEpisodes(itemRef) {
    const href = normalizeItemRef(itemRef);
    const html = await detailHtml(href);
    const rows = parseEpisodeRows(html, href);
    if (rows.length) return rows;
    return [];
  }

  function episodeReference(value) {
    const raw = typeof value === 'string' ? value : value && (value.href || value.id || value.url) || '';
    const href = absolute(raw, BASE);
    let parsed;
    try { parsed = new URL(href); } catch (_) { fail('The selected episode reference is invalid.'); }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'yomi.to') fail('The selected episode is not from Yomi.');
    const match = parsed.pathname.match(/^\/watch\/([a-z0-9][a-z0-9-]*-(\d+))\/([0-9]+(?:\.[0-9]+)?)\/?$/i);
    if (!match) fail('The selected Yomi episode route is not supported.');
    return { animeId: match[2], episode: match[3] };
  }

  function locationHeader(headers) {
    if (!headers || typeof headers !== 'object') return '';
    for (const key of Object.keys(headers)) if (key.toLowerCase() === 'location') return String(headers[key] || '');
    return '';
  }

  async function resolveAniPmRoute(animeId, episode, language) {
    const target = ANI_PM + '/embed/ani/' + encodeURIComponent(animeId) + '/' + encodeURIComponent(episode) + '/' + language +
      '?autoplay=0&autonext=0&episodes=0&color=7c6ee0';
    const direct = await fetchv2(target, { Accept: 'text/html,*/*' }, 'GET', null, {
      followRedirects: false,
      maxBytesHint: 8192,
      timeoutMs: 15000,
    });
    if (!direct || Number(direct.status) === 0) fail('The Yomi playback handoff is unavailable.');
    let finalUrl = '';
    const status = Number(direct.status);
    if (status >= 300 && status < 400) {
      const location = locationHeader(direct.headers);
      if (location) finalUrl = absolute(location, ANI_PM);
    }
    if (!finalUrl && direct.finalUrlKnown && direct.finalUrl) finalUrl = String(direct.finalUrl);
    if (!finalUrl) {
      const followed = await fetchv2(target, { Accept: 'text/html,*/*' }, 'GET', null, {
        followRedirects: true,
        maxBytesHint: 8192,
        timeoutMs: 15000,
      });
      if (followed && followed.status > 0 && followed.ok && followed.finalUrlKnown && followed.finalUrl) finalUrl = followed.finalUrl;
    }
    if (!finalUrl) fail('The Yomi playback handoff did not provide a verified episode route.');
    let parsed;
    try { parsed = new URL(finalUrl); } catch (_) { fail('The Yomi playback handoff returned an invalid route.'); }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'anipm.pk') fail('The playback handoff moved to an unsupported provider.');
    const match = parsed.pathname.match(/^\/anime\/[a-z0-9][a-z0-9-]*-(\d+)\/episode-([0-9]+(?:\.[0-9]+)?)\/?$/i);
    if (!match || String(match[2]) !== String(episode)) fail('The playback handoff did not match the selected episode.');
    return { providerId: match[1], episode: match[2] };
  }

  function trackMode(language) {
    const value = String(language || 'sub').trim().toLowerCase();
    if (value.indexOf('dub') >= 0 || value === 'en' || value === 'english') return 'dub';
    if (value.indexOf('sub') >= 0 || value === 'ja' || value === 'japanese') return 'sub';
    fail('Choose the Japanese subtitle or English dub track.');
  }

  async function extractStreamUrl(episodeHref, language) {
    const episodeRef = episodeReference(episodeHref);
    const mode = trackMode(language);
    const route = await resolveAniPmRoute(episodeRef.animeId, episodeRef.episode, mode);
    const bootUrl = ANIPM + '/api/anime/playback-bootstrap/settlar/' + encodeURIComponent(route.providerId) +
      '?ep=' + encodeURIComponent(route.episode) + '&lang=' + encodeURIComponent(mode) + '&core=0';
    const bootstrap = await getJson(bootUrl, 512000);
    if (!bootstrap || !bootstrap.availability || bootstrap.availability[mode] !== true) {
      fail('Yomi does not have the requested ' + (mode === 'dub' ? 'English dub' : 'Japanese subtitle') + ' track for this episode.');
    }
    const selection = String(bootstrap.settlarSelection || '');
    if (!selection || selection.charAt(0) !== '/' || selection.indexOf('..') >= 0 || selection.length > 4096) {
      fail('The playback service did not return a valid episode selection.');
    }
    const channel = mode === 'sub' ? 'subhard' : 'dub';
    const sessionQuery = new URLSearchParams({
      selection,
      provider: 'anipm',
      ep: route.episode,
      channel,
      telemetry: '0',
    });
    const resolver = await getJson(ANIPM + '/api/anime/settlar/session?' + sessionQuery.toString(), 512000);
    const embedUrl = String(resolver && resolver.embedUrl || '');
    let embed;
    try { embed = new URL(embedUrl); } catch (_) { fail('The playback service did not return a native session.'); }
    const token = embed.searchParams.get('t') || '';
    if (embed.protocol !== 'https:' || embed.hostname !== 'embed.settlar.io' || embed.pathname !== '/embed/v1' ||
        Array.from(embed.searchParams.keys()).length !== 1 || !token || token.length > 4096) {
      fail('The playback service returned an unsupported session route.');
    }
    const session = await getJson(SETTLAR + '/api/embed/session?t=' + encodeURIComponent(token), 512000);
    const mediaUrl = String(session && session.source || '');
    let media;
    try { media = new URL(mediaUrl); } catch (_) { fail('The playback service did not return a native media playlist.'); }
    if (media.protocol !== 'https:' || !['embed.settlar.io', 'vod.settlar.io'].includes(media.hostname) ||
        !/\.m3u8(?:$|\?)/i.test(media.pathname + media.search) || session.kind !== 'hls') {
      fail('The playback service did not return a supported HLS playlist.');
    }
    const subtitles = (Array.isArray(session.subtitles) ? session.subtitles : [])
      .filter(track => track && typeof track.url === 'string' && /^https:\/\//i.test(track.url))
      .map(track => {
        let url;
        try { url = new URL(track.url); } catch (_) { return null; }
        if (url.protocol !== 'https:' || !['embed.settlar.io', 'vod.settlar.io'].includes(url.hostname)) return null;
        return {
          url: url.href,
          label: String(track.label || track.srclang || 'Subtitles').slice(0, 80),
          lang: String(track.srclang || '').slice(0, 16),
          kind: 'subtitles',
          headers: {},
        };
      })
      .filter(Boolean);
    return {
      url: media.href,
      streamType: 'hls',
      headers: {},
      subtitles,
      isLive: false,
      audioLanguage: String(session.audioLang || ''),
    };
  }

  async function discoveryHome() {
    return { sections: await fetchHomeData() };
  }

  async function discoveryFeed(feedId, page) {
    const id = String(feedId || '');
    const pageNum = Math.max(1, Number(page) || 1);
    if (pageNum > 1) return { items: [], page: pageNum, hasMore: false };
    if (id === 'browse-anime') {
      const result = await getText(BASE + '/browse', 'text/html,*/*', MAX_PAGE_BYTES);
      return { items: uniqueCards(parseCards(result.body, MAX_FEED_ITEMS), MAX_FEED_ITEMS), page: 1, hasMore: false };
    }
    const home = await getText(BASE + '/', 'text/html,*/*', MAX_PAGE_BYTES);
    const section = parseHomeSections(home.body).find(item => item.id === id);
    if (!section) return { items: [], page: 1, hasMore: false };
    const sourceRoute = homeFeedRoutes[id];
    if (!sourceRoute) return { items: section.items.slice(0, MAX_FEED_ITEMS), page: 1, hasMore: false };
    const result = await getText(sourceRoute, 'text/html,*/*', MAX_PAGE_BYTES);
    return { items: uniqueCards(parseCards(result.body, MAX_FEED_ITEMS), MAX_FEED_ITEMS), page: 1, hasMore: false };
  }

  globalThis.searchResults = searchResults;
  globalThis.extractDetails = extractDetails;
  globalThis.extractEpisodes = extractEpisodes;
  globalThis.extractStreamUrl = extractStreamUrl;
  globalThis.discoveryHome = discoveryHome;
  globalThis.discoveryFeed = discoveryFeed;
})();
