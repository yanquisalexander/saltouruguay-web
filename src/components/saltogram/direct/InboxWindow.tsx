import { useState, useEffect, useMemo, useCallback } from "preact/hooks";
import { actions } from "astro:actions";
import {
    LucideX,
    LucideSearch,
    LucideMessageCircle,
    LucideArrowUpRight,
    LucideRefreshCw,
    LucideAlertCircle,
} from "lucide-preact";
import { useChatStore, type ChatUser, type InboxMessagePayload } from "@/stores/chatStore";
import { useSaltogramPresence } from "@/hooks/useSaltogramPresence";
import ChatAvatar from "./ChatAvatar";
import { formatRelativeChatTime, getMessagePreview } from "./chat-utils";

interface Conversation {
    user: ChatUser;
    lastMessage: InboxMessagePayload;
    unreadCount: number;
}

interface InboxWindowProps {
    currentUserId: number;
    onClose: () => void;
}

export default function InboxWindow({ currentUserId, onClose }: InboxWindowProps) {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [search, setSearch] = useState("");

    const { openChat, lastInboxEvent, typingByUser, setUnreadSnapshot } = useChatStore();
    const { onlineUsers, isOnline } = useSaltogramPresence(true);

    const loadConversations = useCallback(async (showSpinner = false) => {
        if (showSpinner) setLoading(true);
        setError(false);
        try {
            const { data, error: actionError } = await actions.messages.getConversations();
            if (actionError) {
                setError(true);
                return;
            }
            const list = (data?.conversations ?? []) as Conversation[];
            setConversations(list);

            const unreadMap: Record<number, number> = {};
            for (const conv of list) {
                if (conv.unreadCount > 0) {
                    unreadMap[Number(conv.user.id)] = Number(conv.unreadCount);
                }
            }
            setUnreadSnapshot(unreadMap);
        } catch (err) {
            console.error("[InboxWindow] Error loading conversations:", err);
            setError(true);
        } finally {
            setLoading(false);
        }
    }, [setUnreadSnapshot]);

    useEffect(() => {
        void loadConversations(true);
    }, [loadConversations]);

    // ── Actualizar bandeja en vivo cuando llega un evento Pusher de inbox ──
    useEffect(() => {
        if (!lastInboxEvent) return;

        if (lastInboxEvent.direction === "read" && lastInboxEvent.partnerId) {
            const pid = Number(lastInboxEvent.partnerId);
            setConversations((prev) =>
                prev.map((conv) =>
                    Number(conv.user.id) === pid ? { ...conv, unreadCount: 0 } : conv
                )
            );
            return;
        }

        if (!lastInboxEvent.partner || !lastInboxEvent.lastMessage) return;

        const partner = lastInboxEvent.partner;
        const msg = lastInboxEvent.lastMessage;
        const pid = Number(partner.id);
        const isIncoming = lastInboxEvent.direction === "incoming";

        setConversations((prev) => {
            const existing = prev.find((c) => Number(c.user.id) === pid);
            const rest = prev.filter((c) => Number(c.user.id) === pid);

            if (existing?.lastMessage.id === msg.id) {
                return prev;
            }

            const updated: Conversation = {
                user: existing ? { ...existing.user, ...partner } : partner,
                lastMessage: msg,
                unreadCount: isIncoming
                    ? (existing?.unreadCount || 0) + 1
                    : existing?.unreadCount || 0,
            };

            return [updated, ...rest];
        });
    }, [lastInboxEvent]);

    const otherOnlineUsers = useMemo(
        () => onlineUsers.filter((u) => Number(u.id) !== currentUserId),
        [onlineUsers, currentUserId]
    );

    const query = search.trim().toLowerCase();

    const filteredConversations = useMemo(() => {
        if (!query) return conversations;
        return conversations.filter(
            (conv) =>
                conv.user.displayName.toLowerCase().includes(query) ||
                conv.user.username.toLowerCase().includes(query) ||
                (conv.lastMessage.content || "").toLowerCase().includes(query)
        );
    }, [conversations, query]);

    const filteredOnlineUsers = useMemo(() => {
        if (!query) return otherOnlineUsers;
        return otherOnlineUsers.filter(
            (u) =>
                u.displayName.toLowerCase().includes(query) ||
                u.username.toLowerCase().includes(query)
        );
    }, [otherOnlineUsers, query]);

    const existingPartnerIds = useMemo(
        () => new Set(conversations.map((c) => Number(c.user.id))),
        [conversations]
    );

    const extraOnlineMatches = useMemo(() => {
        if (!query) return [];
        return filteredOnlineUsers.filter((u) => !existingPartnerIds.has(Number(u.id)));
    }, [query, filteredOnlineUsers, existingPartnerIds]);

    return (
        <div
            class="chat-window is-floating"
            role="dialog"
            aria-label="Bandeja de mensajes"
        >
            {/* Header */}
            <div class="chat-header">
                <div class="chat-header-title-group">
                    <h3 class="chat-window-title">Mensajes</h3>
                    {otherOnlineUsers.length > 0 && (
                        <span class="chat-online-pill">
                            {otherOnlineUsers.length} en línea
                        </span>
                    )}
                </div>
                <div class="chat-header-actions">
                    <a
                        href="/saltogram/direct"
                        class="chat-icon-btn"
                        title="Abrir bandeja completa"
                        aria-label="Abrir bandeja completa"
                        onClick={onClose}
                    >
                        <LucideArrowUpRight size={15} />
                    </a>
                    <button
                        type="button"
                        class="chat-icon-btn is-danger"
                        title="Cerrar"
                        aria-label="Cerrar mensajes"
                        onClick={onClose}
                    >
                        <LucideX size={16} />
                    </button>
                </div>
            </div>

            {/* Search */}
            <div class="chat-search-wrap">
                <div class="chat-search-box">
                    <LucideSearch size={14} class="chat-search-icon" />
                    <input
                        type="text"
                        class="chat-search-input"
                        value={search}
                        onInput={(e) => setSearch(e.currentTarget.value)}
                        placeholder="Buscar conversación o usuario…"
                        aria-label="Buscar mensajes"
                    />
                    {search && (
                        <button
                            type="button"
                            class="chat-search-clear"
                            aria-label="Limpiar búsqueda"
                            onClick={() => setSearch("")}
                        >
                            <LucideX size={11} />
                        </button>
                    )}
                </div>
            </div>

            {/* Online Strip (solo cuando hay usuarios en línea y no hay búsqueda) */}
            {!query && otherOnlineUsers.length > 0 && (
                <div class="chat-online-strip">
                    <div class="chat-online-strip-label">En línea ahora</div>
                    <div class="chat-online-strip-list">
                        {otherOnlineUsers.slice(0, 12).map((u) => (
                            <button
                                key={u.id}
                                type="button"
                                class="chat-online-user"
                                title={`Chatear con ${u.displayName}`}
                                onClick={() => openChat(u)}
                            >
                                <ChatAvatar
                                    src={u.avatar}
                                    name={u.displayName}
                                    size={42}
                                    online
                                />
                                <span class="chat-online-user-name">
                                    {u.displayName.split(" ")[0]}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Conversation List */}
            <div class="chat-body">
                {loading && (
                    <div class="chat-skeleton-list" role="status" aria-label="Cargando conversaciones">
                        {[0, 1, 2, 3].map((i) => (
                            <div class="chat-skeleton-row" key={i}>
                                <div class="chat-skeleton-circle" />
                                <div class="chat-skeleton-lines">
                                    <div class="chat-skeleton-bar is-short" />
                                    <div class="chat-skeleton-bar is-mid" />
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!loading && error && conversations.length === 0 && (
                    <div class="chat-empty">
                        <div class="chat-empty-icon">
                            <LucideAlertCircle size={22} />
                        </div>
                        <p class="chat-empty-title">No pudimos cargar tus chats</p>
                        <p class="chat-empty-desc">
                            Hubo un problema al conectar. Volvé a intentarlo.
                        </p>
                        <button
                            type="button"
                            class="chat-empty-btn"
                            onClick={() => void loadConversations(true)}
                        >
                            <LucideRefreshCw size={12} />
                            <span>Reintentar</span>
                        </button>
                    </div>
                )}

                {!loading &&
                    !error &&
                    filteredConversations.length === 0 &&
                    extraOnlineMatches.length === 0 && (
                        <div class="chat-empty">
                            <div class="chat-empty-icon">
                                <LucideMessageCircle size={22} />
                            </div>
                            <p class="chat-empty-title">
                                {query ? "Sin resultados" : "Tu bandeja está vacía"}
                            </p>
                            <p class="chat-empty-desc">
                                {query
                                    ? `No encontramos chats que coincidan con “${search}”.`
                                    : "Abrí un perfil o tocá a alguien en línea para empezar a charlar."}
                            </p>
                        </div>
                    )}

                {!loading && (filteredConversations.length > 0 || extraOnlineMatches.length > 0) && (
                    <div class="chat-conv-list">
                        {filteredConversations.map((conv) => {
                            const pid = Number(conv.user.id);
                            const isFromMe = Number(conv.lastMessage.senderId) === currentUserId;
                            const isTyping = Boolean(typingByUser[pid]);
                            const online = isOnline(pid);
                            const preview = getMessagePreview(conv.lastMessage);

                            return (
                                <button
                                    key={pid}
                                    type="button"
                                    class="chat-conv-item"
                                    data-unread={conv.unreadCount > 0 ? "true" : "false"}
                                    onClick={() => openChat(conv.user)}
                                >
                                    <ChatAvatar
                                        src={conv.user.avatar}
                                        name={conv.user.displayName}
                                        size={42}
                                        online={online}
                                    />
                                    <div class="chat-conv-main">
                                        <div class="chat-conv-top">
                                            <span class="chat-conv-name">
                                                {conv.user.displayName}
                                            </span>
                                            <span class="chat-conv-time">
                                                {formatRelativeChatTime(conv.lastMessage.createdAt)}
                                            </span>
                                        </div>
                                        <div class="chat-conv-bottom">
                                            {isTyping ? (
                                                <span class="chat-conv-preview is-typing">
                                                    Escribiendo…
                                                </span>
                                            ) : (
                                                <span class="chat-conv-preview">
                                                    {isFromMe && (
                                                        <span class="chat-conv-you">Vos: </span>
                                                    )}
                                                    {preview}
                                                </span>
                                            )}
                                            {conv.unreadCount > 0 && (
                                                <span class="chat-conv-badge">
                                                    {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </button>
                            );
                        })}

                        {extraOnlineMatches.map((u) => (
                            <button
                                key={`online-${u.id}`}
                                type="button"
                                class="chat-conv-item"
                                data-unread="false"
                                onClick={() => openChat(u)}
                            >
                                <ChatAvatar
                                    src={u.avatar}
                                    name={u.displayName}
                                    size={42}
                                    online
                                />
                                <div class="chat-conv-main">
                                    <div class="chat-conv-top">
                                        <span class="chat-conv-name">{u.displayName}</span>
                                        <span class="chat-conv-time">En línea</span>
                                    </div>
                                    <div class="chat-conv-bottom">
                                        <span class="chat-conv-preview">
                                            @{u.username} · Iniciar charla
                                        </span>
                                    </div>
                                </div>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Footer */}
            <a href="/saltogram/direct" class="chat-inbox-footer" onClick={onClose}>
                <span>Ver todos en Saltogram</span>
                <LucideArrowUpRight size={13} />
            </a>
        </div>
    );
}
