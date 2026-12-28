import { playSound, playSoundWithReverb, STREAMER_WARS_SOUNDS } from "@/consts/Sounds";
import { useEffect, useRef, useState } from "preact/hooks";
import { ShimmeringText } from "../ui/shadcn-io/shimmering-text";
import { CornerBrackets, FilmOverlay, LetterboxBars, SquidMarks } from "./cinematic/CinematicChrome";

export interface Episode {
    episode: number;
    title: string;
    subtitle: string;
    sound: string;
    duration: number;
}

export const EPISODES: Episode[] = [
    {
        episode: 0,
        title: "Episodio #0",
        subtitle: "¡Probemos esta cosa!",
        sound: STREAMER_WARS_SOUNDS.EPISODE_0,
        duration: 8000 // Le di 1s extra para acomodar el suspenso
    },
    {
        episode: 1,
        title: "Episodio #1",
        subtitle: "¡Sigan las instrucciones!",
        sound: STREAMER_WARS_SOUNDS.EPISODE_1,
        duration: 6000
    },
    {
        episode: 2,
        title: "Episodio 2",
        subtitle: "¡La batalla continúa!",
        sound: STREAMER_WARS_SOUNDS.EPISODE_2,
        duration: 6000
    },
    {
        episode: 3,
        title: "Episodio 3",
        subtitle: "¡El final se acerca!",
        sound: STREAMER_WARS_SOUNDS.EPISODE_3,
        duration: 6000
    }
];

interface JourneyTitleProps {
    episode: number;
    onEnd: () => void;
}

// Estados de nuestra secuencia de animación
type RevealStep = "entering" | "show-episode" | "show-subtitle" | "fade-out";

export const JourneyTitle = ({ episode, onEnd }: JourneyTitleProps) => {
    const [step, setStep] = useState<RevealStep>("entering");
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;

    const episodeData = EPISODES.find(e => e.episode === episode);

    useEffect(() => {
        if (!episodeData) {
            onEndRef.current();
            return;
        }

        // Reproducir el sonido de fondo
        playSound({ sound: STREAMER_WARS_SOUNDS.JOURNEY_TITLE_BG, volume: 0.4 });

        // Suena el impacto/ambiente inicial
        const audioTimer = setTimeout(() => {
            playSoundWithReverb({ sound: episodeData.sound, volume: 1, reverbAmount: 0.15 });
        }, 1000);

        // 1. Mostrar el número de episodio casi de inmediato
        const episodeTimer = setTimeout(() => setStep("show-episode"), 100);

        // 2. Esperar tensión para revelar el título/subtítulo
        const subtitleTimer = setTimeout(() => setStep("show-subtitle"), 2800);

        // 3. Iniciar el fade out general antes de terminar
        const fadeOutTimer = setTimeout(() => setStep("fade-out"), episodeData.duration - 800);

        // 4. Terminar y desmontar
        const endTimer = setTimeout(() => {
            onEndRef.current();
        }, episodeData.duration);

        return () => {
            clearTimeout(audioTimer);
            clearTimeout(episodeTimer);
            clearTimeout(subtitleTimer);
            clearTimeout(fadeOutTimer);
            clearTimeout(endTimer);
        };
    }, [episode, episodeData]);

    if (!episodeData) return null;

    const isOverlayVisible = step !== "fade-out";
    const isEpisodeVisible = step === "show-episode" || step === "show-subtitle";
    const isSubtitleVisible = step === "show-subtitle";

    return (
        <div
            className={`fixed inset-0 flex flex-col justify-center items-center z-9000 overflow-hidden transition-opacity duration-1000 ease-in-out ${isOverlayVisible ? 'opacity-100' : 'opacity-0'}`}
        >
            <div className="absolute inset-0 bg-[#030502]/98 backdrop-blur-xl" />
            <FilmOverlay glowColor="rgba(180,205,2,0.1)" zIndex="z-0" />
            <LetterboxBars size="lg" accent zIndex="z-20" />
            <CornerBrackets inset="inset-x-8 inset-y-20 md:inset-x-14 md:inset-y-28" zIndex="z-30" />

            {/* Flash sutil en el impacto del subtítulo */}
            {isSubtitleVisible && (
                <div
                    aria-hidden="true"
                    className="pointer-events-none fixed inset-0 z-10 bg-[#b4cd02] sw-flash-subtle"
                />
            )}

            <div className="relative z-20 flex flex-col items-center px-6 text-center">
                {/* Eyebrow + símbolos */}
                <div
                    className={`flex flex-col items-center gap-3 mb-8 transition-all duration-1000 ease-out ${isEpisodeVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}
                >
                    <SquidMarks size={18} strokeColor="#b4cd02" className="opacity-80" />
                    <span className="font-atomic italic text-lg md:text-xl tracking-[0.22em] text-[#b4cd02]/80 uppercase">
                        Guerra de Streamers
                    </span>
                </div>

                {/* NÚMERO DE EPISODIO */}
                <div
                    className={`transition-all duration-1000 ease-out transform ${isEpisodeVisible ? 'opacity-100 scale-100 tracking-[0.3em]' : 'opacity-0 scale-95 tracking-[0.15em]'}`}
                >
                    <ShimmeringText
                        wave
                        duration={2.2}
                        text={`[ ${episodeData.title.toUpperCase()} ]`}
                        className="text-4xl sm:text-6xl md:text-7xl font-squids text-white tracking-[0.25em] mb-8 drop-shadow-[0_0_24px_rgba(255,255,255,0.28)]"
                    />
                </div>

                {/* CONTENEDOR DEL SUBTÍTULO Y LÍNEA */}
                <div
                    className={`flex flex-col items-center transition-all duration-700 ease-out transform ${isSubtitleVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                >
                    <div
                        className={`w-[70vw] max-w-lg h-[2px] bg-linear-to-r from-transparent via-[#b4cd02] to-transparent mb-6 shadow-[0_0_22px_rgba(180,205,2,0.85)] ${isSubtitleVisible ? 'sw-line-expand' : ''}`}
                    />

                    <div className="flex items-center gap-4">
                        <span className="hidden sm:block w-6 h-px bg-[#b4cd02]/50" aria-hidden="true" />
                        <h2 className="text-2xl sm:text-3xl md:text-4xl font-teko tracking-[0.35em] font-semibold text-[#b4cd02] uppercase sw-text-glow">
                            {episodeData.subtitle}
                        </h2>
                        <span className="hidden sm:block w-6 h-px bg-[#b4cd02]/50" aria-hidden="true" />
                    </div>
                </div>
            </div>

            {/* Watermarks sutiles de esquina */}
            <span
                aria-hidden="true"
                className="pointer-events-none fixed bottom-24 md:bottom-28 left-12 font-atomic-extras text-5xl text-[#b4cd02] opacity-[0.07] -rotate-12 z-10"
            >
                &#x0050;
            </span>
            <span
                aria-hidden="true"
                className="pointer-events-none fixed top-24 md:top-28 right-12 font-atomic-extras text-5xl text-[#b4cd02] opacity-[0.07] rotate-12 z-10"
            >
                &#x0055;
            </span>
        </div>
    );
};
