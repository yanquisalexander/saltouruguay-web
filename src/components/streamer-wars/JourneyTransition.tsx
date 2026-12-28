import { CDN_PREFIX, playSound, playSoundWithReverb, stopAllSounds, STREAMER_WARS_SOUNDS } from "@/consts/Sounds";
import { cloneElement, type JSX, type RefObject } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { toast } from "sonner";
import type { Players } from "../admin/streamer-wars/Players";
import { actions } from "astro:actions";
import { gsap } from "gsap";
import { LogoWithSponsorsReveal } from "./LogoWithSponsorsReveal";
import { CornerBrackets, FilmOverlay, LetterboxBars, SquidMarks } from "./cinematic/CinematicChrome";

const CreditsRoll = ({ duration, players }: { duration: number, players?: Players[] }) => {
    const MODERATORS = ["TitoLeproso", "BradTerra", "xDiegoUY", "tapitabal", "Charly7"]
    const CONDUCTOR_NAME = "JulianMartinR";
    const PROGRAMMERS = ["Alexitoo_UY"];
    const DIRECTOR_AND_CREATOR = "Salto Uruguay";
    const COLLABORATORS = ["Yonivoy", "Big Bros", "HolyHosting", "Alexitoo.DEV", "Crea", "CreativeBox", "TRESDEUY (3DE)"]

    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (containerRef.current) {
            const container = containerRef.current;
            const fullHeight = container.scrollHeight;
            const viewportHeight = window.innerHeight;

            container.animate(
                [
                    { transform: `translateY(${viewportHeight}px)` },
                    { transform: `translateY(-${fullHeight}px)` }
                ],
                {
                    duration: duration,
                    easing: "linear",
                    iterations: 1,
                    fill: "forwards"
                }
            );
        }
    }, [duration]);

    return (
        <div
            class="absolute inset-0 z-9999 flex justify-center bg-black pointer-events-none animate-fade-in"
            style={{ animationDuration: "2000ms" }}
        >
            {/* El contenedor visible, que actúa como la ventana */}
            <div class="relative overflow-hidden w-full max-w-2xl flex justify-center">
                {/* Contenedor interno que es el que realmente scrollea */}
                <div
                    ref={containerRef}
                    class="flex flex-col items-center space-y-8 text-center text-neutral-300"
                >
                    <h2 class="font-atomic text-lime-500 text-4xl mt-12">Créditos</h2>

                    <div class="flex flex-col items-center space-y-2">
                        <h3 class="font-atomic text-neutral-400 text-2xl">Moderadores</h3>
                        <ul class="flex flex-wrap justify-center gap-x-4">
                            {MODERATORS.map((mod) => (
                                <li class="font-mono text-neutral-300 text-xl">{mod}</li>
                            ))}
                        </ul>
                    </div>

                    <div class="flex flex-col items-center space-y-2">
                        <h3 class="font-atomic text-neutral-400 text-2xl">Conductor</h3>
                        <span class="font-mono text-neutral-300 text-xl">{CONDUCTOR_NAME}</span>
                    </div>

                    <div class="flex flex-col items-center space-y-2">
                        <h3 class="font-atomic text-neutral-400 text-2xl">Programadores</h3>
                        <ul class="flex flex-wrap justify-center gap-x-4">
                            {PROGRAMMERS.map((prog) => (
                                <li class="font-mono text-neutral-300 text-xl">{prog}</li>
                            ))}
                        </ul>
                    </div>

                    <div class="flex flex-col items-center space-y-2">
                        <h3 class="font-atomic text-neutral-400 text-2xl">Director</h3>
                        <span class="font-mono text-neutral-300 text-xl">{DIRECTOR_AND_CREATOR}</span>
                    </div>

                    <div class="flex flex-col items-center space-y-2">
                        <h3 class="font-atomic text-neutral-400 text-2xl">Colaboradores</h3>
                        <ul class="grid grid-cols-2 gap-x-4 gap-y-2">
                            {COLLABORATORS.map((collab) => (
                                <li class="font-mono text-neutral-300 text-xl">{collab}</li>
                            ))}
                        </ul>
                    </div>

                    {
                        players && (
                            <div class="flex flex-col items-center space-y-2">
                                <h3 class="font-atomic text-neutral-400 text-2xl">Jugadores</h3>
                                <ul class="grid grid-cols-2 gap-x-4 gap-y-2">
                                    {players.map((player) => (
                                        <li class="font-mono text-neutral-300 text-xl">{player.displayName}</li>
                                    ))}
                                </ul>
                            </div>
                        )
                    }

                    {/* Espaciador final para terminar el scroll más suavemente */}
                    <div class="h-64"></div>
                </div>
            </div>
        </div>
    );
}


