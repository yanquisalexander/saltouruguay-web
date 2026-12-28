import type { Session } from "@auth/core/types";
import { StreamerWarsPlayers } from "../StreamerWarsPlayers";
import type { Players } from "@/components/admin/streamer-wars/Players";
import { SquidMarks } from "../cinematic/CinematicChrome";

const DAYS = [
    { number: 1, completed: false, pending: false },
    { number: 2, completed: false, pending: true },
    { number: 3, completed: false, pending: true },
];

const DAY_SHAPES: Record<number, "circle" | "triangle" | "square"> = {
    1: "circle",
    2: "triangle",
    3: "square",
};

const DayShapeIcon = ({ shape, active }: { shape: "circle" | "triangle" | "square"; active: boolean }) => {
    const stroke = active ? "#b4cd02" : "#525252";
    return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" class="transition-transform duration-500">
            {shape === "circle" && <circle cx="12" cy="12" r="8.5" stroke={stroke} stroke-width="1.8" />}
            {shape === "triangle" && <polygon points="12,3.5 21,19.5 3,19.5" stroke={stroke} stroke-width="1.8" />}
            {shape === "square" && <rect x="4" y="4" width="16" height="16" stroke={stroke} stroke-width="1.8" />}
        </svg>
    );
};

export const WaitForDayOpen = ({ session, players }: { session: Session; players: Players[] }) => {
    return (
        <div class="relative flex flex-col items-center justify-center gap-y-12 text-center w-full py-6">
            <StreamerWarsPlayers players={players} />

            <div class="w-full max-w-4xl flex flex-col items-center px-4">
                {/* Encabezado cinemático */}
                <div class="flex flex-col items-center gap-2 mb-8">
                    <SquidMarks size={14} strokeColor="#b4cd02" className="opacity-65" />
                    <div class="flex items-center gap-4">
                        <span class="w-10 h-px bg-linear-to-r from-transparent to-[#b4cd02]/50" aria-hidden="true" />
                        <h3 class="text-2xl sm:text-3xl tracking-[0.22em] font-atomic italic text-white uppercase sw-text-glow">
                            Jornadas
                        </h3>
                        <span class="w-10 h-px bg-linear-to-l from-transparent to-[#b4cd02]/50" aria-hidden="true" />
                    </div>
                    <span class="font-mono text-[10px] tracking-[0.4em] text-neutral-500 uppercase">
                        Transmisión en espera
                    </span>
                </div>

                {/* Tarjetas de jornada */}
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-5 w-full">
                    {DAYS.map(({ number: day, completed, pending }) => {
                        const isActive = !completed && !pending;
                        const shape = DAY_SHAPES[day] ?? "circle";

                        return (
                            <div
                                key={day}
                                class={`relative overflow-hidden border px-6 py-7 flex flex-col items-center justify-center transition-all duration-500 backdrop-blur-xs ${
                                    isActive
                                        ? "bg-[#090d05]/90 border-[#b4cd02]/60 shadow-[0_0_32px_rgba(180,205,2,0.14)]"
                                        : completed
                                          ? "bg-neutral-950/70 border-neutral-800/90 opacity-70"
                                          : "bg-neutral-950/50 border-neutral-800/60 opacity-45 grayscale"
                                }`}
                            >
                                {/* Marcas de esquina */}
                                <span class={`absolute top-2 left-2 size-2.5 border-t border-l ${isActive ? "border-[#b4cd02]/70" : "border-neutral-700"}`} aria-hidden="true" />
                                <span class={`absolute top-2 right-2 size-2.5 border-t border-r ${isActive ? "border-[#b4cd02]/70" : "border-neutral-700"}`} aria-hidden="true" />
                                <span class={`absolute bottom-2 left-2 size-2.5 border-b border-l ${isActive ? "border-[#b4cd02]/70" : "border-neutral-700"}`} aria-hidden="true" />
                                <span class={`absolute bottom-2 right-2 size-2.5 border-b border-r ${isActive ? "border-[#b4cd02]/70" : "border-neutral-700"}`} aria-hidden="true" />

                                {/* Halo sutil en día activo */}
                                {isActive && (
                                    <div
                                        aria-hidden="true"
                                        class="pointer-events-none absolute inset-0 sw-glow-breathe"
                                        style={{
                                            background: "radial-gradient(circle at 50% 0%, rgba(180,205,2,0.16) 0%, transparent 65%)",
                                        }}
                                    />
                                )}

                                <div class="relative z-10 flex flex-col items-center gap-3 w-full">
                                    <div class="flex items-center justify-between w-full px-1 mb-1">
                                        <span class={`font-mono text-[10px] tracking-[0.3em] uppercase ${isActive ? "text-[#b4cd02]/80" : "text-neutral-600"}`}>
                                            ACT-0{day}
                                        </span>
                                        <DayShapeIcon shape={shape} active={isActive} />
                                    </div>

                                    <span class={`font-atomic italic text-4xl leading-none tracking-wide ${isActive ? "text-[#b4cd02] sw-text-glow" : "text-neutral-400"}`}>
                                        Día {day}
                                    </span>

                                    <div class={`w-16 h-px ${isActive ? "bg-[#b4cd02]/50" : "bg-neutral-800"}`} />

                                    {completed ? (
                                        <span class="text-neutral-500 font-squids text-sm tracking-[0.2em] uppercase">
                                            Completado
                                        </span>
                                    ) : pending ? (
                                        <span class="text-neutral-600 font-squids text-sm tracking-[0.2em] uppercase">
                                            Próximamente
                                        </span>
                                    ) : (
                                        <span class="inline-flex items-center gap-2 text-white font-squids text-sm tracking-[0.2em] uppercase">
                                            <span class="size-1.5 rounded-full bg-[#b4cd02] animate-pulse shadow-[0_0_8px_#b4cd02]" />
                                            ¿Preparado?
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
