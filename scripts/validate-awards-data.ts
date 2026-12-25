// One-off integrity check for the awards data after the draft merge.
import { CATEGORIES, HISTORICAL_CATEGORIES_NAMES } from "../src/awards/Categories";
import { NOMINEES } from "../src/awards/Nominees";
import { AWARDS_CATEGORY_NAMES } from "../src/data/awards-category-names";
import { AWARDS_VOTES_RESULT } from "../src/data/awards-winners";
import { AWARDS_2026_DRAFT } from "../src/data/awards-2026-draft";

const problems: string[] = [];
const usernames = new Set(Object.values(NOMINEES).map((n) => n.username));

// 1. Every live nominee id resolves to a NOMINEES username.
for (const cat of CATEGORIES) {
  if (cat.nominees.length === 0) problems.push(`empty category: ${cat.id}`);
  for (const nom of cat.nominees) {
    if (!usernames.has(nom.id)) problems.push(`${cat.id}: nominee id not in NOMINEES: ${nom.id}`);
  }
}

// 2. Draft parity: same categories, same order, same nominee slugs.
if (CATEGORIES.length !== AWARDS_2026_DRAFT.length) {
  problems.push(`CATEGORIES length ${CATEGORIES.length} != draft ${AWARDS_2026_DRAFT.length}`);
}
CATEGORIES.forEach((cat, i) => {
  const d = AWARDS_2026_DRAFT[i];
  if (!d || d.categoryId !== cat.id) problems.push(`order mismatch at ${i}: ${cat.id} vs ${d?.categoryId}`);
  const draftSlugs = (d?.nominees ?? []).map((n) => n.slug);
  const liveIds = cat.nominees.map((n) => n.id);
  if (JSON.stringify(draftSlugs) !== JSON.stringify(liveIds)) {
    problems.push(`${cat.id}: nominees differ from draft`);
  }
});

// 3. Events category flag preserved.
if (!CATEGORIES.find((c) => c.id === "mejor-evento")?.isEventsCategory) {
  problems.push("mejor-evento lost isEventsCategory");
}

// 4. Every winners-data category id has a display name somewhere.
for (const year of Object.keys(AWARDS_VOTES_RESULT)) {
  for (const catId of Object.keys(AWARDS_VOTES_RESULT[Number(year)])) {
    const named = CATEGORIES.find((c) => c.id === catId)?.name
      || AWARDS_CATEGORY_NAMES[catId]
      || HISTORICAL_CATEGORIES_NAMES[catId];
    if (!named) problems.push(`${year}: no display name for winners category ${catId}`);
  }
}

// 5. Duplicate keys in the names maps would break TS object literals.
for (const [label, src] of [["names", AWARDS_CATEGORY_NAMES], ["historical", HISTORICAL_CATEGORIES_NAMES]] as const) {
  if (new Set(Object.keys(src)).size !== Object.keys(src).length) problems.push(`${label} map has duplicate keys`);
}

if (problems.length) {
  console.error("FAIL:");
  for (const p of problems) console.error(" - " + p);
  process.exit(1);
}
console.log(`OK: ${CATEGORIES.length} categories, ${Object.keys(NOMINEES).length} nominees, all cross-references valid.`);
