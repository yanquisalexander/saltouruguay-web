import { NOMINEES } from "@/awards/Nominees";
import type { Category, Vote } from "@/types/Awards";
import type { Session } from "@auth/core/types";
import { actions } from "astro:actions";
import { navigate } from "astro:transitions/client";
import confetti from "canvas-confetti";
import {
    LucideArrowLeft,
    LucideCheckCircle2,
    LucideLoader,
    LucidePencil,
    LucideSend,
    LucideShieldAlert,
    LucideTrophy,
} from "lucide-preact";
import { useRef, useState } from "preact/hooks";
import { awardsToast } from "@/utils/awards-toast";

export const VoteFinal = ({
    user,
    categories,
    votes,
    onReturn,
    onEditCategory,
}: {
    user: Session["user"] | null;
    categories: Category[];
    votes: { [key: string]: Vote[] };
    onReturn: () => void;
    onEditCategory?: (index: number) => void;
}) => {
    const [loading, setLoading] = useState(false);
    const [votesSent, setVotesSent] = useState(false);
    const successMessageRef = useRef<HTMLDivElement>(null);

    const back = () => {
        navigate("/awards");
    };

    const sendVotes = async () => {
        setLoading(true);
        const toastId = awardsToast.loading("Registrando tus votos...");

        try {
            const { error } = await actions.sendVotes({ votes });
            if (error) {
                setLoading(false);
                awardsToast.update(toastId, "error", error.message || "No se pudieron registrar tus votos.", {
                    duration: 5200,
                    dismissible: true,
                });
                return;
            }

            setLoading(false);
            setVotesSent(true);
            localStorage.removeItem(`saltoawards-${new Date().getFullYear()}`);

            awardsToast.update(toastId, "success", "¡Votos registrados con éxito!", {
                description: "Tu boleta ya quedó guardada para la gala.",
                duration: 4800,
                dismissible: true,
            });

            setTimeout(() => {
                successMessageRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                confetti({
                    particleCount: 160,
                    spread: 95,
                    origin: { y: 0.58 },
                    colors: ["#fff7df", "#e5be6a", "#be8e36", "#ffffff"],
                });
            }, 120);
        } catch (error) {
            console.error("Error al enviar votos", error);
            setLoading(false);
            const message = error instanceof Error ? error.message : "Ocurrió un error al enviar tus votos.";
            awardsToast.update(toastId, "error", message, {
                duration: 5200,
                dismissible: true,
            });
        }
    };

    const totalCategoriesVoted = categories.filter((c) => votes[c.id]?.length > 0).length;
    const totalVotesCast = Object.values(votes).flat().length;

    return (
        <div className="w-full max-w-4xl mx-auto awards-cine-in">
            {votesSent ? (
                /* --- PANTALLA DE ÉXITO --- */
                <div
                    ref={successMessageRef}
                    className="awards-frame relative overflow-hidden flex flex-col items-center justify-center text-center p-8 sm:p-12 md:p-16 rounded-3xl"
                >
                    <div
                        className="absolute inset-x-10 top-0 h-px bg-linear-to-r from-transparent via-[#fff7df]/80 to-transparent"
                        aria-hidden="true"
                    />

                    <div className="relative mb-7">
                        <div
                            className="absolute -inset-6 bg-[#e5be6a]/25 blur-2xl rounded-full awards-halo"
                            aria-hidden="true"
                        />
                        <div className="relative bg-linear-to-br from-[#fff3c9] via-[#e5be6a] to-[#be8e36] text-[#140f04] p-5 rounded-2xl shadow-[0_18px_42px_-12px_rgba(229,190,106,0.65)]">
                            <LucideCheckCircle2 size={52} />
                        </div>
                    </div>

                    <h2 className="text-4xl sm:text-5xl md:text-6xl font-anton text-white uppercase tracking-tight mb-3 leading-none">
                        ¡Votos <span className="awards-gold-text">sellados!</span>
                    </h2>

                    <p className="text-white/70 font-rubik font-light text-base sm:text-lg max-w-md mx-auto mb-9 leading-relaxed">
                        {user?.name ? `Gracias, ${user.name}. ` : "Gracias por participar. "}
                        Tus {totalVotesCast} votos quedaron registrados para la gran gala de SaltoAwards 2026.
                    </p>

                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                        <button
                            type="button"
                            onClick={back}
                            className="awards-btn-gold spring-press w-full sm:w-auto inline-flex items-center justify-center gap-2 text-[#140f04] font-rubik font-semibold text-sm sm:text-base py-3.5 px-8 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff7df]"
                        >
                            <span>Volver a SaltoAwards</span>
                        </button>
                    </div>
                </div>
            ) : (
                /* --- PANTALLA DE REVISIÓN (BOLETA DORADA) --- */
                <div className="awards-frame relative overflow-hidden rounded-3xl p-5 sm:p-8 md:p-10">
                    <div
                        className="absolute inset-x-10 top-0 h-px bg-linear-to-r from-transparent via-[#f5e1a4]/70 to-transparent"
                        aria-hidden="true"
                    />

                    {/* Header Resumen */}
                    <header className="text-center mb-8 pb-7 border-b border-white/[0.08]">
                        <div className="inline-flex items-center justify-center p-2.5 rounded-xl bg-[#e5be6a]/12 border border-[#e5be6a]/25 text-[#f5e1a4] mb-4">
                            <LucideTrophy size={22} />
                        </div>
                        <h2 className="text-3xl sm:text-4xl md:text-5xl font-anton text-white uppercase tracking-tight mb-2.5 leading-none">
                            Revisa tu <span className="awards-gold-text">boleta</span>
                        </h2>
                        <p className="text-white/65 font-rubik font-light text-sm sm:text-base max-w-lg mx-auto">
                            Vas a emitir <strong className="text-white font-semibold">{totalVotesCast} votos</strong> en{" "}
                            <strong className="text-white font-semibold">{totalCategoriesVoted} categorías</strong>.
                            {onEditCategory ? " Pulsa cualquier categoría si quieres ajustar tu elección." : ""}
                        </p>
                    </header>

                    {/* Grid de Categorías */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mb-8 max-h-[58vh] overflow-y-auto pr-1">
                        {categories.map((category, categoryIdx) => {
                            const categoryVotes = votes[category.id] || [];
                            if (categoryVotes.length === 0) return null;

                            return (
                                <article
                                    key={category.id}
                                    className="group bg-[#060509]/65 border border-white/[0.08] hover:border-[#e5be6a]/35 rounded-2xl p-4 transition-colors duration-200"
                                >
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        <h3 className="text-[#f5e1a4] font-anton text-lg uppercase tracking-wide truncate">
                                            {category.name}
                                        </h3>
                                        {onEditCategory && (
                                            <button
                                                type="button"
                                                disabled={loading}
                                                onClick={() => onEditCategory(categoryIdx)}
                                                className="spring-press shrink-0 inline-flex items-center gap-1 text-xs font-rubik text-white/45 hover:text-[#f5e1a4] px-2 py-1 rounded-lg hover:bg-white/[0.05] transition-colors cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a]"
                                            >
                                                <LucidePencil size={12} />
                                                <span>Editar</span>
                                            </button>
                                        )}
                                    </div>

                                    <div className="space-y-2">
                                        {categoryVotes.map((vote, idx) => {
                                            const nomineeFromConst = Object.values(NOMINEES).find(
                                                (n) => n.username === vote.nomineeId
                                            );
                                            const displayName = nomineeFromConst?.displayName || vote.nomineeId;
                                            const avatar = `/images/nominees/${(
                                                nomineeFromConst?.username || vote.nomineeId
                                            ).toLowerCase()}.webp`;
                                            const placeholderAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                                displayName
                                            )}&background=1c160b&color=f5e1a4`;
                                            const isFirst = idx === 0;

                                            return (
                                                <div
                                                    key={vote.nomineeId}
                                                    className="flex items-center justify-between gap-3 bg-white/[0.03] border border-white/[0.06] px-2.5 py-2 rounded-xl"
                                                >
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <img
                                                            src={avatar}
                                                            alt={displayName}
                                                            className="size-9 rounded-lg object-cover bg-black border border-white/10 shrink-0"
                                                            onError={(e) => {
                                                                e.currentTarget.src = placeholderAvatar;
                                                            }}
                                                        />
                                                        <span className="text-white font-rubik text-sm font-medium truncate">
                                                            {displayName}
                                                        </span>
                                                    </div>

                                                    <span
                                                        className={`shrink-0 px-2 py-0.5 rounded-full font-rubik text-[11px] font-semibold ${
                                                            isFirst
                                                                ? "bg-[#e5be6a]/20 text-[#fff3c9] border border-[#e5be6a]/40"
                                                                : "bg-white/[0.06] text-white/70 border border-white/10"
                                                        }`}
                                                    >
                                                        #{idx + 1} · {isFirst ? "1 pt" : "0.5 pts"}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </article>
                            );
                        })}
                    </div>

                    {/* Aviso de envío definitivo */}
                    <div className="flex items-start gap-3 rounded-xl border border-[#e5be6a]/20 bg-[#e5be6a]/[0.06] px-4 py-3 mb-7">
                        <LucideShieldAlert size={18} className="text-[#e5be6a] shrink-0 mt-0.5" />
                        <p className="text-xs sm:text-sm font-rubik text-[#f5e1a4]/85 font-light leading-relaxed">
                            Una vez emitida la boleta, no podrás modificar tus votos. Asegúrate de revisar cada categoría antes de confirmar.
                        </p>
                    </div>

                    {/* Footer Actions */}
                    <footer className="flex flex-col-reverse sm:flex-row gap-3 justify-between items-center pt-5 border-t border-white/[0.08]">
                        <button
                            type="button"
                            disabled={loading}
                            onClick={onReturn}
                            className="spring-press w-full sm:w-auto inline-flex items-center justify-center gap-2 text-white/65 hover:text-white hover:bg-white/[0.06] px-5 py-3 rounded-xl transition-colors font-rubik text-sm font-medium cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5be6a]"
                        >
                            <LucideArrowLeft size={16} />
                            <span>Seguir editando</span>
                        </button>

                        <button
                            type="button"
                            disabled={loading}
                            onClick={sendVotes}
                            className="awards-btn-gold spring-press w-full sm:w-auto inline-flex items-center justify-center gap-2.5 text-[#140f04] font-rubik font-semibold text-base py-3.5 px-8 rounded-full cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff7df] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0910]"
                        >
                            {loading ? (
                                <>
                                    <LucideLoader size={18} className="animate-spin" />
                                    <span>Emitiendo votos...</span>
                                </>
                            ) : (
                                <>
                                    <LucideSend size={17} />
                                    <span>Confirmar y emitir votos</span>
                                </>
                            )}
                        </button>
                    </footer>
                </div>
            )}
        </div>
    );
};
