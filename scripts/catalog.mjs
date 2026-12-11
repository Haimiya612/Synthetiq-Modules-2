import { createHash } from 'node:crypto';
import { readFile, realpath, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
import { signIndex, verifyIndex } from './signed-index.mjs';

const rawBase = 'https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/modules/';
const root = fileURLToPath(new URL('../', import.meta.url));

export async function buildCatalog(input, modulesDir) {
  const { schemaVersion, repositoryId, name, enabled, publishedAtMs, modules } = input;
  if (schemaVersion !== 1 || repositoryId !== 'synthetiq-modules-2' ||
      typeof name !== 'string' || !name.trim() || typeof enabled !== 'boolean' || !Array.isArray(modules)) {
    throw new Error('Invalid schemaVersion 1 catalog header.');
  }
  if (!Number.isSafeInteger(publishedAtMs) || publishedAtMs <= 0) throw new Error('Invalid catalogue publication timestamp.');
  const seen = new Set();
  const output = [];
  for (const entry of modules) {
    const { packageFile, packageUrl, packagePath, sha256, minAppVersion, publishedAtMs: modulePublishedAtMs, moduleId, moduleIdentity, moduleIdentityNumber, moduleFamilyId, version, name: moduleName, contentType, ...extra } = entry;
    if (packageUrl !== undefined || packagePath !== undefined || sha256 !== undefined || extra.signature !== undefined) {
      throw new Error('Use packageFile; URLs and checksums are generated. Do not copy upstream signatures.');
    }
    if ([moduleId, moduleIdentity, moduleFamilyId, moduleName].some(value => typeof value !== 'string' || !value.trim()) ||
        !Number.isSafeInteger(moduleIdentityNumber) || moduleIdentityNumber <= 0 ||
        contentType !== 'video' || typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(version)) {
      throw new Error('Invalid module identity, version, name, or content type: ' + moduleId);
    }
    if (typeof minAppVersion !== 'string' || !/^\d+\.\d+\.\d+$/.test(minAppVersion) || !Number.isSafeInteger(modulePublishedAtMs) || modulePublishedAtMs <= 0 || modulePublishedAtMs > publishedAtMs) {
      throw new Error('Invalid module compatibility or publication metadata: ' + moduleId);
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
      minAppVersion, packageUrl: rawBase + encodeURIComponent(packageFile),
      packagePath: new URL(rawBase + encodeURIComponent(packageFile)).pathname,
      sha256: createHash('sha256').update(bytes).digest('hex'), publishedAtMs: modulePublishedAtMs, ...extra });
  }
  return { schemaVersion, repositoryId, name, enabled, publishedAtMs, modules: output };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const input = JSON.parse(await readFile(join(root,'catalog/local-modules.json'),'utf8'));
  const unsigned = await buildCatalog(input, join(root,'modules'));
  const destination = join(root,'repository.json');
  if (unsigned.modules.length === 0) {
    if (unsigned.enabled) throw Error('An empty catalog must remain disabled.');
    const next = JSON.stringify(unsigned,null,2)+'\n';
    if (process.argv[2] === 'sync') await writeFile(destination,next);
    else if (process.argv[2] === 'check') {
      if (await readFile(destination,'utf8') !== next) throw Error('Disabled catalog does not match its source.');
    } else throw Error('Use npm run sync or npm run check.');
    console.log('Disabled catalog OK: 0 modules.');
  } else {
    const config = JSON.parse(await readFile(join(root,'catalog/signing.json'),'utf8'));
    const bundles = join(root,'bundles');
    if (process.argv[2] === 'sync') {
      if (!process.env.MODULE_REPOSITORY_SIGNING_KEY_FILE) throw Error('Set MODULE_REPOSITORY_SIGNING_KEY_FILE to the private JWK kept outside the repository.');
      const privateJwk = JSON.parse(await readFile(process.env.MODULE_REPOSITORY_SIGNING_KEY_FILE,'utf8'));
      const next = await signIndex(unsigned,config,bundles,privateJwk);
      await verifyIndex(next,unsigned,config,bundles);
      await writeFile(destination,JSON.stringify(next,null,2)+'\n');
    } else if (process.argv[2] === 'check') {
      await verifyIndex(JSON.parse(await readFile(destination,'utf8')),unsigned,config,bundles);
    } else throw new Error('Use npm run sync or npm run check.');
    console.log('Signed catalogue OK: ' + input.modules.length + ' module(s).');
  }
}
