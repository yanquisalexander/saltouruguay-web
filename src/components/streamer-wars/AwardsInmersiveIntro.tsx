import { CDN_PREFIX, playSoundWithReverb, stopAllSounds } from "@/consts/Sounds";
import {
    buildSeededAvatarLayout,
    buildSeededReel,
    type FloatingNominee,
    type SeededAvatarItem,
} from "@/utils/awards-seeded-avatars";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { createPortal } from "preact/compat";
import {
    LucideCheckCircle2,
    LucideChevronLeft,
    LucideChevronRight,
    LucideClock,
    LucideListOrdered,
    LucidePause,
    LucidePlay,
    LucideSkipForward,
    LucideSparkles,
    LucideVolume2,
    LucideVolumeX,
    LucideX,
} from "lucide-preact";

export type { FloatingNominee };

interface AwardsInmersiveIntroProps {
    userName?: string | null;
    nominees?: FloatingNominee[];
    /** Fuerza la apertura de la intro ignorando localStorage (p. ej. vista previa de admin). */
    forceShow?: boolean;
    /** "social": versión neutra sin personalización ni reglas densas, lista para grabar en Instagram/Reels. */
    variant?: "default" | "social";
}

interface ActContext {
    userName: string | null;
    constellation: SeededAvatarItem[];
    reel: FloatingNominee[];
    isPaused: boolean;
}

interface ActItem {
    id: string;
    label: string;
    duration: number;
    /** Línea principal narrada (también sirve de subtítulo). */
    subtitle: string;
    /**
     * Ruta opcional en el CDN (sin `.mp3`).
     * Descomenta cuando subas los audios del nuevo guión a:
     * https://cdn.saltouruguayserver.com/sounds/<audioPath>.mp3
     */
    audioPath?: string;
    audioVolume?: number;
    reverbAmount?: number;
    showConstellation?: boolean;
    render: (ctx: ActContext) => preact.JSX.Element;
}

const STORAGE_KEY = "awards-2026-inmersive-shown";
export const REPLAY_INTRO_EVENT = "awards:replay-intro";

const MUSIC_SRC = `${CDN_PREFIX}scripts/awards-intro.mp3`;
const MUSIC_TARGET_VOLUME = 0.06;

const INTRO_DUST = [
    { left: "10%", top: "78%", size: 2, delay: "0s", dur: "11s", op: 0.42 },
    { left: "22%", top: "64%", size: 3, delay: "-3s", dur: "14s", op: 0.28 },
    { left: "34%", top: "82%", size: 2, delay: "-1s", dur: "12s", op: 0.36 },
    { left: "48%", top: "70%", size: 2, delay: "-5s", dur: "15s", op: 0.24 },
    { left: "62%", top: "84%", size: 3, delay: "-2s", dur: "13s", op: 0.32 },
    { left: "74%", top: "66%", size: 2, delay: "-4s", dur: "10s", op: 0.42 },
    { left: "86%", top: "76%", size: 2, delay: "-6s", dur: "14s", op: 0.3 },
    { left: "16%", top: "36%", size: 2, delay: "-2.5s", dur: "16s", op: 0.22 },
    { left: "80%", top: "30%", size: 2, delay: "-1.5s", dur: "13s", op: 0.25 },
];

const FALLBACK_AVATAR = (displayName: string) =>
    `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=261c0b&color=f5e1a4`;

