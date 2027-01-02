import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { LucideTrophy, LucideX, LucidePlay, LucideRotateCcw, LucideCoins, LucideMusic } from 'lucide-preact';
import PetBlobLottie from '../PetBlobLottie';
import type { BlobAppearance, BlobMood } from '@/utils/petBlobLottie';
import type { MinigameSubmitSummary } from './CitrusRainGame';

interface RitmoSaltanoGameProps {
  appearance: Partial<BlobAppearance>;
  personalBest: number;
  muted?: boolean;
  onFinishRun: (score: number, durationMs: number) => Promise<MinigameSubmitSummary | null>;
  onClose: () => void;
}

const PADS = [
  { id: 0, label: 'DO', freq: 261.63, color: '#9146ff', glow: 'rgba(145, 70, 255, 0.75)', shadow: '#57169c', key: '1' },
  { id: 1, label: 'MI', freq: 329.63, color: '#b4cd02', glow: 'rgba(180, 205, 2, 0.75)', shadow: '#7e9100', key: '2' },
  { id: 2, label: 'SOL', freq: 392.0, color: '#e5be6a', glow: 'rgba(229, 190, 106, 0.75)', shadow: '#a17c32', key: '3' },
  { id: 3, label: 'LA', freq: 440.0, color: '#ff4f8b', glow: 'rgba(255, 79, 139, 0.75)', shadow: '#be123c', key: '4' },
];

