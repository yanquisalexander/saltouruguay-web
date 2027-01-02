import { useEffect, useRef, useState, useCallback } from "preact/hooks";
import { actions } from "astro:actions";
import { toast } from "sonner";
import {
    LucideArrowLeft,
    LucideLoader2,
    LucideSend,
    LucideSmile,
    LucideCheck,
    LucideCheckCheck,
    LucideMessageCircle,
} from "lucide-preact";
import type { Session } from "@auth/core/types";
import { route } from "preact-router";
import { pusherService } from "@/services/pusher.client";
import { PUSHER_CHANNELS, PUSHER_EVENTS_DM } from "@/consts/pusher";
import { useSaltogramPresence } from "@/hooks/useSaltogramPresence";
import { useChatStore, type InboxMessagePayload } from "@/stores/chatStore";
import ChatAvatar from "../direct/ChatAvatar";
import {
    QUICK_EMOJIS,
    formatChatTime,
    formatDateSeparator,
    isEmojiOnly,
} from "../direct/chat-utils";
import "../../styles/chat-dock.css";

interface ChatViewProps {
    partnerId?: string;
    user?: Session["user"];
    path?: string;
}

interface Message extends InboxMessagePayload {
    pending?: boolean;
}

interface Partner {
    id: number;
    username: string;
    displayName: string;
    avatar: string | null;
}

const TYPING_TIMEOUT_MS = 2200;

