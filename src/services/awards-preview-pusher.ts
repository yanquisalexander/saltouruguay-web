import { pusher } from "@/utils/pusher";
import {
    PUSHER_CHANNELS_AWARDS_PREVIEW,
    PUSHER_EVENTS_AWARDS_PREVIEW,
    type AwardsPreviewStageState,
} from "@/consts/pusher";

export async function triggerAwardsPreviewState(state: AwardsPreviewStageState) {
    await pusher.trigger(
        PUSHER_CHANNELS_AWARDS_PREVIEW.STAGE_2026,
        PUSHER_EVENTS_AWARDS_PREVIEW.STATE_UPDATED,
        state,
    );
}
