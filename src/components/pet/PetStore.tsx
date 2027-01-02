import { h } from 'preact';
import { useState, useMemo } from 'preact/hooks';
import { actions } from 'astro:actions';
import {
  LucideX,
  LucideCoins,
  LucideShoppingCart,
  LucideCheck,
  LucideSparkles,
  LucideLoader2,
  LucideRotateCcw,
} from 'lucide-preact';
import { PET_ITEMS_CATALOG, type PetItemCatalogEntry, type PetItemRarity } from '@/consts/petItemsCatalog';
import { ROOM_THEMES } from '@/consts/petProgression';
import { petToast } from '@/utils/petToast';
import { playSound, STREAMER_WARS_SOUNDS } from '@/consts/Sounds';
import PetBlobLottie from './PetBlobLottie';
import type { InventoryEntry, PetData, PetHouseData } from './types';

interface PetStoreProps {
  pet: PetData;
  house: PetHouseData | null;
  inventory: InventoryEntry[];
  coins: number;
  muted?: boolean;
  onRefresh: () => Promise<void>;
  onBalanceChange: (newBalance: number) => void;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: string; label: string; icon: string }> = [
  { id: 'all', label: 'Todo', icon: '✨' },
  { id: 'food', label: 'Comida', icon: '🍔' },
  { id: 'accessory', label: 'Gorros', icon: '🧢' },
  { id: 'eyes', label: 'Lentes', icon: '😎' },
  { id: 'clothing', label: 'Auriculares', icon: '🎧' },
  { id: 'skin', label: 'Colores', icon: '🎨' },
  { id: 'aura', label: 'Auras', icon: '💫' },
  { id: 'background', label: 'Escenarios', icon: '🌅' },
  { id: 'furniture', label: 'Muebles', icon: '🛋️' },
];

const RARITY_STYLES: Record<PetItemRarity, { label: string; border: string; badge: string }> = {
  common: { label: 'Común', border: 'rgba(148,163,184,0.28)', badge: 'bg-slate-500/20 text-slate-200' },
  uncommon: { label: 'Poco común', border: 'rgba(180,205,2,0.38)', badge: 'bg-lime-500/20 text-lime-200' },
  rare: { label: 'Raro', border: 'rgba(125,211,252,0.42)', badge: 'bg-sky-500/20 text-sky-200' },
  epic: { label: 'Épico', border: 'rgba(145,70,255,0.52)', badge: 'bg-violet-500/25 text-violet-200' },
  legendary: { label: 'Legendario', border: 'rgba(229,190,106,0.65)', badge: 'bg-amber-500/25 text-amber-200' },
};

