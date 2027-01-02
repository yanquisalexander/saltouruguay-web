import { h } from 'preact';
import {
  LucideArrowLeft,
  LucideCoins,
  LucideFlame,
  LucideVolume2,
  LucideVolumeX,
  LucideHospital,
} from 'lucide-preact';
import type { PetData, PetStats } from './types';

interface PetHUDProps {
  pet: PetData;
  coins: number;
  muted: boolean;
  /** En la Discord Activity no hay navegación del sitio: se ocultan los links salientes. */
  isActivity?: boolean;
  onToggleMute: () => void;
}

function getStatColor(value: number, base: string): string {
  if (value < 20) return '#ff4f8b';
  if (value < 40) return '#e5be6a';
  return base;
}

export default function PetHUD({ pet, coins, muted, isActivity = false, onToggleMute }: PetHUDProps) {
  const needs: Array<{ key: keyof PetStats; icon: string; label: string; color: string }> = [
    { key: 'hunger', icon: '🍔', label: 'Hambre', color: '#fb923c' },
    { key: 'energy', icon: '⚡', label: 'Energía', color: '#facc15' },
    { key: 'hygiene', icon: '🧼', label: 'Higiene', color: '#7dd3fc' },
    { key: 'happiness', icon: '💜', label: 'Ánimo', color: '#b4cd02' },
  ];

  return (
    <header className="relative z-30 w-full px-3 sm:px-5 pt-2.5 sm:pt-3 flex flex-col gap-2 max-w-3xl mx-auto">
      {/* Top Row: Back + Name/Level + Coins/Streak/Mute */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {!isActivity && (
            <a
              href="/comunidad"
              className="pet-glass-soft pet-btn-tactile w-10 h-10 rounded-2xl flex items-center justify-center text-white/80 hover:text-white shrink-0"
              aria-label="Volver a Comunidad"
              title="Volver a Comunidad"
            >
              <LucideArrowLeft size={18} />
            </a>
          )}

          {/* Name & Level XP Badge */}
          <div className="pet-glass-soft rounded-2xl px-3 py-1.5 flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center pet-font-display font-bold text-xs shrink-0 shadow-md"
              style={{
                background: pet.isHospitalized
                  ? 'linear-gradient(135deg, #fb7185, #be123c)'
                  : 'linear-gradient(135deg, #9146ff, #6d28d9)',
                border: '1px solid rgba(255,255,255,0.2)',
              }}
            >
              {pet.isHospitalized ? <LucideHospital size={15} /> : `N${pet.level}`}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="pet-font-display font-bold text-sm sm:text-base text-white leading-none truncate max-w-[115px] sm:max-w-[190px]">
                  {pet.name}
                </h1>
                {pet.isHospitalized && (
                  <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/30">
                    Internado
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                <div className="w-16 sm:w-24 h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${pet.xpProgressPct}%`,
                      background: 'linear-gradient(90deg, #9146ff, #b4cd02)',
                    }}
                  />
                </div>
                <span className="text-[10px] font-medium text-white/55 tabular-nums">
                  {pet.xpInLevel}/{pet.xpForNext} XP
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right pills: Streak + Coins + Audio */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {pet.careStreak > 0 && (
            <div
              className="pet-glass-soft rounded-2xl px-2.5 py-1.5 flex items-center gap-1 text-orange-300"
              title={`Racha de ${pet.careStreak} días cuidando a ${pet.name}`}
            >
              <LucideFlame size={15} className="fill-orange-400/40" />
              <span className="pet-font-display font-bold text-sm tabular-nums leading-none">
                {pet.careStreak}
              </span>
            </div>
          )}

          {isActivity ? (
            <div
              className="pet-glass-soft rounded-2xl px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 text-amber-300"
              title="SaltoCoins"
            >
              <LucideCoins size={15} className="text-amber-400" />
              <span className="pet-font-display font-bold text-sm tabular-nums leading-none">
                {coins.toLocaleString('es-UY')}
              </span>
            </div>
          ) : (
            <a
              href="/comunidad/banco"
              className="pet-glass-soft pet-btn-tactile rounded-2xl px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 text-amber-300 hover:border-amber-400/40"
              title="SaltoCoins en el Banco Saltano"
            >
              <LucideCoins size={15} className="text-amber-400" />
              <span className="pet-font-display font-bold text-sm tabular-nums leading-none">
                {coins.toLocaleString('es-UY')}
              </span>
            </a>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            className="pet-glass-soft pet-btn-tactile w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center text-white/75 hover:text-white"
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
          >
            {muted ? <LucideVolumeX size={16} /> : <LucideVolume2 size={16} />}
          </button>
        </div>
      </div>

      {/* Need Meters Row */}
      {!pet.isHospitalized && (
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
          {needs.map((need) => {
            const val = Math.max(0, Math.min(100, Math.round(pet.currentStats[need.key])));
            const isLow = val < 25;
            const barColor = getStatColor(val, need.color);

            return (
              <div
                key={need.key}
                className={`pet-glass-soft rounded-2xl px-2.5 py-2 flex flex-col gap-1 transition-all ${
                  isLow ? 'border-rose-400/50 shadow-[0_0_18px_-6px_rgba(255,79,139,0.55)] animate-pulse' : ''
                }`}
                title={`${need.label}: ${val}%`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-sm leading-none">{need.icon}</span>
                    <span className="hidden sm:inline text-[11px] font-semibold text-white/70 truncate">
                      {need.label}
                    </span>
                  </div>
                  <span
                    className="text-[11px] font-bold tabular-nums leading-none"
                    style={{ color: isLow ? '#ff7aa8' : 'rgba(255,255,255,0.86)' }}
                  >
                    {val}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700 ease-out"
                    style={{
                      width: `${val}%`,
                      background: barColor,
                      boxShadow: `0 0 10px ${barColor}66`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </header>
  );
}
