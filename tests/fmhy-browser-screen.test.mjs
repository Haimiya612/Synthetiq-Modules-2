import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assessProvider, findListingChanges } from '../scripts/screen-fmhy-anime.mjs';

test('a browser challenge, a sign-in wall and a different operator domain stop the visit', () => {
  for (const observation of [
    { status: 200, challenge: true }, { status: 401 }, { status: 200, requiresLogin: true }, { redirectedHost: 'external.invalid' }
  ]) {
    const screened = assessProvider(observation);
    assert.equal(screened.access, 'BLOCKED');
    assert.equal(screened.action, 'NEXT');
    assert.equal(screened.nativePlayback, 'NOT TESTED');
  }
});

test('an accessible site or documented iframe never becomes native playback evidence', () => {
  const observation = { status: 200, reachable: true };
  const catalogue = assessProvider(observation);
  assert.deepEqual([catalogue.access, catalogue.result, catalogue.action], ['PASS', 'BLOCKED', 'NEXT']);
  const embed = assessProvider(observation, { evidence: { externalOnly: { type: 'documented-iframe' } } });
  assert.deepEqual([embed.result, embed.action, embed.nativePlayback], ['INELIGIBLE', 'NEXT', 'NOT TESTED']);
  const held = assessProvider(observation, { queue: 'owner-paused', grade: 'A', nativeEvidence: 'catalog/reviewed.json' });
  assert.deepEqual([held.result, held.action], ['BLOCKED', 'NEXT']);
  const cleared = assessProvider(observation, { grade: 'A', nativeEvidence: { receipt: 'reviewed-fixture' } });
  assert.equal(cleared.action, 'VERIFY_EXACT_MEDIA');
  assert.equal(cleared.nativePlayback, 'NOT TESTED');
});

test('new and renamed listing candidates have separate identities and omit ancillary links', () => {
  const inventory = [{ row: 32, links: [
    { role: 'provider', label: 'Lunar', url: 'https://old.invalid' },
    { role: 'numbered-mirror', label: '2', url: 'https://mirror.invalid/' }
  ] }];
  const links = [
    { name: '\u2060Lunar', address: 'https://changed.invalid/', providerCandidate: true },
    { name: 'New anime', address: 'https://new.invalid/', providerCandidate: true },
    { name: 'New anime', address: 'https://new.invalid/', providerCandidate: true },
    { name: 'Known mirror', address: 'https://mirror.invalid/', providerCandidate: false },
    { name: 'Auxiliary', address: 'https://support.invalid/', providerCandidate: false },
    { name: 'Unexpected credentials', address: 'https://a:b@new.invalid/', providerCandidate: true },
    { name: 'Unsupported address', address: 'http://new.invalid/', providerCandidate: true }
  ];
  assert.deepEqual(findListingChanges(links, inventory), [
    { provider: 'Lunar', address: 'https://changed.invalid/', previous: { row: 32, address: 'https://old.invalid/' } },
    { provider: 'New anime', address: 'https://new.invalid/', previous: null }
  ]);
});
