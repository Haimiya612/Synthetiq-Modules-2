import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPartnerAdapter} from '../src/video/partner-adapter.mjs';
const origin='https://partner.invalid', cdn='https://media.partner.invalid';
const mk=(i)=>({id:'title-'+i,title:'Anime '+i,description:'Original fixture '+i,image:cdn+'/cover.png',episodes:[{id:'ep1',number:1,title:'Episode 1',audio:{sub:{url:cdn+'/test.m3u8',streamType:'hls',subtitles:[{url:cdn+'/en.vtt',label:'English',lang:'en'}]}}}]});
const build=(options={})=>{
 let data={schemaVersion:1,titles:Array.from({length:25},(_,i)=>mk(i+1))};let count=0,time=0;
 const adapter=createPartnerAdapter({catalogueUrl:origin+'/catalog.json',mediaOrigins:[cdn],artworkOrigins:[cdn],now:()=>time,fetcher:async(...args)=>{count++;assert.equal(args[0],origin+'/catalog.json');assert.equal(args[4].followRedirects,true);return {ok:true,status:200,bodyDropped:false,bodyBytes:1240,text:async()=>'',json:async()=>data,...options};}});
 return {adapter,data,count:()=>count,advance:n=>time+=n};
};
test('homepage and one-based pagination, stable references',async()=>{const {adapter:a}=build();const home=await a.discoveryHome();const p1=await a.discoveryFeed('catalogue',1);const p2=await a.discoveryFeed('catalogue',2);assert.equal(home.sections[0].items.length,20);assert.deepEqual(home.sections[0].items,p1.items);assert.equal(p1.hasMore,true);assert.equal(p2.items.length,5);assert.equal(p2.hasMore,false);assert.equal((await a.discoveryFeed('catalogue',3)).items.length,0);assert.equal(new Set([...p1.items,...p2.items].map(x=>x.id)).size,25);});
test('full exact title, episode, HLS and subtitles chain',async()=>{const {adapter:a}=build();const [card]=await a.searchResults('Anime 12');assert.equal(card.id,card.href);assert.equal((await a.extractDetails(card.href)).description,'Original fixture 12');const [ep]=await a.extractEpisodes(card.href);assert.equal(ep.subAvailable,true);assert.equal(ep.dubAvailable,false);const s=await a.extractStreamUrl(ep.href,'sub');assert.equal(s.url,cdn+'/test.m3u8');assert.equal(s.streamType,'hls');assert.equal(s.isLive,false);assert.equal(s.subtitles[0].url,cdn+'/en.vtt');await assert.rejects(a.extractStreamUrl(ep.href,'dub'),/unavailable/);});
test('request coalescing, TTL and explicit fresh playback',async()=>{const b=build(),a=b.adapter;await Promise.all([a.discoveryHome(),a.searchResults('anime'),a.discoveryFeed('catalogue',1)]);assert.equal(b.count(),1);const [c]=await a.searchResults('Anime 12');const [ep]=await a.extractEpisodes(c.href);await a.extractStreamUrl(ep.href,'sub',true);assert.equal(b.count(),2);b.advance(60001);await a.discoveryHome();assert.equal(b.count(),3);});

