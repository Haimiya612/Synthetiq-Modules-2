import test from 'node:test';
import assert from 'node:assert/strict';
import {TAIZEN_TITLE_QUERY, normalizeTaizenTitle, renderTaizenQAPreview} from '../src/anime/taizen-metadata-qa.mjs';

const id=2134567890;
const episode=(number,english=null,romaji=null,native=null)=>({number,isSpecial:false,title:{english,romaji,native}});
const response=()=>({data:{anime:{id,type:'ANIME',title:{preferred:' Example fixture '},episodes:46,
  episodeList:[episode(1,'First'),episode(3,null,'San'),episode(7,null,null,'七'),episode(11)]}}});

test('exact canonical anime ID and one bounded metadata page only',()=>{
  assert.match(TAIZEN_TITLE_QUERY,/anime\(id: \$id\)/);
  assert.match(TAIZEN_TITLE_QUERY,/episodeList\(page: 1, perPage: 25\)/);
  assert.doesNotMatch(TAIZEN_TITLE_QUERY,/idMal|stream|watch|cover|image|url|specials/i);
});
test('retains sparse episode identities and immutable attribution without inference',()=>{
  const x=response(), got=normalizeTaizenTitle(x,id);
  assert.equal(got.title,'Example fixture');
  assert.equal(got.episodeCount,46);
  assert.deepEqual(got.episodeSample.map(ep=>[ep.taizenTitleId,ep.episodeNumber,ep.title]),[[id,1,'First'],[id,3,'San'],[id,7,'七'],[id,11,null]]);
  assert.deepEqual(got.attribution,{label:'Data from Taizen',href:'https://taizen.moe'});
  assert.ok(Object.isFrozen(got.attribution)&&Object.isFrozen(got.episodeSample[0]));
  x.data.anime.episodeList[0].number=123;
  assert.equal(got.episodeSample[0].episodeNumber,1);
});
test('rejects wrong or coercible ID, out-of-range lookup and manga',()=>{
  assert.throws(()=>normalizeTaizenTitle(response(),id-1),/IDENTITY/);
  assert.throws(()=>normalizeTaizenTitle(response(),String(id)),/EXPECTED_ANILIST_ID/);
  assert.throws(()=>normalizeTaizenTitle(response(),2147483648),/EXPECTED_ANILIST_ID/);
  const x=response(); x.data.anime.type='MANGA';
  assert.throws(()=>normalizeTaizenTitle(x,id),/IDENTITY/);
  x.data.anime.type='ANIME'; x.data.anime.id=String(id);
  assert.throws(()=>normalizeTaizenTitle(x,id),/IDENTITY/);
});
test('distinguishes a missing title, unknown count and malformed response',()=>{
  assert.equal(normalizeTaizenTitle({data:{anime:null}},id),null);
  const x=response(); x.data.anime.episodes=null; x.data.anime.episodeList=[];
  const miss=normalizeTaizenTitle(x,id);
  assert.deepEqual(miss.episodeSample,[]);
  assert.equal(miss.episodeCount,null);
  assert.throws(()=>normalizeTaizenTitle({data:{}},id),/METADATA_SCHEMA/);
});
test('partial GraphQL errors never expose raw response text',()=>{
  assert.throws(()=>normalizeTaizenTitle({...response(),errors:[{message:'not for QA output'}]},id),{message:'TAIZEN_GRAPHQL_ERROR'});
  assert.throws(()=>renderTaizenQAPreview({...response(),errors:{}},id),/GRAPHQL_ERROR/);
});
test('rejects duplicated, invalid, oversized and special episode rows',()=>{
  for(const list of [[episode(1),episode(1)],[episode(0)],[episode('1')],[episode(1.5)],[{...episode(1),isSpecial:true}],[null]]){
    const x=response();x.data.anime.episodeList=list;
    assert.throws(()=>normalizeTaizenTitle(x,id),/EPISODE_SCHEMA/);
  }
  const x=response(); x.data.anime.episodeList=Array.from({length:26},(_,i)=>episode(i+1));
  assert.throws(()=>normalizeTaizenTitle(x,id),/METADATA_SCHEMA/);
});
test('standalone preview always has linked footer and escapes shown metadata',()=>{
  const x=response(); x.data.anime.title.preferred='<em>Example</em>';x.data.anime.episodeList[0]=episode(1,'Title & dialogue');
  x.data.anime.streamUrl='https://fixture.invalid/media';
  const page=renderTaizenQAPreview(x,id);
  const footer='</main><footer><a href="https://taizen.moe">Data from Taizen</a></footer></body>';
  assert.ok(page.includes(footer));
  assert.ok(renderTaizenQAPreview({data:{anime:null}},id).includes(footer));
  assert.match(page,/&lt;em&gt;Example&lt;\/em&gt;/);
  assert.match(page,/Title &amp; dialogue/);
  assert.doesNotMatch(page,/<em>|fixture\.invalid/);
});
