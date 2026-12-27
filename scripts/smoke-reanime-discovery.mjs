import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { build, manifest } from './build-reanime-cz-discovery-refresh.mjs';
import { launchInspectionBrowser } from './screen-fmhy-anime.mjs';

const origin = 'https://reanime.cz';
const maximumBytes = manifest.config.caps.maxResponseBytes;
const directory = await mkdtemp(join(tmpdir(), 'reanime-discovery-live-'));
const args = process.argv.slice(2);
const throughBrowser = args[0] === '--browser';
if (throughBrowser) args.shift();
let browser;
const receipt = {
  module: manifest.id, version: manifest.moduleVersion,
  targetPlayer: '9.0.112+292 on iOS', checkedAt: new Date().toISOString(),
  transport: throughBrowser ? 'sandboxed Chromium' : 'Node fetch',
  stages: {}, requests: [], playerImport: 'NOT TESTED', providerPlayback: 'BLOCKED'
};

function allowsMetadataPage(url) {
  return url.origin === origin && !url.username && !url.password &&
    /^\/(?:home|search|anime\/[a-z0-9-]+|watch\/[a-z0-9-]+)$/.test(url.pathname);
}

async function browserBridge(url, headers, result) {
  const page = await browser.newPage({ acceptDownloads: false, serviceWorkers: 'block' });
  try {
    await page.route('**/*', route => {
      const request = route.request();
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()
          && allowsMetadataPage(new URL(request.url()))) return route.continue();
      return route.abort();
    });
    await page.setExtraHTTPHeaders({ Accept: headers.Accept });
    const response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 10_000 });
    result.status = response?.status() ?? 0;
    const finalUrl = page.url();
    if (!allowsMetadataPage(new URL(finalUrl))) throw Error('Navigation left the public catalogue scope');
    const standard = { ok: response?.ok() ?? false, status: result.status, finalUrlKnown: true, finalUrl };
    if (!standard.ok) return standard;
    const bytes = await response.body();
    if (bytes.length > maximumBytes) return { ...standard, bodyDropped: true, bodyBytes: bytes.length };
    return { ...standard, bodyDropped: false, bodyBytes: bytes.length, text: async () => bytes.toString('utf8') };
  } finally { await page.close(); }
}

async function bridge(reference, headers, method) {
  const url = new URL(reference);
  if (method !== 'GET' || !allowsMetadataPage(url)) {
    throw Error('Request outside the public catalogue scope');
  }
  if (receipt.requests.length >= 8) throw Error('Live request budget exhausted');
  const result = { route: url.pathname.replace(/^(\/(?:anime|watch)\/).+$/, '$1:title'), status: 0 };
  receipt.requests.push(result);
  if (throughBrowser) return browserBridge(url, headers, result);
  const response = await fetch(url, {
    headers: { Accept: headers.Accept }, redirect: 'manual', signal: AbortSignal.timeout(10_000)
  });
  result.status = response.status;
  const standard = { ok: response.ok, status: response.status, finalUrlKnown: true, finalUrl: response.url };
  if (!response.ok) {
    await response.body?.cancel();
    return standard;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maximumBytes) {
      await reader.cancel();
      return { ...standard, bodyDropped: true, bodyBytes: bytes };
    }
    chunks.push(value);
  }
  const html = Buffer.concat(chunks).toString('utf8');
  return { ...standard, bodyDropped: false, bodyBytes: bytes, text: async () => html };
}

function isCard(card) {
  return card.id === card.href && /^https:\/\/reanime\.cz\/anime\/[a-z0-9-]+$/.test(card.href) && Boolean(card.title);
}

let stage = 'package';
try {
  // Execute the reviewed, locally rebuilt source. The optional argument
  // verifies the distributable bytes before using the known package.
  if (args.length > 1) throw Error('Usage: node scripts/smoke-reanime-discovery.mjs [--browser] [candidate.zip]');
  const archive = join(directory, 'candidate.zip');
  await build(archive);
  const bytes = await readFile(archive);
  if (args[0]) assert.ok(bytes.equals(await readFile(args[0])), 'Candidate differs from the local build');
  receipt.sha256 = createHash('sha256').update(bytes).digest('hex');
  const script = execFileSync('unzip', ['-p', archive, manifest.id + '/index.js'], { encoding: 'utf8' });
  const runtime = vm.createContext({ fetchv2: bridge });
  vm.runInContext(script, runtime, { timeout: 1_000 });
  receipt.stages.package = 'PASS';

  stage = 'home';
  if (throughBrowser) browser = await launchInspectionBrowser();
  const home = await runtime.discoveryHome();
  const catalogue = home.sections.find(section => section.id === 'all-anime');
  assert.ok(catalogue?.items.length && catalogue.items.every(isCard), 'No verified direct catalogue in Home');
  receipt.stages.home = 'PASS';
  receipt.homeSections = home.sections.map(({ id, items }) => ({ id, items: items.length }));

  stage = 'pagination';
  const first = await runtime.discoveryFeed('all', 1);
  assert.deepEqual(first.items.map(item => item.id), catalogue.items.map(item => item.id));
  if (first.hasMore) {
    const second = await runtime.discoveryFeed('all', 2);
    const seen = new Set(first.items.map(item => item.id));
    assert.ok(second.page === 2 && second.items.length && second.items.every(item => isCard(item) && !seen.has(item.id)));
    receipt.secondPageCards = second.items.length;
  }
  receipt.stages.pagination = first.hasMore ? 'PASS' : 'NOT TESTED';

  stage = 'search';
  const original = first.items[0];
  const search = await runtime.searchResults(original.title);
  assert.ok(search.some(item => item.id === original.id && isCard(item)), 'Exact catalogue title was absent from search');
  receipt.stages.search = 'PASS';
  receipt.searchCards = search.filter(isCard).length;

  stage = 'details';
  const details = await runtime.extractDetails(original.href);
  assert.equal(details.id, original.id);
  assert.ok(details.title && typeof details.description === 'string');
  receipt.stages.details = 'PASS';

  stage = 'episodes';
  const episodes = await runtime.extractEpisodes(original.href);
  assert.ok(episodes.every(episode => episode.href.startsWith(original.href + '#metadata-episode-') &&
    episode.subAvailable === false && episode.dubAvailable === false));
  receipt.stages.episodes = episodes.length ? 'PASS' : 'NOT TESTED';
  receipt.episodes = episodes.length;
} catch (error) {
  const unavailable = stage !== 'package' && receipt.requests.some(({ status }) =>
    status === 0 || status === 401 || status === 403 || status === 429 || status >= 500);
  receipt.stages[stage] = unavailable ? 'BLOCKED' : 'FAIL';
  receipt.reason = stage === 'package' ? error.message : unavailable
    ? 'Public catalogue request was unavailable or denied'
    : 'The public response did not satisfy the exact catalogue contract';
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  await rm(directory, { recursive: true, force: true });
  console.log(JSON.stringify(receipt, null, 2));
}
