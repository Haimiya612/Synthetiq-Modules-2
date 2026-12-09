export async function probeHls(url, {fetchImpl=globalThis.fetch, timeoutMs=15000, maxDepth=3}={}) {
  const started=Date.now();
  const fail=(reason,status="FAIL")=>({status,reason,elapsedMs:Date.now()-started});
  const initial=new URL(url);
  if(initial.protocol!=="https:"||initial.username||initial.password||initial.port) return fail("Expected public HTTPS URL");
  const visited=new Set();
  function target(ref,base) {
    const next=new URL(ref,base);
    if(next.protocol!=="https:"||next.origin!==initial.origin||next.username||next.password) throw Error("Cross-origin or unsupported media reference");
    return next.href;
  }
  async function get(ref,limit,range) {
    let response,finalURL=ref;const redirected=new Set();
    for(let hop=0;hop<=4;hop++){
    if(redirected.has(finalURL))throw Error("Redirect loop");
    redirected.add(finalURL);
    response=await fetchImpl(finalURL,{redirect:"manual",signal:AbortSignal.timeout(timeoutMs),headers:range?{Range:"bytes=0-4095",Accept:"video/*,application/octet-stream,*/*;q=0.1"}:{Accept:"application/vnd.apple.mpegurl,application/x-mpegURL,*/*;q=0.1"}});
    if([301,302,303,307,308].includes(response.status)){
      await response.body?.cancel();
      if(hop===4)throw Error("Redirect limit exceeded");
      const location=response.headers.get("location");
      if(!location)throw Error("Redirect missing Location");
      try {finalURL=target(location,finalURL);}
      catch(error){const next=new URL(location,finalURL);throw Error("Cross-origin redirect to "+next.origin);}
      continue;
    }
    break;
    }
    if(!response.ok) {
      await response.body?.cancel();
      const e=Error("HTTP "+response.status);e.httpStatus=response.status;throw e;
    }
    const reader=response.body?.getReader();
    if(!reader) throw Error("No response body");
    const chunks=[];let total=0;
    try {
      while(total<limit){
        const {done,value}=await reader.read();if(done)break;
        const chunk=value.subarray(0,limit-total);chunks.push(chunk);total+=chunk.length;
        if(!range&&value.length>chunk.length)throw Error("Manifest exceeds byte cap");
      }
      if(!range&&total===limit){const tail=await reader.read();if(!tail.done)throw Error("Manifest exceeds byte cap");}
    } finally {await reader.cancel().catch(()=>{});}
    const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
    return {bytes,type:response.headers.get("content-type")||"",finalURL};
  }
  try{
    let current=initial.href;
    for(let depth=0;depth<=maxDepth;depth++){
      if(visited.has(current))return fail("Manifest loop");
      visited.add(current);
      const {bytes,finalURL}=await get(current,2000000,false);
      current=finalURL;
      const lines=new TextDecoder().decode(bytes).replace(/^\uFEFF/,"").trim().split(/\r?\n/).map(x=>x.trim());
      if(lines[0]!=="#EXTM3U")return fail("Not HLS");
      if(lines.some(x=>/^#EXT-X-(?:SESSION-)?KEY:/i.test(x)&&!/^#EXT-X-KEY:METHOD=NONE(?:,|$)/i.test(x)))return fail("Encrypted stream not supported","BLOCKED");
      const nextUri=prefix=>{for(let i=0;i<lines.length;i++)if(lines[i].startsWith(prefix)){const next=lines[i+1];if(next&&!next.startsWith("#"))return next;}return null;};
      const variant=nextUri("#EXT-X-STREAM-INF:");
      if(variant){current=target(variant,current);continue;}
      if(!lines.some(x=>/^#EXT-X-TARGETDURATION:\d/.test(x)))return fail("No media playlist");
      if(lines.some(x=>/^#EXT-X-BYTERANGE:/.test(x)))return fail("Byte-range HLS not supported by this probe","BLOCKED");
      const segment=nextUri("#EXTINF:");
      if(!segment)return fail("No complete media segment");
      const media=await get(target(segment,current),4096,true);
      const b=media.bytes;
      const ts=b.length>=377&&b[0]===0x47&&b[188]===0x47&&b[376]===0x47;
      const box=b.length>=8&&["ftyp","styp","moof"].includes(String.fromCharCode(...b.slice(4,8)));
      if(!ts&&!box)return fail("Media segment is not recognized MPEG-TS or fMP4");
      return {status:"PASS",reason:"HLS variant and media bytes verified",mediaFormat:ts?"mpeg-ts":"fmp4",manifestDepth:depth,bytesSampled:b.length,elapsedMs:Date.now()-started};
    }
    return fail("Manifest depth exceeded");
  }catch(error){
    const status=error.httpStatus;
    const blocked=[401,403,429,451].includes(status)||error.name==="TimeoutError"||["ENOTFOUND","EAI_AGAIN","ECONNREFUSED","ETIMEDOUT"].includes(error.cause?.code)||/Cross-origin/.test(error.message);
    return fail(String(error.cause?.code||error.message||error),blocked?"BLOCKED":"FAIL");
  }
}
