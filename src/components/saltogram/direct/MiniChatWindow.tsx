import { useState, useEffect, useRef, useCallback } from "preact/hooks";
import { actions } from "astro:actions";
import { toast } from "sonner";
import {
    LucideX,
    LucideMinus,
    LucideSend,
    LucideSmile,
    LucideLoader2,
    LucideCheck,
    LucideCheckCheck,
    LucideMaximize2,
    LucideMessageCircle,
} from "lucide-preact";
import { useChatStore, type ChatUser, type InboxMessagePayload } from "@/stores/chatStore";
import { useSaltogramPresence } from "@/hooks/useSaltogramPresence";
import { pusherService } from "@/services/pusher.client";
import { PUSHER_CHANNELS, PUSHER_EVENTS_DM } from "@/consts/pusher";
import ChatAvatar from "./ChatAvatar";
import {
    QUICK_EMOJIS,
    formatChatTime,
    formatDateSeparator,
    isEmojiOnly,
} from "./chat-utils";

interface MiniChatWindowProps {
    otherUser: ChatUser;
    currentUser: any;
}

interface LocalMessage extends InboxMessagePayload {
    pending?: boolean;
}

const BC_CHANNEL_NAME = "saltogram-chat-bc";
const TYPING_TIMEOUT_MS = 2200;

