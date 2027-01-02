import { useEffect, useCallback, useRef } from "preact/hooks";
import { actions } from "astro:actions";
import { LucideMessageCircle, LucideX } from "lucide-preact";
import { useChatStore, type ChatUser, type InboxMessagePayload } from "@/stores/chatStore";
import { useSaltogramPresence } from "@/hooks/useSaltogramPresence";
import { pusherService } from "@/services/pusher.client";
import { PUSHER_CHANNELS, PUSHER_EVENTS_DM } from "@/consts/pusher";
import ChatAvatar from "./ChatAvatar";
import MiniChatWindow from "./MiniChatWindow";
import InboxWindow from "./InboxWindow";
import "../../styles/chat-dock.css";

interface ChatDockProps {
    currentUser: any;
}

const STORAGE_KEY = "saltogram-chat-storage";

export default function ChatDock({ currentUser }: ChatDockProps) {
    const {
        openChats,
        minimizedChats,
        isInboxOpen,
        unreadByUser,
        totalUnread,
        typingByUser,
        toggleInbox,
        setInboxOpen,
        closeChat,
        maximizeChat,
        setUnreadSnapshot,
        incrementUnread,
        clearUnread,
        pushInboxEvent,
    } = useChatStore();

    const currentUserId = currentUser ? Number(currentUser.id) : 0;
    const { isOnline, onlineCount } = useSaltogramPresence(Boolean(currentUserId));
    const wasConnectedRef = useRef(false);

    const fetchUnreadSummary = useCallback(async () => {
        if (!currentUserId) return;
        try {
            const { data } = await actions.messages.getUnreadSummary();
            if (data) {
                setUnreadSnapshot(data.byUser || {});
            }
        } catch {
            // Reintentar en reconexión o al volver a la pestaña
        }
    }, [currentUserId, setUnreadSnapshot]);

    // ── Sincronización entre pestañas via localStorage ──
    useEffect(() => {
        const handleStorage = (e: StorageEvent) => {
            if (e.key === STORAGE_KEY) {
                useChatStore.getState().syncFromStorage();
            }
        };
        window.addEventListener("storage", handleStorage);
        return () => window.removeEventListener("storage", handleStorage);
    }, []);

    // ── Cerrar inbox al cambiar de ruta con View Transitions ──
    useEffect(() => {
        const handleSwap = () => setInboxOpen(false);
        document.addEventListener("astro:before-swap", handleSwap);
        return () => document.removeEventListener("astro:before-swap", handleSwap);
    }, [setInboxOpen]);

    // ── Unread summary inicial + reconexión + visibilidad ──
    useEffect(() => {
        if (!currentUserId) return;
        void fetchUnreadSummary();

        const handleVisibility = () => {
            if (document.visibilityState === "visible") {
                void fetchUnreadSummary();
            }
        };
        document.addEventListener("visibilitychange", handleVisibility);

        let unbindConn: (() => void) | undefined;
        try {
            const pusher = pusherService.getPusher();
            const handleStateChange = (states: { current: string; previous: string }) => {
                if (states.current === "connected") {
                    if (wasConnectedRef.current) {
                        void fetchUnreadSummary();
                    }
                    wasConnectedRef.current = true;
                }
            };
            wasConnectedRef.current = pusher.connection.state === "connected";
            pusher.connection.bind("state_change", handleStateChange);
            unbindConn = () => pusher.connection.unbind("state_change", handleStateChange);
        } catch {
            // Pusher no disponible
        }

        return () => {
            document.removeEventListener("visibilitychange", handleVisibility);
            unbindConn?.();
        };
    }, [currentUserId, fetchUnreadSummary]);

    // ── Canal privado de inbox para badges y previews en tiempo real ──
    useEffect(() => {
        if (!currentUserId) return;

        const inboxChannel = PUSHER_CHANNELS.SALTOGRAM_INBOX(currentUserId);

        const handleInboxUpdate = (data: {
            direction: "incoming" | "outgoing" | "read";
            partner?: ChatUser;
            partnerId?: number;
            lastMessage?: InboxMessagePayload;
        }) => {
            if (!data) return;

            if (data.direction === "read" && data.partnerId) {
                clearUnread(data.partnerId);
            } else if (data.direction === "incoming" && data.partner?.id) {
                const partnerId = Number(data.partner.id);
                const state = useChatStore.getState();
                const isActivelyOpen =
                    state.openChats.some((c) => Number(c.id) === partnerId) &&
                    !state.minimizedChats.includes(partnerId) &&
                    document.hasFocus();

                if (!isActivelyOpen) {
                    incrementUnread(partnerId);
                }
            }

            pushInboxEvent(data);
        };

        try {
            pusherService.bind(inboxChannel, PUSHER_EVENTS_DM.INBOX_UPDATE, handleInboxUpdate);
        } catch (err) {
            console.warn("[ChatDock] Error al suscribir inbox:", err);
        }

        return () => {
            pusherService.unbind(inboxChannel, PUSHER_EVENTS_DM.INBOX_UPDATE, handleInboxUpdate);
        };
    }, [currentUserId, incrementUnread, clearUnread, pushInboxEvent]);

    if (!currentUser) return null;

    const expandedChats = openChats.filter((chat) => !minimizedChats.includes(Number(chat.id)));
    const minimizedList = openChats.filter((chat) => minimizedChats.includes(Number(chat.id)));
    const othersOnlineCount = Math.max(0, onlineCount - (isOnline(currentUserId) ? 1 : 0));
    const badgeText = totalUnread > 99 ? "99+" : String(totalUnread);

    return (
        <aside class="chat-dock" aria-label="Mensajes de Saltogram">
            {/* Launcher + Inbox Drawer */}
            <div class="chat-dock-launcher">
                {isInboxOpen && (
                    <div class="chat-dock-inbox-slot">
                        <InboxWindow
                            currentUserId={currentUserId}
                            onClose={() => setInboxOpen(false)}
                        />
                    </div>
                )}

                <button
                    type="button"
                    class="chat-dock-trigger"
                    aria-expanded={isInboxOpen}
                    aria-label={
                        totalUnread > 0
                            ? `Mensajes, ${totalUnread} sin leer`
                            : "Abrir mensajes"
                    }
                    title="Mensajes de Saltogram"
                    onClick={toggleInbox}
                >
                    <LucideMessageCircle size={22} />
                    {othersOnlineCount > 0 && !isInboxOpen && (
                        <span
                            class="chat-dock-online-dot"
                            title={`${othersOnlineCount} en línea`}
                        />
                    )}
                    {totalUnread > 0 && (
                        <span class="chat-unread-badge" aria-hidden="true">
                            {badgeText}
                        </span>
                    )}
                </button>
            </div>

            {/* Minimized Avatar Bubbles */}
            {minimizedList.length > 0 && (
                <div class="chat-dock-bubbles">
                    {minimizedList.map((chat) => {
                        const chatId = Number(chat.id);
                        const unread = unreadByUser[chatId] || 0;
                        const isTyping = Boolean(typingByUser[chatId]);
                        return (
                            <div key={chatId} class="chat-bubble-slot">
                                <span class="chat-bubble-tooltip">
                                    {isTyping ? `${chat.displayName} escribe…` : chat.displayName}
                                </span>
                                <button
                                    type="button"
                                    class="chat-bubble-btn"
                                    data-typing={isTyping ? "true" : "false"}
                                    aria-label={`Abrir chat con ${chat.displayName}`}
                                    onClick={() => maximizeChat(chatId)}
                                >
                                    <ChatAvatar
                                        src={chat.avatar}
                                        name={chat.displayName}
                                        size={42}
                                        online={isOnline(chatId)}
                                    />
                                    {unread > 0 && (
                                        <span class="chat-unread-badge" aria-hidden="true">
                                            {unread > 99 ? "99+" : unread}
                                        </span>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    class="chat-bubble-close"
                                    aria-label={`Cerrar chat con ${chat.displayName}`}
                                    onClick={() => closeChat(chatId)}
                                >
                                    <LucideX size={10} />
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Open MiniChat Windows */}
            {expandedChats.map((chat) => (
                <div key={chat.id} class="chat-dock-window-slot">
                    <MiniChatWindow
                        otherUser={chat}
                        currentUser={currentUser}
                    />
                </div>
            ))}
        </aside>
    );
}
