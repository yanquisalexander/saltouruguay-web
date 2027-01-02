import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { LucideTrophy, LucideX, LucidePlay, LucideRotateCcw, LucideCoins } from 'lucide-preact';
import { playSound, STREAMER_WARS_SOUNDS } from '@/consts/Sounds';
import PetBlobLottie from '../PetBlobLottie';
import type { BlobAppearance, BlobMood } from '@/utils/petBlobLottie';
import type { MinigameSubmitSummary } from './CitrusRainGame';

interface SimonSaltanoGameProps {
  appearance: Partial<BlobAppearance>;
  personalBest: number;
  muted?: boolean;
  onFinishRun: (score: number, durationMs: number) => Promise<MinigameSubmitSummary | null>;
  onClose: () => void;
}

const PADS = [
  { emoji: '🍊', label: 'Naranja', color: '#fb923c', shadow: '#b45309', freq: 329.63 },
  { emoji: '🍋', label: 'Limón', color: '#facc15', shadow: '#a16207', freq: 392.0 },
  { emoji: '🧉', label: 'Mate', color: '#b4cd02', shadow: '#7e9100', freq: 493.88 },
  { emoji: '🍓', label: 'Frutilla', color: '#ff4f8b', shadow: '#be123c', freq: 587.33 },
] as const;

type Phase = 'intro' | 'showing' | 'input' | 'gameover';

