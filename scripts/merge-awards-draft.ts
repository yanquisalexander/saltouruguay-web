// Merge script: applies src/data/awards-2026-draft.ts into the live awards data.
//
// What it owns and regenerates deterministically:
//   - src/awards/Nominees.ts        (registry: keeps existing entries, adds missing ones,
//                                    normalizes reused entries so username === draft slug)
//   - src/awards/Categories.ts      (CATEGORIES is regenerated from the draft: current
//                                    edition categories only; clips on nominees are
//                                    preserved; HISTORICAL_CATEGORIES_NAMES is merged,
//                                    never shrunk)
//   - src/data/awards-category-names.ts (AWARDS_CATEGORY_NAMES regenerated from the
//                                    union of historical + draft category names)
//
// Usage:
//   npx tsx scripts/merge-awards-draft.ts           # dry run: prints a report, writes nothing
//   npx tsx scripts/merge-awards-draft.ts --apply   # writes the files (with .bak backups)
//
// Validation runs in both modes: every CATEGORIES nominee id must resolve to a
// NOMINEES username, and every draft category must appear exactly once.
import fs from "node:fs";
import path from "node:path";
import { AWARDS_2026_DRAFT } from "../src/data/awards-2026-draft";

const ROOT = process.cwd();
const CAT_PATH = path.join(ROOT, "src/awards/Categories.ts");
const NOM_PATH = path.join(ROOT, "src/awards/Nominees.ts");
const NAMES_PATH = path.join(ROOT, "src/data/awards-category-names.ts");

const APPLY = process.argv.includes("--apply");

// Seed of historical category display names. The merge unions these with whatever
// the current files contain, so regenerating never loses purely historical ids
// (e.g. mas-fieles, which only exists in past winners data).
const HISTORICAL_NAME_SEED: Record<string, string> = {
  "mas-generoso": "Más generoso",
  "mas-censurado": "Más censurado",
  "mas-activos": "Más activos",
  "mas-alegre-del-chat": "Más alegre del chat",
  "mas-creativo": "Más creativo",
  "mas-fachero": "Más fachero",
  "mas-companero": "Más compañero",
  "mas-querido": "Más querido",
  "mas-tryhard": "Más Tryhard",
  "mas-dispuesto": "Más dispuesto",
  "mas-hater": "Más hater",
  "mas-suertudo": "Más suertudo",
  "mas-fieles": "Más fieles",
  "mas-divertido": "Más divertido",
  "mas-apasionado": "Más apasionado",
  "joven-promesa": "Joven promesa",
  "streamer-destacado": "Streamer destacado",
  "mejor-moderador": "Mejor moderador",
  "mejor-evento": "Mejor evento",
  "reconocimientos": "Reconocimientos",
};

// Sheet names sometimes arrive fully uppercased ("RECONOCIMIENTOS").
function normalizeCategoryName(name: string): string {
  if (name.length > 3 && name === name.toUpperCase()) {
    return name[0] + name.slice(1).toLowerCase();
  }
  return name;
}

interface NomineeEntry {
  key: string;
  username: string;
  displayName: string;
}

// ---------------------------------------------------------------------------
// Parsing helpers
// ---------------------------------------------------------------------------

function parseNominees(src: string): NomineeEntry[] {
  const entries: NomineeEntry[] = [];
  const blockRe = /("(?:[^"\\]|\\.)*"|[A-Za-z_$][\w$]*)\s*:\s*\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = blockRe.exec(src))) {
    let key = m[1];
    if (key.startsWith('"')) key = JSON.parse(key);
    const body = m[2];
    const username = /username\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(body)?.[1];
    const displayName = /displayName\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(body)?.[1];
    if (username === undefined || displayName === undefined) continue;
    entries.push({ key, username, displayName });
  }
  return entries;
}

function parseHistoricalNames(src: string): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const re = /"([^"]+)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) out.push([m[1], m[2]]);
  return out;
}

interface ExistingCategoryInfo {
  name: string;
  isEventsCategory: boolean;
  isInternal: boolean;
  clips: Record<string, string>; // lowercase nominee id -> clip
}

function parseExistingCategories(src: string, keyToUsername: Map<string, string>): Map<string, ExistingCategoryInfo> {
  const map = new Map<string, ExistingCategoryInfo>();
  const catRe = /id\s*:\s*"([^"]+)"([\s\S]*?)(?=\n    \{|\n\];|$)/g;
  let m: RegExpExecArray | null;
  while ((m = catRe.exec(src))) {
    const body = m[2];
    const name = /name\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(body)?.[1] ?? "";
    const isEventsCategory = /isEventsCategory\s*:\s*true/.test(body);
    const isInternal = /isInternal\s*:\s*true/.test(body);
    const clips: Record<string, string> = {};
    const nomRe = /id\s*:\s*NOMINEES\[\s*"((?:[^"\\]|\\.)*)"\s*\]\.username(?:\s*,\s*clip\s*:\s*"([^"]+)")?/g;
    let c: RegExpExecArray | null;
    while ((c = nomRe.exec(body))) {
      const username = keyToUsername.get(c[1]) ?? c[1];
      if (c[2]) clips[username.toLowerCase()] = c[2];
    }
    map.set(m[1], { name, isEventsCategory, isInternal, clips });
  }
  return map;
}

