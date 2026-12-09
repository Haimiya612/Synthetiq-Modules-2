import { createHash } from 'node:crypto';
import { readFile, realpath, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';

const rawBase = 'https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/modules/';
const root = fileURLToPath(new URL('../', import.meta.url));

export async function buildCatalog(input, modulesDir) {
  const { schemaVersion, repositoryId, name, enabled, modules } = input;
  if (schemaVersion !== 1 || repositoryId !== 'synthetiq-modules-2' ||
      typeof name !== 'string' || !name.trim() || typeof enabled !== 'boolean' || !Array.isArray(modules)) {
    throw new Error('Invalid schemaVersion 1 catalog header.');
  }
  const seen = new Set();
  const output = [];
  for (const entry of modules) {
    const { packageFile, packageUrl, sha256, moduleId, moduleIdentity, moduleIdentityNumber, moduleFamilyId, version, name: moduleName, contentType, ...extra } = entry;
    if (packageUrl !== undefined || sha256 !== undefined || extra.signature !== undefined) {
      throw new Error('Use packageFile; URLs and checksums are generated. Do not copy upstream signatures.');
    }
    if ([moduleId, moduleIdentity, moduleFamilyId, moduleName].some(value => typeof value !== 'string' || !value.trim()) ||
        !Number.isSafeInteger(moduleIdentityNumber) || moduleIdentityNumber <= 0 ||
        contentType !== 'video' || typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(version)) {
      throw new Error('Invalid module identity, version, name, or content type: ' + moduleId);
    }
    for (const key of ['id:' + moduleId, 'identity:' + moduleIdentity, 'number:' + moduleIdentityNumber]) {
      if (seen.has(key)) throw new Error('Duplicate module identity: ' + key);
      seen.add(key);
    }
    if (typeof packageFile !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*\.zip$/.test(packageFile)) {
      throw new Error('packageFile must be a ZIP filename inside modules/.');
    }
    const dir = await realpath(modulesDir);
    const target = join(dir, packageFile);
    if (await realpath(target) !== target) throw new Error('Symlinked ZIP is not allowed.');
    const bytes = await readFile(target);
    if (bytes.length < 22 || bytes.subarray(0,4).toString('hex') !== '504b0304') {
      throw new Error('Not a nonempty ZIP package: ' + packageFile);
    }
    output.push({ moduleId, name: moduleName, moduleFamilyId, moduleIdentity, moduleIdentityNumber, contentType, version,
      packageUrl: rawBase + encodeURIComponent(packageFile),
      sha256: createHash('sha256').update(bytes).digest('hex'), ...extra });
  }
  return { schemaVersion, repositoryId, name, enabled, modules: output };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const input = JSON.parse(await readFile(join(root,'catalog/local-modules.json'),'utf8'));
  const next = JSON.stringify(await buildCatalog(input, join(root,'modules')), null, 2) + '\n';
  const destination = join(root,'repository.json');
  const inventory=JSON.parse(await readFile(join(root,'catalog/provider-candidates.json'),'utf8'));
  const anime=JSON.parse(await readFile(join(root,'catalog/anime-streaming.json'),'utf8'));
  const experimental=JSON.stringify({...JSON.parse(next),candidateCount:inventory.providers.length,candidates:inventory.providers,animeCandidateCount:anime.providers.length,animeCandidates:anime.providers},null,2)+'\n';
  const experimentalDestination=join(root,'experimental.json');
  if (process.argv[2] === 'sync') { await writeFile(destination, next); await writeFile(experimentalDestination,experimental); }
  else if (process.argv[2] === 'check') {
    if (await readFile(destination,'utf8') !== next || await readFile(experimentalDestination,'utf8') !== experimental) throw new Error('Catalog out of date. Run npm run sync.');
  } else throw new Error('Use npm run sync or npm run check.');
  console.log('Catalog OK: ' + input.modules.length + ' module(s).');
}
