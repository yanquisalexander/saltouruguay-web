import { useState, useEffect, useRef, useId, useCallback } from "preact/hooks";
import { actions } from "astro:actions";
import { toast } from "sonner";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { CHRISTMAS_MODE, HALLOWEEN_MODE } from "@/config";
import {
    LucideBell,
    LucideCheckCheck,
    LucideInbox,
    LucideArrowUpRight,
    LucideMegaphone,
    LucideRadio,
    LucideTrophy,
    LucideCheckCircle2,
    LucideAlertTriangle,
    LucideAlertCircle,
    LucideImage,
    LucideMessageCircle,
    LucideHeart,
    LucideLoader2,
    LucideRefreshCw,
    LucideX,
} from "lucide-preact";
import "./styles/notifications.css";

interface NotificationLink {
    title: string;
    url: string;
}

interface NotificationItemData {
    id: string | number;
    title: string;
    description: string;
    type: string;
    tagLabel?: string;
    imageURL?: string;
    link: NotificationLink;
    createdAt?: string;
    isDynamic: boolean;
    read: boolean;
}

type NotificationTone = "violet" | "amber" | "emerald" | "rose" | "sky" | "pink";

interface NotificationMeta {
    label: string;
    tone: NotificationTone;
    icon: typeof LucideBell;
}

type FilterTab = "all" | "unread";

const READ_STORAGE_KEY = "notifications-read-ids";
const PUSH_DISMISS_KEY = "notifications-push-dismissed";
const REFRESH_COOLDOWN_MS = 30_000;

const STATIC_NOTIFICATIONS: Omit<NotificationItemData, "read">[] = [
    {
        id: "new-page-ui",
        title: "Renovamos la web para vos",
        description:
            "Estamos trabajando en una nueva interfaz para que disfrutes mejor SaltoUruguayServer.",
        type: "info",
        tagLabel: "Novedad",
        imageURL: "/og.webp",
        link: { title: "Ver", url: "#" },
        isDynamic: false,
    },
];

