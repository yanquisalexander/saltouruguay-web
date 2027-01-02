import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { DiscordSDK } from '@discord/embedded-app-sdk';
import { LucideLoader2 } from 'lucide-preact';
import '../pet/pet-game.css';

interface DiscordActivityBootstrapProps {
  clientId?: string;
  siteUrl: string;
}

/**
 * Entrada a Mascota Saltana desde la Discord Activity:
 * 1) SDK ready + authorize (code)  2) code -> cookie de sesión (/services/discord/activity-session)
 * 3) a /comunidad/mascota — o al diálogo de Discord no vinculado si falta el linkeo.
 */
export default function DiscordActivityBootstrap({ clientId, siteUrl }: DiscordActivityBootstrapProps) {
  const [status, setStatus] = useState('Conectando con Discord…');
  const [error, setError] = useState(false);
  const sdkRef = useRef<DiscordSDK | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        if (!clientId) throw new Error('Falta DISCORD_CLIENT_ID en el servidor.');

        const sdk = new DiscordSDK(clientId);
        sdkRef.current = sdk;
        await sdk.ready();

        setStatus('Autorizando tu cuenta de Discord…');
        const { code } = await sdk.commands.authorize({
          client_id: clientId,
          response_type: 'code',
          scope: ['identify'],
        });

        setStatus('Vinculando con tu Blob Saltano…');
        const sessionRes = await fetch('/services/discord/activity-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        });
        const sessionData = await sessionRes.json().catch(() => ({}));
        if (!sessionRes.ok) {
          if (sessionData?.error === 'discord_account_not_linked') {
            if (!cancelled) window.location.href = '/services/discord/no-vinculado';
            return;
          }
          throw new Error(`activity-session respondió ${sessionRes.status}: ${sessionData?.error ?? 'error'}`);
        }

        if (!cancelled) window.location.href = '/comunidad/mascota';
      } catch (e) {
        console.error('[DiscordActivityBootstrap]', e);
        if (!cancelled) setError(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  const openExternal = async (path: string) => {
    const url = `${siteUrl}${path}`;
    try {
      await sdkRef.current?.commands.openExternalLink({ url });
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="pet-game-shell flex min-h-dvh w-full flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="text-5xl leading-none" aria-hidden="true">
        🐾
      </div>
      <h1 className="pet-font-display text-2xl font-bold text-white">Mascota Saltana</h1>

      {!error ? (
        <>
          <LucideLoader2 className="animate-spin text-[#b4cd02]" size={36} />
          <p className="text-sm text-white/70">{status}</p>
        </>
      ) : (
        <>
          <p className="max-w-sm text-sm text-white/75">
            No pudimos entrar desde Discord. Probá cerrando y abriendo la actividad de nuevo, o entrá directo desde
            el navegador.
          </p>
          <button
            type="button"
            onClick={() => openExternal('/comunidad/mascota')}
            className="pet-btn-tactile pet-font-display rounded-2xl bg-[#b4cd02] px-5 py-3 text-sm font-bold text-[#101a02] shadow-[0_5px_0_#7e9100]"
          >
            Abrir en el navegador
          </button>
        </>
      )}
    </div>
  );
}
