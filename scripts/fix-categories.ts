import fs from "node:fs";
const t = fs.readFileSync("src/awards/Categories.ts", "utf8");
const m = t.match(/NOMINEES\."[^"]+"/g);
console.log(m);
const fixed = t.replace(/NOMINEES\."([^"]+)"/g, 'NOMINEES["$1"]');
fs.writeFileSync("src/awards/Categories.ts", fixed, "utf8");
console.log("fixed");