// ---------------------------------------------------------------------------
// Emission helpers
// ---------------------------------------------------------------------------

function emitKey(key: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);
}

function tsStr(value: string): string {
  return JSON.stringify(value);
}

// ---------------------------------------------------------------------------
// Build target state
// ---------------------------------------------------------------------------

const nomSrc = fs.readFileSync(NOM_PATH, "utf8");
const catSrc = fs.readFileSync(CAT_PATH, "utf8");
const namesSrc = fs.readFileSync(NAMES_PATH, "utf8");

const nominees = parseNominees(nomSrc);
const keyToUsername = new Map(nominees.map((n) => [n.key, n.username]));
const existingCategories = parseExistingCategories(catSrc, keyToUsername);
const historicalNames = new Map<string, string>([
  ...Object.entries(HISTORICAL_NAME_SEED),
  ...parseHistoricalNames(namesSrc),
  ...parseHistoricalNames(catSrc),
]);

const byUsernameLower = new Map<string, number>();
nominees.forEach((n, i) => byUsernameLower.set(n.username.toLowerCase(), i));

let addedNominees = 0;
let normalizedNominees = 0;

for (const cat of AWARDS_2026_DRAFT) {
  for (const n of cat.nominees) {
    const slug = n.slug;
    const existingIdx = byUsernameLower.get(slug.toLowerCase());
    if (existingIdx === undefined) {
      nominees.push({ key: slug, username: slug, displayName: n.displayName });
      byUsernameLower.set(slug.toLowerCase(), nominees.length - 1);
      addedNominees++;
    } else {
      const entry = nominees[existingIdx];
      // Reuse the entry (keeps its curated displayName) but normalize the id so
      // nominee ids, avatar filenames and vote rows all use the draft slug.
      if (entry.key !== slug || entry.username !== slug) {
        entry.key = slug;
        entry.username = slug;
        normalizedNominees++;
      }
    }
    historicalNames.set(cat.categoryId, normalizeCategoryName(cat.categoryName));
  }
}

// ---------------------------------------------------------------------------
// Emit files
// ---------------------------------------------------------------------------

function nomineesFileSource(): string {
  const chunks = nominees.map(
    (n) =>
      `    ${emitKey(n.key)}: {\n        username: ${tsStr(n.username)},\n        displayName: ${tsStr(n.displayName)}\n    },`
  );
  return `export const NOMINEES = {\n${chunks.join("\n")}\n};\n`;
}

function categoriesFileSource(): string {
  const nameLines = [...historicalNames.entries()]
    .map(([id, name]) => `    ${tsStr(id)}: ${tsStr(name)},`)
    .join("\n");

  const catBlocks = AWARDS_2026_DRAFT.map((cat) => {
    const existing = existingCategories.get(cat.categoryId);
    const nomineeLines = cat.nominees.map((n) => {
      const entry = nominees[byUsernameLower.get(n.slug.toLowerCase())!];
      const clip = existing?.clips[n.slug.toLowerCase()];
      const clipPart = clip ? `, clip: ${tsStr(clip)}` : "";
      return `            { id: NOMINEES[${tsStr(entry.key)}].username${clipPart} },`;
    });
    const eventsLine = (existing?.isEventsCategory ?? cat.categoryId === "mejor-evento")
      ? `        isEventsCategory: true,\n`
      : "";
    const internalLine = (cat.isInternal ?? existing?.isInternal)
      ? `        isInternal: true,\n`
      : "";
    return (
      `    {\n` +
      `        id: ${tsStr(cat.categoryId)},\n` +
      `        name: ${tsStr(normalizeCategoryName(cat.categoryName))},\n` +
      eventsLine +
      internalLine +
      `        nominees: [\n${nomineeLines.join("\n")}\n        ]\n` +
      `    },`
    );
  });

  return (
    `import type { Category } from "@/types/Awards";\n` +
    `import { NOMINEES } from "./Nominees";\n\n` +
    `export const HISTORICAL_CATEGORIES_NAMES: Record<string, string> = {\n${nameLines}\n};\n\n` +
    `export const CATEGORIES: Category[] = [\n${catBlocks.join("\n")}\n];\n\n` +
    `/** Categorías públicas: las únicas votables y mostrables fuera del admin. */\n` +
    `export const PUBLIC_CATEGORIES: Category[] = CATEGORIES.filter((c) => !c.isInternal);\n\n` +
    `export const isInternalCategory = (categoryId: string): boolean =>\n` +
    `    CATEGORIES.some((c) => c.id === categoryId && c.isInternal);\n`
  );
}

