// Metadata-only parser for the public rendered AnimeOnsen catalogue. Not an installable Player module.
export function extractCatalogueCards(html){
  if(typeof html!=="string"||html.length>2000000)throw Error("Invalid catalogue document");
  const section=html.indexOf('class="content-index"');
  if(section<0)throw Error("Catalogue markup missing");
  const decode=s=>s.replace(/&(?:amp|quot|apos|lt|gt|#39|#x27|#\d+|#x[0-9a-f]+);/gi,entity=>{
    const names={"&amp;":"&","&quot;":'"',"&apos;":"'","&lt;":"<","&gt;":">","&#39;":"'","&#x27;":"'"};
    if(Object.prototype.hasOwnProperty.call(names,entity.toLowerCase()))return names[entity.toLowerCase()];
    const n=entity[2]?.toLowerCase()==="x"?parseInt(entity.slice(3,-1),16):parseInt(entity.slice(2,-1),10);
    return Number.isInteger(n)&&n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):entity;
  });
  const cards=[],seen=new Set();
  // A rendered catalogue tile is metadata only. Its data-key is positional, not a title ID.
  const tile=/<div class="content" title="([^"]*)" data-key="\d+">\s*<div class="content-image">\s*<img src="([^"]*)"/g;
  for(const match of html.slice(section).matchAll(tile)){
    const title=decode(match[1]).trim(),image=decode(match[2]);
    if(!title||title.length>400||!/^https:\/\/api\.animeonsen\.xyz\/v4\/image\/210x300\/[A-Za-z0-9_-]{1,100}$/.test(image))continue;
    const key=title+"\n"+image;
    if(seen.has(key))continue;
    seen.add(key);cards.push({title,image});
  }
  if(!cards.length)throw Error("No recognized catalogue cards");
  return cards;
}
