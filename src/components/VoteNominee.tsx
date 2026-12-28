import { NOMINEES } from "@/awards/Nominees";
import { MdiTwitch } from "@/icons/MdiTwitch";
import type { Category, CategoryNominee } from "@/types/Awards";
import type { JSX } from "preact";

export const VoteNominee = ({
    nominee,
    category,
    onVote,
    isVoted,
    index,
    currentVotesCategory,
}: {
    nominee: CategoryNominee;
    category: Category;
    index: number;
    onVote: (nomineeId: string, categoryId: string) => void;
    isVoted: boolean;
    currentVotesCategory: { nomineeId: string; categoryId: string }[];
}) => {
    const disabled = currentVotesCategory.length === 2 && !isVoted;
    const voteOrder = currentVotesCategory.findIndex((vote) => vote.nomineeId === nominee.id) + 1;
    const isFirst = voteOrder === 1;
    const pointsLabel = isFirst ? "1 pt" : "0.5 pts";

    const nomineeInConst = Object.values(NOMINEES).find((n) => n.username === nominee.id);
    const displayName = nomineeInConst?.displayName || nominee.id;
    const avatar = `/images/nominees/${(nomineeInConst?.username || nominee.id).toLowerCase()}.webp`;
    const placeholderAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=1c160b&color=f5e1a4`;

    const handlePointerMove = (e: JSX.TargetedPointerEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        e.currentTarget.style.setProperty("--mx", `${x}%`);
        e.currentTarget.style.setProperty("--my", `${y}%`);
    };

    return (
        <li
            className={`relative list-none awards-card-rise w-full ${
                category.isEventsCategory ? "aspect-video" : "aspect-[4/5]"
            }`}
            style={{ animationDelay: `${Math.min(index * 45, 360)}ms` }}
        >
            <div
                onPointerMove={handlePointerMove}
                className={`awards-spotlight-card group relative w-full h-full overflow-hidden rounded-2xl border transition-all duration-300 ease-[var(--ease-out-expo)] ${
                    isVoted
                        ? isFirst
                            ? "border-[#f5e1a4]/85 bg-[#151109] shadow-[0_18px_45px_-16px_rgba(229,190,106,0.55),inset_0_1px_0_rgba(255,247,223,0.4)] -translate-y-1"
                            : "border-[#c99b44]/70 bg-[#120e08] shadow-[0_14px_36px_-18px_rgba(201,155,68,0.45),inset_0_1px_0_rgba(245,225,164,0.22)] -translate-y-0.5"
                        : disabled
                          ? "border-white/[0.06] bg-[#09080c] opacity-40 grayscale"
                          : "border-white/[0.1] bg-[#0b0910]/90 hover:border-[#e5be6a]/50 hover:-translate-y-1 hover:shadow-[0_20px_40px_-20px_rgba(0,0,0,0.85)]"
                }`}
            >
                <button
                    type="button"
                    disabled={disabled}
                    aria-pressed={isVoted}
                    aria-label={
                        isVoted
                            ? `Quitar voto #${voteOrder} para ${displayName}`
                            : `Votar por ${displayName}`
                    }
                    onClick={() => onVote(nominee.id, category.id)}
                    className={`relative w-full h-full flex flex-col items-center justify-end p-4 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#f5e1a4] ${
                        disabled ? "cursor-not-allowed" : "cursor-pointer"
                    }`}
                >
                    {/* Imagen de fondo / póster */}
                    <div className="absolute inset-0 z-0 overflow-hidden">
                        <img
                            src={avatar}
                            alt={displayName}
                            loading="lazy"
                            onError={(e) => {
                                e.currentTarget.src = placeholderAvatar;
                            }}
                            className={`w-full h-full object-cover transition-transform duration-700 ease-[var(--ease-out-expo)] ${
                                isVoted
                                    ? "scale-[1.06]"
                                    : disabled
                                      ? "scale-100"
                                      : "group-hover:scale-[1.06]"
                            } ${category.isEventsCategory ? "opacity-75" : "opacity-90"}`}
                        />
                        {/* Degradado cinematográfico oscuro para contraste nítido */}
                        <div
                            className="absolute inset-0 bg-linear-to-t from-[#060509] via-[#060509]/45 to-transparent"
                            aria-hidden="true"
                        />
                        {isVoted && (
                            <div
                                className="absolute inset-0 bg-linear-to-t from-[#e5be6a]/20 via-transparent to-transparent"
                                aria-hidden="true"
                            />
                        )}
                    </div>

                    {/* Borde superior metálico cuando está seleccionado */}
                    {isVoted && (
                        <div
                            className="absolute inset-x-4 top-0 h-px bg-linear-to-r from-transparent via-[#fff7df]/90 to-transparent z-10 pointer-events-none"
                            aria-hidden="true"
                        />
                    )}

                    {/* Badge de orden y puntaje (#1 · 1 pt / #2 · 0.5 pts) */}
                    {isVoted && (
                        <div
                            className={`awards-pop-badge absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-rubik text-[11px] font-bold tracking-wide shadow-lg ${
                                isFirst
                                    ? "bg-linear-to-br from-[#fff3c9] via-[#e5be6a] to-[#be8e36] text-[#140f04]"
                                    : "bg-[#1a1409]/90 border border-[#e5be6a]/70 text-[#f5e1a4] backdrop-blur-md"
                            }`}
                        >
                            <span>#{voteOrder}</span>
                            <span className={isFirst ? "opacity-55" : "opacity-45"}>·</span>
                            <span>{pointsLabel}</span>
                        </div>
                    )}

                    {/* Nombre y estado */}
                    <div className="relative z-10 w-full flex flex-col items-center gap-1 pt-6">
                        <span
                            className={`font-anton text-xl sm:text-2xl uppercase leading-[1.02] tracking-wide drop-shadow-[0_4px_14px_rgba(0,0,0,0.9)] transition-colors duration-200 ${
                                isVoted
                                    ? isFirst
                                        ? "text-[#fff7df]"
                                        : "text-[#f5e1a4]"
                                    : "text-white group-hover:text-[#fff7df]"
                            }`}
                        >
                            {displayName}
                        </span>
                        <span
                            className={`text-[11px] font-rubik transition-colors ${
                                isVoted ? "text-[#e5be6a] font-medium" : "text-white/50"
                            }`}
                        >
                            {isVoted
                                ? isFirst
                                    ? "Primera elección"
                                    : "Segunda elección"
                                : disabled
                                  ? "Máximo alcanzado"
                                  : "Toca para elegir"}
                        </span>
                    </div>
                </button>

                {/* Link a Twitch independiente del botón de voto */}
                {!category.isEventsCategory && (
                    <a
                        href={`https://www.twitch.tv/${nominee.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="spring-press absolute top-3 left-3 z-20 p-1.5 rounded-lg bg-[#060509]/70 hover:bg-[#9146FF] border border-white/15 hover:border-[#b085ff] text-white/80 hover:text-white backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c4a6ff]"
                        title={`Ver a ${displayName} en Twitch`}
                        aria-label={`Ver canal de Twitch de ${displayName}`}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <MdiTwitch class="size-4" />
                    </a>
                )}
            </div>
        </li>
    );
};
