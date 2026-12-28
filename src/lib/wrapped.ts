/**
 * Wrapped 2026: sin datos de Awards (todavía no hay edición cerrada).
 * El contenido sale de clips de Twitch + textos. El seed es el username:
 * mismo usuario ⇒ mismo corte siempre (incluidas todas las frases).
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

export interface WrappedEmote {
  name: string;
  url: string;
}

export interface WrappedProfile {
  name?: string | null;
  username?: string | null;
  avatarUrl?: string | null;
}

export interface WrappedStats {
  eventsByType: Record<string, number>;
  chatMessages: number | null;
  totalChannelMessages: number | null;
  uniqueChatters: number | null;
  /** Meses totales suscrito (sumando cumulative_months de los eventos). */
  subMonths: number | null;
  /** Bits enviados por el usuario en el año (Helix bits leaderboard). */
  bits: number | null;
}

export interface WrappedProfileResolved {
  name: string;
  handle: string | null;
  avatarUrl: string | null;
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
  | { kind: "intro"; id: string; duration: number; kicker: string; line: string }
  | { kind: "clip"; id: string; duration: number; clip: WrappedClip; caption: string; emote: WrappedEmote | null }
  | { kind: "moments"; id: string; duration: number; kicker: string; items: { title: string; detail: string }[] }
  | { kind: "persona"; id: string; duration: number; kicker: string; title: string; line: string; emote: WrappedEmote | null }
  | { kind: "stats"; id: string; duration: number; kicker: string; title: string; line: string; stats: WrappedStats; emote: WrappedEmote | null }
  | { kind: "outro"; id: string; duration: number; line: string; signoff: string; emotes: WrappedEmote[] };

export interface WrappedCut {
  seed: string;
  year: number;
  variant: WrappedVariant;
  music: WrappedTrack;
  profile: WrappedProfileResolved;
  slides: WrappedSlide[];
  spotlightImage: string;
  /** Emotes del canal (barajados por seed) para la intro cinemática y stickers. */
  emotes: WrappedEmote[];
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

/* ── Frases estilo Spotify Wrapped (todas elegidas por el seed) ── */

const INTRO_KICKERS = [
  "Esto fue",
  "La película del año fue",
  "Presentamos",
  "Luces, cámara:",
  "Preparate para",
  "Acá empieza",
  "Lo que pasó este año:",
  "Sin guion:",
  "Tu año en SaltoUruguay",
  "Pasá, que arranca:",
  "Todo el año en un rato:",
  "La historia del año:",
];

const INTRO_LINES = [
  "Lo mejor de la comunidad, en un solo paseo.",
  "Doce meses que el chat no se olvida.",
  "Un año entero de gritos, risas y buenos momentos.",
  "Clips, shows y comunidad: resumen exprés.",
  "Esto no se explica: se vive de nuevo.",
  "Un viaje por lo mejor del año, sin filtro.",
  "Pocas ganas de cerrar un año tan bueno.",
  "Todo lo que pasó en pantalla, condensado.",
  "Lo que empezó en un chat y terminó en leyenda.",
  "Una selección de momentos que valieron la pena.",
  "El año pasa rápido cuando hay con quién vivirlo.",
  "Ponete cómodo: hay historias para rato.",
];

const CLIP_CAPTIONS = [
  "El momento",
  "Esto pasó en vivo",
  "La comunidad explotó",
  "Memorable",
  "Para el recuerdo",
  "Imposible de no mirar",
  "El clip que todos compartieron",
  "Lo mejor que quedó grabado",
  "Directo al archivo de los clásicos",
  "No lo viste venir",
  "El chat lo hizo eterno",
  "Oro puro en vivo",
  "Entró a la historia del canal",
  "Valió cada segundo",
  "Se grabó, se compartió, se repitió",
  "Contenido del bueno",
  "Puro momento de directo",
  "De esos que dan ganas de aplaudir",
];

const MOMENT_KICKERS = [
  "Para el recuerdo",
  "Lo que más se habló",
  "El año en momentos",
  "Los highlights",
  "Lo más compartido",
  "Los clásicos del año",
  "Lo que hizo ruido",
  "Archivo del año",
  "Los momentos que marcaron",
  "Lo mejor del año, en lista",
];

const PERSONA_KICKERS = [
  "Este año fuiste",
  "Tu papel en la comunidad",
  "Según el algoritmo (y el chat)",
  "Wrapped te define como",
  "Tu título del año",
  "Digan lo que digan, este año fuiste",
];

const PERSONAS = [
  {
    title: "El que nunca se pierde un directo",
    line: "Ahí presente, como si te debiéramos algo. Gracias por tanto.",
  },
  {
    title: "Modo chat activado",
    line: "Tus mensajes se sienten en cada clip. El chat no sería lo mismo sin vos.",
  },
  {
    title: "Cazador de momentos",
    line: "Vos ves el chiste antes que todos. Sello oficial de calidad.",
  },
  {
    title: "De la casa",
    line: "Te quedaste hasta el final, incluso cuando el stream ya no daba para más.",
  },
  {
    title: "Corazón de comunidad",
    line: "Detrás de cada momento hubo alguien mirando. Este año, ese alguien fuiste vos.",
  },
  {
    title: "Puro hype",
    line: "Cuando el chat se prende, se prende en serio. Y ahí estás vos.",
  },
  {
    title: "Espectador VIP",
    line: "Te ganaste el asiento de adelante en el año del canal.",
  },
  {
    title: "Nostálgico profesional",
    line: "Vas a volver a ver esto más de una vez. Y está bien.",
  },
  {
    title: "El que trae suerte",
    line: "Cada vez que entraste, algo bueno pasó en pantalla. Casualidad, seguro.",
  },
  {
    title: "Fan número uno del caos",
    line: "Donde hay lío, risas y buena onda, ahí aparecés vos.",
  },
  {
    title: "El ojo del año",
    line: "No se te escapa una: viste todo lo que valía la pena ver.",
  },
  {
    title: "Hincha oficial de SaltoUruguay",
    line: "Lo tuyo no es solo mirar: es bancar la comunidad. Y se nota.",
  },
];

const STATS_KICKERS = [
  "Tu año en números",
  "Lo que dejaste en el chat",
  "Tus stats del año",
  "El año en cifras",
  "Tu huella en el canal",
];

const STATS_TITLES = [
  "Tu paso por SaltoUruguay",
  "Lo que fuiste este año",
  "Tu año, en datos",
  "La cuenta del año",
];

const STATS_LINES = [
  "Los números no mienten: estuviste ahí.",
  "Cada mensaje cuenta. Y los tuyos, también.",
  "Detrás de cada cifra hay horas de stream compartidas.",
  "Esto es lo que dejaste en el año del canal.",
  "Números chicos o grandes, la comunidad es la misma.",
];

const OUTRO_LINES = [
  "Gracias por ser parte.",
  "Fin de la función. Gracias por venir.",
  "Nos vemos el año que viene.",
  "Esto fue el año. Lo que viene, se escribe en vivo.",
  "Gracias por hacer ruido en el chat.",
  "Un año más de comunidad, y no parece alcanzar.",
  "Se terminó la película, pero el canal sigue prendido.",
  "Gracias por estar del otro lado de la pantalla.",
  "Lo mejor del año fue compartirlo con vos.",
  "Cortá, imprimí y guardá: este año fue nuestro.",
];

const OUTRO_SIGNOFFS = [
  "Nos vemos en {year}, {name}.",
  "Hasta la próxima temporada, {name}.",
  "Guardate este momento, {name}: el año que viene sigue la historia.",
  "Gracias por bancar cada stream, {name}.",
  "El {year} arranca sin guion, {name}. Y contigo adentro.",
  "Seguí por acá, {name}: se viene otro año de locos.",
  "Un gusto compartir el año con vos, {name}.",
  "Nos encontramos en el próximo clip, {name}.",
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

/**
 * Variante visual que le toca a un seed: es el primer sorteo de
 * `buildWrapped`, así un CTA puede anticipar el color del corte real.
 */
export function getWrappedVariant(seedInput: string): WrappedVariant {
  const seed = seedInput.trim() || `salto-wrapped-${WRAPPED_YEAR}`;
  const rng = mulberry32(hashSeed(`${seed}:${WRAPPED_YEAR}`));
  return VARIANTS[Math.floor(rng() * VARIANTS.length)];
}

const cleanText = (value?: string | null): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

function resolveProfile(profile: WrappedProfile): WrappedProfileResolved {
  const username = cleanText(profile.username);
  const name = cleanText(profile.name) ?? username ?? "Invitado especial";
  return {
    name,
    handle: username,
    avatarUrl: cleanText(profile.avatarUrl),
  };
}

export function buildWrapped(
  seedInput: string,
  clips: WrappedClip[] = [],
  profile: WrappedProfile = {},
  emotes: WrappedEmote[] = [],
  stats: WrappedStats = { eventsByType: {}, chatMessages: null, totalChannelMessages: null, uniqueChatters: null, subMonths: null, bits: null },
): WrappedCut {
  const seed = seedInput.trim() || `salto-wrapped-${WRAPPED_YEAR}`;
  const rng = mulberry32(hashSeed(`${seed}:${WRAPPED_YEAR}`));
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rng() * arr.length)];
  const duration = () => 4400 + Math.floor(rng() * 1400);

