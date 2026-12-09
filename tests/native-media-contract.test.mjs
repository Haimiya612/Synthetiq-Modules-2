import test from "node:test";
import assert from "node:assert/strict";
import {inspectNativeMedia} from "../scripts/native-media-contract.mjs";
const master="#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1000000\n720p/index.m3u8\n";
const media="#EXTM3U\n#EXT-X-TARGETDURATION:5\n#EXTINF:5,\nseg.ts\n#EXT-X-ENDLIST\n";
const mp4=new Uint8Array([0,0,0,20,102,116,121,112,105,115,111,109,0,0,0,0,109,112,52,49]);
const cases=[
["HLS master", {status:200,body:master}, "hls","playlist_signature"],
["HLS media", {status:200,body:media}, "hls","playlist_signature"],
["BOM and CRLF",{status:200,body:"\uFEFF"+master.replace(/\n/g,"\r\n")},"hls","playlist_signature"],
["MP4 prefix",{status:206,contentType:"video/mp4",body:mp4},"mp4","iso_bmff_signature"],
["HTML disguised as HLS",{status:200,contentType:"application/vnd.apple.mpegurl",body:"<html>Verification</html>"},"invalid","html_response"],
["HTML declared",{status:200,contentType:"text/html",body:master},"invalid","html_response"],
["JSON error",{status:200,contentType:"application/json",body:"{}"},"invalid","json_response"],
["Unauthorized",{status:401,body:master},"blocked","authorization_required"],
["Forbidden",{status:403,body:master},"blocked","authorization_required"],
["Rate limit",{status:429,body:master},"blocked","rate_limited"],
["Redirect",{status:302,body:master},"invalid","unexpected_http_status"],
["Empty playlist",{status:200,body:"#EXTM3U\n"},"invalid","empty_or_unrecognized_playlist"],
["Missing variant URI",{status:200,body:master+"#EXT-X-STREAM-INF:BANDWIDTH=2\n"},"invalid","missing_media_reference"],
["Missing segment URI",{status:200,body:media+"#EXTINF:5,\n"},"invalid","missing_media_reference"],
["Protected playlist",{status:200,body:media+'#EXT-X-KEY:METHOD=SAMPLE-AES,URI="key"\n'},"blocked","encrypted_playlist"],
["HLS vs MP4",{status:200,requestedType:"mp4",body:master},"invalid","media_type_mismatch"],
["MP4 vs HLS",{status:206,requestedType:"hls",body:mp4},"invalid","media_type_mismatch"],
["False MP4",{status:200,contentType:"video/mp4",body:new Uint8Array(20)},"invalid","unrecognized_media_signature"],
["Truncated ftyp",{status:206,body:mp4.slice(0,16)},"invalid","unrecognized_media_signature"],
["Unknown requested type",{status:200,requestedType:"flv",body:media},"invalid","unsupported_requested_type"]
];
for(const [name,input,kind,reason] of cases) test(name,()=>{const actual=inspectNativeMedia(input);assert.equal(actual.kind,kind);assert.equal(actual.reason,reason)});
