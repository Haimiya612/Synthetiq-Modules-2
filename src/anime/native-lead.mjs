// An offline shape gate for evidence already reviewed by the intake team.
// Completeness is not attestation and never authorizes fetch or publication.
const allowed = (values, value) => values.includes(value);
const record = value => value !== null && typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const shape = (value, keys) => record(value) &&
  Reflect.ownKeys(value).every(key => keys.includes(key) && Object.hasOwn(Object.getOwnPropertyDescriptor(value, key), 'value'));
const receipt = value => typeof value === 'string' && /^evidence-[a-z0-9][a-z0-9_-]{0,80}$/.test(value);
const id = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,119}$/.test(value);
const spokenLanguage = value => typeof value === 'string' && value.length <= 35 &&
  !/^(?:und|mul|zxx|mis)(?:-|$)/i.test(value) && /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(value);
const grant = value => shape(value, ['basis', 'receipt']) &&
  allowed(['public-terms', 'operator-approval'], value.basis) && receipt(value.receipt);

/** Validate an internal, JSON-shaped lead. Return only fixed blocker codes.
 * ready means eligible to validate the documented contract, not verified playback. */
export function validateNativeLead(value) {
  const blockers = [];
  if (!shape(value, ['permission', 'interface', 'fixture'])) blockers.push('LEAD_SHAPE');
  else {
    const {permission, interface: integration, fixture} = value;
    if (!shape(permission, ['metadata', 'nativePlayback'])) blockers.push('PERMISSION_SHAPE');
    else {
      if (!grant(permission.metadata)) blockers.push('METADATA_PERMISSION');
      if (!grant(permission.nativePlayback)) blockers.push('NATIVE_PERMISSION');
    }
    if (!shape(integration, ['metadataReceipt', 'nativePlaybackReceipt', 'paging'])) blockers.push('INTERFACE_SHAPE');
    else {
      if (!receipt(integration.metadataReceipt)) blockers.push('METADATA_INTERFACE');
      if (!receipt(integration.nativePlaybackReceipt)) blockers.push('NATIVE_INTERFACE');
      const {paging} = integration;
      if (!shape(paging, ['mode', 'receipt']) || !allowed(['page', 'offset', 'cursor'], paging.mode) ||
          !receipt(paging.receipt)) blockers.push('PAGING_CONTRACT');
    }
    if (!shape(fixture, ['kind', 'receipt', 'titleId', 'season', 'episodeId', 'episodeNumber',
      'language', 'audioLanguage', 'delivery', 'format'])) blockers.push('FIXTURE_SHAPE');
    else {
      if (fixture.kind !== 'provider-approved' || !receipt(fixture.receipt)) blockers.push('FIXTURE_AUTHORIZATION');
      if (!id(fixture.titleId) || !id(fixture.episodeId) || !Number.isSafeInteger(fixture.season) || fixture.season < 0 ||
          typeof fixture.episodeNumber !== 'number' || !Number.isFinite(fixture.episodeNumber) ||
          fixture.episodeNumber <= 0 || fixture.episodeNumber > Number.MAX_SAFE_INTEGER) blockers.push('FIXTURE_IDENTITY');
      if (!allowed(['sub', 'dub'], fixture.language) || !spokenLanguage(fixture.audioLanguage)) blockers.push('FIXTURE_LANGUAGE');
      if (fixture.delivery !== 'direct-https' || !allowed(['hls', 'mp4'], fixture.format)) blockers.push('FIXTURE_DELIVERY');
    }
  }
  return Object.freeze({ready: blockers.length === 0, blockers: Object.freeze(blockers)});
}
