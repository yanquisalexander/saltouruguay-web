import type { Players } from "../admin/streamer-wars/Players";
import type { Session } from "@auth/core/types";
import { CornerBrackets, FilmOverlay, LetterboxBars, SquidMarks } from "./cinematic/CinematicChrome";

interface WaitingScreenProps {
    players: Players[];
    expectedPlayers: number;
    session?: Session;
}

export const WaitingScreen = ({ players, expectedPlayers = 50 }: WaitingScreenProps) => {
    const nonAdminPlayers = players.filter((p) => !p.admin);
    const onlineCount = nonAdminPlayers.filter((p: any) => typeof p.online === 'boolean' ? p.online : true).length;
    const pct = Math.min(100, (onlineCount / Math.max(1, expectedPlayers)) * 100);

    return (
        <div className="fixed inset-0 z-50 bg-[#030502] flex flex-col items-center justify-center overflow-hidden">
            <FilmOverlay glowColor="rgba(180,205,2,0.09)" zIndex="z-0" />
            <LetterboxBars size="sm" accent zIndex="z-20" />
            <CornerBrackets inset="inset-x-6 inset-y-12 md:inset-x-10 md:inset-y-16" zIndex="z-30" />

            {/* Eyebrow superior */}
            <div class="pointer-events-none fixed top-12 md:top-16 inset-x-0 z-30 flex items-center justify-center">
                <span class="font-mono text-[10px] tracking-[0.45em] text-[#b4cd02]/60 uppercase">
                    Sala de Espera // Acceso Restringido
                </span>
            </div>

            <div class="relative z-20 flex flex-col items-center justify-center gap-10 px-6 text-center">
                {/* Símbolos Squid */}
                <SquidMarks size={18} strokeColor="#b4cd02" className="opacity-70 -mb-2" />

                {/* Título */}
                <div class="relative">
                    <h3 class="font-atomic italic text-4xl sm:text-5xl text-white/90 tracking-wide select-none drop-shadow-[0_4px_20px_rgba(0,0,0,0.8)]">
                        Guerra de <span class="text-[#b4cd02] sw-text-glow">Streamers</span>
                    </h3>
                    <span class="absolute -top-6 -right-8 font-atomic-extras text-2xl text-[#b4cd02] opacity-25" aria-hidden="true">
                        &#x0055;
                    </span>
                </div>

                {/* Divisor horizontal */}
                <div class="w-48 h-px bg-linear-to-r from-transparent via-[#b4cd02]/50 to-transparent" />

                {/* Contador */}
                <div class="flex items-center gap-6 sm:gap-8">
                    <span class="font-atomic-extras text-3xl sm:text-4xl text-[#b4cd02]/30" aria-hidden="true">
                        &#x005B;
                    </span>
                    <div class="flex flex-col items-center min-w-[140px]">
                        <span
                            class="font-anton text-7xl sm:text-8xl text-white tracking-[0.08em] leading-none tabular-nums drop-shadow-[0_0_24px_rgba(180,205,2,0.18)]"
                            aria-live="polite"
                            aria-label={`${onlineCount} de ${expectedPlayers} jugadores`}
                        >
                            {onlineCount.toString().padStart(2, '0')}
                        </span>
                        <div
                            class="relative h-[3px] w-full bg-neutral-900 mt-4 border border-white/5 overflow-hidden"
                            role="progressbar"
                            aria-valuenow={onlineCount}
                            aria-valuemin={0}
                            aria-valuemax={expectedPlayers}
                        >
                            <div
                                class="h-full bg-[#b4cd02] transition-all duration-500 ease-out shadow-[0_0_12px_rgba(180,205,2,0.8)]"
                                style={{ width: `${pct}%` }}
                            />
                        </div>
                        <span class="font-teko text-xl text-neutral-500 tracking-[0.35em] mt-2 uppercase tabular-nums">
                            DE {expectedPlayers} JUGADORES
                        </span>
                    </div>
                    <span class="font-atomic-extras text-3xl sm:text-4xl text-[#b4cd02]/30" aria-hidden="true">
                        &#x005D;
                    </span>
                </div>

                {/* Estado */}
                <div class="flex items-center gap-3 px-4 py-1.5 border border-[#b4cd02]/20 bg-black/40 backdrop-blur-xs">
                    <div class="relative flex items-center justify-center">
                        <span class="absolute size-3 rounded-full bg-[#b4cd02]/30 animate-ping" />
                        <span class="relative size-1.5 rounded-full bg-[#b4cd02] shadow-[0_0_8px_#b4cd02]" />
                    </div>
                    <h2 class="font-teko text-xl sm:text-2xl text-neutral-300 tracking-[0.4em] uppercase">
                        Esperando jugadores
                    </h2>
                </div>
            </div>

            {/* Footer telemetry */}
            <div class="pointer-events-none fixed bottom-12 md:bottom-16 inset-x-0 z-30 flex items-center justify-center">
                <span class="font-mono text-[10px] tracking-[0.35em] text-neutral-600 uppercase tabular-nums">
                    SEÑAL ACTIVA // {Math.round(pct)}% COMPLETADO
                </span>
            </div>

            {/* Glifo decorativo esquina */}
            <div class="pointer-events-none absolute bottom-14 left-10 opacity-15 z-10" aria-hidden="true">
                <span class="font-atomic-extras text-5xl text-[#b4cd02]">&#x0050;</span>
            </div>
        </div>
    );
};

export default WaitingScreen;
