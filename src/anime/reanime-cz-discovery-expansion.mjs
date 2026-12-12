// Beta.12 discovery expansion: only rows actually present in the public catalogue.
const priorHome=home;
const pageSize=s=>s.style==='hero'?8:s.style==='top10'?10:12;
const maxSection=60;
const sectionFields={latest:'latest_aired',new:'new_on_site',upcoming:'upcoming',trending:'trending'};
function extendSection(s,extra){
  if(!extra?.length||s.style==='hero')return s;
  const byId=new Map(extra.map(x=>[x.id,x]));
  const byTitle=new Map();
  for(const item of extra){const k=key(item.title);const list=byTitle.get(k)||[];list.push(item);byTitle.set(k,list);}
  const merged=new Map();
  for(const item of s.items){
    const matches=byTitle.get(key(item.title))||[];
    const same=byId.get(item.id)||(item.id.startsWith(prefix)&&matches.length===1?matches[0]:null);
    const resolved=same?{...item,id:same.id,href:same.id,image:same.image||item.image}:item;
    if(!merged.has(resolved.id))merged.set(resolved.id,resolved);
  }
  // Existing ranked records remain in order. Additional unranked titles are
  // not represented as a continuation of an observed ranking.
  let added=0;
  for(const item of extra){if(merged.size>=maxSection)break;if(!merged.has(item.id)){merged.set(item.id,item);added++;}}
  const downgraded=s.style==='top10'&&added>0;
  return {...s,style:downgraded?'row':s.style,title:downgraded?'Trending':s.title,items:[...merged.values()].slice(0,maxSection)};
}
home=function(html){
  const result=priorHome(html),rows=catalogueRows(html);
  return {sections:result.sections.map(s=>extendSection(s,rows[sectionFields[s.id]]))};
};
// The initial home view remains within its 60-item manifest budget. Feed pages
// are slices of the same captured catalogue, not invented remote page routes.
const priorDiscoveryHome=globalThis.discoveryHome;
globalThis.discoveryHome=async()=>{
  const result=await priorDiscoveryHome();
  return {sections:result.sections.map(s=>({...s,items:s.items.slice(0,pageSize(s))}))};
};
globalThis.discoveryFeed=async(id,page)=>{
  if(!Number.isSafeInteger(page)||page<1)throw Error('Invalid page');
  const snapshot=cache?.v||(page===1?await loadHome():null);
  const section=snapshot?.sections.find(s=>s.id===id);
  if(!section)return {items:[],page,hasMore:false};
  const size=pageSize(section),items=section.items,offset=(page-1)*size;
  if(!Number.isSafeInteger(offset)||offset>=items.length)return {items:[],page,hasMore:false};
  return {items:items.slice(offset,offset+size),page,hasMore:offset+size<items.length};
};
