import {readFile,mkdir,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {installMorevna} from "../src/anime/morevna-runtime.mjs";
import {packageBytes} from "./lib/vod-package.mjs";
const config=JSON.parse(await readFile(new URL("../src/anime/morevna-config.json",import.meta.url),"utf8"));
const bytes=Buffer.from(packageBytes(config,installMorevna));
const file=new URL("../testing/"+config.id+"-"+config.version+".zip",import.meta.url);
if(process.argv.includes("--check")){if(!(await readFile(file)).equals(bytes))throw Error("Staged Morevna archive mismatch");}
else {await mkdir(new URL("../testing/",import.meta.url),{recursive:true});await writeFile(file,bytes,{flag:"wx"});}
console.log("Morevna "+config.version+" SHA-256 "+createHash("sha256").update(bytes).digest("hex"));
