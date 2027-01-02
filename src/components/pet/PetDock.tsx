import { h } from 'preact';
import { useState } from 'preact/hooks';
import type { RefObject } from 'preact';
import { motion } from 'motion/react';
import {
  LucideUtensils,
  LucideSparkles,
  LucideGamepad2,
  LucideBed,
  LucideClipboardList,
  LucideShoppingBag,
  LucideX,
} from 'lucide-preact';
import type { InventoryEntry, PetData } from './types';

interface PetDockProps {
  pet: PetData;
  inventory: InventoryEntry[];
  performing: string | null;
  isCleaningMode: boolean;
  showFoodTray: boolean;
  unclaimedMissionsCount: number;
  petRef: RefObject<HTMLDivElement>;
  onToggleFoodTray: () => void;
  onFeed: (itemId: number) => void;
  onEatDragStart: () => void;
  onEatDragEnd: () => void;
  onMouthProximity: () => void;
  onToggleClean: () => void;
  onSoapDrag: (e: any, info: any) => void;
  onOpenArcade: () => void;
  onToggleSleep: () => void;
  onOpenMissions: () => void;
  onOpenStore: () => void;
}

export default function PetDock({
  pet,
  inventory,
  performing,
  isCleaningMode,
  showFoodTray,
  unclaimedMissionsCount,
  petRef,
  onToggleFoodTray,
  onFeed,
  onEatDragStart,
  onEatDragEnd,
  onMouthProximity,
  onToggleClean,
  onSoapDrag,
  onOpenArcade,
  onToggleSleep,
  onOpenMissions,
  onOpenStore,
}: PetDockProps) {
  const [foodPage, setFoodPage] = useState(0);
  const ITEMS_PER_PAGE = 6;
  const foodItems = inventory.filter((i) => i.item.category === 'food');
  const totalPages = Math.max(1, Math.ceil(foodItems.length / ITEMS_PER_PAGE));
  const safePage = Math.min(foodPage, totalPages - 1);
  const pageItems = foodItems.slice(safePage * ITEMS_PER_PAGE, (safePage + 1) * ITEMS_PER_PAGE);

  const isDisabled = performing !== null || pet.isHospitalized;

  const handleFoodDragEnd = (_e: any, info: any, item: InventoryEntry) => {
    onEatDragEnd();
    if (!petRef.current) return;
    const rect = petRef.current.getBoundingClientRect();
    const pad = 90;
    if (
      info.point.x >= rect.left - pad &&
      info.point.x <= rect.right + pad &&
      info.point.y >= rect.top - pad &&
      info.point.y <= rect.bottom + pad
    ) {
      onFeed(item.itemId);
    }
  };

  const handleFoodDrag = (_e: any, info: any) => {
    if (!petRef.current) return;
    const rect = petRef.current.getBoundingClientRect();
    const mx = rect.left + rect.width / 2;
    const my = rect.top + rect.height * 0.42;
    const dist = Math.hypot(info.point.x - mx, info.point.y - my);
    if (dist < 100) onMouthProximity();
  };

  const dockItems = [
    {
      id: 'feed',
      label: 'Comer',
      icon: LucideUtensils,
      bg: '#fb923c',
      shadow: '#b45309',
      active: showFoodTray,
      badge: foodItems.reduce((acc, i) => acc + i.quantity, 0) > 0 ? undefined : '!',
      disabled: isDisabled || !!pet.sleepingSince || pet.currentStats.hunger >= 100,
      onClick: onToggleFoodTray,
    },
    {
      id: 'clean',
      label: isCleaningMode ? 'Listo' : 'Bañar',
      icon: LucideSparkles,
      bg: '#38bdf8',
      shadow: '#0369a1',
      active: isCleaningMode,
      disabled: isDisabled || !!pet.sleepingSince || pet.currentStats.hygiene >= 100,
      onClick: onToggleClean,
    },
    {
      id: 'play',
      label: 'Jugar',
      icon: LucideGamepad2,
      bg: '#b4cd02',
      shadow: '#7e9100',
      darkIcon: true,
      disabled: isDisabled || !!pet.sleepingSince,
      onClick: onOpenArcade,
    },
    {
      id: 'sleep',
      label: pet.sleepingSince ? 'Despertar' : 'Dormir',
      icon: LucideBed,
      bg: '#9146ff',
      shadow: '#57169c',
      active: !!pet.sleepingSince,
      disabled: isDisabled || (!pet.sleepingSince && pet.currentStats.energy >= 100),
      onClick: onToggleSleep,
    },
    {
      id: 'missions',
      label: 'Misiones',
      icon: LucideClipboardList,
      bg: '#ff4f8b',
      shadow: '#be123c',
      badge: unclaimedMissionsCount > 0 ? String(unclaimedMissionsCount) : undefined,
      disabled: performing !== null,
      onClick: onOpenMissions,
    },
    {
      id: 'store',
      label: 'Tienda',
      icon: LucideShoppingBag,
      bg: '#e5be6a',
      shadow: '#a17c32',
      darkIcon: true,
      disabled: performing !== null,
      onClick: onOpenStore,
    },
  ];

  return (
    <div className="relative z-30 w-full px-2 sm:px-4 pb-2.5 sm:pb-3.5 pt-1.5 max-w-2xl mx-auto">
      {/* Draggable Soap when cleaning */}
      {isCleaningMode && (
        <div className="fixed inset-0 z-50 pointer-events-none">
          <motion.div
            drag
            dragMomentum={false}
            onDrag={onSoapDrag}
            initial={{ y: 80, opacity: 0, scale: 0.7 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            className="pointer-events-auto absolute bottom-32 left-1/2 -translate-x-1/2 w-24 h-16 rounded-3xl flex items-center justify-center cursor-grab active:cursor-grabbing shadow-2xl border-4 border-white/70"
            style={{
              background: 'linear-gradient(145deg, #bae6fd, #38bdf8)',
              touchAction: 'none',
            }}
          >
            <span className="text-3xl select-none">🧼</span>
            <span className="absolute -bottom-6 text-[11px] font-bold text-sky-200 whitespace-nowrap bg-black/60 px-2.5 py-0.5 rounded-full">
              ¡Frotalo sobre tu Blob!
            </span>
          </motion.div>
        </div>
      )}

      {/* Food Tray Popup */}
      {showFoodTray && (
        <motion.div
          initial={{ y: 24, opacity: 0, scale: 0.96 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          className="pet-glass mb-3 rounded-3xl p-4 relative"
        >
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="pet-font-display font-bold text-base text-white">Comidas disponibles</h3>
              <p className="text-[11px] text-white/55">Arrastrá hacia tu Blob o hacé tap para darle</p>
            </div>
            <div className="flex items-center gap-2">
              {totalPages > 1 && (
                <div className="flex items-center gap-1 text-xs text-white/70 bg-white/5 rounded-full px-2 py-1">
                  <button
                    type="button"
                    onClick={() => setFoodPage((p) => Math.max(0, p - 1))}
                    disabled={safePage === 0}
                    className="disabled:opacity-30 px-1"
                  >
                    ←
                  </button>
                  <span className="tabular-nums">{safePage + 1}/{totalPages}</span>
                  <button
                    type="button"
                    onClick={() => setFoodPage((p) => Math.min(totalPages - 1, p + 1))}
                    disabled={safePage >= totalPages - 1}
                    className="disabled:opacity-30 px-1"
                  >
                    →
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={onToggleFoodTray}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80"
                aria-label="Cerrar comida"
              >
                <LucideX size={16} />
              </button>
            </div>
          </div>

          {foodItems.length === 0 ? (
            <div className="text-center py-4 flex flex-col items-center gap-2">
              <p className="text-xs text-white/60">Te quedaste sin comida en la mochila.</p>
              <button
                type="button"
                onClick={() => {
                  onToggleFoodTray();
                  onOpenStore();
                }}
                className="pet-btn-tactile px-4 py-2 rounded-xl bg-[#e5be6a] text-[#1a1203] font-bold text-xs shadow-[0_3px_0_#a17c32]"
              >
                Ir a la Tienda
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {pageItems.map((entry) => (
                <motion.button
                  type="button"
                  key={entry.id}
                  drag
                  dragSnapToOrigin
                  whileDrag={{ scale: 1.25, zIndex: 100 }}
                  onDragStart={onEatDragStart}
                  onDrag={handleFoodDrag}
                  onDragEnd={(e: any, info: any) => handleFoodDragEnd(e, info, entry)}
                  onClick={() => onFeed(entry.itemId)}
                  className="relative bg-white/6 hover:bg-white/12 border border-white/12 rounded-2xl p-2 flex flex-col items-center gap-0.5 cursor-grab active:cursor-grabbing transition-colors touch-none"
                  title={`${entry.item.name} (+${entry.item.effectValue} hambre)`}
                >
                  <span className="text-3xl leading-none py-1">{entry.item.icon || '🍎'}</span>
                  <span className="text-[10px] font-semibold text-white/80 truncate w-full text-center">
                    {entry.item.name}
                  </span>
                  <span className="text-[9px] font-bold text-[#b4cd02]">+{entry.item.effectValue}</span>
                  <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-[#9146ff] border border-white/25 text-[10px] font-bold text-white flex items-center justify-center tabular-nums shadow">
                    {entry.quantity}
                  </span>
                </motion.button>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* Main Dock Bar */}
      <nav
        aria-label="Acciones de la mascota"
        className="pet-glass rounded-[28px] p-2 sm:p-2.5 grid grid-cols-6 gap-1.5 sm:gap-2"
      >
        {dockItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              disabled={item.disabled}
              className="group relative flex flex-col items-center gap-1 py-1 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <div
                className={`pet-btn-tactile relative w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center ${
                  item.darkIcon ? 'text-[#14101f]' : 'text-white'
                } ${item.active ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-[#141126]' : ''}`}
                style={{
                  background: item.bg,
                  boxShadow: `0 4px 0 ${item.shadow}, inset 0 1px 0 rgba(255,255,255,0.35)`,
                }}
              >
                <Icon size={22} strokeWidth={2.4} />
                {item.badge && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-white text-[#140e24] text-[10px] font-black flex items-center justify-center shadow-lg border border-black/15 animate-bounce">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] sm:text-[11px] font-semibold text-white/75 group-hover:text-white leading-none truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
