// Public metadata pagination and V4 native poster layout. No media resolution.
const cataloguePageSize=24;
const remoteGenres=new Map(curatedGenres.map(([tag,title])=>['genre-'+tag.replace(/ /g,'-'),{tag,title}]));
function cataloguePage(html,offset,genre){
  const body=clean(html),count=/<span\b[^>]*>\s*([\d,]+)\s*<\/span>\s*results found/i.exec(body);
  if(!count)throw Error('SEARCH_SCHEMA');
  const total=Number(count[1].replace(/,/g,''));
  if(!Number.isSafeInteger(total)||total<0)throw Error('SEARCH_SCHEMA');
  for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)){
    const script=match[1],marker=/\binitial\s*:\s*\{\s*results\s*:\s*\[/.exec(script);
    if(!marker)continue;
    const start=marker.index+marker[0].length-1,end=balanced(script,start);
    if(end<0)throw Error('SEARCH_SCHEMA');
    const t=/^\s*,\s*total\s*:\s*(\d+)\s*\}/.exec(script.slice(end));
    if(!t||Number(t[1])!==total)throw Error('SEARCH_SCHEMA');
    const raw=script.slice(start+1,end-1);let i=0,n=0;const ids=new Set();
    while(i<raw.length){
      while(i<raw.length&&/[\s,]/.test(raw[i]))i++;
      if(i===raw.length)break;
      if(raw[i]!=='{')throw Error('SEARCH_SCHEMA');
      const stop=balanced(raw,i);if(stop<0)throw Error('SEARCH_SCHEMA');
      const fields=metadataFields(raw.slice(i+1,stop-1));i=stop;n++;
      const slug=jsonValue(fields.get('anime_id')),id=typeof slug==='string'?ref('/anime/'+slug):'';
      if(!id||ids.has(id))throw Error('SEARCH_SCHEMA');ids.add(id);
      if(genre){const tags=jsonValue(fields.get('genres'));if(!Array.isArray(tags)||!tags.some(g=>typeof g==='string'&&key(g)===genre.tag))throw Error('SEARCH_SCHEMA');}
      if(n>cataloguePageSize)throw Error('SEARCH_SCHEMA');
    }
    const items=publicRows('results:'+script.slice(start,end),'results');
    if(n!==Math.min(cataloguePageSize,Math.max(0,total-offset))||items.length!==n||items.some(c=>!ids.has(c.id)))throw Error('SEARCH_SCHEMA');
    return {items,total};
  }
  throw Error('SEARCH_SCHEMA');
}
const remotePages=new Map();
async function remoteCatalogue(id,page){
  const genre=remoteGenres.get(id);
  if(id!=='all'&&!genre)throw Error('Invalid catalogue feed');
  const offset=(page-1)*cataloguePageSize;
  if(!Number.isSafeInteger(offset))throw Error('Invalid page');
  const cacheKey=id+':'+page,old=remotePages.get(cacheKey);
  if(old)return old;
  const url=base+'/search?'+(genre?'genre='+encodeURIComponent(genre.title)+'&':'')+'limit='+cataloguePageSize+'&offset='+offset;
  const result=await read(url,h=>cataloguePage(h,offset,genre));
  const signature=result.items.map(c=>c.id).join('\n');
  if(signature&&[...remotePages].some(([k,p])=>k.startsWith(id+':')&&k!==cacheKey&&p.signature===signature))throw Error('SEARCH_SCHEMA');
  const value={items:result.items,page,hasMore:offset+result.items.length<result.total&&result.items.length>0,signature};
  remotePages.set(cacheKey,value);
  while(remotePages.size>16)remotePages.delete(remotePages.keys().next().value);
  return value;
}
const oldHome14=globalThis.discoveryHome,oldFeed14=globalThis.discoveryFeed;
const feedView=id=>({mode:'feed',feedId:id});
globalThis.discoveryHome=async()=>{
  const baseHome=await oldHome14();
  if(baseHome.sections.some(s=>s.id==='qa'))return baseHome;
  const full=cache?.v?.sections||baseHome.sections;
  remotePages.clear();
  let grid=null;
  try{const p=await remoteCatalogue('all',1);if(p.items.length)grid={id:'all-anime',title:'All Anime',style:'poster',items:p.items,viewAll:feedView('all')};}catch{}
  const seen=new Set(grid?.items.map(c=>c.id)||[]);
  const hero=full.find(s=>s.id==='featured');
  let heroRow=null;
  if(hero){const items=hero.items.slice(0,8);for(const c of items)seen.add(c.id);if(items.length)heroRow={...hero,items};}
  const picked=new Map();
  const pick=(s,cap)=>{
    const items=[];
    for(const c of s.items){if(items.length===cap)break;if(seen.has(c.id))continue;items.push(c);}
    if(items.length>=2){for(const c of items)seen.add(c.id);picked.set(s.id,{id:s.id,title:s.title,style:'poster',items,viewAll:feedView(s.id)});}
  };
  for(const s of full)if(remoteGenres.has(s.id))pick(s,4);
  for(const s of full)if(s.id!=='featured'&&s.id!=='explore'&&!remoteGenres.has(s.id))pick(s,3);
  const rows=full.map(s=>picked.get(s.id)).filter(Boolean);
  if(!grid){
    const snapshot=full.find(s=>s.id==='explore');
    if(snapshot?.items.length)grid={id:'explore',title:'Explore Anime',style:'poster',items:snapshot.items.slice(0,12),viewAll:feedView('explore')};
  }
  return {sections:[...(heroRow?[heroRow]:[]),...rows,...(grid?[grid]:[])].slice(0,12)};
};
globalThis.discoveryFeed=async(id,page)=>{
  if(!Number.isSafeInteger(page)||page<1)throw Error('Invalid page');
  if(id==='all'||remoteGenres.has(id)){
    const {signature,...result}=await remoteCatalogue(id,page);
    return result;
  }
  return oldFeed14(id,page);
};
