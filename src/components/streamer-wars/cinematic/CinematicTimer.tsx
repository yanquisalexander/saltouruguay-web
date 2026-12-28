import { useEffect, useRef, useState } from "preact/hooks";
import { MOOD_STYLES, type Mood } from "./moods";

interface CinematicTimerProps {
  totalSeconds: number;
  mood?: Mood;
}

export const CinematicTimer = ({ totalSeconds, mood = "neutral" }: CinematicTimerProps) => {
  const [display, setDisplay] = useState({ minutes: 0, seconds: 0 });
  const startRef = useRef(0);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    startRef.current = performance.now();
    const totalMs = totalSeconds * 1000;

    const update = (now: number) => {
      const elapsed = now - startRef.current;
      const remaining = Math.max(0, totalMs - elapsed);
      const secs = Math.ceil(remaining / 1000);
      setDisplay({
        minutes: Math.floor(secs / 60),
        seconds: secs % 60,
      });
      if (remaining > 0) {
        frameRef.current = requestAnimationFrame(update);
      }
    };

    frameRef.current = requestAnimationFrame(update);

    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [totalSeconds]);

  const colorClass = MOOD_STYLES[mood].timerColor;
  const dotColor =
    mood === "danger"
      ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.9)]"
      : mood === "warning"
        ? "bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.9)]"
        : "bg-[#b4cd02] shadow-[0_0_8px_rgba(180,205,2,0.85)]";

  return (
    <div
      className={`fixed top-4 md:top-6 right-6 md:right-10 z-10001 flex items-center gap-2.5 px-3 py-1.5 bg-black/50 backdrop-blur-xs border border-white/10 font-mono text-sm tracking-[0.2em] tabular-nums ${colorClass}`}
    >
      <span className={`size-2 rounded-full animate-pulse ${dotColor}`} aria-hidden="true" />
      <span>
        {display.minutes.toString().padStart(2, "0")}:
        {display.seconds.toString().padStart(2, "0")}
      </span>
    </div>
  );
};
