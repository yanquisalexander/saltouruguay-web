// CLI admin de Mascota Saltana para probar estados sin esperar el decay perezoso.
//
// Uso (pregunta el username si no se pasa por argumento):
//   pnpm pet:info     -- alexitoo_uy
//   pnpm pet:hospital -- alexitoo_uy [--yes] [--minutes=120] [--reason="..."]
//   pnpm pet:heal     -- alexitoo_uy [--yes]
//   pnpm pet:kill     -- alexitoo_uy [--yes]
//   pnpm pet hospital alexitoo_uy --yes
//
// `kill` marca el fallecimiento (PetService.markPetAsDead): la fila queda como
// memorial "pasó a mejor vida" en /comunidad/mascota, y desde ahí el botón de
// adopción entierra el memorial (deletePet) y abre la adopción. `heal` revierte
// la muerte y la internación.
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { eq, ilike, sql } from "drizzle-orm";
import { client as db } from "../src/db/client";
import { PetsTable, UsersTable } from "../src/db/schema";
import { PetService } from "../src/services/pet";
import {
  HOSPITAL_RECOVERY_HOURS,
  computeLevelFromTotalXp,
} from "../src/consts/petProgression";

type Command = "hospital" | "kill" | "heal" | "info";

const COMMANDS: Command[] = ["hospital", "kill", "heal", "info"];

interface Options {
  command: Command | null;
  username?: string;
  minutes?: number;
  reason?: string;
  yes: boolean;
  dryRun: boolean;
  help: boolean;
}

function printHelp() {
  console.log(`
Mascota Saltana — CLI admin

Comandos:
  hospital   Internar al Blob en el Hospital Saltano (stats en 0, recuperación en primer plano)
  kill       Marcar al Blob como fallecido: memorial "pasó a mejor vida" (desde ahí se adopta uno nuevo)
  heal       Alta inmediata, stats al 100% y revive si había fallecido
  info       Ver usuario y mascota sin modificar nada (solo lectura)

Uso:
  pnpm pet:hospital -- alexitoo_uy
  pnpm pet:kill -- alexitoo_uy --yes
  pnpm pet:hospital alexitoo_uy --minutes=0   (0 = listo para el alta gratuita)
  pnpm pet hospital alexitoo_uy --dry-run

Opciones:
  --minutes=N     Minutos de recuperación (hospital, default ${HOSPITAL_RECOVERY_HOURS * 60})
  --reason="..."  Motivo de internación o de fallecimiento (máx. 64 caracteres)
  --yes, -y       Saltear la confirmación interactiva
  --dry-run       Mostrar qué haría, sin tocar la BD
  --help, -h      Esta ayuda

El username también se puede pasar como id:123. Sin argumento y con terminal
interactiva, el CLI lo pregunta.
`);
}

function parseArgs(argv: string[]): Options {
  const opts: Options = { command: null, yes: false, dryRun: false, help: false };
  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--") continue;
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--yes" || arg === "-y") opts.yes = true;
    else if (arg === "--dry-run") opts.dryRun = true;
    else if (arg.startsWith("--minutes=")) opts.minutes = Number(arg.slice("--minutes=".length));
    else if (arg === "--minutes") opts.minutes = Number(argv[++i]);
    else if (arg.startsWith("--reason=")) opts.reason = arg.slice("--reason=".length);
    else if (arg === "--reason") opts.reason = argv[++i];
    else if (arg.startsWith("--username=")) opts.username = arg.slice("--username=".length);
    else if (arg === "--username" || arg === "--user") opts.username = argv[++i];
    else if (arg.startsWith("-")) throw new Error(`Opción desconocida: ${arg}. Usá --help.`);
    else positionals.push(arg);
  }

  for (const pos of positionals) {
    if (!opts.command && (COMMANDS as string[]).includes(pos)) {
      opts.command = pos as Command;
    } else if (!opts.username) {
      opts.username = pos;
    } else {
      throw new Error(`Argumento extra inesperado: ${pos}`);
    }
  }

  if (opts.minutes !== undefined && (!Number.isInteger(opts.minutes) || opts.minutes < 0)) {
    throw new Error("--minutes debe ser un entero >= 0.");
  }
  return opts;
}

