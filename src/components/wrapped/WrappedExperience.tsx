import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import gsap from "gsap";
import {
  LucideCheck,
  LucidePlay,
  LucideRotateCcw,
  LucideShare2,
  LucideSkipForward,
  LucideVolume2,
  LucideVolumeX,
} from "lucide-preact";
import {
  buildWrapped,
  type WrappedClip,
  type WrappedCut,
  type WrappedEmote,
  type WrappedSlide,
  type WrappedStats,
} from "@/lib/wrapped";

interface Props {
  username?: string | null;
  displayName?: string | null;
  avatar?: string | null;
  clips?: WrappedClip[];
  emotes?: WrappedEmote[];
  stats?: WrappedStats;
  isStreamer?: boolean;
}

const LOCAL_SEED_KEY = "wrapped:seed";

function readUrlSeed(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get("seed") || params.get("u") || params.get("user");
}

function resolveSeed(username?: string | null): string {
  const fromUrl = readUrlSeed();
  if (fromUrl) return fromUrl;
  if (username) return username;
  try {
    const stored = localStorage.getItem(LOCAL_SEED_KEY);
    if (stored) return stored;
    const fresh = Math.random().toString(36).slice(2, 10);
    localStorage.setItem(LOCAL_SEED_KEY, fresh);
    return fresh;
  } catch {
    return "invitado";
  }
}

/** Foto de perfil del usuario actual; si falta o falla la carga, iniciales. */
function ProfileAvatar(props: { cut: WrappedCut; className?: string }) {
  const { cut } = props;
  const [failed, setFailed] = useState(false);
  const src = cut.profile.avatarUrl;
  const initials =
    cut.profile.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "SU";
  const { variant } = cut;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10 font-anton uppercase text-white ${props.className ?? "h-20 w-20 text-3xl"}`}
      style={{
        boxShadow: `0 0 0 2px ${variant.accentSoft}88, 0 14px 44px -10px ${variant.glow}`,
      }}
    >
      {src && !failed ? (
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover"
          referrerPolicy="no-referrer"
          loading="eager"
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          style={{
            backgroundImage: `linear-gradient(180deg, #fff7df 0%, ${variant.accent} 40%, ${variant.accentSoft} 100%)`,
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          {initials}
        </span>
      )}
    </span>
  );
}

function AccentText(props: { cut: WrappedCut; children: preact.ComponentChildren; className?: string }) {
  const { variant } = props.cut;
  return (
    <span
      className={props.className}
      style={{
        backgroundImage: `linear-gradient(180deg, #fff7df 0%, ${variant.accent} 38%, ${variant.accentSoft} 72%, ${variant.accentDeep} 100%)`,
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        filter: `drop-shadow(0 6px 24px ${variant.glow})`,
      }}
    >
      {props.children}
    </span>
  );
}

const riseStyle = (i: number) => ({ "--i": i } as preact.JSX.CSSProperties);

/* ── Intro cinemática (estilo presentación de SaltoAwards) ── */

const CINEMATIC_SCENES = [
  { id: "logo", duration: 3000 },
  { id: "perfil", duration: 2800 },
  { id: "finale", duration: 3000 },
] as const;

const CINEMATIC_DUST = [
  { left: "12%", top: "26%", size: 3, delay: "-2s", dur: "12s", op: 0.4 },
  { left: "82%", top: "20%", size: 2, delay: "-5s", dur: "14s", op: 0.32 },
  { left: "24%", top: "68%", size: 2, delay: "-1s", dur: "11s", op: 0.35 },
  { left: "72%", top: "74%", size: 3, delay: "-6s", dur: "15s", op: 0.28 },
  { left: "48%", top: "84%", size: 2, delay: "-3s", dur: "13s", op: 0.3 },
  { left: "8%", top: "52%", size: 2, delay: "-7s", dur: "16s", op: 0.24 },
  { left: "90%", top: "48%", size: 2, delay: "-4s", dur: "12s", op: 0.3 },
  { left: "58%", top: "14%", size: 2, delay: "-8s", dur: "14s", op: 0.26 },
];

const CINEMATIC_EMOTE_SLOTS = [
  { x: 7, y: 13, size: 13.5, rot: -12 },
  { x: 78, y: 9, size: 12, rot: 10 },
  { x: 3, y: 36, size: 11.5, rot: 8 },
  { x: 83, y: 33, size: 13, rot: -8 },
  { x: 6, y: 59, size: 12, rot: -6 },
  { x: 80, y: 57, size: 12.5, rot: 12 },
  { x: 17, y: 76, size: 13, rot: -10 },
  { x: 58, y: 80, size: 11.5, rot: 9 },
  { x: 37, y: 7, size: 10, rot: 5 },
  { x: 67, y: 22, size: 8.5, rot: -5 },
];

