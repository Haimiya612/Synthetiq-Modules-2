export function installIptv(config) {
  "use strict";
  const allowed = Object.create(null);
  for (const channel of config.channels) for (const url of channel.urls) allowed[url] = channel;
  const playlistURL = config.playlistUrl;
  const playlistURLs = [playlistURL].concat(config.additionalPlaylistUrls || []);
  const hlsHeaders = {Accept:"application/vnd.apple.mpegurl,application/x-mpegURL,*/*;q=0.1"};
  let cache = null, cacheTime = 0, pending = null;
  let active = 0;
  const waiters = [];
  async function acquire() {
    if (active < config.maxConcurrentRequests) { active++; return; }
    await new Promise(resolve => waiters.push(resolve));
  }
  function release() {
    const next = waiters.shift();
    if (next) next(); else active--;
  }
  function redirectTarget(from, location) {
    const origin=String(from).match(/^https:\/\/[a-z0-9.-]+(?=\/|$)/i);
    const raw=String(location||"").trim();
    if(!origin||!raw||/[\s\\#]/.test(raw))throw Error("Invalid redirect reference");
    const next=raw.startsWith("/")&&!raw.startsWith("//")?origin[0]+raw:raw;
    if(!next.startsWith(origin[0]+"/")||next.startsWith(origin[0]+"//")) {
      const e=Error("Cross-origin or unsupported redirect");e.status=451;throw e;
    }
    return next;
  }
  async function getText(url, headers, maxBytes) {
    await acquire();
    try {
      let response;
      let current=url;
      const seen=new Set();
      for(let hop=0;hop<=4;hop++){
      if(seen.has(current))throw Error("Redirect loop");
      seen.add(current);
      if (typeof globalThis.fetchv2 === "function") {
        response = await globalThis.fetchv2(current, headers, "GET", null, {followRedirects:false,maxBytesHint:maxBytes,timeoutMs:config.timeoutMs});
      } else if (typeof globalThis.fetch === "function") {
        response = await globalThis.fetch(current, {method:"GET",headers,redirect:"manual"});
      } else throw new Error("No supported HTTP runtime");
      if (!response) throw new Error("Empty HTTP response");
      if(response.url&&response.url!==current)throw Error("Unexpected redirect");
      if([301,302,303,307,308].includes(Number(response.status))){
        if(hop===4)throw Error("Redirect limit exceeded");
        const h=response.headers;
        const location=h&&typeof h.get==="function"?h.get("location"):h&&(h.location||h.Location);
        current=redirectTarget(current,location);
        continue;
      }
      break;
      }
      if (response.ok === false || (response.status != null && (Number(response.status)<200 || Number(response.status)>=300))) {
        const e = new Error("HTTP "+response.status); e.status=Number(response.status); throw e;
      }

      let body;
      if (typeof response.text === "function") {
        try { body = await response.text(); } catch (_) {}
      }
      if (typeof body !== "string" && typeof response.body === "string") body = response.body;
      if (typeof body !== "string" && typeof response.json === "function") {
        try { const json = await response.json(); if (typeof json === "string") body=json; } catch (_) {}
      }
      if (typeof body !== "string") throw new Error("Expected text playlist");
      if (body.length > maxBytes || unescape(encodeURIComponent(body)).length > maxBytes) throw new Error("Playlist exceeds response limit");
      return body.replace(/^\uFEFF/,"").trim();
    } finally { release(); }
  }
  function parseList(text) {
    const lines=text.split(/\r?\n/);
    if (lines[0].trim().split(/\s+/)[0] !== "#EXTM3U" || /^#EXT-X-/m.test(text)) throw new Error("Expected IPTV channel playlist, not HTML or HLS media");
    const urls = new Set();
    let item = false;
    for (const raw of lines.slice(1)) {
      const line=raw.trim();
      if (line.indexOf("#EXTINF:")===0) { item=true; continue; }
      if (!line || line[0]==="#") continue;
      if (item && Object.prototype.hasOwnProperty.call(allowed,line)) urls.add(line);
      item=false;
    }
    return urls;
  }
  async function load(refresh) {
    // Published experimental builds use a versioned, media-tested catalogue.
    // No directory download is needed at startup or before playback.
    if(config.snapshot===true)return config.channels;
    if (pending) return pending;
    if (!refresh && cache && Date.now()-cacheTime<300000) return cache;
    pending=(async()=>{
      // All configured sources are required; never silently replace a failed country list.
      const lists=await Promise.all(playlistURLs.map(async url=>parseList(await getText(url,{Accept:"application/x-mpegURL,text/plain,*/*;q=0.1"},config.maxResponseBytes))));
      const urls=new Set();
      for(const list of lists)for(const url of list)urls.add(url);
      const rows=config.channels.map(c=>({id:c.id,title:c.title,country:c.country,urls:c.urls.filter(url=>urls.has(url))})).filter(c=>c.urls.length);
      if(!rows.length)throw new Error("No reviewed broadcaster channels found in source playlist");
      cache=rows;cacheTime=Date.now();return rows;
    })();
    try { return await pending; } finally { pending=null; }
  }
  function reference(id){return playlistURL+"#channel="+id;}
  function idFrom(value) {
    const v=String(value==null?"":value).trim();
    const prefix=playlistURL+"#channel=";
    const id=v.indexOf(prefix)===0?v.slice(prefix.length):v;
    if (!config.channels.some(c=>c.id===id)) throw new Error("Unknown channel reference");
    return id;
  }
  async function channelFor(value,refresh) {
    const id=idFrom(value);
    const channel=(await load(refresh)).find(c=>c.id===id);
    if(!channel) throw new Error("Channel is not present in the current reviewed playlist");
    return channel;
  }
  function card(channel){return {id:channel.id,title:channel.title,href:reference(channel.id),image:"",metadataKind:"live",country:channel.country};}
  function fold(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();}
  function isHls(text){
    const lines=text.split(/\r?\n/).map(x=>x.trim());
    if (lines[0]!=="#EXTM3U") return false;
    if (lines.some(x=>/^#EXT-X-(?:SESSION-)?KEY:/i.test(x)&&!/^#EXT-X-KEY:METHOD=NONE(?:,|$)/i.test(x))) return false;
    const hasMediaDuration=lines.some(x=>/^#EXT-X-TARGETDURATION:\d/.test(x));
    for(let i=1;i<lines.length;i++){
      if(/^#EXT-X-STREAM-INF:/.test(lines[i])||(hasMediaDuration&&/^#EXTINF:/.test(lines[i]))){
        let j=i+1;
        while(j<lines.length&&(!lines[j]||lines[j][0]==="#"))j++;
        if(j<lines.length&&!/^(?:<|javascript:|data:|file:|http:)/i.test(lines[j])) return true;
      }
    }
    return false;
  }
  globalThis.searchResults=async function(query){
    const q=fold(query);
    return (await load(false)).filter(c=>!q||fold(c.title+" "+c.id+" "+(c.country||"")).includes(q)).slice(0,config.homeMaxResults).map(card);
  };
  globalThis.liveHome=async function(){return globalThis.searchResults("");};
  globalThis.extractDetails=async function(value){
    const c=await channelFor(value,false);
    return {...card(c),description:"Public broadcaster live television. Regional availability and programme rights apply."};
  };
  globalThis.extractEpisodes=async function(value){
    const c=await channelFor(value,false);
    return [{number:1,title:"Live",id:c.id,href:reference(c.id),subAvailable:true,dubAvailable:false}];
  };
  globalThis.extractStreamUrl=async function(value){
    const c=await channelFor(value,true);
    const errors=[];
    // Only the reviewed URLs listed by the upstream may be requested.
    // Do not try another regional variant when access is explicitly denied.
    for(const url of c.urls){
      try{
        const text=await getText(url,hlsHeaders,config.maxResponseBytes);
        if(!isHls(text))throw new Error("Not a supported clear HLS playlist");
        return {streams:["Live",url],headers:{...hlsHeaders},streamType:"hls"};
      }catch(e){
        if(e.status===401||e.status===403||e.status===451||e.status===429)throw new Error("Broadcaster refused access (HTTP "+e.status+"); no bypass attempted");
        errors.push(String(e.message||e));
      }
    }
    throw new Error("No valid live HLS stream: "+errors.join("; "));
  };
}
