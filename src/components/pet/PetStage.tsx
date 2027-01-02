import { h } from 'preact';
import { useMemo, useState, useEffect } from 'preact/hooks';
import type { RefObject } from 'preact';
import { motion } from 'motion/react';
import {
  LucideGift,
  LucideClock,
  LucideSparkles,
  LucideCoins,
  LucideChevronLeft,
  LucideChevronRight,
} from 'lucide-preact';
import PetBlobLottie from './PetBlobLottie';
import {
  PetSofaIcon,
  PetSideTableIcon,
  PetPlantIcon,
  PetTvIcon,
  PetLampIcon,
  PetBedIcon,
  PetBathtubIcon,
  PetMirrorIcon,
} from './PetFurnitureIcons';
import type { BlobMood } from '@/utils/petBlobLottie';
import { ROOM_THEMES, PET_ROOMS, getUyHour, getContextualBubble } from '@/consts/petProgression';
import type { FloatingPopup, PetData, PetHouseData, PetRoomData } from './types';

interface PetStageProps {
  pet: PetData;
  house: PetHouseData | null;
  room: PetRoomData;
  roomIndex: number;
  roomCount: number;
  onPrevRoom: () => void;
  onNextRoom: () => void;
  mood: BlobMood;
  isEatingDrag: boolean;
  isCleaningMode: boolean;
  cleaningProgress: number;
  popups: FloatingPopup[];
  petRef: RefObject<HTMLDivElement>;
  onPetTap: () => void;
  onClaimDailyGift: () => void;
  onDischarge: (mode: 'free' | 'instant') => void;
  discharging: boolean;
  onOpenFarewell: () => void;
}

const STARS = [
  { x: 10, y: 12, s: 2, d: 0 },
  { x: 24, y: 22, s: 3, d: 0.8 },
  { x: 40, y: 9, s: 2, d: 1.5 },
  { x: 58, y: 16, s: 2, d: 0.4 },
  { x: 76, y: 10, s: 3, d: 2.1 },
  { x: 88, y: 24, s: 2, d: 1.2 },
  { x: 16, y: 34, s: 2, d: 1.8 },
  { x: 82, y: 38, s: 2, d: 0.6 },
];

const FURNITURE_META: Record<
  string,
  { Icon: typeof PetSofaIcon; className: string; size: string }
> = {
  sofa: { Icon: PetSofaIcon, className: 'left-[8%] sm:left-[14%] bottom-[22%]', size: 'w-24 h-24 sm:w-28 sm:h-28' },
  table: { Icon: PetSideTableIcon, className: 'left-[10%] sm:left-[16%] bottom-[20%]', size: 'w-24 h-24 sm:w-28 sm:h-28' },
  plant: { Icon: PetPlantIcon, className: 'right-[8%] sm:right-[15%] bottom-[21%]', size: 'w-24 h-24 sm:w-28 sm:h-28' },
  tv: { Icon: PetTvIcon, className: 'left-1/2 -translate-x-1/2 top-[22%] opacity-80', size: 'w-20 h-20 sm:w-24 sm:h-24' },
  lamp: { Icon: PetLampIcon, className: 'right-[14%] sm:right-[22%] top-[18%]', size: 'w-20 h-20 sm:w-24 sm:h-24' },
  bed: { Icon: PetBedIcon, className: 'left-[6%] sm:left-[10%] bottom-[20%]', size: 'w-28 h-28 sm:w-32 sm:h-32' },
  bathtub: { Icon: PetBathtubIcon, className: 'left-[6%] sm:left-[10%] bottom-[20%]', size: 'w-24 h-24 sm:w-28 sm:h-28' },
  mirror: { Icon: PetMirrorIcon, className: 'right-[10%] sm:right-[16%] top-[16%]', size: 'w-20 h-20 sm:w-24 sm:h-24' },
};

