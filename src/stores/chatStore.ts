import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface ChatUser {
    id: number;
    displayName: string;
    username: string;
    avatar: string | null;
}

export interface InboxMessagePayload {
    id: number;
    senderId: number;
    receiverId: number;
    content: string | null;
    storyId?: number | null;
    story?: {
        id: number;
        mediaUrl: string;
        mediaType: "image" | "video";
    } | null;
    reaction?: string | null;
    isRead: boolean;
    createdAt: string;
}

export interface InboxUpdateEvent {
    direction: "incoming" | "outgoing" | "read";
    partner?: ChatUser;
    partnerId?: number;
    lastMessage?: InboxMessagePayload;
    nonce: number;
}

function normalizeUser(user: Partial<ChatUser> & { id: number | string; name?: string | null }): ChatUser {
    const id = Number(user.id);
    return {
        id,
        displayName: user.displayName || user.name || user.username || "Saltano",
        username: user.username || `user-${id}`,
        avatar: user.avatar || null,
    };
}

function sumUnread(map: Record<number, number>): number {
    return Object.values(map).reduce((acc, n) => acc + (n > 0 ? n : 0), 0);
}

interface ChatState {
    openChats: ChatUser[];
    minimizedChats: number[];
    isInboxOpen: boolean;

    // Estado en vivo (no persistido)
    unreadByUser: Record<number, number>;
    totalUnread: number;
    typingByUser: Record<number, boolean>;
    lastInboxEvent: InboxUpdateEvent | null;

    openChat: (user: Partial<ChatUser> & { id: number | string; name?: string | null }) => void;
    closeChat: (userId: number | string) => void;
    minimizeChat: (userId: number | string) => void;
    maximizeChat: (userId: number | string) => void;
    toggleInbox: () => void;
    setInboxOpen: (isOpen: boolean) => void;
    setUnreadSnapshot: (byUser: Record<number, number>) => void;
    incrementUnread: (userId: number | string) => void;
    clearUnread: (userId: number | string) => void;
    setTyping: (userId: number | string, isTyping: boolean) => void;
    pushInboxEvent: (event: Omit<InboxUpdateEvent, "nonce">) => void;
    syncFromStorage: () => void;
}

const STORAGE_KEY = "saltogram-chat-storage";

export const useChatStore = create<ChatState>()(
    persist(
        (set, get) => ({
            openChats: [],
            minimizedChats: [],
            isInboxOpen: false,

            unreadByUser: {},
            totalUnread: 0,
            typingByUser: {},
            lastInboxEvent: null,

            openChat: (rawUser) => {
                const user = normalizeUser(rawUser);
                if (!Number.isFinite(user.id) || user.id <= 0) return;

                const { openChats, minimizedChats } = get();
                const exists = openChats.some((u) => Number(u.id) === user.id);

                if (exists) {
                    set({
                        openChats: openChats.map((u) => (Number(u.id) === user.id ? user : u)),
                        minimizedChats: minimizedChats.filter((id) => Number(id) !== user.id),
                        isInboxOpen: false,
                    });
                    return;
                }

                const newChats = [...openChats];
                if (newChats.length >= 3) {
                    newChats.shift();
                }

                set({
                    openChats: [...newChats, user],
                    minimizedChats: minimizedChats.filter((id) => Number(id) !== user.id),
                    isInboxOpen: false,
                });
            },

            closeChat: (userId) => {
                const id = Number(userId);
                set({
                    openChats: get().openChats.filter((u) => Number(u.id) !== id),
                    minimizedChats: get().minimizedChats.filter((mId) => Number(mId) !== id),
                });
            },

            minimizeChat: (userId) => {
                const id = Number(userId);
                const { minimizedChats } = get();
                if (!minimizedChats.includes(id)) {
                    set({ minimizedChats: [...minimizedChats, id] });
                }
            },

            maximizeChat: (userId) => {
                const id = Number(userId);
                set({ minimizedChats: get().minimizedChats.filter((mId) => Number(mId) !== id) });
            },

            toggleInbox: () => set({ isInboxOpen: !get().isInboxOpen }),
            setInboxOpen: (isOpen) => set({ isInboxOpen: isOpen }),

            setUnreadSnapshot: (byUser) => {
                const clean: Record<number, number> = {};
                for (const [k, v] of Object.entries(byUser)) {
                    const id = Number(k);
                    const count = Number(v);
                    if (id > 0 && count > 0) clean[id] = count;
                }
                set({ unreadByUser: clean, totalUnread: sumUnread(clean) });
            },

            incrementUnread: (userId) => {
                const id = Number(userId);
                if (!id) return;
                const next = { ...get().unreadByUser, [id]: (get().unreadByUser[id] || 0) + 1 };
                set({ unreadByUser: next, totalUnread: sumUnread(next) });
            },

            clearUnread: (userId) => {
                const id = Number(userId);
                if (!get().unreadByUser[id]) return;
                const next = { ...get().unreadByUser };
                delete next[id];
                set({ unreadByUser: next, totalUnread: sumUnread(next) });
            },

            setTyping: (userId, isTyping) => {
                const id = Number(userId);
                if (Boolean(get().typingByUser[id]) === isTyping) return;
                set({ typingByUser: { ...get().typingByUser, [id]: isTyping } });
            },

            pushInboxEvent: (event) => {
                set({ lastInboxEvent: { ...event, nonce: Date.now() + Math.random() } });
            },

            syncFromStorage: () => {
                try {
                    const raw = localStorage.getItem(STORAGE_KEY);
                    if (!raw) return;
                    const parsed = JSON.parse(raw);
                    if (parsed.state) {
                        set({
                            openChats: (parsed.state.openChats || []).map(normalizeUser),
                            minimizedChats: (parsed.state.minimizedChats || []).map(Number),
                            isInboxOpen: Boolean(parsed.state.isInboxOpen),
                        });
                    }
                } catch {
                    // Ignorar errores de almacenamiento
                }
            },
        }),
        {
            name: STORAGE_KEY,
            partialize: (state) => ({
                openChats: state.openChats,
                minimizedChats: state.minimizedChats,
                isInboxOpen: state.isInboxOpen,
            }),
        }
    )
);
