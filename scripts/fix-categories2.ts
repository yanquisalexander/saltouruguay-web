import fs from "node:fs";
const t = fs.readFileSync("src/awards/Categories.ts", "utf8");
const fixed = t.replace(/\n        ,\n    \},/g, "\n        ],\n    },");
fs.writeFileSync("src/awards/Categories.ts", fixed, "utf8");
console.log("done");
