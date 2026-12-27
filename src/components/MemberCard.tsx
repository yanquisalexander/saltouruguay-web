import "atropos/css";
import "@/components/styles/member-card.css";
import { cn } from '@/lib/utils';
import { LucideLock, LucideTrash2, LucideQrCode, LucideSwords, LucideCrown, LucideTrophy, LucideSparkles } from "lucide-preact";
import { MemberCardSkins } from "@/consts/MemberCardSkins";

interface Props {
    number: number;
    className?: string;
    user: {
        username: string;
        avatar: string;
        playerNumber?: number;
    };
    handleRemoveSticker?: (index: number) => void;
    selectedStickers?: {
        list: (string | null)[];
        limit: number;
    };
    skin?: string;
}

export const MemberCard = ({
    number,
    user,
    className,
    handleRemoveSticker,
    selectedStickers,
    skin = 'classic',
}: Props) => {
    const { username = 'Unknown', avatar = '' } = user;
    const paddedNumber = number != null ? number.toString().padStart(5, "0") : "00000";
    const skinInfo = MemberCardSkins.find((s) => s.id === skin);
    const bgImage = skinInfo?.image;
    const skinName = skinInfo?.name ?? 'Clásico';

    const isStreamerWars = skin === 'guerra-streamers';
    const isAwards = skin === 'awards';
    const roleTitle = isStreamerWars
        ? 'PARTICIPANTE GUERRA DE STREAMERS'
        : isAwards
            ? 'NOMINADO SALTO AWARDS'
            : 'MIEMBRO SALTANO';
    const RoleIcon = isStreamerWars ? LucideSwords : isAwards ? LucideTrophy : LucideCrown;

    return (
        <div
            className={cn("member-card", `skin-${skin}`, className)}
            data-skin={skin}
        >
            {/* --- CAPA 1: FONDO Y TEXTURAS --- */}
            <div className="member-card-bg" aria-hidden="true">
                <div className="member-card-aurora" />
                {bgImage && (
                    <img
                        src={bgImage}
                        className="member-card-art"
                        alt=""
                    />
                )}
                <div className="member-card-stripes" />
                <div className="member-card-seal">
                    <span className="member-card-seal-ring" />
                    <span className="member-card-seal-ring inner" />
                    <span className="member-card-seal-core">
                        <LucideSparkles size={18} />
                    </span>
                </div>
                <div className="member-card-grid" />
                <div className="member-card-vignette" />
                <div className="member-card-sheen" />
            </div>

            {/* --- CAPA 2: MARCO Y DETALLES --- */}
            <span className="member-card-frame" aria-hidden="true" />
            <div className="member-card-corners" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
            </div>

            {/* --- CAPA 3: CONTENIDO --- */}
            <div className="member-card-content">
                <header className="member-card-head">
                    <div className="member-card-identity">
                        <div className="member-card-avatar">
                            <img
                                src={avatar}
                                crossOrigin="anonymous"
                                alt={username}
                            />
                            {isStreamerWars && user.playerNumber && (
                                <span className="member-card-player-tag">
                                    P-{user.playerNumber.toString().padStart(3, '0')}
                                </span>
                            )}
                        </div>

                        <div className="member-card-name-block">
                            <h2 className="member-card-name" title={username}>
                                {username}
                            </h2>
                            <div className="member-card-role">
                                <RoleIcon size={14} />
                                <span>{roleTitle}</span>
                            </div>
                        </div>
                    </div>

                    <div className="member-card-number">
                        <span className="member-card-number-label">Miembro N°</span>
                        <span className="member-card-number-value">#{paddedNumber}</span>
                    </div>
                </header>

                {/* --- FRANJA DE EDICIÓN --- */}
                <div className="member-card-mid">
                    <div className="member-card-edition">
                        <span className="member-card-edition-label">Edición</span>
                        <span className="member-card-edition-name">{skinName}</span>
                    </div>
                    <div className="member-card-holo-bars" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                        <span />
                        <span />
                    </div>
                </div>

                <footer className="member-card-foot">
                    {selectedStickers?.list.length ? (
                        <div className="member-card-stickers">
                            <span className="member-card-stickers-label">Stickers</span>
                            <div className="member-card-sticker-row">
                                {selectedStickers.list.map((sticker, index) => {
                                    const isLocked = index >= selectedStickers.limit;
                                    return (
                                        <div
                                            key={index}
                                            className={cn("member-card-sticker", isLocked && "is-locked")}
                                        >
                                            {sticker ? (
                                                <img
                                                    src={`/images/stickers/${sticker}.webp`}
                                                    alt=""
                                                />
                                            ) : isLocked ? (
                                                <LucideLock size={12} />
                                            ) : null}

                                            {sticker && handleRemoveSticker && (
                                                <button
                                                    type="button"
                                                    className="member-card-sticker-remove"
                                                    aria-label="Quitar sticker"
                                                    title="Quitar sticker"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleRemoveSticker(index);
                                                    }}
                                                    onMouseDown={(e) => e.stopPropagation()}
                                                    onTouchStart={(e) => e.stopPropagation()}
                                                >
                                                    <LucideTrash2 size={10} />
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ) : null}

                    <span className="member-card-footnote" aria-hidden="true">
                        Salto Uruguay · Community ID
                    </span>

                    <div className="member-card-brand">
                        <div className="member-card-brand-pill">
                            <img src="/favicon.svg" alt="" />
                            <span>Salto Uruguay</span>
                        </div>
                        <span className="member-card-verified">
                            <LucideQrCode size={10} />
                            <span>Verified member</span>
                        </span>
                    </div>
                </footer>
            </div>
        </div>
    );
};
