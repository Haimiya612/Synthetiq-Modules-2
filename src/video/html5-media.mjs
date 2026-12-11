// Direct HTML5 media declaration parser for reviewed, authorized webpages.
// This helper is not a standalone module, does not execute remote JS or extract iframe internals,
// and does not establish that declared media is playable. The caller must verify media and rights.
export function parseDeclaredVideo(html, options) {
  "use strict";
  const fail=m=>{throw Error(m)};
  const originPattern=/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
  if(typeof html!=="string"||html.length>524288)fail("Invalid or oversized HTML");
  const {videoId,pageOrigin,mediaOrigins,captionOrigins}=options||{};
  if(typeof videoId!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(videoId)||!originPattern.test(pageOrigin)||![mediaOrigins,captionOrigins].every(x=>Array.isArray(x)&&x.every(y=>typeof y==="string"&&originPattern.test(y))))fail("Invalid reviewed page configuration");
  const decode=s=>s.replace(/&(?:amp|quot|apos|lt|gt|#39);/g,x=>({"&amp;":"&","&quot;":'"',"&apos;":"'","&#39;":"'","&lt;":"<","&gt;":">"})[x]);
  function url(raw,allowed){
    if(typeof raw!=="string"||!raw||raw.length>4096||/[\s\\#<>"']|%(?:0[0-9a-f]|1[0-9a-f]|7f|5c|2e|2f)/i.test(raw))fail("Unsupported declared URL");
    const abs=raw.startsWith("/")&&!raw.startsWith("//")?pageOrigin+raw:raw;
    const match=/^(https:\/\/[^/]+)(\/[^?#]*)(?:\?[^#]*)?$/.exec(abs);
    if(!match||!allowed.includes(match[1])||match[2].split("/").some(x=>x==="."||x===".."))fail("Unapproved media origin or path");
    return {abs,path:match[2]};
  }
  function attributes(raw){
    const attrs=Object.create(null),p=/\s+([A-Za-z_:][A-Za-z0-9_:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/gy;
    let pos=0;
    while(pos<raw.length){
      if(/^\s*\/?\s*$/.test(raw.slice(pos)))break;
      p.lastIndex=pos;const m=p.exec(raw);
      if(!m)fail("Unsupported attribute syntax");
      const key=m[1].toLowerCase();
      if(Object.prototype.hasOwnProperty.call(attrs,key))fail("Duplicate attribute");
      attrs[key]=decode(m[2]??m[3]??m[4]??"");
      pos=p.lastIndex;
    }
    return attrs;
  }
  // Accept only declarative, server-rendered HTML5 markup. Do not execute scripts,
  // follow embeds, recover opaque player tokens, or guess undeclared URLs.
  const scanner=/<!--[\s\S]*?-->|<\/?([a-z][a-z0-9:-]*)(?=[\s/>])((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
  const inert=new Set(["script","style","template","noscript","textarea","title","iframe","xmp","noembed","noframes","svg","math","object"]);
  let skipped=null,skipDepth=0,inside=false,selected=0,closed=false,main=null;
  const sources=[],tracks=[];
  function addSource(a){
    if(!a.src)return;
    const {abs,path}=url(a.src,mediaOrigins);
    const declared=(a.type||"").toLowerCase().split(";")[0].trim();
    const byType=["application/vnd.apple.mpegurl","application/x-mpegurl"].includes(declared)?"hls":declared==="video/mp4"?"mp4":null;
    const byExt=/\.m3u8$/i.test(path)?"hls":/\.mp4$/i.test(path)?"mp4":null;
    if(declared&&!byType||byType&&byExt&&byType!==byExt||!byType&&!byExt)fail("Unsupported declared media type");
    if(!sources.some(x=>x.url===abs))sources.push({url:abs,streamType:byType||byExt});
  }
  for(const match of html.matchAll(scanner)){
    if(!match[1])continue;
    const tag=match[1].toLowerCase(),closing=match[0].startsWith("</");
    if(skipped){
      if(tag===skipped){if(closing){if(--skipDepth===0)skipped=null;}else if(!["script","style","textarea","title","xmp","iframe"].includes(tag))skipDepth++;}
      continue;
    }
    if(!closing&&inert.has(tag)){skipped=tag;skipDepth=1;continue;}
    if(tag==="video"){
      if(closing){if(inside){inside=false;closed=true;}continue;}
      const a=attributes(match[2]);
      if(inside)fail("Nested video is unsupported");
      if(a.id!==videoId)continue;
      if(++selected!==1)fail("Ambiguous selected video");
      inside=true;main=a;addSource(a);continue;
    }
    if(!inside||closing)continue;
    if(tag==="source"){if(!main.src)addSource(attributes(match[2]));}
    if(tag==="track"){
      const a=attributes(match[2]);
      if(!["subtitles","captions"].includes(a.kind||"subtitles"))continue;
      if(!a.src||!a.label||a.label.length>120||!/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(a.srclang||""))fail("Incomplete declared subtitle");
      const {abs,path}=url(a.src,captionOrigins);
      if(!/\.vtt$/i.test(path))fail("Expected declared WebVTT track");
      if(!tracks.some(x=>x.url===abs))tracks.push({url:abs,label:a.label,lang:a.srclang,kind:"subtitles",headers:{}});
    }
    if(sources.length>8||tracks.length>24)fail("Too many declared media entries");
  }
  if(selected!==1||!closed||!sources.length)fail("No complete declared video source");
  // Browser ordering, not fabricated quality or language labels.
  return {streams:sources.map(s=>({...s,headers:{},subtitles:tracks.map(t=>({...t,headers:{}})),isLive:false}))};
}
