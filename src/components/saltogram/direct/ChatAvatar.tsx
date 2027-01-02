import { useState } from "preact/hooks";
import { getInitials } from "./chat-utils";

interface ChatAvatarProps {
    src?: string | null;
    name?: string | null;
    size?: number;
    online?: boolean;
}

export default function ChatAvatar({ src, name, size = 40, online = false }: ChatAvatarProps) {
    const [failed, setFailed] = useState(false);
    const showImg = !!src && !failed;

    return (
        <span
            class="chat-avatar-wrap"
            style={{ "--avatar-size": `${size}px` } as Record<string, string>}
        >
            {showImg ? (
                <img
                    src={src}
                    alt=""
                    class="chat-avatar-img"
                    width={size}
                    height={size}
                    loading="lazy"
                    onError={() => setFailed(true)}
                />
            ) : (
                <span class="chat-avatar-fallback" aria-hidden="true">
                    {getInitials(name)}
                </span>
            )}
            {online && <span class="chat-avatar-dot" aria-label="En línea" />}
        </span>
    );
}
