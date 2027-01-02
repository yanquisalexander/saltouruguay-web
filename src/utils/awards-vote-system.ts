import { CATEGORIES, isInternalCategory } from "@/awards/Categories";
import { NOMINEES } from "@/awards/Nominees";
import { client } from "@/db/client";
import { VotesTable } from "@/db/schema";
import cacheService from "@/services/cache";
import type { Session } from "@auth/core/types";
import { z } from "astro/zod";
import { asc, count, eq, sql } from "drizzle-orm";
import { VOTES_CLOSE_TIMESTAMP, VOTES_OPEN_TIMESTAMP } from "@/config";

const MONTHS_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// Ventana de votación vigente (config): rango completo de días, incluidos
// los futuros/vacíos. El último día es el del cierre (exclusivo) en UTC.
export const getVotesEvolutionRange = () => {
    const startDate = new Date(VOTES_OPEN_TIMESTAMP);
    const closeExclusive = new Date(VOTES_CLOSE_TIMESTAMP);

    const toDayString = (d: Date) => d.toISOString().slice(0, 10);
    const startDay = toDayString(startDate);
    const endDay = toDayString(
        new Date(closeExclusive.getTime() - 1) < startDate
            ? startDate
            : new Date(closeExclusive.getTime() - 1)
    );

    const days: string[] = [];
    const labels: string[] = [];
    for (
        let t = Date.parse(`${startDay}T00:00:00Z`);
        t <= Date.parse(`${endDay}T00:00:00Z`);
        t += 86_400_000
    ) {
        const day = new Date(t);
        days.push(toDayString(day));
        labels.push(`${day.getUTCDate()} ${MONTHS_ES[day.getUTCMonth()]}`);
    }

    return { startDate, closeExclusive, days, labels };
};


export const VoteSchema = z.object({
    nomineeId: z.string(),
    categoryId: z.string(),
});

export const VotesSchema = z.record(z.string(), z.array(VoteSchema));

export type Vote = z.infer<typeof VoteSchema>;

export type Votes = z.infer<typeof VotesSchema>;


export const submitVotes = async (votes: Votes, user: Session['user']) => {
    console.log({ votes })
    console.log("Votos enviados")

    // Solo desarrollo local: no persistir votos de prueba en la base real.
    if (import.meta.env.DEV) {
        console.log("[dev] submitVotes omitido: no se escribe en la base")
        return true;
    }




    // Las categorías internas no son votables: se descartan aunque lleguen por API.
    const votableEntries = Object.entries(votes).filter(([categoryId]) => !isInternalCategory(categoryId));
    const rows = votableEntries.flatMap(([categoryId, categoryVotes]) =>
        categoryVotes.map((vote, index) => ({
            nomineeId: vote.nomineeId,
            categoryId,
            userId: user.id,
            ranking: index,
        }))
    );

    if (rows.length === 0) {
        return true;
    }

    try {
        await client.insert(VotesTable).values(rows).onConflictDoNothing().execute();
    } catch (error) {
        console.error(error);
        throw new Error("Error al guardar los votos");
    }

    console.log("Votos guardados")

    return true;
}


export const currentUserVotes = async (userId: number) => {
    const votes = await client.select().from(VotesTable).where(eq(VotesTable.userId, userId))
        .orderBy(VotesTable.ranking, asc(VotesTable.ranking)).execute();

    if (votes.length === 0) {
        return null;
    }
    return votes
}

export const calculateVotes = async () => {
    /* 
    SELECT 
    v.category_id AS categoria_id,
    v.nominee_id AS nominacion_id,
    SUM(
        CASE 
            WHEN v.ranking = 0 THEN 1
            WHEN v.ranking = 1 THEN 0.5
            ELSE 0
        END
    ) AS total_puntos
FROM votes v
GROUP BY v.category_id, v.nominee_id */

    const votes = await client.select({
        categoryId: VotesTable.categoryId,
        nomineeId: VotesTable.nomineeId,
        totalPoints: sql<string>`SUM(
            CASE 
                WHEN ${VotesTable.ranking} = 0 THEN 1
                WHEN ${VotesTable.ranking} = 1 THEN 0.5
                ELSE 0
            END
        )`.as("total_points"),
        count: count().as("votes"),
    }).from(VotesTable).groupBy(VotesTable.categoryId, VotesTable.nomineeId).execute();

    return votes.map((vote) => ({
        ...vote,
        totalPoints: parseFloat(vote.totalPoints),

    }));
}

export const createGroupedVotes = ({ calculatedVotes }: { calculatedVotes: Awaited<ReturnType<typeof calculateVotes>> }) => {
    // Initialize the structure with all categories and their nominees
    const groupedVotes = Object.fromEntries(
        CATEGORIES.map(category => [
            category.id,
            category.nominees.map(({ id: nomineeId }) => ({
                nomineeId,
                displayName: Object.values(NOMINEES).find(n => n.username === nomineeId)?.displayName || "Unknown",
                realTotalPoints: 0,
                roundTotalPoints: 0,
                percentage: 0.0,
                votes: 0,
            })),
        ])
    );

    // Fill the structure with actual data
    for (const vote of calculatedVotes) {
        const { categoryId, nomineeId, totalPoints } = vote;
        console.log({ vote })

        const category = groupedVotes[categoryId];
        if (category) {
            const nominee = category.find(n => n.nomineeId === nomineeId);

            if (nominee) {
                nominee.realTotalPoints = totalPoints;
                nominee.roundTotalPoints = Math.round(totalPoints);
                nominee.votes = vote.count || 0;
            }
        }
    }

    // Calculate percentages per category
    for (const category of CATEGORIES) {
        const nominees = groupedVotes[category.id];
        const totalPoints = nominees.reduce((acc, nominee) => acc + nominee.realTotalPoints, 0);

        for (const nominee of nominees) {
            nominee.percentage = totalPoints === 0
                ? 0
                : parseFloat(((nominee.realTotalPoints / totalPoints) * 100).toFixed(2));
        }
    }

    return groupedVotes;
};


export const getGroupedVotes = async (): Promise<ReturnType<typeof createGroupedVotes>> => {
    const cache = cacheService.create({ ttl: 60 * 60 * 48 /* 48 hours */ });

    let groupedVotes = await cache.get("calculatedVotes");

    if (!groupedVotes) {
        const calculatedVotes = await calculateVotes();
        groupedVotes = createGroupedVotes({ calculatedVotes });

        await cache.set("calculatedVotes", groupedVotes);
    }

    return groupedVotes as ReturnType<typeof createGroupedVotes>;
};


export const getTotalVotes = async () => {
    const result = await client.select({ count: sql<number>`count(*)`.as('count') }).from(VotesTable).execute().catch(() => [{ count: 0 }]);
    const count = result[0]?.count || 0;

    return count;
}