function categoryNamesFileSource(): string {
  const lines = [...historicalNames.entries()]
    .map(([id, name]) => `    ${tsStr(id)}: ${tsStr(name)},`)
    .join("\n");
  return (
    `// Naming mapping for award category slugs -> display names with accents.\n` +
    `// Source of truth for rendering category names in the Hall of Fame.\n` +
    `// Generated by scripts/merge-awards-draft.ts — edit the draft/sheet, not this file.\n` +
    `export const AWARDS_CATEGORY_NAMES: Record<string, string> = {\n${lines}\n};\n`
  );
}

// ---------------------------------------------------------------------------
// Validation (runs against the emitted sources, dry-run or not)
// ---------------------------------------------------------------------------

function validate(nomFile: string, catFile: string): string[] {
  const problems: string[] = [];
  const parsedNominees = parseNominees(nomFile);
  const usernameSet = new Set(parsedNominees.map((n) => n.username.toLowerCase()));
  const keySet = new Set(parsedNominees.map((n) => n.key));

  const draftIds = AWARDS_2026_DRAFT.map((c) => c.categoryId);
  for (const id of new Set(draftIds)) {
    const occurrences = (catFile.match(new RegExp(`id\\s*:\\s*${JSON.stringify(id).replace(/"/g, '"')}`, "g")) || []).length;
    if (occurrences !== 1) problems.push(`category ${id} appears ${occurrences} times in Categories.ts (expected 1)`);
  }

  const refRe = /NOMINEES\[\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
  let m: RegExpExecArray | null;
  const missingKeys = new Set<string>();
  while ((m = refRe.exec(catFile))) {
    if (!keySet.has(m[1])) missingKeys.add(m[1]);
  }
  for (const k of missingKeys) problems.push(`Categories.ts references missing NOMINEES key: ${k}`);

  for (const cat of AWARDS_2026_DRAFT) {
    for (const n of cat.nominees) {
      if (!usernameSet.has(n.slug.toLowerCase())) {
        problems.push(`draft nominee ${n.slug} (${cat.categoryId}) has no NOMINEES entry`);
      }
    }
  }

  // Bracket balance sanity for the generated files.
  for (const [label, src] of [["Categories.ts", catFile], ["Nominees.ts", nomFile]] as const) {
    let depth = 0;
    for (const ch of src) {
      if (ch === "{" || ch === "[") depth++;
      if (ch === "}" || ch === "]") depth--;
      if (depth < 0) problems.push(`${label}: unbalanced brackets (closed too early)`);
    }
    if (depth !== 0) problems.push(`${label}: unbalanced brackets (depth ${depth} at EOF)`);
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const nomOut = nomineesFileSource();
const catOut = categoriesFileSource();
const namesOut = categoryNamesFileSource();

console.log("=== SaltoAwards 2026 draft merge ===");
console.log(`Draft categories: ${AWARDS_2026_DRAFT.length}`);
console.log(`New NOMINEES entries: ${addedNominees}`);
console.log(`Reused entries normalized to draft slug: ${normalizedNominees}`);
console.log(`NOMINEES registry size: ${nominees.length}`);
const newCats = AWARDS_2026_DRAFT.filter((c) => !existingCategories.has(c.categoryId));
console.log(`Categories added to CATEGORIES: ${newCats.map((c) => c.categoryId).join(", ") || "(none)"}`);
const removedCats = [...existingCategories.keys()].filter((id) => !AWARDS_2026_DRAFT.some((c) => c.categoryId === id));
console.log(`Categories no longer in this edition (kept in HISTORICAL_CATEGORIES_NAMES): ${removedCats.join(", ") || "(none)"}`);

const problems = validate(nomOut, catOut);
if (problems.length > 0) {
  console.error("\nVALIDATION FAILED — nothing written:");
  for (const p of problems) console.error(` - ${p}`);
  process.exit(1);
}
console.log("\nValidation passed.");

if (!APPLY) {
  console.log("\n(dry-run: no files written — rerun with --apply)");
  process.exit(0);
}

for (const file of [NOM_PATH, CAT_PATH, NAMES_PATH]) {
  fs.copyFileSync(file, file + ".bak");
}
fs.writeFileSync(NOM_PATH, nomOut, "utf8");
fs.writeFileSync(CAT_PATH, catOut, "utf8");
fs.writeFileSync(NAMES_PATH, namesOut, "utf8");
console.log(`\nWritten:\n  ${NOM_PATH}\n  ${CAT_PATH}\n  ${NAMES_PATH}\nBackups saved as .bak`);
