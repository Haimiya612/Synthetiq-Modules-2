import {readFile,mkdir,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {packageBytes} from "./lib/vod-package.mjs";
import {installVod} from "../src/vod-runtime.mjs";
const configs=await Promise.all(["vod-reference.json","vod-anime.json"].map(async name=>JSON.parse(await readFile(new URL("../src/"+name,import.meta.url),"utf8"))));
for(const c of configs){
const bytes=packageBytes(c,installVod);
await mkdir(new URL("../modules/",import.meta.url),{recursive:true});
const file=new URL("../modules/"+c.id+"-"+c.version+".zip",import.meta.url);
if(process.argv.includes("--check")){if(!(await readFile(file)).equals(Buffer.from(bytes)))throw Error("Outdated VOD ZIP");}else await writeFile(file,bytes);
console.log(c.id+" SHA-256 "+createHash("sha256").update(bytes).digest("hex"));
}
