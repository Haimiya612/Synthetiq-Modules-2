// Public episode listing only. No stream resolution or fabricated availability.
function attribute(tag, name) {
  const match = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i').exec(tag);
  return match ? match[1] ?? match[2] : null;
}
function flag(value) {
  if (value === '0') return false;
  if (value === '1') return true;
  if (value === null) return null;
  throw Error('Invalid episode availability flag');
}
export function parseEpisodeMetadata(html) {
  if (typeof html !== 'string' || html.length > 2_000_000) throw Error('Invalid episode metadata document');
  const body = html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  const containers = [...body.matchAll(/<div\b[^>]*>/gi)].filter(m => attribute(m[0], 'data-episodes-container') !== null);
  if (containers.length !== 1) throw Error('Missing or ambiguous episode container');
  const tail = body.slice(containers[0].index + containers[0][0].length);
  let depth = 1, end = -1;
  for (const tag of tail.matchAll(/<\/?div\b[^>]*>/gi)) {
    depth += tag[0].startsWith('</') ? -1 : 1;
    if (depth === 0) { end = tag.index; break; }
  }
  if (end < 0) throw Error('Incomplete episode container');
  const rows = new Map();
  for (const match of tail.slice(0, end).matchAll(/<div\b[^>]*>/gi)) {
    const tag = match[0];
    if (attribute(tag, 'data-ep-item') === null) continue;
    const raw = attribute(tag, 'data-ep-number');
    const number = Number(raw);
    if (!raw || !/^\d+$/.test(raw) || !Number.isSafeInteger(number) || number < 1) throw Error('Invalid episode number');
    const title = attribute(tag, 'data-ep-title');
    if (!title || !title.trim() || title.length > 400) throw Error('Missing episode title');
    if (rows.has(number)) throw Error('Duplicate episode number');
    rows.set(number, {number, title: title.trim(), subListed: flag(attribute(tag, 'data-has-sub')), dubListed: flag(attribute(tag, 'data-has-dub')), future: flag(attribute(tag, 'data-ep-future'))});
    if (rows.size > 5000) throw Error('Too many episode rows');
  }
  if (!rows.size) throw Error('No observed episode metadata');
  return [...rows.values()].sort((a,b) => a.number-b.number);
}
