export interface TwitchChatSubscriptionNotification {
    broadcaster_user_id: string;
    source_broadcaster_user_id?: string | null;
    notice_type: string;
    chatter_user_id?: string | null;
    resub?: { cumulative_months?: number | null } | null;
    sub_gift?: { recipient_user_id?: string | null } | null;
}

/** Only the recipient's cumulative tenure counts; gift duration and gifter totals do not. */
export function getChatSubscriptionProgress(event: TwitchChatSubscriptionNotification) {
    let twitchUserId: string | null | undefined;
    let months: number | null | undefined;
    switch (event.notice_type) {
        case 'resub':
            twitchUserId = event.chatter_user_id;
            months = event.resub?.cumulative_months;
            break;
        case 'sub':
            twitchUserId = event.chatter_user_id;
            months = 1;
            break;
        case 'sub_gift':
            twitchUserId = event.sub_gift?.recipient_user_id;
            months = 1;
            break;
        default:
            // Includes community gifts without individual recipients and shared_chat_* notices.
            return null;
    }
    if (!twitchUserId || typeof months !== 'number' || !Number.isSafeInteger(months) || months < 1) return null;
    return { twitchUserId, months };
}
