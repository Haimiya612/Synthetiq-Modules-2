// Device QA only: public metadata. No stream resolver, no bypass and no media requests.
(function(){
  'use strict';
  const qaRef=origin+'/#runtime-qa';
  const qaCard=()=>({id:qaRef,href:qaRef,title:'Re:ANIME — discovery status',image:''});
  const statusSection=()=>({id:'runtime-qa',title:'Discovery status',style:'row',items:[qaCard()]});
  const adapter=createGuardedDiscovery({fetcher:(...args)=>fetchv2(...args),createMetadataAdapter,parseHome,parseSearch,parseDetails});
  function report(){
    const s=adapter.status(),r=s.last;
    return ['Discovery beta.5 — metadata only. Native playback and episodes unavailable.',
      'Runtime timers: '+(s.timersAvailable?'present (execution not independently verified)':'unavailable'),
      'Transport: '+(s.fault|| (s.pending?'REQUEST IN PROGRESS':r?'LAST REQUEST VALIDATED':'NOT RUN')),
      r?'Last request: '+r.kind+' | HTTP '+(r.status??'unknown')+' | bytes '+(r.bodyBytes??'unknown')+' | main '+(r.hasMain??'unknown'):'No HTTP result recorded.',
      'No retries, alternate origins, copied credentials or media extraction. A JavaScript deadline cannot cancel a native request.'].join('\n');
  }
  globalThis.discoveryHome=async()=>{
    try {const home=await adapter.discoveryHome();return {sections:[...home.sections,statusSection()]};}
    catch {return {sections:[statusSection()]};}
  };
  globalThis.discoveryFeed=async(feed,page)=>{
    if(!Number.isSafeInteger(page)||page<1)throw Error('Invalid feed page');
    if(feed==='runtime-qa')return {items:page===1?[qaCard()]:[],page,hasMore:false};
    return adapter.discoveryFeed(feed,page);
  };
  const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
  globalThis.searchResults=async(query)=>{
    if(typeof query!=='string'||!query.trim())return [];
    const q=normalize(query);
    if(q==='runtime qa'||q==='reanime status')return [qaCard()];
    // The public search page has previously ignored q. Do not present unrelated
    // titles as matches or claim full-catalogue coverage from this first page.
    return (await adapter.searchResults(query)).filter(card=>normalize(card.title).includes(q));
  };
  globalThis.extractDetails=async(ref)=>{
    if(ref===qaRef)return {...qaCard(),description:report()};
    const item=await adapter.extractDetails(ref);
    return {...item,description:'DISCOVERY BETA — no native playback.\n\n'+item.description};
  };
  globalThis.extractEpisodes=async()=>[];
  globalThis.extractStreamUrl=async()=>{throw Error('Discovery beta: authorized playback is not available.');};
})();
