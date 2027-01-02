import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { LucideTrophy, LucideX, LucidePlay, LucideRotateCcw, LucideCoins, LucideArrowUp } from 'lucide-preact';
import { playSound, STREAMER_WARS_SOUNDS } from '@/consts/Sounds';
import PetBlobLottie from '../PetBlobLottie';
import type { BlobAppearance, BlobMood } from '@/utils/petBlobLottie';
import type { MinigameSubmitSummary } from './CitrusRainGame';

interface SaltoJumpGameProps {
  appearance: Partial<BlobAppearance>;
  personalBest: number;
  muted?: boolean;
  onFinishRun: (score: number, durationMs: number) => Promise<MinigameSubmitSummary | null>;
  onClose: () => void;
}

interface Obstacle {
  id: number;
  x: number; // % 0-110
  type: 'rock' | 'puddle' | 'drone';
  width: number; // %
  height: number; // px relative to ground
  yOffset: number; // px above ground (0 for ground obstacles, >0 for aerial)
}

interface Coin {
  id: number;
  x: number;
  y: number; // px above ground
}

const GRAVITY = 2100; // px/s^2
const JUMP_VELOCITY = 760; // px/s
const DOUBLE_JUMP_VELOCITY = 660;
const GROUND_HEIGHT = 76;

