import { useEffect, useMemo, useState } from "preact/hooks";
import { LucideLoader2, LucideMessageCircle, LucideRefreshCw, LucideSearch, LucideX } from "lucide-preact";
import type { Session } from "@auth/core/types";
import type { ConversationPreview } from "@/types/saltogram";
import { route } from "preact-router";
import { useSaltogramPresence } from "@/hooks/useSaltogramPresence";
import { useChatStore } from "@/stores/chatStore";
import ChatAvatar from "../direct/ChatAvatar";
import { formatRelativeChatTime, getMessagePreview } from "../direct/chat-utils";
import "../../styles/chat-dock.css";

interface DirectViewProps {
    user?: Session["user"];
    conversations: ConversationPreview[];
    loadingConversations: boolean;
    loadConversations: () => void;
    path?: string;
}

export default function DirectView({
    user,
    conversations,
    loadingConversations,
    loadConversations,
}: DirectViewProps) {
    const [search, setSearch] = useState("");
    const currentUserId = user ? Number(user.id) : 0;
    const { onlineUsers, isOnline } = useSaltogramPresence(Boolean(currentUserId));
    const lastInboxEvent = useChatStore((s) => s.lastInboxEvent);
    const typingByUser = useChatStore((s) => s.typingByUser);

    useEffect(() => {
        document.title = "Mensajes - Saltogram";
    }, []);

    // Refrescar lista si llega un evento de inbox en vivo
    useEffect(() => {
        if (!lastInboxEvent || !user) return;
        loadConversations();
    }, [lastInboxEvent?.nonce]);

    const otherOnlineUsers = useMemo(
        () => onlineUsers.filter((u) => Number(u.id) !== currentUserId),
        [onlineUsers, currentUserId]
    );

    const query = search.trim().toLowerCase();
    const filtered = useMemo(() => {
        if (!query) return conversations;
        return conversations.filter(
            (conv) =>
                conv.user.displayName.toLowerCase().includes(query) ||
                conv.user.username.toLowerCase().includes(query) ||
                (conv.lastMessage.content || "").toLowerCase().includes(query)
        );
    }, [conversations, query]);

    return (
        <section
            class="chat-window"
            style={{
                width: "100%",
                height: "auto",
                maxHeight: "none",
                minHeight: "480px",
                borderRadius: "24px",
                borderBottom: "1px solid var(--chat-border)",
                pointerEvents: "auto",
            }}
        >
            <header class="chat-header">
                <div class="chat-header-title-group">
                    <h2 class="chat-window-title" style={{ fontSize: "24px" }}>
                        Mensajes
                    </h2>
                    {otherOnlineUsers.length > 0 && (
                        <span class="chat-online-pill">{otherOnlineUsers.length} en línea</span>
                    )}
                </div>
                <button
                    type="button"
                    class="chat-icon-btn"
                    onClick={loadConversations}
                    title="Actualizar conversaciones"
                    aria-label="Actualizar conversaciones"
                >
                    <LucideRefreshCw
                        size={15}
                        class={loadingConversations ? "animate-spin" : ""}
                    />
                </button>
            </header>

            {user ? (
                <>
                    <div class="chat-search-wrap">
                        <div class="chat-search-box">
                            <LucideSearch size={14} class="chat-search-icon" />
                            <input
                                type="text"
                                class="chat-search-input"
                                value={search}
                                onInput={(e) => setSearch(e.currentTarget.value)}
                                placeholder="Buscar conversación…"
                                aria-label="Buscar conversaciones"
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

                    {!query && otherOnlineUsers.length > 0 && (
                        <div class="chat-online-strip">
                            <div class="chat-online-strip-label">En línea ahora</div>
                            <div class="chat-online-strip-list">
                                {otherOnlineUsers.slice(0, 16).map((u) => (
                                    <button
                                        key={u.id}
                                        type="button"
                                        class="chat-online-user"
                                        onClick={() => route(`/saltogram/direct/${u.id}`)}
                                    >
                                        <ChatAvatar
                                            src={u.avatar}
                                            name={u.displayName}
                                            size={44}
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

                    <div class="chat-body">
                        {filtered.length === 0 ? (
                            <div class="chat-empty">
                                {loadingConversations ? (
                                    <LucideLoader2 size={28} class="animate-spin" color="#d8b4fe" />
                                ) : (
                                    <>
                                        <div class="chat-empty-icon">
                                            <LucideMessageCircle size={22} />
                                        </div>
                                        <p class="chat-empty-title">
                                            {query ? "Sin resultados" : "Tu bandeja está tranquila"}
                                        </p>
                                        <p class="chat-empty-desc">
                                            {query
                                                ? `No encontramos chats que coincidan con “${search}”.`
                                                : "Charlá con tus amistades o respondé historias para iniciar una conversación."}
                                        </p>
                                    </>
                                )}
                            </div>
                        ) : (
                            <div class="chat-conv-list">
                                {filtered.map((conv) => {
                                    const pid = Number(conv.user.id);
                                    const isFromMe = Number(conv.lastMessage.senderId) === currentUserId;
                                    const isTyping = Boolean(typingByUser[pid]);
                                    const preview = getMessagePreview(conv.lastMessage);

                                    return (
                                        <button
                                            key={pid}
                                            type="button"
                                            class="chat-conv-item"
                                            data-unread={conv.unreadCount > 0 ? "true" : "false"}
                                            onClick={() => route(`/saltogram/direct/${pid}`)}
                                        >
                                            <ChatAvatar
                                                src={conv.user.avatar}
                                                name={conv.user.displayName}
                                                size={46}
                                                online={isOnline(pid)}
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
                            </div>
                        )}
                    </div>
                </>
            ) : (
                <div class="chat-empty">
                    <div class="chat-empty-icon">
                        <LucideMessageCircle size={22} />
                    </div>
                    <p class="chat-empty-title">Iniciá sesión para chatear</p>
                    <p class="chat-empty-desc">
                        Conectá tu cuenta para acceder a tus mensajes directos.
                    </p>
                </div>
            )}
        </section>
    );
}
