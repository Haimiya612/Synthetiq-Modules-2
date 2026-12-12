// Discovery overhaul: metadata-only, sourced from the existing public Home response.
// Read exact top-level fields; never execute provider scripts or treat nested fields as titles.
function metadataFields(record){
  const out=new Map();let start=0,quote='',stack=[];
  const add=stop=>{const part=record.slice(start,stop).trim();const m=/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([\s\S]*)$/.exec(part);if(m){if(out.has(m[1]))out.set(m[1],null);else out.set(m[1],m[2].trim());}};
  for(let i=0;i<record.length;i++){const c=record[i];if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}if(c==='"'||c==="'"||c==='`'){quote=c;continue;}if(c==='['||c==='{')stack.push(c);else if(c===']'||c==='}'){if(stack.pop()!==(c===']'?'[':'{'))return new Map();}else if(c===','&&!stack.length){add(i);start=i+1;}}
  if(quote||stack.length)return new Map();add(record.length);return out;
}
function jsonValue(v){if(typeof v!=='string')return null;try{return JSON.parse(v);}catch{return null;}}
function genreMetadata(html){
  const records=new Map();
  if(typeof html!=='string'||html.length>2000000)return records;
  for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)){
    const script=match[1];if(!/\blatest_aired\s*:\s*\[/.test(script)||!/\bnew_on_site\s*:\s*\[/.test(script)||!/\btrending\s*:\s*\[/.test(script)||!/\bupcoming\s*:\s*\[/.test(script))continue;
    for(const name of ['latest_aired','new_on_site','trending','upcoming']){
      const m=new RegExp('\\b'+name+'\\s*:\\s*\\[').exec(script);if(!m)continue;
      const start=m.index+m[0].length-1,end=balanced(script,start);if(end<0)continue;
      let pos=start+1,count=0;
      while(pos<end-1&&count<60){
        while(pos<end-1&&/[\s,]/.test(script[pos]))pos++;
        if(script[pos]!=='{')break;
        const stop=balanced(script,pos);if(stop<0||stop>=end)break;count++;
        const fields=metadataFields(script.slice(pos+1,stop-1));pos=stop;
        const slug=jsonValue(fields.get('anime_id'));const id=typeof slug==='string'?ref('/anime/'+slug):'';
        if(!id)continue;
        const raw=jsonValue(fields.get('genres'));
        if(!Array.isArray(raw)||raw.length>30||raw.some(g=>typeof g!=='string'||!g.trim()||g.length>80))continue;
        const tags=[...new Set(raw.map(g=>key(g)))].sort();
        const previous=records.get(id);
        if(!records.has(id))records.set(id,tags);
        else if(previous===null||JSON.stringify(previous)!==JSON.stringify(tags))records.set(id,null);
      }
    }
    break;
  }
  return records;
}
const curatedGenres=[['romance','Romance'],['action','Action'],['comedy','Comedy'],['fantasy','Fantasy'],['drama','Drama'],['mystery','Mystery'],['slice of life','Slice of Life'],['adventure','Adventure'],['supernatural','Supernatural'],['sci-fi','Sci-Fi']];
const priorDiscoveryModel=home;
home=function(html){
  const result=priorDiscoveryModel(html);
  if(!result.sections.some(s=>s.id==='featured'||s.id==='latest'||s.id==='new'||s.id==='upcoming'||s.id==='trending'))return result;
  const pool=new Map();
  // Favor the exact canonical ID and an existing nonempty cover; keep first-seen order.
  for(const section of result.sections)for(const card of section.items){
    if(ref(card.id)!==card.id)continue;
    if(!pool.has(card.id))pool.set(card.id,card);
    else if(!pool.get(card.id).image&&card.image)pool.set(card.id,card);
  }
  const cards=[...pool.values()],metadata=genreMetadata(html);
  const genreRows=curatedGenres.map(([tag,title],i)=>({id:'genre-'+tag.replace(/ /g,'-'),title,style:'row',items:cards.filter(c=>metadata.get(c.id)?.includes(tag)),priority:i})).filter(s=>s.items.length>=3);
  genreRows.sort((a,b)=>a.priority-b.priority);
  const extras=genreRows.slice(0,4).map(({priority,...s})=>s);
  // Explore is not a full-site catalogue or a popularity ranking. It is the
  // combined, deduplicated set of titles observed in the current response.
  if(cards.length)extras.push({id:'explore',title:'Explore Anime',style:'row',items:cards});
  return {sections:[...result.sections,...extras].slice(0,12)};
};
// Beta.12 already caps initial rows and pages captured data without refetching.
// The manifest budget increases to 120; at most 5 original rows and 5 extras
// yield 8 + 9*12 = 116 initial cards. Feed pages stay 12 items, at most 50.
