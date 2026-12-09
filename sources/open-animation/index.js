(function install(request) {
  "use strict";
  const origin="https://video.blender.org";
  const films=[
    {key:"3d95fb3d-c866-42c8-9db1-fe82f48ccb95",title:"Spring",year:2019,description:"A young shepherd and her dog encounter the spirits of a changing season.",rights:"https://studio.blender.org/projects/spring/pages/about/"},
    {key:"a69d68a5-a0e0-4a80-9d66-49f093c97aaf",title:"Sprite Fright",year:2021,description:"A camping trip becomes a darkly comic encounter with forest creatures.",rights:"https://studio.blender.org/projects/sprite-fright/pages/about/"},
    {key:"pkDDcE7HiLU3UTGmRV1nJG",title:"Wing It!",year:2023,description:"A cat and a mouse pursue a wildly ambitious flying machine.",rights:"https://studio.blender.org/projects/wing-it/pages/licensing/"}
  ];
  const ref=f=>origin+"/w/"+f.key;
  function lookup(value) {
    const f=films.find(x=>ref(x)===value);
    if(!f) throw new Error("Unknown or unapproved film reference");
    return f;
  }
  function card(f){return {id:ref(f),href:ref(f),title:f.title,image:""};}
  function permitted(url){return typeof url==="string"&&/^https:\/\/video\.blender\.org\/[^\s\\#]*$/.test(url);}
  globalThis.searchResults=async function(query){
    if(typeof query!=="string"||!query.trim())return [];
    const q=query.toLowerCase().trim();
    return films.filter(f=>(f.title+" "+f.year+" animation blender").toLowerCase().includes(q)).map(card);
  };
  globalThis.extractDetails=async function(itemRef){
    const f=lookup(itemRef);
    return {...card(f),description:f.description+"\n\n(CC) Blender Foundation | studio.blender.org — CC BY 4.0. License: "+f.rights,year:f.year};
  };
  globalThis.extractEpisodes=async function(itemRef){
    const f=lookup(itemRef);
    return [{number:1,href:ref(f),title:f.title,subAvailable:false,dubAvailable:false}];
  };
  globalThis.extractStreamUrl=async function(episodeHref,language,bypassCache){
    const f=lookup(episodeHref);
    const response=await request(origin+"/api/v1/videos/"+f.key,{Accept:"application/json"},"GET",null,{followRedirects:false,maxBytesHint:524288});
    if(!response||!response.ok||response.bodyDropped)throw new Error("Official video API unavailable");
    const v=await response.json();
    if(!v||!(v.uuid===f.key||v.shortUUID===f.key)||v.isLocal!==true||v.isLive!==false||v.privacy?.id!==1)throw new Error("Official video identity or availability mismatch");
    if(v.licence?.id!=null&&v.licence.id!==1)throw new Error("Unexpected media license");
    const playlists=Array.isArray(v.streamingPlaylists)?v.streamingPlaylists:[];
    const hls=playlists.find(p=>permitted(p?.playlistUrl)&&/\.m3u8(?:\?|$)/i.test(p.playlistUrl));
    if(hls)return {url:hls.playlistUrl,streamType:"hls",headers:{},subtitles:[],isLive:false};
    const files=(Array.isArray(v.files)?v.files:[]).filter(p=>permitted(p?.fileUrl)&&/\.mp4(?:\?|$)/i.test(p.fileUrl)).sort((a,b)=>(b.resolution?.id||0)-(a.resolution?.id||0));
    if(files.length)return {url:files[0].fileUrl,streamType:"mp4",headers:{},subtitles:[],isLive:false};
    throw new Error("No permitted direct HLS or MP4 stream");
  };
})((...args) => fetchv2(...args));
