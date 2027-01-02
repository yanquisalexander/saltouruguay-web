import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { actions } from 'astro:actions';
import { LucideLoader2, LucideRotateCcw, LucideX } from 'lucide-preact';
import { playSound, STREAMER_WARS_SOUNDS } from '@/consts/Sounds';
import { PUSHER_CHANNELS_DUO, PUSHER_EVENTS_DUO } from '@/consts/pusher';
import { pusherService } from '@/services/pusher.client';
import { petToast } from '@/utils/petToast';
import { BLOB_BODY_PRESETS, BLOB_HEADPHONE_PRESETS, RANDOM_PET_NAMES } from '@/consts/petProgression';
import PetBlobLottie from '../PetBlobLottie';
import type { BlobAppearance, BlobMood } from '@/utils/petBlobLottie';

type DuoChoice = 'rock' | 'paper' | 'scissors';

interface DuoPlayerView {
  userId: number;
  name: string;
  avatar: string | null;
  petName: string | null;
  petAppearance: Partial<BlobAppearance> | null;
  petLevel: number | null;
  score: number;
  picked: boolean;
  choice: DuoChoice | null;
}

interface DuoState {
  id: number;
  instanceId: string;
  status: string;
  round: number;
  player1: DuoPlayerView | null;
  player2: DuoPlayerView | null;
  winnerId: number | null;
  youAre: 1 | 2 | 0;
}

interface PetDuoGameProps {
  instanceId: string;
  appearance: Partial<BlobAppearance>;
  muted?: boolean;
  onClose: () => void;
}

const CHOICES: Array<{ id: DuoChoice; emoji: string; label: string; beats: DuoChoice }> = [
  { id: 'rock', emoji: '✊', label: 'Piedra', beats: 'scissors' },
  { id: 'paper', emoji: '🖐️', label: 'Papel', beats: 'rock' },
  { id: 'scissors', emoji: '✌️', label: 'Tijera', beats: 'paper' },
];

const choiceEmoji = (choice: DuoChoice | null) => CHOICES.find((c) => c.id === choice)?.emoji ?? '❓';
const choiceLabel = (choice: DuoChoice | null) => CHOICES.find((c) => c.id === choice)?.label ?? '—';

function generateCpuPlayer(): DuoPlayerView {
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];
  const body = pick(BLOB_BODY_PRESETS);
  const headphones = pick(BLOB_HEADPHONE_PRESETS);
  return {
    userId: -1,
    name: 'CPU',
    avatar: null,
    petName: pick(RANDOM_PET_NAMES),
    petAppearance: {
      bodyColor: body.color,
      footColor: body.foot,
      headphoneColor: headphones.color,
      bandColor: '#2a2d4a',
      hat: pick(['none', 'cap', 'crown', 'beanie', 'antenna', 'visor'] as const),
      glasses: pick(['none', 'none', 'sunglasses', 'nerd', 'cyber'] as const),
      aura: pick(['none', 'none', 'sparkles', 'lime-ring', 'gold'] as const),
    },
    petLevel: 1 + Math.floor(Math.random() * 8),
    score: 0,
    picked: false,
    choice: null,
  };
}