export default function ChatView({ partnerId, user }: ChatViewProps) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [partner, setPartner] = useState<Partner | null>(null);
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [inputText, setInputText] = useState("");
    const [otherTyping, setOtherTyping] = useState(false);
    const [emojiOpen, setEmojiOpen] = useState(false);
    const [connState, setConnState] = useState("connected");

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const emojiWrapRef = useRef<HTMLDivElement>(null);
    const typingThrottleRef = useRef<number>(0);
    const typingTimeoutRef = useRef<number>(0);
    const wasConnectedRef = useRef<boolean>(false);

    const currentUserId = Number(user?.id);
    const otherUserId = Number(partnerId);
    const dmChannel = PUSHER_CHANNELS.DM(currentUserId, otherUserId);

    const { isOnline } = useSaltogramPresence(Boolean(user));
    const { clearUnread, setTyping } = useChatStore();
    const partnerOnline = isOnline(otherUserId);

    const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
        messagesEndRef.current?.scrollIntoView({ behavior });
    }, []);

    const markConversationRead = useCallback(async () => {
        if (!otherUserId) return;
        clearUnread(otherUserId);
        try {
            await actions.messages.markAsRead({ otherUserId });
        } catch {
            // Reconciliación automática al enfocar
        }
    }, [otherUserId, clearUnread]);

    const loadConversation = useCallback(
        async (showSpinner = false) => {
            if (!partnerId || !user || !otherUserId) return;
            if (showSpinner) setLoading(true);
            try {
                const { data, error } = await actions.messages.getConversation({ otherUserId });
                if (error) throw new Error(error.message);

                const list = (data?.messages as Message[]) ?? [];
                setMessages(list);
                setPartner((data?.partner as Partner) ?? null);

                const hasUnread = list.some(
                    (m) => Number(m.senderId) === otherUserId && !m.isRead
                );
                if (hasUnread && document.hasFocus()) {
                    await markConversationRead();
                } else if (!hasUnread) {
                    clearUnread(otherUserId);
                }
            } catch (err) {
                console.error(err);
                if (showSpinner) toast.error("Error al cargar la conversación");
            } finally {
                setLoading(false);
            }
        },
        [partnerId, user, otherUserId, markConversationRead, clearUnread]
    );

    useEffect(() => {
        void loadConversation(true);

        const handleVisibility = () => {
            if (document.visibilityState === "visible") {
                void loadConversation(false);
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
                        void loadConversation(false);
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
    }, [loadConversation, markConversationRead]);

    // ── Pusher DM: mensajes, lecturas y typing con unbind seguro por callback ──
    useEffect(() => {
        if (!partnerId || !user || !otherUserId) return;

        const handleNewMessage = (data: InboxMessagePayload) => {
            if (!data) return;

            setMessages((prev) => {
                if (data.id && prev.some((m) => m.id === data.id)) return prev;
                if (Number(data.senderId) === currentUserId) {
                    const hasPending = prev.some((m) => m.pending && m.content === data.content);
                    if (hasPending) {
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

        const handleRead = (data: { readerId: number }) => {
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
            console.error("[ChatView] Pusher bind error:", err);
        }

        return () => {
            pusherService.unbind(dmChannel, PUSHER_EVENTS_DM.NEW_MESSAGE, handleNewMessage);
            pusherService.unbind(dmChannel, PUSHER_EVENTS_DM.MESSAGE_READ, handleRead);
            pusherService.unbind(dmChannel, PUSHER_EVENTS_DM.CLIENT_TYPING, handleTypingEvent);
            clearTimeout(typingTimeoutRef.current);
            setTyping(otherUserId, false);
        };
    }, [dmChannel, partnerId, user, currentUserId, otherUserId, markConversationRead, setTyping]);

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

    const handleTyping = useCallback(() => {
        const now = Date.now();
        if (now - typingThrottleRef.current < 1800) return;
        typingThrottleRef.current = now;
        try {
            const channel = pusherService.getChannel(dmChannel);
            channel?.trigger(PUSHER_EVENTS_DM.CLIENT_TYPING, {
                senderId: currentUserId,
                userId: currentUserId,
                username: user?.displayName || user?.name || user?.username,
            });
        } catch {
            // Silencio
        }
    }, [dmChannel, currentUserId, user?.displayName, user?.name, user?.username]);

    const handleSend = async (e: Event) => {
        e.preventDefault();
        const content = inputText.trim();
        if (!content || !otherUserId || sending) return;

        setInputText("");
        setEmojiOpen(false);
        setSending(true);

        const tempId = -Date.now();
        const optimistic: Message = {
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

        try {
            const { data, error } = await actions.messages.send({
                receiverId: otherUserId,
                content,
            });

            if (error || !data?.message) {
                throw new Error(error?.message || "No se pudo enviar");
            }

            const saved = data.message as Message;
            setMessages((prev) => {
                if (prev.some((m) => m.id === saved.id)) {
                    return prev.filter((m) => m.id !== tempId);
                }
                return prev.map((m) => (m.id === tempId ? { ...saved, pending: false } : m));
            });
        } catch (err) {
            console.error(err);
            toast.error("No pudimos enviar el mensaje.");
            setMessages((prev) => prev.filter((m) => m.id !== tempId));
            setInputText(content);
        } finally {
            setSending(false);
        }
    };

    if (!user) {
        return (
            <div class="chat-empty">
                <p class="chat-empty-title">Iniciá sesión para ver tus mensajes.</p>
            </div>
        );
    }

    const statusText = otherTyping
        ? "Escribiendo…"
        : partnerOnline
          ? "En línea"
          : partner
            ? `@${partner.username}`
            : "";
    const statusState = otherTyping ? "typing" : partnerOnline ? "online" : "offline";
    const showConnBanner = connState === "connecting" || connState === "unavailable" || connState === "disconnected";

    return (
        <section
            class="chat-window"
            style={{
                width: "100%",
                height: "calc(100dvh - 150px)",
                maxHeight: "680px",
                minHeight: "420px",
                borderRadius: "24px",
                borderBottom: "1px solid var(--chat-border)",
                pointerEvents: "auto",
            }}
        >
            <header class="chat-header">
                <div class="chat-header-title-group">
                    <button
                        type="button"
                        onClick={() => route("/saltogram/direct")}
                        class="chat-icon-btn"
                        aria-label="Volver a mensajes"
                    >
                        <LucideArrowLeft size={18} />
                    </button>
                    {partner ? (
                        <a
                            href={`/saltogram/u/${partner.username}`}
                            class="chat-partner-link"
                        >
                            <ChatAvatar
                                src={partner.avatar}
                                name={partner.displayName}
                                size={38}
                                online={partnerOnline}
                            />
                            <div class="chat-partner-info">
                                <h3 class="chat-partner-name">{partner.displayName}</h3>
                                <span class="chat-partner-status" data-state={statusState}>
                                    {statusText}
                                </span>
                            </div>
                        </a>
                    ) : (
                        <span class="chat-partner-name">Conversación</span>
                    )}
                </div>
            </header>

            {showConnBanner && (
                <div class="chat-conn-banner">Reconectando en tiempo real…</div>
            )}

            <div class="chat-body">
                {loading && !partner ? (
                    <div class="chat-empty">
                        <LucideLoader2 class="animate-spin" size={26} color="#d8b4fe" />
                    </div>
                ) : messages.length === 0 ? (
                    <div class="chat-empty">
                        <div class="chat-empty-icon">
                            <LucideMessageCircle size={22} />
                        </div>
                        <p class="chat-empty-title">No hay mensajes aún</p>
                        <p class="chat-empty-desc">
                            Enviá un mensaje para empezar la charla.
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

            <div class="chat-composer" ref={emojiWrapRef}>
                {emojiOpen && (
                    <div class="chat-emoji-popover" role="menu" aria-label="Emojis rápidos">
                        {QUICK_EMOJIS.map((emoji) => (
                            <button
                                key={emoji}
                                type="button"
                                class="chat-emoji-option"
                                onClick={() => {
                                    setInputText((prev) => prev + emoji);
                                    setEmojiOpen(false);
                                    inputRef.current?.focus();
                                }}
                            >
                                {emoji}
                            </button>
                        ))}
                    </div>
                )}

                <form class="chat-composer-pill" onSubmit={handleSend}>
                    <button
                        type="button"
                        class="chat-icon-btn"
                        aria-label="Insertar emoji"
                        onClick={() => setEmojiOpen((v) => !v)}
                    >
                        <LucideSmile size={18} />
                    </button>
                    <input
                        ref={inputRef}
                        type="text"
                        class="chat-composer-input"
                        value={inputText}
                        onInput={(e) => {
                            setInputText(e.currentTarget.value);
                            handleTyping();
                        }}
                        placeholder="Escribí un mensaje…"
                        aria-label="Mensaje"
                        maxLength={2000}
                    />
                    <button
                        type="submit"
                        class="chat-send-btn"
                        disabled={!inputText.trim() || sending}
                        aria-label="Enviar mensaje"
                    >
                        {sending ? (
                            <LucideLoader2 class="animate-spin" size={16} />
                        ) : (
                            <LucideSend size={16} />
                        )}
                    </button>
                </form>
            </div>
        </section>
    );
}
