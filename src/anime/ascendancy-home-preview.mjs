// Read-only public catalogue presentation candidate. No media or Player handlers.
// Input must be ordinary visible catalogue HTML, not protected or private state.
const CAP = 2_000_000;
const clean = s => {
  if (typeof s !== 'string' || s.length > CAP) throw Error('CATALOGUE_BODY');
  return s.replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
};
function decode(s = '') {
  return s.replace(/&(?:amp|quot|apos|nbsp|lt|gt|#\d{1,7}|#x[0-9a-f]{1,6});/gi, e => {
    const k=e.slice(1,-1).toLowerCase(), v={amp:'&',quot:'"',apos:"'",nbsp:' ',lt:'<',gt:'>'}[k];
    if(v!==undefined)return v;
    const n=k.startsWith('#x')?parseInt(k.slice(2),16):Number(k.slice(1));
    return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):'';
  });
}
const text = s => decode((s||'').replace(/<[^>]*>/g,'')).replace(/\s+/g,' ').trim();
const attr = (tag,name) => decode(new RegExp('(?:^|\\s)'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i').exec(tag||'')?.slice(1).find(x=>x!==undefined)||'');
const has = (tag,c) => attr(tag,'class').split(/\s+/).includes(c);
const tags = (s,t) => [...s.matchAll(new RegExp('<'+t+'\\b[^>]*>','gi'))];
const blocks = (s,t,c) => {const a=tags(s,t).filter(m=>has(m[0],c));return a.map((m,i)=>s.slice(m.index,a[i+1]?.index??s.length));};
const firstImage = (s,allow) => tags(s,'img').map(m=>attr(m[0],'src')).find(allow)||'';
const unique = items => [...new Map(items.filter(Boolean).map(c=>[c.id,c])).values()];
function card(id,title,image){if(!id||!title||title.length>400||!image)return null;return {id,href:id,title,image};}
const aniId = url => /^https:\/\/anikura\.club\/(?:anime|watch)\/([1-9]\d{0,14})\/[a-zA-Z0-9_-]+(?:\?[^#\s]*)?$/.exec(url)?.[1];
const aniArt = (url,id) => new RegExp('^https://(?:www\\.)?anikura\\.club/(?:api/anime-(?:poster|banner)/'+id+'(?:\\?[a-zA-Z0-9=&_-]+)?|media/anime/'+id+'/(?:poster|background)\\.(?:jpg|jpeg|png|webp)(?:\\?v=[a-zA-Z0-9_-]+)?)$').test(url);
const aniCard=(id,title,image)=>card(id&&'https://anikura.club/#metadata-title-'+id,title,image&&aniArt(image,id)?image:'');
function aniPosters(s){return unique([...s.matchAll(/<a\b[^>]*>[\s\S]{0,8000}?<\/a>/gi)].filter(m=>has(m[0].slice(0,m[0].indexOf('>')+1),'poster-link')).map(m=>{const a=m[0].slice(0,m[0].indexOf('>')+1),id=aniId(attr(a,'href'));return aniCard(id,text(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i.exec(m[0])?.[1]),firstImage(m[0],u=>aniArt(u,id)));}));}
function aniHome(s){
  const sections=[];const hero=tags(s,'a').find(m=>attr(m[0],'aria-label').startsWith('More info about '));
  if(hero){const id=aniId(attr(hero[0],'href')),title=attr(hero[0],'aria-label').slice(16),image=firstImage(s.slice(Math.max(0,hero.index-6000),hero.index),u=>aniArt(u,id));const c=aniCard(id,title,image);if(c)sections.push({id:'featured',title:'Featured',style:'hero',items:[c]});}
  const anchors=tags(s,'a').filter(m=>has(m[0],'section-title--link')&&/shelf=(?:recently-released|most-popular|simulcasts)(?:&|$)/.test(attr(m[0],'href')));
  for(let i=0;i<anchors.length;i++){
    const a=anchors[i],type=/shelf=([a-z-]+)/.exec(attr(a[0],'href'))[1],part=s.slice(a.index,anchors[i+1]?.index??s.length);let items=aniPosters(part);
    if(type==='most-popular')items=unique([...part.matchAll(/<article\b[^>]*>[\s\S]{0,16000}?<\/article>/gi)].filter(m=>has(m[0].slice(0,m[0].indexOf('>')+1),'popular-rank-card')).map(m=>{const a=tags(m[0],'a').find(x=>aniId(attr(x[0],'href'))&&attr(x[0],'aria-label'));const id=a&&aniId(attr(a[0],'href'));return aniCard(id,a&&attr(a[0],'aria-label'),firstImage(m[0],u=>aniArt(u,id)));}));
    const listed=/(?:\?|&)ids=([0-9%2C,]+)&shelf=/.exec(attr(a[0],'href'))?.[1];
    if(!listed)continue;const order=listed.replace(/%2C/gi,',').split(',');const byId=new Map(items.map(c=>[c.id.split('-').at(-1),c]));items=unique(order.map(id=>byId.get(id)));
    if(items.length)sections.push({id:type,title:({'recently-released':'New releases','most-popular':'Most popular',simulcasts:'Simulcasts'})[type],style:'poster',items});
  }
  return sections;
}
const gotId = url => /^https:\/\/gotaku\.to\/title\/([a-z0-9]{6})(?:\?ep=\d+&track=(?:sub|dub))?$/.exec(url)?.[1];
const gotArt = url => /^https:\/\/s4\.anilist\.co\/file\/anilistcdn\/media\/anime\/cover\/(?:large|medium)\/[A-Za-z0-9_.-]+\.(?:jpg|jpeg|png|webp)$/.test(url);
const gotCard=(id,title,image)=>card(id&&'https://gotaku.to/title/'+id,title,gotArt(image)?image:'');
function gotCards(s){return unique(blocks(s,'div','card').map(b=>{const h=/<h3\b[^>]*class="card__title"[^>]*>([\s\S]*?)<\/h3>/i.exec(b);if(!h)return null;const a=tags(h[1],'a')[0];return a&&gotCard(gotId(attr(a[0],'href')),text(h[1]),firstImage(b,gotArt));}));}
function gotHome(s){
  const thumbs=new Map();for(const b of s.matchAll(/<button\b[^>]*>[\s\S]{0,4000}?<\/button>/gi)){const tag=b[0].slice(0,b[0].indexOf('>')+1);if(has(tag,'hero-thumbs__item')){const label=attr(tag,'aria-label'),image=firstImage(b[0],gotArt);if(thumbs.has(label)&&thumbs.get(label)!==image)thumbs.set(label,'');else thumbs.set(label,image);}}
  const hero=unique(blocks(s,'div','hero__slide').map(b=>{const title=text(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(b)?.[1]);const a=tags(b,'a').find(m=>gotId(attr(m[0],'href')));return a&&gotCard(gotId(attr(a[0],'href')),title,thumbs.get(title)||'');}));
  const rows=hero.length?[{id:'featured',title:'Featured',style:'hero',items:hero}]:[];
  const hs=[...s.matchAll(/<h2\b[^>]*class="section__title"[^>]*>([\s\S]{0,200}?)<\/h2>/gi)];for(let i=0;i<hs.length;i++){const title=text(hs[i][1]),id=({'Latest updates':'latest','Seasonal':'seasonal','Top trending':'trending'})[title];if(!id)continue;const items=gotCards(s.slice(hs[i].index,hs[i+1]?.index??s.length));if(items.length)rows.push({id,title,style:'poster',items});}return rows;
}
function nineCatalogue(s){return unique([...s.matchAll(/<article\b[^>]*>[\s\S]{0,10000}?<\/article>/gi)].filter(m=>has(m[0].slice(0,m[0].indexOf('>')+1),'bs')).map(m=>{const a=tags(m[0],'a').find(x=>/^https:\/\/9animstv\.to\/watch\/[a-z0-9-]+\/?$/.test(attr(x[0],'href')));if(!a)return null;const url=attr(a[0],'href').replace(/\/$/,'');return card(url,text(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i.exec(m[0])?.[1]),firstImage(m[0],u=>/^https:\/\/i[0-3]\.wp\.com\/9animstv\.to\/wp-content\/uploads\/\d{4}\/\d{2}\/[A-Za-z0-9_.-]+\.(?:jpg|jpeg|png|webp)(?:\?resize=\d+,\d+)?$/.test(u)));}));}
export function parseCataloguePreview(provider,kind,html){
  const s=clean(html);let rows=[];
  if(provider==='anikura'&&kind==='home')rows=aniHome(s);
  else if(provider==='anikura'&&kind==='catalogue')rows=[{id:'all-anime',title:'All Anime',style:'poster',items:aniPosters(s)}];
  else if(provider==='gotaku'&&kind==='home')rows=gotHome(s);
  else if(provider==='gotaku'&&kind==='catalogue')rows=[{id:'all-anime',title:'All Anime',style:'poster',items:gotCards(s)}];
  else if(provider==='9anime'&&kind==='catalogue')rows=[{id:'all-anime',title:'All Anime',style:'poster',items:nineCatalogue(s)}];
  else throw Error('UNVERIFIED_CATALOGUE_KIND');
  rows=rows.filter(r=>r.items.length);if(!rows.length)throw Error('CATALOGUE_SCHEMA');return rows;
}
// A different page URL does not establish a different page of results.
// This helper intentionally does not generate or follow URLs.
export function compareCataloguePages(first,second){
  if(!Array.isArray(first)||!Array.isArray(second)||!first.length||!second.length)throw Error('CATALOGUE_PAGE_EMPTY');
  const ids=new Set(first.map(c=>c.id)),other=new Set(second.map(c=>c.id));
  if(ids.size!==first.length||other.size!==second.length)throw Error('CATALOGUE_PAGE_DUPLICATE');
  const overlap=second.filter(c=>ids.has(c.id)).length;
  if(overlap)throw Error('CATALOGUE_PAGE_OVERLAP');
  return {first:first.length,second:second.length,overlap};
}
