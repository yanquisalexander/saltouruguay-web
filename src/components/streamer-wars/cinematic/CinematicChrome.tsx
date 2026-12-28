interface LetterboxBarsProps {
  /** Height class for desktop/mobile bars */
  size?: "sm" | "md" | "lg";
  animate?: boolean;
  accent?: boolean;
  zIndex?: string;
}

const BAR_HEIGHTS = {
  sm: "h-8 md:h-12",
  md: "h-12 md:h-20",
  lg: "h-16 md:h-24",
} as const;

export const LetterboxBars = ({
  size = "md",
  animate = true,
  accent = true,
  zIndex = "z-20",
}: LetterboxBarsProps) => {
  const h = BAR_HEIGHTS[size];
  return (
    <>
      <div
        aria-hidden="true"
        class={`pointer-events-none fixed inset-x-0 top-0 ${h} ${zIndex} bg-black ${animate ? "sw-letterbox-top" : ""}`}
      >
        {accent && (
          <div class="absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent via-[#b4cd02]/30 to-transparent" />
        )}
      </div>
      <div
        aria-hidden="true"
        class={`pointer-events-none fixed inset-x-0 bottom-0 ${h} ${zIndex} bg-black ${animate ? "sw-letterbox-bottom" : ""}`}
      >
        {accent && (
          <div class="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-[#b4cd02]/30 to-transparent" />
        )}
      </div>
    </>
  );
};

interface CornerBracketsProps {
  /** Inset offset class from viewport edges */
  inset?: string;
  colorClass?: string;
  zIndex?: string;
}

export const CornerBrackets = ({
  inset = "inset-6 md:inset-10",
  colorClass = "border-[#b4cd02]/35",
  zIndex = "z-30",
}: CornerBracketsProps) => (
  <div aria-hidden="true" class={`pointer-events-none fixed ${inset} ${zIndex}`}>
    <span class={`absolute top-0 left-0 size-5 border-t-2 border-l-2 ${colorClass}`} />
    <span class={`absolute top-0 right-0 size-5 border-t-2 border-r-2 ${colorClass}`} />
    <span class={`absolute bottom-0 left-0 size-5 border-b-2 border-l-2 ${colorClass}`} />
    <span class={`absolute bottom-0 right-0 size-5 border-b-2 border-r-2 ${colorClass}`} />
  </div>
);

interface SquidMarksProps {
  className?: string;
  size?: number;
  strokeColor?: string;
  strokeWidth?: number;
  animated?: boolean;
}

export const SquidMarks = ({
  className = "",
  size = 18,
  strokeColor = "#b4cd02",
  strokeWidth = 1.6,
  animated = true,
}: SquidMarksProps) => {
  const anim = animated ? "sw-shape-drift" : "";
  return (
    <div
      aria-hidden="true"
      class={`flex items-center justify-center gap-4 select-none pointer-events-none ${className}`}
    >
      {/* Circle */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        class={anim}
        style={animated ? { animationDelay: "0s" } : undefined}
      >
        <circle cx="12" cy="12" r="9" stroke={strokeColor} stroke-width={strokeWidth} />
      </svg>
      {/* Triangle */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        class={anim}
        style={animated ? { animationDelay: "0.7s" } : undefined}
      >
        <polygon points="12,3 21.5,20 2.5,20" stroke={strokeColor} stroke-width={strokeWidth} />
      </svg>
      {/* Square */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        class={anim}
        style={animated ? { animationDelay: "1.4s" } : undefined}
      >
        <rect x="3.5" y="3.5" width="17" height="17" stroke={strokeColor} stroke-width={strokeWidth} />
      </svg>
    </div>
  );
};

interface FilmOverlayProps {
  glowColor?: string;
  scanBeam?: boolean;
  grainOpacity?: string;
  scanlineOpacity?: string;
  zIndex?: string;
}

export const FilmOverlay = ({
  glowColor = "rgba(180,205,2,0.08)",
  scanBeam = true,
  grainOpacity = "opacity-[0.045]",
  scanlineOpacity = "opacity-25",
  zIndex = "z-10",
}: FilmOverlayProps) => (
  <div aria-hidden="true" class={`pointer-events-none fixed inset-0 overflow-hidden ${zIndex}`}>
    {/* Ambient radial green spotlight */}
    <div
      class="absolute inset-0 sw-glow-breathe"
      style={{
        background: `radial-gradient(ellipse 65% 55% at 50% 50%, ${glowColor} 0%, transparent 70%)`,
      }}
    />
    {/* Film vignette */}
    <div
      class="absolute inset-0"
      style={{
        background: "radial-gradient(circle at center, transparent 42%, rgba(0,0,0,0.82) 100%)",
      }}
    />
    {/* CRT scanlines */}
    <div class={`absolute inset-0 sw-scanlines ${scanlineOpacity}`} />
    {/* Subtle analog grain */}
    <div class={`absolute inset-0 sw-film-grain mix-blend-screen ${grainOpacity}`} />
    {/* Sweeping light beam */}
    {scanBeam && (
      <div
        class="absolute inset-x-0 top-0 h-28 sw-scanline-sweep"
        style={{
          background:
            "linear-gradient(to bottom, transparent 0%, rgba(180,205,2,0.05) 50%, transparent 100%)",
        }}
      />
    )}
  </div>
);
