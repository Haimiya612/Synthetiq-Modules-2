import {test} from "node:test";
import assert from "node:assert/strict";
import {extractCatalogueCards} from "../src/anime/animeonsen-catalogue.mjs";
function regressionCases(parse){
  const fixture='<div class="content-index"><div class="content" title="Test &amp; Friends" data-key="0"><div class="content-image"><img src="https://api.animeonsen.xyz/v4/image/210x300/TestArtwork"></div></div></div>';
  const other='<div class="content" title="Foreign" data-key="2"><div class="content-image"><img src="https://foreign.invalid/a.jpg"></div></div>';
  const rejects=x=>{try{parse(x);return false;}catch{return true;}};
  return [["entity decoding",parse(fixture)[0].title==="Test & Friends"],["no guessed href",!("href" in parse(fixture)[0])],["duplicate elimination",parse(fixture+fixture).length===1],["unapproved cover rejected",parse(fixture+other).length===1],["no catalogue rejected",rejects("<div>empty</div>")],["empty catalogue rejected",rejects('<div class="content-index"></div>')]];
}
for(const [name,ok] of regressionCases(extractCatalogueCards))test("AnimeOnsen: "+name,()=>assert.equal(ok,true));
