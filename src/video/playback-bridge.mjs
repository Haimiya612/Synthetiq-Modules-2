// Primary-first playback routing for explicitly approved provider interfaces.
// Transport and rights verification are integration responsibilities. This library
// does not discover URLs, authenticate, proxy, decrypt or access arbitrary sites.
export function createPlaybackBridge({primary,fallback,verify,now=Date.now}){
  const validKey=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
  // Scoped opt-in for documented, operator-issued signed delivery. Never mint,
  // decode, strip or rewrite a token. The verifier still checks authorization,
  // exact asset identity, and every required media/caption request.
  const safePath=p=>typeof p==='string'&&/^\/(?:[A-Za-z0-9._~,-]+\/)*[A-Za-z0-9._~,-]+$/.test(p)&&p.split('/').every(s=>s!=='.'&&s!=='..');
  function config(route){
    if(!route||typeof route.resolve!=='function'||!Array.isArray(route.mediaOrigins)||!route.mediaOrigins.length)throw Error('Invalid approved route configuration');
    const origins=new Set(route.mediaOrigins);
    if([...origins].some(x=>typeof x!=='string'||!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(x)))throw Error('Invalid approved media origin');
    let signed;
    if(route.signedDelivery!==undefined){
      const p=route.signedDelivery;
      if(!p||!Array.isArray(p.scopes)||!p.scopes.length||p.scopes.length>20||!Number.isSafeInteger(p.minValidityMs)||p.minValidityMs<30000||!Number.isSafeInteger(p.maxValidityMs)||p.maxValidityMs<p.minValidityMs||p.maxValidityMs>86400000)throw Error('Invalid signed delivery policy');
      const scopes=p.scopes.map(s=>{
        if(!s||!origins.has(s.origin)||typeof s.pathPrefix!=='string'||!s.pathPrefix.endsWith('/')||!safePath(s.pathPrefix.slice(0,-1)))throw Error('Invalid signed delivery scope');
        return {origin:s.origin,pathPrefix:s.pathPrefix};
      });
      signed={scopes,minValidityMs:p.minValidityMs,maxValidityMs:p.maxValidityMs};
    }
    return {...route,origins,signed};
  }
  if(typeof verify!=='function'||typeof now!=='function')throw Error('Media verification callback required');
  const routes=[config(primary),config(fallback)];
  function expiry(expiresAtMs,route){
    const t=now();
    if(!Number.isSafeInteger(t)||!Number.isSafeInteger(expiresAtMs)||expiresAtMs-t<route.signed.minValidityMs||expiresAtMs-t>route.signed.maxValidityMs)throw Error('Signed media validity outside policy');
  }
  function url(value,route,expiresAtMs){
    // Legacy routes continue to reject all query-bearing URLs.
    if(typeof value!=='string'||!value||value.length>4096||/[\s\\#\x00-\x1f\x7f]/.test(value))throw Error('Invalid or tokenized media URL');
    if(!route.signed&&value.includes('?'))throw Error('Invalid or tokenized media URL');
    const m=/^(https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+)(\/[^?#]+)(\?[^#]*)?$/.exec(value);
    if(!m||!route.origins.has(m[1]))throw Error('Unapproved media origin');
    if(route.signed){
      if(!safePath(m[2])||!route.signed.scopes.some(s=>s.origin===m[1]&&m[2].startsWith(s.pathPrefix)))throw Error('Unapproved signed media scope');
      if(m[3]&&(!/^\?[A-Za-z0-9._~!$&'()*+,;=:@/?%\-]+$/.test(m[3])||/%(?![0-9a-f]{2})|%(?:0[0-9a-f]|1[0-9a-f]|7f)/i.test(m[3])))throw Error('Invalid signed media query');
      expiry(expiresAtMs,route);
    }
    return value;
  }
  function candidates(rows,route){
    if(!Array.isArray(rows)||rows.length>30)throw Error('Invalid rendition list');
    const result=[];
    for(const c of rows){
      if(!c||typeof c!=='object'||!['hls','mp4','mkv','dash'].includes(c.streamType))throw Error('Invalid declared format');
      if(c.height!==undefined&&(!Number.isSafeInteger(c.height)||c.height<1||c.height>8640))throw Error('Invalid quality');
      // These formats cannot be assumed native on the tested iOS Player.
      if(c.streamType==='mkv'||c.streamType==='dash')continue;
      const media=url(c.url,route,c.expiresAtMs);
      const path=media.split('?',1)[0];
      const unsupportedPath=/\.(?:mkv|mpd|html?|m4s|ts|webm|mov|avi|ogv|flv|wmv)$/i.test(path);
      const contradictoryContainer=(c.streamType==='hls'&&/\.(?:mp4|m4v)$/i.test(path))||
        (c.streamType==='mp4'&&/\.(?:m3u8|m3u)$/i.test(path));
      if(unsupportedPath||contradictoryContainer)throw Error('Media URL contradicts format');
      if(!Array.isArray(c.subtitles)||c.subtitles.length>30)throw Error('Invalid captions');
      const subtitles=c.subtitles.map(t=>{
        if(!t||typeof t.label!=='string'||!t.label.trim()||t.label.length>80||typeof t.lang!=='string'||!t.lang.trim()||t.lang.length>32)throw Error('Invalid caption metadata');
        return {url:url(t.url,route,t.expiresAtMs),label:t.label,lang:t.lang,kind:'subtitles',headers:{}};
      });
      result.push({height:c.height??null,expiries:route.signed?[c.expiresAtMs,...c.subtitles.map(t=>t.expiresAtMs)]:[],stream:{url:media,streamType:c.streamType,headers:{},subtitles,isLive:false}});
    }
    // Known resolutions descending, HLS before MP4 on ties. Unknown quality
    // stays unknown; never invent a quality label or promise a rendition.
    return result.sort((a,b)=>(b.height??0)-(a.height??0)||Number(b.stream.streamType==='hls')-Number(a.stream.streamType==='hls'));
  }
  return async function resolve(request){
    if(!request||!validKey(request.titleId)||!validKey(request.episodeId)||!Number.isSafeInteger(request.number)||request.number<1||!['sub','dub'].includes(request.language))throw Error('Invalid episode selection');
    const exact={titleId:request.titleId,episodeId:request.episodeId,number:request.number,language:request.language};
    for(const route of routes){
      // A transport exception is not evidence that switching providers is authorized.
      let reply;
      try{reply=await route.resolve({...exact,fresh:request.fresh===true});}catch(e){if(route.signed)throw Error('Signed media resolution failed');throw e;}
      if(!reply||Object.keys(exact).some(k=>reply[k]!==exact[k]))throw Error('Provider episode or language mismatch');
      if(reply.status==='denied')throw Error('Provider access denied');
      if(reply.status==='unavailable'||reply.status==='unsupported')continue;
      if(reply.status!=='available')throw Error('Invalid provider response');
      for(const candidate of candidates(reply.renditions,route)){
        // The verifier must confirm permitted compatible delivery; false means
        // unsupported/unreachable, not denied. Denial must be thrown.
        for(const e of candidate.expiries)expiry(e,route);
        let verdict;
        try{verdict=await verify(JSON.parse(JSON.stringify(candidate.stream)),{...exact});}catch(e){if(route.signed)throw Error('Signed media verification failed');throw e;}
        if(verdict===true){
          for(const e of candidate.expiries)expiry(e,route);
          return JSON.parse(JSON.stringify(candidate.stream));
        }
        if(verdict!==false)throw Error('Invalid media verification outcome');
      }
    }
    throw Error('No verified compatible rendition for requested episode and language');
  };
}
