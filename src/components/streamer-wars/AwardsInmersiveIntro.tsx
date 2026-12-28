import { CDN_PREFIX, playSoundWithReverb, stopAllSounds } from "@/consts/Sounds";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import {
    LucideCheckCircle2,
    LucideClock,
    LucideListOrdered,
    LucidePlay,
    LucideSkipForward,
    LucideVolume2,
    LucideVolumeX,
    LucideX,
} from "lucide-preact";
import { createPortal } from "preact/compat";

interface ScriptItem {
    id: string;
    duration: number;
    audioPath?: string;
    audioVolume?: number;
    reverbAmount?: number;
    render: () => preact.JSX.Element;
}

const STORAGE_KEY = "awards-2026-inmersive-shown";
export const REPLAY_INTRO_EVENT = "awards:replay-intro";

const INTRO_DUST = [
    { left: "10%", top: "78%", size: 2, delay: "0s", dur: "11s", op: 0.4 },
    { left: "22%", top: "64%", size: 3, delay: "-3s", dur: "14s", op: 0.28 },
    { left: "34%", top: "82%", size: 2, delay: "-1s", dur: "12s", op: 0.35 },
    { left: "48%", top: "70%", size: 2, delay: "-5s", dur: "15s", op: 0.24 },
    { left: "62%", top: "84%", size: 3, delay: "-2s", dur: "13s", op: 0.32 },
    { left: "74%", top: "66%", size: 2, delay: "-4s", dur: "10s", op: 0.42 },
    { left: "86%", top: "76%", size: 2, delay: "-6s", dur: "14s", op: 0.3 },
    { left: "16%", top: "36%", size: 2, delay: "-2.5s", dur: "16s", op: 0.22 },
    { left: "80%", top: "30%", size: 2, delay: "-1.5s", dur: "13s", op: 0.25 },
];

