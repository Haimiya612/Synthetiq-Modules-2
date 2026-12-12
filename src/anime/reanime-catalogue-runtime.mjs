// Metadata-only discovery. Uses the timer-free request shape accepted in beta.6.
(function(){
  'use strict';
  const HOME=origin+'/';
  const QA=HOME+'#discovery-qa-';
  const clone=v=>JSON.parse(JSON.stringify(v));
  const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
  const allowedCodes=/^(?:NOT_RUN|PASS|BUSY|HTTP_[0-9]{1,3}|REDIRECT_MISMATCH|BODY_LIMIT|BODY_INVALID|ACCESS_INTERSTITIAL|MISSING_MAIN|CATALOGUE_SCHEMA_MISMATCH|NATIVE_BRIDGE_ERROR|INVALID_REFERENCE)$/;
  let pending=null, fault=null, cache=null, titleCache=null, last={code:'NOT_RUN',status:0,bytes:0};
  function qaCard(report=last){
    const code=allowedCodes.test(report.code)?report.code:'NATIVE_BRIDGE_ERROR';
    const ref=QA+code+'-'+report.status+'-'+report.bytes;
    return {id:ref,href:ref,title:'Re:ANIME — '+(code==='PASS'?'discovery status':code),image:''};
  }
  function qaData(ref){
    if(typeof ref!=='string'||!ref.startsWith(QA))return null;
    const m=/^([A-Z_0-9]+)-([0-9]{1,3})-([0-9]{1,7})$/.exec(ref.slice(QA.length));
    return m&&allowedCodes.test(m[1])?{code:m[1],status:Number(m[2]),bytes:Number(m[3])}:null;
  }
  function fail(code,r,kind){r.code=code;last={...r};if(code!=='BUSY'&&code!=='INVALID_REFERENCE'&&!(kind==='episode-list'&&code==='CATALOGUE_SCHEMA_MISMATCH'))fault={...r};throw Error(code);}
  function validUrl(url,kind){
    if(kind==='home')return url===HOME;
    if(kind==='details')return !!url&&detailRef(url)===url;
    if(kind==='episode-list')return typeof url==='string'&&url.length<=340&&/^https:\/\/www\.re-anime\.live\/watch\/[a-z0-9-]+-episode-[1-9]\d*$/.test(url);
    if(kind==='search'&&typeof url==='string'&&url.startsWith(HOME+'search?q=')){
      try{const x=url.slice((HOME+'search?q=').length),q=decodeURIComponent(x);return !!q&&q.length<=400&&encodeURIComponent(q)===x;}catch{return false;}
    }return false;
  }
  async function get(url,kind,parse){
    if(!validUrl(url,kind))throw Error('INVALID_REFERENCE');
    if(fault){last={...fault};throw Error(fault.code);}
    if(pending){if(pending.url===url&&pending.kind===kind)return pending.task;throw Error('BUSY');}
    const r={code:'NOT_RUN',status:0,bytes:0};
    const task=(async()=>{
      try{
        const response=await fetchv2(url,{Accept:'text/html'},'GET',null,{followRedirects:true,maxBytesHint:2000000});
        r.status=Number.isInteger(response?.status)&&response.status>=0&&response.status<=999?response.status:0;
        r.bytes=Number.isSafeInteger(response?.bodyBytes)&&response.bodyBytes>=0?Math.min(response.bodyBytes,9999999):0;
        if(!response||response.ok!==true||r.status<200||r.status>=300)return fail('HTTP_'+r.status,r);
        if(response.finalUrlKnown===true&&response.finalUrl!==url)return fail('REDIRECT_MISMATCH',r);
        if(response.bodyDropped===true||r.bytes>2000000)return fail('BODY_LIMIT',r);
        const body=await response.text();
        if(typeof body!=='string'||body.length>2000000)return fail('BODY_INVALID',r);
        if(metadataRestriction(body))return fail('ACCESS_INTERSTITIAL',r);
        if(kind!=='episode-list'&&!/<main\b/i.test(body))return fail('MISSING_MAIN',r);
        let result;try{result=parse(body);}catch{return fail('CATALOGUE_SCHEMA_MISMATCH',r,kind);}
        r.code='PASS';last={...r};return result;
      }catch(e){if(fault)throw Error(fault.code);if(r.code==='CATALOGUE_SCHEMA_MISMATCH')throw Error(r.code);return fail('NATIVE_BRIDGE_ERROR',r);}
    })();
    pending={url,kind,task};
    try{return await task;}finally{if(pending?.task===task)pending=null;}
  }
  async function home(){
    const now=Date.now();if(cache&&now>=cache.at&&now-cache.at<60000)return clone(cache.value);
    const value=await get(HOME,'home',parseHome);cache={at:Date.now(),value};return clone(value);
  }
  async function titleDocument(ref){
    const now=Date.now();
    if(titleCache?.ref===ref&&now>=titleCache.at&&now-titleCache.at<60000)return titleCache.value;
    const value=await get(ref,'details',html=>{const details=presentDetails(html,ref);let page=null;try{page=listedEpisodePage(html,ref);}catch{}return {details,page};});
    titleCache={ref,at:Date.now(),value};return value;
  }
  function errorCard(e){return qaCard(e?.message==='BUSY'?{code:'BUSY',status:0,bytes:0}:last);}
  globalThis.discoveryHome=async()=>{try{return await home();}catch(e){return {sections:[{id:'runtime-qa',title:'Discovery unavailable',style:'row',items:[errorCard(e)]}]};}};
  globalThis.discoveryFeed=async(feed,page)=>{
    if(!Number.isSafeInteger(page)||page<1||page>1000000)throw Error('Invalid feed page');
    if(feed==='runtime-qa')return {items:page===1?[qaCard()]:[],page,hasMore:false};
    if(!['new','trending'].includes(feed))throw Error('Unknown feed');
    const items=(await home()).sections.find(x=>x.id===feed)?.items||[];
    return {items:items.slice((page-1)*20,page*20),page,hasMore:page*20<items.length};
  };
  globalThis.searchResults=async(query)=>{
    if(typeof query!=='string'||query.length>400||!query.trim())return [];
    const q=normalize(query);if(q.length>400)return [];
    if(q==='runtime qa'||q==='reanime status')return [qaCard()];
    if(q==='reanime probe'){try{return [...new Map((await home()).sections.flatMap(x=>x.items).map(c=>[c.id,c])).values()];}catch(e){return [errorCard(e)];}}
    try{return clone(await get(HOME+'search?q='+encodeURIComponent(q),'search',html=>rankedSearch(html,q)));}catch(e){return [errorCard(e)];}
  };
  globalThis.extractDetails=async(ref)=>{
    const r=qaData(ref);if(r)return {...qaCard(r),description:'Beta.8 — live metadata discovery only. Transport: '+r.code+' | HTTP '+r.status+' | bytes '+r.bytes+'. No JavaScript timers. No playback. Diagnostics travel with this card across runtime contexts.'};
    if(typeof ref!=='string'||!ref||detailRef(ref)!==ref)throw Error('Unknown title reference');
    return clone((await titleDocument(ref)).details);
  };
  globalThis.extractEpisodes=async(ref)=>{
    if(qaData(ref))return [];
    if(typeof ref!=='string'||!ref||detailRef(ref)!==ref)return [];
    const {page}=await titleDocument(ref);
    if(!page)return [];
    return clone(await get(page,'episode-list',html=>listedEpisodes(html,ref)));
  };
  globalThis.extractStreamUrl=async()=>{throw Error('Authorized playback is not available.');};
})();
