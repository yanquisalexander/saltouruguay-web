// Merge script: applies awards-2026-draft.ts into Categories.ts and Nominees.ts
// Usage: npx tsx scripts/merge-awards-draft.ts [--dry-run] [--apply]
import fs from "node:fs";
import path from "node:path";
import { AWARDS_2026_DRAFT } from "../src/data/awards-2026-draft";

const ROOT = process.cwd();
const CAT_PATH = path.join(ROOT, "src/awards/Categories.ts");
const NOM_PATH = path.join(ROOT, "src/awards/Nominees.ts");

const args = process.argv.slice(2);
const DRY_RUN = !args.includes("--apply");

function nomineeKey(slug: string): string {
  // match existing key style: if slug has special chars, quote it
  if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(slug)) return slug;
  return JSON.stringify(slug);
}

// 1. Update Nominees.ts: add missing entries
let nomSrc = fs.readFileSync(NOM_PATH, "utf8");
const existingNomKeys = new Set(
  [...nomSrc.matchAll(/^\s*("?[\w]+"?)\s*:\s*\{/gm)].map((m) => m[1].replace(/^"|"$/g, "").toLowerCase())
);

const newNominees: string[] = [];
for (const cat of AWARDS_2026_DRAFT) {
  for (const n of cat.nominees) {
    if (!existingNomKeys.has(n.slug)) {
      newNominees.push(n.slug);
      existingNomKeys.add(n.slug);
    }
  }
}

// Insert new nominees before closing "};"
if (newNominees.length > 0) {
  const insertBlock = newNominees
    .map((slug) => {
      const entry = AWARDS_2026_DRAFT.flatMap((c) => c.nominees).find((n) => n.slug === slug)!;
      const key = nomineeKey(slug);
      return `    ${key}: {\n        username: ${JSON.stringify(slug)},\n        displayName: ${JSON.stringify(entry.displayName)}\n    },`;
    })
    .join("\n");
  // insert before last "};"
  const lastBrace = nomSrc.lastIndexOf("};");
  nomSrc = nomSrc.slice(0, lastBrace) + insertBlock + "\n" + nomSrc.slice(lastBrace);
}

// 2. Update Categories.ts: replace nominees arrays for categories in draft
let catSrc = fs.readFileSync(CAT_PATH, "utf8");
for (const cat of AWARDS_2026_DRAFT) {
  const newNomineesBlock = cat.nominees
    .map((n) => `            {\n                id: NOMINEES.${nomineeKey(n.slug)}.username,\n            },`)
    .join("\n");
  // find the category block by id and replace its nominees array
  const catIdRegex = new RegExp(`id:\\s*"${cat.categoryId}"[\\s\\S]*?nominees:\\s*\\[`, "m");
  const match = catSrc.match(catIdRegex);
  if (!match) {
    console.log(`[skip] category not found in Categories.ts: ${cat.categoryId}`);
    continue;
  }
  // find the matching closing bracket of nominees array after the match
  const startIdx = match.index! + match[0].length;
  let depth = 1;
  let i = startIdx;
  while (i < catSrc.length && depth > 0) {
    if (catSrc[i] === "[") depth++;
    else if (catSrc[i] === "]") depth--;
    i++;
  }
  // i now points after closing ]
  const before = catSrc.slice(0, startIdx);
  const after = catSrc.slice(i);
  catSrc = before + "\n" + newNomineesBlock + "\n        " + after;
}

if (DRY_RUN) {
  console.log("=== DRY RUN (no files written) ===");
  console.log(`New nominees to add: ${newNominees.length}`);
  console.log(newNominees);
  console.log("\nRun with --apply to write changes.");
  process.exit(0);
}

// backup
fs.copyFileSync(NOM_PATH, NOM_PATH + ".bak");
fs.copyFileSync(CAT_PATH, CAT_PATH + ".bak");
fs.writeFileSync(NOM_PATH, nomSrc, "utf8");
fs.writeFileSync(CAT_PATH, catSrc, "utf8");
console.log("Done. Backups saved as .bak");