type UserRow = typeof UsersTable.$inferSelect;
type PetRow = typeof PetsTable.$inferSelect;

function describeUser(user: UserRow): string {
  return `id=${user.id} username="${user.username}" displayName="${user.displayName}"`;
}

async function findUsers(input: string): Promise<UserRow[]> {
  const clean = input.trim().replace(/^@/, "");
  if (!clean) throw new Error("El username está vacío.");

  const idMatch = clean.match(/^(?:id:)?#?(\d+)$/);
  if (clean.startsWith("id:") || clean.startsWith("#")) {
    if (!idMatch) throw new Error(`ID inválido: ${input}`);
    const byId = await db.query.UsersTable.findFirst({
      where: eq(UsersTable.id, Number(idMatch[1])),
    });
    return byId ? [byId] : [];
  }

  // Exacto e insensible a mayúsculas sobre username; fallback a displayName.
  const byUsername = await db.query.UsersTable.findMany({
    where: ilike(UsersTable.username, clean),
  });
  if (byUsername.length > 0) return byUsername;

  return db.query.UsersTable.findMany({
    where: ilike(UsersTable.displayName, clean),
  });
}

async function ask(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}

async function confirm(message: string, opts: Options): Promise<boolean> {
  if (opts.yes || opts.dryRun) return true;
  if (!process.stdin.isTTY) {
    throw new Error("Sin terminal interactiva: pasá --yes para confirmar la operación.");
  }
  const answer = await ask(`${message} [y/N] `);
  return ["y", "yes", "s", "si", "sí"].includes(answer.toLowerCase());
}

function printPet(pet: PetRow) {
  const level = computeLevelFromTotalXp(pet.xp ?? 0);
  const calc = PetService.calculateCurrentStats(
    {
      hunger: pet.hunger,
      energy: pet.energy,
      hygiene: pet.hygiene,
      happiness: pet.happiness,
    },
    pet.lastInteraction,
    pet.sleepingSince,
  );
  console.log(`  Mascota: "${pet.name}" (id=${pet.id}) nivel ${level.level} xp=${pet.xp} racha=${pet.careStreak}`);
  console.log(`    stats guardadas: hambre=${pet.hunger} energía=${pet.energy} higiene=${pet.hygiene} ánimo=${pet.happiness}`);
  console.log(`    stats calculadas ahora: hambre=${calc.hunger} energía=${calc.energy} higiene=${calc.hygiene} ánimo=${calc.happiness}`);
  console.log(`    durmiendo: ${pet.sleepingSince ? pet.sleepingSince.toISOString() : "no"}`);
  if (pet.diedAt) {
    console.log(
      `    PASÓ A MEJOR VIDA el ${pet.diedAt.toISOString()} motivo="${pet.deathReason ?? "?"} "`
    );
  }
  if (pet.hospitalizedAt) {
    console.log(
      `    HOSPITAL: internado ${pet.hospitalizedAt.toISOString()} hasta ${pet.hospitalRecoveryEndsAt?.toISOString() ?? "?"} motivo="${pet.hospitalReason ?? "?"} "` +
        `(${pet.hospitalRecoveryEndsAt && Date.now() >= pet.hospitalRecoveryEndsAt.getTime() ? "listo para alta gratuita" : "todavía en reposo"})`,
    );
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.help || !opts.command) {
    printHelp();
    process.exit(opts.help ? 0 : 1);
  }

  let username = opts.username;
  if (!username) {
    if (!process.stdin.isTTY) {
      throw new Error("Falta el username objetivo. Pasalo así: pnpm pet:hospital -- alexitoo_uy");
    }
    username = await ask("Username objetivo (ej. alexitoo_uy): ");
  }

  const users = await findUsers(username);
  if (users.length === 0) throw new Error(`No se encontró ningún usuario para "${username}".`);
  if (users.length > 1) {
    throw new Error(
      `Hay ${users.length} usuarios que coinciden con "${username}":\n` +
        users.map((u) => `  - ${describeUser(u)}`).join("\n") +
        `\nReintentá con el id, ej.: pnpm pet:${opts.command} -- id:${users[0].id}`,
    );
  }

  const user = users[0];
  console.log(`Usuario: ${describeUser(user)}`);

  const pet = await db.query.PetsTable.findFirst({
    where: eq(PetsTable.ownerId, user.id),
  });

  if (!pet) {
    console.log("  Este usuario no tiene mascota adoptada.");
    if (opts.command === "info") process.exit(0);
    throw new Error("Sin mascota no hay nada que internar/curar/eliminar. Que la adopte primero en /comunidad/mascota.");
  }

  printPet(pet);

  if (opts.command === "info") process.exit(0);

  const now = new Date();

  if (opts.command === "hospital") {
    if (pet.diedAt) {
      throw new Error(`"${pet.name}" ya pasó a mejor vida. Usá pet:heal para revivirlo o pet:info para ver el memorial.`);
    }
    const minutes = opts.minutes ?? HOSPITAL_RECOVERY_HOURS * 60;
    const endsAt = new Date(now.getTime() + minutes * 60 * 1000);
    const reason = (opts.reason?.trim() || "Desnutrición severa").slice(0, 64);
    console.log(`\nPlan: internar a "${pet.name}" en el Hospital Saltano.`);
    console.log(`  stats -> 0/0/0/0, sin dormir, racha=0, motivo="${reason}"`);
    console.log(`  recuperación hasta ${endsAt.toISOString()} (${minutes} min${minutes === 0 ? ", listo para alta gratuita" : ""})`);
    if (opts.dryRun) return console.log("\n[dry-run] No se tocó la BD.");

    if (!(await confirm("¿Internarlo ahora?", opts))) return console.log("Cancelado, no se tocó nada.");

    await db
      .update(PetsTable)
      .set({
        hunger: 0,
        energy: 0,
        hygiene: 0,
        happiness: 0,
        sleepingSince: null,
        hospitalizedAt: now,
        hospitalRecoveryEndsAt: endsAt,
        hospitalReason: reason,
        careStreak: 0,
        lastInteraction: sql`current_timestamp`,
        updatedAt: sql`current_timestamp`,
      })
      .where(eq(PetsTable.ownerId, user.id));

    console.log(`\nOK: "${pet.name}" quedó internado. Recargá /comunidad/mascota para ver el panel del Hospital (con --minutes=0 probás el alta gratuita).`);
    return;
  }

  if (opts.command === "heal") {
    console.log(
      `\nPlan: dar de alta a "${pet.name}" y ponerle los stats al 100%.` +
        (pet.diedAt ? "\n  Ojo: está fallecido, esto lo revive (borra died_at)." : "")
    );
    if (opts.dryRun) return console.log("\n[dry-run] No se tocó la BD.");

    if (!(await confirm("¿Curarlo ahora?", opts))) return console.log("Cancelado, no se tocó nada.");

    await db
      .update(PetsTable)
      .set({
        hunger: 100,
        energy: 100,
        hygiene: 100,
        happiness: 100,
        sleepingSince: null,
        hospitalizedAt: null,
        hospitalRecoveryEndsAt: null,
        hospitalReason: null,
        diedAt: null,
        deathReason: null,
        lastInteraction: sql`current_timestamp`,
        updatedAt: sql`current_timestamp`,
      })
      .where(eq(PetsTable.ownerId, user.id));

    console.log(`\nOK: "${pet.name}" volvió sano y con los stats llenos.`);
    return;
  }

  // kill
  if (pet.diedAt) {
    console.log(`\n"${pet.name}" ya pasó a mejor vida (memorial activo). Nada que matar.`);
    return;
  }

  const deathReason = opts.reason?.trim() || "Pasó a mejor vida";
  console.log(`\nPlan: marcar a "${pet.name}" como fallecido (pasó a mejor vida).`);
  console.log(`  stats -> 0, sale del hospital/sueño, died_at=ahora, motivo="${deathReason.slice(0, 64)}"`);
  console.log("  En /comunidad/mascota se verá el memorial; desde ahí se adopta un Blob nuevo. El inventario se conserva.");
  if (opts.dryRun) return console.log("\n[dry-run] No se tocó la BD.");

  if (!(await confirm("¿Marcarlo como fallecido ahora?", opts))) {
    return console.log("Cancelado, no se tocó nada.");
  }

  await PetService.markPetAsDead(user.id, deathReason);

  console.log(`\nOK: "${pet.name}" pasó a mejor vida. Recargá /comunidad/mascota para ver el memorial.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(`\nError: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  });