interface TextAndCompRefs {
    textRef: RefObject<HTMLDivElement | null>;
    componentRef: RefObject<HTMLDivElement | null>;
}

interface ScriptItem {
    text?: string;
    audioPath?: string;
    duration: number;
    component?: JSX.Element | ((props: any) => JSX.Element);
    fullScreen?: boolean;
    omitReverb?: boolean;
    volume?: number;
    execute?: () => void;
    timeline?: (tl: gsap.core.Timeline, refs: TextAndCompRefs) => void;
}

interface JourneyTransitionProps {
    phase: "start" | "finish";
    executeOnMount?: () => void;
    players?: Players[]
}

const ReverseCountUp = ({ target, initial, duration }: { target: number; initial: number; duration: number }) => {
    const [current, setCurrent] = useState(initial);

    useEffect(() => {
        let startTime = performance.now();
        let frame: number;

        const step = (timestamp: number) => {
            let progress = Math.min((timestamp - startTime) / duration, 1);
            let value = Math.round(initial - progress * (initial - target));

            setCurrent(value);

            if (progress < 1) {
                frame = requestAnimationFrame(step);
            }
        };

        frame = requestAnimationFrame(step);

        return () => cancelAnimationFrame(frame);
    }, [target, initial, duration]);

    return <span class="font-atomic text-lime-500 text-3xl py-2 border-y-4 border-lime-500">{current} Jugadores restantes</span>;
};

let TODAY_ELIMINATEDS: number[] = []
//component: <div class="animate-fade-in font-atomic text-lime-500 tracking-widest">¡Comienza la Guerra de Streamers!</div>

// Ejemplos de definición (ajusta texto, audioPath y duration según necesites)
export const JOURNEY_START_SCRIPT: ScriptItem[] = [
    /*{ duration: 3200, omitReverb: true },
     { text: "Bienvenidos, jugadores finalistas.", audioPath: "day3-start-1", duration: 4000 },
    { text: "En el comienzo, ustedes eran 50 jugadores.", audioPath: "day3-start-2", duration: 4000 },
    { text: "Streamers, llenos de deudas, con muchas horas frente a la pantalla, y con sueños de grandeza.", audioPath: "day3-start-3", duration: 7000 }, */
    /* {
        text: "Hoy, solo quedan 16 de ustedes.", audioPath: "day3-start-4", duration: 4000,
        component: <ReverseCountUp target={16} initial={50} duration={3000} />
    },
    { text: "34 jugadores fueron eliminados.", audioPath: "day3-start-5", duration: 4500, component: <span class="font-atomic text-neutral-400 text-3xl py-2 animate-zoom-in animate-duration-800">34 Jugadores eliminados</span> },
    { text: "Vosotros tenéis suerte de haber llegado hasta aquí.", audioPath: "day3-start-6", duration: 4000 },
    {
        text: "Pero solo uno de ustedes será el vencedor.", audioPath: "day3-start-7", duration: 3800,
    
        component: ({ players }: { players: Players[] }) => {
            return (
              
                <ul class="flex w-full max-w-4xl mb-12 overflow-scroll gap-x-4 flex-wrap justify-center mt-4" style={
                    {
                        scrollbarWidth: "none",
                        scrollbarColor: "transparent transparent",
                        scrollbarTrackColor: "transparent",
                        scrollSnapType: "x mandatory",
                        background: "linear-gradient(to right, transparent, black), linear-gradient(to left, transparent, black)",
                        padding: "0 1rem",
                        borderRadius: "0.5rem"
                    }}>
                    {players?.filter(player => !player.eliminated).map((player: Players) => (
                        <li class="flex flex-col items-center space-y-2">
                            <img src={player.avatar} alt="" class="grayscale-20 size-7 rounded-md" />
                            <span class="font-mono text-neutral-400 text-lg">#{player.playerNumber.toString().padStart(3, "0")}</span>
                        </li>
                    ))}
                </ul>
            );
        }
    },


    { text: "Mucha suerte, jugadores, la necesitarán.", audioPath: "day3-start-8", duration: 4800 },
 

    /* {
        text: "Atención, jugadores!. Sigan las instrucciones cuidadosamente. Estamos a punto de comenzar. ", audioPath: "day2-start-10", duration: 8000, execute: () => {
            setTimeout(() => {
                playSound({ sound: STREAMER_WARS_SOUNDS.NOTIFICATION, volume: 0.5 });
                toast.warning("¡Comienza la Guerra de Streamers!", {
                    description: "Procura estar atento a Discord y a las notificaciones del juego.",
                    richColors: true,
                    duration: 10000,
                    position: "bottom-center",
                    dismissible: true,

                });

            }, 8200);
        }
    }, */
    {
        component: <LogoWithSponsorsReveal />,
        duration: 6000,
        fullScreen: true
    }
];


