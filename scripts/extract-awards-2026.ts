import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SHEET_ID = "1wXzCBQK81gkBmcXP9Jw7CxKghERn8uNaUi7cuk0JEIY";
const SHEET_NAME = "Ternas 2026";
const CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(SHEET_NAME)}`;

const ROOT = process.cwd();
const DRAFT_PATH = path.join(ROOT, "src/data/awards-2026-draft.ts");
const IMG_DIR = path.join(ROOT, "public/images/nominees");

import { NOMINEES } from "../src/awards/Nominees";

// build lookup: lowercase slug -> displayName
const EXISTING_DISPLAY: Record<string, string> = {};
for (const key of Object.keys(NOMINEES)) {
  const n = (NOMINEES as any)[key];
  EXISTING_DISPLAY[key.toLowerCase()] = n.displayName;
}

const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const WITH_AVATARS = args.includes("--avatars");

const CATEGORY_SLUG_MAP: Record<string, string> = {
  "Más generoso": "mas-generoso",
  "Más censurado": "mas-censurado",
  "Más activo": "mas-activos",
  "Streamer destacado": "streamer-destacado",
  "Mejor moderador": "mejor-moderador",
  "Más divertido": "mas-divertido",
  "Más creativo": "mas-creativo",
  "Más fachero": "mas-fachero",
  "Más compañero": "mas-companero",
  "Más tryhard": "mas-tryhard",
  "Más querido": "mas-querido",
  "Joven promesa": "joven-promesa",
  "Más apasionado": "mas-apasionado",
  "Mejor evento": "mejor-evento",
  "RECONOCIMIENTOS": "reconocimientos",
};

function slugifyCategory(name: string): string {
  return CATEGORY_SLUG_MAP[name] || name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function slugifyNominee(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[()]/g, "");
}

// Minimal CSV parser
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ",") { cur.push(field); field = ""; }
      else if (ch === "\n") { cur.push(field); rows.push(cur); cur = []; field = ""; }
      else if (ch === "\r") { /* skip */ }
      else field += ch;
    }
  }
  if (field !== "" || cur.length) { cur.push(field); rows.push(cur); }
  return rows;
}

async function fetchCsv(): Promise<string[][]> {
  const res = await fetch(CSV_URL);
  if (!res.ok) throw new Error(`CSV fetch failed: ${res.status}`);
  const text = await res.text();
  return parseCsv(text);
}

interface Nominee { slug: string; displayName: string; twitchSkipped?: boolean; }
interface CategoryDraft { categoryId: string; categoryName: string; isNew: boolean; nominees: Nominee[]; }

async function getTwitchToken(): Promise<string> {
  const id = process.env.TWITCH_CLIENT_ID;
  const secret = process.env.TWITCH_CLIENT_SECRET;
  if (!id || !secret) throw new Error("Missing TWITCH_CLIENT_ID/SECRET");
  const res = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `client_id=${id}&client_secret=${secret}&grant_type=client_credentials`,
  });
  const data = await res.json();
  return data.access_token;
}

async function fetchTwitchUsers(usernames: string[]): Promise<Map<string, string>> {
  const token = await getTwitchToken();
  const id = process.env.TWITCH_CLIENT_ID!;
  const map = new Map<string, string>();
  // batch up to 100
  for (let i = 0; i < usernames.length; i += 100) {
    const batch = usernames.slice(i, i + 100);
    const qs = batch.map((u) => `login=${encodeURIComponent(u)}`).join("&");
    const res = await fetch(`https://api.twitch.tv/helix/users?${qs}`, {
      headers: { "Client-Id": id, Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    for (const u of data.data || []) {
      map.set(u.login.toLowerCase(), u.profile_image_url);
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return map;
}

async function downloadAvatar(slug: string, url: string): Promise<boolean> {
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.mkdir(IMG_DIR, { recursive: true });
    await sharp(buf).resize(256, 256).webp({ quality: 80 }).toFile(path.join(IMG_DIR, `${slug}.webp`));
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const rows = await fetchCsv();
  // find header row
  let headerIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].some((c) => c.trim().toUpperCase() === "CATEGORÍA")) { headerIdx = i; break; }
  }
  if (headerIdx === -1) throw new Error("Header not found");

  const knownCategories = new Set([
    "mas-generoso","mas-censurado","mas-activos","streamer-destacado","mejor-moderador",
    "mas-alegre-del-chat","mas-creativo","mas-fachero","mas-companero","mas-tryhard",
    "mas-querido","joven-promesa","mas-dispuesto","mejor-evento","mas-hater","mas-suertudo",
    "mas-fieles","mas-divertido","mas-apasionado","reconocimientos",
  ]);

  const drafts: CategoryDraft[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    const catName = (row[1] || "").trim();
    if (!catName) continue;
    // skip non-category rows
    if (catName.toLowerCase() === "reconocimientos") {
      // handle as special category
    }
    const desc = (row[2] || "").trim();
    const nomineesRaw = row.slice(3, 11).map((c) => c.trim()).filter(Boolean);
    if (nomineesRaw.length === 0 && !catName) continue;

    const catSlug = slugifyCategory(catName);
    const isNew = !knownCategories.has(catSlug) || catSlug === "reconocimientos";

const nominees: Nominee[] = nomineesRaw.map((n) => {
  const slug = slugifyNominee(n);
  const displayName = EXISTING_DISPLAY[slug] || n;
  return { slug, displayName };
});

    drafts.push({ categoryId: catSlug, categoryName: catName, isNew, nominees });
  }

  // Avatar processing
  if (WITH_AVATARS) {
    const allSlugs = drafts.flatMap((d) => d.nominees.map((n) => n.slug));
    const unique = [...new Set(allSlugs)];
    // only twitch for usernames (skip events: mejor-evento nominees are events, not users)
    const eventCat = drafts.find((d) => d.categoryId === "mejor-evento");
    const eventSlugs = new Set(eventCat?.nominees.map((n) => n.slug) || []);
    const twitchTargets = unique.filter((s) => !eventSlugs.has(s));
    console.log(`Fetching Twitch data for ${twitchTargets.length} users...`);
    const twitchMap = await fetchTwitchUsers(twitchTargets);
    for (const d of drafts) {
      for (const n of d.nominees) {
        if (eventSlugs.has(n.slug)) { n.twitchSkipped = true; continue; }
        const url = twitchMap.get(n.slug);
        if (!url) { n.twitchSkipped = true; continue; }
        const ok = await downloadAvatar(n.slug, url);
        if (!ok) n.twitchSkipped = true;
      }
    }
  }

  // Print summary
  console.log("\n=== SUMMARY ===");
  for (const d of drafts) {
    console.log(`\n[${d.isNew ? "NEW" : "existing"}] ${d.categoryName} (${d.categoryId}) — ${d.nominees.length} nominados`);
    for (const n of d.nominees) {
      console.log(`   - ${n.displayName} -> ${n.slug}${n.twitchSkipped ? " [TWITCH SKIPPED]" : ""}`);
    }
  }

  if (DRY_RUN) {
    console.log("\n(dry-run: no file written)");
    return;
  }

  // Write draft file
  const lines: string[] = [];
  lines.push("// AUTO-GENERATED DRAFT — review manually before merging into Categories/awards-winners.");
  lines.push("// Source: Google Sheet 'Ternas 2026'");
  lines.push("");
  lines.push("export interface DraftNominee { slug: string; displayName: string; twitchSkipped?: boolean; }");
  lines.push("export interface DraftCategory { categoryId: string; categoryName: string; isNew: boolean; nominees: DraftNominee[]; }");
  lines.push("");
  lines.push("export const AWARDS_2026_DRAFT: DraftCategory[] = [");
  for (const d of drafts) {
    lines.push("  {");
    lines.push(`    categoryId: ${JSON.stringify(d.categoryId)},`);
    lines.push(`    categoryName: ${JSON.stringify(d.categoryName)},`);
    lines.push(`    isNew: ${d.isNew},`);
    lines.push("    nominees: [");
    for (const n of d.nominees) {
      const extra = n.twitchSkipped ? ", twitchSkipped: true" : "";
      lines.push(`      { slug: ${JSON.stringify(n.slug)}, displayName: ${JSON.stringify(n.displayName)}${extra} },`);
    }
    lines.push("    ],");
    lines.push("  },");
  }
  lines.push("];");
  lines.push("");
  await fs.writeFile(DRAFT_PATH, lines.join("\n"), "utf8");
  console.log(`\nWritten: ${DRAFT_PATH}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
