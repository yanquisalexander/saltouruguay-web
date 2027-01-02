import { h } from 'preact';
import { useEffect, useRef, useMemo } from 'preact/hooks';
import lottie, { type AnimationItem } from 'lottie-web';
import {
  buildBlobAnimationData,
  type BlobAppearance,
  type BlobMood,
} from '@/utils/petBlobLottie';

interface PetBlobLottieProps {
  mood: BlobMood;
  appearance?: Partial<BlobAppearance> | any;
  className?: string;
  size?: number;
  loop?: boolean;
  speed?: number;
  autoplay?: boolean;
  onComplete?: () => void;
  ariaLabel?: string;
}

export default function PetBlobLottie({
  mood,
  appearance,
  className = '',
  size,
  loop = true,
  speed = 1,
  autoplay = true,
  onComplete,
  ariaLabel = 'Mascota Saltana',
}: PetBlobLottieProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<AnimationItem | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Serialize appearance so identical objects don't rebuild the animation
  const appearanceKey = useMemo(() => JSON.stringify(appearance || {}), [appearance]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const animationData = buildBlobAnimationData(mood, appearance);

    // Destroy previous instance safely
    if (animRef.current) {
      animRef.current.destroy();
      animRef.current = null;
    }

    const anim = lottie.loadAnimation({
      container: el,
      renderer: 'svg',
      loop: prefersReduced ? false : loop,
      autoplay: prefersReduced ? false : autoplay,
      animationData,
      rendererSettings: {
        preserveAspectRatio: 'xMidYMid meet',
        progressiveLoad: false,
      },
    });

    anim.setSpeed(speed);

    if (prefersReduced) {
      // Frame expresivo legible cuando reduced-motion está activo
      anim.goToAndStop(30, true);
    }

    const handleComplete = () => {
      onCompleteRef.current?.();
    };

    if (!loop) {
      anim.addEventListener('complete', handleComplete);
    }

    animRef.current = anim;

    return () => {
      if (!loop) {
        anim.removeEventListener('complete', handleComplete);
      }
      anim.destroy();
      if (animRef.current === anim) animRef.current = null;
    };
  }, [mood, appearanceKey, loop, autoplay, speed]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      className={`select-none pointer-events-none ${className}`}
      style={
        size
          ? { width: `${size}px`, height: `${size}px` }
          : undefined
      }
    />
  );
}
