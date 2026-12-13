// Candidate search completeness and bounded scheduling. No new provider routes.
const priorRead=read;
const queuedReads=new Map();
let readTail=Promise.resolve();
read=function(url,parse,mode='html'){
  const key=mode+'|'+url;
  const existing=queuedReads.get(key);
  if(existing)return existing;
  // Respect the manifest's single-request cap; bound queued distinct requests.
  if(queuedReads.size>=3)return Promise.reject(Error('BUSY'));
  const work=readTail.then(()=>priorRead(url,parse,mode));
  const result=work.finally(()=>{if(queuedReads.get(key)===result)queuedReads.delete(key);});
  queuedReads.set(key,result);
  readTail=result.catch(()=>{});
  return result;
};
// Preserve the provider's relevance order and exact count checks. The already
// enforced 2 MB response limit bounds the parser; do not silently truncate at 120.
search=function(h){
  const b=clean(h),m=/<h2\b[^>]*>\s*Results\s*<\/h2>/i.exec(b);
  if(!m)throw Error('SEARCH_SCHEMA');
  const s=b.slice(m.index+m[0].length);
  const c=/<span\b[^>]*>\s*([\d,]+)\s*<\/span>\s*results found/i.exec(s);
  if(!c){
    if(/no results|no anime found/i.test(s))return [];
    throw Error('SEARCH_SCHEMA');
  }
  const n=Number(c[1].replace(/,/g,'')),out=cards(s);
  if(!Number.isSafeInteger(n)||out.length>n||(n>0&&!out.length))throw Error('SEARCH_SCHEMA');
  return out;
};
