import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {evaluateReadiness} from "./streaming-readiness.mjs";
const root=new URL("../",import.meta.url);
const readJson=async p=>JSON.parse(await readFile(new URL(p,root),"utf8"));
const index=await readJson("experimental/repository.json");
const evidence=await readJson("catalog/experimental-readiness.json");
const hashes=Object.create(null);
for(const m of index.modules){
  const prefix="https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/experimental/experimental/modules/";
  const name=typeof m.packageUrl==="string"&&m.packageUrl.startsWith(prefix)?m.packageUrl.slice(prefix.length):"";
  if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.zip$/.test(name))throw Error("Invalid package path for "+m.moduleId);
  try{hashes[m.moduleId]=createHash("sha256").update(await readFile(new URL("experimental/modules/"+name,root))).digest("hex");}catch(e){if(e.code!=="ENOENT")throw e;}
}
const result=evaluateReadiness(index,evidence,hashes);
console.log(JSON.stringify(result,null,2));
if(process.argv.includes("--strict")&&result.reviewReady!==result.total)process.exitCode=1;
