import { h } from 'preact';
import { DiscordSDK } from '@discord/embedded-app-sdk';
import { LucideAlertTriangle, LucideLink } from 'lucide-preact';

interface DiscordNotLinkedDialogProps {
  clientId?: string;
  siteUrl: string;
}

/**
 * Diálogo "Discord no vinculado" para la Activity, con el mismo patrón visual
 * que las páginas de /auth (card centrada, ícono, título Anton, botón Discord).
 * El enlace de vinculación necesita la sesión del sitio, así que se abre en el
 * navegador externo vía SDK (openExternalLink), no dentro del iframe.
 */
export default function DiscordNotLinkedDialog({ clientId, siteUrl }: DiscordNotLinkedDialogProps) {
  // Preservar frame_id/instance_id/platform para que el reintento pueda correr el SDK.
  const retryHref = `/services/discord/mascota${typeof window !== 'undefined' ? window.location.search : ''}`;

  const openLinking = async () => {
    const url = `${siteUrl}/auth/discord`;
    try {
      if (!clientId) throw new Error('Falta DISCORD_CLIENT_ID en el servidor.');
      const sdk = new DiscordSDK(clientId);
      await Promise.race([
        sdk.ready(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Not in Discord')), 1500)),
      ]);
      await sdk.commands.openExternalLink({ url });
      return;
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <>
      <div class="fixed inset-0 -z-10 bg-[#050505]">
        <div class="absolute inset-0 bg-[url('/images/pattern-grid.svg')] opacity-[0.03]"></div>
        <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-[#5865F2]/10 blur-[120px] rounded-full pointer-events-none"></div>
      </div>

      <div class="flex items-center justify-center min-h-dvh px-4">
        <div class="w-full max-w-md p-4 animate-in fade-in zoom-in-95 duration-500">
          <div class="rounded-2xl border border-rose-400/20 bg-[#0a0a0a] p-8 text-center shadow-2xl shadow-rose-900/20">
            <div class="mx-auto mb-4 flex w-fit items-center justify-center rounded-full bg-rose-500/10 p-4">
              <LucideAlertTriangle size={40} class="text-rose-300" />
            </div>

            <h1 class="font-anton text-xl sm:text-2xl uppercase tracking-wide text-white">
              Discord no vinculado
            </h1>
            <p class="font-rubik mt-3 text-sm leading-relaxed text-white/60">
              Para entrar a tu Mascota Saltana desde Discord, primero vinculá tu cuenta de Discord con tu cuenta de
              Salto Uruguay. Es una sola vez y se hace desde el navegador.
            </p>

            <button
              type="button"
              onClick={openLinking}
              class="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#5865F2] py-3 font-rubik text-sm font-bold text-white transition-colors hover:bg-[#4752C4]"
            >
              <LucideLink size={16} />
              Vincular mi Discord
            </button>

            <a
              href={retryHref}
              class="mt-4 inline-block text-xs text-white/40 underline underline-offset-2 transition-colors hover:text-white/70"
            >
              Ya lo vinculé, intentar de nuevo
            </a>

            <p class="mt-3 text-[11px] text-white/35">
              El enlace se abre en tu navegador. Cuando termines, volvé a la actividad y entrá de nuevo.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
