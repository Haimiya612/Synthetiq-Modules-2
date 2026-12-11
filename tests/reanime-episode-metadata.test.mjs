import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseEpisodeMetadata} from '../src/anime/reanime-episode-metadata.mjs';
const item=(n,flags='data-has-sub="0" data-has-dub="0" data-ep-future="0"')=>`<div data-ep-item="" data-ep-number="${n}" data-ep-title="episode ${n}" ${flags}><div>Listed</div></div>`;
const wrap=body=>`<div data-episodes-container="">${body}</div>`;
test('ten observed episode rows sort without inventing playable routes',()=>{
  const rows=parseEpisodeMetadata(wrap(Array.from({length:10},(_,i)=>item(10-i)).join('')));
  assert.deepEqual(rows.map(x=>x.number),[1,2,3,4,5,6,7,8,9,10]);
  assert.ok(rows.every(x=>x.subListed===false&&x.dubListed===false&&x.future===false&&!('href' in x)));
});
test('metadata flags retain unknown and future states',()=>{
  assert.deepEqual(parseEpisodeMetadata(wrap(item(2,'data-has-sub="1" data-ep-future="1"'))),[{number:2,title:'episode 2',subListed:true,dubListed:null,future:true}]);
});
test('unrelated, commented and scripted rows are excluded',()=>{
  assert.deepEqual(parseEpisodeMetadata(item(99)+wrap('<!--'+item(98)+'--><script>'+item(97)+'</script>'+item(1))).map(x=>x.number),[1]);
});
test('missing, malformed and ambiguous listing rejected',()=>{
  for(const [html,error] of [[item(1),/container/],[wrap(''),/No observed/],[wrap(item(1)+item(1)),/Duplicate/],[wrap(item(-1)),/number/],[wrap(item(1,'data-has-sub="maybe"')),/flag/],[wrap(item(1))+wrap(item(2)),/ambiguous/],['<div data-episodes-container="">'+item(1),/Incomplete/]])assert.throws(()=>parseEpisodeMetadata(html),error);
});
