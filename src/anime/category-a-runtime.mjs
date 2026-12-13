import {createAnimeDiscovery} from './shared-home.mjs';
import {createPlaybackBridge} from '../video/playback-bridge.mjs';

// Composition for supported operator contracts. No guessed endpoints or media extraction.
const providers = Object.freeze({anikura:'https://anikura.club',gotaku:'https://gotaku.to','9anime':'https://9animstv.to'});
const idOK = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(x);
const numberOK = n => Number.isSafeInteger(n) && n > 0;
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (x, max) => typeof x === 'string' && x.length <= max && x.trim().length > 0;
const clone = x => JSON.parse(JSON.stringify(x));
export function createCategoryARuntime({provider, catalogue, primary, fallback, verify, artworkOrigins, now=Date.now}) {
  const origin = Object.hasOwn(providers,provider) ? providers[provider] : undefined;
  if (!origin || !catalogue || !['loadHome','loadFeed','loadSearch','loadTitle','loadEpisodes'].every(k=>typeof catalogue[k]==='function') || !Array.isArray(artworkOrigins) || artworkOrigins.some(x=>typeof x!=='string'||!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(x))) throw Error('Invalid Category A contract');
  const art = new Set(artworkOrigins);
  const ref = (id, ep) => origin+'/#ascendancy-title='+id+(ep===undefined?'':'&episode='+ep);
  const readRef = (value, episode) => {
    if(typeof value!=='string'||!value.startsWith(origin+'/#ascendancy-title='))throw Error('Unknown provider reference');
    const parts=value.slice((origin+'/#ascendancy-title=').length).split('&episode=');
    if(parts.length!==(episode?2:1)||parts.some(x=>!idOK(x)))throw Error('Invalid provider reference');
    return parts;
  };
  function card(row){
    if(!object(row)||!idOK(row.id)||!text(row.title,400)||typeof row.image!=='string'||row.image.length>4096)throw Error('Invalid provider card');
    if(row.image){const m=/^(https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+)\/[^\s\\#]+$/.exec(row.image);if(!m||!art.has(m[1]))throw Error('Invalid artwork origin');}
    return {id:ref(row.id),href:ref(row.id),title:row.title,image:row.image};
  }
  const list = rows => {if(!Array.isArray(rows)||rows.length>120)throw Error('Invalid provider cards');return rows.map(card);};
  const discovery = createAnimeDiscovery({now,feedIds:catalogue.feedIds,
    loadHome:async()=>{const r=await catalogue.loadHome();if(!object(r)||!Array.isArray(r.sections)||r.sections.length>30)throw Error('Invalid provider Home');return {sections:r.sections.map(s=>({...s,items:list(s.items)}))};},
    loadFeed:async(id,page)=>{const r=await catalogue.loadFeed(id,page);if(!object(r))throw Error('Invalid provider page');return {...r,items:list(r.items)};},
    loadSearch:async q=>list(await catalogue.loadSearch(q))});
  // Without a complete native delivery contract, retain discovery and metadata only.
  const playback = primary===undefined && fallback===undefined && verify===undefined ? null : createPlaybackBridge({primary,fallback,verify});
  async function episodes(titleId,fresh){
    const r=await catalogue.loadEpisodes(titleId,{fresh});
    if(!object(r)||r.titleId!==titleId||!Array.isArray(r.episodes)||r.episodes.length>5000)throw Error('Episode identity mismatch');
    const ids=new Set(),numbers=new Set();
    return r.episodes.map(e=>{
      if(!object(e)||!idOK(e.id)||!numberOK(e.number)||ids.has(e.id)||numbers.has(e.number)||!text(e.title,400)||!Array.isArray(e.languages)||e.languages.some(l=>!['sub','dub'].includes(l))||new Set(e.languages).size!==e.languages.length)throw Error('Invalid episode metadata');
      ids.add(e.id);numbers.add(e.number);
      return {id:e.id,number:e.number,title:e.title,languages:[...e.languages]};
    }).sort((a,b)=>a.number-b.number);
  }
  return {...discovery,
    async extractDetails(value){const [id]=readRef(value,false);const row=await catalogue.loadTitle(id);if(!object(row)||row.id!==id||typeof row.description!=='string'||row.description.length>12000)throw Error('Title identity mismatch');return {...card(row),description:row.description};},
    async extractEpisodes(value){const [id]=readRef(value,false);return (await episodes(id,false)).map(e=>({number:e.number,href:ref(id,e.id),title:e.title,subAvailable:!!playback&&e.languages.includes('sub'),dubAvailable:!!playback&&e.languages.includes('dub')}));},
    async extractStreamUrl(value,language='sub',fresh=false){const [id,ep]=readRef(value,true);if(!['sub','dub'].includes(language))throw Error('Invalid audio selection');if(!playback)throw Error('NATIVE_INPUT_NOT_CONFIGURED');const e=(await episodes(id,true)).find(x=>x.id===ep);if(!e||!e.languages.includes(language))throw Error('Exact episode or language unavailable');return clone(await playback({titleId:id,episodeId:ep,number:e.number,language,fresh:fresh===true}));}
  };
}

// Connect the already implemented Anikura ID lookup to the shared runtime.
// Discovery and audio availability are separate operator-supplied contracts.
export function createAnikuraCatalogue({metadata, discovery, loadAvailability}) {
  if(!metadata||typeof metadata.lookup!=='function'||!discovery||!['loadHome','loadFeed','loadSearch'].every(k=>typeof discovery[k]==='function')||(loadAvailability!==undefined&&typeof loadAvailability!=='function'))throw Error('Invalid Anikura contract');
  async function lookup(id){
    const n=Number(id);if(!numberOK(n)||String(n)!==id)throw Error('Invalid Anikura ID');
    const d=await metadata.lookup('id',n);
    if(!object(d)||d.id!==n||!Array.isArray(d.episodes))throw Error('Anikura identity mismatch');return d;
  }
  return {feedIds:discovery.feedIds,loadHome:()=>discovery.loadHome(),loadFeed:(id,page)=>discovery.loadFeed(id,page),loadSearch:q=>discovery.loadSearch(q),
    async loadTitle(id){const d=await lookup(id);return {id,title:d.title,image:d.image,description:d.description};},
    async loadEpisodes(id,{fresh}={}){
      const d=await lookup(id),byNumber=new Map(d.episodes.map(e=>[e.number,e]));
      const languages=new Map();
      if(loadAvailability){const a=await loadAvailability(id,{fresh:fresh===true});if(!object(a)||a.titleId!==id||!Array.isArray(a.episodes)||a.episodes.length>byNumber.size)throw Error('Anikura availability mismatch');
        for(const e of a.episodes){if(!object(e)||!byNumber.has(e.number)||languages.has(e.number)||!Array.isArray(e.languages)||e.languages.some(l=>!['sub','dub'].includes(l))||new Set(e.languages).size!==e.languages.length)throw Error('Anikura availability mismatch');languages.set(e.number,e.languages);}}
      return {titleId:id,episodes:d.episodes.map(e=>({id:'ep-'+e.number,number:e.number,title:e.title,languages:languages.get(e.number)||[]}))};
    }};
}