test('a failed in-flight catalogue request clears state for an explicit later retry', async () => {
  let requests = 0;
  const adapter = createPartnerAdapter({
    catalogueUrl: origin + '/catalog.json', mediaOrigins: [cdn], artworkOrigins: [cdn], now: () => 0,
    fetcher: async () => {
      requests++;
      if (requests === 1) throw Error('temporary transport failure');
      return { ok: true, status: 200, json: async () => ({ schemaVersion: 1, titles: [mk(1)] }) };
    }
  });
  await assert.rejects(adapter.discoveryHome(), /temporary transport failure/);
  assert.equal(requests, 1, 'a transport exception does not trigger an automatic retry');
  assert.equal((await adapter.discoveryHome()).sections[0].items[0].title, 'Anime 1');
  assert.equal(requests, 2, 'a later explicit request can recover after pending state is cleared');
});
test('empty search and invalid refs or feed rejected',async()=>{const {adapter:a}=build();assert.deepEqual(await a.searchResults(''),[]);await assert.rejects(a.extractDetails(origin+'/#bad'),/Unknown/);await assert.rejects(a.extractStreamUrl('https://unrelated.invalid/ep'),/Unknown/);await assert.rejects(a.discoveryFeed('catalogue',0),/Invalid/);await assert.rejects(a.discoveryFeed('other',1),/Invalid/);});
test('401 stops without retries; dropped body fails',async()=>{const b=build({ok:false,status:401});await assert.rejects(b.adapter.discoveryHome(),/HTTP 401/);assert.equal(b.count(),1);await assert.rejects(build({bodyDropped:true}).adapter.discoveryHome(),/too large/);});
test('reject DASH, unapproved media origins and credential-bearing URLs',async()=>{for(const patch of [{streamType:'dash'},{url:'https://other.invalid/a.m3u8'},{url:'https://x:y@media.partner.invalid/a.m3u8'},{url:cdn+'/a.m3u8?token=x'}]){const b=build();Object.assign(b.data.titles[0].episodes[0].audio.sub,patch);await assert.rejects(b.adapter.discoveryHome(),/Unsupported|Unexpected|tokenized/);}});
test('duplicate identities and episode numbers rejected',async()=>{const b=build();b.data.titles.push(mk(1));await assert.rejects(b.adapter.discoveryHome(),/Duplicate title/);const c=build();c.data.titles[0].episodes.push({...c.data.titles[0].episodes[0],id:'ep2'});await assert.rejects(c.adapter.discoveryHome(),/episode number/);});
test('MP4 and explicit dub routes supported without substituting languages',async()=>{const b=build();b.data.titles[0].episodes[0].audio.dub={streamType:'mp4',url:cdn+'/dub.mp4',subtitles:[]};const [c]=await b.adapter.searchResults('Anime 1');const [e]=await b.adapter.extractEpisodes(c.href);assert.equal(e.dubAvailable,true);assert.equal((await b.adapter.extractStreamUrl(e.href,'dub')).url,cdn+'/dub.mp4');});

test('season labels and explicit unavailable episodes preserve exact source references', async () => {
  const b = build();
  const title = b.data.titles[0];
  const original = title.episodes[0];
  const alternate = {
    id: 's2-ep1', season: 2, number: 1, title: 'Season debut',
    audio: { dub: { url: cdn + '/season-2.mp4', streamType: 'mp4', subtitles: [] } }
  };
  const special = { id: 'bonus', season: 0, number: 0.5, title: 'Bonus', availability: 'unavailable', audio: {} };
  title.episodes = [special, alternate, original];
  b.data.titles[1].episodes = [];
  const [card] = await b.adapter.searchResults('Anime 1');
  const [first, second, bonus] = await b.adapter.extractEpisodes(card.href);
  assert.equal(first.href, card.href + '&episode=ep1');
  assert.equal(second.href, card.href + '&episode=s2-ep1');
  assert.equal(second.title, 'Season 2 · Season debut');
  assert.equal(bonus.number, 0.5);
  assert.equal(bonus.title, 'Special · Bonus');
  assert.deepEqual([second.subAvailable, second.dubAvailable, bonus.subAvailable, bonus.dubAvailable], [false, true, false, false]);
  assert.equal((await b.adapter.extractStreamUrl(second.href, 'dub')).url, cdn + '/season-2.mp4');
  await assert.rejects(b.adapter.extractStreamUrl(second.href, 'sub'), /unavailable/);
  await assert.rejects(b.adapter.extractStreamUrl(bonus.href, 'sub'), /unavailable/);
  const [announced] = await b.adapter.searchResults('Anime 2');
  assert.deepEqual(await b.adapter.extractEpisodes(announced.href), []);
});

