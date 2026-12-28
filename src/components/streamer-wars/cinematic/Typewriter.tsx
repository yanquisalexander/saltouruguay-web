import { useEffect, useRef, useState } from "preact/hooks";
import { playTick } from "@/consts/Sounds";

interface TypewriterProps {
  text: string;
  speed?: number;
  className?: string;
  cursorClassName?: string;
  onComplete?: () => void;
}

export const Typewriter = ({
  text,
  speed = 35,
  className = "font-mono text-center text-white text-base md:text-lg leading-relaxed tracking-wide",
  cursorClassName = "bg-[#b4cd02] shadow-[0_0_8px_rgba(180,205,2,0.8)]",
  onComplete,
}: TypewriterProps) => {
  const [displayedCount, setDisplayedCount] = useState(0);
  const intervalRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    setDisplayedCount(0);

    // Play tick only at spaces to avoid noise
    intervalRef.current = window.setInterval(() => {
      setDisplayedCount((prev) => {
        if (prev >= text.length) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          onCompleteRef.current?.();
          return prev;
        }
        if (prev > 0 && text[prev] === " ") {
          playTick();
        }
        return prev + 1;
      });
    }, speed);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [text, speed]);

  if (!text) return null;

  const visible = text.slice(0, displayedCount);
  const done = displayedCount >= text.length;

  return (
    <span className={className} style={{ textShadow: "0 2px 12px rgba(0,0,0,0.9)" }}>
      {visible}
      {!done && (
        <span
          aria-hidden="true"
          className={`inline-block w-[3px] h-[1em] align-middle ml-1 animate-pulse ${cursorClassName}`}
        />
      )}
    </span>
  );
};
