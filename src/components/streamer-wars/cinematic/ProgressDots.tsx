interface ProgressDotsProps {
  total: number;
  current: number;
  activeClass?: string;
  pastClass?: string;
  futureClass?: string;
}

export const ProgressDots = ({
  total,
  current,
  activeClass = "bg-[#b4cd02] shadow-[0_0_10px_rgba(180,205,2,0.7)]",
  pastClass = "bg-[#b4cd02]/40",
  futureClass = "bg-neutral-800",
}: ProgressDotsProps) => {
  if (total <= 1) return null;

  return (
    <div className="fixed bottom-6 md:bottom-8 inset-x-0 flex items-center justify-center gap-3 z-40 pointer-events-none">
      <span className="font-mono text-[10px] tracking-[0.25em] text-[#b4cd02]/80 tabular-nums">
        {(current + 1).toString().padStart(2, "0")}
      </span>
      <div className="flex items-center gap-1.5">
        {Array.from({ length: total }, (_, idx) => (
          <div
            key={idx}
            className={`h-[3px] transition-all duration-500 ${
              idx === current
                ? `w-8 ${activeClass}`
                : idx < current
                  ? `w-2.5 ${pastClass}`
                  : `w-2.5 ${futureClass}`
            }`}
          />
        ))}
      </div>
      <span className="font-mono text-[10px] tracking-[0.25em] text-neutral-600 tabular-nums">
        {total.toString().padStart(2, "0")}
      </span>
    </div>
  );
};
