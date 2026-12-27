// Adapter for an explicitly authorized, provider-operated JSON catalogue.
// This is an integration library, not a published provider or a resolver for arbitrary sites.
export function createPartnerAdapter({catalogueUrl, mediaOrigins, artworkOrigins, fetcher, now = Date.now}) {
  const limit = 1048576;
  const ttl = 60_000;
  // Deliberately use a strict HTTPS subset, without a browser URL dependency.
  function parse(value) {
    if(typeof value !== 'string' || value.length > 4096 || /[\s\\#\x00-\x1f\x7f]/.test(value)) throw Error('Invalid URL');
    const m=/^https:\/\/([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)(\/[^?]*|)(\?[^#]*|)$/.exec(value);
    if(!m || !/[a-z]/.test(m[1].split('.').pop())) throw Error('Unexpected URL origin or credentials');
    return {origin:'https://'+m[1],path:m[2],search:m[3]};
  }
  function url(value, origins) {
    if(!origins.includes(parse(value).origin)) throw Error('Unexpected URL origin or credentials');
    return value;
  }
  const base = parse(catalogueUrl);
  const origin = base.origin;
  const endpoint = url(catalogueUrl, [origin]);
  if(base.search || !Array.isArray(mediaOrigins) || !mediaOrigins.length || !Array.isArray(artworkOrigins) || typeof fetcher !== 'function') throw Error('Invalid adapter configuration');
  const origins = values => values.map(value => {
    const u = parse(value);
    if(u.search || (u.path && u.path!=='/')) throw Error('Expected HTTPS origin');
    return u.origin;
  });
  const media = origins(mediaOrigins), art = origins(artworkOrigins);
  const str = (v, max=400) => {if(typeof v !== 'string' || !v.trim() || v.length > max) throw Error('Invalid text'); return v.trim();};
  const key = v => {if(typeof v !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(v)) throw Error('Invalid stable ID'); return v;};
  const ref = (id, ep) => origin + '/#partner-title=' + key(id) + (ep === undefined ? '' : '&episode=' + key(ep));
  const pageSize = 20;
  let cache, pending;
  let throttledUntil = -Infinity;

  const shortWeekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const longWeekdays = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function parseHTTPDate(value, referenceTime) {
    if (typeof value !== 'string' || !Number.isFinite(referenceTime)) return null;
    const makeDate = (year, monthName, day, clock, weekday) => {
      const month = months.indexOf(monthName);
      const match = /^(\d{2}):(\d{2}):(\d{2})$/.exec(clock);
      if (month < 0 || !match || !Number.isInteger(year) || year < 0 || year > 9999) return null;
      const hour = Number(match[1]), minute = Number(match[2]), second = Number(match[3]);
      if (hour > 23 || minute > 59 || second > 59 || day < 1 || day > 31) return null;
      const date = new Date(0);
      date.setUTCHours(hour, minute, second, 0);
      date.setUTCFullYear(year, month, day);
      if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day || date.getUTCDay() !== weekday) return null;
      return date.getTime();
    };

    let match = /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat), (\d{2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4}) (\d{2}:\d{2}:\d{2}) GMT$/.exec(value);
    if (match) return makeDate(Number(match[4]), match[3], Number(match[2]), match[5], shortWeekdays.indexOf(match[1]));

    match = /^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday), (\d{2})-(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)-(\d{2}) (\d{2}:\d{2}:\d{2}) GMT$/.exec(value);
    if (match) {
      const reference = new Date(referenceTime);
      const referenceYear = reference.getUTCFullYear();
      if (!Number.isFinite(referenceYear)) return null;
      let year = Math.floor(referenceYear / 100) * 100 + Number(match[4]);
      const candidate = new Date(0);
      const month = months.indexOf(match[3]);
      const clock = /^(\d{2}):(\d{2}):(\d{2})$/.exec(match[5]);
      if (month < 0 || !clock) return null;
      candidate.setUTCHours(Number(clock[1]), Number(clock[2]), Number(clock[3]), 0);
      candidate.setUTCFullYear(year, month, Number(match[2]));
      if (!Number.isFinite(candidate.getTime())) return null;
      const cutoff = new Date(referenceTime);
      cutoff.setUTCFullYear(referenceYear + 50);
      if (candidate.getTime() > cutoff.getTime()) year -= 100;
      return makeDate(year, match[3], Number(match[2]), match[5], longWeekdays.indexOf(match[1]));
    }

    match = /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{2}| \d) (\d{2}:\d{2}:\d{2}) (\d{4})$/.exec(value);
    if (match) return makeDate(Number(match[5]), match[2], Number(match[3].trim()), match[4], shortWeekdays.indexOf(match[1]));
    return null;
  }

  function retryDeadline(headers, time) {
    const header = Object.entries(headers || {}).find(([name]) => name.toLowerCase() === 'retry-after');
    const value = typeof header?.[1] === 'string' ? header[1].trim() : '';
    if (/^\d+$/.test(value)) {
      const delay = Number(value) * 1000;
      if (Number.isSafeInteger(time + delay)) return time + delay;
    }
    const date = parseHTTPDate(value, time);
    if (Number.isFinite(date)) return Math.max(time, date);
    return time + ttl;
  }

  function episodeOrder(episode) {
    if (episode.season === 0) return Infinity;
    return episode.season ?? 1;
  }

  async function getCatalogue(fresh = false) {
    const time = now();
    const age = cache ? time - cache.at : -1;
    if (!fresh && cache && age >= 0 && age < ttl) return cache.snapshot;
    if(pending) return pending;
    if (time < throttledUntil) throw Error('Provider is rate limited; try again later');
    const task = (async()=>{
      const r = await fetcher(endpoint, {Accept:'application/json'}, 'GET', null, {followRedirects:true,maxBytesHint:limit});
      if (r && r.bodyDropped !== undefined && typeof r.bodyDropped !== 'boolean') {
        throw Error('Invalid catalogue body metadata');
      }
      if (r && r.finalUrlKnown !== undefined && typeof r.finalUrlKnown !== 'boolean') {
        throw Error('Invalid catalogue final URL metadata');
      }
      if(r?.finalUrlKnown === true && r.finalUrl!==endpoint) throw Error('Unexpected catalogue redirect');
      if (r?.status === 429) {
        throttledUntil = retryDeadline(r.headers, now());
        throw Error('Provider HTTP 429; try again later');
      }
      const status = Number.isInteger(r?.status) ? r.status : 0;
      if (r?.ok !== true || status < 200 || status >= 300) throw Error('Provider HTTP ' + status);
      if (r.bodyDropped === true || r.bodyBytes > limit) throw Error('Catalogue too large');
      if (r.bodyBytes !== undefined && (!Number.isSafeInteger(r.bodyBytes) || r.bodyBytes <= 0)) {
        throw Error('Invalid catalogue body size');
      }
      let data;try{data=await r.json();}catch{throw Error('Provider JSON invalid');}
      if(!data||typeof data!=='object'||Array.isArray(data)||data.schemaVersion !== 1 || !Array.isArray(data.titles) || data.titles.length > 500) throw Error('Invalid provider catalogue schema');
      const ids = new Set();
      const rows = data.titles.map(t=>{
        const id=key(t.id); if(ids.has(id)) throw Error('Duplicate title ID'); ids.add(id);
        if(!Array.isArray(t.episodes) || t.episodes.length > 500) throw Error('Invalid episode list');
        const epIds=new Set(), numbers=new Set();
        const episodes=t.episodes.map(e=>{
          const eid=key(e.id); if(epIds.has(eid))throw Error('Duplicate episode ID'); epIds.add(eid);
          const season = e.season;
          if (season !== undefined && (!Number.isSafeInteger(season) || season < 0)) throw Error('Invalid episode season');
          const slot = String(season ?? 1) + ':' + String(e.number);
          if (!Number.isFinite(e.number) || e.number <= 0 || e.number > Number.MAX_SAFE_INTEGER || numbers.has(slot)) {
            throw Error('Invalid or duplicate episode number');
          }
          numbers.add(slot);
          if(!e.audio || typeof e.audio!=='object' || Array.isArray(e.audio) || Object.keys(e.audio).some(k=>k!=='sub'&&k!=='dub'))throw Error('Invalid audio declaration');
          const audio={};
          for(const [lang,s] of Object.entries(e.audio)){
            if(!s || !['hls','mp4'].includes(s.streamType)) throw Error('Unsupported native media format');
            const source=url(s.url,media);
            const parsedSource = parse(source);
            if(parsedSource.search) throw Error('Expiring or tokenized URLs require a dedicated authorized resolver');
            const path = parsedSource.path.toLowerCase();
            const unsupportedMediaPath = /\.(?:html?|mpd|m4s|ts|mkv|webm|mov|avi|ogv|flv|wmv)$/.test(path);
            const wrongContainer = (s.streamType === 'mp4' && path.endsWith('.m3u8')) ||
              (s.streamType === 'hls' && /\.(?:mp4|m4v)$/.test(path));
            if (unsupportedMediaPath || wrongContainer) throw Error('Media path contradicts the native format');
            if(!Array.isArray(s.subtitles)||s.subtitles.length>30)throw Error('Invalid subtitle list');
            const subtitles=s.subtitles.map(c=>{
              const captionUrl=url(c.url,media);
              const parsedCaption=parse(captionUrl);
              if(parsedCaption.search) throw Error('Expiring or tokenized subtitle URLs require a dedicated authorized resolver');
              if(/\.(?:html?|mpd|m3u8|mp4|m4v|mov|mkv|webm|m4s|ts)$/.test(parsedCaption.path.toLowerCase())) {
                throw Error('Subtitle route contradicts its caption role');
              }
              return {url:captionUrl,label:str(c.label,80),lang:str(c.lang,32),kind:'subtitles',headers:{}};
            });
            audio[lang]={url:source,streamType:s.streamType,headers:{},subtitles,isLive:false};
          }
          const playable = Object.keys(audio).length > 0;
          if (e.availability !== undefined && e.availability !== 'available' && e.availability !== 'unavailable') {
            throw Error('Invalid episode availability');
          }
          const expectedPlayable = e.availability !== 'unavailable';
          if (playable !== expectedPlayable) throw Error('Episode availability conflicts with audio routes');
          return {id:eid,number:e.number,season,title:str(e.title),audio};
        }).sort((a,b)=>episodeOrder(a)-episodeOrder(b)||a.number-b.number);
        return {id,title:str(t.title),description:str(t.description,4000),image:t.image?url(t.image,art):'',episodes};
      });
      // Optional editorial sections come from the approved JSON feed, never inferred
      // from array order, timestamps, or media URLs. Bad optional data cannot break
      // regular catalogue, search, or an exact episode selection.
      const byId = new Map(rows.map(t=>[t.id,t]));
      const seenFeeds = new Set(['catalogue']);
      const feeds=[];
      for(const f of Array.isArray(data.discovery) ? data.discovery.slice(0,40) : []){
        if(feeds.length===11) break; // reserve one section for the catalogue
        if(!f || typeof f.id!=='string' || !/^[a-z0-9][a-z0-9_-]{0,49}$/.test(f.id) ||
            seenFeeds.has(f.id) || !['hero','poster','top10'].includes(f.style) ||
            typeof f.title!=='string' || !f.title.trim() || f.title.length>80 ||
            !Array.isArray(f.titleIds) || f.titleIds.length>500) continue;
        const members=[...new Set(f.titleIds)].map(id=>byId.get(id)).filter(Boolean);
        if(!members.length) continue;
        seenFeeds.add(f.id);
        feeds.push({id:f.id,title:f.title.trim(),style:f.style,members});
      }
      const snapshot={rows,feeds};
      cache={at:now(),snapshot};return snapshot;
    })();
    pending=task;
    try{return await task;}finally{if(pending===task)pending=undefined;}
  }
  const card = t => ({id:ref(t.id),href:ref(t.id),title:t.title,image:t.image});
  const findTitle = (rows,r) => {const t=rows.find(x=>ref(x.id)===r);if(!t)throw Error('Unknown title reference');return t;};
  function episodeCard(title, episode) {
    const label = episode.season === 0 ? 'Special · ' : episode.season === undefined ? '' : 'Season ' + episode.season + ' · ';
    return { number: episode.number, href: ref(title.id, episode.id), title: label + episode.title,
      subAvailable: Boolean(episode.audio.sub), dubAvailable: Boolean(episode.audio.dub) };
  }
  return {
    async searchResults(q){q=String(q??'').trim().toLowerCase();return q?(await getCatalogue()).rows.filter(t=>t.title.toLowerCase().includes(q)).slice(0,120).map(card):[];},
    async extractDetails(r){const t=findTitle((await getCatalogue()).rows,r);return {...card(t),description:t.description};},
    async extractEpisodes(r){const t=findTitle((await getCatalogue()).rows,r);return t.episodes.map(e=>episodeCard(t,e));},
    async extractStreamUrl(r,lang='sub',fresh=false){if(!['sub','dub'].includes(lang))throw Error('Unsupported audio selection');for(const t of (await getCatalogue(fresh===true)).rows){const e=t.episodes.find(x=>ref(t.id,x.id)===r);if(e){if(!e.audio[lang])throw Error('Requested audio unavailable');return JSON.parse(JSON.stringify(e.audio[lang]));}}throw Error('Unknown episode reference');},
    async discoveryHome(){
      const {rows,feeds}=await getCatalogue();
      const sections=feeds.map(({id,title,style,members})=>{
        const cap=style==='hero'?8:style==='top10'?10:pageSize;
        return {id,title,style,items:members.slice(0,cap).map(card),
          ...(style!=='hero'&&members.length>cap?{viewAll:{mode:'feed',feedId:id}}:{})};
      });
      if(rows.length) sections.push({id:'catalogue',title:'Catalogue',style:'row',items:rows.slice(0,pageSize).map(card),
        ...(rows.length>pageSize?{viewAll:{mode:'feed',feedId:'catalogue'}}:{})});
      return {sections};
    },
    async discoveryFeed(feed,page){
      if(typeof feed!=='string'||!Number.isSafeInteger(page)||page<1||page>1_000_000) throw Error('Invalid feed request');
      const {rows,feeds}=await getCatalogue();
      const members=feed==='catalogue'?rows:feeds.find(f=>f.id===feed&&f.style!=='hero')?.members;
      if(!members) throw Error('Invalid feed request');
      return {items:members.slice((page-1)*pageSize,page*pageSize).map(card),page,hasMore:page*pageSize<members.length};
    }
  };
}