export default function RitmoSaltanoGame({
  appearance,
  personalBest,
  muted = false,
  onFinishRun,
  onClose,
}: RitmoSaltanoGameProps) {
  const [phase, setPhase] = useState<'intro' | 'showing' | 'input' | 'gameover'>('intro');
  const [sequence, setSequence] = useState<number[]>([]);
  const [inputIndex, setInputIndex] = useState(0);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  const [blobMood, setBlobMood] = useState<BlobMood>('saludo');
  const [summary, setSummary] = useState<MinigameSubmitSummary | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const startedAtRef = useRef<number>(0);
  const cancelledRef = useRef<boolean>(false);

  const playTone = (freq: number, durMs = 260) => {
    if (muted) return;
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.22, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durMs / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durMs / 1000);
    } catch {
      // ignore audio errors
    }
  };

  const flashPad = async (padId: number, durationMs = 340) => {
    setActivePad(padId);
    playTone(PADS[padId].freq, durationMs);
    await new Promise((r) => setTimeout(r, durationMs));
    setActivePad(null);
  };

  const playSequence = async (seq: number[]) => {
    setPhase('showing');
    setBlobMood('idle');
    const stepMs = Math.max(210, 420 - seq.length * 16);
    const gapMs = Math.max(90, 160 - seq.length * 5);
    await new Promise((r) => setTimeout(r, 380));
    for (const padId of seq) {
      if (cancelledRef.current) return;
      await flashPad(padId, stepMs);
      await new Promise((r) => setTimeout(r, gapMs));
    }
    if (cancelledRef.current) return;
    setInputIndex(0);
    setPhase('input');
    setBlobMood('jugando');
  };

  const startGame = () => {
    cancelledRef.current = false;
    startedAtRef.current = performance.now();
    setSummary(null);
    setRound(0);
    const first = [Math.floor(Math.random() * 4)];
    setSequence(first);
    playSequence(first);
  };

  const handlePadPress = async (padId: number) => {
    if (phase !== 'input') return;
    setActivePad(padId);
    playTone(PADS[padId].freq, 220);
    setTimeout(() => setActivePad((cur) => (cur === padId ? null : cur)), 200);

    const expected = sequence[inputIndex];
    if (padId !== expected) {
      // Mistake -> game over
      cancelledRef.current = true;
      setBlobMood('llanto');
      playTone(130, 420);
      setPhase('gameover');
      const durationMs = Math.max(1000, performance.now() - startedAtRef.current);
      setSubmitting(true);
      try {
        const res = await onFinishRun(round, durationMs);
        setSummary(res);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const nextIdx = inputIndex + 1;
    if (nextIdx >= sequence.length) {
      // Completed round!
      const completedRounds = sequence.length;
      setRound(completedRounds);
      setBlobMood('festejo');
      setPhase('showing');
      const nextSeq = [...sequence, Math.floor(Math.random() * 4)];
      setSequence(nextSeq);
      await new Promise((r) => setTimeout(r, 520));
      if (!cancelledRef.current) {
        playSequence(nextSeq);
      }
    } else {
      setInputIndex(nextIdx);
    }
  };

  // Keyboard support (1-4)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (phase !== 'input') return;
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx >= 0) handlePadPress(idx);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [phase, sequence, inputIndex, round]);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060109]/92 backdrop-blur-lg p-3 sm:p-4">
      <div
        className="w-full max-w-md max-h-[94dvh] overflow-y-auto pet-scroll rounded-[32px] border border-white/15 shadow-2xl relative flex flex-col"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(180, 205, 2, 0.2), transparent 65%), linear-gradient(180deg, #16102c 0%, #090614 100%)',
        }}
      >
        {/* Header */}
        <div className="px-4 py-3 flex items-center justify-between bg-black/30 border-b border-white/10">
          <div className="flex items-center gap-2">
            <LucideMusic size={18} className="text-[#b4cd02]" />
            <span className="pet-font-display font-bold text-white text-lg">Ritmo Saltano</span>
          </div>
          <div className="flex items-center gap-3">
            {phase !== 'intro' && phase !== 'gameover' && (
              <span className="pet-font-display font-bold text-sm px-2.5 py-0.5 rounded-full bg-[#b4cd02]/20 text-[#d8f347] tabular-nums">
                Ronda {round + 1}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80"
              aria-label="Salir"
            >
              <LucideX size={18} />
            </button>
          </div>
        </div>

        <div className="p-5 flex flex-col items-center gap-4">
          {/* Reactive DJ Blob */}
          <div className="flex flex-col items-center">
            <PetBlobLottie mood={blobMood} appearance={appearance} size={140} />
            <div className="text-xs font-semibold text-white/65 h-5">
              {phase === 'intro' && '¡Seguí el ritmo de los auriculares!'}
              {phase === 'showing' && 'Escuchá la secuencia…'}
              {phase === 'input' && `Tu turno (${inputIndex}/${sequence.length})`}
              {phase === 'gameover' && '¡Se cortó el beat!'}
            </div>
          </div>

          {phase === 'intro' && (
            <div className="text-center space-y-3 w-full">
              {personalBest > 0 && (
                <div className="inline-block text-xs font-bold text-amber-300 bg-amber-400/15 border border-amber-400/30 px-3 py-1 rounded-full">
                  Tu récord: {personalBest} rondas
                </div>
              )}
              <p className="text-xs text-white/65 max-w-xs mx-auto">
                Repetí las notas en orden usando los botones (o teclas <strong>1–4</strong>). Cada ronda suma un paso más.
              </p>
              <button
                type="button"
                onClick={startGame}
                className="pet-btn-tactile w-full py-3.5 rounded-2xl bg-[#b4cd02] text-[#101a02] pet-font-display font-bold text-lg shadow-[0_5px_0_#7e9100] flex items-center justify-center gap-2"
              >
                <LucidePlay size={20} fill="currentColor" /> Empezar a tocar
              </button>
            </div>
          )}

          {(phase === 'showing' || phase === 'input') && (
            <div className="grid grid-cols-2 gap-3.5 w-full max-w-[300px]">
              {PADS.map((pad) => {
                const isLit = activePad === pad.id;
                return (
                  <button
                    key={pad.id}
                    type="button"
                    onClick={() => handlePadPress(pad.id)}
                    disabled={phase !== 'input'}
                    className="h-24 rounded-3xl flex flex-col items-center justify-center gap-1 transition-all duration-100 active:scale-95 disabled:cursor-default"
                    style={{
                      background: isLit ? pad.color : `${pad.color}33`,
                      border: `2px solid ${isLit ? '#ffffff' : `${pad.color}88`}`,
                      boxShadow: isLit
                        ? `0 0 32px ${pad.glow}, inset 0 2px 12px rgba(255,255,255,0.4)`
                        : `0 5px 0 ${pad.shadow}`,
                      transform: isLit ? 'translateY(3px) scale(0.98)' : undefined,
                    }}
                  >
                    <span className="pet-font-display font-bold text-xl text-white drop-shadow">
                      {pad.label}
                    </span>
                    <span className="text-[10px] font-bold text-white/60">Tecla {pad.key}</span>
                  </button>
                );
              })}
            </div>
          )}

          {phase === 'gameover' && (
            <div className="w-full space-y-3 text-center">
              {summary?.isNewRecord && (
                <div className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300">
                  <LucideTrophy size={13} /> ¡Nuevo Récord Personal!
                </div>
              )}
              <div className="pet-font-display font-bold text-5xl text-[#b4cd02] tabular-nums">
                {round} <span className="text-xl text-white/60">rondas</span>
              </div>

              <div className="rounded-2xl bg-white/8 border border-white/12 p-3 flex items-center justify-around">
                <div>
                  <div className="text-[11px] text-white/55">SaltoCoins</div>
                  <div className="pet-font-display font-bold text-lg text-amber-300 flex items-center justify-center gap-1 tabular-nums">
                    <LucideCoins size={15} /> {submitting ? '…' : `+${summary?.coinsEarned ?? 0}`}
                  </div>
                </div>
                <div className="w-px h-8 bg-white/12" />
                <div>
                  <div className="text-[11px] text-white/55">Experiencia</div>
                  <div className="pet-font-display font-bold text-lg text-violet-300 tabular-nums">
                    {submitting ? '…' : `+${summary?.xpAdded ?? 0} XP`}
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={startGame}
                  className="pet-btn-tactile flex-1 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm flex items-center justify-center gap-1.5"
                >
                  <LucideRotateCcw size={16} /> Reintentar
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="pet-btn-tactile flex-1 py-3 rounded-2xl bg-[#b4cd02] text-[#101a02] font-bold text-sm shadow-[0_4px_0_#7e9100]"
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