export default function SaltoJumpGame({
  appearance,
  personalBest,
  muted = false,
  onFinishRun,
  onClose,
}: SaltoJumpGameProps) {
  const [phase, setPhase] = useState<'intro' | 'playing' | 'gameover'>('intro');
  const [score, setScore] = useState(0);
  const [playerY, setPlayerY] = useState(0);
  const [isDucking, setIsDucking] = useState(false);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [coins, setCoins] = useState<Coin[]>([]);
  const [blobMood, setBlobMood] = useState<BlobMood>('jugando');
  const [bgOffset, setBgOffset] = useState(0);
  const [summary, setSummary] = useState<MinigameSubmitSummary | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const rafRef = useRef<number>();
  const lastTimeRef = useRef<number>(0);
  const startedAtRef = useRef<number>(0);
  const playerYRef = useRef<number>(0);
  const velYRef = useRef<number>(0);
  const jumpsUsedRef = useRef<number>(0);
  const duckRef = useRef<boolean>(false);
  const speedRef = useRef<number>(48); // % per second
  const spawnTimerRef = useRef<number>(0);
  const coinTimerRef = useRef<number>(0);
  const scoreRef = useRef<number>(0);
  const bgOffsetRef = useRef<number>(0);
  const obstaclesRef = useRef<Obstacle[]>([]);
  const coinsRef = useRef<Coin[]>([]);
  const idRef = useRef<number>(1);
  const finishedRef = useRef<boolean>(false);

  const triggerJump = () => {
    if (phase !== 'playing' || finishedRef.current) return;
    if (jumpsUsedRef.current < 2) {
      velYRef.current = jumpsUsedRef.current === 0 ? JUMP_VELOCITY : DOUBLE_JUMP_VELOCITY;
      jumpsUsedRef.current += 1;
      setBlobMood(jumpsUsedRef.current === 2 ? 'sorpresa' : 'jugando');
      if (!muted) playSound({ sound: STREAMER_WARS_SOUNDS.BUTTON_CLICK, volume: 0.25 });
    }
  };

  const endGame = async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setBlobMood('llanto');
    setPhase('gameover');
    if (!muted) playSound({ sound: STREAMER_WARS_SOUNDS.SIMON_SAYS_ERROR, volume: 0.4 });
    const finalScore = Math.floor(scoreRef.current);
    const durationMs = Math.max(1000, performance.now() - startedAtRef.current);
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
    playerYRef.current = 0;
    velYRef.current = 0;
    jumpsUsedRef.current = 0;
    duckRef.current = false;
    speedRef.current = 46;
    spawnTimerRef.current = 0.6;
    coinTimerRef.current = 1.2;
    scoreRef.current = 0;
    bgOffsetRef.current = 0;
    obstaclesRef.current = [];
    coinsRef.current = [];
    startedAtRef.current = performance.now();
    lastTimeRef.current = performance.now();

    setScore(0);
    setPlayerY(0);
    setIsDucking(false);
    setObstacles([]);
    setCoins([]);
    setSummary(null);
    setBlobMood('jugando');
    setPhase('playing');
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        if (phase === 'playing') triggerJump();
        else if (phase === 'intro') startGame();
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        duckRef.current = true;
        setIsDucking(true);
        if (playerYRef.current > 0 && velYRef.current > -400) {
          velYRef.current = -680; // fast fall
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        duckRef.current = false;
        setIsDucking(false);
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [phase]);

  // Fixed deltaTime physics loop — consistent on 60Hz/120Hz/144Hz
  useEffect(() => {
    if (phase !== 'playing') return;

    const loop = (now: number) => {
      if (finishedRef.current) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      // Speed progression
      speedRef.current = Math.min(92, speedRef.current + dt * 1.45);
      const speed = speedRef.current;

      // Score progression
      scoreRef.current += dt * (speed * 0.48);
      setScore(Math.floor(scoreRef.current));

      // Background parallax scroll
      bgOffsetRef.current = (bgOffsetRef.current + speed * dt * 3.5) % 48;
      setBgOffset(bgOffsetRef.current);

      // Vertical physics
      let ny = playerYRef.current + velYRef.current * dt;
      velYRef.current -= GRAVITY * dt;
      if (ny <= 0) {
        ny = 0;
        velYRef.current = 0;
        if (jumpsUsedRef.current > 0) {
          jumpsUsedRef.current = 0;
          setBlobMood('jugando');
        }
      }
      playerYRef.current = ny;
      setPlayerY(ny);

      // Spawn obstacles
      spawnTimerRef.current -= dt;
      if (spawnTimerRef.current <= 0) {
        const r = Math.random();
        if (r > 0.72 && scoreRef.current > 60) {
          obstaclesRef.current.push({
            id: idRef.current++,
            x: 108,
            type: 'drone',
            width: 9,
            height: 28,
            yOffset: 58,
          });
        } else if (r > 0.35) {
          obstaclesRef.current.push({
            id: idRef.current++,
            x: 108,
            type: 'rock',
            width: 7,
            height: 44,
            yOffset: 0,
          });
        } else {
          obstaclesRef.current.push({
            id: idRef.current++,
            x: 108,
            type: 'puddle',
            width: 11,
            height: 16,
            yOffset: 0,
          });
        }
        spawnTimerRef.current = Math.max(0.75, 1.45 - (speed - 46) * 0.014) + Math.random() * 0.35;
      }

      // Spawn coins
      coinTimerRef.current -= dt;
      if (coinTimerRef.current <= 0) {
        coinsRef.current.push({
          id: idRef.current++,
          x: 108,
          y: Math.random() > 0.5 ? 110 : 48,
        });
        coinTimerRef.current = 1.6 + Math.random() * 1.1;
      }

      // Player hitbox (in % horizontal, px vertical above ground)
      const pLeft = 14;
      const pRight = 23;
      const pBottom = ny;
      const pTop = ny + (duckRef.current ? 38 : 66);

      // Update obstacles & check collisions
      const nextObs: Obstacle[] = [];
      let hit = false;
      for (const obs of obstaclesRef.current) {
        const nx = obs.x - speed * dt;
        const oLeft = nx + 1;
        const oRight = nx + obs.width - 1;
        const oBottom = obs.yOffset;
        const oTop = obs.yOffset + obs.height;

        if (pRight > oLeft && pLeft < oRight && pTop > oBottom && pBottom < oTop) {
          hit = true;
        }
        if (nx > -18) {
          nextObs.push({ ...obs, x: nx });
        }
      }
      obstaclesRef.current = nextObs;
      setObstacles(nextObs);

      if (hit) {
        endGame();
        return;
      }

      // Update coins
      const nextCoins: Coin[] = [];
      for (const c of coinsRef.current) {
        const nx = c.x - speed * dt;
        const overlap = pRight > nx - 3 && pLeft < nx + 5 && pTop > c.y - 8 && pBottom < c.y + 24;
        if (overlap) {
          scoreRef.current += 35;
          setScore(Math.floor(scoreRef.current));
          if (!muted) playSound({ sound: STREAMER_WARS_SOUNDS.SIMON_SAYS_CORRECT, volume: 0.35 });
        } else if (nx > -10) {
          nextCoins.push({ ...c, x: nx });
        }
      }
      coinsRef.current = nextCoins;
      setCoins(nextCoins);

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#060109]/95 backdrop-blur-lg flex items-center justify-center p-3 sm:p-4 select-none"
      onClick={() => phase === 'playing' && triggerJump()}
    >
      <div
        className="w-full max-w-2xl h-[min(460px,82dvh)] rounded-[32px] border border-white/15 shadow-2xl relative overflow-hidden flex flex-col"
        style={{
          background: 'linear-gradient(180deg, #1b0f38 0%, #2d1847 58%, #1a2138 100%)',
        }}
      >
        {/* Header */}
        <div className="px-4 py-3 flex items-center justify-between z-20 bg-black/25 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="text-xl">🏃</span>
            <span className="pet-font-display font-bold text-white text-lg">Salto Jump</span>
          </div>

          <div className="flex items-center gap-3">
            {phase === 'playing' && (
              <span className="pet-font-display font-bold text-2xl text-[#b4cd02] tabular-nums">
                {score}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80"
              aria-label="Salir"
            >
              <LucideX size={18} />
            </button>
          </div>
        </div>

        {/* World */}
        <div className="relative flex-1 overflow-hidden">
          {/* Parallax Moon & Skyline */}
          <div className="absolute top-6 right-12 w-14 h-14 rounded-full bg-[#e5be6a]/85 shadow-[0_0_45px_rgba(229,190,106,0.45)]" />
          <div
            className="absolute left-0 right-0 h-20 opacity-25"
            style={{
              bottom: `${GROUND_HEIGHT}px`,
              backgroundImage:
                'linear-gradient(180deg, transparent 40%, #090517 40%), linear-gradient(90deg, #140c29 0%, #140c29 22%, transparent 22%, transparent 28%, #190e33 28%, #190e33 55%, transparent 55%, transparent 62%, #120b24 62%, #120b24 92%, transparent 92%)',
              backgroundSize: '260px 100%',
              backgroundPositionX: `-${bgOffset * 1.4}px`,
            }}
          />

          {/* Player Blob */}
          <div
            className="absolute will-change-transform z-10 pointer-events-none"
            style={{
              left: '12%',
              bottom: `${GROUND_HEIGHT - 8}px`,
              transform: `translateY(-${playerY}px) scaleY(${isDucking ? 0.68 : 1}) scaleX(${isDucking ? 1.18 : 1})`,
              transformOrigin: 'bottom center',
            }}
          >
            <PetBlobLottie mood={blobMood} appearance={appearance} size={96} />
          </div>

          {/* Obstacles */}
          {obstacles.map((obs) => (
            <div
              key={obs.id}
              className="absolute flex items-end justify-center pointer-events-none"
              style={{
                left: `${obs.x}%`,
                width: `${obs.width}%`,
                bottom: `${GROUND_HEIGHT + obs.yOffset}px`,
                height: `${obs.height}px`,
              }}
            >
              {obs.type === 'rock' && (
                <div className="w-full h-full bg-slate-600 rounded-t-2xl border-2 border-slate-400/70 shadow-lg flex items-center justify-center text-lg">
                  🪨
                </div>
              )}
              {obs.type === 'puddle' && (
                <div className="w-full h-4 bg-sky-400/80 rounded-full blur-[1px] shadow-[0_0_16px_rgba(56,189,248,0.65)]" />
              )}
              {obs.type === 'drone' && (
                <div className="w-full h-full flex items-center justify-center text-2xl animate-bounce">
                  🦇
                </div>
              )}
            </div>
          ))}

          {/* Coins */}
          {coins.map((c) => (
            <div
              key={c.id}
              className="absolute w-7 h-7 rounded-full bg-amber-400 border-2 border-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.75)] flex items-center justify-center text-xs font-black text-amber-950 pointer-events-none"
              style={{
                left: `${c.x}%`,
                bottom: `${GROUND_HEIGHT + c.y}px`,
              }}
            >
              $
            </div>
          ))}

          {/* Scrolling Ground */}
          <div
            className="absolute bottom-0 left-0 right-0 border-t-4 border-[#b4cd02]/80"
            style={{
              height: `${GROUND_HEIGHT}px`,
              background: 'linear-gradient(180deg, #1a2d20 0%, #0d1712 100%)',
            }}
          >
            <div
              className="w-full h-full opacity-25"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(90deg, #b4cd02 0px, #b4cd02 12px, transparent 12px, transparent 48px)',
                backgroundPositionX: `-${bgOffset}px`,
                height: '8px',
              }}
            />
          </div>

          {/* Intro Overlay */}
          {phase === 'intro' && (
            <div
              className="absolute inset-0 z-30 bg-black/55 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-16 h-16 rounded-2xl bg-[#9146ff] flex items-center justify-center shadow-lg">
                <LucideArrowUp size={34} className="text-white" />
              </div>
              <h2 className="pet-font-display font-bold text-3xl text-white">Salto Jump</h2>
              <p className="text-xs sm:text-sm text-white/75 max-w-xs">
                Tocá o presioná <strong>Espacio / ↑</strong> para saltar (¡hay doble salto!).
                <br />Usá <strong>↓</strong> para agacharte o caer rápido.
              </p>
              {personalBest > 0 && (
                <div className="text-xs font-bold text-amber-300 bg-amber-400/15 border border-amber-400/30 px-3 py-1 rounded-full">
                  Tu récord: {personalBest.toLocaleString('es-UY')} pts
                </div>
              )}
              <button
                type="button"
                onClick={startGame}
                className="pet-btn-tactile mt-1 px-8 py-3 rounded-2xl bg-[#b4cd02] text-[#101a02] pet-font-display font-bold text-lg shadow-[0_4px_0_#7e9100] flex items-center gap-2"
              >
                <LucidePlay size={20} fill="currentColor" /> Jugar
              </button>
            </div>
          )}

          {/* Game Over */}
          {phase === 'gameover' && (
            <div
              className="absolute inset-0 z-30 bg-black/68 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              {summary?.isNewRecord && (
                <div className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300">
                  <LucideTrophy size={13} /> ¡Nuevo Récord Personal!
                </div>
              )}
              <h3 className="pet-font-display font-bold text-3xl text-white">¡Buen intento!</h3>
              <div className="pet-font-display font-bold text-5xl text-[#b4cd02] tabular-nums">
                {score.toLocaleString('es-UY')}
              </div>

              <div className="w-full max-w-xs rounded-2xl bg-white/8 border border-white/12 p-3 flex items-center justify-around">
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

              <div className="flex gap-3 w-full max-w-xs mt-1">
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

          {/* Subtle tap hint */}
          {phase === 'playing' && (
            <div className="absolute top-3 left-4 text-[10px] font-bold uppercase tracking-widest text-white/45 pointer-events-none">
              Espacio / Tap · Doble salto
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