function readStoredIds(): Array<string | number> {
    try {
        const raw = localStorage.getItem(READ_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveStoredIds(ids: Array<string | number>) {
    try {
        localStorage.setItem(READ_STORAGE_KEY, JSON.stringify([...new Set(ids)]));
    } catch {
        // Storage unavailable
    }
}

function getNotificationMeta(type: string, overrideLabel?: string): NotificationMeta {
    switch (type) {
        case "announcement":
        case "ads":
            return { label: overrideLabel || "Anuncio", tone: "violet", icon: LucideMegaphone };
        case "achievement":
            return { label: overrideLabel || "Logro", tone: "amber", icon: LucideTrophy };
        case "success":
            return { label: overrideLabel || "Éxito", tone: "emerald", icon: LucideCheckCircle2 };
        case "warning":
            return { label: overrideLabel || "Aviso", tone: "amber", icon: LucideAlertTriangle };
        case "error":
        case "alert":
            return { label: overrideLabel || "Urgente", tone: "rose", icon: LucideAlertCircle };
        case "saltogram_post":
            return { label: overrideLabel || "Saltogram", tone: "violet", icon: LucideImage };
        case "saltogram_comment":
            return { label: overrideLabel || "Comentario", tone: "sky", icon: LucideMessageCircle };
        case "saltogram_reply":
            return { label: overrideLabel || "Respuesta", tone: "sky", icon: LucideMessageCircle };
        case "saltogram_reaction":
        case "saltogram_comment_reaction":
            return { label: overrideLabel || "Reacción", tone: "pink", icon: LucideHeart };
        case "story_like":
            return { label: overrideLabel || "Historia", tone: "pink", icon: LucideHeart };
        default:
            return { label: overrideLabel || "Novedad", tone: "violet", icon: LucideBell };
    }
}

function formatRelativeTime(value?: string): { short: string; full?: string } {
    if (!value) return { short: "" };
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return { short: "" };

    const full = date.toLocaleString("es-UY", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });

    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60_000);
    if (diffMin < 1) return { short: "Ahora", full };
    if (diffMin < 60) return { short: `${diffMin} min`, full };

    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return { short: `${diffHours} h`, full };

    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return { short: "Ayer", full };
    if (diffDays < 7) return { short: `${diffDays} d`, full };

    return {
        short: date.toLocaleDateString("es-UY", { day: "numeric", month: "short" }),
        full,
    };
}

function isRealLink(url?: string): url is string {
    return !!url && url.trim() !== "" && url.trim() !== "#";
}

function isExternalUrl(url: string): boolean {
    return /^https?:\/\//i.test(url);
}

export const Notifications = ({ unreadCount }: { unreadCount?: number }) => {
    const [items, setItems] = useState<NotificationItemData[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<FilterTab>("all");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [markingAll, setMarkingAll] = useState(false);
    const [pushDismissed, setPushDismissed] = useState(() => {
        try {
            return sessionStorage.getItem(PUSH_DISMISS_KEY) === "1";
        } catch {
            return false;
        }
    });

    const { isSupported, isSubscribed, permission, loading: loadingPush, subscribe } =
        usePushNotifications();

    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const lastFetchedRef = useRef<number>(0);
    const hasLoadedRef = useRef<boolean>(false);
    const panelId = useId();
    const season = HALLOWEEN_MODE ? "halloween" : CHRISTMAS_MODE ? "christmas" : "regular";

    const loadNotifications = useCallback(async (showSpinner = false) => {
        if (showSpinner) setLoading(true);
        setError(false);

        const storedReadIds = readStoredIds();
        const staticItems: NotificationItemData[] = STATIC_NOTIFICATIONS.map((item) => ({
            ...item,
            read: storedReadIds.includes(item.id),
        }));

        try {
            const { data, error: actionError } = await actions.notifications.get();
            if (actionError) {
                setError(true);
                setItems(staticItems);
                return;
            }

            const dynamicItems: NotificationItemData[] = (data?.notifications ?? []).map(
                (n: {
                    id: number;
                    title: string;
                    message: string;
                    type?: string | null;
                    image?: string | null;
                    link?: string | null;
                    createdAt: string | Date;
                    read: boolean;
                }) => ({
                    id: n.id,
                    title: n.title,
                    description: n.message,
                    type: n.type || "info",
                    imageURL: n.image || undefined,
                    link: { title: "Abrir", url: n.link || "#" },
                    createdAt:
                        n.createdAt instanceof Date ? n.createdAt.toISOString() : n.createdAt,
                    isDynamic: true,
                    read: Boolean(n.read),
                })
            );

            setItems([...dynamicItems, ...staticItems]);
            lastFetchedRef.current = Date.now();
            hasLoadedRef.current = true;
        } catch (err) {
            console.error("Error loading dynamic notifications", err);
            setError(true);
            setItems(staticItems);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadNotifications(!hasLoadedRef.current);
    }, [unreadCount, loadNotifications]);

    useEffect(() => {
        const close = () => setIsOpen(false);
        document.addEventListener("astro:before-swap", close);
        return () => document.removeEventListener("astro:before-swap", close);
    }, []);

    useEffect(() => {
        if (!isOpen) return;

        const handleOutside = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                setIsOpen(false);
                triggerRef.current?.focus();
            }
        };

        const root = rootRef.current;
        document.addEventListener("pointerdown", handleOutside);
        root?.addEventListener("keydown", handleKey);
        return () => {
            document.removeEventListener("pointerdown", handleOutside);
            root?.removeEventListener("keydown", handleKey);
        };
    }, [isOpen]);

    const unreadItems = items.filter((item) => !item.read);
    const readItems = items.filter((item) => item.read);
    const unreadTotal = unreadItems.length;
    const badgeLabel = unreadTotal > 99 ? "99+" : String(unreadTotal);

    const handleToggle = () => {
        const nextOpen = !isOpen;
        setIsOpen(nextOpen);
        if (nextOpen && Date.now() - lastFetchedRef.current > REFRESH_COOLDOWN_MS) {
            void loadNotifications(!hasLoadedRef.current);
        }
    };

    const markOneAsRead = (target: NotificationItemData) => {
        if (target.read) return;

        setItems((prev) =>
            prev.map((item) => (item.id === target.id && item.isDynamic === target.isDynamic
                ? { ...item, read: true }
                : item))
        );

        if (!target.isDynamic) {
            saveStoredIds([...readStoredIds(), target.id]);
            return;
        }

        void actions.notifications
            .markRead({ notificationIds: [target.id as number] })
            .catch(() => {
                // Keep optimistic UI smooth; next refresh reconciles
            });
    };

    const markAllAsRead = async () => {
        if (unreadItems.length === 0 || markingAll) return;

        const previous = items;
        const staticIds = unreadItems.filter((item) => !item.isDynamic).map((item) => item.id);
        const dynamicIds = unreadItems
            .filter((item) => item.isDynamic)
            .map((item) => item.id as number);

        setMarkingAll(true);
        setItems((prev) => prev.map((item) => ({ ...item, read: true })));

        if (staticIds.length > 0) {
            saveStoredIds([...readStoredIds(), ...staticIds]);
        }

        if (dynamicIds.length > 0) {
            try {
                const { error: actionError } = await actions.notifications.markRead({
                    notificationIds: dynamicIds,
                });
                if (actionError) {
                    setItems(previous);
                    toast.error("No pudimos marcar las notificaciones como leídas.");
                }
            } catch {
                setItems(previous);
                toast.error("No pudimos marcar las notificaciones como leídas.");
            }
        }

        setMarkingAll(false);
    };

    const dismissPushBanner = () => {
        setPushDismissed(true);
        try {
            sessionStorage.setItem(PUSH_DISMISS_KEY, "1");
        } catch {
            // Storage unavailable
        }
    };

    const showPushBar =
        isSupported && !isSubscribed && permission !== "denied" && !pushDismissed;

    const triggerLabel =
        unreadTotal > 0
            ? `Notificaciones, ${unreadTotal} sin leer`
            : "Notificaciones";

    const hasBothGroups = unreadItems.length > 0 && readItems.length > 0;
    const isEmptyAll = !loading && !error && items.length === 0;
    const isEmptyUnread = !loading && !error && activeTab === "unread" && unreadItems.length === 0;

    return (
        <div
            class="notif-control"
            data-season={season}
            ref={rootRef}
            onFocusOut={(event) => {
                if (
                    event.relatedTarget &&
                    !event.currentTarget.contains(event.relatedTarget as Node)
                ) {
                    setIsOpen(false);
                }
            }}
        >
            <button
                type="button"
                class="notif-trigger"
                ref={triggerRef}
                aria-expanded={isOpen}
                aria-haspopup="true"
                aria-controls={panelId}
                aria-label={triggerLabel}
                onClick={handleToggle}
            >
                <LucideBell
                    size={18}
                    class="notif-bell-icon"
                    data-unread={unreadTotal > 0 ? "true" : "false"}
                />
                {unreadTotal > 0 && (
                    <span class="notif-badge" aria-hidden="true">
                        {badgeLabel}
                    </span>
                )}
            </button>

            {isOpen && (
                <div
                    class="notif-panel"
                    id={panelId}
                    role="region"
                    aria-label="Centro de notificaciones"
                >
                    {/* Header */}
                    <div class="notif-header">
                        <div class="notif-header-row">
                            <div class="notif-title-group">
                                <h3 class="notif-title">Notificaciones</h3>
                            </div>
                            {unreadTotal > 0 && (
                                <button
                                    type="button"
                                    class="notif-mark-all"
                                    onClick={markAllAsRead}
                                    disabled={markingAll}
                                    title="Marcar todas como leídas"
                                >
                                    {markingAll ? (
                                        <LucideLoader2 size={13} class="animate-spin" />
                                    ) : (
                                        <LucideCheckCheck size={13} />
                                    )}
                                    <span>Marcar leídas</span>
                                </button>
                            )}
                        </div>

                        {items.length > 0 && (
                            <div class="notif-tabs" role="tablist" aria-label="Filtrar notificaciones">
                                <button
                                    type="button"
                                    role="tab"
                                    class="notif-tab"
                                    aria-selected={activeTab === "all"}
                                    onClick={() => setActiveTab("all")}
                                >
                                    <span>Todas</span>
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    class="notif-tab"
                                    aria-selected={activeTab === "unread"}
                                    onClick={() => setActiveTab("unread")}
                                >
                                    <span>Sin leer</span>
                                    {unreadTotal > 0 && (
                                        <span class="notif-tab-count">{unreadTotal}</span>
                                    )}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Body */}
                    <div class="notif-body">
                        {loading && (
                            <div class="notif-skeleton-list" role="status" aria-label="Cargando notificaciones">
                                {[0, 1, 2].map((i) => (
                                    <div class="notif-skeleton" key={i}>
                                        <div class="notif-skeleton-box" />
                                        <div class="notif-skeleton-lines">
                                            <div class="notif-skeleton-line is-title" />
                                            <div class="notif-skeleton-line" />
                                            <div class="notif-skeleton-line is-short" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {!loading && error && items.length === 0 && (
                            <div class="notif-empty">
                                <div class="notif-empty-icon">
                                    <LucideAlertCircle size={22} />
                                </div>
                                <p class="notif-empty-title">No pudimos cargar las alertas</p>
                                <p class="notif-empty-desc">
                                    Hubo un problema al conectar. Probá recargar en un momento.
                                </p>
                                <button
                                    type="button"
                                    class="notif-empty-action"
                                    onClick={() => void loadNotifications(true)}
                                >
                                    <LucideRefreshCw size={13} />
                                    <span>Reintentar</span>
                                </button>
                            </div>
                        )}

                        {isEmptyAll && (
                            <div class="notif-empty">
                                <div class="notif-empty-icon">
                                    <LucideInbox size={22} />
                                </div>
                                <p class="notif-empty-title">Estás al día</p>
                                <p class="notif-empty-desc">
                                    Cuando pase algo nuevo en la comunidad, lo vas a ver acá.
                                </p>
                            </div>
                        )}

                        {isEmptyUnread && (
                            <div class="notif-empty">
                                <div class="notif-empty-icon">
                                    <LucideCheckCheck size={22} />
                                </div>
                                <p class="notif-empty-title">Sin alertas pendientes</p>
                                <p class="notif-empty-desc">
                                    Ya leíste todas tus notificaciones recientes.
                                </p>
                                {readItems.length > 0 && (
                                    <button
                                        type="button"
                                        class="notif-empty-action"
                                        onClick={() => setActiveTab("all")}
                                    >
                                        <span>Ver anteriores</span>
                                    </button>
                                )}
                            </div>
                        )}

                        {!loading && unreadItems.length > 0 && (
                            <div class="notif-section">
                                {hasBothGroups && activeTab === "all" && (
                                    <div class="notif-section-label">Nuevas</div>
                                )}
                                <div class="notif-list">
                                    {unreadItems.map((notification, index) => (
                                        <NotificationItem
                                            key={`${notification.isDynamic ? "d" : "s"}-${notification.id}`}
                                            data={notification}
                                            index={index}
                                            onSelect={() => {
                                                markOneAsRead(notification);
                                                if (isRealLink(notification.link.url)) {
                                                    setIsOpen(false);
                                                }
                                            }}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {!loading && activeTab === "all" && readItems.length > 0 && (
                            <div class="notif-section">
                                {hasBothGroups && (
                                    <div class="notif-section-label">Anteriores</div>
                                )}
                                <div class="notif-list">
                                    {readItems.map((notification, index) => (
                                        <NotificationItem
                                            key={`${notification.isDynamic ? "d" : "s"}-${notification.id}`}
                                            data={notification}
                                            index={Math.min(index + unreadItems.length, 10)}
                                            onSelect={() => {
                                                if (isRealLink(notification.link.url)) {
                                                    setIsOpen(false);
                                                }
                                            }}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Push Banner */}
                    {showPushBar && (
                        <div class="notif-push-bar">
                            <span class="notif-push-icon" aria-hidden="true">
                                <LucideRadio size={15} />
                            </span>
                            <div class="notif-push-text">
                                <strong>Alertas en tiempo real</strong>
                                <span>Enterate al instante en tu navegador</span>
                            </div>
                            <button
                                type="button"
                                class="notif-push-btn"
                                onClick={subscribe}
                                disabled={loadingPush}
                            >
                                {loadingPush ? (
                                    <LucideLoader2 size={12} class="animate-spin" />
                                ) : null}
                                <span>{loadingPush ? "Activando…" : "Activar"}</span>
                            </button>
                            <button
                                type="button"
                                class="notif-push-dismiss"
                                onClick={dismissPushBanner}
                                aria-label="Ocultar aviso de alertas push"
                            >
                                <LucideX size={13} />
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

const NotificationItem = ({
    data,
    index,
    onSelect,
}: {
    data: NotificationItemData;
    index: number;
    onSelect: () => void;
}) => {
    const [imageBroken, setImageBroken] = useState(false);
    const meta = getNotificationMeta(data.type, data.tagLabel);
    const Icon = meta.icon;
    const hasLink = isRealLink(data.link.url);
    const external = hasLink && isExternalUrl(data.link.url);
    const time = formatRelativeTime(data.createdAt);
    const showImage = !!data.imageURL && !imageBroken;

    const inner = (
        <>
            <div class="notif-media">
                {showImage ? (
                    <>
                        <img
                            src={data.imageURL}
                            alt=""
                            class="notif-thumb"
                            width="40"
                            height="40"
                            loading="lazy"
                            onError={() => setImageBroken(true)}
                        />
                        <span class="notif-type-badge" aria-hidden="true">
                            <Icon size={10} />
                        </span>
                    </>
                ) : (
                    <span class="notif-icon-tile" aria-hidden="true">
                        <Icon size={17} />
                    </span>
                )}
            </div>

            <div class="notif-content">
                <div class="notif-item-head">
                    <h4 class="notif-item-title">{data.title}</h4>
                    {time.short && (
                        <time class="notif-time" dateTime={data.createdAt} title={time.full}>
                            {time.short}
                        </time>
                    )}
                </div>

                <p class="notif-item-desc">{data.description}</p>

                <div class="notif-item-foot">
                    <span class="notif-tag">{meta.label}</span>
                    {!data.read && <span class="notif-unread-dot" aria-label="Sin leer" />}
                    {hasLink && (
                        <span class="notif-link-hint">
                            {data.link.title}
                            <LucideArrowUpRight size={12} />
                        </span>
                    )}
                </div>
            </div>
        </>
    );

    const commonProps = {
        class: "notif-item",
        "data-unread": data.read ? "false" : "true",
        "data-tone": meta.tone,
        style: { "--i": Math.min(index, 10) } as Record<string, number>,
        onClick: onSelect,
    };

    if (hasLink) {
        return (
            <a
                {...commonProps}
                href={data.link.url}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
                {inner}
            </a>
        );
    }

    if (!data.read) {
        return (
            <button
                {...commonProps}
                type="button"
                aria-label={`Marcar como leída: ${data.title}`}
            >
                {inner}
            </button>
        );
    }

    return <div {...commonProps}>{inner}</div>;
};