test('a reused episode identity, conflicting availability and obvious player paths fail closed', async () => {
  for (const [mutate, error] of [
    [episodes => episodes.push({ ...episodes[0], season: 2 }), /Duplicate episode ID/],
    [episodes => { episodes[0].availability = 'unavailable'; }, /availability/],
    [episodes => { episodes[0].audio.sub.url = cdn + '/iframe.html'; }, /contradicts/],
    [episodes => { episodes[0].audio.sub.url = cdn + '/segment.m4s'; }, /contradicts/],
    [episodes => { episodes[0].audio.sub.url = cdn + '/track.mp4'; }, /contradicts/],
    [episodes => { episodes[0].audio.sub.url = cdn + '/video.mkv'; }, /contradicts/],
    [episodes => { episodes[0].audio.sub.url = cdn + '/video.webm'; }, /contradicts/],
    [episodes => { episodes[0].audio.sub.url = cdn + '/video.m4v'; }, /contradicts/],
    [episodes => { episodes[0].audio.sub.url = cdn + '/video.mov'; }, /contradicts/],
    [episodes => { episodes[0].audio.sub = { ...episodes[0].audio.sub, url: cdn + '/video.mkv', streamType: 'mp4' }; }, /contradicts/],
    [episodes => { episodes[0].audio.sub = { ...episodes[0].audio.sub, url: cdn + '/video.webm', streamType: 'mp4' }; }, /contradicts/]
  ]) {
    const b = build();
    mutate(b.data.titles[0].episodes);
    await assert.rejects(b.adapter.discoveryHome(), error);
  }
});

test('honors seconds and HTTP-date Retry-After without network retries or losing valid cache', async () => {
  const start = Date.UTC(2026, 11, 20, 12);
  const retryAfterValues = [
    '5',
    new Date(start + 5000).toUTCString(),
    'Sunday, 20-Dec-26 12:00:05 GMT',
    'Sun Dec 20 12:00:05 2026'
  ];
  for (const retryAfter of retryAfterValues) {
    let time = start, requests = 0;
    const adapter = createPartnerAdapter({
      catalogueUrl: origin + '/catalog.json', mediaOrigins: [cdn], artworkOrigins: [cdn], now: () => time,
      fetcher: async () => {
        requests++;
        if (requests === 2) return { status: 429, headers: { 'Retry-After': retryAfter } };
        return { status: 200, ok: true, json: async () => ({ schemaVersion: 1, titles: [mk(1)] }) };
      }
    });
    const [card] = await adapter.searchResults('Anime 1');
    const [episode] = await adapter.extractEpisodes(card.href);
    await assert.rejects(adapter.extractStreamUrl(episode.href, 'sub', true), /429/);
    assert.equal((await adapter.searchResults('Anime 1'))[0].id, card.id);
    time += 4999;
    await assert.rejects(adapter.extractStreamUrl(episode.href, 'sub', true), /rate limited/);
    assert.equal(requests, 2);
    time++;
    assert.equal((await adapter.extractStreamUrl(episode.href, 'sub', true)).url, cdn + '/test.m3u8');
    assert.equal(requests, 3);
  }
});

test('Retry-After zero or an elapsed HTTP date permits an immediate explicit refresh', async () => {
  const start = Date.UTC(2026, 11, 20, 12);
  for (const retryAfter of ['0', new Date(start - 1000).toUTCString()]) {
    let requests = 0;
    const adapter = createPartnerAdapter({
      catalogueUrl: origin + '/catalog.json', mediaOrigins: [cdn], artworkOrigins: [cdn], now: () => start,
      fetcher: async () => {
        requests++;
        if (requests === 2) return { status: 429, headers: { 'Retry-After': retryAfter } };
        return { status: 200, ok: true, json: async () => ({ schemaVersion: 1, titles: [mk(1)] }) };
      }
    });
    const [card] = await adapter.searchResults('Anime 1');
    const [episode] = await adapter.extractEpisodes(card.href);
    await assert.rejects(adapter.extractStreamUrl(episode.href, 'sub', true), /429/);
    assert.equal((await adapter.extractStreamUrl(episode.href, 'sub', true)).url, cdn + '/test.m3u8');
    assert.equal(requests, 3);
  }
});

