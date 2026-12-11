// Public title metadata only. No player embeds, guessed episode paths or media resolution.
const origin = 'https://www.re-anime.live';
const sections = [{id:'new',title:'New on Site'}, {id:'trending',title:'Top Trending'}];
function decode(value) {
  const named = {amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '};
  return value.replace(/&(#(?:x[0-9a-f]+|[0-9]+)|[a-z]+);/gi,(entity,key)=>{
    const k=key.toLowerCase();
    if(Object.hasOwn(named,k)) return named[k];
    if(!k.startsWith('#')) return entity;
    const n=k.startsWith('#x')?parseInt(k.slice(2),16):parseInt(k.slice(1),10);
    return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):entity;
  });
}
const text = value => decode(value.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
function attr(attrs,name) {
  const pattern=new RegExp('(?:^|\\s)'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i');
  const match=pattern.exec(attrs);
  return match?decode(match[1]??match[2]):'';
}
function detailRef(value) {
  const match=/^(?:https:\/\/www\.re-anime\.live)?(\/details\/[a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(value);
  return match&&match[1].length<=240?origin+match[1]:'';
}
function cover(value) {
  return /^(?:https:\/\/www\.re-anime\.live)?\/public\/uploads\/animes\/posters\/[A-Za-z0-9_-]+\.(?:webp|png|jpe?g)$/i.test(value)?(value.startsWith('/')?origin+value:value):'';
}
function metadataRestriction(html) {
  // Recognize explicit denial/interstitial markers; never solve or retry them.
  return /<title\b[^>]*>\s*(?:just a moment(?:\.\.\.)?|access denied|attention required[^<]*|verify you are human)\s*<\/title\s*>|\bcf-chl-[a-z-]+\b|\bchallenges\.cloudflare\.com\//i.test(html);
}
function main(html) {
  if(typeof html!=='string'||html.length>2_000_000) throw Error('Invalid metadata document');
  if(metadataRestriction(html)) throw Error('Provider access interstitial');
  const m=/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i.exec(html);
  if(!m) throw Error('Missing public page body');
  return m[1].replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
}
function cards(html) {
  const result=[], seen=new Set();
  for(const a of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const href=detailRef(attr(a[1],'href'));
    if(!href||seen.has(href))continue;
    let title='',image='';
    for(const im of a[2].matchAll(/<img\b([^>]*)>/gi)) {
      const poster=cover(attr(im[1],'src'));
      if(!poster)continue;
      image=poster;title=text(attr(im[1],'alt'));break;
    }
    const heading=/<h3\b([^>]*)>([\s\S]*?)<\/h3\s*>/i.exec(a[2]);
    if(heading) title=text(attr(heading[1],'data-en-title'))||text(heading[2])||title;
    if(!image||!title||title.length>400)continue;
    seen.add(href);result.push({id:href,href,title,image});
  }
  return result;
}
export function parseHome(html) {
  const body=main(html);
  const headings=[...body.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2\s*>/gi)];
  const result=[];
  for(const section of sections){
    const i=headings.findIndex(h=>text(h[1])===section.title);
    if(i<0)continue;
    const items=cards(body.slice(headings[i].index+headings[i][0].length,headings[i+1]?.index??body.length));
    if(items.length)result.push({...section,style:'row',items:items.slice(0,30)});
  }
  if(!result.length)throw Error('No recognized title sections');
  return {sections:result};
}
export function parseDetails(html,ref) {
  const href=detailRef(ref);
  if(!href||href!==ref)throw Error('Unknown title reference');
  const body=main(html);
  const heading=/<h1\b([^>]*)>([\s\S]*?)<\/h1\s*>/i.exec(body);
  if(!heading)throw Error('Missing detail title');
  const title=text(attr(heading[1],'data-en-title'))||text(heading[2]);
  let image='';
  for(const im of body.matchAll(/<img\b([^>]*)>/gi)) {
    if(text(attr(im[1],'alt')).toLowerCase()===title.toLowerCase()) { image=cover(attr(im[1],'src'));if(image)break; }
  }
  const description=[...body.slice(heading.index+heading[0].length).matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p\s*>/gi)].find(p=>/\bleading-6\b/.test(attr(p[1],'class')));
  if(!title||title.length>400||!image||!description)throw Error('Missing title metadata');
  return {id:href,href,title,image,description:text(description[2]).slice(0,4000)};
}

// Parse the observed public search result region, not navigation or player links.
export function parseSearch(html) {
  const body=main(html);
  const counts=[...body.matchAll(/<span\b([^>]*)>\s*(\d+)\s*<\/span\s*>/gi)].filter(m=>attr(m[1],'id')==='results-count');
  if(counts.length!==1)throw Error('Missing or ambiguous search result count');
  const total=Number(counts[0][2]);
  if(!Number.isSafeInteger(total))throw Error('Invalid search result count');
  const starts=[...body.matchAll(/<div\b([^>]*)>/gi)].filter(m=>attr(m[1],'id')==='results-area');
  if(starts.length!==1)throw Error('Missing or ambiguous search result area');
  const tail=body.slice(starts[0].index+starts[0][0].length);
  let depth=1,end=-1;
  for(const tag of tail.matchAll(/<\/?div\b[^>]*>/gi)){
    depth+=tag[0].startsWith('</')?-1:1;
    if(depth===0){end=tag.index;break;}
  }
  if(end<0)throw Error('Incomplete search result area');
  const items=cards(tail.slice(0,end));
  if((total>0&&items.length===0)||items.length>total)throw Error('Search result count does not match parsed cards');
  return {items:items.slice(0,120),total};
}

// Metadata only: searchResults queries the public site; searchHomepage filters the snapshot.
// This adapter is not a complete Player video module and is not published.
export function createMetadataAdapter({fetcher, now=Date.now, ttlMs=60_000, pageSize=20}={}) {
  if(typeof fetcher!=='function'||typeof now!=='function'||!Number.isSafeInteger(ttlMs)||ttlMs<0||ttlMs>300_000||!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>30)throw Error('Invalid metadata adapter configuration');
  let cache, pending;
  async function getHtml(href) {
    if(href!==origin+'/'&&detailRef(href)!==href&&!href.startsWith(origin+'/search?q='))throw Error('Unexpected metadata reference');
    const r=await fetcher(href,{Accept:'text/html'},'GET',null,{followRedirects:true,maxBytesHint:2_000_000});
    if(!r||!r.ok||r.status<200||r.status>=300)throw Error('Metadata HTTP '+(r?.status??0));
    if(r.finalUrlKnown&&r.finalUrl!==href)throw Error('Unexpected metadata redirect');
    if(r.bodyDropped||r.bodyBytes>2_000_000)throw Error('Metadata response too large');
    const html=await r.text();
    if(typeof html!=='string'||html.length>2_000_000)throw Error('Invalid metadata document');
    return html;
  }
  async function getHome() {
    if(cache&&now()>=cache.at&&now()-cache.at<ttlMs)return cache.data;
    if(pending)return pending;
    const task=(async()=>{const data=parseHome(await getHtml(origin+'/'));cache={at:now(),data};return data;})();
    pending=task;
    try{return await task;}finally{if(pending===task)pending=undefined;}
  }
  const clone=v=>JSON.parse(JSON.stringify(v));
  const normalized=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
  return Object.freeze({
    async discoveryHome(){return clone(await getHome());},
    async discoveryFeed(feed,page){
      if(!sections.some(s=>s.id===feed)||!Number.isSafeInteger(page)||page<1||page>1_000_000)throw Error('Invalid feed request');
      const s=(await getHome()).sections.find(s=>s.id===feed);
      if(!s)throw Error('Section unavailable');
      return clone({items:s.items.slice((page-1)*pageSize,page*pageSize),page,hasMore:page*pageSize<s.items.length});
    },
    async searchResults(query){
      if(typeof query!=='string'||query.length>400)throw Error('Invalid search query');
      const q=normalized(query);if(!q)return [];
      const url=origin+'/search?q='+encodeURIComponent(q);
      return parseSearch(await getHtml(url)).items;
    },
    async searchHomepage(query){
      if(typeof query!=='string'||query.length>400)throw Error('Invalid search query');
      const q=normalized(query);if(!q)return [];
      const unique=new Map();
      for(const section of (await getHome()).sections)for(const card of section.items)if(!unique.has(card.id))unique.set(card.id,card);
      return clone([...unique.values()].filter(card=>normalized(card.title).includes(q)).sort((a,b)=>Number(normalized(b.title)===q)-Number(normalized(a.title)===q)));
    },
    async extractDetails(ref){
      if(typeof ref!=='string'||detailRef(ref)!==ref||!ref)throw Error('Unknown title reference');
      // Saved title references remain valid when the homepage rotates. The exact
      // same-origin detail path is supplied by the caller, never synthesized here.
      return parseDetails(await getHtml(ref),ref);
    }
  });
}
