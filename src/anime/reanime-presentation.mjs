// Public catalogue presentation. Keep original IDs and artwork contract intact.
function searchKey(value){return value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
export function rankedSearch(html,query){
  const result=parseSearch(html),q=searchKey(query);
  if(!q)return [];
  const aliases=new Map();
  const valid=new Set(result.items.map(x=>x.id));
  for(const a of main(html).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)){
    const id=detailRef(attr(a[1],'href'));if(!valid.has(id))continue;
    const heading=/<h3\b([^>]*)>/i.exec(a[2]);if(!heading)continue;
    const jp=text(attr(heading[1],'data-jp-title'));
    if(jp&&jp.length<=400){const set=aliases.get(id)||new Set();set.add(searchKey(jp));aliases.set(id,set);}
  }
  return result.items.map((c,i)=>{
    const key=searchKey(c.title),alias=aliases.get(c.id);
    const terms=[key,...(alias?.size===1?[...alias]:[])];
    const rank=terms.some(x=>x===q)?0:terms.some(x=>x.startsWith(q))?1:terms.some(x=>x.includes(q))?2:3;
    return {c,i,rank};
  }).filter(x=>x.rank<3).sort((a,b)=>a.rank-b.rank||a.i-b.i).map(x=>x.c);
}
export function presentDetails(html,ref){
  const data=parseDetails(html,ref),body=main(html);
  // Responsive markup can contain duplicate and conflicting labels. Only include
  // values agreed by all observed occurrences; never infer playable episode totals.
  const fields=new Map();
  for(const row of body.matchAll(/<p\b[^>]*>\s*(Type|Episodes|Duration|Status|Season)\s*<\/p\s*>\s*<span\b[^>]*>([\s\S]*?)<\/span\s*>/gi)){
    const k=row[1].toLowerCase(),v=text(row[2]);
    const set=fields.get(k)||new Set();set.add(v);fields.set(k,set);
  }
  const agreed=k=>fields.get(k)?.size===1?[...fields.get(k)][0]:'';
  const type=agreed('type'),status=agreed('status'),duration=agreed('duration'),season=agreed('season'),episodes=agreed('episodes');
  const facts=[];
  if(/^(?:TV|MOVIE|OVA|ONA|SPECIAL|TV_SHORT|MUSIC)$/i.test(type))facts.push(type.toUpperCase());
  if(/^(?:RELEASING|FINISHED|NOT_YET_RELEASED|CANCELLED|HIATUS)$/i.test(status))facts.push(status.toLowerCase().replaceAll('_',' '));
  if(/^\d{1,3}\s*min$/i.test(duration))facts.push(duration);
  if(/^(?:WINTER|SPRING|SUMMER|FALL)\s+\d{4}$/i.test(season))facts.push(season.toLowerCase());
  if(/^[1-9]\d{0,3}$/.test(episodes))facts.push('Listed total: '+episodes);
  // Synopsis first: the native hero previews the first line. Keep the explicit
  // playback disclaimer but do not use it as the hero's only description.
  return {...data,description:data.description+(facts.length?'\n\n'+facts.join(' · '):'')+'\n\nMetadata only — native playback unavailable.'};
}
// An observed public page link is used solely to read the visible episode list.
// Never return the link as a playback URL or make a guessed episode route.
export function listedEpisodePage(html,ref){
  if(!ref||detailRef(ref)!==ref)throw Error('Invalid title reference');
  const slug=ref.slice((origin+'/details/').length), links=new Set();
  for(const a of main(html).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)){
    if(text(a[2]).toLowerCase()!=='watch now')continue;
    const href=attr(a[1],'href');
    const m=/^(?:https:\/\/www\.re-anime\.live)?(\/watch\/([a-z0-9-]+)-episode-[1-9]\d*)$/.exec(href);
    if(m&&m[2]===slug&&m[1].length<=300)links.add(origin+m[1]);
  }
  if(links.size!==1)throw Error('No unambiguous episode listing reference');
  return [...links][0];
}
export function listedEpisodes(html,ref){
  if(!ref||detailRef(ref)!==ref)throw Error('Invalid title reference');
  // Explicitly metadata-only references. No SUB/DUB availability is promised.
  return parseEpisodeMetadata(html).map(e=>({number:e.number,href:ref+'#metadata-episode-'+e.number,title:decode(e.title),subAvailable:false,dubAvailable:false}));
}
