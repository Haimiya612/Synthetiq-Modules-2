import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = 'https://fmhy.net/video#anime-streaming';
const directory = new URL('../catalog/', import.meta.url);
const mediaExtension = /\.(?:m3u8|mpd|m4s|mp4|ts|mov|aac|webm|mp3|wav|flac)$/i;
const host = value => new URL(value).hostname.replace(/^www\./, '');
const normalizedName = value => value.replace(/[\u200b\u2060]/g, '').trim().replace(/\s+/g, ' ');

export function findListingChanges(links, inventory) {
  const known = new Set(inventory.flatMap(row => row.links.map(link => new URL(link.url).href)));
  const priorByName = new Map();
  for (const row of inventory) {
    for (const link of row.links.filter(link => link.role === 'provider')) {
      const name = normalizedName(link.label);
      const matches = priorByName.get(name) ?? [];
      matches.push({ row: row.row, address: new URL(link.url).href });
      priorByName.set(name, matches);
    }
  }
  const changes = [];
  for (const link of links) {
    if (!link.providerCandidate || known.has(link.address)) continue;
    const url = new URL(link.address);
    if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search || url.hash) continue;
    known.add(link.address);
    const provider = normalizedName(link.name);
    const [prior] = priorByName.get(provider) ?? [];
    changes.push({ provider, address: link.address, previous: priorByName.get(provider)?.length === 1 ? prior : null });
  }
  return changes;
}

export async function launchInspectionBrowser() {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const executablePath = process.env.ASCENDANCY_CHROMIUM || '/usr/bin/chromium';
  return chromium.launch({ executablePath, headless: true, chromiumSandbox: true, timeout: 8_000 });
}

export function assessProvider(observation, prior) {
  const { status, challenge, redirectedHost, error, requiresLogin, reachable } = observation;
  const skip = (access, result, reason) => ({ access, result, action: 'NEXT', reason, nativePlayback: 'NOT TESTED' });
  if (redirectedHost) return skip('BLOCKED', 'BLOCKED', 'The listing redirected to a different hostname. Operator identity needs review.');
  if (challenge) return skip('BLOCKED', 'INELIGIBLE', 'The ordinary browser visit requires an interactive challenge.');
  if (error || !status) return skip('BLOCKED', 'BLOCKED', 'The ordinary browser visit did not complete.');
  if (status === 401 || requiresLogin) return skip('BLOCKED', 'INELIGIBLE', 'The public page requires authentication.');
  if (status >= 400) return skip('BLOCKED', 'BLOCKED', 'The public page returned HTTP ' + status + '.');
  if (!reachable) return skip('BLOCKED', 'BLOCKED', 'The page did not render a usable public surface.');
  if (prior?.evidence?.externalOnly?.type === 'documented-iframe') {
    return skip('PASS', 'INELIGIBLE', 'The documented integration returns an external player page.');
  }
  if (prior?.queue === 'owner-paused') {
    return skip('PASS', 'BLOCKED', 'The native integration remains on the owner’s existing hold.');
  }
  if (prior?.grade === 'A' && prior.nativeEvidence) {
    return { access: 'PASS', result: 'IN TESTING', action: 'VERIFY_EXACT_MEDIA', nativePlayback: 'NOT TESTED' };
  }
  return skip('PASS', 'BLOCKED', 'A permitted direct HLS or MP4 interface and cleared episode are still unverified.');
}