test('RFC 850 two-digit HTTP dates use the 50-year rule and validate the weekday', async () => {
  const start = Date.UTC(2026, 11, 20, 12);
  for (const retryAfter of ['Tuesday, 01-Jan-80 00:00:00 GMT', 'Monday, 01-Jan-80 00:00:00 GMT']) {
    let requests = 0;
    const adapter = createPartnerAdapter({
      catalogueUrl: origin + '/catalog.json', mediaOrigins: [cdn], artworkOrigins: [cdn], now: () => start,
      fetcher: async () => {
        requests++;
        if (requests === 2) return { status: 429, headers: { 'Retry-After': retryAfter } };
        return { status: 200, ok: true, json: async () => ({ schemaVersion: 1, titles: [mk(1)] }) };
      }
    });
    const [card] = await adapter.searchResults('Anime 1');
    const [episode] = await adapter.extractEpisodes(card.href);
    await assert.rejects(adapter.extractStreamUrl(episode.href, 'sub', true), /429/);
    if (retryAfter.startsWith('Tuesday')) {
      assert.equal((await adapter.extractStreamUrl(episode.href, 'sub', true)).url, cdn + '/test.m3u8');
      assert.equal(requests, 3, 'a date 46 years in the past must permit an immediate refresh');
    } else {
      await assert.rejects(adapter.extractStreamUrl(episode.href, 'sub', true), /rate limited/);
      assert.equal(requests, 2, 'a date with an incorrect weekday must use the bounded default');
    }
  }
});

test('asctime HTTP dates accept the required space-padded single-digit day', async () => {
  const start = Date.UTC(2026, 11, 6, 12);
  let time = start, requests = 0;
  const adapter = createPartnerAdapter({
    catalogueUrl: origin + '/catalog.json', mediaOrigins: [cdn], artworkOrigins: [cdn], now: () => time,
    fetcher: async () => {
      requests++;
      if (requests === 2) return { status: 429, headers: { 'Retry-After': 'Sun Dec  6 12:00:05 2026' } };
      return { status: 200, ok: true, json: async () => ({ schemaVersion: 1, titles: [mk(1)] }) };
    }
  });
  const [card] = await adapter.searchResults('Anime 1');
  const [episode] = await adapter.extractEpisodes(card.href);
  await assert.rejects(adapter.extractStreamUrl(episode.href, 'sub', true), /429/);
  time += 4999;
  await assert.rejects(adapter.extractStreamUrl(episode.href, 'sub', true), /rate limited/);
  assert.equal(requests, 2);
  time++;
  assert.equal((await adapter.extractStreamUrl(episode.href, 'sub', true)).url, cdn + '/test.m3u8');
  assert.equal(requests, 3);
});

test('missing or malformed Retry-After values use the bounded default without automatic retries', async () => {
  const start = Date.UTC(2026, 11, 20, 12);
  for (const headers of [undefined, {}, { 'Retry-After': 'not-an-http-date' }, { 'Retry-After': '9999999999999999' }, { 'Retry-After': 'Monday, 20 Dec 2026 12:00:05 GMT' }]) {
    let time = start, requests = 0;
    const adapter = createPartnerAdapter({
      catalogueUrl: origin + '/catalog.json', mediaOrigins: [cdn], artworkOrigins: [cdn], now: () => time,
      fetcher: async () => {
        requests++;
        if (requests === 2) return { status: 429, headers };
        return { ok: true, status: 200, json: async () => ({ schemaVersion: 1, titles: [mk(1)] }) };
      }
    });
    const [card] = await adapter.searchResults('Anime 1');
    const [episode] = await adapter.extractEpisodes(card.href);
    await assert.rejects(adapter.extractStreamUrl(episode.href, 'sub', true), /429/);
    assert.equal(requests, 2);
    time += 59_999;
    await assert.rejects(adapter.extractStreamUrl(episode.href, 'sub', true), /rate limited/);
    assert.equal(requests, 2, 'the adapter must not retry automatically or before the default deadline');
    time++;
    assert.equal((await adapter.extractStreamUrl(episode.href, 'sub', true)).url, cdn + '/test.m3u8');
    assert.equal(requests, 3);
  }
});

