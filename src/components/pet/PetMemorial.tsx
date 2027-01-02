import { h } from 'preact';
import { LucideHeart } from 'lucide-preact';
import PetBlobLottie from './PetBlobLottie';
import type { PetData } from './types';

interface PetMemorialProps {
  pet: PetData;
  onAdoptNew: () => void;
  adopting: boolean;
}

function formatDate(value: string | Date | null): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(value));
}

/**
 * Memorial cuando la mascota fallece ("pasó a mejor vida").
 * El botón reutiliza la despedida (buryPet): borra el memorial y abre la adopción.
 */
export default function PetMemorial({ pet, onAdoptNew, adopting }: PetMemorialProps) {
  const daysTogether = pet.diedAt
    ? Math.max(
        0,
        Math.floor((new Date(pet.diedAt).getTime() - new Date(pet.createdAt).getTime()) / 86_400_000)
      )
    : 0;

  return (
    <div className="pet-game-shell min-h-dvh w-full overflow-y-auto flex items-center justify-center px-3 py-8 relative">
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 75% 55% at 50% 38%, rgba(251, 191, 36, 0.13), transparent 72%), linear-gradient(180deg, #17122b 0%, #0d0a1a 100%)',
        }}
      />

      <div className="pet-glass relative z-10 w-full max-w-md rounded-[32px] border border-amber-200/25 px-5 py-6 sm:px-8 text-center">
        <div className="text-4xl leading-none" aria-hidden="true">
          🌈
        </div>

        <div className="mx-auto mt-2 h-36 w-36 opacity-80 saturate-50">
          <PetBlobLottie mood="siesta" appearance={pet.appearance} className="h-full w-full" />
        </div>

        <h1 className="pet-font-display mt-2 text-2xl sm:text-3xl font-bold text-white">
          {pet.name} pasó a mejor vida
        </h1>
        <p className="mt-1.5 text-sm text-white/65">
          Ahora descansa en el Arcoíris Saltano, entre mates, termas y siestas eternas.{' '}
          {pet.deathReason && pet.deathReason !== 'Pasó a mejor vida' ? pet.deathReason + '. ' : ''}
          Gracias por todo el cariño.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-white/5 border border-white/10 px-2 py-2.5">
            <div className="pet-font-display text-base font-bold text-white">N{pet.level}</div>
            <div className="text-[10px] uppercase tracking-wide text-white/45">Nivel</div>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 px-2 py-2.5">
            <div className="pet-font-display text-base font-bold text-white tabular-nums">{pet.xp}</div>
            <div className="text-[10px] uppercase tracking-wide text-white/45">XP vividos</div>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 px-2 py-2.5">
            <div className="pet-font-display text-base font-bold text-white tabular-nums">{pet.careStreak}</div>
            <div className="text-[10px] uppercase tracking-wide text-white/45">Racha</div>
          </div>
        </div>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-white/50">
          <LucideHeart size={13} className="text-rose-300/70" />
          Adoptado el {formatDate(pet.createdAt)} · Partió el {formatDate(pet.diedAt)}
          {daysTogether > 0 ? ` · ${daysTogether} día${daysTogether === 1 ? '' : 's'} juntos` : ''}
        </p>

        <button
          type="button"
          onClick={onAdoptNew}
          disabled={adopting}
          className="pet-btn-tactile pet-font-display mt-5 w-full rounded-2xl bg-[#b4cd02] px-4 py-3 text-sm font-bold text-[#101a02] shadow-[0_5px_0_#7e9100] disabled:opacity-50"
        >
          {adopting ? 'Despidiéndote…' : 'Adoptar una nueva mascota'}
        </button>
        <p className="mt-2 text-[11px] text-white/40">
          Tus SaltoCoins e inventario quedan a salvo para tu próximo Blob.
        </p>
      </div>
    </div>
  );
}
