// Prioritize novelty without treating a package, profile or alias as a media grant.
const scope = 'https://fmhy.net/video#anime-streaming';
const platforms = new Set(['Synthetiq Player','Shionami']);
const confidence = new Set(['verified-listed','possible-name-only']);
export function overlayProviderCoverage(jobs, snapshot) {
  if (snapshot?.schemaVersion !== 1 || snapshot.matrixSource !== scope ||
      !Array.isArray(snapshot.matches) || !snapshot.collections) throw Error('Invalid collection coverage snapshot');
  const byRow = new Map(jobs.map(j => [j.row, j]));
  const matches = new Map(), seen = new Set();
  for (const m of snapshot.matches) {
    const j = byRow.get(m.row), collection = snapshot.collections[m.collection];
    if (!j?.names.includes(m.name) || !Object.hasOwn(snapshot.collections,m.collection) ||
        !platforms.has(collection?.platform) || !/^[a-f0-9]{40}$/.test(collection.revision) ||
        !confidence.has(m.confidence)) throw Error('Invalid coverage record for row: ' + m.row);
    const key=JSON.stringify([m.row,m.name,m.collection]);
    if (seen.has(key)) throw Error('Duplicate collection coverage for row: ' + m.row);
    seen.add(key);
    if (!matches.has(m.row)) matches.set(m.row,[]);
    matches.get(m.row).push({name:m.name,platform:collection.platform,confidence:m.confidence,collection:m.collection});
  }
  return jobs.map(job => {
    const records=matches.get(job.row) ?? [];
    const applies=(name,platform)=>records.some(r=>r.name===name&&r.platform===platform&&r.confidence==='verified-listed');
    const playerCoveredNames=job.names.filter(n=>applies(n,'Synthetiq Player'));
    const otherAppCoveredNames=job.names.filter(n=>applies(n,'Shionami'));
    const possibleNames=job.names.filter(n=>records.some(r=>r.name===n&&r.confidence==='possible-name-only'));
    const uncoveredNames=job.names.filter(n=>!playerCoveredNames.includes(n)&&!otherAppCoveredNames.includes(n));
    const priority = playerCoveredNames.length === job.names.length ? 'already-in-player' :
      uncoveredNames.length === 0 ? 'covered-in-another-app' : uncoveredNames.length < job.names.length ? 'uncovered-alias-first' :
      possibleNames.length ? 'verify-possible-overlap' : 'no-known-overlap';
    return {...job,coverage:{priority,playerCoveredNames,otherAppCoveredNames,possibleNames,uncoveredNames}};
  });
}

export function prioritizeScoutWork(overlaid) {
  const scoutable = new Set(['research-documentation','await-external-contract']);
  const priorityRank = {'uncovered-alias-first':0,'no-known-overlap':1,'verify-possible-overlap':2};
  return overlaid.filter(job => scoutable.has(job.action))
    .map(job => ({row:job.row, names:job.coverage.uncoveredNames.filter(n=>!job.restrictedNames?.includes(n)), action:job.action, priority:job.coverage.priority}))
    .filter(job=>job.names.length)
    .sort((a,b) => priorityRank[a.priority]-priorityRank[b.priority] || a.row-b.row);
}
