import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// This is a two-index release-policy check, not a signature verifier.
// Run "npm run check" in each revision to bind the indexes to their artifacts.
const requireThat = (ok, message) => { if (!ok) throw new Error(message); };

function inspect(index) {
  requireThat(index?.schemaVersion === 1 && index.repositoryId === 'synthetiq-modules-2'
    && index.enabled === true && Array.isArray(index.modules) && index.modules.length,
  'Expected a non-empty, enabled Synthetiq Modules 2 index');
  requireThat(Number.isSafeInteger(index.bundle?.version) && index.bundle.version >= 1, 'Expected a valid bundle version');
  const publisher = index.publicKeyJwk;
  const coordinate = x => typeof x === 'string' && /^[A-Za-z0-9_-]{43}$/.test(x);
  requireThat(publisher?.kty === 'EC' && publisher.crv === 'P-256' &&
    coordinate(publisher.x) && coordinate(publisher.y) && !Object.hasOwn(publisher, 'd'),
  'Expected a public P-256 publisher key');
  requireThat(Number.isSafeInteger(index.publishedAtMs) && index.publishedAtMs > 0, 'Expected a valid publication time');
  const ids = new Map(), identities = new Map(), numbers = new Map(), paths = new Map();
  for (const [kind, entry] of [['bundle', index.bundle], ...index.modules.map(m => ['module', m])]) {
    requireThat(typeof entry?.packagePath === 'string' && entry.packagePath.length &&
      /^[a-f0-9]{64}$/.test(entry.sha256) && !paths.has(entry.packagePath), 'Invalid or duplicate package descriptor');
    paths.set(entry.packagePath, entry.sha256);
    if (kind === 'bundle') continue;
    for (const [key, table] of [['moduleId', ids], ['moduleIdentity', identities], ['moduleIdentityNumber', numbers]]) {
      const value = entry[key];
      const valid = key === 'moduleIdentityNumber' ? Number.isSafeInteger(value) && value > 0 : typeof value === 'string' && value.length > 0;
      requireThat(valid && !table.has(value), 'Invalid or duplicate ' + key);
      table.set(value, entry);
    }
    requireThat(typeof entry.moduleFamilyId === 'string' && entry.moduleFamilyId.length &&
      typeof entry.version === 'string' && entry.version.length, 'Expected a stable family and module version');
  }
  return { ids, identities, numbers, paths };
}

export function compareReleases(prior, next) {
  const before = inspect(prior), after = inspect(next);
  requireThat(isDeepStrictEqual(prior.publicKeyJwk, next.publicKeyJwk),
    'Publisher key changed; stop for separate owner-approved trust migration');
  if (isDeepStrictEqual(prior, next)) return 'Unchanged release: bundle ' + prior.bundle.version;
  requireThat(next.bundle.version > prior.bundle.version, 'Changed index must advance the bundle version');
  requireThat(next.publishedAtMs > prior.publishedAtMs, 'Changed index must advance publication time');
  requireThat(next.bundle.packagePath !== prior.bundle.packagePath, 'New bundle needs a new package path');
  for (const [path, digest] of after.paths) {
    requireThat(!before.paths.has(path) || before.paths.get(path) === digest, 'Previously listed ZIP path has different bytes: ' + path);
  }
  for (const m of after.ids.values()) {
    for (const old of [before.identities.get(m.moduleIdentity), before.numbers.get(m.moduleIdentityNumber)]) {
      requireThat(!old || old.moduleId === m.moduleId, 'Previous module identity reassigned to ' + m.moduleId);
    }
    const previous = before.ids.get(m.moduleId);
    if (!previous) continue;
    for (const key of ['moduleIdentity', 'moduleIdentityNumber', 'moduleFamilyId']) {
      requireThat(previous[key] === m[key], 'Identity changed for ' + m.moduleId + ': ' + key);
    }
    if (previous.version === m.version) {
      requireThat(previous.sha256 === m.sha256 && previous.packagePath === m.packagePath, 'Same module version must keep its ZIP and path: ' + m.moduleId);
    } else {
      requireThat(previous.packagePath !== m.packagePath, 'New module version needs a new ZIP path: ' + m.moduleId);
    }
  }
  return 'Release transition OK: bundle ' + prior.bundle.version + ' -> ' + next.bundle.version;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (process.argv.length !== 4) throw Error('Usage: node scripts/release-preflight.mjs PRIOR_INDEX.json CANDIDATE_INDEX.json');
    const [prior, next] = await Promise.all(process.argv.slice(2).map(async p => JSON.parse(await readFile(p, 'utf8'))));
    console.log(compareReleases(prior, next));
  } catch (e) { console.error('Release preflight failed:', e.message); process.exitCode = 1; }
}
