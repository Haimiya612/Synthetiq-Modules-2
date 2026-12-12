import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const manifest={id:'reanime-v1',name:'Re:ANIME · Discovery Beta',contentType:'video',contractVersion:4,moduleVersion:'0.1.0-beta.8',moduleFamilyId:'reanime-v1',moduleIdentity:'REANIME-VID-985732',moduleIdentityNumber:985732,releaseTrack:'beta',config:{baseUrl:'https://www.re-anime.live',runtime:{mode:'local',entry:'index.js'},caps:{homeMaxResults:60,maxResponseBytes:2000000,timeoutMs:15000,maxConcurrentRequests:1},capabilities:{discovery_v1:true}}};
// Small, deterministic ZIP32 writer: stored members, fixed DOS timestamp,
// no platform-dependent attributes or archive metadata.
export function storedZip(entries){
  const chunks=[],central=[];let offset=0,centralSize=0;
  for(const [name,bytes] of entries){
    const n=Buffer.from(name,'utf8'),data=Buffer.from(bytes);
    if(!/^[A-Za-z0-9._/-]+$/.test(name)||name.startsWith('/')||name.split('/').includes('..')||data.length>0xffffffff||n.length>65535)throw Error('Invalid ZIP entry');
    let c=0xffffffff;for(const b of data){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}c=(c^0xffffffff)>>>0;
    const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(33,12);h.writeUInt32LE(c,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(n.length,26);
    const d=Buffer.alloc(46);d.writeUInt32LE(0x02014b50,0);d.writeUInt16LE(20,4);d.writeUInt16LE(20,6);d.writeUInt16LE(33,14);d.writeUInt32LE(c,16);d.writeUInt32LE(data.length,20);d.writeUInt32LE(data.length,24);d.writeUInt16LE(n.length,28);d.writeUInt32LE(offset,42);
    chunks.push(h,n,data);central.push(d,n);offset+=h.length+n.length+data.length;centralSize+=d.length+n.length;
  }
  if(entries.length>65535||offset+centralSize>0xffffffff)throw Error('ZIP32 size limit');
  const e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(entries.length,8);e.writeUInt16LE(entries.length,10);e.writeUInt32LE(centralSize,12);e.writeUInt32LE(offset,16);return Buffer.concat([...chunks,...central,e]);
}
export async function build(output){
  const sources=await Promise.all(['reanime-metadata.mjs','reanime-episode-metadata.mjs','reanime-presentation.mjs','reanime-catalogue-runtime.mjs'].map(p=>readFile(new URL('../src/anime/'+p,import.meta.url),'utf8')));
  const script=sources.map(s=>s.replaceAll('export function','function')).join('\n');
  await writeFile(resolve(output),storedZip([[manifest.id+'/module.json',JSON.stringify(manifest,null,2)+'\n'],[manifest.id+'/index.js',script]]),{flag:'wx'});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){if(process.argv.length!==3||!process.argv[2].endsWith('.zip'))throw Error('Usage: node scripts/build-reanime-catalogue.mjs output.zip');await build(process.argv[2]);}
