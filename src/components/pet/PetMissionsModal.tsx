import { h } from 'preact';
import { LucideX, LucideCheck, LucideCoins, LucideGift, LucideSparkles, LucideLoader2 } from 'lucide-preact';
import type { PetDailyState } from './types';
import { DAILY_CHEST_REWARD } from '@/consts/petProgression';

interface PetMissionsModalProps {
  daily: PetDailyState;
  claimingId: string | null;
  claimingChest: boolean;
  onClaimMission: (missionId: string) => void;
  onClaimChest: () => void;
  onClose: () => void;
}

export default function PetMissionsModal({
  daily,
  claimingId,
  claimingChest,
  onClaimMission,
  onClaimChest,
  onClose,
}: PetMissionsModalProps) {
  const completedCount = daily.missions.filter((m) => m.progress >= m.target).length;
  const allCompleted = daily.missions.length > 0 && completedCount === daily.missions.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="pet-glass w-full max-w-md max-h-[92dvh] overflow-y-auto pet-scroll rounded-[28px] p-5 sm:p-6 space-y-4 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="absolute -top-20 -right-16 w-48 h-48 rounded-full bg-[#b4cd02]/15 blur-3xl pointer-events-none"
        />

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="pet-font-display font-bold text-2xl text-white">Misiones Diarias</h2>
            <p className="text-xs text-white/55">
              Se renuevan cada medianoche (Uruguay) · {completedCount}/{daily.missions.length} listas
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80"
            aria-label="Cerrar misiones"
          >
            <LucideX size={18} />
          </button>
        </div>

        {/* Missions List */}
        <div className="space-y-3">
          {daily.missions.map((m) => {
            const done = m.progress >= m.target;
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));

            return (
              <div
                key={m.id}
                className={`rounded-2xl p-3.5 border flex items-center gap-3 transition-all ${
                  m.claimed
                    ? 'bg-emerald-500/8 border-emerald-400/25 opacity-70'
                    : done
                      ? 'bg-[#b4cd02]/12 border-[#b4cd02]/45 shadow-[0_0_24px_-12px_rgba(180,205,2,0.5)]'
                      : 'bg-white/5 border-white/10'
                }`}
              >
                <div className="w-11 h-11 rounded-2xl bg-white/8 flex items-center justify-center text-2xl shrink-0">
                  {m.icon}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-white leading-snug">{m.label}</div>
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          background: done ? '#b4cd02' : '#9146ff',
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-white/65 tabular-nums">
                      {m.progress}/{m.target}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 mt-1 text-[11px] font-semibold">
                    <span className="text-amber-300 flex items-center gap-0.5">
                      <LucideCoins size={11} /> +{m.rewardCoins} SC
                    </span>
                    <span className="text-violet-300">+{m.rewardXp} XP</span>
                  </div>
                </div>

                {m.claimed ? (
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                    <LucideCheck size={18} />
                  </div>
                ) : done ? (
                  <button
                    type="button"
                    onClick={() => onClaimMission(m.id)}
                    disabled={claimingId !== null}
                    className="pet-btn-tactile px-3 py-2 rounded-xl bg-[#b4cd02] text-[#101a02] font-bold text-xs shadow-[0_3px_0_#7e9100] shrink-0 disabled:opacity-50"
                  >
                    {claimingId === m.id ? (
                      <LucideLoader2 size={14} className="animate-spin" />
                    ) : (
                      'Cobrar'
                    )}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Daily Chest */}
        <div
          className={`rounded-3xl p-4 border flex items-center gap-3.5 ${
            daily.chestClaimed
              ? 'bg-white/5 border-white/10 opacity-65'
              : allCompleted
                ? 'bg-gradient-to-r from-amber-500/20 to-violet-500/20 border-amber-300/50'
                : 'bg-white/5 border-white/10'
          }`}
        >
          <div
            className={`w-13 h-13 rounded-2xl flex items-center justify-center shrink-0 ${
              allCompleted && !daily.chestClaimed ? 'pet-gift-wiggle bg-amber-400/25 text-amber-300' : 'bg-white/10 text-white/50'
            }`}
          >
            <LucideGift size={28} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="pet-font-display font-bold text-base text-white">Cofre Diario</div>
            <div className="text-[11px] text-white/70">
              +{DAILY_CHEST_REWARD.coins} SC · +{DAILY_CHEST_REWARD.xp} XP · 1 comida rara
            </div>
          </div>

          {daily.chestClaimed ? (
            <span className="text-xs font-bold text-emerald-300 flex items-center gap-1 shrink-0">
              <LucideCheck size={14} /> Abierto
            </span>
          ) : (
            <button
              type="button"
              onClick={onClaimChest}
              disabled={!allCompleted || claimingChest}
              className={`pet-btn-tactile px-3.5 py-2.5 rounded-2xl font-bold text-xs flex items-center gap-1.5 shrink-0 ${
                allCompleted
                  ? 'bg-amber-400 text-[#1c1202] shadow-[0_4px_0_#b45309]'
                  : 'bg-white/10 text-white/40 cursor-not-allowed'
              }`}
            >
              {claimingChest ? (
                <LucideLoader2 size={14} className="animate-spin" />
              ) : (
                <>
                  <LucideSparkles size={14} />
                  Abrir
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
