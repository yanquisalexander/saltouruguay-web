export const QUICK_EMOJIS = ["❤️", "😂", "🔥", "👍", "😮", "😢", "👏", "🙌", "💜", "😎", "🎉", "🫡"];

export function getInitials(name?: string | null): string {
    const clean = (name || "?").trim();
    if (!clean) return "?";
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function formatChatTime(value?: string | Date | null): string {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString("es-UY", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    });
}

export function formatRelativeChatTime(value?: string | Date | null): string {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60_000);
    if (diffMin < 1) return "Ahora";
    if (diffMin < 60) return `${diffMin} min`;

    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours} h`;

    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Ayer";
    if (diffDays < 7) return `${diffDays} d`;

    return date.toLocaleDateString("es-UY", { day: "numeric", month: "short" });
}

export function formatDateSeparator(value?: string | Date | null): string {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diffDays = Math.round((today.getTime() - target.getTime()) / 86_400_000);

    if (diffDays === 0) return "Hoy";
    if (diffDays === 1) return "Ayer";
    return date.toLocaleDateString("es-UY", { day: "numeric", month: "long" });
}

export function getMessagePreview(msg: {
    content?: string | null;
    reaction?: string | null;
    storyId?: number | null;
}): string {
    if (msg.content && msg.content.trim()) return msg.content.trim();
    if (msg.reaction) return `Reaccionó ${msg.reaction}`;
    if (msg.storyId) return "Respondió a una historia";
    return "Mensaje";
}

export function isEmojiOnly(text?: string | null): boolean {
    if (!text) return false;
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > 16) return false;
    try {
        const stripped = trimmed.replace(/\s+/g, "");
        return /^(\p{Extended_Pictographic}|\p{Emoji_Presentation}|\u200d|\ufe0f){1,3}$/u.test(stripped);
    } catch {
        return false;
    }
}