export default function SimonSaltanoGame({
  appearance,
  personalBest,
  muted = false,
  onFinishRun,
  onClose,
}: SimonSaltanoGameProps) {
  const [phase, setPhase] = useState<Phase>('intro');
  const [sequence, setSequence] = useState<number[]>([]);
  const [inputIndex, setInputIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [blobMood, setBlobMood] = useState<BlobMood>('jugando');
  const [summary, setSummary] = useState<MinigameSubmitSummary | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const seqRef = useRef<number[]>([]);
  const inputRef = useRef(0);
  const scoreRef = useRef(0);
  const startedAtRef = useRef(0);
  const finishedRef = useRef(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const moodTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  const round = sequence.length;

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
      if (moodTimeoutRef.current) clearTimeout(moodTimeoutRef.current);
    };
  }, []);

  const later = (fn: () => void, ms: number) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  const tone = (freq: number) => {
    if (muted) return;
    try {
      audioCtxRef.current ??= new (window.AudioContext || (window as any).webkitAudioContext)();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch {
      playSound({ sound: STREAMER_WARS_SOUNDS.CLICK_SIMON_SAYS, volume: 0.3 });
    }
  };

  const triggerMood = (m: BlobMood, ms = 600) => {
    setBlobMood(m);
    if (moodTimeoutRef.current) clearTimeout(moodTimeoutRef.current);
    moodTimeoutRef.current = setTimeout(() => setBlobMood('jugando'), ms);
  };

  const flashPad = (pad: number, ms: number) => {
    setActivePad(pad);
    tone(PADS[pad].freq);
    later(() => setActivePad((cur) => (cur === pad ? null : cur)), ms);
  };

  const playSequence = (seq: number[]) => {
    setPhase('showing');
    setInputIndex(0);
    inputRef.current = 0;
    const onMs = Math.max(240, 430 - seq.length * 12);
    const gapMs = 170;
    seq.forEach((pad, i) => {
      later(() => flashPad(pad, onMs), 650 + i * (onMs + gapMs));
    });
    later(() => setPhase('input'), 650 + seq.length * (onMs + gapMs));
  };

  const startGame = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    finishedRef.current = false;
    scoreRef.current = 0;
    inputRef.current = 0;
    startedAtRef.current = performance.now();
    const first = [Math.floor(Math.random() * 4)];
    seqRef.current = first;
    setSequence(first);
    setScore(0);
    setInputIndex(0);
    setSummary(null);
    setActivePad(null);
    setBlobMood('jugando');
    playSequence(first);
  };

  const endGame = async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    timersRef.current.forEach(clearTimeout);
    setPhase('gameover');
    setActivePad(null);
    const finalScore = scoreRef.current;
    const durationMs = Math.max(2000, performance.now() - startedAtRef.current);
    if (!muted) {
      playSound({
        sound: finalScore > personalBest && finalScore > 0
          ? STREAMER_WARS_SOUNDS.RULETA_LOCA_GANAR
          : STREAMER_WARS_SOUNDS.SIMON_SAYS_ERROR,
        volume: 0.45,
      });
    }
    setSubmitting(true);
    try {
      const res = await onFinishRun(finalScore, durationMs);
      setSummary(res);
    } finally {
      setSubmitting(false);
    }
  };

  const pressPad = (pad: number) => {
    if (phase !== 'input' || finishedRef.current) return;
    flashPad(pad, 260);

    if (pad !== seqRef.current[inputRef.current]) {
      triggerMood('llanto', 900);
      void endGame();
      return;
    }

    scoreRef.current += 10;
    setScore(scoreRef.current);
    triggerMood('enamorado', 350);
    inputRef.current += 1;
    setInputIndex(inputRef.current);

    if (inputRef.current >= seqRef.current.length) {
      const bonus = 50 * seqRef.current.length;
      scoreRef.current += bonus;
      setScore(scoreRef.current);
      if (!muted) playSound({ sound: STREAMER_WARS_SOUNDS.SIMON_SAYS_CORRECT, volume: 0.4 });
      triggerMood('festejo', 800);
      const nextSeq = [...seqRef.current, Math.floor(Math.random() * 4)];
      seqRef.current = nextSeq;
      later(() => {
        setSequence(nextSeq);
        playSequence(nextSeq);
      }, 750);
      setPhase('showing');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060109]/92 backdrop-blur-lg p-3 sm:p-4">
      <div
        className="relative flex w-full max-w-md flex-col overflow-hidden rounded-[32px] border border-white/15 shadow-2xl"
        style={{
          height: 'min(640px, 92dvh)',
          background:
            'radial-gradient(ellipse 80% 50% at 50% 0%, rgba(125, 211, 252, 0.22), transparent 65%), linear-gradient(180deg, #171129 0%, #0b0716 100%)',
        }}
      >
        {/* Top Bar */}
        <div className="z-20 flex items-center justify-between border-b border-white/10 bg-black/30 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">🧠</span>
            <span className="pet-font-display text-lg font-bold text-white">Simón Saltano</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
            aria-label="Salir"
          >
            <LucideX size={18} />
          </button>
        </div>

        {/* HUD */}
        {(phase === 'showing' || phase === 'input') && (
          <div className="z-20 flex items-center justify-between px-4 pt-3">
            <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-black/50 px-3.5 py-1 backdrop-blur-md">
              <span className="pet-font-display text-xl font-bold tabular-nums text-amber-300">{score}</span>
              <span className="text-[10px] font-bold uppercase tracking-wide text-white/50">pts</span>
            </div>
            <div className="rounded-2xl border border-white/15 bg-black/50 px-3 py-1 text-center backdrop-blur-md">
              <span className="pet-font-display text-sm font-bold text-white">Ronda {round}</span>
            </div>
            <div className="rounded-2xl border border-white/15 bg-black/50 px-3 py-1 text-center backdrop-blur-md">
              <span className="text-xs font-bold tabular-nums text-sky-200">
                {phase === 'showing' ? '👀 Mirá…' : `🎯 ${inputIndex}/${sequence.length}`}
              </span>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="relative flex-1 overflow-hidden">
          {phase === 'intro' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 p-6 text-center">
              <div className="h-32 w-32">
                <PetBlobLottie mood="saludo" appearance={appearance} className="h-full w-full" />
              </div>
              <div>
                <h2 className="pet-font-display text-3xl font-bold text-sky-300">¡A memorizar!</h2>
                <p className="mx-auto mt-2 max-w-xs text-sm text-white/75">
                  Mirá la secuencia de colores y repetila tocando los pads en orden.
                  <br />
                  <span className="font-semibold text-sky-300">¡Cada ronda suma un paso más!</span>
                </p>
              </div>
              {personalBest > 0 && (
                <div className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300">
                  Tu récord: {personalBest.toLocaleString('es-UY')} pts
                </div>
              )}
              <button
                type="button"
                onClick={startGame}
                className="pet-btn-tactile pet-font-display flex items-center gap-2 rounded-2xl bg-[#7dd3fc] px-8 py-3.5 text-xl font-bold text-[#06202e] shadow-[0_5px_0_#0369a1]"
              >
                <LucidePlay size={22} fill="currentColor" />
                Jugar
              </button>
            </div>
          )}

          {(phase === 'showing' || phase === 'input') && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-5">
              <div className="h-20 w-20 shrink-0">
                <PetBlobLottie mood={blobMood} appearance={appearance} className="h-full w-full" />
              </div>
              <div className="grid w-full max-w-xs grid-cols-2 gap-3">
                {PADS.map((pad, i) => {
                  const isActive = activePad === i;
                  return (
                    <button
                      key={pad.label}
                      type="button"
                      disabled={phase !== 'input'}
                      onClick={() => pressPad(i)}
                      aria-label={pad.label}
                      className={`flex h-28 flex-col items-center justify-center gap-1 rounded-[26px] text-white transition-all duration-150 sm:h-32 ${
                        isActive ? 'scale-[1.04] brightness-125' : 'opacity-45 saturate-[0.6]'
                      } ${phase === 'input' ? 'cursor-pointer hover:opacity-90' : 'cursor-default'}`}
                      style={{
                        background: pad.color,
                        boxShadow: isActive
                          ? `0 0 0 4px rgba(255,255,255,0.85), 0 10px 0 ${pad.shadow}`
                          : `0 6px 0 ${pad.shadow}`,
                      }}
                    >
                      <span className="text-4xl leading-none">{pad.emoji}</span>
                      <span className="text-xs font-bold text-[#1d1035]/80">{pad.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-center text-sm font-semibold text-white/70">
                {phase === 'showing' ? '👀 Mirá la secuencia…' : '🎯 ¡Tu turno! Repetí la secuencia'}
              </p>
            </div>
          )}

          {phase === 'gameover' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-black/55 p-6 text-center backdrop-blur-md">
              <div className="h-28 w-28">
                <PetBlobLottie
                  mood={summary?.isNewRecord ? 'festejo' : 'saludo'}
                  appearance={appearance}
                  className="h-full w-full"
                />
              </div>
              <div>
                {summary?.isNewRecord && (
                  <div className="mb-2 inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
                    <LucideTrophy size={13} /> ¡Nuevo Récord Personal!
                  </div>
                )}
                <h3 className="pet-font-display text-3xl font-bold text-white">¡Partida terminada!</h3>
                <div className="pet-font-display mt-1 text-5xl font-bold tabular-nums text-[#7dd3fc]">
                  {score.toLocaleString('es-UY')}
                </div>
                <p className="mt-1 text-xs font-semibold text-white/55">
                  Llegaste a la ronda {sequence.length}
                </p>
              </div>

              <div className="flex w-full max-w-xs items-center justify-around rounded-2xl border border-white/12 bg-white/8 p-3.5">
                <div className="text-center">
                  <div className="text-[11px] text-white/55">SaltoCoins</div>
                  <div className="pet-font-display flex items-center justify-center gap-1 text-lg font-bold tabular-nums text-amber-300">
                    <LucideCoins size={15} /> {submitting ? '…' : `+${summary?.coinsEarned ?? 0}`}
                  </div>
                </div>
                <div className="h-8 w-px bg-white/12" />
                <div className="text-center">
                  <div className="text-[11px] text-white/55">Experiencia</div>
                  <div className="pet-font-display text-lg font-bold tabular-nums text-violet-300">
                    {submitting ? '…' : `+${summary?.xpAdded ?? 0} XP`}
                  </div>
                </div>
              </div>

              <div className="flex w-full max-w-xs gap-3">
                <button
                  type="button"
                  onClick={startGame}
                  className="pet-btn-tactile flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-white/10 py-3 text-sm font-bold text-white hover:bg-white/20"
                >
                  <LucideRotateCcw size={16} /> Reintentar
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="pet-btn-tactile flex-1 rounded-2xl bg-[#b4cd02] py-3 text-sm font-bold text-[#101a02] shadow-[0_4px_0_#7e9100]"
                >
                  Listo
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
