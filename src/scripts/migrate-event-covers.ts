import "dotenv/config";
import { asc, eq, isNotNull } from "drizzle-orm";
import { client } from "../db/client";
import { EventsTable } from "../db/schema";
import { isEventCoverDataUri, uploadEventCover } from "../services/event-storage";

/**
 * Sube a R2 las portadas de eventos que todavía están guardadas como data URI
 * base64 en la BD, y reemplaza el valor por la URL pública del CDN.
 *
 * Uso:
 *   pnpm tsx src/scripts/migrate-event-covers.ts --dry-run
 *   pnpm tsx src/scripts/migrate-event-covers.ts
 */
async function main() {
    const dryRun = process.argv.includes("--dry-run");

    const allEvents = await client
        .select({ id: EventsTable.id, name: EventsTable.name, cover: EventsTable.cover })
        .from(EventsTable)
        .where(isNotNull(EventsTable.cover))
        .orderBy(asc(EventsTable.id));

    const legacyEvents = allEvents.filter((event) => isEventCoverDataUri(event.cover));

    console.log(`${legacyEvents.length} evento(s) con portada base64 de ${allEvents.length} con portada.`);
    if (dryRun) console.log("Modo dry-run: no se sube ni se modifica nada.");

    let migrated = 0;
    let failed = 0;

    for (const event of legacyEvents) {
        try {
            if (dryRun) {
                console.log(`[dry-run] ${event.id} - ${event.name} (${event.cover!.length} chars)`);
                continue;
            }

            const uploaded = await uploadEventCover(event.cover!);
            await client
                .update(EventsTable)
                .set({ cover: uploaded.url })
                .where(eq(EventsTable.id, event.id));

            migrated++;
            console.log(`[ok] ${event.id} - ${event.name} -> ${uploaded.url}`);
        } catch (error) {
            failed++;
            console.error(`[error] ${event.id} - ${event.name}:`, error);
        }
    }

    console.log(`Finalizado. Migrados: ${migrated}. Fallidos: ${failed}.`);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
