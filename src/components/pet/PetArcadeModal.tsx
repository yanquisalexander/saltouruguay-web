import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { actions } from 'astro:actions';
import { LucideX, LucideTrophy, LucideCoins, LucidePlay, LucideLoader2, LucideChevronLeft } from 'lucide-preact';
import type { PetGameName } from '@/services/pet';
import type { LeaderboardEntry, PetDailyState, PetPersonalBests } from './types';

interface PetArcadeModalProps {
  daily: PetDailyState | null;
  personalBests: PetPersonalBests;
  onSelectGame: (game: PetGameName) => void;
  /** Duelo de a dos: solo disponible dentro de la Discord Activity. */
  onPlayDuo?: () => void;
  onClose: () => void;
}

const GAMES: Array<{
  id: PetGameName;
  title: string;
  emoji: string;
  subtitle: string;
  accent: string;
  shadow: string;
  badge: string;
}> = [
  {
    id: 'citrus',
    title: 'Lluvia Cítrica',
    emoji: '🍊',
    subtitle: 'Atrapá naranjas, armá combos y esquivá las podridas.',
    accent: '#fb923c',
    shadow: '#b45309',
    badge: '3 vidas · Combos',
  },
  {
    id: 'jump',
    title: 'Salto Jump',
    emoji: '🏃',
    subtitle: 'Doble salto, agachate y juntá monedas por la costanera.',
    accent: '#9146ff',
    shadow: '#57169c',
    badge: 'Runner · Doble salto',
  },
  {
    id: 'ritmo',
    title: 'Ritmo Saltano',
    emoji: '🎧',
    subtitle: 'Seguí la secuencia musical con tus auriculares lima.',
    accent: '#b4cd02',
    shadow: '#7e9100',
    badge: 'Audio',
  },
  {
    id: 'simon',
    title: 'Simón Saltano',
    emoji: '🧠',
    subtitle: 'Memoria visual: repetí la secuencia de colores, ¡cada ronda suma un paso!',
    accent: '#7dd3fc',
    shadow: '#0369a1',
    badge: 'NUEVO · Memoria',
  },
];

