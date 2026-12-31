import { useEffect, useState } from "preact/hooks";

interface VoteCountdownProps {
  openTimestamp: number;
  closeTimestamp: number;
  userName?: string | null;
}

const pad = (n: number) => n.toString().padStart(2, "0");

export const VoteCountdown = ({ openTimestamp, closeTimestamp, userName }: VoteCountdownProps) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (now >= closeTimestamp) return null;

  const name = userName ? <span class="font-bold text-white">{userName}, </span> : null;

  if (now >= openTimestamp) {
    return (
      <span class="font-rubik text-xs md:text-sm text-white/80 group-hover:text-white transition-colors text-center">
        {name}¡las votaciones están abiertas!
      </span>
    );
  }

  const diff = openTimestamp - now;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);
  const countdown = `${days > 0 ? `${days}d ` : ""}${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

  return (
    <span class="font-rubik text-xs md:text-sm text-white/80 group-hover:text-white transition-colors text-center">
      {name ? <>{name}las votaciones abren en </> : "Las votaciones abren en "}
      <span class="font-bold text-white tabular-nums">{countdown}</span>
    </span>
  );
};