export default function PetDuoGame({ instanceId, appearance, muted = false, onClose }: PetDuoGameProps) {
  const [match, setMatch] = useState<DuoState | null>(null);
  const [loading, setLoading] = useState(true);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [presenceCount, setPresenceCount] = useState(0);
  const [localPick, setLocalPick] = useState<DuoChoice | null>(null);
  const revealedKeyRef = useRef<string | null>(null);

  // Modo CPU (sin rival en la sala): partida local contra un Blob generado al azar
  const [mode, setMode] = useState<'online' | 'cpu'>('online');
  const modeRef = useRef<'online' | 'cpu'>('online');
  const [cpuPlayer, setCpuPlayer] = useState<DuoPlayerView | null>(null);
  const [cpuScores, setCpuScores] = useState({ you: 0, rival: 0 });
  const [cpuRound, setCpuRound] = useState(1);
  const [cpuPhase, setCpuPhase] = useState<'pick' | 'thinking' | 'revealed' | 'finished'>('pick');
  const [cpuYourPick, setCpuYourPick] = useState<DuoChoice | null>(null);
  const [cpuRivalPick, setCpuRivalPick] = useState<DuoChoice | null>(null);
  const cpuTimerRef = useRef<ReturnType<typeof setTimeout>>();

  const changeMode = (next: 'online' | 'cpu') => {
    modeRef.current = next;
    setMode(next);
  };

  useEffect(() => {
    return () => {
      if (cpuTimerRef.current) clearTimeout(cpuTimerRef.current);
    };
  }, []);

  const refresh = async () => {
    if (modeRef.current === 'cpu') return;
    try {
      const { data } = await actions.pet.getDuoState({ instanceId });
      if (data?.state) setMatch(data.state as DuoState);
    } catch {
      // El próximo poll/evento reintenta
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await actions.pet.joinDuo({ instanceId });
        if (error) throw new Error(error.message);
        if (!cancelled && data?.state) setMatch(data.state as DuoState);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'No se pudo entrar al duelo');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [instanceId]);

  // Realtime: el server avisa cambios por Pusher; refetcheamos nuestro estado (perspectiva propia)
  useEffect(() => {
    const channelName = PUSHER_CHANNELS_DUO.MATCH(instanceId);
    const onUpdate = () => void refresh();
    const onSubscribed = (members: any) => {
      if (typeof members?.count === 'number') setPresenceCount(members.count);
    };
    const onMemberAdded = () => setPresenceCount((c) => c + 1);
    const onMemberRemoved = () => setPresenceCount((c) => Math.max(0, c - 1));

    pusherService.bind(channelName, PUSHER_EVENTS_DUO.MATCH_UPDATED, onUpdate);
    pusherService.bind(channelName, 'pusher:subscription_succeeded', onSubscribed);
    pusherService.bind(channelName, 'pusher:member_added', onMemberAdded);
    pusherService.bind(channelName, 'pusher:member_removed', onMemberRemoved);

    const poll = setInterval(() => void refresh(), 4000);

    return () => {
      clearInterval(poll);
      pusherService.unbind(channelName, PUSHER_EVENTS_DUO.MATCH_UPDATED, onUpdate);
      pusherService.unbind(channelName, 'pusher:subscription_succeeded', onSubscribed);
      pusherService.unbind(channelName, 'pusher:member_added', onMemberAdded);
      pusherService.unbind(channelName, 'pusher:member_removed', onMemberRemoved);
      pusherService.unsubscribe(channelName);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instanceId]);

  const you = match?.youAre === 1 ? match.player1 : match?.youAre === 2 ? match.player2 : null;
  const rival = match?.youAre === 1 ? match.player2 : match?.youAre === 2 ? match.player1 : null;
  const bothRevealed = !!you?.choice && !!rival?.choice;

  // Sonido + animación de estado al revelarse una ronda
  useEffect(() => {
    if (!match || !you?.choice || !rival?.choice) return;
    const key = `${match.id}:${match.round}:${match.player1?.score}-${match.player2?.score}:${match.status}`;
    if (revealedKeyRef.current === key) return;
    revealedKeyRef.current = key;
    if (muted) return;
    const youBeatRival = CHOICES.find((c) => c.id === you.choice)?.beats === rival.choice;
    playSound({
      sound:
        you.choice === rival.choice
          ? STREAMER_WARS_SOUNDS.CLICK_SIMON_SAYS
          : youBeatRival
            ? STREAMER_WARS_SOUNDS.SIMON_SAYS_CORRECT
            : STREAMER_WARS_SOUNDS.SIMON_SAYS_ERROR,
      volume: 0.45,
    });
  }, [match, you?.choice, rival?.choice, muted]);

  const submitChoice = async (choice: DuoChoice) => {
    if (picking || !match) return;
    setPicking(true);
    setLocalPick(choice);
    try {
      const { data, error } = await actions.pet.submitDuoChoice({ instanceId, choice });
      if (error) throw new Error(error.message);
      if (data?.state) setMatch(data.state as DuoState);
    } catch (e: any) {
      setLocalPick(null);
      petToast.error(e?.message || 'No se pudo registrar tu elección');
    } finally {
      setPicking(false);
    }
  };

  const handleRematch = async () => {
    setPicking(true);
    setError(null);
    try {
      const { data, error } = await actions.pet.joinDuo({ instanceId });
      if (error) throw new Error(error.message);
      if (data?.state) setMatch(data.state as DuoState);
    } catch (e: any) {
      setError(e?.message || 'No se pudo crear la revancha');
    } finally {
      setPicking(false);
    }
  };

  const startCpuMatch = () => {
    if (cpuTimerRef.current) clearTimeout(cpuTimerRef.current);
    setCpuPlayer(generateCpuPlayer());
    setCpuScores({ you: 0, rival: 0 });
    setCpuRound(1);
    setCpuYourPick(null);
    setCpuRivalPick(null);
    setCpuPhase('pick');
    changeMode('cpu');
  };

  const cpuPick = (choice: DuoChoice) => {
    if (cpuPhase !== 'pick') return;
    setCpuYourPick(choice);
    setCpuPhase('thinking');
    if (cpuTimerRef.current) clearTimeout(cpuTimerRef.current);
    cpuTimerRef.current = setTimeout(() => {
      const rivalChoice = CHOICES[Math.floor(Math.random() * CHOICES.length)].id;
      setCpuRivalPick(rivalChoice);
      const beats = CHOICES.find((c) => c.id === choice)?.beats;
      const youWon = beats === rivalChoice;
      const tied = choice === rivalChoice;
      const nextYou = cpuScores.you + (youWon ? 1 : 0);
      const nextRival = cpuScores.rival + (!tied && !youWon ? 1 : 0);
      setCpuScores({ you: nextYou, rival: nextRival });
      if (!muted) {
        playSound({
          sound: tied
            ? STREAMER_WARS_SOUNDS.CLICK_SIMON_SAYS
            : youWon
              ? STREAMER_WARS_SOUNDS.SIMON_SAYS_CORRECT
              : STREAMER_WARS_SOUNDS.SIMON_SAYS_ERROR,
          volume: 0.45,
        });
      }
      setCpuPhase(nextYou >= 3 || nextRival >= 3 ? 'finished' : 'revealed');
    }, 750 + Math.random() * 500);
  };

  const cpuNextRound = () => {
    setCpuRound((r) => r + 1);
    setCpuYourPick(null);
    setCpuRivalPick(null);
    setCpuPhase('pick');
  };

  const isFinished = match?.status === 'finished';
  const youWonMatch = isFinished && match.winnerId != null && you && match.winnerId === you.userId;
  const roundOutcome = bothRevealed
    ? you!.choice === rival!.choice
      ? 'tie'
      : CHOICES.find((c) => c.id === you!.choice)?.beats === rival!.choice
        ? 'win'
        : 'lose'
    : null;

  const moodForPlayer = (player: DuoPlayerView | null, isYou: boolean): BlobMood => {
    if (!player) return 'jugando';
    if (isFinished) return match.winnerId === player.userId ? 'festejo' : 'saludo';
    if (bothRevealed && you?.choice && rival?.choice) {
      if (you.choice === rival.choice) return 'jugando';
      const youWonRound = CHOICES.find((c) => c.id === you.choice)?.beats === rival.choice;
      return isYou ? (youWonRound ? 'festejo' : 'llanto') : youWonRound ? 'llanto' : 'festejo';
    }
    return 'jugando';
  };

  const cpuYouView: DuoPlayerView | null = you ? { ...you, score: cpuScores.you } : null;
  const cpuRivalView: DuoPlayerView | null = cpuPlayer
    ? {
        ...cpuPlayer,
        score: cpuScores.rival,
        picked: cpuPhase !== 'pick',
        choice: cpuPhase === 'revealed' || cpuPhase === 'finished' ? cpuRivalPick : null,
      }
    : null;
  const cpuOutcome =
    cpuYourPick && cpuRivalPick
      ? cpuYourPick === cpuRivalPick
        ? 'tie'
        : CHOICES.find((c) => c.id === cpuYourPick)?.beats === cpuRivalPick
          ? 'win'
          : 'lose'
      : null;

  const playerCard = (player: DuoPlayerView | null, label: string, isYou: boolean) => (
    <div
      className={`flex flex-1 flex-col items-center gap-1.5 rounded-3xl border p-3.5 ${
        isYou ? 'border-[#b4cd02]/50 bg-[#b4cd02]/10' : 'border-white/12 bg-white/5'
      }`}
    >
      {player?.petAppearance ? (
        <div className="relative h-16 w-16 shrink-0">
          <PetBlobLottie
            mood={moodForPlayer(player, isYou)}
            appearance={player.petAppearance}
            className="h-full w-full"
          />
          {player.avatar && (
            <img
              src={player.avatar}
              alt={player.name}
              className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-full border-2 border-[#1b102b] object-cover"
            />
          )}
        </div>
      ) : player?.avatar ? (
        <img
          src={player.avatar}
          alt={player.name}
          className="h-12 w-12 rounded-full border border-white/20 object-cover"
        />
      ) : (
        <div className="pet-font-display flex h-12 w-12 items-center justify-center rounded-full bg-[#9146ff]/30 text-base font-bold text-white">
          {player ? player.name.slice(0, 2).toUpperCase() : '…'}
        </div>
      )}
      <div className="max-w-full truncate text-sm font-bold text-white">{player ? player.name : label}</div>
      <div className="max-w-full truncate text-[10px] font-semibold text-white/45">
        {player?.petName ? `Blob ${player.petName} · Nv ${player.petLevel ?? 1}` : 'Sin Blob adoptado'}
      </div>
      <div className="pet-font-display text-2xl font-bold tabular-nums text-[#b4cd02]">{player?.score ?? 0}</div>
      {isYou && <span className="rounded-full bg-[#b4cd02] px-2 py-0.5 text-[9px] font-black text-[#101a02]">VOS</span>}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060109]/92 p-3 backdrop-blur-lg sm:p-4">
      <div
        className="relative flex w-full max-w-md flex-col overflow-hidden rounded-[32px] border border-white/15 shadow-2xl"
        style={{
          height: 'min(640px, 92dvh)',
          background:
            'radial-gradient(ellipse 80% 50% at 50% 0%, rgba(255, 79, 139, 0.18), transparent 65%), linear-gradient(180deg, #1b102b 0%, #0b0716 100%)',
        }}
      >
        <div className="z-20 flex items-center justify-between border-b border-white/10 bg-black/30 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">👥</span>
            <span className="pet-font-display text-lg font-bold text-white">Duelo Saltano</span>
            <span className="rounded-full bg-[#ff4f8b]/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-[#ff8fb5]">
              Solo Discord
            </span>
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

        <div className="relative flex flex-1 flex-col items-center justify-center gap-4 overflow-y-auto p-5 pet-scroll">
          {mode === 'cpu' && cpuPlayer ? (
            <>
              <div className="flex w-full max-w-sm items-stretch gap-2.5">
                {playerCard(cpuYouView, 'Vos', true)}
                <div className="pet-font-display flex items-center text-lg font-bold text-white/40">VS</div>
                {playerCard(cpuRivalView, 'CPU', false)}
              </div>

              <div className="text-xs font-bold uppercase tracking-wider text-white/50">
                Ronda {cpuRound} · Primero a 3 · 🤖 vs CPU
              </div>

              {cpuPhase === 'finished' ? (
                <>
                  <div className="h-28 w-28">
                    <PetBlobLottie
                      mood={cpuScores.you >= 3 ? 'festejo' : 'saludo'}
                      appearance={appearance}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="text-center">
                    <h3 className="pet-font-display text-2xl font-bold text-white">
                      {cpuScores.you >= 3 ? '🏆 ¡Le ganaste a la máquina!' : `🤖 ${cpuPlayer.petName} ganó el duelo`}
                    </h3>
                    <p className="mt-1 text-sm text-white/60">
                      Última ronda: vos {choiceEmoji(cpuYourPick)} {choiceLabel(cpuYourPick)} · CPU{' '}
                      {choiceEmoji(cpuRivalPick)} {choiceLabel(cpuRivalPick)}
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={startCpuMatch}
                      className="pet-btn-tactile pet-font-display flex items-center gap-2 rounded-2xl bg-[#7dd3fc] px-6 py-3 font-bold text-[#06202e] shadow-[0_4px_0_#0369a1]"
                    >
                      <LucideRotateCcw size={17} /> Nuevo Blob CPU
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        changeMode('online');
                        void refresh();
                      }}
                      className="pet-btn-tactile rounded-2xl bg-white/10 px-5 py-3 text-sm font-bold text-white hover:bg-white/20"
                    >
                      Sala online
                    </button>
                  </div>
                </>
              ) : cpuPhase === 'revealed' ? (
                <>
                  <div className="flex items-center gap-4">
                    <span className="text-6xl leading-none">{choiceEmoji(cpuYourPick)}</span>
                    <span className="pet-font-display text-xl font-bold text-white/40">vs</span>
                    <span className="text-6xl leading-none">{choiceEmoji(cpuRivalPick)}</span>
                  </div>
                  <div
                    className={`pet-font-display text-center text-2xl font-bold ${
                      cpuOutcome === 'win' ? 'text-[#b4cd02]' : cpuOutcome === 'lose' ? 'text-rose-300' : 'text-white/80'
                    }`}
                  >
                    {cpuOutcome === 'win' ? '🎉 ¡Ganaste la ronda!' : cpuOutcome === 'lose' ? 'Ay… ganó la máquina' : '🤝 ¡Empate!'}
                  </div>
                  <button
                    type="button"
                    onClick={cpuNextRound}
                    className="pet-btn-tactile pet-font-display rounded-2xl bg-[#7dd3fc] px-7 py-3 font-bold text-[#06202e] shadow-[0_4px_0_#0369a1]"
                  >
                    Siguiente ronda →
                  </button>
                </>
              ) : cpuPhase === 'thinking' ? (
                <>
                  <div className="text-6xl leading-none">{choiceEmoji(cpuYourPick)}</div>
                  <p className="text-center text-sm font-semibold text-white/75">
                    🤖 {cpuPlayer.petName} está pensando…
                  </p>
                </>
              ) : (
                <>
                  <p className="pet-font-display text-lg font-bold text-white">¡Elegí tu jugada!</p>
                  <div className="flex gap-3">
                    {CHOICES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => cpuPick(c.id)}
                        className="pet-btn-tactile flex h-24 w-24 flex-col items-center justify-center gap-1.5 rounded-3xl border border-white/15 bg-white/8 text-white transition-transform hover:scale-105"
                        aria-label={c.label}
                      >
                        <span className="text-5xl leading-none">{c.emoji}</span>
                        <span className="text-xs font-bold">{c.label}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          ) : loading ? (
            <>
              <LucideLoader2 className="animate-spin text-[#ff4f8b]" size={36} />
              <p className="text-sm text-white/70">Entrando a la sala…</p>
            </>
          ) : error ? (
            <>
              <div className="text-4xl">🥺</div>
              <p className="max-w-xs text-center text-sm font-medium text-white/75">{error}</p>
              <button
                type="button"
                onClick={() => void handleRematch()}
                className="pet-btn-tactile pet-font-display flex items-center gap-2 rounded-2xl bg-[#b4cd02] px-6 py-3 font-bold text-[#101a02] shadow-[0_4px_0_#7e9100]"
              >
                <LucideRotateCcw size={16} /> Reintentar
              </button>
            </>
          ) : !match || match.youAre === 0 ? (
            <p className="max-w-xs text-center text-sm text-white/70">
              Esta sala ya tiene dos jugadores. Esperá a que terminen y abrí el duelo de nuevo.
            </p>
          ) : (
            <>
              <div className="flex w-full max-w-sm items-stretch gap-2.5">
                {playerCard(you, 'Vos', true)}
                <div className="pet-font-display flex items-center text-lg font-bold text-white/40">VS</div>
                {playerCard(rival, 'Rival', false)}
              </div>

              <div className="text-xs font-bold uppercase tracking-wider text-white/50">
                Ronda {match.round} · Primero a 3
                {presenceCount > 0 ? ` · 👥 ${presenceCount} en la sala` : ''}
              </div>

              {isFinished ? (
                <>
                  <div className="h-28 w-28">
                    <PetBlobLottie mood={youWonMatch ? 'festejo' : 'saludo'} appearance={appearance} className="h-full w-full" />
                  </div>
                  <div className="text-center">
                    <h3 className="pet-font-display text-2xl font-bold text-white">
                      {youWonMatch ? '🏆 ¡Ganaste el duelo!' : `🏆 ${rival?.name ?? 'Tu rival'} ganó el duelo`}
                    </h3>
                    {bothRevealed && (
                      <p className="mt-1 text-sm text-white/60">
                        Última ronda: vos {choiceEmoji(you!.choice)} {choiceLabel(you!.choice)} · rival{' '}
                        {choiceEmoji(rival!.choice)} {choiceLabel(rival!.choice)}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={picking}
                    onClick={() => void handleRematch()}
                    className="pet-btn-tactile pet-font-display flex items-center gap-2 rounded-2xl bg-[#b4cd02] px-7 py-3 font-bold text-[#101a02] shadow-[0_4px_0_#7e9100] disabled:opacity-50"
                  >
                    <LucideRotateCcw size={17} /> Revancha
                  </button>
                </>
              ) : !rival ? (
                <>
                  <div className="h-24 w-24">
                    <PetBlobLottie mood="jugando" appearance={appearance} className="h-full w-full" />
                  </div>
                  <p className="max-w-xs text-center text-sm text-white/75">
                    🕐 Esperando a que otra persona abra el duelo en esta sala de voz…
                  </p>
                  <button
                    type="button"
                    onClick={startCpuMatch}
                    className="pet-btn-tactile pet-font-display rounded-2xl bg-[#7dd3fc] px-6 py-3 font-bold text-[#06202e] shadow-[0_4px_0_#0369a1]"
                  >
                    🤖 Jugar vs la máquina
                  </button>
                  <p className="text-[11px] text-white/40">
                    Un Blob CPU al azar te espera si no hay rival en la sala.
                  </p>
                </>
              ) : bothRevealed ? (
                <>
                  <div className="flex items-center gap-4">
                    <span className="text-6xl leading-none">{choiceEmoji(you!.choice)}</span>
                    <span className="pet-font-display text-xl font-bold text-white/40">vs</span>
                    <span className="text-6xl leading-none">{choiceEmoji(rival!.choice)}</span>
                  </div>
                  <div
                    className={`pet-font-display text-center text-2xl font-bold ${
                      roundOutcome === 'win' ? 'text-[#b4cd02]' : roundOutcome === 'lose' ? 'text-rose-300' : 'text-white/80'
                    }`}
                  >
                    {roundOutcome === 'win' ? '🎉 ¡Ganaste la ronda!' : roundOutcome === 'lose' ? 'Ay… ganó tu rival' : '🤝 ¡Empate!'}
                  </div>
                  <p className="text-xs font-semibold text-white/55">Elegí de nuevo para la próxima ronda 👇</p>
                  <div className="flex gap-3">
                    {CHOICES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        disabled={picking}
                        onClick={() => void submitChoice(c.id)}
                        className="pet-btn-tactile flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-3xl bg-white/8 text-white transition-transform hover:scale-105 disabled:opacity-50 border border-white/15"
                        aria-label={c.label}
                      >
                        <span className="text-4xl leading-none">{c.emoji}</span>
                        <span className="text-[11px] font-bold">{c.label}</span>
                      </button>
                    ))}
                  </div>
                </>
              ) : you!.picked ? (
                <>
                  <div className="text-6xl leading-none">{choiceEmoji(localPick)}</div>
                  <p className="max-w-xs text-center text-sm text-white/75">
                    🔒 Tu elección quedó bloqueada{localPick ? (
                      <>
                        {' '}(<strong className="text-white">{choiceLabel(localPick)}</strong>)
                      </>
                    ) : (
                      ''
                    )}{' '}
                    — esperando a tu rival…
                  </p>
                  {rival.picked && <p className="text-xs font-semibold text-sky-300">👀 Tu rival ya eligió</p>}
                </>
              ) : (
                <>
                  <p className="pet-font-display text-lg font-bold text-white">¡Elegí tu jugada!</p>
                  <div className="flex gap-3">
                    {CHOICES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        disabled={picking}
                        onClick={() => void submitChoice(c.id)}
                        className="pet-btn-tactile flex h-24 w-24 flex-col items-center justify-center gap-1.5 rounded-3xl bg-white/8 text-white transition-transform hover:scale-105 disabled:opacity-50 border border-white/15"
                        aria-label={c.label}
                      >
                        <span className="text-5xl leading-none">{c.emoji}</span>
                        <span className="text-xs font-bold">{c.label}</span>
                      </button>
                    ))}
                  </div>
                  {rival.picked && (
                    <p className="text-xs font-semibold text-sky-300">👀 Tu rival ya eligió — ¡apurate!</p>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
