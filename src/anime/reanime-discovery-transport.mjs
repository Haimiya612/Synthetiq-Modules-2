// Additive discovery transport candidate for the existing metadata adapter.
// Does not resolve media, change client identity, bypass restrictions, or cancel native I/O.
const HOME = 'https://www.re-anime.live/';
const DETAIL = /^https:\/\/www\.re-anime\.live\/details\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
function route(url) {
  if (url === HOME) return 'home';
  if (typeof url !== 'string' || url.length > 2000) throw Error('UNAPPROVED_METADATA_URL');
  if (DETAIL.test(url)) return 'details';
  if (url.startsWith(HOME + 'search?q=')) {
    const encoded = url.slice((HOME + 'search?q=').length);
    try {
      const query = decodeURIComponent(encoded);
      if (query && query.length <= 400 && encodeURIComponent(query) === encoded) return 'search';
    } catch { /* malformed input */ }
  }
  throw Error('UNAPPROVED_METADATA_URL');
}
export function createGuardedDiscovery({fetcher, createMetadataAdapter, parseHome, parseSearch, parseDetails, schedule=globalThis.setTimeout, cancel=globalThis.clearTimeout, deadlineMs=8000, now=Date.now}={}) {
  if ([fetcher,createMetadataAdapter,parseHome,parseSearch,parseDetails,now].some(x=>typeof x!=='function') || !Number.isSafeInteger(deadlineMs) || deadlineMs<500 || deadlineMs>15000) throw Error('Invalid discovery configuration');
  let pending=false, fault=null, last=null;
  const stop = code => {fault ||= code; throw Error(fault);};
  const timersAvailable = typeof schedule==='function' && typeof cancel==='function';
  async function guardedFetch(url) {
    const kind=route(url);
    if(fault) throw Error(fault);
    if(!timersAvailable) return stop('DEADLINE_UNAVAILABLE');
    if(pending) throw Error('METADATA_BUSY');
    pending=true; let timer, settled=false;
    last={kind,status:null,bodyBytes:null,hasMain:null};
    async function request(){
      const response=await fetcher(url,{Accept:'text/html'},'GET',null,{followRedirects:true,maxBytesHint:2000000});
      if(fault) throw Error(fault);
      last.status=Number.isInteger(response?.status)?response.status:null;
      last.bodyBytes=Number.isSafeInteger(response?.bodyBytes)&&response.bodyBytes>=0?response.bodyBytes:null;
      if(!response||response.ok!==true||last.status===null||last.status<200||last.status>=300) return stop('METADATA_HTTP_'+(last.status??0));
      if(response.finalUrlKnown===true&&response.finalUrl!==url) return stop('METADATA_REDIRECT');
      if(response.bodyDropped===true||last.bodyBytes>2000000) return stop('METADATA_BODY_LIMIT');
      const html=await response.text();
      if(fault) throw Error(fault);
      if(typeof html!=='string'||html.length>2000000) return stop('METADATA_BODY_INVALID');
      last.hasMain=/<main\b/i.test(html);
      // Reject access interstitials before any parser; no retries or alternate hosts.
      if(/<title\b[^>]*>\s*(?:just a moment|access denied|attention required|verify you are human)|\bcf-chl-[a-z-]+\b|\bchallenges\.cloudflare\.com\//i.test(html)) return stop('ACCESS_INTERSTITIAL');
      if(!last.hasMain) return stop('MISSING_MAIN');
      try {
        if(kind==='home') parseHome(html);
        else if(kind==='search') parseSearch(html);
        else parseDetails(html,url);
      } catch {return stop('METADATA_DOCUMENT_UNEXPECTED');}
      // Keep actual body and identity; no synthetic catalogue response.
      return {ok:true,status:last.status,bodyDropped:false,bodyBytes:last.bodyBytes,finalUrlKnown:response.finalUrlKnown===true,finalUrl:response.finalUrlKnown===true?response.finalUrl:undefined,text:async()=>html};
    }
    try {
      let rejectDeadline;
      const deadline=new Promise((_,reject)=>{rejectDeadline=reject;});
      try {timer=schedule(()=>{if(!settled){fault ||= 'METADATA_DEADLINE';rejectDeadline(Error(fault));}},deadlineMs);} catch {return stop('DEADLINE_UNAVAILABLE');}
      if(fault) return await deadline;
      return await Promise.race([deadline,request()]);
    } catch {return stop(fault||'METADATA_TRANSPORT_FAILED');}
    finally {settled=true;try {if(timer!==undefined)cancel(timer);} finally {pending=false;}}
  }
  const adapter=createMetadataAdapter({fetcher:guardedFetch,now});
  return Object.freeze({
    discoveryHome:adapter.discoveryHome,
    discoveryFeed:adapter.discoveryFeed,
    searchResults:adapter.searchResults,
    extractDetails:adapter.extractDetails,
    status:()=>({fault,pending,timersAvailable,last:last?{...last}:null})
  });
}
