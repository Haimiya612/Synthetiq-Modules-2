import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validateNativeLead } from '../src/anime/native-lead.mjs';

const allowedGrades = new Set(['A', 'B', 'C', 'D', 'E', 'U']);
const scope = 'https://fmhy.net/video#anime-streaming';
const routes = Object.freeze({
  A: 'review-native-evidence',
  B: 'await-external-contract',
  C: 'web-embed-only',
  D: 'stop-restricted',
  E: 'stop-unavailable',
  U: 'research-documentation'
});

export function planProviderWork(matrix, packets = []) {
  if (matrix?.schemaVersion !== 1 || matrix.source !== scope || !Array.isArray(matrix.rows)) {
    throw Error('Expected the FMHY Anime Streaming matrix');
  }
  if (!Array.isArray(packets)) throw Error('Expected an array of local lead packets');
  const byRow = new Map(), pending = new Set();
  for (const packet of packets) {
    if (!Number.isSafeInteger(packet?.row) || packet.row < 1 || byRow.has(packet.row) ||
        typeof packet.provider !== 'string' || !packet.provider) {
      throw Error('Invalid or duplicate lead packet');
    }
    byRow.set(packet.row, packet);
    pending.add(packet.row);
  }
  const seen = new Set(), work = [];
  for (const row of matrix.rows) {
    if (!Number.isSafeInteger(row?.row) || row.row < 1 || seen.has(row.row)) {
      throw Error('Invalid or duplicate FMHY row number');
    }
    seen.add(row.row);
    if (row.lane !== 'anime' || row.kind !== 'anime') continue;
    if (!allowedGrades.has(row.grade) || !Array.isArray(row.listedNames) ||
        !row.listedNames.length || row.listedNames.some(n => typeof n !== 'string' || !n.trim())) {
      throw Error('Invalid anime qualification row: ' + row.row);
    }
    if (row.grade === 'A' && (!row.nativeEvidence || typeof row.nativeEvidence !== 'object')) {
      throw Error('Native evidence missing for row: ' + row.row);
    }
    const job = { row: row.row, names: [...row.listedNames], grade: row.grade,
      action: routes[row.grade], reviewedAt: row.evidence?.asOf ?? null };
    const packet = byRow.get(row.row);
    if (packet) {
      pending.delete(row.row);
      if (!row.listedNames.includes(packet.provider)) throw Error('Lead provider does not match FMHY row: ' + row.row);
      // A packet cannot override an unresolved, embed-only, restricted or retired row.
      if (row.grade === 'B') {
        const validation = validateNativeLead(packet.evidence);
        if (validation.ready) {
          job.action = 'engineering-review';
          job.provider = packet.provider;
        } else {
          job.blockers = [...validation.blockers];
        }
      }
    }
    work.push(job);
  }
  if (pending.size) throw Error('Lead packet does not name an eligible anime matrix row');
  return work.sort((a,b) => a.row-b.row);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (process.argv.length > 4) throw Error('Usage: node scripts/provider-queue.mjs [matrix.json] [local-leads.json]');
    const path = process.argv[2] ?? new URL('../catalog/ascendancy-provider-matrix.json', import.meta.url);
    const packets = process.argv[3] ? JSON.parse(await readFile(process.argv[3], 'utf8')) : [];
    const jobs = planProviderWork(JSON.parse(await readFile(path, 'utf8')), packets);
    const counts = Object.fromEntries([...Object.values(routes), 'engineering-review'].map(a => [a, jobs.filter(j => j.action === a).length]));
    console.log(JSON.stringify({ counts, jobs }, null, 2));
  } catch (e) {
    console.error('Provider queue failed:', e.message);
    process.exitCode = 1;
  }
}
