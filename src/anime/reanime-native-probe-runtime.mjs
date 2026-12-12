// Timer-free manual metadata acceptance. No automatic provider networking or playback.
(function(){
  'use strict';
  const HOME=origin+'/';
  const CONTROL='https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/repository.json';
  const REF=origin+'/#runtime-qa';
  let pending=false, providerFault=null, report=null, cache=null, controlAttempted=false;
  const card=()=>({id:REF,href:REF,title:'Re:ANIME — native transport test',image:''});
  const section=()=>({id:'runtime-qa',title:'Discovery transport acceptance',style:'row',items:[card()]});
  const clone=v=>JSON.parse(JSON.stringify(v));
  const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
  function fresh(){return cache&&Date.now()>=cache.at&&Date.now()-cache.at<60000?cache.home:null;}
  function cards(){const home=fresh();return home?[...new Map(home.sections.flatMap(s=>s.items).map(c=>[c.id,c])).values()]:[];}
  function description(){
    const r=report;
    return ['Beta.6 — native transport acceptance; no automatic networking, episodes or playback.',
      'Search reanime control to test the small public repository JSON. Search reanime probe to request the real homepage once. Ordinary searches filter only the validated current homepage in this runtime.',
      'No JS timers required. Native request deadline is controlled by Player; a blocked native call cannot be cancelled by this module.',
      'Transport: '+(pending?'REQUEST PENDING':r?r.outcome:'NOT RUN'),
      r?'Last: '+r.kind+' | HTTP '+(r.status??'unknown')+' | bytes '+(r.bytes??'unknown')+' | main '+(r.main??'unknown'):'No HTTP result recorded.',
      providerFault?'Provider stopped for this runtime: '+providerFault:'No provider fault recorded.',
      'A new JS context may lose this report and the temporary homepage cache. If a probe never settles, stop testing and disable the source.'].join('\n');
  }
  async function probe(kind){
    if(pending)return [card()];
    if(kind==='home'&&providerFault)return [card()];
    if(kind==='control'&&controlAttempted)return [card()];
    if(kind==='home'&&fresh())return clone(cards());
    if(kind==='control')controlAttempted=true;
    pending=true;const r={kind,status:null,bytes:null,main:null,outcome:'REQUEST'};report=r;
    const fail=code=>{r.outcome=code;if(kind==='home')providerFault=code;return [card()];};
    try{
      const url=kind==='home'?HOME:CONTROL;
      const response=await fetchv2(url,{Accept:kind==='home'?'text/html':'application/json'},'GET',null,{followRedirects:true,maxBytesHint:kind==='home'?2000000:16384});
      r.status=Number.isInteger(response?.status)?response.status:null;
      r.bytes=Number.isSafeInteger(response?.bodyBytes)&&response.bodyBytes>=0?response.bodyBytes:null;
      if(!response||response.ok!==true||r.status===null||r.status<200||r.status>=300)return fail('HTTP_'+(r.status??0));
      if(response.finalUrlKnown===true&&response.finalUrl!==url)return fail('REDIRECT_MISMATCH');
      if(response.bodyDropped===true||r.bytes>(kind==='home'?2000000:16384))return fail('BODY_LIMIT');
      const body=await response.text();
      if(typeof body!=='string'||body.length>(kind==='home'?2000000:16384))return fail('BODY_INVALID');
      if(kind==='control'){
        let data;try{data=JSON.parse(body);}catch{return fail('CONTROL_INVALID_JSON');}
        if(data?.schemaVersion!==1||data.repositoryId!=='synthetiq-modules-2'||!Array.isArray(data.modules))return fail('CONTROL_SCHEMA_MISMATCH');
        r.outcome='CONTROL_PASS';return [card()];
      }
      if(metadataRestriction(body))return fail('ACCESS_INTERSTITIAL');
      r.main=/<main\b/i.test(body);if(!r.main)return fail('MISSING_MAIN');
      let home;try{home=parseHome(body);}catch{return fail('CATALOGUE_SCHEMA_MISMATCH');}
      cache={at:Date.now(),home};r.outcome='HOME_PASS';return clone(cards());
    }catch{return fail('NATIVE_BRIDGE_ERROR');}finally{pending=false;}
  }
  globalThis.discoveryHome=async()=>({sections:[...(clone(fresh()?.sections||[])),section()]});
  globalThis.discoveryFeed=async(feed,page)=>{
    if(!Number.isSafeInteger(page)||page<1)throw Error('Invalid feed page');
    if(feed==='runtime-qa')return {items:page===1?[card()]:[],page,hasMore:false};
    if(!['new','trending'].includes(feed))throw Error('Unknown feed');
    const items=fresh()?.sections.find(s=>s.id===feed)?.items||[];
    return {items:clone(items.slice((page-1)*20,page*20)),page,hasMore:page*20<items.length};
  };
  globalThis.searchResults=async(query)=>{
    if(typeof query!=='string'||!query.trim())return [];
    const q=normalize(query);
    if(q==='reanime control')return probe('control');
    if(q==='reanime probe')return probe('home');
    if(q==='runtime qa'||q==='reanime status')return [card()];
    return clone(cards().filter(c=>normalize(c.title).includes(q)));
  };
  globalThis.extractDetails=async(ref)=>{
    if(ref===REF)return {...card(),description:description()};
    const c=cards().find(x=>x.id===ref);if(!c)throw Error('Title not in current validated homepage');
    return {...clone(c),description:'Validated public homepage metadata only. Full details, episodes and playback are not available in this acceptance beta.'};
  };
  globalThis.extractEpisodes=async()=>[];
  globalThis.extractStreamUrl=async()=>{throw Error('Authorized playback is not available.');};
})();
