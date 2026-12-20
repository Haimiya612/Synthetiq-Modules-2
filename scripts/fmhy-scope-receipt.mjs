// Merge adjudicated rows for reporting only. No browsing or module activation.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const SOURCE = 'https://fmhy.net/video#anime-streaming';
const GRADES = new Set(['A','B','C','D','E','U']);
const VIEWS = new Set(['indexed-historical','indexed-root','homepage','members-only-page']);

const LINK_ROLES = new Set(['provider','numbered-mirror','resource','auxiliary']);
export function auditDirectLinks(matrix, snapshot) {
  if (snapshot?.schemaVersion!==1 || snapshot.source!==SOURCE ||
      !Array.isArray(snapshot.rows) || snapshot.rows.length!==matrix.rows.length ||
      !/^[a-f0-9]{40}$/.test(snapshot.canonicalSource?.ref) ||
      !/^[a-f0-9]{40}$/.test(snapshot.canonicalSource?.gitBlob)) {
    throw Error('Bad pinned FMHY link snapshot');
  }
  const indexed = new Map(), stats = Object.fromEntries([...LINK_ROLES].map(role=>[role,0]));
  const names = new Map(matrix.rows.map(r=>[r.row,r]));
  for (const row of snapshot.rows) {
    const m=names.get(row.row);
    if (!m || indexed.has(row.row) || !Array.isArray(row.links) || !row.links.length) throw Error('Unmatched link row');
    const exact = new Set();
    row.links.forEach((link,i)=>{
      let u;
      try { u=new URL(link.url); } catch { throw Error('Bad exact FMHY URL'); }
      const routable = link.role==='provider' || link.role==='numbered-mirror';
      if (link.ordinal!==i+1 || !LINK_ROLES.has(link.role) || !['https:','http:'].includes(u.protocol) ||
          u.username || u.password || typeof link.label!=='string' || !link.label.trim() ||
          (routable && m.lane==='resource') ||
          (link.role==='provider' && (!m.listedNames.includes(link.label) || !m.domains.includes(u.hostname))) ||
          (link.role==='numbered-mirror' && (!/^\d+$/.test(link.label) || !m.numberedMirrors?.includes(u.hostname)))) {
        throw Error('Bad link role or named destination for row '+row.row);
      }
      stats[link.role]++;
      if (routable) exact.add(link.url);
    });
    if (m.lane!=='resource') {
      const providers=row.links.filter(l=>l.role==='provider').map(l=>l.label);
      if (JSON.stringify(providers)!==JSON.stringify(m.listedNames)) throw Error('Named destination missing for row '+row.row);
    }
    indexed.set(row.row,exact);
  }
  return {stats,allows: (row,href)=>indexed.get(row)?.has(href)===true};
}

export function reconcileListedRows(matrix, donghua) {
  if (matrix?.schemaVersion !== 1 || matrix.source !== SOURCE ||
      !Array.isArray(matrix.rows) || donghua?.schemaVersion !== 1 ||
      donghua.source !== SOURCE || !Array.isArray(donghua.entries) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(donghua.checkedAt)) throw Error('Wrong inventory or scope');
  const map = new Map(), expected = new Set();
  for (const row of matrix.rows) {
    if (!Number.isSafeInteger(row?.row) || row.row < 1 || expected.has(row.row) ||
        !Array.isArray(row.listedNames) || !row.listedNames.length) throw Error('Invalid inventory row');
    expected.add(row.row);
    if (row.lane === 'donghua' && row.kind === 'donghua') {
      map.set(row.row,row);
    } else if (row.lane === 'anime' && row.kind === 'anime') {
      if (!GRADES.has(row.grade)) throw Error('Invalid anime qualification');
    } else if (row.lane !== 'resource') {
      throw Error('Unexpected FMHY classification');
    }
  }
  const results = new Map();
  for (const r of donghua.entries) {
    const row = map.get(r?.row);
    let u;
    try { u=new URL(r.url); } catch { throw Error('Invalid Donghua URL'); }
    // The pinned snapshot records the exact named provider host. The separately
    // reviewed landing page is a clean root URL, not a guessed endpoint or mirror.
    if (!row || results.has(r.row) || !row.listedNames.includes(r.name) ||
        !row.domains.includes(u.hostname) || u.protocol!=='https:' || u.port ||
        u.username || u.password || u.search || u.hash || u.pathname!=='/' ||
        !VIEWS.has(r.retrieval) || !['B','D','U'].includes(r.grade) ||
        typeof r.finding!=='string' || !r.finding.trim() || r.nativeEvidence!==null) {
      throw Error('Invalid or unverified Donghua review for row ' + r?.row);
    }
    results.set(r.row,r);
  }
  if (results.size!==map.size) throw Error('Missing explicitly requested Donghua rows');
  const out=matrix.rows.map(r => {
    const audited=results.get(r.row);
    if (audited) return {row:r.row,names:r.listedNames,lane:r.lane,grade:audited.grade,basis:audited.retrieval};
    const grade=r.lane==='anime'?r.grade:null;
    return {row:r.row,names:r.listedNames,lane:r.lane,grade,basis:r.lane==='anime'?'existing-qualification':'non-provider-reference'};
  }).sort((a,b)=>a.row-b.row);
  const counts=Object.fromEntries(['anime','donghua','resource'].map(l=>[l,out.filter(r=>r.lane===l).length]));
  return {counts:{total:out.length,...counts,nativeQualified:out.filter(r=>r.grade==='A').length},rows:out};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const matrix = new URL('../catalog/ascendancy-provider-matrix.json',import.meta.url);
    const reviews = new URL('../catalog/ascendancy-donghua-qualification.json',import.meta.url);
    const links = new URL('../catalog/intake/fmhy-anime-direct-links-2026-12-20.json',import.meta.url);
    const [m,d,l]=await Promise.all([matrix,reviews,links].map(async p=>JSON.parse(await readFile(p,'utf8'))));
    const exact = auditDirectLinks(m,l);
    if (d.entries.some(r=>!exact.allows(r.row,r.url))) throw Error('Review URL not listed literally under the approved FMHY row');
    console.log(JSON.stringify({...reconcileListedRows(m,d),linkCounts:exact.stats},null,2));
  } catch (e) {
    console.error('FMHY scope receipt failed:',e.message);
    process.exitCode=1;
  }
}