async function loadedListing(browser) {
  const page = await browser.newPage({ acceptDownloads: false, serviceWorkers: 'block' });
  try {
    await page.route('**/*', route => {
      const request = route.request();
      const target = new URL(request.url());
      return target.origin === new URL(source).origin && !['image', 'media', 'font'].includes(request.resourceType())
        ? route.continue() : route.abort();
    });
    const response = await page.goto(source, { waitUntil: 'domcontentloaded', timeout: 15_000 });
    if (!response?.ok()) throw Error('FMHY returned HTTP ' + (response?.status() ?? 0));
    const links = await page.evaluate(() => {
      const start = document.getElementById('anime-streaming');
      const end = document.getElementById('cartoon-streaming');
      if (!start || !end || !(start.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING)) return null;
      const primaryList = start.nextElementSibling;
      return [...document.querySelectorAll('a[href]')]
        .filter(link => (start.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING) &&
          (end.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_PRECEDING))
        .map(link => {
          const row = link.closest('li');
          const name = link.textContent.replace(/[\u200b\u2060]/g, '').trim().replace(/\s+/g, ' ');
          const descriptor = row?.parentElement === primaryList && [...row.childNodes].find(node =>
            node.nodeType === Node.TEXT_NODE && /^\s*[-–]\s*(?:sub|dub)\b/i.test(node.textContent));
          // Named source links precede the row's Sub/Dub description. Numbered
          // mirrors, footnotes and community links are inventory data only.
          const providerCandidate = Boolean(descriptor && /\p{L}/u.test(name) &&
            (link.compareDocumentPosition(descriptor) & Node.DOCUMENT_POSITION_FOLLOWING));
          return { address: link.href, name, providerCandidate };
        });
    });
    if (!links?.length) throw Error('The rendered FMHY Anime Streaming section could not be bounded');
    return { status: response.status(), links };
  } finally { await page.close(); }
}

export async function inspectHomepage(browser, address) {
  const permittedHost = host(address);
  const allowedSite = target => target.protocol === 'https:' && !target.port && !target.username && !target.password &&
    host(target.href) === permittedHost;
  const page = await browser.newPage({ acceptDownloads: false, serviceWorkers: 'block' });
  let redirectedHost;
  try {
    await page.route('**/*', route => {
      const request = route.request();
      const target = new URL(request.url());
      const mainNavigation = request.isNavigationRequest() && request.frame() === page.mainFrame();
      if (mainNavigation && !allowedSite(target)) {
        redirectedHost = target.hostname;
        return route.abort();
      }
      if (!allowedSite(target) || ['media', 'image', 'font'].includes(request.resourceType()) ||
          mediaExtension.test(target.pathname)) return route.abort();
      return route.continue();
    });
    const response = await page.goto(address, { waitUntil: 'domcontentloaded', timeout: 10_000 });
    await page.waitForLoadState('load', { timeout: 2_500 }).catch(() => {});
    const finalUrl = new URL(page.url());
    if (!allowedSite(finalUrl)) return { status: response?.status(), redirectedHost: finalUrl.hostname || finalUrl.protocol };
    const visible = await page.evaluate(() => {
      const title = document.title.trim().slice(0, 130);
      const text = (document.body?.innerText || '').trim().slice(0, 1_800);
      const indicators = [...document.querySelectorAll('#challenge-form, #cf-challenge-running, iframe[src*="challenges.cloudflare.com"]')];
      const challenge = /^(?:just a moment|attention required|checking your browser)/i.test(title) ||
        /verify (?:that )?you are (?:a )?human|enable javascript and cookies to continue|checking (?:if|your browser)|complete the security check/i.test(text) ||
        indicators.some(element => element.getClientRects().length > 0);
      const loginForm = [...document.querySelectorAll('input[type="password"]')].some(element => element.getClientRects().length > 0);
      const requiresLogin = loginForm && (/^\/(?:login|log-in|sign-in|signin|auth)(?:\/|$)/i.test(location.pathname) ||
        /please (?:log|sign) in to (?:continue|access)|(?:log|sign) in required/i.test(text));
      const publicDocs = [];
      if (!challenge && !requiresLogin) {
        for (const link of document.querySelectorAll('a[href]')) {
          const label = link.textContent.trim().replace(/\s+/g, ' ');
          if (!/^(?:terms(?: of (?:use|service))?|developers?|api(?: docs| documentation)?|documentation|legal|about(?: us)?|licen[cs]e)$/i.test(label)) continue;
          if (!URL.canParse(link.href)) continue;
          const url = new URL(link.href);
          if (url.protocol === 'https:' && url.origin === location.origin && !url.search && !url.hash &&
              !publicDocs.some(doc => doc.address === url.href)) publicDocs.push({ label, address: url.href });
          if (publicDocs.length === 4) break;
        }
      }
      return { title, challenge, requiresLogin, reachable: text.length > 40, publicDocs };
    });
    return { status: response?.status() ?? 0, redirectedHost, ...visible };
  } catch (error) {
    const transport = String(error.message).match(/net::([A-Z_]+)/)?.[1];
    return { redirectedHost, error: error.name === 'TimeoutError' ? 'TIMEOUT' : transport ?? error.name };
  } finally { await page.close(); }
}

