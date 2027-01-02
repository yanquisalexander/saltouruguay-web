import { h } from 'preact';
import { useState } from 'preact/hooks';
import { actions } from 'astro:actions';
import { LucideLoader2, LucideDices, LucideArrowLeft, LucideSparkles } from 'lucide-preact';
import PetBlobLottie from './PetBlobLottie';
import {
  BLOB_BODY_PRESETS,
  BLOB_HEADPHONE_PRESETS,
  RANDOM_PET_NAMES,
} from '@/consts/petProgression';
import { petToast } from '@/utils/petToast';
import type { BlobAppearance, BlobMood } from '@/utils/petBlobLottie';

interface AdoptPetProps {
  isActivity?: boolean;
  onPetCreated: (created: { name: string; appearance: Partial<BlobAppearance> }) => void;
}

export default function AdoptPet({ isActivity = false, onPetCreated }: AdoptPetProps) {
  const [name, setName] = useState('');
  const [bodyPreset, setBodyPreset] = useState(BLOB_BODY_PRESETS[0]);
  const [hpPreset, setHpPreset] = useState(BLOB_HEADPHONE_PRESETS[0]);
  const [mood, setMood] = useState<BlobMood>('saludo');
  const [isAdopting, setIsAdopting] = useState(false);

  const previewAppearance = {
    bodyColor: bodyPreset.color,
    footColor: bodyPreset.foot,
    headphoneColor: hpPreset.color,
  };

  const triggerSurprised = () => {
    setMood('sorpresa');
    setTimeout(() => setMood('idle'), 900);
  };

  const handleRandomName = () => {
    const pick = RANDOM_PET_NAMES[Math.floor(Math.random() * RANDOM_PET_NAMES.length)];
    setName(pick);
    triggerSurprised();
  };

  const handleAdopt = async (e: Event) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      petToast.error('Poné un nombre a tu Blob Saltano');
      return;
    }

    try {
      setIsAdopting(true);
      const { data, error } = await actions.pet.createPet({
        name: clean,
        bodyColor: bodyPreset.color,
        footColor: bodyPreset.foot,
        headphoneColor: hpPreset.color,
      });

      if (error) throw new Error(error.message);

      if (data?.success) {
        // Sin recargar ni mostrar spinner: pasa directo al telón de eclosión del huevo
        onPetCreated({
          name: clean,
          appearance: previewAppearance,
        });
      }
    } catch (err: any) {
      petToast.error(err.message || 'Error al adoptar tu mascota');
      setIsAdopting(false);
    }
  };

  return (
    <div className="pet-game-shell min-h-dvh w-full flex flex-col items-center justify-center px-3 py-14 sm:p-6 relative overflow-x-hidden">
      {/* Ambient Orbs */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 65% 45% at 50% 25%, rgba(145, 70, 255, 0.28), transparent 70%), radial-gradient(ellipse 50% 40% at 85% 80%, rgba(180, 205, 2, 0.14), transparent 70%)',
        }}
      />

      {!isActivity && (
        <a
          href="/comunidad"
          className="pet-glass-soft pet-btn-tactile absolute top-3 left-3 sm:top-4 sm:left-4 z-20 px-3 py-2 rounded-2xl flex items-center gap-1.5 text-sm font-semibold text-white/80 hover:text-white"
        >
          <LucideArrowLeft size={16} />
          <span className="hidden sm:inline">Comunidad</span>
        </a>
      )}

      {/* Compact split layout on md+ so everything fits easily on 1366x768 */}
      <div className="pet-glass relative z-10 w-full max-w-3xl rounded-[28px] sm:rounded-[34px] overflow-hidden grid grid-cols-1 md:grid-cols-[290px_1fr]">
        {/* Left: Live Blob Preview */}
        <div
          className="relative flex flex-col items-center justify-center gap-3 p-5 md:p-6 border-b md:border-b-0 md:border-r border-white/10"
          style={{
            background: `radial-gradient(ellipse 80% 60% at 50% 55%, ${bodyPreset.color}33, transparent 72%), rgba(10, 7, 20, 0.45)`,
          }}
        >
          <div className="relative flex items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute bottom-2 w-36 h-8 rounded-[100%] blur-xl opacity-55"
              style={{ background: bodyPreset.color }}
            />
            <PetBlobLottie
              mood={mood}
              appearance={previewAppearance}
              className="relative z-10 w-[148px] h-[148px] sm:w-[190px] sm:h-[190px] md:w-[220px] md:h-[220px]"
            />
          </div>

          <div className="hidden md:grid grid-cols-3 gap-1.5 w-full text-center text-[10px] font-semibold text-white/65">
            <div className="rounded-xl bg-white/6 border border-white/8 py-1.5 px-1">🔥 Racha</div>
            <div className="rounded-xl bg-white/6 border border-white/8 py-1.5 px-1">🎮 3 Juegos</div>
            <div className="rounded-xl bg-white/6 border border-white/8 py-1.5 px-1">🪙 Coins</div>
          </div>
        </div>

        {/* Right: Form & Controls */}
        <form onSubmit={handleAdopt} className="p-5 sm:p-7 flex flex-col justify-center gap-4">
          <div className="space-y-1 text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#b4cd02]/15 border border-[#b4cd02]/35 text-[#d8f347] text-[10px] font-bold uppercase tracking-wider">
              <LucideSparkles size={11} /> Nuevo compañero
            </div>
            <h1 className="pet-font-display font-bold text-2xl sm:text-3xl text-white tracking-tight leading-tight">
              Adoptá tu Blob Saltano
            </h1>
            <p className="text-xs sm:text-sm text-white/60">
              Elegí su estilo inicial, ponele nombre y empezá tu racha diaria.
            </p>
          </div>

          {/* Body Color Picker */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-white/55 block">
              Color del Blob · <span className="text-white">{bodyPreset.name}</span>
            </label>
            <div className="flex gap-2.5 flex-wrap">
              {BLOB_BODY_PRESETS.map((preset) => {
                const active = preset.id === bodyPreset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setBodyPreset(preset);
                      triggerSurprised();
                    }}
                    className={`w-9 h-9 rounded-full transition-transform ${
                      active
                        ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#17132a]'
                        : 'opacity-75 hover:opacity-100 hover:scale-105'
                    }`}
                    style={{ backgroundColor: preset.color }}
                    title={preset.name}
                    aria-label={preset.name}
                  />
                );
              })}
            </div>
          </div>

          {/* Headphone Color Picker */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-white/55 block">
              Auriculares · <span className="text-white">{hpPreset.name}</span>
            </label>
            <div className="flex gap-2 flex-wrap">
              {BLOB_HEADPHONE_PRESETS.map((preset) => {
                const active = preset.id === hpPreset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setHpPreset(preset);
                      triggerSurprised();
                    }}
                    className={`w-8 h-8 rounded-xl transition-transform border border-white/20 ${
                      active
                        ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#17132a]'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: preset.color }}
                    title={preset.name}
                    aria-label={preset.name}
                  />
                );
              })}
            </div>
          </div>

          {/* Name Input */}
          <div className="space-y-1">
            <label htmlFor="pet-name-input" className="text-[11px] font-bold uppercase tracking-wider text-white/55">
              Nombre
            </label>
            <div className="flex gap-2">
              <input
                id="pet-name-input"
                type="text"
                maxLength={50}
                value={name}
                onInput={(e) => setName((e.target as HTMLInputElement).value)}
                placeholder="Ej: Saltito"
                disabled={isAdopting}
                className="flex-1 bg-white/6 border border-white/15 rounded-2xl px-4 py-2.5 text-white placeholder-white/35 font-semibold focus:outline-none focus:ring-2 focus:ring-[#9146ff]"
              />
              <button
                type="button"
                onClick={handleRandomName}
                disabled={isAdopting}
                className="pet-btn-tactile px-3.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center"
                title="Nombre aleatorio"
                aria-label="Generar nombre aleatorio"
              >
                <LucideDices size={20} />
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isAdopting || !name.trim()}
            className="pet-btn-tactile w-full py-3.5 rounded-2xl bg-[#b4cd02] text-[#101a02] pet-font-display font-bold text-lg shadow-[0_5px_0_#7e9100] disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-1"
          >
            {isAdopting ? (
              <>
                <LucideLoader2 size={20} className="animate-spin" />
                Adoptando…
              </>
            ) : (
              '¡Adoptar a mi Blob!'
            )}
          </button>

          <div className="grid grid-cols-3 gap-1.5 md:hidden pt-1 text-center text-[10px] font-semibold text-white/60">
            <div className="rounded-xl bg-white/5 py-1.5 px-1">🔥 Racha</div>
            <div className="rounded-xl bg-white/5 py-1.5 px-1">🎮 3 Juegos</div>
            <div className="rounded-xl bg-white/5 py-1.5 px-1">🪙 Coins</div>
          </div>
        </form>
      </div>
    </div>
  );
}
