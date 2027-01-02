import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { LucideTrophy, LucideX, LucidePlay, LucideHeart, LucideRotateCcw, LucideCoins } from 'lucide-preact';
import { playSound, STREAMER_WARS_SOUNDS } from '@/consts/Sounds';
import PetBlobLottie from '../PetBlobLottie';
import type { BlobAppearance, BlobMood } from '@/utils/petBlobLottie';

export interface MinigameSubmitSummary {
  coinsEarned: number;
  xpAdded: number;
  isNewRecord: boolean;
  previousBest: number;
  capReached?: boolean;
}

interface CitrusRainGameProps {
  appearance: Partial<BlobAppearance>;
  personalBest: number;
  muted?: boolean;
  onFinishRun: (score: number, durationMs: number) => Promise<MinigameSubmitSummary | null>;
  onClose: () => void;
}

interface FallingItem {
  id: number;
  x: number; // % 0-100
  y: number; // % 0-100
  type: 'orange' | 'lemon' | 'golden' | 'rotten' | 'bomb';
  speed: number; // % per second
  rot: number;
}

interface CatchPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
}

const ROUND_SECONDS = 45;

export default function CitrusRainGame({
  appearance,
  personalBest,
  muted = false,
  onFinishRun,
  onClose,
}: CitrusRainGameProps) {
  const [phase, setPhase] = useState<'intro' | 'playing' | 'gameover'>('intro');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [items, setItems] = useState<FallingItem[]>([]);
  const [popups, setPopups] = useState<CatchPopup[]>([]);
  const [playerX, setPlayerX] = useState(50);
  const [blobMood, setBlobMood] = useState<BlobMood>('jugando');
  const [shake, setShake] = useState(false);
  const [summary, setSummary] = useState<MinigameSubmitSummary | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const areaRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>();
  const lastFrameRef = useRef<number>(0);
  const startedAtRef = useRef<number>(0);
  const spawnAccumRef = useRef<number>(0);
  const itemsRef = useRef<FallingItem[]>([]);
  const playerXRef = useRef<number>(50);
  const scoreRef = useRef<number>(0);
  const livesRef = useRef<number>(3);
  const comboRef = useRef<number>(0);
  const idCounterRef = useRef<number>(1);
  const moodTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const finishedRef = useRef(false);

  const triggerMood = (m: BlobMood, ms = 550) => {
    setBlobMood(m);
    if (moodTimeoutRef.current) clearTimeout(moodTimeoutRef.current);
    moodTimeoutRef.current = setTimeout(() => setBlobMood('jugando'), ms);
  };

  const addPopup = (x: number, y: number, text: string, color: string) => {
    const id = idCounterRef.current++;
    setPopups((prev) => [...prev.slice(-8), { id, x, y, text, color }]);
    setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== id));
    }, 850);
  };

  const endGame = async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setPhase('gameover');
    const finalScore = scoreRef.current;
    const durationMs = Math.max(1000, performance.now() - startedAtRef.current);
    if (!muted) {
      playSound({
        sound: finalScore > personalBest && finalScore > 0
          ? STREAMER_WARS_SOUNDS.RULETA_LOCA_GANAR
          : STREAMER_WARS_SOUNDS.SIMON_SAYS_CORRECT,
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

  const startGame = () => {
    finishedRef.current = false;
    itemsRef.current = [];
    playerXRef.current = 50;
    scoreRef.current = 0;
    livesRef.current = 3;
    comboRef.current = 0;
    spawnAccumRef.current = 0;
    startedAtRef.current = performance.now();
    lastFrameRef.current = performance.now();

    setItems([]);
    setPopups([]);
    setPlayerX(50);
    setScore(0);
    setLives(3);
    setCombo(0);
    setTimeLeft(ROUND_SECONDS);
    setSummary(null);
    setBlobMood('jugando');
    setPhase('playing');
  };

  // Keyboard listeners
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Main fixed/clamped deltaTime game loop
  useEffect(() => {
    if (phase !== 'playing') return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          endGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const loop = (now: number) => {
      if (finishedRef.current) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;

      // Keyboard movement
      const keySpeed = 72; // %/sec
      if (keysRef.current.left) {
        playerXRef.current = Math.max(8, playerXRef.current - keySpeed * dt);
        setPlayerX(playerXRef.current);
      }
      if (keysRef.current.right) {
        playerXRef.current = Math.min(92, playerXRef.current + keySpeed * dt);
        setPlayerX(playerXRef.current);
      }

      // Difficulty ramps smoothly over the 45 seconds
      const elapsedSec = (now - startedAtRef.current) / 1000;
      const difficulty = 1 + Math.min(1.1, elapsedSec / 35);
      const spawnEvery = Math.max(0.32, 0.78 / difficulty);

      spawnAccumRef.current += dt;
      if (spawnAccumRef.current >= spawnEvery) {
        spawnAccumRef.current = 0;
        const r = Math.random();
        let type: FallingItem['type'] = 'orange';
        if (r > 0.92) type = 'golden';
        else if (r > 0.79) type = 'bomb';
        else if (r > 0.65) type = 'rotten';
        else if (r > 0.42) type = 'lemon';

        itemsRef.current.push({
          id: idCounterRef.current++,
          x: 8 + Math.random() * 84,
          y: -8,
          type,
          speed: (36 + Math.random() * 18) * difficulty,
          rot: (Math.random() - 0.5) * 30,
        });
      }

      const px = playerXRef.current;
      const nextItems: FallingItem[] = [];
      let stateChanged = false;

      for (const item of itemsRef.current) {
        const ny = item.y + item.speed * dt;
        const caught =
          ny >= 74 &&
          ny <= 90 &&
          Math.abs(item.x - px) <= 13;

        if (caught) {
          stateChanged = true;
          if (item.type === 'orange' || item.type === 'lemon' || item.type === 'golden') {
            comboRef.current += 1;
            const mult = Math.min(5, 1 + Math.floor(comboRef.current / 4));
            const base = item.type === 'golden' ? 40 : item.type === 'lemon' ? 15 : 10;
            const gained = base * mult;
            scoreRef.current += gained;
            setScore(scoreRef.current);
            setCombo(comboRef.current);
            addPopup(
              item.x,
              70,
              mult > 1 ? `+${gained} (x${mult})` : `+${gained}`,
              item.type === 'golden' ? '#facc15' : '#b4cd02'
            );
            triggerMood(item.type === 'golden' ? 'sorpresa' : 'comiendo', 500);
            if (!muted) {
              playSound({
                sound: item.type === 'golden' ? STREAMER_WARS_SOUNDS.SIMON_SAYS_CORRECT : STREAMER_WARS_SOUNDS.PET_EAT,
                volume: 0.35,
              });
            }
          } else {
            comboRef.current = 0;
            livesRef.current -= 1;
            setCombo(0);
            setLives(livesRef.current);
            setShake(true);
            setTimeout(() => setShake(false), 260);
            addPopup(item.x, 70, item.type === 'bomb' ? '💥 -1' : '🤢 -1', '#ff4f8b');
            triggerMood('llanto', 650);
            if (!muted) playSound({ sound: STREAMER_WARS_SOUNDS.SIMON_SAYS_ERROR, volume: 0.4 });
            if (livesRef.current <= 0) {
              itemsRef.current = nextItems;
              setItems([...nextItems]);
              endGame();
              return;
            }
          }
        } else if (ny < 105) {
          nextItems.push({ ...item, y: ny });
        }
      }

      itemsRef.current = nextItems;
      setItems(nextItems);
      if (stateChanged) {
        // already updated score/lives/combo
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      clearInterval(timer);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (moodTimeoutRef.current) clearTimeout(moodTimeoutRef.current);
    };
  }, [phase]);

  const movePointer = (clientX: number) => {
    if (phase !== 'playing' || !areaRef.current) return;
    const rect = areaRef.current.getBoundingClientRect();
    const pct = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100));
    playerXRef.current = pct;
    setPlayerX(pct);
  };

  const comboMult = Math.min(5, 1 + Math.floor(combo / 4));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060109]/92 backdrop-blur-lg p-3 sm:p-4">
      <div
        className={`w-full max-w-md h-[min(640px,92dvh)] rounded-[32px] border border-white/15 shadow-2xl relative overflow-hidden flex flex-col transition-transform ${
          shake ? 'translate-x-1.5' : ''
        }`}
        style={{
          background: 'radial-gradient(ellipse 80% 50% at 50% 0%, rgba(251, 146, 60, 0.25), transparent 65%), linear-gradient(180deg, #1b102b 0%, #0b0716 100%)',
        }}
      >
        {/* Top Bar */}
        <div className="px-4 py-3 flex items-center justify-between bg-black/30 border-b border-white/10 z-20">
          <div className="flex items-center gap-2">
            <span className="text-xl">🍊</span>
            <span className="pet-font-display font-bold text-white text-lg">Lluvia Cítrica</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80"
            aria-label="Salir"
          >
            <LucideX size={18} />
          </button>
        </div>

        {/* Game Area */}
        <div
          ref={areaRef}
          className={`flex-1 relative overflow-hidden ${phase === 'playing' ? 'touch-none cursor-none' : ''}`}
          onMouseMove={(e) => movePointer(e.clientX)}
          onTouchMove={(e) => e.touches[0] && movePointer(e.touches[0].clientX)}
        >
          {/* Intro */}
          {phase === 'intro' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center text-center p-6 gap-4">
              <div className="w-32 h-32">
                <PetBlobLottie mood="saludo" appearance={appearance} className="w-full h-full" />
              </div>
              <div>
                <h2 className="pet-font-display font-bold text-3xl text-orange-300">¡Atrapá la Fruta!</h2>
                <p className="text-sm text-white/75 mt-2 max-w-xs">
                  Mové tu Blob para atrapar 🍊 naranjas, 🍋 limones y 🌟 doradas.
                  <br />
                  <span className="text-rose-300 font-semibold">¡Esquivá 🤢 podridas y 💣 bombas!</span>
                </p>
              </div>
              {personalBest > 0 && (
                <div className="text-xs font-bold text-amber-300 bg-amber-400/15 border border-amber-400/30 px-3 py-1 rounded-full">
                  Tu récord: {personalBest.toLocaleString('es-UY')} pts
                </div>
              )}
              <button
                type="button"
                onClick={startGame}
                className="pet-btn-tactile px-8 py-3.5 rounded-2xl bg-[#fb923c] text-[#1a0d02] pet-font-display font-bold text-xl shadow-[0_5px_0_#b45309] flex items-center gap-2"
              >
                <LucidePlay size={22} fill="currentColor" />
                Jugar
              </button>
            </div>
          )}

          {/* Playing HUD */}
          {phase === 'playing' && (
            <>
              <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
                <div className="flex flex-col gap-1">
                  <div className="bg-black/50 backdrop-blur-md border border-white/15 rounded-2xl px-3.5 py-1 flex items-center gap-2">
                    <span className="pet-font-display font-bold text-xl text-amber-300 tabular-nums">
                      {score}
                    </span>
                    {comboMult > 1 && (
                      <span className="text-xs font-black px-1.5 py-0.5 rounded-full bg-[#b4cd02] text-[#101a02]">
                        x{comboMult}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 bg-black/50 backdrop-blur-md border border-white/15 rounded-2xl px-2.5 py-1.5">
                  {[0, 1, 2].map((idx) => (
                    <LucideHeart
                      key={idx}
                      size={16}
                      className={idx < lives ? 'text-[#ff4f8b] fill-[#ff4f8b]' : 'text-white/20'}
                    />
                  ))}
                </div>

                <div
                  className={`bg-black/50 backdrop-blur-md border border-white/15 rounded-2xl px-3 py-1 pet-font-display font-bold text-lg tabular-nums ${
                    timeLeft <= 8 ? 'text-[#ff4f8b] animate-pulse' : 'text-white'
                  }`}
                >
                  {timeLeft}s
                </div>
              </div>

              {/* Falling items */}
              {items.map((item) => (
                <div
                  key={item.id}
                  className="absolute text-4xl pointer-events-none select-none will-change-transform"
                  style={{
                    left: `${item.x}%`,
                    top: `${item.y}%`,
                    transform: `translate(-50%, -50%) rotate(${item.rot}deg)`,
                    filter: item.type === 'golden' ? 'drop-shadow(0 0 12px rgba(250,204,21,0.9))' : undefined,
                  }}
                >
                  {item.type === 'orange' && '🍊'}
                  {item.type === 'lemon' && '🍋'}
                  {item.type === 'golden' && '🌟'}
                  {item.type === 'rotten' && '🤢'}
                  {item.type === 'bomb' && '💣'}
                </div>
              ))}

              {/* Catch Popups */}
              {popups.map((p) => (
                <div
                  key={p.id}
                  className="pet-float-popup pet-font-display font-bold text-base absolute pointer-events-none z-20"
                  style={{ left: `${p.x}%`, top: `${p.y}%`, color: p.color }}
                >
                  {p.text}
                </div>
              ))}

              {/* Player Blob */}
              <div
                className="absolute bottom-2 pointer-events-none will-change-transform"
                style={{
                  left: `${playerX}%`,
                  transform: 'translateX(-50%)',
                }}
              >
                <PetBlobLottie mood={blobMood} appearance={appearance} size={108} />
              </div>
            </>
          )}

          {/* Game Over */}
          {phase === 'gameover' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center text-center p-6 bg-black/55 backdrop-blur-md gap-4">
              <div className="w-28 h-28">
                <PetBlobLottie
                  mood={summary?.isNewRecord || score >= 150 ? 'festejo' : 'saludo'}
                  appearance={appearance}
                  className="w-full h-full"
                />
              </div>

              <div>
                {summary?.isNewRecord && (
                  <div className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300 mb-2">
                    <LucideTrophy size={13} /> ¡Nuevo Récord Personal!
                  </div>
                )}
                <h3 className="pet-font-display font-bold text-3xl text-white">¡Partida terminada!</h3>
                <div className="pet-font-display font-bold text-5xl text-[#b4cd02] tabular-nums mt-1">
                  {score.toLocaleString('es-UY')}
                </div>
              </div>

              <div className="w-full max-w-xs rounded-2xl bg-white/8 border border-white/12 p-3.5 flex items-center justify-around">
                <div className="text-center">
                  <div className="text-[11px] text-white/55">SaltoCoins</div>
                  <div className="pet-font-display font-bold text-lg text-amber-300 flex items-center justify-center gap-1 tabular-nums">
                    <LucideCoins size={15} /> {submitting ? '…' : `+${summary?.coinsEarned ?? 0}`}
                  </div>
                </div>
                <div className="w-px h-8 bg-white/12" />
                <div className="text-center">
                  <div className="text-[11px] text-white/55">Experiencia</div>
                  <div className="pet-font-display font-bold text-lg text-violet-300 tabular-nums">
                    {submitting ? '…' : `+${summary?.xpAdded ?? 0} XP`}
                  </div>
                </div>
              </div>

              <div className="flex gap-3 w-full max-w-xs">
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