const INTRO_SCRIPT: ScriptItem[] = [
    {
        id: "title",
        duration: 4200,
        // Sin audio propio: la música de fondo (`scripts/awards-intro`, ~44s)
        // suena como pista continua durante toda la intro, no atada a este slide.
        render: () => (
            <div className="flex flex-col items-center justify-center">
                <div className="relative mb-6 md:mb-8">
                    <div
                        className="absolute -inset-8 rounded-full border border-[#e5be6a]/25 awards-ring-expand pointer-events-none"
                        aria-hidden="true"
                    />
                    <div
                        className="absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(245,225,164,0.34)_0%,rgba(212,162,76,0.1)_46%,transparent_72%)] blur-2xl pointer-events-none awards-halo"
                        aria-hidden="true"
                    />
                    <div className="awards-trophy-float relative">
                        <img
                            src="/images/trofeo-awards.webp"
                            alt="Trofeo SaltoAwards 2026"
                            className="h-32 sm:h-40 md:h-48 w-auto object-contain select-none drop-shadow-[0_24px_48px_rgba(229,190,106,0.38)]"
                        />
                    </div>
                </div>

                <h1 className="text-6xl sm:text-7xl md:text-9xl font-anton uppercase tracking-tight leading-[0.92] text-white">
                    Salto<span className="awards-gold-text">Awards</span>
                </h1>
                <div className="relative mt-3 flex items-center gap-4">
                    <span className="h-px w-10 sm:w-16 bg-linear-to-r from-transparent to-[#e5be6a]/70" aria-hidden="true" />
                    <span className="font-teko text-3xl sm:text-4xl md:text-5xl tracking-[0.28em] text-[#f5e1a4] leading-none">
                        2026
                    </span>
                    <span className="h-px w-10 sm:w-16 bg-linear-to-l from-transparent to-[#e5be6a]/70" aria-hidden="true" />
                </div>
            </div>
        ),
    },
    {
        id: "welcome-1",
        duration: 6000,
        audioPath: "scripts/bienvenida-awards-1",
        audioVolume: 0.9,
        reverbAmount: 0.42,
        render: () => (
            <div className="flex flex-col items-center max-w-3xl mx-auto">
                <p className="text-3xl sm:text-4xl md:text-6xl font-anton uppercase tracking-tight text-white leading-[1.08] text-balance">
                    Bienvenidos a la ceremonia de premiación más esperada del año
                </p>
                <div className="mt-8 h-px w-24 bg-linear-to-r from-transparent via-[#e5be6a]/80 to-transparent" aria-hidden="true" />
            </div>
        ),
    },
    {
        id: "welcome-2",
        duration: 5200,
        audioPath: "scripts/bienvenida-awards-2",
        audioVolume: 0.9,
        reverbAmount: 0.42,
        render: () => (
            <div className="flex flex-col items-center max-w-3xl mx-auto">
                <p className="text-2xl sm:text-3xl md:text-5xl font-rubik font-light text-[#f5f2eb] leading-snug text-balance">
                    Prepárense para celebrar los logros más destacados de nuestra comunidad.
                </p>
                <div className="relative mt-8 h-px w-36 overflow-hidden bg-white/15" aria-hidden="true">
                    <div className="absolute inset-y-0 w-16 bg-linear-to-r from-transparent via-[#f5e1a4] to-transparent awards-sheen-line" />
                </div>
            </div>
        ),
    },
    {
        id: "rules",
        duration: 21000,
        audioPath: "scripts/bienvenida-awards-reglas",
        audioVolume: 0.9,
        reverbAmount: 0.35,
        render: () => (
            <div className="w-full max-w-2xl mx-auto text-left">
                <div className="text-center mb-7 md:mb-9">
                    <h3 className="text-4xl sm:text-5xl md:text-6xl font-anton uppercase tracking-tight awards-gold-text leading-none">
                        Reglas de votación
                    </h3>
                </div>

                <div className="awards-frame rounded-2xl p-5 sm:p-7 md:p-8 space-y-5 sm:space-y-6">
                    <div className="flex items-start gap-4 sm:gap-5">
                        <div className="shrink-0 p-2.5 rounded-xl bg-[#e5be6a]/12 border border-[#e5be6a]/25 text-[#f5e1a4]">
                            <LucideCheckCircle2 size={22} />
                        </div>
                        <div>
                            <h4 className="font-rubik font-semibold text-base sm:text-lg text-white">
                                Hasta 2 nominados por categoría
                            </h4>
                            <p className="font-rubik text-sm sm:text-base text-white/65 font-light mt-0.5 leading-relaxed">
                                Debes elegir al menos uno en cada categoría para poder confirmar tu boleta.
                            </p>
                        </div>
                    </div>

                    <div className="h-px bg-white/[0.07]" aria-hidden="true" />

                    <div className="flex items-start gap-4 sm:gap-5">
                        <div className="shrink-0 p-2.5 rounded-xl bg-[#e5be6a]/12 border border-[#e5be6a]/25 text-[#f5e1a4]">
                            <LucideListOrdered size={22} />
                        </div>
                        <div>
                            <h4 className="font-rubik font-semibold text-base sm:text-lg text-white">
                                Tu orden define el puntaje
                            </h4>
                            <p className="font-rubik text-sm sm:text-base text-white/65 font-light mt-0.5 leading-relaxed">
                                Tu elección <span className="text-[#f5e1a4] font-medium">#1 suma 1 punto</span> y tu elección <span className="text-[#e5be6a] font-medium">#2 suma 0.5 puntos</span>.
                            </p>
                        </div>
                    </div>

                    <div className="h-px bg-white/[0.07]" aria-hidden="true" />

                    <div className="flex items-start gap-4 sm:gap-5">
                        <div className="shrink-0 p-2.5 rounded-xl bg-[#e5be6a]/12 border border-[#e5be6a]/25 text-[#f5e1a4]">
                            <LucideClock size={22} />
                        </div>
                        <div>
                            <h4 className="font-rubik font-semibold text-base sm:text-lg text-white">
                                Tómate tu tiempo
                            </h4>
                            <p className="font-rubik text-sm sm:text-base text-white/65 font-light mt-0.5 leading-relaxed">
                                Tu borrador se guarda automáticamente. Una vez enviados, los votos no se pueden modificar.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        ),
    },
    {
        id: "finale",
        duration: 6500,
        audioPath: "scripts/bienvenida-awards-3",
        audioVolume: 0.9,
        reverbAmount: 0.45,
        render: () => (
            <div className="flex flex-col items-center max-w-2xl mx-auto">
                <p className="text-4xl sm:text-5xl md:text-7xl font-anton uppercase tracking-tight leading-[0.98] awards-gold-text">
                    ¡Que comience la votación!
                </p>
                <p className="text-sm sm:text-base md:text-lg font-rubik font-light text-white/70 mt-5 max-w-lg leading-relaxed">
                    Tus votos ayudarán a definir quiénes se llevan el trofeo este año.
                </p>
                <div className="mt-8 h-px w-32 bg-linear-to-r from-transparent via-[#f5e1a4]/75 to-transparent" aria-hidden="true" />
            </div>
        ),
    },
];

