import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import confetti from 'canvas-confetti';
import { LucideSparkles, LucideArrowRight } from 'lucide-preact';
import PetBlobLottie from './PetBlobLottie';
import type { BlobAppearance, BlobMood } from '@/utils/petBlobLottie';

interface PetHatchIntroProps {
  name: string;
  appearance: Partial<BlobAppearance>;
  muted?: boolean;
  onComplete: () => void;
}

type HatchStage = 'spotlight' | 'wobble' | 'crack' | 'hatch' | 'reveal';

const HATCH_DUST = [
  { left: '12%', top: '76%', size: 2, delay: '0s', dur: '8s', op: 0.45 },
  { left: '24%', top: '60%', size: 3, delay: '-1.5s', dur: '10s', op: 0.3 },
  { left: '38%', top: '82%', size: 2, delay: '-3s', dur: '9s', op: 0.38 },
  { left: '54%', top: '68%', size: 3, delay: '-2s', dur: '11s', op: 0.32 },
  { left: '68%', top: '78%', size: 2, delay: '-0.8s', dur: '8.5s', op: 0.42 },
  { left: '82%', top: '62%', size: 3, delay: '-2.8s', dur: '10.5s', op: 0.34 },
  { left: '18%', top: '34%', size: 2, delay: '-1.2s', dur: '12s', op: 0.25 },
  { left: '78%', top: '30%', size: 2, delay: '-2.2s', dur: '11.5s', op: 0.28 },
];