test('coalesced 429 responses issue one request and share the provider retry deadline', async () => {
  const start = Date.UTC(2026, 11, 20, 12);
  let time = start, requests = 0, jsonReads = 0, resolveFirst;
  const adapter = createPartnerAdapter({
    catalogueUrl: origin + '/catalog.json', mediaOrigins: [cdn], artworkOrigins: [cdn], now: () => time,
    fetcher: async () => {
      requests++;
      if (requests === 1) return new Promise(resolve => { resolveFirst = resolve; });
      return { ok: true, status: 200, json: async () => ({ schemaVersion: 1, titles: [mk(1)] }) };
    }
  });
  const overlapping = [adapter.discoveryHome(), adapter.searchResults('Anime 1'), adapter.discoveryFeed('catalogue', 1)];
  assert.equal(requests, 1, 'overlapping callers must share the same in-flight transport');
  resolveFirst({ status: 429, headers: { 'Retry-After': '5' }, json: async () => { jsonReads++; return {}; } });
  const results = await Promise.allSettled(overlapping);
  assert.equal(results.length, 3);
  assert.ok(results.every(result => result.status === 'rejected' && /429/.test(result.reason.message)));
  assert.equal(requests, 1, 'a shared rate-limit failure must not trigger retries');
  assert.equal(jsonReads, 0, 'a rate-limit response body must not be consumed');
  await assert.rejects(adapter.discoveryHome(), /rate limited/);
  assert.equal(requests, 1);
  time += 4_999;
  await assert.rejects(adapter.discoveryHome(), /rate limited/);
  assert.equal(requests, 1, 'the provider deadline applies to every caller');
  time++;
  assert.equal((await adapter.discoveryHome()).sections[0].items[0].title, 'Anime 1');
  assert.equal(requests, 2, 'one explicit request succeeds once the deadline expires');
});

