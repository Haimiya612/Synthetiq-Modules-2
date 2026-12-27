// Reusable V4 discovery for supported provider contracts. No network endpoints,
// media discovery, provider scraping or fabricated ranking/availability.
const HOME_LIMIT = 84, ROW_LIMIT = 8, TTL = 30000;
const idOK = x => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(x);
const copy = x => JSON.parse(JSON.stringify(x));
function cards(rows, cap) {
  if (!Array.isArray(rows) || rows.length > cap) throw Error('Invalid discovery cards');
  const seen = new Set();
  return Array.from(rows, c => {
    if (!c || typeof c.id !== 'string' || !c.id || c.id.length > 1024 || seen.has(c.id) ||
        typeof c.href !== 'string' || !c.href || c.href.length > 1024 ||
        typeof c.title !== 'string' || !c.title.trim() || c.title.length > 400 ||
        typeof c.image !== 'string' || c.image.length > 4096) throw Error('Invalid or duplicate discovery card');
    seen.add(c.id);
    // Provider adapter is responsible for validating actual href and artwork origins.
    return { id:c.id, href:c.href, title:c.title, image:c.image };
  });
}
export function createAnimeDiscovery({loadHome, loadFeed, loadSearch, feedIds, now = Date.now}) {
  if (![loadHome,loadFeed,loadSearch,now].every(f=>typeof f==='function') || !Array.isArray(feedIds) ||
      !feedIds.includes('all') || Array.from(feedIds).some(x=>!idOK(x)) || new Set(feedIds).size!==feedIds.length) throw Error('Invalid discovery configuration');
  const allowed = new Set(feedIds), pages = new Map(), pending = new Map();
  let snapshot, homePending;
  const fresh = at => now()-at >= 0 && now()-at < TTL;
  async function feed(id, page) {
    if (!allowed.has(id) || !Number.isSafeInteger(page) || page<1 || page>1000000) throw Error('Invalid feed request');
    const k=id+':'+page;
    if(pending.has(k))return copy(await pending.get(k));
    const old=pages.get(k); if(old && fresh(old.at))return copy(old.value);
    if(pending.size>=2)throw Error('Discovery busy');
    const task=Promise.resolve().then(async()=>{
      const p=await loadFeed(id,page);
      if(!p||p.page!==page||typeof p.hasMore!=='boolean')throw Error('Invalid provider page');
      const items=cards(p.items,50);
      if(!items.length&&p.hasMore)throw Error('Empty nonterminal page');
      const identities = new Set(items.map(item => item.id));
      for (const [otherKey, other] of pages) {
        if (otherKey === k || !otherKey.startsWith(id + ':') || !fresh(other.at)) continue;
        if (other.value.items.some(item => identities.has(item.id))) throw Error('Repeated title across provider pages');
      }
      const value={items,page,hasMore:p.hasMore};
      pages.delete(k);
      // Do not hide a newly populated catalogue behind a cached empty first page.
      if(id!=='all'||page!==1||items.length)pages.set(k,{at:now(),value});
      while(pages.size>16)pages.delete(pages.keys().next().value);
      return value;
    });
    pending.set(k,task);
    try{return copy(await task);}finally{if(pending.get(k)===task)pending.delete(k);}
  }
  function compose(raw, all) {
    if(!raw||!Array.isArray(raw.sections)||raw.sections.length>30)throw Error('Invalid provider Home');
    const ids=new Set();let hero=null;
    const rows=[];
    for(const s of raw.sections){
      if(!s||!idOK(s.id)||s.id==='all-anime'||ids.has(s.id)||typeof s.title!=='string'||!s.title.trim()||s.title.length>100||!['hero','poster'].includes(s.style))throw Error('Invalid Home section');
      ids.add(s.id);
      if(s.feedId!==undefined&&!allowed.has(s.feedId))throw Error('Unknown Home feed');
      const items=cards(s.items,120).filter(c=>c.image);
      if(s.style==='hero'){
        if(hero!==null)throw Error('Duplicate hero');
        hero={id:s.id,title:s.title,style:'hero',items:items.slice(0,8)};
      } else if(items.length){
        rows.push({id:s.id,title:s.title,style:'poster',items:[],source:items,...(s.feedId!==undefined?{viewAll:{mode:'feed',feedId:s.feedId}}:{})});
      }
    }
    const grid={id:'all-anime',title:'All Anime',style:'poster',items:all.items.slice(0,24),viewAll:{mode:'feed',feedId:'all'}};
    // Reserve the final catalogue grid and keep provider hero ordering intact.
    const selected=rows.slice(0,12-Number(!!hero?.items.length)-Number(!!grid.items.length));
    const seen=new Set([...grid.items,...(hero?.items||[])].map(c=>c.id));
    let total=grid.items.length+(hero?.items.length||0);
    // Fair round-robin allocation; an early large genre cannot consume the budget.
    for(let round=0;round<ROW_LIMIT&&total<HOME_LIMIT;round++){
      let changed=false;
      for(const row of selected){
        if(total>=HOME_LIMIT)break;
        const c=row.source.find(c=>!seen.has(c.id));
        if(!c)continue;
        row.items.push(c);seen.add(c.id);total++;changed=true;
      }
      if(!changed)break;
    }
    const previews=selected.filter(r=>r.items.length).map(({source,...row})=>{
      const order=new Map(source.map((c,i)=>[c.id,i]));row.items.sort((a,b)=>order.get(a.id)-order.get(b.id));return row;
    });
    return {sections:[...(hero?.items.length?[hero]:[]),...previews,...(grid.items.length?[grid]:[])]};
  }
  return {
    async discoveryHome(){
      if(homePending)return copy(await homePending);
      if(snapshot&&fresh(snapshot.at))return copy(snapshot.value);
      const task=Promise.resolve().then(async()=>{
        const raw=await loadHome();
        const all=await feed('all',1);
        const value=compose(raw,all);
        // A preview-only Home must not cache a missing catalogue grid.
        if(all.items.length)snapshot={at:now(),value};
        return value;
      });
      homePending=task;
      try{return copy(await task);}finally{if(homePending===task)homePending=null;}
    },
    discoveryFeed:feed,
    async searchResults(query){
      if(typeof query!=='string'||query.length>256)throw Error('Invalid search');
      const q=query.trim();if(!q)return [];
      return cards(await loadSearch(q),120);
    }
  };
}