async function screen(rows, onlyChanges) {
  const files = ['intake/fmhy-anime-direct-links-2026-12-20.json', 'ascendancy-provider-matrix.json'];
  const [inventory, matrix] = await Promise.all(files.map(file => readFile(new URL(file, directory), 'utf8').then(JSON.parse)));
  const indexed = new Map(matrix.rows.map(row => [row.row, row]));
  const requested = new Set(rows);
  const selected = inventory.rows.filter(row => !onlyChanges && indexed.get(row.row)?.kind === 'anime' &&
    (!rows || requested.has(row.row)) && row.links.some(link => link.role === 'provider'));
  if (rows && selected.length !== requested.size) throw Error('Select only recorded FMHY Anime Streaming provider rows');

  const browser = await launchInspectionBrowser();
  try {
    const listing = await loadedListing(browser);
    const liveLinks = new Set(listing.links.map(link => link.address));
    const receipt = { source, checkedAt: new Date().toISOString(), listingStatus: listing.status,
      renderedLinks: listing.links.length, trackedRows: selected.length, providers: [], listingChanges: [] };
    const visits = [];
    for (const row of selected) {
      for (const link of row.links.filter(link => link.role === 'provider')) {
        const address = new URL(link.url).href;
        const entry = { row: row.row, provider: link.label, address };
        if (!liveLinks.has(address)) {
          const matchingLabels = [...new Set(listing.links.filter(candidate => candidate.name === link.label).map(candidate => candidate.address))];
          visits.push(async () => ({ ...entry, access: 'NOT TESTED', result: 'BLOCKED', action: 'NEXT',
            reason: 'The exact tracked URL is missing from the rendered FMHY section.', matchingLabels, nativePlayback: 'NOT TESTED' }));
          continue;
        }
        visits.push(async () => {
          const observation = await inspectHomepage(browser, address);
          const prior = indexed.get(row.row);
          // A grouped listing cannot establish that one provider owns another provider’s exact route.
          const exactPrior = prior.listedNames.length === 1 && prior.listedNames[0] === link.label ? prior : undefined;
          return { ...entry, observation, ...assessProvider(observation, exactPrior) };
        });
      }
    }
    for (let offset = 0; offset < visits.length; offset += 3) {
      receipt.providers.push(...await Promise.all(visits.slice(offset, offset + 3).map(visit => visit())));
    }
    if (!rows) {
      const changes = findListingChanges(listing.links, inventory.rows);
      const recent = JSON.parse(await readFile(new URL('PROVIDER_STATUS.json', directory), 'utf8'));
      if (recent.schemaVersion !== 1 || recent.source !== source || !Array.isArray(recent.providers)) {
        throw Error('Expected the FMHY Anime Streaming status ledger');
      }
      const dispositions = new Map(recent.providers.map(entry => [entry.url, entry.status]));
      receipt.previouslyScreened = [];
      // Changed addresses need their own observations. Prior grants never
      // transfer from the old URL to another operator on a same-name match.
      for (const entry of changes) {
        const status = dispositions.get(entry.address);
        if (onlyChanges && status && status !== 'PENDING' && status !== 'SCREENING') {
          receipt.previouslyScreened.push({ ...entry, status });
          continue;
        }
        const observation = await inspectHomepage(browser, entry.address);
        receipt.listingChanges.push({ ...entry, observation, ...assessProvider(observation) });
      }
    }
    return receipt;
  } finally { await browser.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2);
    const onlyChanges = args.length === 1 && args[0] === '--changes';
    const all = args.length === 1 && args[0] === '--all';
    const rows = onlyChanges || all ? null : args.map(Number);
    if (rows && (!rows.length || rows.some(row => !Number.isSafeInteger(row) || row < 1))) {
      throw Error('Usage: node scripts/screen-fmhy-anime.mjs --changes | --all | ROW [ROW ...]');
    }
    console.log(JSON.stringify(await screen(rows, onlyChanges), null, 2));
  } catch (error) {
    console.error(error.message.split('\n')[0]);
    process.exitCode = 1;
  }
}