test('standalone V4 ZIP runs in a VM without browser URL or Node APIs',async(t)=>{
 const {buildPartnerModule}=await import('../scripts/build-partner-module.mjs');
 const {mkdtemp,rm}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const {join}=await import('node:path');const {execFileSync}=await import('node:child_process');const {createContext,runInContext}=await import('node:vm');
 const dir=await mkdtemp(join(tmpdir(),'partner-qa-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const out=join(dir,'fixture.zip'),config={id:'local-partner-fixture',name:'Local fixture only',moduleVersion:'0.0.1-beta.1',moduleFamilyId:'local_partner_fixture',moduleIdentity:'LOCAL-FIXTURE-ONLY',moduleIdentityNumber:999999999,catalogueUrl:origin+'/catalog.json',mediaOrigins:[cdn],artworkOrigins:[cdn]};
 await buildPartnerModule(config,out);await assert.rejects(buildPartnerModule(config,out),/EEXIST/);
 const entries=execFileSync('unzip',['-Z1',out],{encoding:'utf8'}).trim().split('\n');assert.deepEqual(entries,[config.id+'/module.json',config.id+'/index.js']);
 const manifest=JSON.parse(execFileSync('unzip',['-p',out,entries[0]],{encoding:'utf8'}));assert.equal(manifest.contractVersion,4);assert.equal(manifest.config.capabilities.discovery_v1,true);
 const context=createContext({fetchv2:async()=>({ok:true,status:200,text:async()=>'',json:async()=>({schemaVersion:1,titles:[mk(1)],discovery:[{id:'featured',title:'Featured',style:'hero',titleIds:['title-1']}]})})});
 assert.equal(runInContext('typeof URL',context),'undefined');runInContext(execFileSync('unzip',['-p',out,entries[1]],{encoding:'utf8'}),context);
 const home=await context.discoveryHome();assert.equal(home.sections[0].style,'hero');assert.equal(home.sections[1].id,'catalogue');const [ep]=await context.extractEpisodes(home.sections[0].items[0].href);assert.equal((await context.extractStreamUrl(ep.href,'sub')).url,cdn+'/test.m3u8');
});
test('strict URL parser rejects ambiguous and non-HTTPS authorities',async()=>{for(const u of ['https://media.partner.invalid@other.invalid/test.m3u8','https://media.partner.invalid\\@other.invalid/test.m3u8','http://media.partner.invalid/test.m3u8','https://media.partner.invalid:443/test.m3u8','https://%6dedia.partner.invalid/test.m3u8']){const b=build();b.data.titles[0].episodes[0].audio.sub.url=u;await assert.rejects(b.adapter.discoveryHome(),/URL/);}});

test('subtitle URLs reject tokenized resolvers and media routes while retaining a direct caption', async () => {
  for (const subtitleUrl of [cdn + '/en.vtt?token=x', cdn + '/episode.mp4', cdn + '/captions.m3u8']) {
    const b = build();
    b.data.titles[0].episodes[0].audio.sub.subtitles[0].url = subtitleUrl;
    await assert.rejects(b.adapter.discoveryHome(), /subtitle|caption/i);
  }
  const b = build();
  const [title] = await b.adapter.searchResults('Anime 1');
  const [episode] = await b.adapter.extractEpisodes(title.href);
  const stream = await b.adapter.extractStreamUrl(episode.href, 'sub');
  assert.equal(stream.subtitles[0].url, cdn + '/en.vtt');
  assert.equal(stream.subtitles[0].kind, 'subtitles');
});

test('native JSON parse errors, redirects and oversized bodies fail closed',async()=>{await assert.rejects(build({json:async()=>{throw Error('EOF');}}).adapter.discoveryHome(),/JSON invalid/);await assert.rejects(build({json:async()=>null}).adapter.discoveryHome(),/schema/);await assert.rejects(build({finalUrlKnown:true,finalUrl:'https://other.invalid/catalog.json'}).adapter.discoveryHome(),/redirect/);await assert.rejects(build({bodyBytes:1048577}).adapter.discoveryHome(),/too large/);});

test('accepts a positively sized catalogue at the exact byte limit', async () => {
  const b = build({ bodyBytes: 1048576 });
  assert.equal((await b.adapter.discoveryHome()).sections[0].id, 'catalogue');
  assert.equal(b.count(), 1);
});

test('requires a valid numeric HTTP status and checks available body metadata before reading JSON', async () => {
  for (const patch of [{ status: undefined }, { status: '200' }, { status: 200.5 }, { ok: 'true' }]) {
    await assert.rejects(build(patch).adapter.discoveryHome(), /Provider HTTP/);
  }
  for (const bodyBytes of [0, -1, NaN, '500']) {
    await assert.rejects(build({ bodyBytes }).adapter.discoveryHome(), /Invalid catalogue body size/);
  }
  const legacy = build({ bodyBytes: undefined, finalUrlKnown: false });
  assert.equal((await legacy.adapter.discoveryHome()).sections[0].items.length, 20);
});

test('optional transport flags accept omission but reject malformed types before JSON read', async () => {
  for (const patch of [
    { bodyDropped: 'false' },
    { bodyDropped: null },
    { finalUrlKnown: 'false' },
    { finalUrlKnown: 0 },
    { finalUrlKnown: null }
  ]) {
    let jsonReads = 0;
    const b = build({ ...patch, json: async () => { jsonReads++; return { schemaVersion: 1, titles: [mk(1)] }; } });
    await assert.rejects(b.adapter.discoveryHome(), /metadata/);
    assert.equal(jsonReads, 0, 'malformed optional metadata must fail before consuming JSON');
  }
  const omitted = build({ bodyDropped: undefined, bodyBytes: undefined, finalUrlKnown: undefined, finalUrl: 'https://stale.invalid/catalog.json' });
  assert.equal((await omitted.adapter.discoveryHome()).sections[0].items.length, 20);
  const known = build({ finalUrlKnown: true, finalUrl: origin + '/catalog.json' });
  assert.equal((await known.adapter.discoveryHome()).sections[0].items.length, 20);
});

test('editorial hero, trending and genre rows respect exact provider ordering and expose one-based feeds', async()=>{
 const b=build(), ids=b.data.titles.map(t=>t.id).reverse();
 b.data.discovery=[
   {id:'featured',title:'Featured',style:'hero',titleIds:ids},
   {id:'trending',title:'Trending',style:'top10',titleIds:ids},
   {id:'adventure',title:'Adventure',style:'poster',titleIds:[ids[0],'missing',...ids]}
 ];
 const home=await b.adapter.discoveryHome();
 assert.deepEqual(home.sections.map(s=>s.id),['featured','trending','adventure','catalogue']);
 assert.equal(home.sections[0].items.length,8);
 assert.equal(home.sections[0].items[0].title,'Anime 25');
 assert.equal(home.sections[0].viewAll,undefined);
 assert.equal(home.sections[1].items.length,10);
 assert.deepEqual(home.sections[2].viewAll,{mode:'feed',feedId:'adventure'});
 const first=await b.adapter.discoveryFeed('adventure',1), second=await b.adapter.discoveryFeed('adventure',2);
 assert.deepEqual(first.items,home.sections[2].items);
 assert.equal(first.hasMore,true);
 assert.equal(second.hasMore,false);
 assert.equal(second.items.length,5);
 assert.equal(new Set([...first.items,...second.items].map(x=>x.href)).size,25);
 await assert.rejects(b.adapter.discoveryFeed('featured',1),/Invalid feed/);
});

test('bad optional editorial data does not affect valid details, exact playback or plain catalogue', async()=>{
 const b=build();
 b.data.discovery=[
   {id:'catalogue',title:'Counterfeit',style:'poster',titleIds:['title-25']},
   {id:'g',title:'Not real',style:'unknown',titleIds:['title-1']},
   {id:'empty',title:'Empty',style:'poster',titleIds:['unknown']},
   null
 ];
 const [catalogue]= (await b.adapter.discoveryHome()).sections;
 assert.equal(catalogue.title,'Catalogue');
 const [ep]=await b.adapter.extractEpisodes(catalogue.items[0].href);
 assert.equal((await b.adapter.extractStreamUrl(ep.href,'sub')).url,cdn+'/test.m3u8');
});

test('more than eleven valid editorial feeds cannot hide the complete catalogue',async()=>{
 const b=build();
 b.data.discovery=Array.from({length:20},(_,i)=>({id:'section-'+i,title:'Section '+i,style:'poster',titleIds:['title-1']}));
 const home=await b.adapter.discoveryHome();
 assert.equal(home.sections.length,12);
 assert.equal(home.sections[11].id,'catalogue');
});

test('validates response boundaries before JSON read and consumes valid JSON exactly once', async () => {
  const invalidCases = [
    { ok: false, status: 500 },
    { bodyDropped: true },
    { bodyBytes: 0 },
    { bodyBytes: 1048577 },
    { finalUrlKnown: true, finalUrl: 'https://other.invalid/catalog.json' }
  ];
  for (const patch of invalidCases) {
    let jsonReads = 0;
    const b = build({ ...patch, json: async () => { jsonReads++; return { schemaVersion: 1, titles: [mk(1)] }; } });
    await assert.rejects(b.adapter.discoveryHome());
    assert.equal(jsonReads, 0, 'invalid response metadata must fail before consuming JSON');
  }
  let jsonReads = 0;
  const b = build({ json: async () => { jsonReads++; return { schemaVersion: 1, titles: [mk(1)] }; } });
  assert.equal((await b.adapter.discoveryHome()).sections[0].items.length, 1);
  assert.equal(jsonReads, 1, 'a successful response body is consumed exactly once');
});
