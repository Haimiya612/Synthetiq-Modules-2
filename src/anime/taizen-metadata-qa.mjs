// Offline metadata QA for the upstream credited on FMHY row 26.
// Contract only: no networking, downloader, artwork, extras or Player handlers.
// https://taizen.moe/api-docs and https://taizen.moe/terms
export const TAIZEN_TITLE_QUERY = 'query TaizenMetadataQA($id: Int!) {' +
  ' anime(id: $id) { id type title { preferred } episodes' +
  ' episodeList(page: 1, perPage: 25) { number isSpecial title { english romaji native } }' +
  ' } }';
const credit = Object.freeze({label: 'Data from Taizen', href: 'https://taizen.moe'});
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const int = n => Number.isInteger(n) && n >= 0 && n <= 2147483647;
const positive = n => int(n) && n > 0;
const text = s => typeof s === 'string' && s.length <= 400 && s.trim() !== '';
const field = (row, key) => {
  if (!Object.hasOwn(row, key)) throw Error('TAIZEN_METADATA_SCHEMA');
  return row[key];
};
export function normalizeTaizenTitle(payload, anilistId) {
  if (!positive(anilistId)) throw Error('TAIZEN_EXPECTED_ANILIST_ID');
  if (!object(payload)) throw Error('TAIZEN_METADATA_SCHEMA');
  if (Object.hasOwn(payload, 'errors') && (!Array.isArray(payload.errors) || payload.errors.length > 0)) throw Error('TAIZEN_GRAPHQL_ERROR');
  if (!object(payload.data)) throw Error('TAIZEN_METADATA_SCHEMA');
  const anime = field(payload.data, 'anime');
  if (anime === null) return null;
  if (!object(anime)) throw Error('TAIZEN_METADATA_SCHEMA');
  if (field(anime, 'id') !== anilistId || field(anime, 'type') !== 'ANIME') throw Error('TAIZEN_METADATA_IDENTITY');
  const title = field(anime, 'title'), episodeCount = field(anime, 'episodes'), rows = field(anime, 'episodeList');
  if (!object(title) || !text(field(title, 'preferred')) || (episodeCount !== null && !int(episodeCount)) ||
      !Array.isArray(rows) || rows.length > 25) throw Error('TAIZEN_METADATA_SCHEMA');
  const seen = new Set();
  const episodeSample = Object.freeze(rows.map(row => {
    if (!object(row) || !positive(field(row, 'number')) || field(row, 'isSpecial') !== false ||
        seen.has(row.number) || !object(field(row, 'title'))) throw Error('TAIZEN_EPISODE_SCHEMA');
    const names = ['english', 'romaji', 'native'].map(key => field(row.title, key));
    if (names.some(name => name !== null && !text(name))) throw Error('TAIZEN_EPISODE_SCHEMA');
    seen.add(row.number);
    return Object.freeze({taizenTitleId: anilistId, episodeNumber: row.number, title: names.find(name => name !== null)?.trim() ?? null});
  }));
  return Object.freeze({anilistId, title: title.preferred.trim(), episodeCount, episodeSample, attribution: credit});
}
const escape = value => String(value).replace(/[&<>"']/g, char =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);
// The only display provided here: standalone local QA, never a Player module.
export function renderTaizenQAPreview(payload, anilistId) {
  const title = normalizeTaizenTitle(payload, anilistId);
  const items = title?.episodeSample.map(ep => '<li>Episode ' + ep.episodeNumber + ': ' +
    (ep.title === null ? 'Title not listed' : escape(ep.title)) + '</li>').join('');
  const body = title
    ? '<h1>' + escape(title.title) + '</h1><p>AniList ID: ' + title.anilistId +
      '</p><p>Reported episode count: ' + (title.episodeCount ?? 'Unknown') +
      '</p><h2>Episode metadata sample</h2>' + (items ? '<ul>' + items + '</ul>' : '<p>No episode records in this sample.</p>')
    : '<h1>Title not found</h1>';
  return '<!doctype html><html lang="en"><meta charset="utf-8"><title>Local metadata QA</title>' +
    '<body><main>' + body + '</main><footer><a href="' + credit.href + '">' + credit.label + '</a></footer></body></html>';
}