function WrappedCinematicIntro(props: {
  cut: WrappedCut;
  leaving: boolean;
  musicOn: boolean;
  musicReady: boolean;
  onToggleMusic: () => void;
  onFinish: () => void;
}) {
  const { cut, leaving, musicOn, musicReady, onToggleMusic, onFinish } = props;
  const { variant, year } = cut;
  const [scene, setScene] = useState(0);

  const introSlide = cut.slides.find((s) => s.kind === "intro");
  const kicker = introSlide && introSlide.kind === "intro" ? introSlide.kicker : "Esto fue";
  const line = introSlide && introSlide.kind === "intro" ? introSlide.line : "Lo mejor de la comunidad, en un solo paseo.";

  useEffect(() => {
    if (leaving) return;
    const current = CINEMATIC_SCENES[scene];
    if (!current) {
      onFinish();
      return;
    }
    const t = window.setTimeout(() => {
      if (scene >= CINEMATIC_SCENES.length - 1) onFinish();
      else setScene(scene + 1);
    }, current.duration);
    return () => window.clearTimeout(t);
  }, [scene, leaving, onFinish]);

  const emoteDeck = cut.emotes.slice(0, CINEMATIC_EMOTE_SLOTS.length);

  return (
    <div
      className={`absolute inset-0 z-[60] flex flex-col overflow-hidden bg-[#05030a] transition-opacity duration-500 ease-[var(--ease-out-expo)] [container-type:inline-size] ${leaving ? "pointer-events-none opacity-0" : "opacity-100"}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Presentación de Salto Wrapped ${year}`}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Escenario cinematográfico */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 18%, ${variant.glow} 0%, transparent 52%), radial-gradient(circle at 50% 112%, ${variant.accentDeep}66 0%, transparent 58%), #05030a`,
          }}
        />
        <div
          className="wr-cine-halo absolute left-1/2 top-[38%] h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{ background: `radial-gradient(circle, ${variant.glow} 0%, transparent 68%)` }}
        />
        {CINEMATIC_DUST.map((p, i) => (
          <span
            key={i}
            className="wr-dust"
            style={
              {
                left: p.left,
                top: p.top,
                width: p.size,
                height: p.size,
                animationDelay: p.delay,
                animationDuration: p.dur,
                "--dust-op": p.op,
              } as preact.JSX.CSSProperties
            }
          />
        ))}
        <div className="sw-film-grain wr-grain absolute opacity-[0.12] mix-blend-overlay" />
      </div>

      {/* Barra superior: marca + música + saltar */}
      <div className="relative z-20 flex h-12 shrink-0 items-center justify-between border-b border-white/[0.06] bg-black/90 px-4">
        <div className="flex items-center gap-2">
          <img src="/images/logo_salto.webp" alt="" className="h-5 w-auto object-contain" />
          <span
            className="font-rubik text-[10px] font-semibold uppercase tracking-[0.18em]"
            style={{ color: variant.accent }}
          >
            SaltoWrapped {year}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {musicReady && (
            <button
              type="button"
              onClick={onToggleMusic}
              aria-label={musicOn ? "Silenciar música" : "Activar música"}
              className="spring-press inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              {musicOn ? <LucideVolume2 size={16} /> : <LucideVolumeX size={16} />}
            </button>
          )}
          {/* Botón de saltar eliminado a pedido: la intro se completa sola. */}
        </div>
      </div>

      {/* Escena activa */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-5 text-center">
        {scene === 0 && (
          <div key="logo" className="wr-cine-in flex w-full flex-col items-center">
            <p className="font-rubik text-[11px] font-semibold uppercase tracking-[0.3em] text-white/60">
              {kicker}
            </p>
            <div className="relative my-6 flex items-center justify-center">
              <span
                className="wr-cine-ring pointer-events-none absolute h-[170px] w-[170px] rounded-full border"
                style={{ borderColor: `${variant.accentSoft}55` }}
                aria-hidden="true"
              />
              <span
                className="wr-cine-ring pointer-events-none absolute h-[170px] w-[170px] rounded-full border [animation-delay:1.1s]"
                style={{ borderColor: `${variant.accentSoft}33` }}
                aria-hidden="true"
              />
              <span
                className="wr-cine-halo pointer-events-none absolute h-[150px] w-[150px] rounded-full blur-2xl"
                style={{ background: `radial-gradient(circle, ${variant.glow} 0%, transparent 70%)` }}
                aria-hidden="true"
              />
              <img
                src="/images/logo_salto.webp"
                alt="SaltoUruguayServer"
                className="wr-float relative h-[clamp(104px,32cqw,150px)] w-auto object-contain"
                style={{ filter: `drop-shadow(0 0 26px ${variant.glow}) drop-shadow(0 14px 28px rgba(0,0,0,0.55))` }}
              />
            </div>
            <h1 className="font-anton uppercase leading-[0.92]">
              <span className="block text-[17cqw] text-white">
                Salto<span style={{ color: variant.accentSoft }}>Wrapped</span>
              </span>
              <AccentText cut={cut} className="block text-[24cqw]">
                {year}
              </AccentText>
            </h1>
          </div>
        )}

        {scene === 1 && (
          <div key="perfil" className="wr-cine-in flex w-full flex-col items-center">
            <div className="relative mb-5">
              <span
                className="wr-cine-ring pointer-events-none absolute -inset-4 rounded-full border"
                style={{ borderColor: `${variant.accentSoft}55` }}
                aria-hidden="true"
              />
              <ProfileAvatar cut={cut} className="relative h-[29cqw] w-[29cqw] text-[10.5cqw]" />
            </div>
            <p className="font-rubik text-[11px] font-semibold uppercase tracking-[0.3em] text-white/55">Para</p>
            <h2 className="mt-2 text-balance font-anton text-[11.5cqw] uppercase leading-[0.98] text-white">
              <AccentText cut={cut}>{cut.profile.name}</AccentText>
            </h2>
            {cut.profile.handle && (
              <p
                className="mt-1.5 font-rubik text-[11px] font-semibold uppercase tracking-[0.22em]"
                style={{ color: variant.accentSoft }}
              >
                @{cut.profile.handle}
              </p>
            )}
            <p className="mt-5 max-w-[26ch] font-rubik text-sm leading-relaxed text-white/65">{line}</p>
          </div>
        )}

        {scene === 2 && (
          <div key="finale" className="wr-cine-in relative flex h-full w-full items-center justify-center">
            {emoteDeck.length > 0
              ? emoteDeck.map((emote, i) => {
                  const slot = CINEMATIC_EMOTE_SLOTS[i % CINEMATIC_EMOTE_SLOTS.length];
                  return (
                    <img
                      key={`${emote.name}-${i}`}
                      src={emote.url}
                      alt=""
                      className="wr-emote-pop pointer-events-none absolute select-none object-contain drop-shadow-[0_8px_18px_rgba(0,0,0,0.45)]"
                      style={
                        {
                          left: `${slot.x}%`,
                          top: `${slot.y}%`,
                          width: `${slot.size}%`,
                          "--rot": `${slot.rot}deg`,
                          "--i": i,
                        } as preact.JSX.CSSProperties
                      }
                    />
                  );
                })
              : CINEMATIC_EMOTE_SLOTS.slice(0, 6).map((slot, i) => (
                  <span
                    key={i}
                    className="wr-emote-pop pointer-events-none absolute rounded-full"
                    style={
                      {
                        left: `${slot.x}%`,
                        top: `${slot.y}%`,
                        width: `${slot.size * 0.45}%`,
                        aspectRatio: "1",
                        background: i % 2 === 0 ? variant.accentSoft : variant.accent,
                        "--rot": `${slot.rot}deg`,
                        "--i": i,
                      } as preact.JSX.CSSProperties
                    }
                  />
                ))}
            <div className="relative z-10 px-3">
              <p className="font-rubik text-[11px] font-semibold uppercase tracking-[0.3em] text-white/55">
                Un año entero en pantalla
              </p>
              <h2 className="mt-3 text-balance font-anton text-[13cqw] uppercase leading-[0.94] text-white">
                ¡Que empiece
                <br />
                <AccentText cut={cut}>el Wrapped!</AccentText>
              </h2>
            </div>
          </div>
        )}
      </main>

      {/* Barra inferior: progreso de escenas */}
      <div className="relative z-20 flex h-12 shrink-0 items-center justify-center border-t border-white/[0.06] bg-black/90 px-5">
        <div className="flex w-full max-w-[300px] items-center gap-1.5">
          {CINEMATIC_SCENES.map((s, idx) => (
            <span key={s.id} className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/15">
              {idx < scene && (
                <span className="absolute inset-0 rounded-full" style={{ background: variant.accentSoft }} />
              )}
              {idx === scene && !leaving && (
                <span
                  key={`${s.id}-${scene}`}
                  className="wr-progress-fill absolute inset-0 rounded-full"
                  style={{
                    background: `linear-gradient(90deg, ${variant.accentDeep}, ${variant.accentSoft}, ${variant.accent})`,
                    animationDuration: `${s.duration}ms`,
                  }}
                />
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Reproductor propio para clips con MP4: intenta autoplay CON sonido
 * (la experiencia ya arrancó con un tap). Si el navegador lo bloquea,
 * baja a silenciado y muestra el botón para activar el sonido.
 */
function ClipPlayer(props: {
  clip: WrappedClip;
  active: boolean;
  paused: boolean;
  onDuration?: (ms: number) => void;
  onEnded?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [needsUnmute, setNeedsUnmute] = useState(false);
  // Portrait llena el 9:16; landscape se muestra completo (sin crop)
  const [fit, setFit] = useState<"cover" | "contain">("contain");
  const { clip, active, paused, onDuration, onEnded } = props;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !active) return;
    if (paused) {
      video.pause();
      return;
    }
    if (!video.paused && !video.ended) return;
    video.muted = false;
    video.play().catch(() => {
      video.muted = true;
      setNeedsUnmute(true);
      video.play().catch(() => { /* el poster queda visible */ });
    });
  }, [active, paused, clip.videoUrl]);

  if (!clip.videoUrl) return null;

  return (
    <>
      <video
        ref={videoRef}
        src={clip.videoUrl}
        poster={clip.thumbnailUrl || undefined}
        autoPlay={active}
        playsInline
        preload={active ? "auto" : "metadata"}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget as HTMLVideoElement;
          if (v.videoHeight > v.videoWidth) setFit("cover");
          if (Number.isFinite(v.duration) && v.duration > 0) {
            onDuration?.(Math.round(v.duration * 1000));
          }
        }}
        onEnded={() => onEnded?.()}
        className={`h-full w-full bg-black ${fit === "cover" ? "object-cover" : "object-contain"}`}
        aria-label={clip.title || "Clip de Twitch"}
      />
      {needsUnmute && (
        <button
          type="button"
          onClick={() => {
            const video = videoRef.current;
            if (!video) return;
            video.muted = false;
            video.play().catch(() => { video.muted = true; });
            setNeedsUnmute(video.muted);
          }}
          className="spring-press absolute right-5 top-24 z-20 inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/55 px-3.5 py-2 font-rubik text-[11px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur-md"
        >
          <LucideVolumeX size={14} />
          Sonido
        </button>
      )}
    </>
  );
}

function SlideContent(props: {
  cut: WrappedCut;
  slide: WrappedSlide;
  active: boolean;
  paused?: boolean;
  onStart?: () => void;
  onClipDuration?: (ms: number) => void;
  onClipEnded?: () => void;
}) {
  const { cut, slide, active, paused = false, onStart, onClipDuration, onClipEnded } = props;
  const { variant, year } = cut;

  if (slide.kind === "intro") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
        <div
          className="sw-glow-breathe pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{ background: `radial-gradient(circle, ${variant.glow} 0%, transparent 68%)` }}
        />
        {/* Perfil actual: foto, nombre y @usuario (seed estable) */}
        <div className="wr-rise relative flex flex-col items-center" style={riseStyle(0)}>
          <ProfileAvatar cut={cut} className="h-[21cqw] w-[21cqw] text-[8cqw]" />
          <p className="mt-3 max-w-[24ch] truncate font-rubik text-sm font-bold text-white">
            {cut.profile.name}
          </p>
          {cut.profile.handle && (
            <p
              className="mt-0.5 font-rubik text-[11px] font-semibold uppercase tracking-[0.22em]"
              style={{ color: variant.accentSoft }}
            >
              @{cut.profile.handle}
            </p>
          )}
        </div>
        {cut.emotes.length > 0 && (
          <div className="wr-rise relative mt-4 flex items-center justify-center gap-2" style={riseStyle(1)}>
            {cut.emotes.slice(0, 4).map((emote, i) => (
              <img
                key={`${emote.name}-${i}`}
                src={emote.url}
                alt={emote.name}
                title={emote.name}
                className="h-8 w-8 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                loading="eager"
              />
            ))}
          </div>
        )}
        <p className="wr-rise relative mt-4 font-rubik text-[11px] font-semibold uppercase tracking-[0.3em] text-white/60" style={riseStyle(2)}>
          {slide.kicker}
        </p>
        <h1 className="wr-rise relative mt-3 font-anton uppercase leading-[0.92]" style={riseStyle(3)}>
          <span className="block text-[17cqw] text-white">
            Salto<span style={{ color: variant.accentSoft }}>Wrapped</span>
          </span>
          <AccentText cut={cut} className="block text-[24cqw]">{year}</AccentText>
        </h1>
        <p className="wr-rise relative mt-4 max-w-[26ch] font-rubik text-sm leading-relaxed text-white/65" style={riseStyle(4)}>
          {slide.line}
        </p>
        {onStart ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onStart();
            }}
            className="wr-rise spring-press absolute bottom-[13%] inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-rubik text-xs font-bold uppercase tracking-[0.16em] text-[#140f04]"
            style={{
              ...riseStyle(5),
              background: `linear-gradient(135deg, ${variant.accent} 0%, ${variant.accentSoft} 55%, ${variant.accentDeep} 100%)`,
              boxShadow: `0 14px 36px -12px ${variant.glow}`,
            }}
          >
            <LucidePlay size={14} className="fill-current" />
            Iniciar experiencia
          </button>
        ) : (
          <span
            className="wr-rise absolute bottom-[16%] h-2 w-2 animate-pulse rounded-full"
            style={{ ...riseStyle(5), background: variant.accentSoft }}
            aria-hidden="true"
          />
        )}
      </div>
    );
  }

  if (slide.kind === "clip") {
    const { clip } = slide;
    const parent = window.location.hostname || "localhost";
    return (
      <div className="absolute inset-0">
        <div className="absolute inset-0 overflow-hidden bg-black">
          {clip.videoUrl ? (
            /* MP4 directo: autoplay propio, con sonido si el navegador lo permite */
            <ClipPlayer clip={clip} active={active} paused={paused} onDuration={onClipDuration} onEnded={onClipEnded} />
          ) : active ? (
            /* Fallback: embed 16:9 completo, centrado y SIN crop */
            <div className="absolute inset-x-0 top-1/2 aspect-video w-full -translate-y-1/2">
              <iframe
                src={`https://clips.twitch.tv/embed?clip=${encodeURIComponent(clip.slug)}&parent=${encodeURIComponent(parent)}&autoplay=true`}
                title={clip.title || "Clip de Twitch"}
                className="h-full w-full"
                allow="autoplay; fullscreen"
                allowFullScreen
              />
            </div>
          ) : clip.thumbnailUrl ? (
            <img src={clip.thumbnailUrl} alt="" className="h-full w-full object-cover" />
          ) : null}
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/40 to-transparent px-8 pb-24 pt-28">
          <p
            className="wr-rise flex items-center gap-2 font-rubik text-[11px] font-semibold uppercase tracking-[0.3em]"
            style={{ ...riseStyle(0), color: variant.accentSoft }}
          >
            {slide.emote && (
              <img
                src={slide.emote.url}
                alt=""
                className="h-6 w-6 shrink-0 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                loading="eager"
              />
            )}
            <span>{slide.caption}</span>
          </p>
          {clip.title && (
            <p className="wr-rise mt-2 line-clamp-2 font-anton text-3xl uppercase leading-tight text-white" style={riseStyle(1)}>
              {clip.title}
            </p>
          )}
          {clip.creatorName && (
            <p className="wr-rise mt-1 font-rubik text-sm text-white/65" style={riseStyle(2)}>
              por {clip.creatorName}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (slide.kind === "moments") {
    return (
      <div className="absolute inset-0 flex flex-col justify-center px-8 py-24">
        <p className="wr-rise font-rubik text-[11px] font-semibold uppercase tracking-[0.3em] text-white/55" style={riseStyle(0)}>
          {year} · {slide.kicker}
        </p>
        <h2 className="wr-rise mt-3 font-anton text-5xl uppercase leading-[1.02] text-white" style={riseStyle(1)}>
          Los<br /><AccentText cut={cut}>momentos</AccentText>
        </h2>
        <ul className="mt-9 space-y-5">
          {slide.items.map((item, i) => (
            <li key={`${item.title}-${i}`} className="wr-rise border-l-2 pl-4" style={{ ...riseStyle(i + 2), borderColor: variant.accentSoft }}>
              <p className="line-clamp-2 font-anton text-xl uppercase leading-tight text-white">{item.title}</p>
              <p className="mt-0.5 font-rubik text-xs text-white/55">{item.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (slide.kind === "persona") {
    const e = slide.emote ? 1 : 0;
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center px-8 py-24 text-center">
        <div
          className="sw-glow-breathe pointer-events-none absolute left-1/2 top-1/2 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{ background: `radial-gradient(circle, ${variant.glow} 0%, transparent 68%)` }}
        />
        <div className="wr-rise relative flex items-center gap-2.5" style={riseStyle(0)}>
          <ProfileAvatar cut={cut} className="h-9 w-9 text-base" />
          <span className="max-w-[18ch] truncate font-rubik text-xs font-bold text-white/80">
            {cut.profile.name}
          </span>
        </div>
        {slide.emote && (
          <img
            src={slide.emote.url}
            alt=""
            className="wr-rise relative mt-4 h-[17cqw] w-[17cqw] object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
            style={riseStyle(1)}
            loading="eager"
          />
        )}
        <p
          className={`wr-rise relative ${slide.emote ? "mt-4" : "mt-6"} font-rubik text-[11px] font-semibold uppercase tracking-[0.3em] text-white/55`}
          style={riseStyle(1 + e)}
        >
          {slide.kicker}
        </p>
        <h2
          className="wr-rise relative mt-4 text-balance font-anton text-[12.5cqw] uppercase leading-[0.98] text-white"
          style={riseStyle(2 + e)}
        >
          <AccentText cut={cut}>{slide.title}</AccentText>
        </h2>
        <p
          className="wr-rise relative mt-5 max-w-[28ch] font-rubik text-sm leading-relaxed text-white/65"
          style={riseStyle(3 + e)}
        >
          {slide.line}
        </p>
      </div>
    );
  }

  if (slide.kind === "stats") {
    const EVENT_LABELS: Record<string, string> = {
      "channel.follow": "Seguiste al canal",
      "channel.subscribe": "Te suscribiste",
      "channel.subscription": "Te suscribiste",
      "channel.subscription.message": "Resubscripciones",
      "channel.chat.notification": "Suscripciones (chat)",
      "channel.subscription.end": "Suscripciones finalizadas",
      "channel.cheer": "Cheers enviados",
      "channel.raid": "Raids organizadas",
      "channel.chat.message": "Mensajes en chat",
      "channel.channel_points_custom_reward_redemption.add": "Canjeos de puntos",
    };
    const statItems: { label: string; value: number }[] = [];

    // ── Métricas del streamer (agregados del canal, no su actividad personal) ──
    if (cut.profile.isStreamer) {
      const c = slide.stats.channel;
      if (c) {
        if (c.newFollowers !== null && c.newFollowers > 0) {
          statItems.push({ label: "Seguidores nuevos del año", value: c.newFollowers });
        }
        if (c.totalFollowers !== null && c.totalFollowers > 0) {
          statItems.push({ label: "Seguidores totales", value: c.totalFollowers });
        }
        if (c.newSubs !== null && c.newSubs > 0) {
          statItems.push({ label: "Nuevas suscripciones", value: c.newSubs });
        }
        if (c.resubs !== null && c.resubs > 0) {
          statItems.push({ label: "Resubs del año", value: c.resubs });
        }
        if (c.giftedSubs !== null && c.giftedSubs > 0) {
          statItems.push({ label: "Subs regaladas", value: c.giftedSubs });
        }
        if (c.bitsReceived !== null && c.bitsReceived > 0) {
          statItems.push({ label: "Bits recibidos", value: c.bitsReceived });
        }
        if (c.cheers !== null && c.cheers > 0) {
          statItems.push({ label: "Cheers recibidos", value: c.cheers });
        }
        if (c.raids !== null && c.raids > 0) {
          statItems.push({ label: "Raids recibidos", value: c.raids });
        }
        if (c.streams !== null && c.streams > 0) {
          statItems.push({ label: "Directos en el año", value: c.streams });
        }
        if (c.streamHours !== null && c.streamHours > 0) {
          statItems.push({ label: "Horas en vivo", value: c.streamHours });
        }
        if (c.hypeTrains !== null && c.hypeTrains > 0) {
          statItems.push({ label: "Hype trains", value: c.hypeTrains });
        }
        if (c.polls !== null && c.polls > 0) {
          statItems.push({ label: "Encuestas", value: c.polls });
        }
        if (c.predictions !== null && c.predictions > 0) {
          statItems.push({ label: "Predicciones", value: c.predictions });
        }
        if (c.goalsAchieved !== null && c.goalsAchieved > 0) {
          statItems.push({ label: "Metas alcanzadas", value: c.goalsAchieved });
        }
        if (c.pointRedemptions !== null && c.pointRedemptions > 0) {
          statItems.push({ label: "Canjeos de puntos", value: c.pointRedemptions });
        }
        if (c.raidViewers !== null && c.raidViewers > 0) {
          statItems.push({ label: "Espectadores vía raids", value: c.raidViewers });
        }
        if (c.hypeTrainMaxLevel !== null && c.hypeTrainMaxLevel > 0) {
          statItems.push({ label: "Nivel máx. de hype train", value: c.hypeTrainMaxLevel });
        }
      }
      // Fallback por si no llegaron los agregados: eventos propios guardados.
      if (statItems.length === 0) {
        const events = slide.stats.eventsByType;
        const follows = events["channel.follow"] ?? 0;
        const subs = (events["channel.subscribe"] ?? 0) + (events["channel.subscription.message"] ?? 0);
        if (follows > 0) statItems.push({ label: "Seguidores nuevos del año", value: follows });
        if (subs > 0) statItems.push({ label: "Nuevas suscripciones del año", value: subs });
      }
      if (slide.stats.totalChannelMessages !== null) {
        statItems.push({ label: "Mensajes del canal", value: slide.stats.totalChannelMessages });
      }
      if (slide.stats.uniqueChatters !== null) {
        statItems.push({ label: "Chatters únicos del canal", value: slide.stats.uniqueChatters });
      }
    } else {
      // ── Métricas del espectador ──
      if (slide.stats.chatMessages !== null) {
        statItems.push({ label: "Tus mensajes en chat", value: slide.stats.chatMessages });
      }
      if (slide.stats.subMonths !== null && slide.stats.subMonths > 0) {
        statItems.push({ label: "Meses suscrito", value: slide.stats.subMonths });
      }
      if (slide.stats.bits !== null && slide.stats.bits > 0) {
        statItems.push({ label: "Bits enviados", value: slide.stats.bits });
      }
      for (const [type, count] of Object.entries(slide.stats.eventsByType)) {
        // Solo tipos con etiqueta conocida: nada de strings crudos de EventSub
        // (user.authorization.revoke, user.update, etc.) en la pantalla del usuario.
        const label = EVENT_LABELS[type];
        if (count > 0 && label) {
          statItems.push({ label, value: count });
        }
      }
    }

    return (
      <div className="absolute inset-0 flex flex-col justify-center px-8 py-24">
        <div
          className="sw-glow-breathe pointer-events-none absolute left-1/2 top-1/2 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{ background: `radial-gradient(circle, ${variant.glow} 0%, transparent 68%)` }}
        />
        <p className="wr-rise font-rubik text-[11px] font-semibold uppercase tracking-[0.3em] text-white/55" style={riseStyle(0)}>
          {year} · {slide.kicker}
        </p>
        <h2 className="wr-rise mt-3 font-anton text-5xl uppercase leading-[1.02] text-white" style={riseStyle(1)}>
          <AccentText cut={cut}>{slide.title}</AccentText>
        </h2>
        <div className="mt-8 grid grid-cols-2 gap-3">
          {statItems.slice(0, 8).map((item, i) => (
            <div
              key={`${item.label}-${i}`}
              className="wr-rise rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left backdrop-blur-sm"
              style={{ ...riseStyle(i + 2), borderColor: `${variant.accentSoft}33` }}
            >
              <p className="font-anton text-2xl uppercase leading-none text-white">
                {item.value.toLocaleString("es-UY")}
              </p>
              <p className="mt-1 font-rubik text-[10px] font-semibold uppercase tracking-[0.12em] text-white/55">
                {item.label}
              </p>
            </div>
          ))}
        </div>
        <p className="wr-rise mt-6 max-w-[28ch] font-rubik text-sm leading-relaxed text-white/65" style={riseStyle(8)}>
          {slide.line}
        </p>
        {slide.emote && (
          <img
            src={slide.emote.url}
            alt=""
            className="wr-rise absolute right-6 top-24 h-12 w-12 object-contain opacity-80 drop-shadow-[0_6px_14px_rgba(0,0,0,0.4)]"
            style={riseStyle(0)}
            loading="eager"
          />
        )}
      </div>
    );
  }

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center px-8 py-24 text-center">
      <div className="wr-rise flex flex-col items-center" style={riseStyle(0)}>
        <ProfileAvatar cut={cut} className="h-16 w-16 text-2xl" />
        <p className="mt-2.5 max-w-[22ch] truncate font-rubik text-xs font-bold text-white/85">
          {cut.profile.name}
        </p>
      </div>
      <h2 className="wr-rise mt-4 font-anton text-6xl uppercase leading-[0.95] text-white" style={riseStyle(1)}>
        Fin de la<br /><AccentText cut={cut}>función</AccentText>
      </h2>
      <p className="wr-rise mt-4 max-w-[28ch] font-rubik text-sm leading-relaxed text-white/65" style={riseStyle(2)}>
        {slide.line}
      </p>
      <p
        className="wr-rise mt-3 max-w-[28ch] font-rubik text-[13px] font-semibold leading-relaxed"
        style={{ ...riseStyle(3), color: variant.accentSoft }}
      >
        {slide.signoff}
      </p>
      {slide.emotes.length > 0 && (
        <div className="wr-rise mt-5 flex items-center justify-center gap-2.5" style={riseStyle(4)} aria-hidden="true">
          {slide.emotes.map((emote, i) => (
            <img
              key={`${emote.name}-${i}`}
              src={emote.url}
              alt=""
              className="h-8 w-8 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.4)]"
              style={{ transform: `rotate(${(i % 2 === 0 ? -1 : 1) * (4 + i * 2)}deg)` }}
              loading="eager"
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function WrappedExperience(props: Props) {
  const [cut] = useState<WrappedCut>(() => {
    const params = new URLSearchParams(window.location.search);
    const manualClip = params.get("clip");
    const clips =
      props.clips && props.clips.length > 0
        ? props.clips
        : manualClip
          ? [{ slug: manualClip, title: "", creatorName: "", thumbnailUrl: "", url: `https://clips.twitch.tv/${manualClip}`, durationSeconds: 15 }]
          : [];
    // Perfil: sesión actual; si es invitado con ?u=/?user=, usamos ese nombre.
    const guestName = params.get("u") || params.get("user");
    return buildWrapped(
      resolveSeed(props.username),
      clips,
      {
        name: props.displayName ?? guestName,
        username: props.username ?? guestName,
        avatarUrl: props.avatar,
        isStreamer: props.isStreamer ?? false,
      },
      props.emotes ?? [],
      props.stats ?? { eventsByType: {}, chatMessages: null, totalChannelMessages: null, uniqueChatters: null, subMonths: null, bits: null, channel: null },
    );
  });
  const [view, setView] = useState<{ cur: number; prev: number | null; dir: 1 | -1 }>({
    cur: 0,
    prev: null,
    dir: 1,
  });
  const [started, setStarted] = useState(false);
  const [introActive, setIntroActive] = useState(false);
  const [introLeaving, setIntroLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [videoDurations, setVideoDurations] = useState<Record<number, number>>({});
  const [copied, setCopied] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [musicReady, setMusicReady] = useState(false);
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const pausedRef = useRef(false);
  const startedRef = useRef(false);
  const introActiveRef = useRef(false);
  const introTimerRef = useRef<number | null>(null);
  const viewRef = useRef(view);
  const cutRef = useRef(cut);
  const stageRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const { slides, variant, year } = cut;
  const slide = slides[view.cur];
  const prevSlide = view.prev !== null ? slides[view.prev] : null;
  // Duración efectiva: en clips con <video>, la real del archivo (metadata);
  // en embed, la de la API + buffer de arranque del iframe.
  const effectiveDuration =
    slide.kind === "clip"
      ? (videoDurations[view.cur] ??
        (slide.clip.videoUrl ? slide.duration : slide.duration + 1500))
      : slide.duration;

  const setPausedBoth = useCallback((v: boolean) => {
    pausedRef.current = v;
    setPaused(v);
  }, []);

  const goTo = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(next, cutRef.current.slides.length - 1));
    setView((v) => {
      if (clamped === v.cur) return v;
      const nextView = { cur: clamped, prev: v.cur, dir: (clamped > v.cur ? 1 : -1) as 1 | -1 };
      viewRef.current = nextView;
      return nextView;
    });
    setProgress(0);
  }, []);

  /* Gate → intro cinemática → slides. El tap/click habilita el audio. */
  const startExperience = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    introActiveRef.current = true;
    setStarted(true);
    setIntroActive(true);
    setIntroLeaving(false);
  }, []);

  const finishIntro = useCallback(() => {
    if (!introActiveRef.current) return;
    introActiveRef.current = false;
    setIntroLeaving(true);
    const firstContent = cutRef.current.slides.findIndex((s) => s.kind !== "intro");
    goTo(firstContent > 0 ? firstContent : 0);
    if (introTimerRef.current !== null) window.clearTimeout(introTimerRef.current);
    introTimerRef.current = window.setTimeout(() => {
      introTimerRef.current = null;
      setIntroActive(false);
      setIntroLeaving(false);
    }, 580);
  }, [goTo]);

  const next = useCallback(() => {
    if (!startedRef.current) {
      startExperience();
      return;
    }
    if (introActiveRef.current) {
      finishIntro();
      return;
    }
    goTo(viewRef.current.cur + 1);
  }, [goTo, startExperience, finishIntro]);

  const prev = useCallback(() => {
    if (!startedRef.current || introActiveRef.current) return;
    goTo(viewRef.current.cur - 1);
  }, [goTo]);

  const restart = useCallback(() => {
    if (introTimerRef.current !== null) {
      window.clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
    startedRef.current = false;
    introActiveRef.current = false;
    setStarted(false);
    setIntroActive(false);
    setIntroLeaving(false);
    setPausedBoth(false);
    goTo(0);
  }, [goTo, setPausedBoth]);

  const handleClipDuration = useCallback(
    (slideIndex: number) => (ms: number) => {
      setVideoDurations((prev) => (prev[slideIndex] === ms ? prev : { ...prev, [slideIndex]: ms }));
    },
    [],
  );
  const handleActiveClipEnded = useCallback(() => {
    if (!pausedRef.current) next();
  }, [next]);

  const share = useCallback(async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Salto Wrapped ${cutRef.current.year}`, url });
        return;
      }
      throw new Error("no-share");
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch { /* sin portapapeles: la URL ya está en la barra */ }
    }
  }, []);

  /* Seguridad: si la animación de salida no termina (reduced motion), igual limpiamos el plano anterior */
  useEffect(() => {
    if (view.prev === null) return;
    const t = window.setTimeout(() => {
      setView((v) => (v.prev === null ? v : { ...v, prev: null }));
    }, 750);
    return () => window.clearTimeout(t);
  }, [view.prev, view.cur]);

  /* GSAP solo al montar: el letterbox se abre una vez, sin reaperturas por plano */
  useEffect(() => {
    if (reduced || !stageRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(".wr-letterbox-top", { scaleY: 0 }, { scaleY: 1, duration: 1.1, ease: "expo.out", transformOrigin: "top center" });
      gsap.fromTo(".wr-letterbox-bottom", { scaleY: 0 }, { scaleY: 1, duration: 1.1, ease: "expo.out", transformOrigin: "bottom center" });
    }, stageRef.current);
    return () => ctx.revert();
  }, [reduced]);

  /* Música de fondo: track fijo para todos (no depende del seed).
     Arranca con el primer tap. Si el archivo no existe, el botón de
     música se oculta. En un clip baja el volumen. */
  useEffect(() => {
    if (!started) {
      audioRef.current?.pause();
      return;
    }

    let cancelled = false;

    const ensureAudio = async (): Promise<HTMLAudioElement | null> => {
      if (audioRef.current) return audioRef.current;

      const audio = new Audio();
      audio.loop = true;
      audio.preload = "auto";
      // La música se sirve desde public/sounds (no CDN).
      audio.src = `/sounds/${cutRef.current.music.src}`;

      const ok = await new Promise<boolean>((resolve) => {
        const onOk = () => { cleanup(); resolve(true); };
        const onErr = () => { cleanup(); resolve(false); };
        const cleanup = () => {
          audio.removeEventListener("canplay", onOk);
          audio.removeEventListener("error", onErr);
        };
        audio.addEventListener("canplay", onOk, { once: true });
        audio.addEventListener("error", onErr, { once: true });
        audio.load();
      });

      if (!ok || cancelled) return null;
      audio.volume = slide.kind === "clip" ? 0.02 : 0.3;
      audioRef.current = audio;
      return audio;
    };

    (async () => {
      const audio = await ensureAudio();
      if (!audio || cancelled) return;
      setMusicReady(true);
      if (musicOn) {
        audio.volume = slide.kind === "clip" ? 0.02 : 0.3;
        audio.play().catch(() => setMusicReady(false));
      } else {
        audio.pause();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [started, musicOn, slide.kind]);

  useEffect(() => () => {
    audioRef.current?.pause();
    audioRef.current = null;
    if (introTimerRef.current !== null) window.clearTimeout(introTimerRef.current);
  }, []);

  /* Auto-avance con RAF (pausable en hold). En clips dura lo que el video. */
  useEffect(() => {
    if (!started || introActive || reduced || effectiveDuration === 0) {
      setProgress(0);
      return;
    }
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const tick = (now: number) => {
      if (!pausedRef.current) acc += now - last;
      last = now;
      if (acc >= effectiveDuration) {
        if (viewRef.current.cur < cutRef.current.slides.length - 1) goTo(viewRef.current.cur + 1);
        return;
      }
      setProgress(acc / effectiveDuration);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [view.cur, started, introActive, effectiveDuration, reduced, goTo]);

  /* Teclado: ← / → / espacio; Esc o → saltan la intro cinemática */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (introActiveRef.current) {
          e.preventDefault();
          finishIntro();
        }
        return;
      }
      if (e.key === "ArrowRight" || e.key === " " || e.key === "Enter") {
        e.preventDefault();
        next();
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, finishIntro]);

  const onPointerDown = (e: PointerEvent) => {
    pointerRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    setPausedBoth(true);
  };
  const onPointerUp = (e: PointerEvent) => {
    setPausedBoth(false);
    const start = pointerRef.current;
    pointerRef.current = null;
    if (!start || (e.target as HTMLElement).closest("button, a")) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) next(); else prev();
      return;
    }
    if (performance.now() - start.t < 300) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width;
      if (relX < 1 / 3) prev(); else next();
    }
  };
  const cancelPointer = () => {
    pointerRef.current = null;
    setPausedBoth(false);
  };

  const stageVars = {
    "--wr-a": variant.accent,
    "--wr-b": variant.accentSoft,
    "--wr-c": variant.accentDeep,
    width: "min(100vw, calc(100dvh * 9 / 16))",
    aspectRatio: "9 / 16",
  } as preact.JSX.CSSProperties;

  return (
    <div className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-[#030308] font-sans text-white">
      {/* Ambiente desktop (fuera del 9:16, como Stories en escritorio) */}
      <div className="pointer-events-none absolute inset-0 hidden overflow-hidden sm:block" aria-hidden="true">
        {cut.spotlightImage && (
          <img src={cut.spotlightImage} alt="" className="h-full w-full scale-125 object-cover opacity-25 blur-3xl" />
        )}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_20%,rgba(3,3,8,0.9)_78%)]" />
        <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 0%, ${variant.glow} 0%, transparent 55%)`, opacity: 0.5 }} />
      </div>

      {/* Stage 9:16 */}
      <div
        ref={stageRef}
        className="relative shrink-0 touch-none select-none overflow-hidden bg-[#0b0910] shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] sm:rounded-[24px] sm:ring-1 sm:ring-white/10"
        style={stageVars}
        tabIndex={0}
        role="region"
        aria-label={`Salto Wrapped ${year}. Flechas del teclado para navegar.`}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={cancelPointer}
        onPointerLeave={cancelPointer}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Fondo base continuo: hidrata el crossfade entre planos */}
        <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 0%, ${variant.accentDeep}33 0%, transparent 55%), radial-gradient(circle at 50% 115%, ${variant.glow} 0%, transparent 55%), #0b0910` }} />

        {/* Grano fijo + viñeta */}
        <div className="sw-film-grain wr-grain pointer-events-none absolute z-40 opacity-[0.13] mix-blend-overlay" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 z-40 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(0,0,0,0.5)_100%)]" aria-hidden="true" />

        {/* Letterbox (se abre una sola vez al entrar) */}
        <div className="wr-letterbox-top pointer-events-none absolute inset-x-0 top-0 z-30 h-[3.5%] bg-black" aria-hidden="true" />
        <div className="wr-letterbox-bottom pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[3.5%] bg-black" aria-hidden="true" />

        {/* Progreso + música */}
        <div className="absolute inset-x-0 top-0 z-50 px-5 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="flex items-center gap-3">
            <div className="flex flex-1 gap-1.5" aria-hidden="true">
              {slides.map((s, i) => (
                <span key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25 backdrop-blur-sm">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: i < view.cur ? "100%" : i === view.cur && started ? `${Math.round(progress * 100)}%` : "0%",
                      background: `linear-gradient(90deg, ${variant.accentDeep}, ${variant.accentSoft}, ${variant.accent})`,
                    }}
                  />
                </span>
              ))}
            </div>
            {musicReady && (
              <button
                type="button"
                onClick={() => setMusicOn((v) => !v)}
                aria-label={musicOn ? "Silenciar música" : "Activar música"}
                title={cut.music.label}
                className="spring-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white/85 backdrop-blur-md"
              >
                {musicOn ? <LucideVolume2 size={16} /> : <LucideVolumeX size={16} />}
              </button>
            )}
          </div>
        </div>

        {/* Plano saliente (crossfade) */}
        {prevSlide && (
          <div
            key={`prev-${prevSlide.id}`}
            className="wr-fade-out absolute inset-0 z-0 [container-type:inline-size]"
            style={{ "--wr-dir": view.dir } as preact.JSX.CSSProperties}
            onAnimationEnd={(e) => {
              if (e.animationName.includes("fade-out")) {
                setView((v) => (v.prev === null ? v : { ...v, prev: null }));
              }
            }}
            aria-hidden="true"
          >
            <SlideContent cut={cut} slide={prevSlide} active={false} onClipDuration={handleClipDuration(view.prev!)} />
          </div>
        )}

        {/* Plano activo */}
        <div
          key={slide.id}
          className="wr-fade-in absolute inset-0 z-10 [container-type:inline-size]"
          style={{ "--wr-dir": view.dir } as preact.JSX.CSSProperties}
        >
          <SlideContent
            cut={cut}
            slide={slide}
            active={started && !introActive}
            paused={paused}
            onStart={started ? undefined : startExperience}
            onClipDuration={handleClipDuration(view.cur)}
            onClipEnded={handleActiveClipEnded}
          />
        </div>

        {/* Cierre */}
        {slide.kind === "outro" && (
          <div className="absolute inset-x-0 bottom-0 z-50 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={share}
                className="spring-press inline-flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-3 font-rubik text-sm font-bold uppercase tracking-wider text-[#140f04]"
                style={{ background: `linear-gradient(135deg, ${variant.accent} 0%, ${variant.accentSoft} 55%, ${variant.accentDeep} 100%)`, boxShadow: `0 14px 36px -12px ${variant.glow}` }}
              >
                {copied ? <LucideCheck size={16} /> : <LucideShare2 size={16} />}
                {copied ? "¡Link copiado!" : "Compartir"}
              </button>
              <button
                type="button"
                onClick={restart}
                className="spring-press inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.08] px-4 py-3 font-rubik text-sm font-bold uppercase tracking-wider text-white backdrop-blur-md"
              >
                <LucideRotateCcw size={16} style={{ color: variant.accentSoft }} />
                Ver de nuevo
              </button>
            </div>
          </div>
        )}

        {/* Intro cinemática (logo → perfil → emotes) */}
        {introActive && (
          <WrappedCinematicIntro
            cut={cut}
            leaving={introLeaving}
            musicOn={musicOn}
            musicReady={musicReady}
            onToggleMusic={() => setMusicOn((v) => !v)}
            onFinish={finishIntro}
          />
        )}
      </div>
    </div>
  );
}
