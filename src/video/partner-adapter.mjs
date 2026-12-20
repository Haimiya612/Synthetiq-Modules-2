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
  async function getCatalogue(fresh = false) {
    if(!fresh && cache && now() - cache.at < ttl) return cache.snapshot;
    if(pending) return pending;
    const task = (async()=>{
      const r = await fetcher(endpoint, {Accept:'application/json'}, 'GET', null, {followRedirects:true,maxBytesHint:limit});
      if(!r?.ok || r.status < 200 || r.status >= 300) throw Error('Provider HTTP '+(r?.status??0));
      if(r.finalUrlKnown && r.finalUrl!==endpoint) throw Error('Unexpected catalogue redirect');
      if(r.bodyDropped || r.bodyBytes > limit) throw Error('Catalogue too large');
      let data;try{data=await r.json();}catch{throw Error('Provider JSON invalid');}
      if(!data||typeof data!=='object'||Array.isArray(data)||data.schemaVersion !== 1 || !Array.isArray(data.titles) || data.titles.length > 500) throw Error('Invalid provider catalogue schema');
      const ids = new Set();
      const rows = data.titles.map(t=>{
        const id=key(t.id); if(ids.has(id)) throw Error('Duplicate title ID'); ids.add(id);
        if(!Array.isArray(t.episodes) || t.episodes.length > 500) throw Error('Invalid episode list');
        const epIds=new Set(), numbers=new Set();
        const episodes=t.episodes.map(e=>{
          const eid=key(e.id); if(epIds.has(eid))throw Error('Duplicate episode ID'); epIds.add(eid);
          if(!Number.isSafeInteger(e.number)||e.number<1||numbers.has(e.number))throw Error('Invalid episode number'); numbers.add(e.number);
          if(!e.audio || typeof e.audio!=='object' || Array.isArray(e.audio) || Object.keys(e.audio).some(k=>k!=='sub'&&k!=='dub'))throw Error('Invalid audio declaration');
          const audio={};
          for(const [lang,s] of Object.entries(e.audio)){
            if(!s || !['hls','mp4'].includes(s.streamType)) throw Error('Unsupported native media format');
            const source=url(s.url,media);
            if(parse(source).search) throw Error('Expiring or tokenized URLs require a dedicated authorized resolver');
            if(!Array.isArray(s.subtitles)||s.subtitles.length>30)throw Error('Invalid subtitle list');
            const subtitles=s.subtitles.map(c=>({url:url(c.url,media),label:str(c.label,80),lang:str(c.lang,32),kind:'subtitles',headers:{}}));
            audio[lang]={url:source,streamType:s.streamType,headers:{},subtitles,isLive:false};
          }
          if(!Object.keys(audio).length)throw Error('No supported audio route');
          return {id:eid,number:e.number,title:str(e.title),audio};
        }).sort((a,b)=>a.number-b.number);
        if(!episodes.length)throw Error('No episodes');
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
  return {
    async searchResults(q){q=String(q??'').trim().toLowerCase();return q?(await getCatalogue()).rows.filter(t=>t.title.toLowerCase().includes(q)).slice(0,120).map(card):[];},
    async extractDetails(r){const t=findTitle((await getCatalogue()).rows,r);return {...card(t),description:t.description};},
    async extractEpisodes(r){const t=findTitle((await getCatalogue()).rows,r);return t.episodes.map(e=>({number:e.number,href:ref(t.id,e.id),title:e.title,subAvailable:!!e.audio.sub,dubAvailable:!!e.audio.dub}));},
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