export const JOURNEY_FINISH_SCRIPT: ScriptItem[] = [
    {
        duration: 3000, execute: () => actions.streamerWars.getTodayEliminatedPlayers().then(({ data }) => {
            TODAY_ELIMINATEDS = data?.todayEliminatedPlayers || [];
            console.log("Today eliminated players", TODAY_ELIMINATEDS);
        })
    },
    {
        text: "Después de días de batallas, traiciones y estrategias...",
        audioPath: "day3-finish-1", duration: 5000,
    },
    {
        text: "Hoy, hemos llegado al final de esta guerra.",
        audioPath: "day3-finish-2", duration: 4000,
    },
    {
        text: "Cincuenta streamers comenzaros este viaje, cada uno con un sueño... y con miedo a perderlo todo.",
        audioPath: "day3-finish-3", duration: 8200
    },
    {
        text: "Hoy, solo uno de ustedes es coronado como el campeón de la Guerra de Streamers: Edición Extrema.",
        audioPath: "day3-finish-4", duration: 7000
    },
    {
        text: "¡Felicidades al ganador! ¡Y gracias a todos los participantes por ser parte de esta experiencia!",
        audioPath: "day3-finish-5", duration: 8000,
        /* 
        */

        component: ({ players }: { players: Players[] }) => {
            const winner = players.filter(player => !player.eliminated && player.playerNumber < 50 && !TODAY_ELIMINATEDS.includes(player.playerNumber))[0];
            return (
                <div class="flex flex-col items-center space-y-4 pb-28">
                    <img src={winner?.avatar} alt="" class="size-20 rounded-md" />
                    <span class="font-mono text-neutral-400 text-lg">#{winner?.playerNumber.toString().padStart(3, "0")}</span>
                    <span class="font-atomic text-lime-500 text-3xl">¡{winner?.displayName}!</span>
                </div>
            );
        }
    },

    { duration: 28000, omitReverb: true, audioPath: "credit-roll-2", volume: 0.4, component: ({ players }: { players: Players[] }) => <CreditsRoll duration={29000} players={players} /> },


    /* component: ({ players }: { players: Players[] }) => (
         
 
                <ul class="grid grid-cols-5 gap-4 mb-32">
                {players?.filter(player => TODAY_ELIMINATEDS.includes(player.playerNumber)).map((player: Players, index) => (
                    <li class="flex flex-col items-center justify-center relative size-20 animate-fade-in-up duration-500"
                        style={{ animationDelay: `${index * 100}ms` }}
                    >
                        <img src={player.avatar} alt="" class="grayscale size-12" />
                        <span class="font-mono text-neutral-400 text-lg">#{player.playerNumber.toString().padStart(3, "0")}</span>
                        <span class="absolute inset-0 bg-black bg-opacity-50 font-atomic text-red-500 text-3xl aspect-square flex items-center justify-center">
                            X
                        </span>
                    </li>
                ))}
            </ul>
        ) */
];

