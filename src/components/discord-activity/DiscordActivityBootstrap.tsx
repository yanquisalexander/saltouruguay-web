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
function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} no respondió en ${ms / 1000}s`)), ms)
    ),
  ]);
}

export default function DiscordActivityBootstrap({ clientId, siteUrl }: DiscordActivityBootstrapProps) {
  const [status, setStatus] = useState('Conectando con Discord…');
  const [error, setError] = useState(false);
  const [debugInfo, setDebugInfo] = useState<string[]>([]);
  const sdkRef = useRef<DiscordSDK | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        if (!clientId) throw new Error('Falta DISCORD_CLIENT_ID en el servidor.');

        const sdk = new DiscordSDK(clientId);
        sdkRef.current = sdk;

        // Guardar la instancia de Discord: es la sala del duelo de a dos (Pusher).
        try {
          const instanceId = new URLSearchParams(window.location.search).get('instance_id');
          if (instanceId) window.sessionStorage.setItem('sus_activity_instance', instanceId);
        } catch {}

        // El SDK manda el handshake con targetOrigin = document.referrer. Como llegamos
        // a esta página tras una navegación interna (home -> bootstrap, o el reintento
        // desde el diálogo), el referrer es nuestra propia URL proxied y el handshake
        // se descarta en silencio: ready() nunca resuelve. Si el referrer es nuestro
        // mismo origen, reenviamos el handshake con '*' (el fallback que el propio SDK
        // usa cuando no hay referrer).
        let referrerOrigin = '';
        try {
          referrerOrigin = document.referrer ? new URL(document.referrer).origin : '';
        } catch {}
        if (referrerOrigin && referrerOrigin === window.location.origin) {
          const sdkInternals = sdk as unknown as { sourceOrigin: string; handshake(): void };
          sdkInternals.sourceOrigin = '*';
          sdkInternals.handshake();
        }

        // Sin timeout, ready() espera para siempre si el handshake no tiene respuesta
        // (client_id distinto al de la activity lanzada, o la URL abierta fuera de Discord).
        await withTimeout(sdk.ready(), 8000, 'ready()');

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
            // Preservar frame_id/instance_id/platform: el reintento los necesita para el SDK.
            if (!cancelled) window.location.href = '/services/discord/no-vinculado' + window.location.search;
            return;
          }
          throw new Error(`activity-session respondió ${sessionRes.status}: ${sessionData?.error ?? 'error'}`);
        }

        if (!cancelled) window.location.href = '/comunidad/mascota';
      } catch (e) {
        console.error('[DiscordActivityBootstrap]', e);
        if (!cancelled) {
          const params = new URLSearchParams(window.location.search);
          setDebugInfo([
            e instanceof Error ? e.message : String(e),
            `client_id=${clientId ?? '(sin configurar)'}`,
            `host=${window.location.host} path=${window.location.pathname}`,
            `frame_id=${params.has('frame_id')} instance_id=${params.has('instance_id')} platform=${params.get('platform') ?? '—'}`,
          ]);
          setError(true);
        }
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
          {debugInfo.length > 0 && (
            <pre className="max-w-md whitespace-pre-wrap break-all text-left text-[11px] leading-relaxed text-white/40">
              {debugInfo.join('\n')}
            </pre>
          )}
        </>
      )}
    </div>
  );
}
