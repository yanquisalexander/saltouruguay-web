import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import gsap from "gsap";
import {
  LucideCheck,
  LucideRotateCcw,
  LucideShare2,
  LucideVolume2,
  LucideVolumeX,
} from "lucide-preact";
import { CDN_PREFIX } from "@/consts/Sounds";
import {
  buildWrapped,
  type WrappedClip,
  type WrappedCut,
  type WrappedSlide,
} from "@/lib/wrapped";

interface Props {
  username?: string | null;
  clips?: WrappedClip[];
}

const LOCAL_SEED_KEY = "wrapped:seed";

function resolveSeed(username?: string | null): string {
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get("seed") || params.get("u") || params.get("user");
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

/**
 * Reproductor propio para clips con MP4: intenta autoplay CON sonido
 * (la experiencia ya arrancó con un tap). Si el navegador lo bloquea,
 * baja a silenciado y muestra el botón para activar el sonido.
 */
function ClipPlayer(props: { clip: WrappedClip; active: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [needsUnmute, setNeedsUnmute] = useState(false);
  const { clip, active } = props;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !active) return;
    video.muted = false;
    video.play().catch(() => {
      video.muted = true;
      setNeedsUnmute(true);
      video.play().catch(() => { /* el poster queda visible */ });
    });
  }, [active, clip.videoUrl]);

  if (!clip.videoUrl) return null;

  return (
    <>
      <video
        ref={videoRef}
        src={clip.videoUrl}
        poster={clip.thumbnailUrl || undefined}
        autoPlay={active}
        loop
        playsInline
        preload={active ? "auto" : "metadata"}
        className="h-full w-full object-cover"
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

function SlideContent(props: { cut: WrappedCut; slide: WrappedSlide; active: boolean }) {
  const { cut, slide, active } = props;
  const { variant, year } = cut;

  if (slide.kind === "intro") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
        <div
          className="sw-glow-breathe pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{ background: `radial-gradient(circle, ${variant.glow} 0%, transparent 68%)` }}
        />
        <p className="wr-rise relative font-rubik text-[11px] font-semibold uppercase tracking-[0.3em] text-white/60" style={riseStyle(0)}>
          {slide.kicker}
        </p>
        <h1 className="wr-rise relative mt-4 font-anton uppercase leading-[0.92]" style={riseStyle(1)}>
          <span className="block text-[17cqw] text-white">
            Salto<span style={{ color: variant.accentSoft }}>Wrapped</span>
          </span>
          <AccentText cut={cut} className="block text-[24cqw]">{year}</AccentText>
        </h1>
        <p className="wr-rise relative mt-5 max-w-[26ch] font-rubik text-sm leading-relaxed text-white/65" style={riseStyle(2)}>
          Lo mejor de la comunidad, en un solo paseo.
        </p>
        <span className="wr-rise absolute bottom-[16%] h-2 w-2 animate-pulse rounded-full" style={{ ...riseStyle(3), background: variant.accentSoft }} aria-hidden="true" />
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
            <ClipPlayer clip={clip} active={active} />
          ) : active ? (
            /* Fallback: embed oficial */
            <iframe
              src={`https://clips.twitch.tv/embed?clip=${encodeURIComponent(clip.slug)}&parent=${encodeURIComponent(parent)}&autoplay=true`}
              title={clip.title || "Clip de Twitch"}
              className="h-full w-full"
              allow="autoplay; fullscreen"
              allowFullScreen
            />
          ) : clip.thumbnailUrl ? (
            <img src={clip.thumbnailUrl} alt="" className="h-full w-full object-cover" />
          ) : null}
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/40 to-transparent px-8 pb-24 pt-28">
          <p className="wr-rise font-rubik text-[11px] font-semibold uppercase tracking-[0.3em]" style={{ ...riseStyle(0), color: variant.accentSoft }}>
            {slide.caption}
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
          {year} · Para el recuerdo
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

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center px-8 py-24 text-center">
      <h2 className="wr-rise font-anton text-6xl uppercase leading-[0.95] text-white" style={riseStyle(0)}>
        Fin de la<br /><AccentText cut={cut}>función</AccentText>
      </h2>
      <p className="wr-rise mt-4 max-w-[28ch] font-rubik text-sm leading-relaxed text-white/65" style={riseStyle(1)}>
        {slide.line}
      </p>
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
    return buildWrapped(resolveSeed(props.username), clips);
  });
  const [view, setView] = useState<{ cur: number; prev: number | null; dir: 1 | -1 }>({
    cur: 0,
    prev: null,
    dir: 1,
  });
  const [started, setStarted] = useState(false);
  const [, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [musicReady, setMusicReady] = useState(false);
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const pausedRef = useRef(false);
  const viewRef = useRef(view);
  const cutRef = useRef(cut);
  const stageRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const { slides, variant, year } = cut;
  const slide = slides[view.cur];
  const prevSlide = view.prev !== null ? slides[view.prev] : null;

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

  const next = useCallback(() => {
    if (!started) {
      setStarted(true);
      return;
    }
    goTo(viewRef.current.cur + 1);
  }, [goTo, started]);

  const prev = useCallback(() => {
    if (!started) return;
    goTo(viewRef.current.cur - 1);
  }, [goTo, started]);

  const restart = useCallback(() => {
    setStarted(true);
    goTo(0);
  }, [goTo]);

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

  /* Música de fondo (track nuevo según seed): arranca con el primer tap.
     Si el archivo todavía no está en el CDN, el botón se oculta solo.
     En un clip baja el volumen y al salir lo restaura (sin cortes de audio). */
  useEffect(() => {
    if (!started) return;
    if (!audioRef.current) {
      const audio = new Audio(`${CDN_PREFIX}${cutRef.current.music.src}`);
      audio.loop = true;
      audio.volume = 0.3;
      audio.preload = "auto";
      audio.addEventListener("error", () => setMusicReady(false), { once: true });
      audio.addEventListener("canplay", () => setMusicReady(true), { once: true });
      audioRef.current = audio;
    }
    const audio = audioRef.current;
    if (musicOn) {
      audio.volume = slide.kind === "clip" ? 0.06 : 0.3;
      audio.play().catch(() => setMusicReady(false));
    } else {
      audio.pause();
    }
  }, [started, musicOn, slide.kind]);

  useEffect(() => () => {
    audioRef.current?.pause();
    audioRef.current = null;
  }, []);

  /* Auto-avance con RAF (pausable en hold) */
  useEffect(() => {
    if (!started || reduced || slide.duration === 0) {
      setProgress(0);
      return;
    }
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const tick = (now: number) => {
      if (!pausedRef.current) acc += now - last;
      last = now;
      if (acc >= slide.duration) {
        if (viewRef.current.cur < cutRef.current.slides.length - 1) goTo(viewRef.current.cur + 1);
        return;
      }
      setProgress(acc / slide.duration);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [view.cur, started, slide.duration, reduced, goTo]);

  /* Teclado: ← / → / espacio */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); next(); }
      if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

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
            <SlideContent cut={cut} slide={prevSlide} active={false} />
          </div>
        )}

        {/* Plano activo */}
        <div
          key={slide.id}
          className="wr-fade-in absolute inset-0 z-10 [container-type:inline-size]"
          style={{ "--wr-dir": view.dir } as preact.JSX.CSSProperties}
        >
          <SlideContent cut={cut} slide={slide} active={started} />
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
      </div>
    </div>
  );
}
