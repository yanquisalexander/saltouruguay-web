/**
 * Wrapped 2026: sin datos de Awards (todavía no hay edición cerrada).
 * El contenido sale de clips de Twitch + textos. El seed es el username:
 * mismo usuario ⇒ mismo corte siempre.
 */

export const WRAPPED_YEAR = 2026;

export interface WrappedClip {
  slug: string;
  title: string;
  creatorName: string;
  thumbnailUrl: string;
  url: string;
  durationSeconds: number;
  /** MP4 directo (resuelto server-side). Si está, se reproduce con <video> propio. */
  videoUrl?: string;
}

export interface WrappedVariant {
  id: string;
  accent: string;
  accentSoft: string;
  accentDeep: string;
  glow: string;
}

/**
 * Tracks nuevos para Wrapped (subir como `sounds/<src>` al CDN).
 * Estilo sugerido: piano/strings cinematográfico o pulse electrónico suave,
 * sin percusión marcada para no pelear con los clips.
 */
export interface WrappedTrack {
  id: string;
  label: string;
  src: string;
}

export const WRAPPED_TRACKS: WrappedTrack[] = [
  { id: "gala", label: "Gala", src: "wrapped-gala.mp3" },
  { id: "pulse", label: "Pulse", src: "wrapped-pulse.mp3" },
  { id: "cinema", label: "Cinema", src: "wrapped-cinema.mp3" },
];

export type WrappedSlide =
  | { kind: "intro"; id: string; duration: number; kicker: string }
  | { kind: "clip"; id: string; duration: number; clip: WrappedClip; caption: string }
  | { kind: "moments"; id: string; duration: number; items: { title: string; detail: string }[] }
  | { kind: "outro"; id: string; duration: number; line: string };

export interface WrappedCut {
  seed: string;
  year: number;
  variant: WrappedVariant;
  music: WrappedTrack;
  slides: WrappedSlide[];
  spotlightImage: string;
}

const VARIANTS: WrappedVariant[] = [
  {
    id: "gala",
    accent: "#f5e1a4",
    accentSoft: "#e5be6a",
    accentDeep: "#9f7328",
    glow: "rgba(229,190,106,0.35)",
  },
  {
    id: "volt",
    accent: "#dfd4ff",
    accentSoft: "#9146ff",
    accentDeep: "#370b6a",
    glow: "rgba(145,70,255,0.4)",
  },
  {
    id: "neon",
    accent: "#ffd6dd",
    accentSoft: "#ff2e63",
    accentDeep: "#8f1030",
    glow: "rgba(255,46,99,0.38)",
  },
  {
    id: "marea",
    accent: "#c8f7ff",
    accentSoft: "#22d3ee",
    accentDeep: "#0369a1",
    glow: "rgba(34,211,238,0.35)",
  },
];

const INTRO_KICKERS = [
  "Esto fue",
  "La película del año fue",
  "Presentamos",
  "Luces, cámara:",
];

const CLIP_CAPTIONS = [
  "El momento",
  "Esto pasó en vivo",
  "La comunidad explotó",
  "Memorable",
  "Para el recuerdo",
];

const OUTRO_LINES = [
  "Gracias por ser parte.",
  "Fin de la función. Gracias por venir.",
  "Nos vemos el año que viene.",
];

const GENERIC_MOMENTS = [
  { title: "Las risas en el chat", detail: "El chat nunca duerme" },
  { title: "Los gritos en directo", detail: "Se escucharon en todo Salto" },
  { title: "Las noches de juego", detail: "Partidas que no terminaban" },
  { title: "La comunidad, siempre", detail: "Lo mejor del año" },
];

export function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildWrapped(seedInput: string, clips: WrappedClip[] = []): WrappedCut {
  const seed = seedInput.trim() || `salto-wrapped-${WRAPPED_YEAR}`;
  const rng = mulberry32(hashSeed(`${seed}:${WRAPPED_YEAR}`));
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rng() * arr.length)];
  const duration = () => 4400 + Math.floor(rng() * 1400);

  const variant = VARIANTS[Math.floor(rng() * VARIANTS.length)];
  const music = WRAPPED_TRACKS[Math.floor(rng() * WRAPPED_TRACKS.length)];

  const pool = clips.filter((c) => c.slug);
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const chosen = shuffled.slice(0, 4);

  const clipSlides: WrappedSlide[] = chosen.map((clip, i) => ({
    kind: "clip" as const,
    id: `clip-${i}`,
    duration: Math.min(Math.max((clip.durationSeconds || 12) * 1000, 6000), 20000),
    clip,
    caption: pick(CLIP_CAPTIONS),
  }));

  const momentItems = chosen.length
    ? chosen.map((c) => ({
        title: c.title || "Momento en vivo",
        detail: c.creatorName ? `por ${c.creatorName}` : "En directo",
      }))
    : GENERIC_MOMENTS;

  const slides: WrappedSlide[] = [
    { kind: "intro", id: "intro", duration: 0, kicker: pick(INTRO_KICKERS) },
    ...clipSlides,
    {
      kind: "moments",
      id: "moments",
      duration: duration() + 1600,
      items: momentItems,
    },
    { kind: "outro", id: "outro", duration: 0, line: pick(OUTRO_LINES) },
  ];

  return {
    seed,
    year: WRAPPED_YEAR,
    variant,
    music,
    slides,
    spotlightImage: chosen[0]?.thumbnailUrl || "/images/awards-fondo.webp",
  };
}
