import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { overlayProviderCoverage, prioritizeScoutWork } from '../src/anime/provider-coverage.mjs';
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
  const aliasRestrictions = new Map(), pendingRestrictions = new Set();
  if (matrix.aliasRestrictions !== undefined && !Array.isArray(matrix.aliasRestrictions)) {
    throw Error('Expected an array of exact-name restrictions');
  }
  for (const restriction of matrix.aliasRestrictions ?? []) {
    if (!Number.isSafeInteger(restriction?.row) || restriction.row < 1 ||
        typeof restriction.name !== 'string' || !restriction.name ||
        restriction.route !== 'external-automation' ||
        typeof restriction.evidence !== 'string' || !/^https:\/\//.test(restriction.evidence) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(restriction.asOf)) {
      throw Error('Invalid exact-name restriction');
    }
    const names = aliasRestrictions.get(restriction.row) ?? new Set();
    if (names.has(restriction.name)) throw Error('Duplicate exact-name restriction');
    names.add(restriction.name);
    aliasRestrictions.set(restriction.row, names);
    pendingRestrictions.add(restriction.row);
  }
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
    if (row.grade === 'A' && (typeof row.nativeEvidence !== 'string' || !/^catalog\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.json$/.test(row.nativeEvidence))) {
      throw Error('Native evidence missing for row: ' + row.row);
    }
    const job = { row: row.row, names: [...row.listedNames], grade: row.grade,
      action: routes[row.grade], reviewedAt: row.evidence?.asOf ?? null };
    if (row.queue === 'owner-paused') job.action = 'hold-owner-paused';
    const closedNames = aliasRestrictions.get(row.row);
    if (closedNames) {
      pendingRestrictions.delete(row.row);
      if ([...closedNames].some(name=>!row.listedNames.includes(name))) {
        throw Error('Restricted name does not match FMHY row: ' + row.row);
      }
      job.restrictedNames = row.listedNames.filter(name=>closedNames.has(name));
    }
    const packet = byRow.get(row.row);
    if (packet) {
      pending.delete(row.row);
      if (!row.listedNames.includes(packet.provider)) throw Error('Lead provider does not match FMHY row: ' + row.row);
      // A packet cannot override an unresolved, embed-only, restricted or retired row.
      if (closedNames?.has(packet.provider)) {
        job.blockers = ['ALIAS_ROUTE_RESTRICTED'];
      } else if (row.grade === 'B' && job.action !== 'hold-owner-paused') {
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
  if (pendingRestrictions.size) throw Error('Exact-name restriction does not name an anime row');
  if (pending.size) throw Error('Lead packet does not name an eligible anime matrix row');
  return work.sort((a,b) => a.row-b.row);
}

export function pendingScoutWork(order, ledger) {
  if (ledger?.schemaVersion !== 1 || ledger.source !== scope || !Array.isArray(ledger.providers)) {
    throw Error('Expected the FMHY Anime Streaming status ledger');
  }
  const pending = new Set(['PENDING', 'SCREENING']);
  const byListing = new Map();
  for (const entry of ledger.providers) {
    if (entry.row === null) continue;
    const key = JSON.stringify([entry.row, entry.provider]);
    if (!Number.isSafeInteger(entry.row) || entry.row < 1 || typeof entry.provider !== 'string' ||
        !entry.provider || !Object.hasOwn(ledger.counts ?? {}, entry.status) || byListing.has(key)) {
      throw Error('Invalid or ambiguous status for FMHY row: ' + entry.row);
    }
    byListing.set(key, entry.status);
  }
  return order.map(job => ({ ...job, names: job.names.filter(name => {
    const status = byListing.get(JSON.stringify([job.row, name]));
    return status === undefined || pending.has(status);
  }) })).filter(job => job.names.length > 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (process.argv.length > 6) throw Error('Usage: node scripts/provider-queue.mjs [matrix.json] [local-leads.json] [coverage.json] [status.json]');
    const path = process.argv[2] ?? new URL('../catalog/ascendancy-provider-matrix.json', import.meta.url);
    const packets = process.argv[3] ? JSON.parse(await readFile(process.argv[3], 'utf8')) : [];
    const coveragePath = process.argv[4] ?? new URL('../catalog/ascendancy-upstream-coverage.json', import.meta.url);
    const routed = planProviderWork(JSON.parse(await readFile(path, 'utf8')), packets);
    const jobs = overlayProviderCoverage(routed, JSON.parse(await readFile(coveragePath, 'utf8')));
    const counts = Object.fromEntries([...Object.values(routes), 'engineering-review', 'hold-owner-paused'].map(a => [a, jobs.filter(j => j.action === a).length]));
    const scoutOrder = prioritizeScoutWork(jobs);
    const statusPath = process.argv[5] ?? (!process.argv[2] ? new URL('../catalog/PROVIDER_STATUS.json', import.meta.url) : null);
    const ledger = statusPath ? JSON.parse(await readFile(statusPath, 'utf8')) : null;
    const nextScoutOrder = ledger ? pendingScoutWork(scoutOrder, ledger) : scoutOrder;
    console.log(JSON.stringify({ counts, scoutOrder, nextScoutOrder, jobs }, null, 2));
  } catch (e) {
    console.error('Provider queue failed:', e.message);
    process.exitCode = 1;
  }
}
