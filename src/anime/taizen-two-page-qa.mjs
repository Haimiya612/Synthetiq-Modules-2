// Offline optional extension to the row 26 Taizen metadata QA only.
import {normalizeTaizenTitle, renderTaizenQAPreview} from './taizen-metadata-qa.mjs';
const PAGE_SIZE = 25;
const episodeFields = '{ number isSpecial title { english romaji native } }';
export const TAIZEN_TWO_PAGE_QUERY = 'query TaizenTwoPageQA($id: Int!) {' +
  ' anime(id: $id) { id type title { preferred } episodes' +
  ' firstPage: episodeList(page: 1, perPage: ' + PAGE_SIZE + ') ' + episodeFields +
  ' secondPage: episodeList(page: 2, perPage: ' + PAGE_SIZE + ') ' + episodeFields +
  ' } }';
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export function normalizeTaizenTwoPages(payload, anilistId) {
  const anime = payload?.data?.anime;
  if (!object(anime)) return normalizeTaizenTitle(payload, anilistId);
  const getPage = alias => {
    const rows = Object.hasOwn(anime, alias) ? anime[alias] : null;
    const episodeList = Array.isArray(rows) && rows.length <= PAGE_SIZE ? Array.from(rows) : null;
    return normalizeTaizenTitle({...payload, data: {anime: {...anime, episodeList}}}, anilistId);
  };
  const {episodeSample: first, ...title} = getPage('firstPage');
  const {episodeSample: second} = getPage('secondPage');
  const seen = new Set(first.map(ep => ep.episodeNumber));
  if (second.some(ep => seen.has(ep.episodeNumber))) throw Error('TAIZEN_CROSS_PAGE_DUPLICATE');
  if (first.length < PAGE_SIZE && second.length > 0) throw Error('TAIZEN_INCONSISTENT_SHORT_PAGE');
  // Report only the bounded sample, not the number of items on the server.
  const shortPage = first.length < PAGE_SIZE ? 1 : second.length < PAGE_SIZE ? 2 : null;
  return Object.freeze({...title,
    pages: Object.freeze([
      Object.freeze({page: 1, episodeSample: first}),
      Object.freeze({page: 2, episodeSample: second})
    ]),
    coverage: Object.freeze({recordCount: first.length + second.length, perPage: PAGE_SIZE, shortPage})
  });
}
const escape = s => s.replace(/[&<>"']/g, char =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);
export function renderTaizenTwoPageQAPreview(payload, anilistId) {
  const title = normalizeTaizenTwoPages(payload, anilistId);
  if (!title) return renderTaizenQAPreview(payload, anilistId);
  const {recordCount, perPage, shortPage} = title.coverage;
  const coverage = shortPage === null
    ? 'Both metadata pages were full. Further pages were not checked.'
    : 'Metadata page ' + shortPage + ' was short, the documented end signal for this response.';
  const pages = title.pages.map(({page, episodeSample}) => {
    const rows = episodeSample.map(ep => '<li>Episode ' + ep.episodeNumber + ': ' +
      (ep.title === null ? 'Title not listed' : escape(ep.title)) + '</li>').join('');
    return '<section><h2>Metadata page ' + page + '</h2>' +
      (rows ? '<ul>' + rows + '</ul>' : '<p>No episode records in this page.</p>') + '</section>';
  }).join('');
  return '<!doctype html><html lang="en"><meta charset="utf-8"><title>Local two-page metadata QA</title>' +
    '<body><main><h1>' + escape(title.title) + '</h1><p>AniList ID: ' + title.anilistId +
    '</p><p>Reported episode count: ' + (title.episodeCount ?? 'Unknown') + '</p><p>' + recordCount +
    ' regular episode records across two requested pages (up to ' + perPage + ' per page). ' + coverage +
    ' This is metadata only, not a playback or availability check.</p>' + pages + '</main>' +
    '<footer><a href="' + title.attribution.href + '">' + title.attribution.label + '</a></footer></body></html>';
}
