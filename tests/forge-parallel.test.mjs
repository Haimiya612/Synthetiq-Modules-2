import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const candidates = [
  {
    "slug": "animexin",
    "name": "AnimeXin",
    "origin": "https://animexin.dev",
    "category": "Anime",
    "kind": "wp",
    "path": "root",
    "home": "/anime/?status=&type=&order=update",
    "queryPrefix": "/?s=",
    "query": "martial",
    "sample": "/martial-universe-wu-dong-qian-kun-season-7/",
    "number": 991007,
    "label": "AX",
    "color": [
      38,
      67,
      113
    ]
  },
  {
    "slug": "animekhor",
    "name": "AnimeKhor",
    "origin": "https://animekhor.org",
    "category": "Anime",
    "kind": "wp",
    "path": "anime",
    "home": "/anime/?status=&type=&order=update",
    "queryPrefix": "/?s=",
    "query": "renegade",
    "sample": "/anime/renegade-immortal/",
    "number": 991008,
    "label": "AK",
    "color": [
      100,
      49,
      103
    ]
  },
  {
    "slug": "kissasian",
    "name": "KissAsian",
    "origin": "https://kissasian.com.gr",
    "category": "Asian Drama",
    "kind": "drama",
    "path": "series",
    "home": "/drama-list",
    "queryPrefix": "/?type=movies&s=",
    "query": "blossom",
    "sample": "/series/blossom-in-darkness/",
    "number": 991009,
    "label": "KA",
    "color": [
      107,
      48,
      66
    ]
  },
  {
    "slug": "kissbae",
    "name": "KissBae",
    "origin": "https://kissbae.com",
    "category": "Asian Drama",
    "kind": "bae",
    "path": "movie",
    "home": "/browse?type=TV_SHOW&country=KR",
    "queryPrefix": "/browse?q=",
    "query": "dead-end job",
    "sample": "/movie/dead-end-job-289517",
    "number": 991010,
    "label": "KB",
    "color": [
      21,
      91,
      84
    ]
  },
  {
    "slug": "dramahood",
    "name": "Dramahood",
    "origin": "https://dramahood.mom",
    "category": "Asian Drama",
    "kind": "drama",
    "path": "series",
    "home": "/genres/drama/",
    "queryPrefix": "/?type=movies&s=",
    "query": "the story untold",
    "sample": "/series/the-story-untold/",
    "number": 991011,
    "label": "DH"
  },
  {
    "slug": "donghuastream",
    "name": "DonghuaStream",
    "origin": "https://donghuastream.org",
    "category": "Anime",
    "kind": "wp",
    "path": "anime",
    "home": "/anime/?status=&type=&order=update",
    "queryPrefix": "/?s=",
    "query": "spirit sword",
    "sample": "/anime/spirit-sword-sovereign/",
    "number": 991012,
    "label": "DS"
  }
];
function assert(cond,msg){if(!cond)throw Error(msg);}
function install(src,transport){const scope=vm.createContext({fetchv2:transport});vm.runInContext(src,scope);return scope;}
const response=(body,extra={})=>({ok:true,status:200,text:async()=>body,...extra});
function fixture(c){
 const url=c.origin+c.sample,img=c.origin+(c.kind==="bae"?"/images/posters/2026/11/test.webp":"/wp-content/uploads/2026/11/test.jpg");
 function card(ref,title,poster){return c.kind==="wp"?`<article class="bs"><a href="${ref}" itemprop="url"><img src="${poster}"><span class="epx">Ongoing</span><h2>${title}</h2></a></article>`:c.kind==="drama"?`<a href="${ref}" title="${title}" class="img"><img src="${poster}"><h3>${title}</h3></a>`:`<a class="v-thumbnail" href="${ref}"><img alt="${title}" src="${poster}"></a>`;}
 return {url,img,listing:card(url,"Test &amp; Story",img)+card(url,"Test &amp; Story",img)+card("https://elsewhere.invalid"+c.sample,"Test Other",img),detail:`<meta property="og:image" content="${img}"><h1 class="entry-title">Test &amp; Story</h1><div class="spe"><span><b>Status:</b> Ongoing</span></div><div class="genxed"><a>Fantasy</a></div><div class="details"><div class="img"><img src="${img}"></div><p><span>Status:</span>Ongoing</p><p><span>Genre:</span><a>Fantasy</a></p></div><div class="slider-star"></div>`};
}
async function checkFixture(c,src){
 const f=fixture(c);let calls=[];let api=install(src,async (url,h,m,b,o)=>{calls.push(url);assert(o.followRedirects===false&&m==="GET","transport");return response(url===f.url?f.detail:f.listing);});
 let search=await api.searchResults("Test & Story");assert(search.length===1&&search[0].title==="Test & Story"&&search[0].image===f.img,"fixture search/dedupe");
 let [a,b]=await Promise.all([api.discoveryHome(),api.discoveryHome()]);assert(a.sections[0].items.length===1&&b.sections[0].items.length===1&&calls.filter(x=>x===c.origin+c.home).length===1,"fixture discovery/cache");
 let detail=await api.extractDetails(f.url);assert(detail.title==="Test & Story"&&detail.image===f.img,"fixture detail");
 for(const [method,arg] of [["extractDetails","https://elsewhere.invalid/x"],["extractEpisodes",f.url],["extractStreamUrl",f.url]]){let failed=false;try{await api[method](arg)}catch(e){failed=true}assert(failed,"unsupported "+method);}
 for(const failure of [response("<title>Just a moment</title>"),response("",{ok:false,status:403}),response(f.listing,{finalUrlKnown:true,finalUrl:"https://elsewhere.invalid/"})]){let rejected=false;try{await install(src,async()=>failure).searchResults("Test")}catch(e){rejected=true}assert(rejected,"failure guard");}
 assert((await install(src,async()=>response("<h1>Nothing found</h1>")).searchResults("Test")).length===0,"empty results");
 return 6;
}
for(const c of candidates){test(c.name+' public metadata and failure boundaries',async()=>{const src=readFileSync(new URL('../sources/'+c.slug+'/index.js',import.meta.url),'utf8');await checkFixture(c,src);});}