  const variant = VARIANTS[Math.floor(rng() * VARIANTS.length)];
  const music = WRAPPED_TRACKS[Math.floor(rng() * WRAPPED_TRACKS.length)];
  const resolvedProfile = resolveProfile(profile);

  // Emotes del canal barajados por seed: mismos stickers para el mismo usuario.
  const shuffledEmotes = emotes
    .filter((e) => e && typeof e.url === "string" && e.url.trim().length > 0)
    .map((e) => ({ name: e.name || "emote", url: e.url.trim() }));
  for (let i = shuffledEmotes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledEmotes[i], shuffledEmotes[j]] = [shuffledEmotes[j], shuffledEmotes[i]];
  }
  const emoteAt = (index: number): WrappedEmote | null =>
    shuffledEmotes.length > 0 ? shuffledEmotes[index % shuffledEmotes.length] : null;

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
    // Duración real del clip según Helix; si hay <video>, se ajusta al
    // metadato exacto al cargar y el slide avanza en `ended`.
    duration: Math.max((clip.durationSeconds || 12) * 1000, 4000),
    clip,
    caption: pick(CLIP_CAPTIONS),
    emote: emoteAt(i),
  }));

  const momentItems = chosen.length
    ? chosen.map((c) => ({
        title: c.title || "Momento en vivo",
        detail: c.creatorName ? `por ${c.creatorName}` : "En directo",
      }))
    : GENERIC_MOMENTS;

  const introKicker = pick(INTRO_KICKERS);
  const introLine = pick(INTRO_LINES);
  const momentKicker = pick(MOMENT_KICKERS);
  const personaKicker = pick(PERSONA_KICKERS);
  const persona = pick(PERSONAS);
  const outroLine = pick(OUTRO_LINES);
  const outroSignoff = pick(OUTRO_SIGNOFFS)
    .replace(/\{year\}/g, String(WRAPPED_YEAR + 1))
    .replace(/\{name\}/g, resolvedProfile.name);

  const hasStats =
    stats.chatMessages !== null ||
    stats.totalChannelMessages !== null ||
    Object.values(stats.eventsByType).some((n) => n > 0);

  const statsSlide: WrappedSlide | null = hasStats
    ? {
        kind: "stats",
        id: "stats",
        duration: duration() + 1200,
        kicker: pick(STATS_KICKERS),
        title: pick(STATS_TITLES),
        line: pick(STATS_LINES),
        stats,
        emote: emoteAt(chosen.length + 4),
      }
    : null;

  const slides: WrappedSlide[] = [
    { kind: "intro", id: "intro", duration: 0, kicker: introKicker, line: introLine },
    ...clipSlides,
    {
      kind: "moments",
      id: "moments",
      duration: duration() + 1600,
      kicker: momentKicker,
      items: momentItems,
    },
    {
      kind: "persona",
      id: "persona",
      duration: duration() + 900,
      kicker: personaKicker,
      title: persona.title,
      line: persona.line,
      emote: emoteAt(chosen.length + 2),
    },
    ...(statsSlide ? [statsSlide] : []),
    {
      kind: "outro",
      id: "outro",
      duration: 0,
      line: outroLine,
      signoff: outroSignoff,
      emotes: shuffledEmotes.slice(0, 5),
    },
  ];

  return {
    seed,
    year: WRAPPED_YEAR,
    variant,
    music,
    profile: resolvedProfile,
    slides,
    spotlightImage: chosen[0]?.thumbnailUrl || "/images/awards-fondo.webp",
    emotes: shuffledEmotes,
  };
}