export default function PetStore({
  pet,
  house,
  inventory,
  coins,
  muted = false,
  onRefresh,
  onBalanceChange,
  onClose,
}: PetStoreProps) {
  const [tab, setTab] = useState<'store' | 'wardrobe'>('store');
  const [category, setCategory] = useState<string>('all');
  const [previewItem, setPreviewItem] = useState<PetItemCatalogEntry | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const inventoryMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const inv of inventory) {
      map.set(inv.itemId, inv.quantity);
    }
    return map;
  }, [inventory]);

  const placedFurnitureKeys = useMemo(() => {
    const set = new Set<string>();
    for (const entry of house?.layout || []) {
      if (entry.item_id) set.add(entry.item_id);
    }
    return set;
  }, [house?.layout]);

  const isEquipped = (item: PetItemCatalogEntry): boolean => {
    if (!item.visualKey) return false;
    switch (item.equipSlot) {
      case 'bodyColor':
        return pet.appearance.bodyColor.toLowerCase() === item.visualKey.toLowerCase();
      case 'headphoneColor':
        return pet.appearance.headphoneColor.toLowerCase() === item.visualKey.toLowerCase();
      case 'hat':
        return pet.appearance.hat === item.visualKey;
      case 'glasses':
        return pet.appearance.glasses === item.visualKey;
      case 'aura':
        return pet.appearance.aura === item.visualKey;
      case 'bgTheme':
        return (pet.appearance.bgTheme || house?.backgroundId || 'studio') === item.visualKey;
      case 'furniture':
        return placedFurnitureKeys.has(item.visualKey);
      default:
        return false;
    }
  };

  const previewAppearance = useMemo(() => {
    const base = { ...pet.appearance };
    if (!previewItem || !previewItem.visualKey) return base;
    if (previewItem.equipSlot === 'bodyColor') base.bodyColor = previewItem.visualKey;
    if (previewItem.equipSlot === 'headphoneColor') base.headphoneColor = previewItem.visualKey;
    if (previewItem.equipSlot === 'hat') base.hat = previewItem.visualKey as any;
    if (previewItem.equipSlot === 'glasses') base.glasses = previewItem.visualKey as any;
    if (previewItem.equipSlot === 'aura') base.aura = previewItem.visualKey as any;
    if (previewItem.equipSlot === 'bgTheme') base.bgTheme = previewItem.visualKey;
    return base;
  }, [pet.appearance, previewItem]);

  const previewTheme = useMemo(() => {
    const id = previewAppearance.bgTheme || 'studio';
    return ROOM_THEMES.find((t) => t.id === id) || ROOM_THEMES[0];
  }, [previewAppearance.bgTheme]);

  const filteredItems = useMemo(() => {
    return PET_ITEMS_CATALOG.filter((item) => {
      if (!item.isAvailable) return false;
      if (tab === 'wardrobe') {
        if (!item.equipSlot) return false;
        if ((inventoryMap.get(item.id) || 0) <= 0) return false;
      }
      if (category !== 'all' && item.category !== category) return false;
      return true;
    }).sort((a, b) => a.price - b.price);
  }, [tab, category, inventoryMap]);

  const handleBuy = async (item: PetItemCatalogEntry) => {
    if (coins < item.price) {
      petToast.error(`Te faltan ${item.price - coins} SC para comprar ${item.name}.`);
      return;
    }
    try {
      setBusyId(item.id);
      const { data, error } = await actions.pet.purchaseItem({ itemId: item.id, quantity: 1 });
      if (error) throw new Error(error.message);
      if (data?.success) {
        if (typeof data.newBalance === 'number') onBalanceChange(data.newBalance);
        if (!muted) playSound({ sound: STREAMER_WARS_SOUNDS.PET_ITEM_PURCHASE, volume: 0.45 });
        petToast.reward(`¡Compraste ${item.name}!`, item.icon);
        await onRefresh();
      }
    } catch (err: any) {
      petToast.error(err.message || 'Error al comprar');
    } finally {
      setBusyId(null);
    }
  };

  const handleEquip = async (item: PetItemCatalogEntry) => {
    try {
      setBusyId(item.id);
      const { data, error } = await actions.pet.equipItem({ itemId: item.id });
      if (error) throw new Error(error.message);
      if (data?.success) {
        if (!muted) playSound({ sound: STREAMER_WARS_SOUNDS.SIMON_SAYS_CORRECT, volume: 0.35 });
        petToast.success(
          isEquipped(item) ? `Quitaste ${item.name}` : `Equipaste ${item.name}`,
          item.icon
        );
        setPreviewItem(null);
        await onRefresh();
      }
    } catch (err: any) {
      petToast.error(err.message || 'Error al equipar');
    } finally {
      setBusyId(null);
    }
  };

  const handleResetSlot = async (
    slot: 'bodyColor' | 'headphoneColor' | 'hat' | 'glasses' | 'aura' | 'bgTheme',
    label: string
  ) => {
    try {
      const { error } = await actions.pet.unequipSlot({ slot });
      if (error) throw new Error(error.message);
      petToast.info(`${label} restaurado al estilo clásico`);
      setPreviewItem(null);
      await onRefresh();
    } catch (err: any) {
      petToast.error(err.message || 'No se pudo restaurar');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060109]/88 backdrop-blur-lg p-2 sm:p-4">
      <div className="pet-glass w-full max-w-5xl h-[min(720px,94dvh)] rounded-[32px] overflow-hidden flex flex-col">
        {/* Top Bar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 bg-black/25">
          <div className="flex items-center gap-2 sm:gap-3">
            <h2 className="pet-font-display font-bold text-xl sm:text-2xl text-white">
              Tienda & Armario
            </h2>
            <div className="flex bg-white/8 rounded-2xl p-1 border border-white/10">
              <button
                type="button"
                onClick={() => setTab('store')}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                  tab === 'store' ? 'bg-[#b4cd02] text-[#101a02]' : 'text-white/65 hover:text-white'
                }`}
              >
                Tienda
              </button>
              <button
                type="button"
                onClick={() => setTab('wardrobe')}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                  tab === 'wardrobe' ? 'bg-[#9146ff] text-white' : 'text-white/65 hover:text-white'
                }`}
              >
                Mi Armario
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="bg-amber-400/15 border border-amber-300/35 rounded-2xl px-3 py-1.5 flex items-center gap-1.5 text-amber-300">
              <LucideCoins size={15} />
              <span className="pet-font-display font-bold text-sm tabular-nums">
                {coins.toLocaleString('es-UY')} SC
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80"
              aria-label="Cerrar tienda"
            >
              <LucideX size={18} />
            </button>
          </div>
        </div>

        {/* Body Layout: Live Preview + Grid */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Live Blob Preview */}
          <aside
            className="shrink-0 md:w-[270px] border-b md:border-b-0 md:border-r border-white/10 p-4 flex md:flex-col items-center justify-center gap-3 relative overflow-hidden transition-all duration-500"
            style={{
              background: `radial-gradient(ellipse 85% 60% at 50% 45%, ${previewTheme.glow}, transparent 70%), linear-gradient(180deg, ${previewTheme.skyTop}, ${previewTheme.floorBottom})`,
            }}
          >
            <div className="relative z-10 flex flex-col items-center">
              <PetBlobLottie
                mood={previewItem ? 'sorpresa' : 'saludo'}
                appearance={previewAppearance}
                className="w-[120px] h-[120px] sm:w-[190px] sm:h-[190px]"
              />
            </div>

            <div className="relative z-10 text-left md:text-center flex-1 md:flex-initial space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                {previewItem ? 'Vista previa' : 'Look actual'}
              </div>
              <div className="pet-font-display font-bold text-base sm:text-lg text-white leading-tight">
                {previewItem ? previewItem.name : pet.name}
              </div>
              {previewItem && (
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="text-[11px] text-sky-300 hover:text-sky-200 underline underline-offset-2"
                >
                  Quitar vista previa
                </button>
              )}

              {tab === 'wardrobe' && (
                <div className="hidden md:flex flex-wrap justify-center gap-1.5 pt-3">
                  <button
                    type="button"
                    onClick={() => handleResetSlot('bodyColor', 'Color')}
                    className="text-[10px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white/75 flex items-center gap-1"
                  >
                    <LucideRotateCcw size={10} /> Color
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResetSlot('headphoneColor', 'Auriculares')}
                    className="text-[10px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white/75 flex items-center gap-1"
                  >
                    <LucideRotateCcw size={10} /> Auris
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResetSlot('bgTheme', 'Escenario')}
                    className="text-[10px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white/75 flex items-center gap-1"
                  >
                    <LucideRotateCcw size={10} /> Fondo
                  </button>
                </div>
              )}
            </div>
          </aside>

          {/* Items Column */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Category Pills */}
            <div className="px-4 py-3 border-b border-white/10 flex gap-2 overflow-x-auto pet-scroll shrink-0">
              {CATEGORIES.filter((c) => tab === 'store' || c.id !== 'food').map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all shrink-0 flex items-center gap-1.5 ${
                    category === cat.id
                      ? 'bg-white text-[#100b1d] shadow-md'
                      : 'bg-white/6 text-white/70 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto pet-scroll p-4">
              {filteredItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 gap-2 text-white/50">
                  <span className="text-4xl">🎒</span>
                  <p className="text-sm font-medium">
                    {tab === 'wardrobe'
                      ? 'Todavía no tenés cosméticos en esta categoría.'
                      : 'No hay ítems en esta categoría.'}
                  </p>
                  {tab === 'wardrobe' && (
                    <button
                      type="button"
                      onClick={() => setTab('store')}
                      className="text-xs font-bold text-[#b4cd02] hover:underline"
                    >
                      Explorar la tienda →
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredItems.map((item) => {
                    const qty = inventoryMap.get(item.id) || 0;
                    const ownedNonConsumable = !item.isConsumable && qty > 0;
                    const equipped = isEquipped(item);
                    const rarity = RARITY_STYLES[item.rarity];
                    const canAfford = coins >= item.price;

                    return (
                      <div
                        key={item.id}
                        onMouseEnter={() => item.equipSlot && setPreviewItem(item)}
                        onClick={() => item.equipSlot && setPreviewItem(item)}
                        className="rounded-3xl p-3.5 bg-white/5 hover:bg-white/8 transition-all flex flex-col gap-2.5 cursor-pointer relative"
                        style={{
                          border: `1px solid ${equipped ? '#b4cd02' : rarity.border}`,
                          boxShadow: equipped ? '0 0 22px -10px rgba(180,205,2,0.55)' : undefined,
                        }}
                      >
                        {/* Top badge row */}
                        <div className="flex items-center justify-between gap-1">
                          <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${rarity.badge}`}>
                            {rarity.label}
                          </span>
                          {qty > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/12 text-white/90 tabular-nums">
                              {item.isConsumable ? `x${qty}` : equipped ? 'Puesto' : 'Tuyo'}
                            </span>
                          )}
                        </div>

                        {/* Icon / Color swatch */}
                        <div className="h-16 rounded-2xl bg-black/25 flex items-center justify-center">
                          {(item.category === 'skin' || item.category === 'clothing') && item.visualKey ? (
                            <div className="flex items-center gap-2">
                              <span
                                className="w-10 h-10 rounded-full border-2 border-white/40 shadow-lg"
                                style={{ backgroundColor: item.visualKey }}
                              />
                              <span className="text-2xl">{item.icon}</span>
                            </div>
                          ) : (
                            <span className="text-4xl">{item.icon}</span>
                          )}
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-sm text-white leading-tight truncate">
                            {item.name}
                          </h3>
                          <p className="text-[11px] text-white/55 line-clamp-2 mt-0.5 leading-snug">
                            {item.description}
                          </p>
                          {item.effectValue > 0 && item.category === 'food' && (
                            <div className="text-[10px] font-bold text-[#b4cd02] mt-1">
                              +{item.effectValue} hambre
                              {item.energyBonus ? ` · +${item.energyBonus} energía` : ''}
                            </div>
                          )}
                        </div>

                        {/* Action */}
                        {ownedNonConsumable && item.equipSlot ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEquip(item);
                            }}
                            disabled={busyId !== null}
                            className={`pet-btn-tactile w-full py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 ${
                              equipped
                                ? 'bg-[#b4cd02]/20 text-[#d8f347] border border-[#b4cd02]/45'
                                : 'bg-[#9146ff] text-white shadow-[0_3px_0_#57169c]'
                            }`}
                          >
                            {busyId === item.id ? (
                              <LucideLoader2 size={14} className="animate-spin" />
                            ) : equipped ? (
                              <>
                                <LucideCheck size={14} /> Quitar
                              </>
                            ) : (
                              <>
                                <LucideSparkles size={13} /> Equipar
                              </>
                            )}
                          </button>
                        ) : ownedNonConsumable ? (
                          <div className="w-full py-2 rounded-xl bg-white/8 text-white/60 font-bold text-xs text-center flex items-center justify-center gap-1">
                            <LucideCheck size={14} /> En mochila
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBuy(item);
                            }}
                            disabled={busyId !== null || !canAfford}
                            className={`pet-btn-tactile w-full py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 ${
                              canAfford
                                ? 'bg-[#e5be6a] text-[#1a1203] shadow-[0_3px_0_#a17c32]'
                                : 'bg-white/8 text-white/40 cursor-not-allowed'
                            }`}
                          >
                            {busyId === item.id ? (
                              <LucideLoader2 size={14} className="animate-spin" />
                            ) : (
                              <>
                                <LucideShoppingCart size={13} />
                                {item.price} SC
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