export default function PetHatchIntro({
  name,
  appearance,
  muted = false,
  onComplete,
}: PetHatchIntroProps) {
  const [stage, setStage] = useState<HatchStage>('spotlight');
  const [tapBoost, setTapBoost] = useState(0);
  const [exiting, setExiting] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const burstDoneRef = useRef(false);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const bodyColor = appearance.bodyColor || '#9146ff';
  const hpColor = appearance.headphoneColor || '#b4cd02';

  const playSynth = (kind: 'thud' | 'crack' | 'pop' | 'fanfare') => {
    if (muted) return;
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;

      if (kind === 'thud') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.12);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (kind === 'crack') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.08);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (kind === 'pop') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
        gain.gain.setValueAtTime(0.26, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.26);
      } else if (kind === 'fanfare') {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const t = now + i * 0.09;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.16, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.44);
        });
      }
    } catch {
      // ignore audio errors
    }
  };

  const fireBurst = () => {
    if (burstDoneRef.current) return;
    burstDoneRef.current = true;
    playSynth('pop');
    setTimeout(() => playSynth('fanfare'), 180);
    confetti({
      particleCount: 110,
      spread: 85,
      origin: { y: 0.48 },
      colors: [bodyColor, hpColor, '#e5be6a', '#ff4f8b', '#7dd3fc', '#ffffff'],
    });
  };

  const finish = () => {
    if (exiting) return;
    setExiting(true);
    setTimeout(() => {
      onComplete();
    }, 450);
  };

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setStage('reveal');
      fireBurst();
      return;
    }

    const pushTimer = (fn: () => void, ms: number) => {
      const id = setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    pushTimer(() => {
      setStage('wobble');
      playSynth('thud');
    }, 750);

    pushTimer(() => playSynth('thud'), 1250);

    pushTimer(() => {
      setStage('crack');
      playSynth('crack');
    }, 1850);

    pushTimer(() => playSynth('crack'), 2350);

    pushTimer(() => {
      setStage('hatch');
      fireBurst();
    }, 2850);

    pushTimer(() => {
      setStage('reveal');
    }, 3550);

    return () => {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const handleEggTap = () => {
    if (stage === 'hatch' || stage === 'reveal') return;
    setTapBoost((t) => t + 1);
    playSynth(tapBoost >= 1 ? 'crack' : 'thud');
    if (tapBoost === 0 && stage === 'spotlight') {
      setStage('wobble');
    } else if (tapBoost === 1 && (stage === 'wobble' || stage === 'spotlight')) {
      setStage('crack');
    } else if (tapBoost >= 2) {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
      setStage('hatch');
      fireBurst();
      const id = setTimeout(() => setStage('reveal'), 650);
      timersRef.current.push(id);
    }
  };

  const blobMood: BlobMood = stage === 'reveal' ? 'festejo' : 'sorpresa';
  const isBroken = stage === 'hatch' || stage === 'reveal';

  return (
    <div
      className={`fixed inset-0 z-[80] flex flex-col items-center justify-center p-4 overflow-hidden select-none transition-opacity duration-500 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(ellipse 65% 55% at 50% 46%, rgba(145, 70, 255, 0.24), transparent 72%), #060109',
      }}
    >
      {/* Floating dust particles (inspired by SaltoAwards intro) */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
        {HATCH_DUST.map((d, i) => (
          <span
            key={i}
            className="pet-hatch-dust absolute rounded-full"
            style={{
              left: d.left,
              top: d.top,
              width: `${d.size}px`,
              height: `${d.size}px`,
              background: i % 2 === 0 ? hpColor : '#e5be6a',
              opacity: d.op,
              animationDelay: d.delay,
              animationDuration: d.dur,
            }}
          />
        ))}
      </div>

      {/* Subtle cinema letterbox bars */}
      <div
        aria-hidden="true"
        className={`absolute top-0 left-0 right-0 h-10 sm:h-14 bg-black/80 transition-transform duration-700 ${
          stage === 'reveal' ? '-translate-y-full' : 'translate-y-0'
        }`}
      />
      <div
        aria-hidden="true"
        className={`absolute bottom-0 left-0 right-0 h-10 sm:h-14 bg-black/80 transition-transform duration-700 ${
          stage === 'reveal' ? 'translate-y-full' : 'translate-y-0'
        }`}
      />

      {/* Skip button */}
      {!isBroken && (
        <button
          type="button"
          onClick={() => {
            timersRef.current.forEach((id) => clearTimeout(id));
            setStage('reveal');
            fireBurst();
          }}
          className="absolute top-4 right-4 z-30 text-xs font-semibold text-white/45 hover:text-white transition-colors px-3 py-1.5 rounded-full bg-white/5 border border-white/10"
        >
          Saltar
        </button>
      )}

      {/* Spotlight Halo + Pulse Ring */}
      <div
        aria-hidden="true"
        className={`absolute rounded-full transition-all duration-700 pointer-events-none ${
          isBroken ? 'w-[460px] h-[460px] opacity-80' : 'w-[280px] h-[280px] opacity-50'
        }`}
        style={{
          background: `radial-gradient(circle, ${bodyColor}44 0%, ${hpColor}18 48%, transparent 72%)`,
        }}
      />

      {/* Hatch flash burst */}
      {stage === 'hatch' && (
        <div
          aria-hidden="true"
          className="pet-hatch-flash absolute inset-0 pointer-events-none z-40"
          style={{
            background: `radial-gradient(circle at 50% 48%, #ffffff 0%, ${hpColor}99 30%, ${bodyColor}66 55%, transparent 80%)`,
          }}
        />
      )}

      {/* Center Stage: Egg <-> Blob */}
      <div className="relative z-20 flex items-center justify-center w-[280px] h-[280px] sm:w-[320px] sm:h-[320px]">
        {/* Soft floor shadow */}
        <div
          aria-hidden="true"
          className="absolute bottom-4 w-44 h-8 rounded-[100%] bg-black/70 blur-lg"
        />

        {/* Newly hatched Blob Lottie */}
        <div
          className={`absolute inset-0 flex items-center justify-center transition-all duration-700 ${
            isBroken ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-50 translate-y-8 pointer-events-none'
          }`}
          style={{ transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}
        >
          <PetBlobLottie
            mood={blobMood}
            appearance={appearance}
            className="w-[240px] h-[240px] sm:w-[290px] sm:h-[290px] drop-shadow-[0_24px_38px_rgba(0,0,0,0.65)]"
            ariaLabel={`Nació ${name}`}
          />
        </div>

        {/* SVG Egg (splits into top & bottom halves when hatching!) */}
        <button
          type="button"
          onClick={handleEggTap}
          aria-label="Tocar el huevo para ayudar a abrirlo"
          className={`relative w-[190px] h-[220px] sm:w-[210px] sm:h-[240px] focus:outline-none ${
            isBroken ? 'pointer-events-none' : 'cursor-pointer'
          } ${
            stage === 'wobble'
              ? 'pet-egg-wobble'
              : stage === 'crack'
                ? 'pet-egg-crack-shake'
                : stage === 'spotlight'
                  ? 'pet-gentle-bob'
                  : ''
          }`}
        >
          {/* Glow emerging from cracks */}
          {stage === 'crack' && (
            <div
              aria-hidden="true"
              className="absolute inset-4 rounded-full blur-2xl animate-pulse"
              style={{ background: hpColor, opacity: 0.7 }}
            />
          )}

          {/* Top Shell Half */}
          <svg
            viewBox="0 0 200 230"
            className={`absolute inset-0 w-full h-full transition-all duration-700 ${
              isBroken
                ? '-translate-y-44 -translate-x-10 -rotate-35 opacity-0'
                : 'translate-y-0 rotate-0 opacity-100'
            }`}
            style={{ transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)' }}
          >
            <defs>
              <linearGradient id="eggShellTop" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f8f5ff" />
                <stop offset="55%" stopColor="#e9dff8" />
                <stop offset="100%" stopColor={bodyColor} stopOpacity="0.55" />
              </linearGradient>
            </defs>
            {/* Top half clipped along jagged crack */}
            <path
              d="M100 12 C52 12 22 72 22 132 L42 120 L66 138 L92 114 L118 140 L144 116 L164 134 L178 128 C178 72 148 12 100 12 Z"
              fill="url(#eggShellTop)"
              stroke={stage === 'crack' ? hpColor : '#ffffff'}
              strokeWidth={stage === 'crack' ? '4' : '2'}
              strokeLinejoin="round"
            />
            {/* Decorative spots */}
            <circle cx="72" cy="64" r="14" fill={bodyColor} opacity="0.82" />
            <circle cx="128" cy="78" r="11" fill={hpColor} opacity="0.9" />
            <ellipse cx="102" cy="36" rx="18" ry="8" fill="#ffffff" opacity="0.45" transform="rotate(-12 102 36)" />
          </svg>

          {/* Bottom Shell Half */}
          <svg
            viewBox="0 0 200 230"
            className={`absolute inset-0 w-full h-full transition-all duration-700 ${
              isBroken
                ? 'translate-y-28 translate-x-6 rotate-18 opacity-0'
                : 'translate-y-0 rotate-0 opacity-100'
            }`}
            style={{ transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)' }}
          >
            <defs>
              <linearGradient id="eggShellBot" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ede6fa" />
                <stop offset="100%" stopColor={bodyColor} stopOpacity="0.72" />
              </linearGradient>
            </defs>
            <path
              d="M22 132 L42 120 L66 138 L92 114 L118 140 L144 116 L164 134 L178 128 C178 186 144 218 100 218 C56 218 22 186 22 132 Z"
              fill="url(#eggShellBot)"
              stroke={stage === 'crack' ? hpColor : '#ffffff'}
              strokeWidth={stage === 'crack' ? '4' : '2'}
              strokeLinejoin="round"
            />
            <circle cx="62" cy="176" r="13" fill={hpColor} opacity="0.85" />
            <circle cx="136" cy="166" r="16" fill={bodyColor} opacity="0.7" />
          </svg>

          {/* Glowing crack seam highlight */}
          {stage === 'crack' && (
            <svg viewBox="0 0 200 230" className="absolute inset-0 w-full h-full pointer-events-none">
              <path
                d="M24 132 L42 120 L66 138 L92 114 L118 140 L144 116 L164 134 L176 128"
                fill="none"
                stroke="#ffffff"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>
      </div>

      {/* Caption & Action */}
      <div className="relative z-20 mt-4 text-center max-w-sm space-y-3 min-h-[120px] flex flex-col items-center justify-start">
        {stage !== 'reveal' ? (
          <>
            <p className="pet-font-display font-bold text-xl sm:text-2xl text-white tracking-tight">
              {stage === 'spotlight' && 'Algo está por nacer…'}
              {stage === 'wobble' && '¡Se está moviendo!'}
              {stage === 'crack' && '¡Está rompiendo el cascarón!'}
              {stage === 'hatch' && `¡Hola, ${name}!`}
            </p>
            {!isBroken && (
              <p className="text-xs text-white/55 animate-pulse">
                Tocá el huevo para ayudarlo a abrirse
              </p>
            )}
          </>
        ) : (
          <div className="space-y-3 animate-fade-in">
            <div>
              <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#b4cd02]/20 border border-[#b4cd02]/40 text-[#d8f347] mb-1.5">
                <LucideSparkles size={12} /> ¡Bienvenido a Salto!
              </div>
              <h2 className="pet-font-display font-bold text-3xl sm:text-4xl text-white">
                ¡Nació {name}!
              </h2>
              <p className="text-xs sm:text-sm text-white/70 mt-1">
                Kit inicial: <strong>2 🍎 Manzanas</strong> · <strong>1 🧉 Mate con Bizcochos</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={finish}
              className="pet-btn-tactile mx-auto px-7 py-3.5 rounded-2xl bg-[#b4cd02] text-[#101a02] pet-font-display font-bold text-lg shadow-[0_5px_0_#7e9100] flex items-center gap-2"
            >
              Entrar a su cuarto
              <LucideArrowRight size={20} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