function formatCountdown(endsAt: string | Date | null): string {
  if (!endsAt) return '00:00';
  const diffMs = Math.max(0, new Date(endsAt).getTime() - Date.now());
  const totalSec = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function PetStage({
  pet,
  house,
  room,
  roomIndex,
  roomCount,
  onPrevRoom,
  onNextRoom,
  mood,
  isEatingDrag,
  isCleaningMode,
  cleaningProgress,
  popups,
  petRef,
  onPetTap,
  onClaimDailyGift,
  onDischarge,
  discharging,
  onOpenFarewell,
}: PetStageProps) {
  const [countdown, setCountdown] = useState(() => formatCountdown(pet.hospitalRecoveryEndsAt));
  const [bubbleTick, setBubbleTick] = useState(0);

  useEffect(() => {
    if (!pet.isHospitalized || !pet.hospitalRecoveryEndsAt) return;
    setCountdown(formatCountdown(pet.hospitalRecoveryEndsAt));
    const interval = setInterval(() => {
      setCountdown(formatCountdown(pet.hospitalRecoveryEndsAt));
    }, 1000);
    return () => clearInterval(interval);
  }, [pet.isHospitalized, pet.hospitalRecoveryEndsAt]);

  const theme = useMemo(() => {
    const id = room.themeId || pet.appearance.bgTheme || house?.backgroundId || 'studio';
    return ROOM_THEMES.find((t) => t.id === id) || ROOM_THEMES[0];
  }, [room.themeId, pet.appearance.bgTheme, house?.backgroundId]);

  const roomDef = PET_ROOMS.find((r) => r.id === room.id);
  const roomLabel = roomDef ? `${roomDef.icon} ${roomDef.name}` : room.id;

  const hourUy = getUyHour();
  const isNight = !!pet.sleepingSince || hourUy < 6 || hourUy >= 20;

  const placedFurniture = useMemo(() => {
    if (!room.layout || !Array.isArray(room.layout)) return [];
    return room.layout
      .map((entry) => ({
        key: `${entry.slot || ''}-${entry.item_id}`,
        id: entry.item_id,
        meta: FURNITURE_META[entry.item_id],
      }))
      .filter((x) => !!x.meta);
  }, [room.layout]);

  const bubbleText = useMemo(() => {
    return getContextualBubble({
      name: pet.name,
      isSleeping: !!pet.sleepingSince,
      isHospitalized: pet.isHospitalized,
      hunger: pet.currentStats.hunger,
      energy: pet.currentStats.energy,
      hygiene: pet.currentStats.hygiene,
      happiness: pet.currentStats.happiness,
      streak: pet.careStreak,
      hasDailyGift: pet.hasDailyGift,
      hourUy,
    });
  }, [
    pet.name,
    pet.sleepingSince,
    pet.isHospitalized,
    pet.currentStats.hunger,
    pet.currentStats.energy,
    pet.currentStats.hygiene,
    pet.currentStats.happiness,
    pet.careStreak,
    pet.hasDailyGift,
    hourUy,
    bubbleTick,
  ]);

  const effectiveHygiene = isCleaningMode
    ? pet.currentStats.hygiene + (100 - pet.currentStats.hygiene) * (cleaningProgress / 100)
    : pet.currentStats.hygiene;
  const dirtOpacity = pet.isHospitalized ? 0 : Math.max(0, (70 - effectiveHygiene) / 100);

  const isHospitalReady =
    pet.isHospitalized &&
    (pet.hospitalReadyToDischarge ||
      (!!pet.hospitalRecoveryEndsAt && Date.now() >= new Date(pet.hospitalRecoveryEndsAt).getTime()));

  return (
    <div className="relative flex-1 w-full overflow-hidden flex flex-col items-center justify-center px-4">
      {/* Dynamic Scene Background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 transition-all duration-700"
        style={{
          background: pet.isHospitalized
            ? 'radial-gradient(ellipse 80% 55% at 50% 42%, rgba(251, 113, 133, 0.16), transparent 70%), linear-gradient(180deg, #1b172c 0%, #101324 58%, #0a0c18 100%)'
            : `radial-gradient(ellipse 75% 50% at 50% 42%, ${theme.glow}, transparent 72%), linear-gradient(180deg, ${theme.skyTop} 0%, ${theme.skyBottom} 68%)`,
        }}
      />

      {/* Subtle Grid Pattern matching recent redesigns */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[url('/images/pattern-grid.svg')] opacity-[0.045] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_40%,black,transparent)] pointer-events-none"
      />

      {/* Night stars & moon or Hospital cross backdrop */}
      {pet.isHospitalized ? (
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
          {/* Soft hospital window */}
          <div className="hidden sm:block absolute left-[10%] top-[24%] w-28 h-36 rounded-2xl bg-sky-300/5 border border-white/10 overflow-hidden">
            <div className="w-full h-1/2 border-b border-white/10" />
            <div className="absolute top-0 bottom-0 left-1/2 w-px bg-white/10" />
          </div>
        </div>
      ) : (
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
          {isNight &&
            STARS.map((st, idx) => (
              <span
                key={idx}
                className="pet-twinkle absolute rounded-full bg-white"
                style={{
                  left: `${st.x}%`,
                  top: `${st.y}%`,
                  width: `${st.s}px`,
                  height: `${st.s}px`,
                  animationDelay: `${st.d}s`,
                }}
              />
            ))}

          {/* Theme signature silhouette */}
          {theme.id === 'costanera' && (
            <div className="absolute bottom-[22%] left-0 right-0 h-20 bg-gradient-to-t from-orange-500/15 via-orange-400/5 to-transparent" />
          )}
          {theme.id === 'cancha' && (
            <>
              <div className="absolute top-4 left-[12%] w-28 h-28 rounded-full bg-lime-300/15 blur-3xl" />
              <div className="absolute top-4 right-[12%] w-28 h-28 rounded-full bg-lime-300/15 blur-3xl" />
            </>
          )}
          {theme.id === 'termas' && (
            <>
              <div className="absolute bottom-[24%] left-[20%] w-40 h-24 rounded-full bg-sky-300/10 blur-3xl animate-pulse" />
              <div className="absolute bottom-[26%] right-[18%] w-44 h-24 rounded-full bg-sky-200/10 blur-3xl animate-pulse" style={{ animationDelay: '1.4s' }} />
            </>
          )}
          {theme.id === 'stream' && (
            <>
              <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-pink-500/50 via-violet-500/40 to-transparent" />
              <div className="absolute right-0 top-0 bottom-0 w-1 bg-gradient-to-b from-lime-400/50 via-sky-400/40 to-transparent" />
            </>
          )}

        </div>
      )}

      {/* Room Floor */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-0 right-0 h-[31%] transition-all duration-700"
        style={{
          background: pet.isHospitalized
            ? 'linear-gradient(180deg, rgba(30, 35, 58, 0.9) 0%, rgba(12, 14, 24, 1) 100%)'
            : `linear-gradient(180deg, ${theme.floorTop} 0%, ${theme.floorBottom} 100%)`,
          borderTop: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        {/* Floor glow pool beneath pet */}
        <div
          className="absolute top-3 left-1/2 -translate-x-1/2 w-[320px] sm:w-[420px] h-16 rounded-[100%] blur-2xl opacity-55"
          style={{ background: pet.isHospitalized ? 'rgba(251, 113, 133, 0.25)' : theme.glow }}
        />
      </div>

      {/* Placed Furniture props: DESPUÉS del piso en el DOM, si no el piso los tapa
          (en pantallas bajas quedaban directamente ocultos bajo la franja del piso). */}
      {!pet.isHospitalized && placedFurniture.length > 0 && (
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
          {placedFurniture.map((f) => (
            <div
              key={f.key}
              className={`absolute ${f.meta.className} ${f.meta.size} select-none drop-shadow-[0_12px_20px_rgba(0,0,0,0.6)] transition-transform duration-500`}
            >
              <f.meta.Icon className="h-full w-full" />
            </div>
          ))}
        </div>
      )}

      {/* Sleeping dim overlay */}
      {pet.sleepingSince && !pet.isHospitalized && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#050312]/45 pointer-events-none transition-opacity duration-700"
        />
      )}

      {/* Room label + navigation (tipo Pou) */}
      <div className="pet-glass-soft pointer-events-none absolute left-1/2 top-2.5 z-30 -translate-x-1/2 rounded-full px-3.5 py-1.5 text-xs font-bold text-white/85">
        {roomLabel}
      </div>
      <button
        type="button"
        onClick={onPrevRoom}
        disabled={roomIndex <= 0}
        aria-label="Habitación anterior"
        className="pet-glass-soft pet-btn-tactile absolute left-2 top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-white/85 transition-opacity hover:text-white disabled:opacity-25 sm:left-3"
      >
        <LucideChevronLeft size={22} />
      </button>
      <button
        type="button"
        onClick={onNextRoom}
        disabled={roomIndex >= roomCount - 1}
        aria-label="Habitación siguiente"
        className="pet-glass-soft pet-btn-tactile absolute right-2 top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-white/85 transition-opacity hover:text-white disabled:opacity-25 sm:right-3"
      >
        <LucideChevronRight size={22} />
      </button>

      <div key={room.id} className="pet-room-in flex max-h-full min-h-0 w-full flex-col items-center justify-center">
      {/* Speech Bubble (en hospital lo reemplaza el panel de alta: duplica el mensaje y roba altura) */}
      {!pet.isHospitalized && (
      <div className="relative z-20 mb-2 max-w-[320px] shrink-0">
        <button
          type="button"
          onClick={() => {
            if (pet.hasDailyGift && !pet.isHospitalized) onClaimDailyGift();
            else setBubbleTick((t) => t + 1);
          }}
          className="pet-speech relative rounded-3xl px-4 py-2.5 text-center text-xs sm:text-sm font-medium text-white/90 hover:scale-[1.03] transition-transform cursor-pointer"
        >
          {bubbleText}
        </button>
      </div>
      )}

      {/* Interactive Blob Stage Center */}
      <div
        ref={petRef}
        className="relative z-20 flex min-h-0 shrink items-center justify-center"
        style={
          pet.isHospitalized
            ? { width: 'clamp(110px, 26dvh, 230px)', height: 'clamp(110px, 26dvh, 220px)' }
            : {
                width: 'clamp(120px, 36dvh, 330px)',
                height: 'clamp(120px, 36dvh, 310px)',
              }
        }
      >
        {/* Floating daily gift button */}
        {pet.hasDailyGift && !pet.isHospitalized && !pet.sleepingSince && (
          <button
            type="button"
            onClick={onClaimDailyGift}
            className="pet-gift-wiggle absolute -top-1 right-2 sm:right-4 z-30 w-13 h-13 rounded-2xl flex items-center justify-center shadow-xl border border-amber-300/60"
            style={{
              background: 'linear-gradient(145deg, #fbbf24, #d97706)',
              boxShadow: '0 8px 24px -4px rgba(251, 191, 36, 0.65), inset 0 1px 0 rgba(255,255,255,0.45)',
            }}
            aria-label="Reclamar regalo diario"
            title="¡Regalo diario listo!"
          >
            <LucideGift size={24} className="text-[#1a1004]" />
          </button>
        )}

        {/* Clickable Blob */}
        <motion.button
          type="button"
          onClick={pet.isHospitalized ? undefined : onPetTap}
          whileTap={pet.isHospitalized ? undefined : { scale: 0.93 }}
          whileHover={pet.isHospitalized ? undefined : { scale: 1.03 }}
          className={`relative w-full h-full flex items-center justify-center focus:outline-none ${
            pet.isHospitalized ? 'cursor-default' : 'cursor-pointer'
          } ${isEatingDrag ? 'scale-105' : ''} transition-transform`}
          aria-label={`Acariciar a ${pet.name}`}
        >
          <PetBlobLottie
            mood={mood}
            appearance={pet.appearance}
            className="w-full h-full drop-shadow-[0_22px_32px_rgba(0,0,0,0.5)]"
            ariaLabel={`${pet.name} (${mood})`}
          />

          {/* Dirt overlay when hygiene is low */}
          {dirtOpacity > 0.05 && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none flex items-center justify-center transition-opacity duration-500"
              style={{ opacity: Math.min(0.85, dirtOpacity) }}
            >
              <div className="absolute -translate-x-10 -translate-y-4 w-12 h-10 bg-[#3e2723] rounded-full blur-md opacity-70" />
              <div className="absolute translate-x-11 translate-y-6 w-14 h-10 bg-[#2d1b18] rounded-full blur-md opacity-65" />
              {pet.currentStats.hygiene < 30 && (
                <>
                  <span className="absolute top-6 right-8 text-lg animate-bounce">🪰</span>
                  <span className="absolute top-14 left-6 text-base animate-bounce" style={{ animationDelay: '0.3s' }}>
                    🪰
                  </span>
                </>
              )}
            </div>
          )}
        </motion.button>

        {/* Drop Zone Indicator while dragging food */}
        {isEatingDrag && (
          <div className="absolute inset-0 rounded-[2.5rem] border-4 border-dashed border-[#b4cd02]/70 bg-[#b4cd02]/10 flex items-end justify-center pb-4 pointer-events-none animate-pulse">
            <span className="pet-font-display font-bold text-sm px-4 py-1.5 rounded-full bg-black/70 text-[#e9f87c] border border-[#b4cd02]/40">
              ¡Soltá acá para darle de comer!
            </span>
          </div>
        )}

        {/* Cleaning Progress Ring Overlay */}
        {isCleaningMode && (
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
            <div className="pet-glass rounded-full px-4 py-1.5 flex items-center gap-2 border border-sky-300/40">
              <span className="text-sm">🫧</span>
              <div className="w-24 h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-300 to-cyan-400 transition-all duration-100"
                  style={{ width: `${cleaningProgress}%` }}
                />
              </div>
              <span className="text-xs font-bold text-sky-200 tabular-nums">
                {Math.round(cleaningProgress)}%
              </span>
            </div>
          </div>
        )}

        {/* Floating Popups (+XP, +SC, ♥) */}
        <div className="absolute inset-0 pointer-events-none z-40 overflow-visible">
          {popups.map((p) => (
            <div
              key={p.id}
              className="pet-float-popup pet-font-display font-bold text-lg sm:text-xl whitespace-nowrap drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
              style={{
                position: 'absolute',
                left: `${p.x ?? 50}%`,
                top: `${p.y ?? 32}%`,
                color: p.color,
              }}
            >
              {p.text}
            </div>
          ))}
        </div>
      </div>

      {/* Hospital Discharge Panel (replaces harsh instant death!) */}
      {pet.isHospitalized && (
        <div className="relative z-30 mt-2 w-full max-w-xl">
          <div className="pet-glass rounded-3xl p-3 sm:p-4 border border-rose-400/35 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <h2 className="pet-font-display font-bold text-base sm:text-lg text-white">
                {pet.name} está en observación
              </h2>
              <p className="text-xs text-rose-200/80 mt-0.5">
                Motivo: <strong>{pet.hospitalReason || 'Necesita cuidados'}</strong>. Tu nivel ({pet.level}) y cosméticos están a salvo.
              </p>
              <button
                type="button"
                onClick={onOpenFarewell}
                className="mt-2 text-[11px] text-white/40 hover:text-rose-300 transition-colors underline underline-offset-2"
              >
                Despedirse y adoptar una nueva mascota
              </button>
            </div>

            <div className="w-full shrink-0 sm:w-60">
              {isHospitalReady ? (
                <button
                  type="button"
                  onClick={() => onDischarge('free')}
                  disabled={discharging}
                  className="pet-btn-tactile w-full py-2.5 px-4 rounded-2xl pet-font-display font-bold text-sm text-[#101a02] bg-[#b4cd02] shadow-[0_5px_0_#7e9100] flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <LucideSparkles size={18} />
                  {discharging ? 'Dando el alta…' : '¡Dar el alta gratis!'}
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-center gap-2 text-xs text-white/70 bg-white/5 rounded-xl py-2 px-3 border border-white/10">
                    <LucideClock size={14} className="text-sky-300" />
                    <span>Recuperación gratuita en</span>
                    <strong className="text-sky-200 tabular-nums">{countdown}</strong>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDischarge('instant')}
                    disabled={discharging}
                    className="pet-btn-tactile w-full py-2.5 px-4 rounded-2xl pet-font-display font-bold text-sm text-white bg-[#9146ff] shadow-[0_5px_0_#57169c] flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <LucideCoins size={16} className="text-amber-300" />
                    <span>
                      {discharging
                        ? 'Aplicando cuidados…'
                        : `Alta exprés (${pet.hospitalDischargeCost} SC)`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
