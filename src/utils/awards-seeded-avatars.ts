export interface FloatingNominee {
    username: string;
    displayName: string;
    avatar: string;
}

export type AvatarDepth = "far" | "mid" | "near";

export interface SeededAvatarItem extends FloatingNominee {
    id: string;
    leftPct: number;
    topPct: number;
    sizePx: number;
    depth: AvatarDepth;
    opacity: number;
    rotateDeg: number;
    floatDurationSec: number;
    floatDelaySec: number;
    floatAmpPx: number;
    floatDriftX: number;
    hideOnMobile: boolean;
    /** Used in Act II/III for subtle sequential shimmer */
    twinkleDelaySec: number;
}

/** FNV-1a 32-bit hash for stable cross-browser seeding from a username. */
export function fnv1aHash(input: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}

/** Mulberry32 deterministic PRNG. */
export function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Fisher-Yates shuffle driven by a deterministic PRNG. */
function seededShuffle<T>(items: T[], rand: () => number): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

interface SlotAnchor {
    left: number;
    top: number;
    jitterX: number;
    jitterY: number;
    depth: AvatarDepth;
    hideOnMobile: boolean;
}

/**
 * Hand-balanced theatrical wing anchors framing the center spotlight.
 * Keeps a generous central safe zone free so headlines and the main CTA stay unobstructed.
 */
const WING_SLOTS: SlotAnchor[] = [
    // Left wing (outer to inner)
    { left: 7, top: 20, jitterX: 2.2, jitterY: 3.5, depth: "mid", hideOnMobile: false },
    { left: 14, top: 38, jitterX: 2.5, jitterY: 3.5, depth: "near", hideOnMobile: true },
    { left: 6, top: 56, jitterX: 2.0, jitterY: 4.0, depth: "far", hideOnMobile: true },
    { left: 12, top: 76, jitterX: 2.8, jitterY: 3.5, depth: "mid", hideOnMobile: false },
    { left: 22, top: 22, jitterX: 2.2, jitterY: 3.0, depth: "far", hideOnMobile: true },
    { left: 24, top: 64, jitterX: 2.2, jitterY: 3.0, depth: "far", hideOnMobile: true },
    { left: 20, top: 84, jitterX: 2.5, jitterY: 2.8, depth: "near", hideOnMobile: true },
    { left: 30, top: 14, jitterX: 2.0, jitterY: 2.2, depth: "far", hideOnMobile: true },
    { left: 5, top: 34, jitterX: 1.8, jitterY: 3.0, depth: "far", hideOnMobile: true },

    // Right wing (mirror balance)
    { left: 93, top: 21, jitterX: 2.2, jitterY: 3.5, depth: "mid", hideOnMobile: false },
    { left: 86, top: 39, jitterX: 2.5, jitterY: 3.5, depth: "near", hideOnMobile: true },
    { left: 94, top: 58, jitterX: 2.0, jitterY: 4.0, depth: "far", hideOnMobile: true },
    { left: 88, top: 76, jitterX: 2.8, jitterY: 3.5, depth: "mid", hideOnMobile: false },
    { left: 78, top: 22, jitterX: 2.2, jitterY: 3.0, depth: "far", hideOnMobile: true },
    { left: 76, top: 64, jitterX: 2.2, jitterY: 3.0, depth: "far", hideOnMobile: true },
    { left: 80, top: 84, jitterX: 2.5, jitterY: 2.8, depth: "near", hideOnMobile: true },
    { left: 70, top: 14, jitterX: 2.0, jitterY: 2.2, depth: "far", hideOnMobile: true },
    { left: 95, top: 34, jitterX: 1.8, jitterY: 3.0, depth: "far", hideOnMobile: true },
];

const DEPTH_PRESETS: Record<
    AvatarDepth,
    { minSize: number; maxSize: number; minOp: number; maxOp: number; amp: [number, number] }
> = {
    far: { minSize: 44, maxSize: 56, minOp: 0.28, maxOp: 0.42, amp: [7, 13] },
    mid: { minSize: 58, maxSize: 72, minOp: 0.56, maxOp: 0.72, amp: [10, 16] },
    near: { minSize: 72, maxSize: 88, minOp: 0.8, maxOp: 0.94, amp: [12, 20] },
};

/**
 * Generates a stable, username-seeded constellation of floating nominee avatars.
 */
export function buildSeededAvatarLayout(
    nominees: FloatingNominee[],
    seedKey: string,
    editionTag = "saltoawards-2026"
): SeededAvatarItem[] {
    if (nominees.length === 0) return [];

    const normalizedSeed = `${(seedKey || "saltouruguay").trim().toLowerCase()}::${editionTag}`;
    const rand = mulberry32(fnv1aHash(normalizedSeed));

    const shuffledNominees = seededShuffle(nominees, rand);
    const chosenSlots = seededShuffle(WING_SLOTS, rand).slice(
        0,
        Math.min(WING_SLOTS.length, shuffledNominees.length)
    );

    return chosenSlots.map((slot, index) => {
        const nominee = shuffledNominees[index];
        const preset = DEPTH_PRESETS[slot.depth];

        const leftPct = clamp(slot.left + (rand() * 2 - 1) * slot.jitterX, 4, 96);
        const topPct = clamp(slot.top + (rand() * 2 - 1) * slot.jitterY, 12, 88);
        const sizePx = Math.round(lerp(preset.minSize, preset.maxSize, rand()));
        const opacity = Number(lerp(preset.minOp, preset.maxOp, rand()).toFixed(2));
        const rotateDeg = Number(((rand() * 2 - 1) * 7).toFixed(1));
        const floatDurationSec = Number(lerp(7.5, 13.5, rand()).toFixed(2));
        const floatDelaySec = Number((-rand() * 10).toFixed(2));
        const floatAmpPx = Math.round(lerp(preset.amp[0], preset.amp[1], rand()));
        const floatDriftX = Math.round((rand() * 2 - 1) * 8);
        const twinkleDelaySec = Number((rand() * 3.2).toFixed(2));

        return {
            ...nominee,
            id: `${nominee.username}-${index}`,
            leftPct,
            topPct,
            sizePx,
            depth: slot.depth,
            opacity,
            rotateDeg,
            floatDurationSec,
            floatDelaySec,
            floatAmpPx,
            floatDriftX,
            hideOnMobile: slot.hideOnMobile,
            twinkleDelaySec,
        };
    });
}

/** Deterministic shuffled slice for the Act III spotlight reel. */
export function buildSeededReel(
    nominees: FloatingNominee[],
    seedKey: string,
    maxCount = 24
): FloatingNominee[] {
    if (nominees.length === 0) return [];
    const rand = mulberry32(fnv1aHash(`${(seedKey || "saltouruguay").trim().toLowerCase()}::reel-2026`));
    return seededShuffle(nominees, rand).slice(0, Math.min(maxCount, nominees.length));
}

function lerp(min: number, max: number, t: number): number {
    return min + (max - min) * t;
}

function clamp(val: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, val));
}