const PRELOAD_SOUNDS = () => {
    INTRO_SCRIPT.forEach((item) => {
        if (!item.audioPath) return;
        const audio = new Audio(`${CDN_PREFIX}${item.audioPath}.mp3`);
        audio.preload = "auto";
    });
    // Música de fondo continua de toda la intro
    const music = new Audio(`${CDN_PREFIX}scripts/awards-intro.mp3`);
    music.preload = "auto";
};

type IntroPhase = "hidden" | "gate" | "playing" | "fading";

export const AwardsInmersiveIntro = () => {
    const [phase, setPhase] = useState<IntroPhase>("hidden");
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isMuted, setIsMuted] = useState(false);
    const [remainingSec, setRemainingSec] = useState(0);

    const timeoutRef = useRef<number | null>(null);
    const musicRef = useRef<HTMLAudioElement | null>(null);
    const isMutedRef = useRef(false);
    const totalDurationMs = INTRO_SCRIPT.reduce((acc, item) => acc + item.duration, 0);

    const clearTimer = () => {
        if (timeoutRef.current !== null) {
            window.clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }
    };

    const stopBackgroundMusic = useCallback(() => {
        const music = musicRef.current;
        if (music) {
            music.pause();
            music.currentTime = 0;
        }
    }, []);

    const startBackgroundMusic = useCallback(() => {
        if (isMutedRef.current) return;
        if (!musicRef.current) {
            const audio = new Audio(`${CDN_PREFIX}scripts/awards-intro.mp3`);
            audio.volume = 0.14;
            audio.preload = "auto";
            musicRef.current = audio;
        }
        const music = musicRef.current;
        music.currentTime = 0;
        music.play().catch(() => {
            // Si el navegador bloquea el audio, las voces siguen sin música de fondo
        });
    }, []);

    const finishIntro = useCallback(() => {
        clearTimer();
        stopAllSounds();
        stopBackgroundMusic();
        try {
            localStorage.setItem(STORAGE_KEY, "true");
        } catch {
            // Ignorar si localStorage no está disponible
        }
        setPhase("fading");
        window.setTimeout(() => {
            setPhase("hidden");
            setCurrentIndex(0);
        }, 550);
    }, [stopBackgroundMusic]);

    const playScene = useCallback(
        (index: number) => {
            clearTimer();
            stopAllSounds();

            if (index >= INTRO_SCRIPT.length) {
                finishIntro();
                return;
            }

            setCurrentIndex(index);
            const remainingFromHere =
                INTRO_SCRIPT.slice(index).reduce((acc, item) => acc + item.duration, 0) / 1000;
            setRemainingSec(Math.ceil(remainingFromHere));

            const item = INTRO_SCRIPT[index];
            if (item.audioPath && !isMutedRef.current) {
                playSoundWithReverb({
                    sound: item.audioPath,
                    volume: item.audioVolume ?? 0.9,
                    reverbAmount: item.reverbAmount ?? 0.4,
                }).catch(() => {
                    // Si falla audio/CORS/autoplay, la secuencia visual continúa sin interrupciones
                });
            }

            timeoutRef.current = window.setTimeout(() => {
                playScene(index + 1);
            }, item.duration);
        },
        [finishIntro]
    );

    const startExperience = useCallback(() => {
        startBackgroundMusic();
        setPhase("playing");
        playScene(0);
    }, [playScene, startBackgroundMusic]);

    const toggleMute = () => {
        const next = !isMuted;
        setIsMuted(next);
        isMutedRef.current = next;
        if (next) {
            // Silenciar voces y pausar (sin reiniciar) la música de fondo
            stopAllSounds();
            musicRef.current?.pause();
        } else if (musicRef.current) {
            musicRef.current.play().catch(() => {});
        } else {
            startBackgroundMusic();
        }
    };

    // Comprobar si es la primera vez + escuchar replay manual
    useEffect(() => {
        PRELOAD_SOUNDS();

        const checkFirstVisit = () => {
            try {
                const shown = localStorage.getItem(STORAGE_KEY);
                if (!shown) {
                    setRemainingSec(Math.ceil(totalDurationMs / 1000));
                    setPhase("gate");
                }
            } catch {
                // Sin localStorage, no bloquear al usuario
            }
        };

        const handleReplay = () => {
            clearTimer();
            stopAllSounds();
            stopBackgroundMusic();
            setCurrentIndex(0);
            setRemainingSec(Math.ceil(totalDurationMs / 1000));
            setPhase("gate");
        };

        checkFirstVisit();
        window.addEventListener(REPLAY_INTRO_EVENT, handleReplay);

        return () => {
            window.removeEventListener(REPLAY_INTRO_EVENT, handleReplay);
            clearTimer();
            stopAllSounds();
            stopBackgroundMusic();
        };
    }, [totalDurationMs, stopBackgroundMusic]);

    // Contador regresivo suave cuando está reproduciendo
    useEffect(() => {
        if (phase !== "playing") return;
        const intervalId = window.setInterval(() => {
            setRemainingSec((prev) => Math.max(0, prev - 1));
        }, 1000);
        return () => window.clearInterval(intervalId);
    }, [phase]);

    // Tecla Escape para salir
    useEffect(() => {
        if (phase === "hidden" || phase === "fading") return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                finishIntro();
            }
        };
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", onKeyDown);
        return () => {
            document.body.style.overflow = "";
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [phase, finishIntro]);

    if (phase === "hidden") return null;

    const currentItem = INTRO_SCRIPT[currentIndex];
    const minutes = Math.floor(remainingSec / 60);
    const seconds = remainingSec % 60;

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Presentación de SaltoAwards 2026"
            className={`fixed inset-0 z-10000 bg-[#050408] text-white flex flex-col justify-between overflow-hidden transition-opacity duration-500 ease-[var(--ease-out-expo)] ${
                phase === "fading" ? "opacity-0 pointer-events-none" : "opacity-100"
            }`}
        >
            {/* Escenario cinematográfico de fondo */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
                <div
                    className="absolute inset-0 bg-center bg-cover opacity-20 scale-110"
                    style={{ backgroundImage: "url('/images/awards-fondo.webp')" }}
                />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(229,190,106,0.1)_0%,rgba(5,4,8,0.82)_58%,#050408_92%)]" />
                <div className="awards-spotlight-beam opacity-80" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[680px] max-w-[140vw] h-[440px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(229,190,106,0.16),rgba(159,115,40,0.05)_48%,transparent_72%)] blur-3xl awards-halo" />

                {INTRO_DUST.map((p, idx) => (
                    <span
                        key={idx}
                        className="awards-dust"
                        style={`left:${p.left};top:${p.top};width:${p.size}px;height:${p.size}px;animation-delay:${p.delay};animation-duration:${p.dur};--dust-op:${p.op};`}
                    />
                ))}
            </div>

            {/* Franja superior letterbox 2.39:1 */}
            <div className="relative z-20 h-14 md:h-16 bg-black/95 border-b border-white/[0.06] flex items-center justify-between px-4 sm:px-8 shrink-0">
                <div className="flex items-center gap-2.5 text-white/65 font-rubik text-xs sm:text-sm">
                    <span className="inline-block size-1.5 rounded-full bg-[#e5be6a]" aria-hidden="true" />
                    <span className="font-medium tracking-wide text-[#f5e1a4]">SaltoAwards 2026</span>
                </div>

                <div className="flex items-center gap-2 sm:gap-3">
                    {phase === "playing" && (
                        <>
                            <span className="font-teko text-xl tracking-widest text-white/55 tabular-nums pt-0.5">
                                {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
                            </span>
                            <button
                                type="button"
                                onClick={toggleMute}
                                aria-label={isMuted ? "Activar sonido" : "Silenciar intro"}
                                className="spring-press p-2 rounded-lg text-white/70 hover:text-[#f5e1a4] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a]"
                            >
                                {isMuted ? <LucideVolumeX size={18} /> : <LucideVolume2 size={18} />}
                            </button>
                        </>
                    )}

                    <button
                        type="button"
                        onClick={finishIntro}
                        className="spring-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-rubik font-medium text-white/65 hover:text-white hover:bg-white/[0.07] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a]"
                    >
                        <span className="hidden sm:inline">Saltar intro</span>
                        <span className="sm:hidden">Saltar</span>
                        {phase === "playing" ? <LucideSkipForward size={15} /> : <LucideX size={15} />}
                    </button>
                </div>
            </div>

            {/* Escena central */}
            <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 sm:px-10 py-8 text-center">
                {phase === "gate" ? (
                    <div className="awards-cine-in flex flex-col items-center max-w-xl mx-auto">
                        <div className="relative mb-7">
                            <div
                                className="absolute -inset-9 rounded-full border border-[#e5be6a]/20 awards-ring-expand pointer-events-none"
                                aria-hidden="true"
                            />
                            <div
                                className="absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(245,225,164,0.3)_0%,rgba(212,162,76,0.08)_46%,transparent_72%)] blur-2xl pointer-events-none awards-halo"
                                aria-hidden="true"
                            />
                            <div className="awards-trophy-float relative">
                                <img
                                    src="/images/trofeo-awards.webp"
                                    alt="Trofeo SaltoAwards 2026"
                                    className="h-28 sm:h-36 w-auto object-contain select-none drop-shadow-[0_20px_42px_rgba(229,190,106,0.35)]"
                                />
                            </div>
                        </div>

                        <h1 className="text-5xl sm:text-6xl md:text-7xl font-anton uppercase tracking-tight leading-[0.94]">
                            <span className="text-white">#SaltoAwards</span>
                            <span className="awards-gold-text">2026</span>
                        </h1>
                        <p className="mt-4 font-rubik font-light text-base sm:text-lg text-white/70 max-w-md leading-relaxed">
                            Antes de emitir tus votos, vive la presentación oficial de la gala y conoce cómo funciona la puntuación.
                        </p>

                        <div className="mt-9">
                            <button
                                type="button"
                                onClick={startExperience}
                                className="awards-btn-gold spring-press inline-flex items-center justify-center gap-2.5 text-[#140f04] font-rubik font-semibold text-sm sm:text-base px-8 py-3.5 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff7df] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050408]"
                            >
                                <LucidePlay size={17} className="fill-current" />
                                <span>Iniciar experiencia</span>
                            </button>
                        </div>

                        <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-rubik text-white/40">
                            <LucideVolume2 size={13} />
                            <span>Incluye audio narrado · aprox. {Math.ceil(totalDurationMs / 1000)} segundos</span>
                        </p>
                    </div>
                ) : (
                    <div key={currentItem.id} className="awards-cine-in w-full flex flex-col items-center justify-center">
                        {currentItem.render()}
                    </div>
                )}
            </main>

            {/* Franja inferior letterbox 2.39:1 con línea de progreso segmentada */}
            <div className="relative z-20 h-14 md:h-16 bg-black/95 border-t border-white/[0.06] flex items-center justify-center px-4 sm:px-8 shrink-0">
                {phase === "playing" ? (
                    <div className="w-full max-w-xl flex items-center gap-2">
                        {INTRO_SCRIPT.map((item, idx) => {
                            const isPast = idx < currentIndex;
                            const isActive = idx === currentIndex;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => playScene(idx)}
                                    aria-label={`Ir a escena ${idx + 1} de ${INTRO_SCRIPT.length}`}
                                    className="group py-3 flex-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a] rounded"
                                >
                                    <span className="block relative h-1 w-full rounded-full bg-white/15 overflow-hidden group-hover:bg-white/25 transition-colors">
                                        {isPast && <span className="absolute inset-0 bg-[#e5be6a]" />}
                                        {isActive && (
                                            <span
                                                key={`${item.id}-${currentIndex}`}
                                                className="absolute inset-0 bg-linear-to-r from-[#d4a24c] to-[#fff7df] awards-progress-fill"
                                                style={{ animationDuration: `${item.duration}ms` }}
                                            />
                                        )}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                ) : (
                    <span className="text-xs font-rubik text-white/35">
                        Pulsa Esc en cualquier momento para saltar
                    </span>
                )}
            </div>
        </div>,
        document.body
    );
};