export const CURRENT_DAY = 3;

const START_SCRIPT_FIRST_AUDIO_DELAY = 0;
const FINISH_SCRIPT_FIRST_AUDIO_DELAY = 0;

const PRELOAD_SOUNDS = () => {
    const allSounds = [...JOURNEY_START_SCRIPT, ...JOURNEY_FINISH_SCRIPT].map((item) => item.audioPath);
    allSounds.forEach((sound) => {
        if (!sound) return;
        console.log("Preloading sound", sound);
        const audio = new Audio(`${CDN_PREFIX}scripts/${sound}.mp3`);
        audio.preload = "auto";
    });

    const bgAudioFile = "day3-bg-start";
    const bgAudio = new Audio(`${CDN_PREFIX}scripts/${bgAudioFile}.mp3`);
    bgAudio.preload = "auto";

}

export const JourneyTransition = ({ phase, executeOnMount, players }: JourneyTransitionProps) => {
    const script: ScriptItem[] = phase === "start" ? JOURNEY_START_SCRIPT : JOURNEY_FINISH_SCRIPT;

    useEffect(() => {
        PRELOAD_SOUNDS();
    }, []);

    const [isVisible, setIsVisible] = useState(true);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [remainingTime, setRemainingTime] = useState(0);

    // Credits roll es para el último dia
    const isCreditsRoll = false// = phase === "finish" && currentIndex === script.length - 1;

    const containerRef = useRef<HTMLDivElement>(null);
    const textRef = useRef<HTMLDivElement>(null);
    const componentRef = useRef<HTMLDivElement>(null);
    const tlRef = useRef<gsap.core.Timeline | null>(null);

    useEffect(() => {
        if (executeOnMount) {
            executeOnMount();
        }

        if (tlRef.current) {
            tlRef.current.kill();
            tlRef.current = null;
        }

        const bgAudioFile = phase === "start" ? "day3-bg-start" : "day3-bg-finish";
        // playSound({ sound: `scripts/${bgAudioFile}`, volume: 0.28 });

        const firstDelay =
            phase === "start" ? START_SCRIPT_FIRST_AUDIO_DELAY : FINISH_SCRIPT_FIRST_AUDIO_DELAY;

        const tl = gsap.timeline({
            paused: true,
            onUpdate: () => {
                setRemainingTime(Math.max(0, (tl.totalDuration() - tl.time()) * 1000));
            },
            onComplete: () => {
                document.dispatchEvent(new CustomEvent("journey-transition-ended"));
                setIsVisible(false);
            },
        });

        tl.set(textRef.current, { opacity: 0, y: 20 });
        tl.set(componentRef.current, { opacity: 0, scale: 0.95 });

        if (firstDelay > 0) {
            tl.to({}, { duration: firstDelay / 1000 });
        }

        script.forEach((item, i) => {
            const isLastFinishItem = phase === "finish" && i === script.length - 1;

            tl.call(() => setCurrentIndex(i));

            if (isLastFinishItem) {
                tl.set(componentRef.current, { opacity: 1, scale: 1 });
            }

            tl.call(() => {
                if (item.audioPath) {
                    if (item.omitReverb) {
                        playSound({ sound: `scripts/${item.audioPath}`, volume: item.volume || 1 });
                    } else {
                        playSoundWithReverb({
                            sound: `scripts/${item.audioPath}`,
                            volume: item.volume || 1,
                            reverbAmount: phase === "start" ? 0.2 : 0.5,
                        });
                    }
                }
                if (item.execute) {
                    item.execute();
                }
            });
            tl.to({}, { duration: 0.05 });

            if (item.timeline) {
                item.timeline(tl, { textRef, componentRef });
            } else if (item.text || (item.component && !isLastFinishItem)) {
                if (item.text) {
                    tl.to(textRef.current, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" });
                }
                if (item.component && !isLastFinishItem) {
                    tl.to(componentRef.current, { opacity: 1, scale: 1, duration: 0.35, ease: "power2.out" }, item.text ? "<" : undefined);
                }

                const exitDuration = item.fullScreen ? 1.3 : 0.3;
                const hold = Math.max(0.1, (item.duration - 350 - exitDuration * 1000) / 1000);
                tl.to({}, { duration: hold });

                if (item.text) {
                    tl.to(textRef.current, { opacity: 0, y: -15, duration: 0.3, ease: "power2.in" });
                }
                if (item.component && !isLastFinishItem) {
                    if (item.fullScreen) {
                        tl.call(() => {
                            const container = componentRef.current;
                            if (!container) return;
                            const sponsors = container.querySelector<HTMLElement>('.sponsors-row');
                            const icons = container.querySelector<HTMLElement>('.icons-row');
                            const exitTl = gsap.timeline({ paused: true });
                            if (sponsors) exitTl.to(sponsors, { opacity: 0, y: 20, duration: 0.4, ease: "power2.in" });
                            if (icons) exitTl.to(icons, { opacity: 0, scale: 0.7, duration: 0.5, ease: "power2.in" }, "+=0.15");
                            exitTl.to(container, { opacity: 0, duration: 0.5, ease: "power2.in" }, "+=0.2");
                            exitTl.play();
                        });
                        tl.to({}, { duration: 1.3 });
                    } else {
                        tl.to(componentRef.current, { opacity: 0, scale: 0.95, duration: 0.3, ease: "power2.in" }, item.text ? "<" : undefined);
                    }
                }
            } else {
                tl.to({}, { duration: (item.duration - 50) / 1000 });
            }
        });

        tl.to(containerRef.current, { opacity: 0, duration: 0.5 });

        tlRef.current = tl;
        setRemainingTime(tl.totalDuration() * 1000);
        tl.play();

        return () => {
            if (tlRef.current) {
                stopAllSounds();
                tlRef.current.kill();
                tlRef.current = null;
            }
        };
    }, [phase, script, executeOnMount]);

    useEffect(() => {
        if (!import.meta.env.DEV) return;
        const handler = (e: KeyboardEvent) => {
            if (e.code === "Space") {
                e.preventDefault();
                stopAllSounds();
                if (tlRef.current) {
                    tlRef.current.progress(1);
                } else {
                    document.dispatchEvent(new CustomEvent("journey-transition-ended"));
                    setIsVisible(false);
                }
            }
        };
        addEventListener("keydown", handler);
        return () => removeEventListener("keydown", handler);
    }, []);

    if (!isVisible) return null;

    const minutes = Math.floor(remainingTime / 60000);
    const seconds = Math.floor((remainingTime % 60000) / 1000);

    return (
        <div
            ref={containerRef}
            className={`fixed inset-0 bg-[#030502] overflow-hidden animate-fade-in ${isCreditsRoll ? "" : "flex"} min-h-screen h-full flex-col justify-center items-center z-9000`}
        >
            <FilmOverlay glowColor="rgba(180,205,2,0.09)" zIndex="z-0" />
            {!script[currentIndex]?.fullScreen && (
                <>
                    <LetterboxBars size="md" accent zIndex="z-20" />
                    <CornerBrackets inset="inset-x-6 inset-y-16 md:inset-x-10 md:inset-y-24" zIndex="z-30" />
                </>
            )}

            {/* Timer / REC viewfinder badge */}
            <div className="fixed top-4 md:top-6 right-6 md:right-10 z-10001 flex items-center gap-2.5 px-3 py-1.5 bg-black/60 backdrop-blur-xs border border-[#b4cd02]/25 font-mono text-sm tracking-[0.2em] text-neutral-200 tabular-nums">
                <span className="size-2 rounded-full bg-[#b4cd02] animate-pulse shadow-[0_0_8px_#b4cd02]" aria-hidden="true" />
                <span>
                    {minutes.toString().padStart(2, "0")}:{seconds.toString().padStart(2, "0")}
                </span>
            </div>

            {import.meta.env.DEV && (
                <div className="fixed top-4 md:top-6 left-6 md:left-10 z-10001 font-mono text-[10px] text-neutral-500 tracking-[0.25em] uppercase px-2.5 py-1.5 bg-black/50 border border-white/10">
                    Espacio para omitir
                </div>
            )}

            {script[currentIndex]?.fullScreen ? (
                <div
                    ref={componentRef}
                    className="fixed inset-0 z-10020 h-screen w-full"
                >
                    {script[currentIndex]?.component && (() => {
                        return typeof script[currentIndex].component === "function"
                            ? cloneElement(script[currentIndex].component({ players }), { key: currentIndex })
                            : cloneElement(script[currentIndex].component as JSX.Element, { key: currentIndex });
                    })()}
                </div>
            ) : (
                <div className="relative z-20 p-8 text-white text-center flex flex-col items-center">
                    <header className="flex flex-col items-center gap-3">
                        <SquidMarks size={16} strokeColor="#b4cd02" className="opacity-70" />
                        <span className="font-atomic italic text-base md:text-lg tracking-[0.28em] text-[#b4cd02]/80 uppercase">
                            Guerra de Streamers
                        </span>
                        <h1 className="text-4xl sm:text-5xl md:text-6xl font-squids tracking-[0.22em] text-white uppercase drop-shadow-[0_0_24px_rgba(255,255,255,0.22)]">
                            {phase === "start" ? `Día #0${CURRENT_DAY}` : `Día #0${CURRENT_DAY} Finalizado`}
                        </h1>
                        <div className="w-48 sm:w-64 h-px bg-linear-to-r from-transparent via-[#b4cd02]/75 to-transparent mt-1 shadow-[0_0_12px_rgba(180,205,2,0.5)]" />
                    </header>
                    <div
                        ref={componentRef}
                        className={`mt-10 ${isCreditsRoll ? "fixed inset-0 z-9999 h-screen w-full" : ""}`}
                    >
                        {script[currentIndex]?.component && (() => {
                            return typeof script[currentIndex].component === "function"
                                ? cloneElement(script[currentIndex].component({ players }), { key: currentIndex })
                                : cloneElement(script[currentIndex].component as JSX.Element, { key: currentIndex });
                        })()}
                    </div>
                </div>
            )}

            {!script[currentIndex]?.fullScreen && (
                <>
                    {/* Subtítulo estilo cine */}
                    <div
                        ref={textRef}
                        className="fixed bottom-28 md:bottom-36 z-30 max-w-[90vw] md:max-w-[64ch] px-6 py-3 font-mono text-center text-white text-base sm:text-lg tracking-wider leading-relaxed bg-linear-to-r from-transparent via-black/80 to-transparent border-y border-[#b4cd02]/25"
                        style={{ textShadow: "0 2px 14px rgba(0,0,0,0.95)" }}
                    >
                        {script[currentIndex]?.text || ''}
                    </div>

                    {!isCreditsRoll && (
                        <h2 className="z-30 text-xl fixed bottom-16 md:bottom-24 inset-x-0 font-atomic italic text-center mx-auto text-[#b4cd02]/45 select-none -skew-y-3 pointer-events-none">
                            <span className="tracking-[0.22em]">Guerra de Streamers</span>
                        </h2>
                    )}

                    <span className="pointer-events-none fixed bottom-28 md:bottom-36 text-5xl opacity-[0.14] rotate-12 select-none right-10 md:right-16 font-atomic-extras text-[#b4cd02] z-10" aria-hidden="true">
                        &#x0055;
                    </span>
                    <span className="pointer-events-none fixed bottom-36 md:bottom-48 text-5xl opacity-[0.14] -rotate-12 select-none left-10 md:left-16 font-atomic-extras text-[#b4cd02] z-10" aria-hidden="true">
                        &#x0050;
                    </span>
                </>
            )}
        </div>
    );
};
