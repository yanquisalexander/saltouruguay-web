import type { Category, Vote } from "@/types/Awards";
import type { Session } from "@auth/core/types";
import {
    LucideCheckCircle2,
    LucideChevronLeft,
    LucideChevronRight,
    LucideCircleDashed,
    LucideListChecks,
    LucideTrophy,
    LucideX,
} from "lucide-preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { VoteNominee } from "./VoteNominee";
import { awardsToast } from "@/utils/awards-toast";
import { VoteFinal } from "./VoteFinal";
import { IS_VOTES_OPEN } from "@/config";
import { NOMINEES } from "@/awards/Nominees";

const MAX_VOTES_PER_CATEGORY = 2;

export const VoteSystem = ({
    user,
    categories,
}: {
    user: Session["user"] | null;
    categories: Category[];
}) => {
    const [currentCategoryIndex, setCurrentCategoryIndex] = useState(0);
    const [votesByCategory, setVotesByCategory] = useState<{ [key: string]: Vote[] }>({});
    const [isVotingFinished, setIsVotingFinished] = useState(false);
    const [hasShownFirstVoteToast, setHasShownFirstVoteToast] = useState(false);

    const topRef = useRef<HTMLDivElement>(null);
    const categoryButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

    const currentCategory = categories[currentCategoryIndex];
    const currentVotesCategory = currentCategory ? votesByCategory[currentCategory.id] || [] : [];
    const isLastCategory = currentCategoryIndex === categories.length - 1;
    const completedCount = categories.filter((c) => votesByCategory[c.id]?.length > 0).length;
    const progressPercent = categories.length > 0 ? Math.round((completedCount / categories.length) * 100) : 0;
    const hasAtLeastOneVotePerCategory = completedCount === categories.length;
    const storageDraftKey = `saltoawards-${new Date().getFullYear()}`;

    // Cargar borrador guardado
    useEffect(() => {
        try {
            const savedVotes = localStorage.getItem(storageDraftKey);
            if (!savedVotes) return;
            if (!IS_VOTES_OPEN()) {
                localStorage.removeItem(storageDraftKey);
                return;
            }
            const parsedVotes = JSON.parse(savedVotes);
            if (parsedVotes && Object.keys(parsedVotes).length > 0) {
                setVotesByCategory(parsedVotes);
            }
        } catch {
            // Ignorar borrador corrupto
        }
    }, [storageDraftKey]);

    // Guardar borrador automáticamente
    useEffect(() => {
        try {
            localStorage.setItem(storageDraftKey, JSON.stringify(votesByCategory));
        } catch {
            // Ignorar si no hay acceso a localStorage
        }
    }, [votesByCategory, storageDraftKey]);

    // Aviso en el primer voto
    useEffect(() => {
        const totalVotes = Object.values(votesByCategory).flat().length;
        if (!hasShownFirstVoteToast && totalVotes > 0) {
            awardsToast.success("Primer voto guardado", {
                description: "Puedes elegir hasta 2 nominados por categoría.",
            });
            setHasShownFirstVoteToast(true);
        }
    }, [votesByCategory, hasShownFirstVoteToast]);

    // Desplazar la píldora de categoría activa al centro del carrusel
    useEffect(() => {
        if (!currentCategory) return;
        const btn = categoryButtonRefs.current[currentCategory.id];
        if (btn) {
            btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
        }
    }, [currentCategory?.id]);

    // Navegación con flechas del teclado entre categorías
    useEffect(() => {
        if (isVotingFinished) return;
        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            if (
                target &&
                (target.tagName === "INPUT" ||
                    target.tagName === "TEXTAREA" ||
                    target.isContentEditable)
            ) {
                return;
            }
            if (e.key === "ArrowRight" && currentCategoryIndex < categories.length - 1) {
                setCurrentCategoryIndex((prev) => prev + 1);
            } else if (e.key === "ArrowLeft" && currentCategoryIndex > 0) {
                setCurrentCategoryIndex((prev) => prev - 1);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [currentCategoryIndex, categories.length, isVotingFinished]);

    const scrollToTop = () => {
        if (topRef.current) {
            const y = topRef.current.getBoundingClientRect().top + window.scrollY - 96;
            window.scrollTo({ top: y, behavior: "smooth" });
        }
    };

    const handleVote = (nomineeId: string, categoryId: string) => {
        const current = votesByCategory[categoryId] || [];
        const isVoted = current.some((vote) => vote.nomineeId === nomineeId);
        if (isVoted) {
            const nextVotes = current.filter((vote) => vote.nomineeId !== nomineeId);
            setVotesByCategory((prev) => ({ ...prev, [categoryId]: nextVotes }));
            return;
        }
        if (current.length >= MAX_VOTES_PER_CATEGORY) return;
        setVotesByCategory((prev) => ({
            ...prev,
            [categoryId]: [...current, { nomineeId, categoryId }],
        }));
    };

    const showMyVotes = () => {
        if (!hasAtLeastOneVotePerCategory) {
            const firstMissingIndex = categories.findIndex(
                (c) => !(votesByCategory[c.id]?.length > 0)
            );
            awardsToast.warning("Faltan categorías por votar", {
                description: "Elige al menos un nominado en cada categoría para continuar.",
            });
            if (firstMissingIndex !== -1) {
                setCurrentCategoryIndex(firstMissingIndex);
                scrollToTop();
            }
            return;
        }
        setIsVotingFinished(true);
        scrollToTop();
    };

    const goToCategory = (index: number) => {
        setCurrentCategoryIndex(index);
        scrollToTop();
    };

    const handleEditFromFinal = (index: number) => {
        setIsVotingFinished(false);
        setCurrentCategoryIndex(index);
        scrollToTop();
    };

    const handleNextCategory = () => {
        if (isLastCategory) return;
        goToCategory(currentCategoryIndex + 1);
    };

    const handlePreviousCategory = () => {
        if (currentCategoryIndex === 0) return;
        goToCategory(currentCategoryIndex - 1);
    };

    const resolveNomineeName = (nomineeId: string) => {
        const found = Object.values(NOMINEES).find((n) => n.username === nomineeId);
        return found?.displayName || nomineeId;
    };

    const currentUserIsNominee = Object.values(NOMINEES).some(
        (nominee) => nominee.username === user?.name?.toLowerCase()
    );

    if (!currentCategory) return null;

    return (
        <div
            ref={topRef}
            className="flex w-full max-w-6xl flex-col justify-center items-center gap-y-7 pb-10"
        >
            {currentUserIsNominee && (
                <div className="awards-frame w-full rounded-2xl p-4 flex items-center gap-4 border-[#e5be6a]/30">
                    <div className="shrink-0 bg-linear-to-br from-[#f5e1a4] to-[#be8e36] p-2.5 rounded-xl text-[#140f04]">
                        <LucideTrophy size={20} />
                    </div>
                    <div>
                        <strong className="text-[#fff7df] font-rubik font-semibold text-sm sm:text-base">
                            Estás nominado en esta edición
                        </strong>
                        <p className="text-white/65 font-rubik font-light text-xs sm:text-sm">
                            Pronto recibirás el logro especial por tu nominación en SaltoAwards.
                        </p>
                    </div>
                </div>
            )}

            {isVotingFinished ? (
                <VoteFinal
                    user={user}
                    categories={categories}
                    votes={votesByCategory}
                    onReturn={() => setIsVotingFinished(false)}
                    onEditCategory={handleEditFromFinal}
                />
            ) : (
                <>
                    {/* Barra de progreso general de la boleta */}
                    <div className="w-full max-w-3xl awards-frame rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5">
                        <div className="flex items-center justify-between gap-3 mb-2">
                            <span className="font-rubik text-xs sm:text-sm text-white/75">
                                Progreso:{" "}
                                <strong className="text-[#f5e1a4] font-semibold">
                                    {completedCount} de {categories.length}
                                </strong>{" "}
                                categorías votadas
                            </span>

                            {hasAtLeastOneVotePerCategory ? (
                                <button
                                    type="button"
                                    onClick={showMyVotes}
                                    className="spring-press text-xs font-rubik font-semibold text-[#140f04] bg-[#e5be6a] hover:bg-[#f5e1a4] px-3 py-1 rounded-full cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff7df]"
                                >
                                    Revisar boleta
                                </button>
                            ) : (
                                <span className="font-teko text-lg leading-none text-white/45 tracking-wider">
                                    {progressPercent}%
                                </span>
                            )}
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                            <div
                                className="h-full rounded-full bg-linear-to-r from-[#9f7328] via-[#e5be6a] to-[#fff3c9] transition-all duration-500 ease-[var(--ease-out-expo)]"
                                style={{ width: `${progressPercent}%` }}
                            />
                        </div>
                    </div>

                    {/* Encabezado de la categoría */}
                    <div
                        key={`header-${currentCategory.id}`}
                        className="w-full flex flex-col items-center text-center gap-4 awards-cine-in"
                    >
                        <div className="flex items-center gap-3 text-white/50 font-teko text-xl tracking-[0.16em] uppercase">
                            <span className="h-px w-8 bg-linear-to-r from-transparent to-[#e5be6a]/55" aria-hidden="true" />
                            <span>
                                Categoría {currentCategoryIndex + 1} de {categories.length}
                            </span>
                            <span className="h-px w-8 bg-linear-to-l from-transparent to-[#e5be6a]/55" aria-hidden="true" />
                        </div>

                        <h2 className="text-4xl sm:text-5xl md:text-6xl font-anton text-white uppercase tracking-tight leading-[0.96] px-2 text-balance">
                            {currentCategory.name}
                        </h2>

                        {/* Ranuras de selección (#1 y #2 con puntaje real) */}
                        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                            {[0, 1].map((slotIdx) => {
                                const vote = currentVotesCategory[slotIdx];
                                const isFirstSlot = slotIdx === 0;
                                const pts = isFirstSlot ? "1 pt" : "0.5 pts";

                                if (vote) {
                                    return (
                                        <button
                                            key={vote.nomineeId}
                                            type="button"
                                            onClick={() => handleVote(vote.nomineeId, currentCategory.id)}
                                            title="Pulsa para quitar esta selección"
                                            className={`spring-press group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-rubik border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5e1a4] ${
                                                isFirstSlot
                                                    ? "bg-[#e5be6a]/18 border-[#f5e1a4]/55 text-[#fff7df] hover:bg-[#e5be6a]/28"
                                                    : "bg-white/[0.06] border-[#c99b44]/45 text-[#f5e1a4] hover:bg-white/[0.1]"
                                            }`}
                                        >
                                            <span className="font-semibold">
                                                #{slotIdx + 1} · {pts}
                                            </span>
                                            <span className="opacity-35">|</span>
                                            <span className="max-w-[140px] truncate">
                                                {resolveNomineeName(vote.nomineeId)}
                                            </span>
                                            <LucideX size={13} className="opacity-55 group-hover:opacity-100" />
                                        </button>
                                    );
                                }

                                return (
                                    <div
                                        key={`empty-${slotIdx}`}
                                        className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-rubik border border-dashed border-white/15 bg-white/[0.02] text-white/40"
                                    >
                                        <span className="font-medium">
                                            #{slotIdx + 1} · {pts}
                                        </span>
                                        <span className="opacity-30">|</span>
                                        <span>{isFirstSlot ? "Sin elegir" : "Opcional"}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Grid de nominados */}
                    <ul
                        key={`grid-${currentCategory.id}`}
                        className={`grid w-full gap-3 sm:gap-4 ${
                            currentCategory.isEventsCategory
                                ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                                : "grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
                        }`}
                    >
                        {currentCategory.nominees.map((nominee, index) => {
                            const isVoted = currentVotesCategory.some(
                                (vote) => vote.nomineeId === nominee.id
                            );
                            return (
                                <VoteNominee
                                    key={`${currentCategory.id}-${nominee.id}`}
                                    nominee={nominee}
                                    category={currentCategory}
                                    onVote={handleVote}
                                    isVoted={isVoted}
                                    index={index}
                                    currentVotesCategory={currentVotesCategory}
                                />
                            );
                        })}
                    </ul>

                    {/* Dock inferior de navegación */}
                    <footer className="awards-frame w-full rounded-2xl p-4 sm:p-5 flex flex-col gap-4 mt-4 overflow-hidden">
                        {/* Carrusel horizontal de categorías */}
                        <div className="relative w-full">
                            <div
                                className="absolute inset-y-0 left-0 w-8 bg-linear-to-r from-[#0b0910] to-transparent pointer-events-none z-10"
                                aria-hidden="true"
                            />
                            <div
                                className="absolute inset-y-0 right-0 w-8 bg-linear-to-l from-[#0b0910] to-transparent pointer-events-none z-10"
                                aria-hidden="true"
                            />

                            <div className="overflow-x-auto scrollbar-hide snap-x py-0.5">
                                <div className="inline-flex gap-2 px-2">
                                    {categories.map((category, index) => {
                                        const hasVoted = votesByCategory[category.id]?.length > 0;
                                        const isCurrent = currentCategory.id === category.id;

                                        return (
                                            <button
                                                key={category.id}
                                                type="button"
                                                ref={(el) => {
                                                    categoryButtonRefs.current[category.id] = el;
                                                }}
                                                onClick={() => goToCategory(index)}
                                                className={`spring-press inline-flex items-center gap-2 font-rubik text-xs sm:text-sm font-medium py-2 px-3.5 rounded-xl border snap-center whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a] ${
                                                    isCurrent
                                                        ? "bg-[#e5be6a]/18 border-[#e5be6a]/65 text-[#fff7df]"
                                                        : hasVoted
                                                          ? "bg-emerald-500/[0.08] border-emerald-400/25 text-emerald-300 hover:border-emerald-400/45"
                                                          : "bg-white/[0.03] border-white/[0.06] text-white/50 hover:text-white/80 hover:border-white/15"
                                                }`}
                                            >
                                                {hasVoted ? (
                                                    <LucideCheckCircle2 size={14} className={isCurrent ? "text-[#f5e1a4]" : "text-emerald-400"} />
                                                ) : (
                                                    <LucideCircleDashed size={14} className={isCurrent ? "text-[#e5be6a]" : "text-white/35"} />
                                                )}
                                                <span>{category.name}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Controles Anterior / Siguiente / Revisar */}
                        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 border-t border-white/[0.07] w-full">
                            <span className="font-rubik text-xs sm:text-sm text-white/45">
                                {completedCount === categories.length
                                    ? "Boleta lista para revisar y enviar"
                                    : `Borrador guardado automáticamente · ${categories.length - completedCount} pendiente${
                                          categories.length - completedCount === 1 ? "" : "s"
                                      }`}
                            </span>

                            <nav className="flex flex-row gap-2.5 w-full sm:w-auto">
                                <button
                                    type="button"
                                    onClick={handlePreviousCategory}
                                    disabled={currentCategoryIndex === 0}
                                    className="spring-press flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-white/[0.04] hover:bg-white/[0.1] border border-white/12 text-white/85 font-rubik text-sm font-medium py-2.5 px-5 rounded-xl transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a]"
                                >
                                    <LucideChevronLeft size={17} />
                                    <span>Anterior</span>
                                </button>

                                {isLastCategory || hasAtLeastOneVotePerCategory ? (
                                    <button
                                        type="button"
                                        onClick={showMyVotes}
                                        className="awards-btn-gold spring-press flex-1 sm:flex-none inline-flex items-center justify-center gap-2 text-[#140f04] font-rubik text-sm font-semibold py-2.5 px-6 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff7df]"
                                    >
                                        <span>Revisar y enviar</span>
                                        <LucideListChecks size={17} />
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={handleNextCategory}
                                        className="awards-btn-gold spring-press flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 text-[#140f04] font-rubik text-sm font-semibold py-2.5 px-6 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff7df]"
                                    >
                                        <span>Siguiente</span>
                                        <LucideChevronRight size={17} />
                                    </button>
                                )}
                            </nav>
                        </div>
                    </footer>
                </>
            )}
        </div>
    );
};
