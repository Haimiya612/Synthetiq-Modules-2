import {test} from "node:test";
import assert from "node:assert/strict";
import {parseDeclaredVideo} from "../src/video/html5-media.mjs";
function runCases(parse){
  const cfg={videoId:"episode",pageOrigin:"https://partner.example",mediaOrigins:["https://partner.example","https://cdn.example"],captionOrigins:["https://caption.example"]};
  const page=`<video id="episode"><source src="https://cdn.example/ep.m3u8?a=1&amp;b=2" type="application/vnd.apple.mpegurl"><source src="/episode.mp4" type="video/mp4"><track kind="subtitles" src="https://caption.example/en.vtt" srclang="en" label="English"></video>`;
  const cases=[
    ["direct HLS, MP4 and independent caption origins",()=>{const r=parse(page,cfg).streams;return r.length===2&&r[0].url==="https://cdn.example/ep.m3u8?a=1&b=2"&&r[1].url==="https://partner.example/episode.mp4"&&r[0].subtitles[0].lang==="en"&&r[0].streamType==="hls"&&r[1].streamType==="mp4"}],
    ["selected video only",()=>parse('<video id="other" src="/other.mp4"></video>'+page,cfg).streams.length===2],
    ["video src overrides nested sources",()=>parse('<video id="episode" src="/main.mp4"><source src="/other.mp4"></video>',cfg).streams[0].url.endsWith("/main.mp4")],
    ["comments and scripts ignored",()=>parse('<!--'+page+'--><script>const text='+JSON.stringify(page)+'</script>'+page,cfg).streams.length===2],
    ["inert template ignored",()=>parse('<template>'+page+'</template>'+page,cfg).streams.length===2],
    ["type-only signed path supported",()=>parse('<video id="episode"><source src="https://cdn.example/play?id=123" type="video/mp4"></video>',cfg).streams[0].streamType==="mp4"],
  ];
  for(const [name,html] of [
    ["iframe only",'<iframe src="https://partner.example/embed"></iframe>'],
    ["blob rejected",'<video id="episode" src="blob:https://partner.example/abc"></video>'],
    ["foreign origin",'<video id="episode" src="https://cdn.example.evil.example/a.mp4"></video>'],
    ["userinfo rejected",'<video id="episode" src="https://cdn.example@evil.example/a.mp4"></video>'],
    ["protocol-relative rejected",'<video id="episode" src="//cdn.example/a.mp4"></video>'],
    ["path traversal rejected",'<video id="episode" src="/x/../a.mp4"></video>'],
    ["duplicate selected video",page+page],
    ["conflicting MIME",'<video id="episode"><source src="/a.mp4" type="application/x-mpegurl"></video>'],
    ["missing closing video",'<video id="episode" src="/a.mp4">'],
    ["invalid caption origin",page.replace("https://caption.example","https://foreign.example")],
    ["duplicate attribute",'<video id="episode" src="/a.mp4" src="/b.mp4"></video>'],
    ["HTML page not media",'<video id="episode" src="/watch.html"></video>']
  ])cases.push([name,()=>{try{parse(html,cfg);return false;}catch{return true;}}]);
  return cases.map(([name,check])=>[name,check()]);
}
for(const [name,ok] of runCases(parseDeclaredVideo))test("HTML5 media: "+name,()=>assert.equal(ok,true));