/** Actos narrados de la ceremonia de apertura. */
const INTRO_ACTS: ActItem[] = [
    {
        id: "acto-1-ano",
        label: "Otro año",
        duration: 13900,
        subtitle: "Se ha pasado otro año… y parece que fue ayer cuando cerrábamos el telón.",
        audioPath: "scripts/awards-2026-acto-1",
        audioVolume: 0.92,
        reverbAmount: 0.42,
        render: () => (
            <div className="flex flex-col items-center max-w-3xl mx-auto">
                <div className="flex items-center gap-4 sm:gap-6 mb-4 sm:mb-6 text-[#f5e1a4]/80 font-teko text-2xl sm:text-3xl lg:text-4xl tracking-[0.22em]">
                    <span className="text-white/40">2025</span>
                    <span className="h-px w-10 sm:w-16 lg:w-20 bg-linear-to-r from-white/20 via-[#e5be6a] to-[#f5e1a4]" aria-hidden="true" />
                    <span className="awards-gold-text">2026</span>
                </div>
                <h2 className="text-[clamp(2.1rem,5.8vw,4.4rem)] font-anton uppercase tracking-tight text-white leading-[1.02] text-balance">
                    Se ha pasado otro año
                </h2>
                <p className="mt-3 sm:mt-4 font-rubik font-light text-sm sm:text-base lg:text-xl text-white/75 max-w-xl leading-relaxed">
                    Sin darnos cuenta, el calendario volvió a dar la vuelta y acá estamos otra vez, con las luces bajando y la sala llena.
                </p>
                <div className="relative mt-5 sm:mt-7 h-px w-28 sm:w-32 overflow-hidden bg-white/15" aria-hidden="true">
                    <div className="absolute inset-y-0 w-14 bg-linear-to-r from-transparent via-[#f5e1a4] to-transparent awards-sheen-line" />
                </div>
            </div>
        ),
    },
    {
        id: "acto-2-noches",
        label: "Las noches",
        duration: 15700,
        subtitle: "Directos que se estiraron de más, clips imposibles y risas que todavía suenan en el chat.",
        audioPath: "scripts/awards-2026-acto-2",
        audioVolume: 0.92,
        reverbAmount: 0.4,
        showConstellation: true,
        render: () => (
            <div className="flex flex-col items-center max-w-3xl mx-auto">
                <h2 className="text-[clamp(1.9rem,5vw,3.75rem)] font-anton uppercase tracking-tight text-white leading-[1.06] text-balance">
                    Entre directos eternos y risas compartidas
                </h2>
                <p className="mt-3 sm:mt-4 font-rubik font-light text-sm sm:text-base lg:text-xl text-[#f5f2eb]/80 max-w-2xl leading-relaxed">
                    Quedaron horas de server, jugadas que nadie creyó hasta ver el clip, charlas de madrugada y esa forma tan nuestra de estar siempre del otro lado.
                </p>
                <div className="mt-5 sm:mt-7 h-px w-24 bg-linear-to-r from-transparent via-[#e5be6a]/80 to-transparent" aria-hidden="true" />
            </div>
        ),
    },
    {
        id: "acto-3-protagonistas",
        label: "Protagonistas",
        duration: 12200,
        subtitle: "Hubo quienes construyeron, quienes se animaron y quienes hicieron que esta comunidad valga la pena.",
        audioPath: "scripts/awards-2026-acto-3",
        audioVolume: 0.92,
        reverbAmount: 0.4,
        render: ({ reel, isPaused }) => (
            <div className="flex flex-col items-center w-full max-w-5xl mx-auto">
                <h2 className="text-[clamp(1.9rem,5vw,3.75rem)] font-anton uppercase tracking-tight awards-gold-text leading-[1.15] text-balance">
                    Los nombres de este año
                </h2>
                <p className="mt-3 font-rubik font-light text-sm sm:text-base lg:text-lg text-white/75 max-w-2xl leading-relaxed">
                    Personas que sostuvieron cada evento, levantaron cada noche y dejaron su marca en Salto Uruguay.
                </p>

                {reel.length > 0 && (
                    <div
                        className="relative w-full mt-5 sm:mt-7 overflow-hidden py-2"
                        style={{
                            maskImage:
                                "linear-gradient(90deg, transparent 0%, #000 12%, #000 88%, transparent 100%)",
                            WebkitMaskImage:
                                "linear-gradient(90deg, transparent 0%, #000 12%, #000 88%, transparent 100%)",
                        }}
                        aria-hidden="true"
                    >
                        <div
                            className={`flex w-max gap-3 sm:gap-5 awards-reel-track ${
                                isPaused ? "awards-reel-paused" : ""
                            }`}
                        >
                            {[...reel, ...reel].map((nominee, idx) => (
                                <div
                                    key={`${nominee.username}-${idx}`}
                                    className="flex flex-col items-center shrink-0 w-[4.5rem] sm:w-20 lg:w-24"
                                >
                                    <div className="w-14 h-14 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-full overflow-hidden border border-[#e5be6a]/45 bg-[#120e08] shadow-[0_12px_28px_-10px_rgba(0,0,0,0.9),0_0_24px_-12px_rgba(229,190,106,0.5)]">
                                        <img
                                            src={nominee.avatar}
                                            alt=""
                                            loading="eager"
                                            onError={(e) => {
                                                e.currentTarget.src = FALLBACK_AVATAR(nominee.displayName);
                                            }}
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                    <span className="mt-1.5 sm:mt-2 text-[10px] sm:text-xs font-rubik text-white/65 truncate max-w-full">
                                        {nominee.displayName}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        ),
    },
    {
        id: "acto-4-tu-voz",
        label: "Tu voz",
        duration: 10800,
        subtitle: "Ahora las luces se giran hacia ti. Te toca escribir el cierre de este año.",
        audioPath: "scripts/awards-2026-acto-4",
        audioVolume: 0.92,
        reverbAmount: 0.44,
        render: ({ userName }) => (
            <div className="flex flex-col items-center max-w-3xl mx-auto">
                <div className="relative mb-4 sm:mb-5">
                    <div
                        className="absolute -inset-6 sm:-inset-8 rounded-full border border-[#e5be6a]/25 awards-ring-expand pointer-events-none"
                        aria-hidden="true"
                    />
                    <div
                        className="absolute -inset-4 sm:-inset-5 rounded-full bg-[radial-gradient(circle,rgba(245,225,164,0.3)_0%,rgba(212,162,76,0.09)_46%,transparent_72%)] blur-2xl pointer-events-none awards-halo"
                        aria-hidden="true"
                    />
                    <div className="awards-trophy-float relative">
                        <img
                            src="/images/trofeo-awards.webp"
                            alt="Trofeo SaltoAwards 2026"
                            className="h-20 sm:h-24 lg:h-28 xl:h-32 w-auto object-contain select-none drop-shadow-[0_22px_44px_rgba(229,190,106,0.36)]"
                        />
                    </div>
                </div>

                <h2 className="text-[clamp(1.9rem,5vw,3.6rem)] font-anton uppercase tracking-tight text-white leading-[1.04] text-balance">
                    {userName ? `Es tu turno, ${userName}` : "Ahora te toca decidir"}
                </h2>
                <p className="mt-3 font-rubik font-light text-sm sm:text-base lg:text-lg text-white/75 max-w-xl leading-relaxed">
                    Tu voto elige quién levanta el trofeo en la gala y qué historias quedan para siempre en el salón de la fama.
                </p>
            </div>
        ),
    },
    {
        id: "acto-5-reglas",
        label: "Cómo se vota",
        duration: 20800,
        subtitle: "Elige hasta dos por categoría. El primero suma un punto y el segundo, medio punto.",
        audioPath: "scripts/awards-2026-acto-5",
        audioVolume: 1.15,
        reverbAmount: 0.32,
        render: () => (
            <div className="w-full max-w-xl lg:max-w-2xl mx-auto text-left">
                <div className="text-center mb-4 sm:mb-5">
                    <h2 className="text-[clamp(1.9rem,4.5vw,3.25rem)] font-anton uppercase tracking-tight awards-gold-text leading-[1.15]">
                        Cómo se vota
                    </h2>
                    <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm lg:text-base font-rubik font-light text-white/60">
                        Tres cosas antes de empezar.
                    </p>
                </div>

                <div className="awards-frame rounded-2xl p-4 sm:p-5 lg:p-6 space-y-3 sm:space-y-4">
                    <div className="flex items-start gap-3 sm:gap-4">
                        <div className="shrink-0 p-2 rounded-xl bg-[#e5be6a]/12 border border-[#e5be6a]/25 text-[#f5e1a4]">
                            <LucideCheckCircle2 size={19} />
                        </div>
                        <div>
                            <h3 className="font-rubik font-semibold text-sm sm:text-base text-white">
                                Elige hasta 2 por categoría
                            </h3>
                            <p className="font-rubik text-xs sm:text-sm lg:text-[15px] text-white/65 font-light mt-0.5 leading-snug">
                                Marca al menos uno en cada categoría para poder enviar tus votos.
                            </p>
                        </div>
                    </div>

                    <div className="h-px bg-white/[0.07]" aria-hidden="true" />

                    <div className="flex items-start gap-3 sm:gap-4">
                        <div className="shrink-0 p-2 rounded-xl bg-[#e5be6a]/12 border border-[#e5be6a]/25 text-[#f5e1a4]">
                            <LucideListOrdered size={19} />
                        </div>
                        <div>
                            <h3 className="font-rubik font-semibold text-sm sm:text-base text-white">
                                El orden importa
                            </h3>
                            <p className="font-rubik text-xs sm:text-sm lg:text-[15px] text-white/65 font-light mt-0.5 leading-snug">
                                Tu primera elección suma <span className="text-[#f5e1a4] font-medium">1 punto</span>. La segunda suma <span className="text-[#e5be6a] font-medium">medio punto</span>.
                            </p>
                        </div>
                    </div>

                    <div className="h-px bg-white/[0.07]" aria-hidden="true" />

                    <div className="flex items-start gap-3 sm:gap-4">
                        <div className="shrink-0 p-2 rounded-xl bg-[#e5be6a]/12 border border-[#e5be6a]/25 text-[#f5e1a4]">
                            <LucideClock size={19} />
                        </div>
                        <div>
                            <h3 className="font-rubik font-semibold text-sm sm:text-base text-white">
                                Tómate tu tiempo
                            </h3>
                            <p className="font-rubik text-xs sm:text-sm lg:text-[15px] text-white/65 font-light mt-0.5 leading-snug">
                                Lo que elijas se guarda solo mientras avanzas. Cuando envíes tus votos, ya no podrás cambiarlos.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        ),
    },
    {
        id: "acto-6-telon",
        label: "Estreno",
        duration: 8300,
        subtitle: "Sube el telón. Gracias por otro año inolvidable… ¡que comience la votación!",
        audioPath: "scripts/awards-2026-acto-6",
        audioVolume: 0.94,
        reverbAmount: 0.45,
        showConstellation: true,
        render: () => (
            <div className="flex flex-col items-center max-w-2xl mx-auto">
                <p className="text-[clamp(2.2rem,6vw,4.4rem)] font-anton uppercase tracking-tight leading-[1.14] awards-gold-text text-balance">
                    ¡Que comience la votación!
                </p>
                <p className="text-sm sm:text-base lg:text-lg font-rubik font-light text-white/75 mt-4 max-w-lg leading-relaxed">
                    Gracias por hacer de Salto Uruguay un lugar al que siempre dan ganas de volver.
                </p>
                <div className="relative mt-6 sm:mt-7 h-px w-32 sm:w-36 overflow-hidden bg-white/15" aria-hidden="true">
                    <div className="absolute inset-y-0 w-16 bg-linear-to-r from-transparent via-[#fff7df] to-transparent awards-sheen-line" />
                </div>
            </div>
        ),
    },
];

/** Versión neutra y ágil para redes (sin "Es tu turno" ni bloque de reglas). */
const SOCIAL_ACTS: ActItem[] = [
    INTRO_ACTS[0], // Acto 1: Se ha pasado otro año (13.9s / audio 13.24s)
    INTRO_ACTS[1], // Acto 2: Las noches (15.7s / audio 14.99s)
    INTRO_ACTS[2], // Acto 3: Los nombres de este año (12.2s / audio 11.47s)
    {
        id: "social-finale",
        label: "Estreno",
        duration: 8500, // audio 7.47s + 1.03s de respiro
        subtitle: "Sube el telón. Gracias por otro año inolvidable… ¡que comience la votación!",
        audioPath: "scripts/awards-2026-acto-6",
        audioVolume: 0.94,
        reverbAmount: 0.45,
        showConstellation: true,
        render: () => (
            <div className="flex flex-col items-center max-w-2xl mx-auto">
                <div className="relative mb-6">
                    <div
                        className="absolute -inset-8 rounded-full border border-[#e5be6a]/25 awards-ring-expand pointer-events-none"
                        aria-hidden="true"
                    />
                    <div
                        className="absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(245,225,164,0.32)_0%,rgba(212,162,76,0.1)_46%,transparent_72%)] blur-2xl pointer-events-none awards-halo"
                        aria-hidden="true"
                    />
                    <div className="awards-trophy-float relative">
                        <img
                            src="/images/trofeo-awards.webp"
                            alt="Trofeo SaltoAwards 2026"
                            className="h-32 sm:h-36 w-auto object-contain select-none drop-shadow-[0_22px_44px_rgba(229,190,106,0.42)]"
                        />
                    </div>
                </div>
                <p className="text-[clamp(2.5rem,7vw,4.5rem)] font-anton uppercase tracking-tight leading-[1.14] awards-gold-text text-balance">
                    ¡Que comience la votación!
                </p>
                <p className="text-base sm:text-lg font-rubik font-light text-white/85 mt-3.5 max-w-md leading-relaxed">
                    Ya puedes votar por tus favoritos de Salto Uruguay.
                </p>
                <div className="mt-6 inline-flex items-center px-6 py-2.5 rounded-full border border-[#e5be6a]/50 bg-[#120d06]/80 backdrop-blur-md text-[#f5e1a4] font-rubik font-semibold text-sm sm:text-base tracking-wide shadow-[0_8px_28px_-8px_rgba(229,190,106,0.35)]">
                    saltouruguayserver.com/awards/vota
                </div>
            </div>
        ),
    },
];

/** Sutil efecto de roce de telón de terciopelo usando Web Audio (sin depender de archivos). */
function playCurtainWhoosh(direction: "open" | "close", muted: boolean) {
    if (muted) return;
    try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const duration = 0.95;
        const sampleCount = Math.floor(ctx.sampleRate * duration);
        const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < sampleCount; i++) {
            const white = Math.random() * 2 - 1;
            // Ruido marrón suave para textura cálida de tela pesada
            lastOut = (lastOut + 0.03 * white) / 1.03;
            data[i] = lastOut * 2.2;
        }

        const source = ctx.createBufferSource();
        source.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.Q.value = 0.9;
        const now = ctx.currentTime;
        if (direction === "open") {
            filter.frequency.setValueAtTime(220, now);
            filter.frequency.exponentialRampToValueAtTime(760, now + 0.45);
            filter.frequency.exponentialRampToValueAtTime(280, now + duration);
        } else {
            filter.frequency.setValueAtTime(640, now);
            filter.frequency.exponentialRampToValueAtTime(340, now + 0.55);
            filter.frequency.exponentialRampToValueAtTime(160, now + duration);
        }

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.055, now + 0.25);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start(now);
        source.stop(now + duration);
        source.onended = () => {
            ctx.close().catch(() => {});
        };
    } catch {
        // Ignorar si el navegador restringe Web Audio
    }
}

const preloadAudios = () => {
    INTRO_ACTS.forEach((act) => {
        if (!act.audioPath) return;
        const audio = new Audio(`${CDN_PREFIX}${act.audioPath}.mp3`);
        audio.preload = "auto";
    });
    const music = new Audio(MUSIC_SRC);
    music.preload = "auto";
};

type CurtainVisualState = "open-wide" | "closed" | "framed";

type IntroPhase =
    | "hidden"
    | "closing"
    | "gate"
    | "opening"
    | "playing"
    | "outro-closing"
    | "outro-opening"
    | "social-endcard";

interface FloatingConstellationProps {
    items: SeededAvatarItem[];
    parallax: { x: number; y: number };
    mode: "gate" | "stage";
    compact?: boolean;
}

const FloatingConstellation = ({
    items,
    parallax,
    mode,
    compact = false,
}: FloatingConstellationProps) => {
    if (items.length === 0) return null;

    return (
        <div
            className="absolute inset-0 pointer-events-none overflow-hidden transition-opacity duration-700"
            aria-hidden="true"
        >
            {items.map((item) => {
                const depthMultiplier = item.depth === "near" ? 22 : item.depth === "mid" ? 13 : 6;
                const tx = parallax.x * depthMultiplier;
                const ty = parallax.y * depthMultiplier;
                const effectiveOpacity =
                    mode === "gate"
                        ? item.opacity
                        : Number((item.opacity * (item.depth === "near" ? 0.58 : 0.42)).toFixed(2));
                const visibilityClass = compact
                    ? item.hideOnMobile
                        ? "hidden"
                        : "block"
                    : item.hideOnMobile
                      ? "hidden sm:block"
                      : "block";

                const clampedLeft = compact ? Math.min(82, Math.max(18, item.leftPct)) : item.leftPct;
                const clampedTop = compact ? Math.min(84, Math.max(16, item.topPct)) : item.topPct;

                return (
                    <div
                        key={item.id}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 transition-transform duration-500 ease-out ${visibilityClass}`}
                        style={{
                            left: `${clampedLeft}%`,
                            top: `${clampedTop}%`,
                            transform: `translate(-50%, -50%) translate3d(${tx}px, ${ty}px, 0)`,
                            opacity: effectiveOpacity,
                        }}
                    >
                        <div
                            className={`awards-avatar-float group relative ${
                                compact ? "scale-105" : "scale-[0.7] sm:scale-90 lg:scale-100"
                            } ${mode === "gate" ? "pointer-events-auto" : "pointer-events-none"}`}
                            style={
                                {
                                    "--av-dur": `${item.floatDurationSec}s`,
                                    "--av-delay": `${item.floatDelaySec}s`,
                                    "--av-amp": `${item.floatAmpPx}px`,
                                    "--av-dx": `${item.floatDriftX}px`,
                                    "--av-rot": `${item.rotateDeg}deg`,
                                } as preact.JSX.CSSProperties
                            }
                        >
                            <div
                                className={`awards-avatar-twinkle relative rounded-full overflow-hidden bg-[#160b0f] border border-[#f5e1a4]/35 transition-transform duration-300 ease-[var(--ease-spring)] group-hover:scale-110 ${
                                    item.depth === "far" ? "blur-[1px]" : ""
                                }`}
                                style={
                                    {
                                        width: `${item.sizePx}px`,
                                        height: `${item.sizePx}px`,
                                        "--tw-delay": `${item.twinkleDelaySec}s`,
                                    } as preact.JSX.CSSProperties
                                }
                            >
                                <img
                                    src={item.avatar}
                                    alt={item.displayName}
                                    loading="eager"
                                    onError={(e) => {
                                        e.currentTarget.src = FALLBACK_AVATAR(item.displayName);
                                    }}
                                    className="w-full h-full object-cover select-none"
                                />
                            </div>
                            {mode === "gate" && item.depth !== "far" && (
                                <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 -bottom-6 whitespace-nowrap rounded-full bg-[#090507]/85 border border-[#e5be6a]/30 px-2 py-0.5 text-[10px] font-rubik text-[#f5e1a4] opacity-0 group-hover:opacity-100 transition-opacity duration-200 backdrop-blur-sm">
                                    {item.displayName}
                                </span>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export const AwardsInmersiveIntro = ({
    userName = null,
    nominees = [],
    forceShow = false,
    variant = "default",
}: AwardsInmersiveIntroProps) => {
    const isSocial = variant === "social";
    const acts = isSocial ? SOCIAL_ACTS : INTRO_ACTS;
    const effectiveUserName = isSocial ? null : userName;

    const [socialFormat, setSocialFormat] = useState<"vertical" | "fullscreen">("vertical");
    const isVerticalFrame = isSocial && socialFormat === "vertical";

    const [phase, setPhase] = useState<IntroPhase>("hidden");
    const [curtainState, setCurtainState] = useState<CurtainVisualState>("open-wide");
    const [showSeamFlash, setShowSeamFlash] = useState(false);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [remainingSec, setRemainingSec] = useState(0);
    const [parallax, setParallax] = useState({ x: 0, y: 0 });

    const actTimerRef = useRef<number | null>(null);
    const transitionTimerRef = useRef<number | null>(null);
    const fadeIntervalRef = useRef<number | null>(null);
    const musicRef = useRef<HTMLAudioElement | null>(null);
    const isMutedRef = useRef(false);
    const isPausedRef = useRef(false);
    const actStartedAtRef = useRef<number>(0);
    const actRemainingMsRef = useRef<number>(0);
    const reducedMotionRef = useRef(false);
    const playActRef = useRef<(index: number) => void>(() => {});
    const [fastCurtain, setFastCurtain] = useState(false);

    const seedKey = isSocial
        ? "saltoawards-reel-7"
        : (userName ?? "").trim() || "saltouruguay";
    const constellation = useMemo(
        () => buildSeededAvatarLayout(nominees, seedKey),
        [nominees, seedKey]
    );
    const reel = useMemo(() => buildSeededReel(nominees, seedKey, 20), [nominees, seedKey]);

    const totalDurationMs = useMemo(
        () => acts.reduce((acc, act) => acc + act.duration, 0),
        [acts]
    );

    const clearActTimer = () => {
        if (actTimerRef.current !== null) {
            window.clearTimeout(actTimerRef.current);
            actTimerRef.current = null;
        }
    };

    const clearTransitionTimer = () => {
        if (transitionTimerRef.current !== null) {
            window.clearTimeout(transitionTimerRef.current);
            transitionTimerRef.current = null;
        }
    };

    const clearFadeInterval = () => {
        if (fadeIntervalRef.current !== null) {
            window.clearInterval(fadeIntervalRef.current);
            fadeIntervalRef.current = null;
        }
    };

    const fadeMusicTo = useCallback((targetVol: number, durationMs = 600, stopWhenZero = false) => {
        const music = musicRef.current;
        if (!music) return;
        clearFadeInterval();
        const startVol = music.volume;
        const steps = 16;
        const stepMs = durationMs / steps;
        let currentStep = 0;
        fadeIntervalRef.current = window.setInterval(() => {
            currentStep++;
            const progress = Math.min(1, currentStep / steps);
            music.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * progress));
            if (progress >= 1) {
                clearFadeInterval();
                if (stopWhenZero && targetVol <= 0.001) {
                    music.pause();
                    music.currentTime = 0;
                }
            }
        }, stepMs);
    }, []);

    const stopBackgroundMusic = useCallback(
        (immediate = false) => {
            const music = musicRef.current;
            if (!music) return;
            if (immediate) {
                clearFadeInterval();
                music.pause();
                music.currentTime = 0;
            } else {
                fadeMusicTo(0, 650, true);
            }
        },
        [fadeMusicTo]
    );

    const startBackgroundMusic = useCallback(() => {
        if (isMutedRef.current) return;
        if (!musicRef.current) {
            const audio = new Audio(MUSIC_SRC);
            audio.loop = true;
            audio.volume = 0;
            audio.preload = "auto";
            musicRef.current = audio;
        }
        const music = musicRef.current;
        if (music.paused) {
            music.volume = 0;
            music
                .play()
                .then(() => fadeMusicTo(MUSIC_TARGET_VOLUME, 1000))
                .catch(() => {
                    // Si el navegador bloquea la música, la experiencia sigue sin interrumpirse
                });
        } else {
            fadeMusicTo(MUSIC_TARGET_VOLUME, 500);
        }
    }, [fadeMusicTo]);

    const markIntroShown = useCallback(() => {
        if (forceShow) return;
        try {
            localStorage.setItem(STORAGE_KEY, "true");
        } catch {
            // Ignorar si localStorage no está disponible
        }
    }, [forceShow]);

    /** Apertura final directa hacia la boleta real de votación. */
    const revealBallot = useCallback(
        (quick = false) => {
            clearActTimer();
            clearTransitionTimer();
            stopAllSounds();
            stopBackgroundMusic(quick);
            markIntroShown();
            setIsPaused(false);
            isPausedRef.current = false;

            setFastCurtain(quick);
            setPhase("outro-opening");
            // Permitir que el navegador aplique el estado antes de abrir el telón
            window.requestAnimationFrame(() => {
                setCurtainState("open-wide");
            });

            if (!quick) {
                playCurtainWhoosh("open", isMutedRef.current);
            }

            const waitMs = reducedMotionRef.current ? 150 : quick ? 680 : 1150;
            transitionTimerRef.current = window.setTimeout(() => {
                setPhase("hidden");
                setFastCurtain(false);
                setCurrentIndex(0);
            }, waitMs);
        },
        [markIntroShown, stopBackgroundMusic]
    );

    /** Cierre dramático breve y luego gran apertura sobre la votación. */
    const finishWithCurtainCall = useCallback(() => {
        clearActTimer();
        clearTransitionTimer();
        stopAllSounds();
        stopBackgroundMusic(false);
        markIntroShown();
        setIsPaused(false);
        isPausedRef.current = false;

        if (reducedMotionRef.current) {
            setPhase("hidden");
            setCurrentIndex(0);
            return;
        }

        setFastCurtain(false);
        setPhase("outro-closing");
        setCurtainState("closed");
        playCurtainWhoosh("close", isMutedRef.current);

        transitionTimerRef.current = window.setTimeout(() => {
            setShowSeamFlash(true);
            window.setTimeout(() => setShowSeamFlash(false), 750);
            if (isSocial) {
                setPhase("social-endcard");
                return;
            }
            transitionTimerRef.current = window.setTimeout(() => {
                revealBallot(false);
            }, 420);
        }, 1050);
    }, [isSocial, markIntroShown, revealBallot, stopBackgroundMusic]);

    const scheduleActAdvance = useCallback(
        (delayMs: number, nextIndex: number) => {
            clearActTimer();
            actStartedAtRef.current = performance.now();
            actRemainingMsRef.current = delayMs;
            actTimerRef.current = window.setTimeout(() => {
                if (nextIndex >= acts.length) {
                    finishWithCurtainCall();
                } else {
                    playActRef.current(nextIndex);
                }
            }, delayMs);
        },
        [acts.length, finishWithCurtainCall]
    );

    const playAct = useCallback(
        (index: number) => {
            clearActTimer();
            stopAllSounds();

            if (index >= acts.length) {
                finishWithCurtainCall();
                return;
            }
            const clampedIndex = Math.max(0, index);
            setCurrentIndex(clampedIndex);
            setIsPaused(false);
            isPausedRef.current = false;

            const remainingFromHere =
                acts.slice(clampedIndex).reduce((acc, act) => acc + act.duration, 0) / 1000;
            setRemainingSec(Math.ceil(remainingFromHere));

            const act = acts[clampedIndex];
            if (act.audioPath && !isMutedRef.current) {
                playSoundWithReverb({
                    sound: act.audioPath,
                    volume: act.audioVolume ?? 0.92,
                    reverbAmount: act.reverbAmount ?? 0.4,
                }).catch(() => {
                    // Si falla audio/CORS, el texto y la escena siguen sin interrupción
                });
            }

            scheduleActAdvance(act.duration, clampedIndex + 1);
        },
        [acts, finishWithCurtainCall, scheduleActAdvance]
    );

    playActRef.current = playAct;

    /** Cierra el telón sobre la página de votación y prepara la portada. */
    const openTheaterGate = useCallback(() => {
        clearActTimer();
        clearTransitionTimer();
        stopAllSounds();
        stopBackgroundMusic(true);
        setCurrentIndex(0);
        setIsPaused(false);
        isPausedRef.current = false;
        setRemainingSec(Math.ceil(totalDurationMs / 1000));

        if (reducedMotionRef.current) {
            setCurtainState("closed");
            setPhase("gate");
            return;
        }

        setFastCurtain(false);
        setCurtainState("open-wide");
        setPhase("closing");

        // Doble rAF asegura que el browser pinte el telón abierto antes de cerrarlo
        window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => {
                setCurtainState("closed");
            });
        });

        transitionTimerRef.current = window.setTimeout(() => {
            setShowSeamFlash(true);
            window.setTimeout(() => setShowSeamFlash(false), 900);
            setPhase("gate");
        }, 1050);
    }, [stopBackgroundMusic, totalDurationMs]);

    /** El usuario presiona "Abrir telón": abre las cortinas y arranca el Acto I. */
    const startExperience = useCallback(() => {
        clearTransitionTimer();
        startBackgroundMusic();
        playCurtainWhoosh("open", isMutedRef.current);

        if (reducedMotionRef.current) {
            setCurtainState("framed");
            setPhase("playing");
            playAct(0);
            return;
        }

        setPhase("opening");
        setCurtainState("framed");

        transitionTimerRef.current = window.setTimeout(() => {
            setPhase("playing");
            playAct(0);
        }, 1150);
    }, [playAct, startBackgroundMusic]);

    const togglePause = useCallback(() => {
        if (phase !== "playing") return;
        const nextPaused = !isPausedRef.current;
        setIsPaused(nextPaused);
        isPausedRef.current = nextPaused;

        if (nextPaused) {
            const elapsed = performance.now() - actStartedAtRef.current;
            actRemainingMsRef.current = Math.max(250, actRemainingMsRef.current - elapsed);
            clearActTimer();
            musicRef.current?.pause();
        } else {
            scheduleActAdvance(actRemainingMsRef.current, currentIndex + 1);
            if (!isMutedRef.current && musicRef.current) {
                musicRef.current.play().catch(() => {});
            }
        }
    }, [currentIndex, phase, scheduleActAdvance]);

    const toggleMute = useCallback(() => {
        const next = !isMutedRef.current;
        setIsMuted(next);
        isMutedRef.current = next;
        if (next) {
            stopAllSounds();
            musicRef.current?.pause();
        } else if (phase === "playing" && !isPausedRef.current) {
            startBackgroundMusic();
        }
    }, [phase, startBackgroundMusic]);

    const handleStagePointerMove = (e: preact.JSX.TargetedPointerEvent<HTMLDivElement>) => {
        if (reducedMotionRef.current || e.pointerType !== "mouse") return;
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = (e.clientY / window.innerHeight) * 2 - 1;
        setParallax({ x: nx, y: ny });
    };

    // Comprobar primera visita + escuchar botón "Ver presentación"
    useEffect(() => {
        reducedMotionRef.current = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;
        preloadAudios();

        const checkFirstVisit = () => {
            if (forceShow) {
                openTheaterGate();
                return;
            }
            try {
                const shown = localStorage.getItem(STORAGE_KEY);
                if (!shown) {
                    openTheaterGate();
                }
            } catch {
                // Sin localStorage, no bloquear el acceso a la votación
            }
        };

        const handleReplay = () => {
            openTheaterGate();
        };

        checkFirstVisit();
        window.addEventListener(REPLAY_INTRO_EVENT, handleReplay);

        return () => {
            window.removeEventListener(REPLAY_INTRO_EVENT, handleReplay);
            clearActTimer();
            clearTransitionTimer();
            clearFadeInterval();
            stopAllSounds();
            stopBackgroundMusic(true);
        };
    }, [forceShow, openTheaterGate, stopBackgroundMusic]);

    // Contador regresivo suave durante la reproducción
    useEffect(() => {
        if (phase !== "playing" || isPaused) return;
        const intervalId = window.setInterval(() => {
            setRemainingSec((prev) => Math.max(0, prev - 1));
        }, 1000);
        return () => window.clearInterval(intervalId);
    }, [phase, isPaused]);

    // Controles de teclado + bloqueo de scroll del body
    useEffect(() => {
        if (phase === "hidden") return;

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                revealBallot(true);
                return;
            }
            if (phase === "social-endcard" && (e.key === "r" || e.key === "R")) {
                openTheaterGate();
                return;
            }
            if (phase === "playing") {
                if (e.key === "ArrowRight") {
                    playAct(currentIndex + 1);
                } else if (e.key === "ArrowLeft") {
                    playAct(currentIndex - 1);
                } else if (e.key === "m" || e.key === "M") {
                    toggleMute();
                } else if (e.key === " ") {
                    e.preventDefault();
                    togglePause();
                }
            }
        };

        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", onKeyDown);
        return () => {
            document.body.style.overflow = "";
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [phase, currentIndex, openTheaterGate, playAct, revealBallot, toggleMute, togglePause]);

    if (phase === "hidden") return null;

    const currentAct = acts[currentIndex] ?? acts[0];
    const minutes = Math.floor(remainingSec / 60);
    const seconds = remainingSec % 60;
    const isCurtainCovering =
        phase === "closing" ||
        phase === "gate" ||
        phase === "outro-closing" ||
        phase === "social-endcard";
    const isBackdropTransparent = phase === "closing" || phase === "outro-opening";
    const hideSocialChrome = isSocial && (phase === "playing" || phase === "opening" || phase === "outro-closing" || phase === "social-endcard");

    return createPortal(
        <div
            className={`fixed inset-0 h-dvh z-10000 flex items-center justify-center ${
                isVerticalFrame ? "bg-black" : ""
            }`}
        >
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Presentación teatral de SaltoAwards 2026"
            onPointerMove={handleStagePointerMove}
            className={`awards-curtain-stage relative text-white flex flex-col justify-between overflow-hidden ${
                isVerticalFrame
                    ? "h-dvh aspect-[9/16] max-w-full shadow-[0_0_90px_rgba(0,0,0,0.95)] ring-1 ring-white/10"
                    : "w-full h-dvh"
            }`}
        >
            {/* 1. Fondo del escenario (se oculta al cerrar inicialmente y al revelar la boleta) */}
            <div
                className={`absolute inset-0 bg-[#050408] pointer-events-none overflow-hidden transition-opacity duration-700 ${
                    isBackdropTransparent ? "opacity-0" : "opacity-100"
                }`}
                aria-hidden="true"
            >
                <div
                    className="absolute inset-0 bg-center bg-cover opacity-20 scale-110"
                    style={{ backgroundImage: "url('/images/awards-fondo.webp')" }}
                />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(229,190,106,0.1)_0%,rgba(5,4,8,0.84)_58%,#050408_94%)]" />
                <div className="awards-spotlight-beam opacity-85" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[720px] max-w-[140vw] h-[460px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(229,190,106,0.16),rgba(159,115,40,0.05)_48%,transparent_72%)] blur-3xl awards-halo" />
                <div className="awards-stage-floor absolute inset-x-0 bottom-0 h-56" />

                {INTRO_DUST.map((p, idx) => (
                    <span
                        key={idx}
                        className="awards-dust"
                        style={
                            {
                                left: p.left,
                                top: p.top,
                                width: `${p.size}px`,
                                height: `${p.size}px`,
                                animationDelay: p.delay,
                                animationDuration: p.dur,
                                "--dust-op": p.op,
                            } as preact.JSX.CSSProperties
                        }
                    />
                ))}
            </div>

            {/* 2. Barra superior (sobre la bambalina) */}
            <header
                className={`relative z-40 h-11 md:h-12 flex items-center justify-between px-4 sm:px-8 shrink-0 transition-opacity duration-500 ${
                    hideSocialChrome ||
                    (isCurtainCovering && phase !== "gate") ||
                    phase === "outro-opening"
                        ? "opacity-0 pointer-events-none"
                        : "opacity-100"
                }`}
            >
                <div className="flex items-center gap-2 text-white/80 font-rubik text-xs sm:text-sm drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                    <span className="inline-block size-1.5 rounded-full bg-[#e5be6a]" aria-hidden="true" />
                    <span className="font-medium tracking-wide text-[#f5e1a4]">SaltoAwards 2026</span>
                </div>

                <div className="flex items-center gap-1 sm:gap-2">
                    {phase === "playing" && (
                        <>
                            <span className="font-teko text-lg sm:text-xl tracking-widest text-white/70 tabular-nums pt-0.5 mr-0.5 sm:mr-1">
                                {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
                            </span>
                            <button
                                type="button"
                                onClick={togglePause}
                                aria-label={isPaused ? "Reanudar presentación" : "Pausar presentación"}
                                className="spring-press p-1.5 sm:p-2 rounded-lg text-white/75 hover:text-[#f5e1a4] hover:bg-black/35 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a]"
                            >
                                {isPaused ? <LucidePlay size={16} /> : <LucidePause size={16} />}
                            </button>
                            <button
                                type="button"
                                onClick={toggleMute}
                                aria-label={isMuted ? "Activar sonido" : "Silenciar presentación"}
                                className="spring-press p-1.5 sm:p-2 rounded-lg text-white/75 hover:text-[#f5e1a4] hover:bg-black/35 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a]"
                            >
                                {isMuted ? <LucideVolumeX size={16} /> : <LucideVolume2 size={16} />}
                            </button>
                        </>
                    )}

                    <button
                        type="button"
                        onClick={() => revealBallot(true)}
                        className="spring-press inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-rubik font-medium text-white/75 hover:text-white hover:bg-black/35 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a]"
                    >
                        <span className="hidden sm:inline">Saltar</span>
                        {phase === "playing" ? <LucideSkipForward size={15} /> : <LucideX size={15} />}
                    </button>
                </div>
            </header>

            {/* 3. Escena principal (detrás del telón durante cierre/portada; visible al abrir) */}
            <main
                className={`relative z-10 flex-1 min-h-0 flex flex-col items-center py-3 sm:py-4 overflow-y-auto text-center transition-opacity duration-500 ${
                    isVerticalFrame
                        ? "px-7"
                        : "px-6 sm:px-14 md:px-28 lg:px-32"
                } ${
                    phase === "playing" ? "opacity-100" : "opacity-0 pointer-events-none"
                }`}
            >
                {phase === "playing" && currentAct.showConstellation && (
                    <FloatingConstellation
                        items={constellation}
                        parallax={parallax}
                        mode="stage"
                        compact={isVerticalFrame}
                    />
                )}

                {phase === "playing" && (
                    <div
                        className={`my-auto relative z-10 w-full flex flex-col items-center justify-center py-2 ${
                            isVerticalFrame ? "scale-[1.12] max-w-[86%]" : ""
                        }`}
                    >
                        <div
                            key={currentAct.id}
                            className="awards-cine-in w-full flex flex-col items-center justify-center"
                        >
                            {currentAct.render({
                                userName: effectiveUserName,
                                constellation,
                                reel,
                                isPaused,
                            })}
                        </div>

                        {/* Subtítulo cinematográfico sincronizado con la narración */}
                        <div
                            key={`sub-${currentAct.id}`}
                            className="awards-sub-rise mt-6 max-w-2xl mx-auto px-2"
                        >
                            <p
                                className={`inline-block rounded-xl bg-black/55 border border-white/[0.08] backdrop-blur-md px-4 py-2 font-rubik italic font-light text-[#f5f2eb]/85 leading-relaxed ${
                                    isVerticalFrame ? "text-[13px]" : "text-xs sm:text-sm"
                                }`}
                            >
                                “{currentAct.subtitle}”
                            </p>
                        </div>
                    </div>
                )}
            </main>

            {/* 4. Telón teatral de terciopelo (dos paños + bambalina superior) */}
            <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden="true">
                <div
                    className="awards-curtain-panel awards-curtain-left"
                    data-state={curtainState}
                    data-speed={fastCurtain ? "fast" : undefined}
                />
                <div
                    className="awards-curtain-panel awards-curtain-right"
                    data-state={curtainState}
                    data-speed={fastCurtain ? "fast" : undefined}
                />

                {/* Destello dorado sutil en la costura al cerrarse el telón */}
                {showSeamFlash && (
                    <div className="awards-curtain-seam absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-24 bg-[radial-gradient(ellipse_at_center,rgba(255,243,201,0.55)_0%,rgba(229,190,106,0.18)_42%,transparent_72%)] blur-md" />
                )}

                {/* Bambalina / cenefa superior de teatro */}
                <div
                    className={`awards-curtain-pelmet absolute top-0 inset-x-0 h-11 md:h-12 transition-transform duration-700 ${
                        phase === "outro-opening" ? "-translate-y-full" : "translate-y-0"
                    }`}
                />
            </div>

            {/* 5. Portada sobre el telón cerrado con avatares flotantes seeded */}
            {phase === "gate" && (
                <div className="absolute inset-0 z-30 flex flex-col items-center px-6 sm:px-10 pt-14 pb-12 overflow-y-auto text-center">
                    {/* Haz de reflector teatral sobre el telón cerrado */}
                    <div
                        className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_55%_65%_at_50%_46%,rgba(245,225,164,0.16)_0%,rgba(68,10,22,0.18)_45%,rgba(8,2,4,0.72)_92%)]"
                        aria-hidden="true"
                    />

                    {/* Constelación de avatares flotantes (seed estable por usuario) */}
                    <FloatingConstellation
                        items={constellation}
                        parallax={parallax}
                        mode="gate"
                        compact={isVerticalFrame}
                    />

                    <div className="awards-cine-in my-auto relative z-10 flex flex-col items-center max-w-xl mx-auto py-2">
                        <div className="relative mb-4 sm:mb-5">
                            <div
                                className="absolute -inset-6 sm:-inset-9 rounded-full border border-[#e5be6a]/30 awards-ring-expand pointer-events-none"
                                aria-hidden="true"
                            />
                            <div
                                className="absolute -inset-4 sm:-inset-6 rounded-full bg-[radial-gradient(circle,rgba(245,225,164,0.34)_0%,rgba(212,162,76,0.1)_46%,transparent_72%)] blur-2xl pointer-events-none awards-halo"
                                aria-hidden="true"
                            />
                            <div className="awards-trophy-float relative">
                                <img
                                    src="/images/trofeo-awards.webp"
                                    alt="Trofeo SaltoAwards 2026"
                                    className="h-20 sm:h-28 lg:h-32 w-auto object-contain select-none drop-shadow-[0_22px_44px_rgba(229,190,106,0.42)]"
                                />
                            </div>
                        </div>

                        <h1 className="text-[clamp(2.35rem,8vw,4.5rem)] font-anton uppercase tracking-tight leading-[0.94] drop-shadow-[0_10px_28px_rgba(0,0,0,0.85)]">
                            <span className="text-white">#SaltoAwards</span>
                            <span className="awards-gold-text">2026</span>
                        </h1>
                        <p className="mt-3 sm:mt-4 font-rubik font-light text-sm sm:text-base lg:text-lg text-[#fff7df]/85 max-w-md leading-relaxed drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
                            Se cierra otro año de comunidad. Toma asiento, que el telón está por abrirse.
                        </p>

                        <div className="mt-6 sm:mt-7 flex flex-col sm:flex-row items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
                            <button
                                type="button"
                                onClick={startExperience}
                                className="awards-btn-gold spring-press w-full sm:w-auto inline-flex items-center justify-center gap-2.5 text-[#140f04] font-rubik font-semibold text-sm sm:text-base px-8 py-3 sm:py-3.5 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff7df] focus-visible:ring-offset-2 focus-visible:ring-offset-[#26040b]"
                            >
                                <LucidePlay size={17} className="fill-current" />
                                <span>Abrir telón</span>
                            </button>
                            {!isSocial && (
                                <button
                                    type="button"
                                    onClick={() => revealBallot(true)}
                                    className="spring-press w-full sm:w-auto inline-flex items-center justify-center gap-1.5 text-sm font-rubik font-medium text-white/75 hover:text-white px-5 py-2.5 sm:py-3 rounded-full hover:bg-black/30 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a]"
                                >
                                    <span>Ir directo a votar</span>
                                </button>
                            )}
                        </div>

                        {isSocial ? (
                            <div className="mt-5 flex flex-col items-center gap-2">
                                <div className="inline-flex items-center rounded-full border border-white/15 bg-black/45 p-1 backdrop-blur-md">
                                    <button
                                        type="button"
                                        onClick={() => setSocialFormat("vertical")}
                                        className={`px-3 py-1 rounded-full text-xs font-rubik font-medium transition-colors cursor-pointer ${
                                            socialFormat === "vertical"
                                                ? "bg-[#e5be6a] text-[#140f04]"
                                                : "text-white/70 hover:text-white"
                                        }`}
                                    >
                                        9:16 Reel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSocialFormat("fullscreen")}
                                        className={`px-3 py-1 rounded-full text-xs font-rubik font-medium transition-colors cursor-pointer ${
                                            socialFormat === "fullscreen"
                                                ? "bg-[#e5be6a] text-[#140f04]"
                                                : "text-white/70 hover:text-white"
                                        }`}
                                    >
                                        Pantalla completa
                                    </button>
                                </div>
                                <span className="text-[11px] font-rubik text-[#f5e1a4]/60">
                                    Sin controles durante la grabación · R repite, Esc sale
                                </span>
                            </div>
                        ) : (
                            effectiveUserName && (
                                <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-rubik text-[#f5e1a4]/70 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                                    <LucideSparkles size={13} />
                                    <span>Hecha para {effectiveUserName}</span>
                                </p>
                            )
                        )}
                    </div>
                </div>
            )}

            {/* 5b. Cierre limpio para grabación en redes (sin volver a la boleta) */}
            {phase === "social-endcard" && (
                <div className="absolute inset-0 z-30 flex flex-col items-center justify-center px-7 text-center">
                    <div
                        className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_55%_65%_at_50%_46%,rgba(245,225,164,0.16)_0%,rgba(68,10,22,0.18)_45%,rgba(8,2,4,0.72)_92%)]"
                        aria-hidden="true"
                    />
                    <div
                        className={`awards-cine-in relative z-10 flex flex-col items-center max-w-md mx-auto ${
                            isVerticalFrame ? "scale-[1.22]" : ""
                        }`}
                    >
                        <img
                            src="/images/trofeo-awards.webp"
                            alt="Trofeo SaltoAwards 2026"
                            className="h-28 w-auto object-contain select-none mb-5 drop-shadow-[0_22px_44px_rgba(229,190,106,0.42)]"
                        />
                        <h2 className="text-[clamp(2.4rem,7vw,4rem)] font-anton uppercase tracking-tight leading-[1.1] drop-shadow-[0_10px_28px_rgba(0,0,0,0.85)]">
                            <span className="text-white">#SaltoAwards</span>
                            <span className="awards-gold-text">2026</span>
                        </h2>
                        <p className="mt-3 font-rubik text-sm sm:text-base text-[#f5e1a4] font-medium tracking-wide drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                            saltouruguayserver.com/awards/vota
                        </p>
                    </div>
                </div>
            )}

            {/* 6. Franja inferior con timeline y navegación entre actos */}
            <footer
                className={`relative z-40 h-14 md:h-16 flex items-center justify-center px-4 sm:px-8 shrink-0 transition-opacity duration-500 ${
                    !hideSocialChrome && (phase === "playing" || phase === "gate")
                        ? "opacity-100"
                        : "opacity-0 pointer-events-none"
                }`}
            >
                {phase === "playing" ? (
                    <div className="w-full max-w-2xl flex items-center gap-2 sm:gap-3 bg-black/55 border border-white/[0.08] backdrop-blur-md rounded-full px-3 sm:px-4 py-1.5">
                        <button
                            type="button"
                            disabled={currentIndex === 0}
                            onClick={() => playAct(currentIndex - 1)}
                            aria-label="Acto anterior"
                            className="spring-press p-1.5 rounded-full text-white/70 hover:text-[#f5e1a4] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a]"
                        >
                            <LucideChevronLeft size={16} />
                        </button>

                        <div className="flex-1 flex items-center gap-1.5 sm:gap-2">
                            {acts.map((act, idx) => {
                                const isPast = idx < currentIndex;
                                const isActive = idx === currentIndex;
                                return (
                                    <button
                                        key={act.id}
                                        type="button"
                                        onClick={() => playAct(idx)}
                                        aria-label={`Ir al acto ${idx + 1}: ${act.label}`}
                                        title={act.label}
                                        className="group py-2.5 flex-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a] rounded"
                                    >
                                        <span className="block relative h-1 w-full rounded-full bg-white/15 overflow-hidden group-hover:bg-white/30 transition-colors">
                                            {isPast && <span className="absolute inset-0 bg-[#e5be6a]" />}
                                            {isActive && (
                                                <span
                                                    key={`${act.id}-${currentIndex}`}
                                                    className="absolute inset-0 bg-linear-to-r from-[#d4a24c] to-[#fff7df] awards-progress-fill"
                                                    style={{
                                                        animationDuration: `${act.duration}ms`,
                                                        animationPlayState: isPaused ? "paused" : "running",
                                                    }}
                                                />
                                            )}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={() => playAct(currentIndex + 1)}
                            aria-label={
                                currentIndex === acts.length - 1
                                    ? "Entrar a votar"
                                    : "Siguiente acto"
                            }
                            className="spring-press p-1.5 rounded-full text-white/70 hover:text-[#f5e1a4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a]"
                        >
                            <LucideChevronRight size={16} />
                        </button>
                    </div>
                ) : (
                    <span className="text-xs font-rubik text-[#f5e1a4]/55 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                        {isSocial
                            ? "Modo grabación neutro · sin nombre de usuario ni reglas"
                            : "Pulsa Esc para ir directo a votar"}
                    </span>
                )}
            </footer>
        </div>
        </div>,
        document.body
    );
};
