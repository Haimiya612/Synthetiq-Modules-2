import test from 'node:test';
import assert from 'node:assert/strict';
import {TAIZEN_TWO_PAGE_QUERY, normalizeTaizenTwoPages, renderTaizenTwoPageQAPreview} from '../src/anime/taizen-two-page-qa.mjs';
const id = 2134567890;
const ep = (number, english='Sample ' + number) => ({number,isSpecial:false,title:{english,romaji:null,native:null}});
const seq = (start,length) => Array.from({length},(_,i)=>ep(start+i));
const payload = (firstPage=seq(1,25),secondPage=seq(26,4),episodes=46) => ({data:{anime:{id,type:'ANIME',title:{preferred:'<Sample title>'},episodes,firstPage,secondPage}}});
test('one exact ID requests two bounded regular episode windows and no media fields',()=>{
  assert.match(TAIZEN_TWO_PAGE_QUERY,/anime\(id: \$id\)/);
  assert.match(TAIZEN_TWO_PAGE_QUERY,/firstPage: episodeList\(page: 1, perPage: 25\)/);
  assert.match(TAIZEN_TWO_PAGE_QUERY,/secondPage: episodeList\(page: 2, perPage: 25\)/);
  assert.doesNotMatch(TAIZEN_TWO_PAGE_QUERY,/idMal|stream|watch|cover|image|\burl\b|specials/i);
});
test('retains sparse episode identity and genuine page membership, not raw fields',()=>{
  const x=payload(seq(1,25),[ep(27),ep(33,null)],500);x.data.anime.secondPage[0].streamUrl='https://fixture.invalid/media';
  const got=normalizeTaizenTwoPages(x,id);
  assert.deepEqual(got.coverage,{recordCount:27,perPage:25,shortPage:2});
  assert.equal(got.episodeCount,500);
  assert.deepEqual(got.pages[1].episodeSample.map(e=>[e.taizenTitleId,e.episodeNumber,e.title]),[[id,27,'Sample 27'],[id,33,null]]);
  assert.ok(Object.isFrozen(got.pages)&&Object.isFrozen(got.coverage));
  assert.doesNotMatch(JSON.stringify(got),/fixture\.invalid/);
});
test('a full second page and exact reported count do not prove completion',()=>{
  const x=payload(seq(1,25),seq(26,25),50);
  assert.deepEqual(normalizeTaizenTwoPages(x,id).coverage,{recordCount:50,perPage:25,shortPage:null});
  assert.match(renderTaizenTwoPageQAPreview(x,id),/Further pages were not checked/);
});
test('short and empty pages are explicit signals, not availability claims',()=>{
  assert.equal(normalizeTaizenTwoPages(payload(seq(1,2),[],null),id).coverage.shortPage,1);
  assert.deepEqual(normalizeTaizenTwoPages(payload([],[]),id).coverage,{recordCount:0,perPage:25,shortPage:1});
  assert.equal(normalizeTaizenTwoPages(payload(seq(1,25),[],60),id).coverage.shortPage,2);
  assert.match(renderTaizenTwoPageQAPreview(payload(seq(1,2),[],null),id),/not a playback or availability check/);
});
test('cross-page repeats and nonempty page after a short first page fail closed',()=>{
  for(const rows of [[ep(25,'Different title')],seq(1,25).reverse(),[ep(26),ep(2)]]) {
    assert.throws(()=>normalizeTaizenTwoPages(payload(seq(1,25),rows),id),/CROSS_PAGE_DUPLICATE/);
  }
  assert.throws(()=>normalizeTaizenTwoPages(payload(seq(1,2),[ep(3)]),id),/INCONSISTENT_SHORT_PAGE/);
});
test('each page must be present, bounded and valid with exact title identity',()=>{
  const missing=payload();delete missing.data.anime.secondPage;
  for(const x of [missing,payload(seq(1,26),[]),payload(seq(1,25),Array(3))]) assert.throws(()=>normalizeTaizenTwoPages(x,id),/METADATA_SCHEMA|EPISODE_SCHEMA/);
  assert.throws(()=>normalizeTaizenTwoPages(payload(seq(1,25),[ep(27),ep(27)]),id),/EPISODE_SCHEMA/);
  assert.throws(()=>normalizeTaizenTwoPages(payload(),id-1),/METADATA_IDENTITY/);
  assert.throws(()=>normalizeTaizenTwoPages({...payload(),errors:[{message:'partial'}]},id),/GRAPHQL_ERROR/);
});
test('preview escapes metadata and shows exactly one linked footer, including a clean miss',()=>{
  const html=renderTaizenTwoPageQAPreview(payload(),id),footer='<footer><a href="https://taizen.moe">Data from Taizen</a></footer>';
  assert.ok(html.endsWith('</main>'+footer+'</body></html>'));
  assert.equal(html.split(footer).length,2);
  assert.match(html,/&lt;Sample title&gt;/);
  assert.match(html,/Metadata page 2 was short/);
  assert.ok(renderTaizenTwoPageQAPreview({data:{anime:null}},id).includes(footer));
});