export default function MiniChatWindow({ otherUser, currentUser }: MiniChatWindowProps) {
    const [messages, setMessages] = useState<LocalMessage[]>([]);
    const [newMessage, setNewMessage] = useState("");
    const [sending, setSending] = useState(false);
    const [loading, setLoading] = useState(true);
    const [otherTyping, setOtherTyping] = useState(false);
    const [emojiOpen, setEmojiOpen] = useState(false);
    const [connState, setConnState] = useState<string>("connected");

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const emojiWrapRef = useRef<HTMLDivElement>(null);
    const bcRef = useRef<BroadcastChannel | null>(null);
    const typingThrottleRef = useRef<number>(0);
    const typingTimeoutRef = useRef<number>(0);
    const wasConnectedRef = useRef<boolean>(false);

    const { closeChat, minimizeChat, clearUnread, setTyping } = useChatStore();
    const { isOnline } = useSaltogramPresence(true);

    const currentUserId = Number(currentUser.id);
    const otherUserId = Number(otherUser.id);
    const dmChannel = PUSHER_CHANNELS.DM(currentUserId, otherUserId);
    const partnerOnline = isOnline(otherUserId);

    const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
        messagesEndRef.current?.scrollIntoView({ behavior });
    }, []);

    const broadcastSync = useCallback(
        (type: "new-message" | "read", payload: any) => {
            try {
                bcRef.current?.postMessage({ type, partnerId: otherUserId, payload });
            } catch {
                // Ignorar errores de BroadcastChannel
            }
        },
        [otherUserId]
    );

    const markConversationRead = useCallback(async () => {
        clearUnread(otherUserId);
        try {
            await actions.messages.markAsRead({ otherUserId });
            broadcastSync("read", { readerId: currentUserId });
        } catch {
            // Silencio: se reconcilia al volver a enfocar
        }
    }, [otherUserId, currentUserId, clearUnread, broadcastSync]);

    const loadMessages = useCallback(
        async (showSpinner = false) => {
            if (showSpinner) setLoading(true);
            try {
                const { data } = await actions.messages.getConversation({ otherUserId });
                if (data?.messages) {
                    const list = data.messages as LocalMessage[];
                    setMessages(list);

                    const hasUnread = list.some(
                        (m) => Number(m.senderId) === otherUserId && !m.isRead
                    );
                    if (hasUnread && document.hasFocus()) {
                        void markConversationRead();
                    } else if (!hasUnread) {
                        clearUnread(otherUserId);
                    }
                }
            } catch (err) {
                console.error("[MiniChatWindow] Error loading messages:", err);
            } finally {
                setLoading(false);
            }
        },
        [otherUserId, markConversationRead, clearUnread]
    );

    // ── Carga inicial + reconciliación al volver a la pestaña o reconectar Pusher ──
    useEffect(() => {
        void loadMessages(true);

        const handleVisibility = () => {
            if (document.visibilityState === "visible") {
                void loadMessages(false);
            }
        };
        const handleFocus = () => {
            void markConversationRead();
        };
        document.addEventListener("visibilitychange", handleVisibility);
        window.addEventListener("focus", handleFocus);

        let unbindConn: (() => void) | undefined;
        try {
            const pusher = pusherService.getPusher();
            const handleState = (states: { current: string }) => {
                setConnState(states.current);
                if (states.current === "connected") {
                    if (wasConnectedRef.current) {
                        void loadMessages(false);
                    }
                    wasConnectedRef.current = true;
                }
            };
            setConnState(pusher.connection.state);
            wasConnectedRef.current = pusher.connection.state === "connected";
            pusher.connection.bind("state_change", handleState);
            unbindConn = () => pusher.connection.unbind("state_change", handleState);
        } catch {
            // Pusher no disponible
        }

        return () => {
            document.removeEventListener("visibilitychange", handleVisibility);
            window.removeEventListener("focus", handleFocus);
            unbindConn?.();
        };
    }, [loadMessages, markConversationRead]);

    // ── Pusher: mensajes, typing y confirmaciones de lectura en tiempo real ──
    useEffect(() => {
        const handleNewMessage = (data: InboxMessagePayload) => {
            if (!data) return;

            setMessages((prev) => {
                if (data.id && prev.some((m) => m.id === data.id)) return prev;
                // Reconciliar si ya existe el mensaje optimista propio
                if (Number(data.senderId) === currentUserId) {
                    const hasPendingMatch = prev.some(
                        (m) => m.pending && m.content === data.content
                    );
                    if (hasPendingMatch) {
                        let replaced = false;
                        return prev.map((m) => {
                            if (!replaced && m.pending && m.content === data.content) {
                                replaced = true;
                                return { ...data, pending: false };
                            }
                            return m;
                        });
                    }
                }
                return [...prev, { ...data, pending: false }];
            });

            if (Number(data.senderId) === otherUserId) {
                setOtherTyping(false);
                setTyping(otherUserId, false);
                if (document.hasFocus()) {
                    void markConversationRead();
                }
            }
        };

        const handleRead = (data: { readerId: number; messageIds?: number[] }) => {
            if (!data || Number(data.readerId) !== otherUserId) return;
            setMessages((prev) =>
                prev.map((m) =>
                    Number(m.senderId) === currentUserId ? { ...m, isRead: true } : m
                )
            );
        };

        const handleTypingEvent = (data: { senderId: number }) => {
            if (!data || Number(data.senderId) !== otherUserId) return;
            setOtherTyping(true);
            setTyping(otherUserId, true);
            clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = window.setTimeout(() => {
                setOtherTyping(false);
                setTyping(otherUserId, false);
            }, TYPING_TIMEOUT_MS);
        };

        try {
            pusherService.bind(dmChannel, PUSHER_EVENTS_DM.NEW_MESSAGE, handleNewMessage);
            pusherService.bind(dmChannel, PUSHER_EVENTS_DM.MESSAGE_READ, handleRead);
            pusherService.bind(dmChannel, PUSHER_EVENTS_DM.CLIENT_TYPING, handleTypingEvent);
        } catch (err) {
            console.error("[MiniChatWindow] Pusher bind error:", err);
        }

        return () => {
            pusherService.unbind(dmChannel, PUSHER_EVENTS_DM.NEW_MESSAGE, handleNewMessage);
            pusherService.unbind(dmChannel, PUSHER_EVENTS_DM.MESSAGE_READ, handleRead);
            pusherService.unbind(dmChannel, PUSHER_EVENTS_DM.CLIENT_TYPING, handleTypingEvent);
            clearTimeout(typingTimeoutRef.current);
            setTyping(otherUserId, false);
        };
    }, [dmChannel, currentUserId, otherUserId, markConversationRead, setTyping]);

    // ── BroadcastChannel: sincronización inmediata entre pestañas ──
    useEffect(() => {
        if (typeof BroadcastChannel === "undefined") return;
        const bc = new BroadcastChannel(BC_CHANNEL_NAME);
        bcRef.current = bc;

        bc.onmessage = (event) => {
            const { type, partnerId, payload } = event.data || {};
            if (Number(partnerId) !== otherUserId) return;

            if (type === "new-message" && payload?.id) {
                setMessages((prev) =>
                    prev.some((m) => m.id === payload.id) ? prev : [...prev, payload]
                );
            } else if (type === "read") {
                clearUnread(otherUserId);
            }
        };

        return () => {
            bc.close();
            bcRef.current = null;
        };
    }, [otherUserId, clearUnread]);

    // ── Cerrar selector de emojis al hacer clic fuera o con Escape ──
    useEffect(() => {
        if (!emojiOpen) return;
        const onPointer = (e: PointerEvent) => {
            if (!emojiWrapRef.current?.contains(e.target as Node)) {
                setEmojiOpen(false);
            }
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setEmojiOpen(false);
        };
        document.addEventListener("pointerdown", onPointer);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("pointerdown", onPointer);
            document.removeEventListener("keydown", onKey);
        };
    }, [emojiOpen]);

    useEffect(() => {
        scrollToBottom(loading ? "auto" : "smooth");
    }, [messages.length, otherTyping, loading, scrollToBottom]);

    const emitTyping = useCallback(() => {
        const now = Date.now();
        if (now - typingThrottleRef.current < 1800) return;
        typingThrottleRef.current = now;
        try {
            const channel = pusherService.getChannel(dmChannel);
            channel?.trigger(PUSHER_EVENTS_DM.CLIENT_TYPING, {
                senderId: currentUserId,
                userId: currentUserId,
                username: currentUser.displayName || currentUser.name || currentUser.username,
            });
        } catch {
            // Silencio si el canal aún no está listo
        }
    }, [dmChannel, currentUserId, currentUser.displayName, currentUser.name, currentUser.username]);

    const sendContent = async (rawText: string) => {
        const content = rawText.trim();
        if (!content || sending) return;

        const tempId = -Date.now();
        const optimistic: LocalMessage = {
            id: tempId,
            senderId: currentUserId,
            receiverId: otherUserId,
            content,
            reaction: null,
            story: null,
            storyId: null,
            createdAt: new Date().toISOString(),
            isRead: false,
            pending: true,
        };

        setMessages((prev) => [...prev, optimistic]);
        setNewMessage("");
        setEmojiOpen(false);
        setSending(true);

        try {
            const { data, error } = await actions.messages.send({
                receiverId: otherUserId,
                content,
            });

            if (error || !data?.message) {
                throw new Error(error?.message || "No se pudo enviar");
            }

            const saved = data.message as LocalMessage;
            setMessages((prev) => {
                // Evitar duplicado si Pusher llegó antes que la respuesta HTTP
                const alreadySaved = prev.some((m) => m.id === saved.id);
                if (alreadySaved) {
                    return prev.filter((m) => m.id !== tempId);
                }
                return prev.map((m) => (m.id === tempId ? { ...saved, pending: false } : m));
            });
            broadcastSync("new-message", saved);
        } catch (err) {
            console.error("[MiniChatWindow] Error sending:", err);
            setMessages((prev) => prev.filter((m) => m.id !== tempId));
            setNewMessage(content);
            toast.error("No pudimos enviar el mensaje.");
        } finally {
            setSending(false);
        }
    };

    const statusText = otherTyping
        ? "Escribiendo…"
        : partnerOnline
          ? "En línea"
          : "Desconectado";
    const statusState = otherTyping ? "typing" : partnerOnline ? "online" : "offline";
    const showConnBanner = connState === "connecting" || connState === "unavailable" || connState === "disconnected";

    return (
        <div
            class="chat-window"
            role="dialog"
            aria-label={`Chat con ${otherUser.displayName}`}
        >
            {/* Header */}
            <div
                class="chat-header is-clickable"
                onClick={() => minimizeChat(otherUserId)}
            >
                <a
                    href={`/saltogram/u/${otherUser.username}`}
                    class="chat-partner-link"
                    onClick={(e) => e.stopPropagation()}
                    title={`Ver perfil de ${otherUser.displayName}`}
                >
                    <ChatAvatar
                        src={otherUser.avatar}
                        name={otherUser.displayName}
                        size={34}
                        online={partnerOnline}
                    />
                    <div class="chat-partner-info">
                        <h3 class="chat-partner-name">{otherUser.displayName}</h3>
                        <span class="chat-partner-status" data-state={statusState}>
                            {statusText}
                        </span>
                    </div>
                </a>

                <div class="chat-header-actions" onClick={(e) => e.stopPropagation()}>
                    <a
                        href={`/saltogram/direct/${otherUserId}`}
                        class="chat-icon-btn"
                        title="Expandir chat"
                        aria-label="Expandir conversación"
                    >
                        <LucideMaximize2 size={13} />
                    </a>
                    <button
                        type="button"
                        class="chat-icon-btn"
                        title="Minimizar"
                        aria-label={`Minimizar chat con ${otherUser.displayName}`}
                        onClick={() => minimizeChat(otherUserId)}
                    >
                        <LucideMinus size={15} />
                    </button>
                    <button
                        type="button"
                        class="chat-icon-btn is-danger"
                        title="Cerrar"
                        aria-label={`Cerrar chat con ${otherUser.displayName}`}
                        onClick={() => closeChat(otherUserId)}
                    >
                        <LucideX size={15} />
                    </button>
                </div>
            </div>

            {showConnBanner && (
                <div class="chat-conn-banner">
                    Reconectando en tiempo real…
                </div>
            )}

            {/* Messages Area */}
            <div class="chat-body">
                {loading ? (
                    <div class="chat-empty">
                        <LucideLoader2 class="animate-spin" size={22} color="#d8b4fe" />
                    </div>
                ) : messages.length === 0 ? (
                    <div class="chat-empty">
                        <div class="chat-empty-icon">
                            <LucideMessageCircle size={20} />
                        </div>
                        <p class="chat-empty-title">Saludá a {otherUser.displayName}</p>
                        <p class="chat-empty-desc">
                            Los mensajes se actualizan al instante.
                        </p>
                    </div>
                ) : (
                    <div class="chat-messages">
                        {messages.map((msg, index) => {
                            const isMe = Number(msg.senderId) === currentUserId;
                            const prev = messages[index - 1];
                            const next = messages[index + 1];

                            const showDate =
                                index === 0 ||
                                new Date(msg.createdAt).toDateString() !==
                                    new Date(prev.createdAt).toDateString();

                            const isFirstInGroup =
                                !prev || showDate || Number(prev.senderId) !== Number(msg.senderId);
                            const isLastInGroup =
                                !next ||
                                new Date(next.createdAt).toDateString() !==
                                    new Date(msg.createdAt).toDateString() ||
                                Number(next.senderId) !== Number(msg.senderId);

                            const textContent = msg.content || msg.reaction || "";
                            const emojiOnly = !msg.story && isEmojiOnly(textContent);

                            const radiusStyle = emojiOnly
                                ? undefined
                                : {
                                      borderTopRightRadius: isMe && !isFirstInGroup ? "5px" : "17px",
                                      borderBottomRightRadius: isMe && !isLastInGroup ? "5px" : "17px",
                                      borderTopLeftRadius: !isMe && !isFirstInGroup ? "5px" : "17px",
                                      borderBottomLeftRadius: !isMe && !isLastInGroup ? "5px" : "17px",
                                  };

                            const isLastMessage = index === messages.length - 1;

                            return (
                                <div key={msg.id}>
                                    {showDate && (
                                        <div class="chat-date-sep">
                                            <span>{formatDateSeparator(msg.createdAt)}</span>
                                        </div>
                                    )}
                                    <div
                                        class={`chat-msg-row ${isMe ? "is-me" : "is-other"} ${
                                            isFirstInGroup ? "is-group-start" : ""
                                        }`}
                                    >
                                        <div
                                            class={`chat-bubble ${isMe ? "is-me" : "is-other"} ${
                                                emojiOnly ? "is-emoji" : ""
                                            } ${msg.pending ? "is-pending" : ""}`}
                                            style={radiusStyle}
                                        >
                                            {msg.story && (
                                                <div class="chat-story-quote">
                                                    <span>Respondió a una historia</span>
                                                    {msg.story.mediaType === "video" ? (
                                                        <video
                                                            src={msg.story.mediaUrl}
                                                            class="chat-story-media"
                                                            muted
                                                            preload="metadata"
                                                        />
                                                    ) : (
                                                        <img
                                                            src={msg.story.mediaUrl}
                                                            alt="Historia"
                                                            class="chat-story-media"
                                                        />
                                                    )}
                                                </div>
                                            )}
                                            {textContent}
                                        </div>

                                        {(isLastInGroup || isLastMessage) && (
                                            <div class="chat-msg-meta">
                                                <span>{formatChatTime(msg.createdAt)}</span>
                                                {isMe && !msg.pending && (
                                                    <span
                                                        class={`chat-msg-receipt ${
                                                            msg.isRead ? "is-read" : ""
                                                        }`}
                                                        title={msg.isRead ? "Leído" : "Enviado"}
                                                    >
                                                        {msg.isRead ? (
                                                            <LucideCheckCheck size={12} />
                                                        ) : (
                                                            <LucideCheck size={12} />
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}

                        {otherTyping && (
                            <div class="chat-msg-row is-other">
                                <div class="chat-typing" aria-label="Escribiendo">
                                    <span class="chat-typing-dot" />
                                    <span class="chat-typing-dot" />
                                    <span class="chat-typing-dot" />
                                </div>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>
                )}
            </div>

            {/* Composer */}
            <div class="chat-composer" ref={emojiWrapRef}>
                {emojiOpen && (
                    <div class="chat-emoji-popover" role="menu" aria-label="Emojis rápidos">
                        {QUICK_EMOJIS.map((emoji) => (
                            <button
                                key={emoji}
                                type="button"
                                class="chat-emoji-option"
                                onClick={() => {
                                    setNewMessage((prev) => prev + emoji);
                                    setEmojiOpen(false);
                                    inputRef.current?.focus();
                                }}
                            >
                                {emoji}
                            </button>
                        ))}
                    </div>
                )}

                <form
                    class="chat-composer-pill"
                    onSubmit={(e) => {
                        e.preventDefault();
                        void sendContent(newMessage);
                    }}
                >
                    <button
                        type="button"
                        class="chat-icon-btn"
                        title="Emojis"
                        aria-label="Insertar emoji"
                        onClick={() => setEmojiOpen((v) => !v)}
                    >
                        <LucideSmile size={17} />
                    </button>
                    <input
                        ref={inputRef}
                        type="text"
                        class="chat-composer-input"
                        value={newMessage}
                        onInput={(e) => {
                            setNewMessage(e.currentTarget.value);
                            emitTyping();
                        }}
                        placeholder="Escribí un mensaje…"
                        aria-label="Mensaje"
                        maxLength={2000}
                    />
                    <button
                        type="submit"
                        class="chat-send-btn"
                        disabled={!newMessage.trim() || sending}
                        aria-label="Enviar mensaje"
                    >
                        {sending ? (
                            <LucideLoader2 class="animate-spin" size={15} />
                        ) : (
                            <LucideSend size={15} />
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
}