export default function PetArcadeModal({
  daily,
  personalBests,
  onSelectGame,
  onPlayDuo,
  onClose,
}: PetArcadeModalProps) {
  const [leaderboardGame, setLeaderboardGame] = useState<PetGameName | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  const coinsToday = daily?.coinsEarnedGames ?? 0;
  const coinCap = daily?.dailyCoinCap ?? 200;
  const capPct = Math.min(100, Math.round((coinsToday / coinCap) * 100));

  useEffect(() => {
    if (!leaderboardGame) return;
    let active = true;
    setLoadingBoard(true);
    actions.pet
      .getMinigameLeaderboard({ gameName: leaderboardGame })
      .then((res) => {
        if (active && res.data) {
          setLeaderboard(res.data as LeaderboardEntry[]);
        }
      })
      .finally(() => {
        if (active) setLoadingBoard(false);
      });
    return () => {
      active = false;
    };
  }, [leaderboardGame]);

  const activeGameMeta = GAMES.find((g) => g.id === leaderboardGame);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="pet-glass w-full max-w-lg rounded-[30px] p-5 sm:p-6 space-y-5 relative overflow-hidden max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="absolute -top-24 -left-16 w-56 h-56 rounded-full bg-[#9146ff]/20 blur-3xl pointer-events-none"
        />

        {/* Header */}
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-2.5">
            {leaderboardGame && (
              <button
                type="button"
                onClick={() => setLeaderboardGame(null)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
                aria-label="Volver al Arcade"
              >
                <LucideChevronLeft size={18} />
              </button>
            )}
            <div>
              <h2 className="pet-font-display font-bold text-2xl text-white leading-tight">
                {leaderboardGame ? `Ranking · ${activeGameMeta?.title}` : 'Arcade Saltano'}
              </h2>
              <p className="text-xs text-white/55">
                {leaderboardGame
                  ? 'Top 10 de la comunidad'
                  : 'Jugá, superá tu récord y ganá SaltoCoins'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80"
            aria-label="Cerrar Arcade"
          >
            <LucideX size={18} />
          </button>
        </div>

        {/* Daily Coin Cap Meter */}
        {!leaderboardGame && (
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-1.5 relative z-10">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white/75 flex items-center gap-1.5">
                <LucideCoins size={14} className="text-amber-400" />
                SaltoCoins de hoy en minijuegos
              </span>
              <span className="pet-font-display font-bold text-amber-300 tabular-nums">
                {coinsToday} / {coinCap} SC
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${capPct}%`,
                  background: capPct >= 100 ? '#ff4f8b' : 'linear-gradient(90deg, #e5be6a, #b4cd02)',
                }}
              />
            </div>
            {capPct >= 100 && (
              <p className="text-[10px] text-rose-300 font-medium">
                Alcanzaste el tope diario de monedas, ¡pero podés seguir rompiendo récords!
              </p>
            )}
          </div>
        )}

        {/* Content */}
        {leaderboardGame ? (
          <div className="flex-1 overflow-y-auto pet-scroll space-y-2 pr-1">
            {loadingBoard ? (
              <div className="flex justify-center py-12">
                <LucideLoader2 className="animate-spin text-[#9146ff]" size={32} />
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="text-center py-12 text-white/50 text-sm">
                Todavía no hay puntajes registrados. ¡Sé el primero!
              </div>
            ) : (
              leaderboard.map((row) => (
                <div
                  key={row.userId}
                  className="flex items-center gap-3 rounded-2xl px-3.5 py-2.5 bg-white/5 border border-white/10"
                >
                  <div
                    className={`w-8 h-8 rounded-xl pet-font-display font-bold text-sm flex items-center justify-center shrink-0 ${
                      row.rank === 1
                        ? 'bg-amber-400 text-[#1c1303]'
                        : row.rank === 2
                          ? 'bg-slate-200 text-[#161922]'
                          : row.rank === 3
                            ? 'bg-orange-400 text-[#1c0f03]'
                            : 'bg-white/10 text-white/70'
                    }`}
                  >
                    {row.rank}
                  </div>
                  {row.avatar ? (
                    <img
                      src={row.avatar}
                      alt={row.name}
                      className="w-9 h-9 rounded-full object-cover border border-white/15 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#9146ff]/30 flex items-center justify-center text-xs font-bold shrink-0">
                      {row.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{row.name}</div>
                    <div className="text-[11px] text-white/50 truncate">Blob: {row.petName}</div>
                  </div>
                  <div className="pet-font-display font-bold text-lg text-[#b4cd02] tabular-nums shrink-0">
                    {row.score.toLocaleString('es-UY')}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-3 overflow-y-auto pet-scroll pr-1 relative z-10">
            {onPlayDuo && (
              <div className="rounded-3xl p-4 bg-[#ff4f8b]/10 hover:bg-[#ff4f8b]/15 border border-[#ff4f8b]/35 flex items-center gap-3.5 transition-colors">
                <div className="w-15 h-15 rounded-2xl flex items-center justify-center text-3xl shrink-0 shadow-lg bg-[#ff4f8b]/25">
                  👥
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="pet-font-display font-bold text-lg text-white leading-tight">Duelo Saltano</h3>
                    <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#ff4f8b]/20 text-[#ff8fb5]">
                      Solo Discord · 2P
                    </span>
                  </div>
                  <p className="text-xs text-white/60 mt-0.5 leading-snug">
                    Piedra, papel o tijera contra alguien de tu canal de voz. ¡Primero a 3!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onPlayDuo}
                  className="pet-btn-tactile w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                  style={{ background: '#ff4f8b', color: '#ffffff', boxShadow: '0 4px 0 #be123c' }}
                  aria-label="Jugar duelo de a dos"
                >
                  <LucidePlay size={20} fill="currentColor" />
                </button>
              </div>
            )}
            {GAMES.map((game) => {
              const best = personalBests[game.id] || 0;
              return (
                <div
                  key={game.id}
                  className="rounded-3xl p-4 bg-white/5 hover:bg-white/8 border border-white/10 flex items-center gap-3.5 transition-colors"
                >
                  <div
                    className="w-15 h-15 rounded-2xl flex items-center justify-center text-3xl shrink-0 shadow-lg"
                    style={{
                      background: `${game.accent}28`,
                      border: `1px solid ${game.accent}55`,
                    }}
                  >
                    {game.emoji}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="pet-font-display font-bold text-lg text-white leading-tight">
                        {game.title}
                      </h3>
                      <span
                        className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                        style={{
                          background: `${game.accent}22`,
                          color: game.accent,
                          border: `1px solid ${game.accent}44`,
                        }}
                      >
                        {game.badge}
                      </span>
                    </div>
                    <p className="text-xs text-white/60 mt-0.5 leading-snug">{game.subtitle}</p>
                    <div className="flex items-center gap-2 mt-1.5 text-[11px] font-semibold">
                      <span className="text-amber-300 flex items-center gap-1 tabular-nums">
                        <LucideTrophy size={12} /> Récord: {best.toLocaleString('es-UY')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLeaderboardGame(game.id)}
                        className="text-sky-300 hover:text-sky-200 underline underline-offset-2"
                      >
                        Ver Top 10
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectGame(game.id)}
                    className="pet-btn-tactile w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                    style={{
                      background: game.accent,
                      color: game.id === 'ritmo' ? '#121a02' : '#ffffff',
                      boxShadow: `0 4px 0 ${game.shadow}`,
                    }}
                    aria-label={`Jugar ${game.title}`}
                  >
                    <LucidePlay size={20} fill="currentColor" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
