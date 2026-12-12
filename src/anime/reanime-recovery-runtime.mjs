// Temporary recovery build: intentionally no provider transport or playback.
// Keep the normal provider implementation in source control, outside this package.
(function () {
  'use strict';
  const ref = 'https://www.re-anime.live/#runtime-qa';
  const reason = 'Re:ANIME is temporarily paused because live requests stalled inside Synthetiq. This recovery build makes no provider requests. Search, catalogue, episodes and playback are unavailable until a supported transport is verified.';
  const card = () => ({id:ref,href:ref,title:'Re:ANIME — temporarily paused',image:''});
  globalThis.discoveryHome = async function () {
    return {sections:[{id:'runtime-qa',title:'Provider temporarily unavailable',style:'row',items:[card()]}]};
  };
  globalThis.discoveryFeed = async function (feedId,page) {
    if(feedId!=='runtime-qa'||!Number.isSafeInteger(page)||page<1)throw Error('Invalid recovery feed request');
    return {items:page===1?[card()]:[],page,hasMore:false};
  };
  globalThis.searchResults = async function (query) {
    if(typeof query!=='string')return [];
    return ['runtime qa','reanime status'].includes(query.trim().toLowerCase())?[card()]:[];
  };
  globalThis.extractDetails = async function (itemRef) {
    if(itemRef!==ref)throw Error('Re:ANIME is temporarily unavailable; no provider request was made.');
    return {...card(),description:reason};
  };
  globalThis.extractEpisodes = async function () {return [];};
  globalThis.extractStreamUrl = async function () {throw Error('Re:ANIME playback is temporarily unavailable.');};
})();
