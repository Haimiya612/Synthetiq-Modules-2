// Offline diagnostic for explicitly supplied, authorized native-media responses.
// Does not fetch, discover, decrypt, resolve, or bypass any provider.
export function inspectNativeMedia({status, contentType="", body, requestedType="auto"} = {}) {
  const result = (kind, reason, extra={}) => ({kind, reason, ...extra});
  if (!["auto","hls","mp4"].includes(requestedType)) return result("invalid","unsupported_requested_type");
  if (status===401 || status===403) return result("blocked","authorization_required");
  if (status===429) return result("blocked","rate_limited");
  if (status!==200 && status!==206) return result("invalid","unexpected_http_status");
  const type=String(contentType).split(";")[0].trim().toLowerCase();
  if (type==="text/html" || type==="application/xhtml+xml") return result("invalid","html_response");
  if (type==="application/json" || type.endsWith("+json")) return result("invalid","json_response");
  const binary=body instanceof Uint8Array;
  const prefix=typeof body==="string"?body.slice(0,512):binary?String.fromCharCode(...body.slice(0,512)):"";
  if (/^\s*(?:\uFEFF)?\s*(?:<!doctype\s+html|<html\b|<script\b|<iframe\b)/i.test(prefix)) return result("invalid","html_response");
  if (typeof body==="string" && /^\uFEFF?#EXTM3U(?:\r?\n|$)/.test(body)) {
    if(requestedType==="mp4") return result("invalid","media_type_mismatch");
    if(body.length>262144) return result("invalid","playlist_size_limit");
    const lines=body.replace(/^\uFEFF/,"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    if(lines.some(x=>/^#EXT-X-(?:SESSION-)?KEY:/i.test(x)&&!/:\s*METHOD=NONE(?:,|$)/i.test(x))) return result("blocked","encrypted_playlist");
    const uris=lines.filter(x=>!x.startsWith("#"));
    const variants=lines.filter(x=>/^#EXT-X-STREAM-INF:/i.test(x));
    const segments=lines.filter(x=>/^#EXTINF:/i.test(x));
    if(!uris.length || (!variants.length&&!segments.length)) return result("invalid","empty_or_unrecognized_playlist");
    if(variants.length&&segments.length) return result("invalid","mixed_playlist");
    const tags=variants.length?/^#EXT-X-STREAM-INF:/i:/^#EXTINF:/i;
    for(let i=0;i<lines.length;i++) if(tags.test(lines[i])&&(!lines[i+1]||lines[i+1].startsWith("#"))) return result("invalid","missing_media_reference");
    return result("hls","playlist_signature",{playlistType:variants.length?"master":"media",references:uris.length});
  }
  if(binary && body.length>=16){
    const size=body[0]*16777216+body[1]*65536+body[2]*256+body[3];
    const box=String.fromCharCode(...body.slice(4,8));
    const brand=String.fromCharCode(...body.slice(8,12));
    if(box==="ftyp"&&size>=16&&size<=body.length&&/^(?:isom|iso[2-9]|mp4[12]|avc1|M4V |dash|cmfc|cmfs|qt  )$/.test(brand)){
      return requestedType==="hls"?result("invalid","media_type_mismatch"):result("mp4","iso_bmff_signature",{brand});
    }
  }
  return result("invalid","unrecognized_media_signature");
}
