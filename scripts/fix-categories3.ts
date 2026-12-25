import fs from "node:fs";
const lines = fs.readFileSync("src/awards/Categories.ts", "utf8").split("\n");
const out: string[] = [];
let inNominees = false;
for (let i = 0; i < lines.length; i++) {
  out.push(lines[i]);
  if (lines[i].includes("nominees: [")) {
    inNominees = true;
    continue;
  }
  if (inNominees) {
    // check if next non-blank line closes the category or array
    let j = i + 1;
    while (j < lines.length && lines[j].trim() === "") j++;
    const next = lines[j]?.trim() ?? "";
    const prev = lines[i].trim();
    if ((next === "}," || next === "];") && prev !== "]" && prev !== "],") {
      // insert closing bracket
      out.push("        ],");
      inNominees = false;
    }
  }
}
fs.writeFileSync("src/awards/Categories.ts", out.join("\n"), "utf8");
console.log("done");
