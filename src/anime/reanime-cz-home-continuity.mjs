// Keep a short-lived, consistent Home preview while users navigate in and out of feeds.
// Actual artwork decoding and title-label placement are owned by the native Player.
const homeBudget15=84,homeTTL15=30000;
let homeSnapshot15=null,homePending15=null;
const previousHome15=globalThis.discoveryHome;
function expandPreviews15(result,full){
  if(result.sections.some(s=>s.id==='qa'))return result;
  const rows=result.sections.map(s=>({...s,items:[...s.items]}));
  const seen=new Set(rows.flatMap(s=>s.items.map(c=>c.id)));
  const source=new Map(full.map(s=>[s.id,s.items]));
  let total=rows.reduce((n,s)=>n+s.items.length,0);
  // Preserve already allocated cards and add only distinct, provider-backed ones.
  // Round-robin expansion prevents a large genre from exhausting the budget.
  const previews=rows.filter(s=>s.style==='poster'&&s.id!=='all-anime'&&s.id!=='explore');
  let progress=true;
  while(progress&&total<homeBudget15){
    progress=false;
    for(const row of previews){
      if(total>=homeBudget15)break;
      if(row.items.length>=8)continue;
      const item=(source.get(row.id)||[]).find(c=>!seen.has(c.id)&&c.image);
      if(!item)continue;
      row.items.push(item);seen.add(item.id);total++;progress=true;
    }
  }
  for(const row of previews){
    const order=new Map((source.get(row.id)||[]).map((c,i)=>[c.id,i]));
    row.items.sort((a,b)=>(order.get(a.id)??Infinity)-(order.get(b.id)??Infinity));
  }
  return {sections:rows};
}
globalThis.discoveryHome=async()=>{
  if(homePending15)return homePending15;
  if(homeSnapshot15&&Date.now()-homeSnapshot15.at>=0&&Date.now()-homeSnapshot15.at<homeTTL15)return homeSnapshot15.value;
  const task=(async()=>{
    const result=await previousHome15();
    const value=expandPreviews15(result,cache?.v?.sections||[]);
    // Do not cache failures or the finite fallback when the remote grid fails.
    if(value.sections.some(s=>s.id==='all-anime'))homeSnapshot15={at:Date.now(),value};
    return value;
  })();
  homePending15=task;
  try{return await task;}finally{if(homePending15===task)homePending15=null;}
};
