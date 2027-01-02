import { useEffect, useState, useCallback } from "preact/hooks";
import type { PresenceChannel } from "pusher-js";
import { pusherService } from "@/services/pusher.client";
import { PUSHER_CHANNELS, PUSHER_EVENTS } from "@/consts/pusher";

export interface SaltogramPresenceMember {
    id: number;
    username: string;
    displayName: string;
    avatar: string | null;
}

interface PresenceSnapshot {
    members: SaltogramPresenceMember[];
    onlineIds: Set<number>;
    ready: boolean;
}

const presenceChannelName = PUSHER_CHANNELS.SALTOGRAM_PRESENCE;

// Estado compartido a nivel de módulo para que ChatDock, InboxWindow,
// MiniChatWindow y ChatView compartan una única suscripción a presence-saltogram
// sin perder el evento inicial pusher:subscription_succeeded.
let membersMap = new Map<number, SaltogramPresenceMember>();
let isReady = false;
let isInitialized = false;
let subscribers = new Set<(snapshot: PresenceSnapshot) => void>();

function normalizeMember(id: string | number, info?: Record<string, any>): SaltogramPresenceMember | null {
    const numericId = Number(id);
    if (!Number.isFinite(numericId) || numericId <= 0) return null;
    return {
        id: numericId,
        username: String(info?.username || info?.name || `user-${numericId}`),
        displayName: String(info?.name || info?.username || "Saltano"),
        avatar: info?.avatar ? String(info.avatar) : null,
    };
}

function getSnapshot(): PresenceSnapshot {
    return {
        members: Array.from(membersMap.values()),
        onlineIds: new Set(membersMap.keys()),
        ready: isReady,
    };
}

function notifySubscribers() {
    const snapshot = getSnapshot();
    subscribers.forEach((cb) => cb(snapshot));
}

function ensurePresenceSubscription() {
    if (isInitialized) return;
    isInitialized = true;

    try {
        const channel = pusherService.subscribe(presenceChannelName) as PresenceChannel;

        const handleSucceeded = (members: any) => {
            const next = new Map<number, SaltogramPresenceMember>();
            if (members && typeof members.each === "function") {
                members.each((member: { id: string; info: Record<string, any> }) => {
                    const normalized = normalizeMember(member.id, member.info);
                    if (normalized) next.set(normalized.id, normalized);
                });
            }
            membersMap = next;
            isReady = true;
            notifySubscribers();
        };

        const handleAdded = (member: { id: string; info: Record<string, any> }) => {
            const normalized = normalizeMember(member.id, member.info);
            if (!normalized) return;
            membersMap.set(normalized.id, normalized);
            notifySubscribers();
        };

        const handleRemoved = (member: { id: string }) => {
            const numericId = Number(member.id);
            if (membersMap.delete(numericId)) {
                notifySubscribers();
            }
        };

        pusherService.bind(presenceChannelName, PUSHER_EVENTS.SUBSCRIPTION_SUCCEEDED, handleSucceeded);
        pusherService.bind(presenceChannelName, PUSHER_EVENTS.MEMBER_ADDED, handleAdded);
        pusherService.bind(presenceChannelName, PUSHER_EVENTS.MEMBER_REMOVED, handleRemoved);

        // Si ya estaba suscripto antes de registrar los handlers
        if (channel?.members?.members && Object.keys(channel.members.members).length > 0) {
            handleSucceeded(channel.members);
        }
    } catch (error) {
        console.warn("[SaltogramPresence] No se pudo iniciar presence:", error);
        isInitialized = false;
    }
}

export function useSaltogramPresence(enabled = true) {
    const [snapshot, setSnapshot] = useState<PresenceSnapshot>(() => getSnapshot());

    useEffect(() => {
        if (!enabled) return;

        ensurePresenceSubscription();

        const listener = (next: PresenceSnapshot) => {
            setSnapshot(next);
        };
        subscribers.add(listener);
        setSnapshot(getSnapshot());

        return () => {
            subscribers.delete(listener);
        };
    }, [enabled]);

    const isOnline = useCallback(
        (userId?: number | string | null) => {
            if (userId == null) return false;
            return snapshot.onlineIds.has(Number(userId));
        },
        [snapshot.onlineIds]
    );

    return {
        onlineUsers: snapshot.members,
        onlineUserIds: snapshot.onlineIds,
        onlineCount: snapshot.onlineIds.size,
        ready: snapshot.ready,
        isOnline,
    };
}
