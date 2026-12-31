import { DateTime } from 'luxon';



// SaltoAwards 2026 (hora America/Montevideo, UTC-3)
export const VOTES_OPEN_TIMESTAMP = 1798772400000; // 2027-01-01 00:00

export const VOTES_CLOSE_TIMESTAMP = 1800586800000; // 2027-01-22 00:00

export const EVENT_TIMESTAMP = 1800833400000; // 2027-01-24 20:30

export const SALTO_BROADCASTER_ID = '238809411'


export const SALTO_DISCORD_GUILD_ID = '700185692826763264'

export const CINEMATICS_CDN_PREFIX = 'https://cdn.saltouruguayserver.com/cinematics'

export const GLOBAL_CDN_PREFIX = 'https://cdn.saltouruguayserver.com'


export const nowInUruguay = () => DateTime.now().setZone('America/Montevideo').toMillis();

export type VotesWindowStatus = 'upcoming' | 'open' | 'closed';

export const GET_VOTES_STATUS = (): VotesWindowStatus => {
  // Bypass solo para desarrollo local: permite probar el flujo completo de votación.
  if (import.meta.env.DEV) return 'open';
  const now = nowInUruguay();
  if (now < VOTES_OPEN_TIMESTAMP) return 'upcoming';
  if (now >= VOTES_CLOSE_TIMESTAMP) return 'closed';
  return 'open';
};

export const IS_VOTES_OPEN = () => GET_VOTES_STATUS() === 'open';

export const SITEMAP_EXCLUDED_PATHS = [
    '/admin',
    '/community/member-card',
    '/api',
    '/auth',
    '/oauth',
    '/pusher',
    '/gamecenter',
    '/overlay',
    '/debate-overlay',
    '/boton/overlay',
    '/guerra-streamers/overlay',
    '/onboarding',
    '/two-factor',
    '/suspended',
    '/usuario',
]

export const CHRISTMAS_MODE = true;
export const HALLOWEEN_MODE = false;
export const LAST_EDITION_VOD_URL = 'https://www.twitch.tv/videos/2650701140';

export const BINGO_SECRET = 'salto2026bingo';