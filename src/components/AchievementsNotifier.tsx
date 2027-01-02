import confetti from "canvas-confetti";
import { LucideArrowUpRight, LucideTrophy, LucideX } from "lucide-preact";
import { toast } from "sonner";
import { usePusherChannel } from "@/hooks/usePusherChannel";
import { useMemo, useState } from "preact/hooks";
import {
  ACHIEVEMENT_RARITIES,
  getAchievementIconUrl,
  type AchievementRarity,
} from "@/consts/Achievements";

interface AchievementsNotifierProps {
  userId: string;
}

interface UnlockedPayloadItem {
  id?: string;
  title?: string;
  rarity?: AchievementRarity;
}

interface AchievementUnlockedEvent extends UnlockedPayloadItem {
  count?: number;
  achievements?: UnlockedPayloadItem[];
}

const RARITY_STYLES: Record<
  AchievementRarity,
  { color: string; border: string; glow: string; bg: string; confetti: string[] }
> = {
  bronze: {
    color: "#df9a6c",
    border: "rgba(223, 154, 108, 0.42)",
    glow: "rgba(223, 154, 108, 0.24)",
    bg: "radial-gradient(circle at 0% 0%, rgba(223, 154, 108, 0.16), transparent 58%), rgba(12, 9, 18, 0.96)",
    confetti: ["#df9a6c", "#f3cfa9", "#fff4e6"],
  },
  silver: {
    color: "#bcd2ea",
    border: "rgba(188, 210, 234, 0.42)",
    glow: "rgba(188, 210, 234, 0.24)",
    bg: "radial-gradient(circle at 0% 0%, rgba(188, 210, 234, 0.16), transparent 58%), rgba(11, 10, 20, 0.96)",
    confetti: ["#bcd2ea", "#e2edf8", "#ffffff"],
  },
  gold: {
    color: "#f0c96e",
    border: "rgba(240, 201, 110, 0.48)",
    glow: "rgba(240, 201, 110, 0.28)",
    bg: "radial-gradient(circle at 0% 0%, rgba(240, 201, 110, 0.18), transparent 58%), rgba(14, 11, 18, 0.96)",
    confetti: ["#f0c96e", "#fff1c2", "#c89432"],
  },
  legendary: {
    color: "#c9a1ff",
    border: "rgba(201, 161, 255, 0.52)",
    glow: "rgba(201, 161, 255, 0.34)",
    bg: "radial-gradient(circle at 0% 0%, rgba(201, 161, 255, 0.22), transparent 58%), rgba(14, 9, 24, 0.96)",
    confetti: ["#c9a1ff", "#f0e1ff", "#f0c96e"],
  },
};

const ToastThumb = ({ iconUrl, color }: { iconUrl: string | null; color: string }) => {
  const [failed, setFailed] = useState(false);
  if (!iconUrl || failed) {
    return <LucideTrophy size={22} style={{ color }} />;
  }
  return (
    <img
      src={iconUrl}
      alt=""
      class="size-full object-contain"
      onError={() => setFailed(true)}
    />
  );
};

export function AchievementsNotifier({ userId }: AchievementsNotifierProps) {
  if (!userId) {
    console.error("No userId provided to AchievementsNotifier");
    return null;
  }

  const channelName = `user-${userId}-achievements`;

  const events = useMemo(
    () => ({
      "achievement-unlocked": (data: AchievementUnlockedEvent) => {
        const list = Array.isArray(data.achievements) ? data.achievements : [];
        const count = data.count ?? (list.length || 1);
        const primary = list[0] ?? data;
        const rarity: AchievementRarity =
          primary.rarity && primary.rarity in RARITY_STYLES ? primary.rarity : "gold";
        const theme = RARITY_STYLES[rarity];
        const href =
          count === 1 && primary.id ? `/comunidad/logros#${primary.id}` : "/comunidad/logros";
        const title =
          count > 1
            ? `${count} logros desbloqueados`
            : primary.title || "Nuevo logro desbloqueado";
        const subtitle =
          count > 1
            ? list
                .map((item) => item.title)
                .filter(Boolean)
                .join(", ")
            : `Rareza ${ACHIEVEMENT_RARITIES[rarity]}`;
        const iconUrl = count === 1 && primary.id ? getAchievementIconUrl(primary.id) : null;

        const audio = new Audio("/sounds/logro-desbloqueado.mp3");
        void audio.play().catch(() => {});

        toast.custom(
          (t) => (
            <div
              class="relative flex w-[min(92vw,390px)] items-center gap-3.5 overflow-hidden rounded-2xl border p-3.5 font-rubik text-[#f6f2ea] backdrop-blur-xl"
              style={{
                background: theme.bg,
                borderColor: theme.border,
                boxShadow: `0 24px 56px -18px rgba(0, 0, 0, 0.92), 0 0 38px -16px ${theme.glow}, inset 0 1px 0 rgba(255, 255, 255, 0.14)`,
              }}
              role="status"
              aria-live="polite"
            >
              {/* Specular top hairline */}
              <span
                aria-hidden="true"
                class="pointer-events-none absolute inset-x-6 top-0 h-px opacity-80"
                style={{
                  background: `linear-gradient(90deg, transparent, ${theme.color}, transparent)`,
                }}
              />

              {/* Emblem / art thumbnail */}
              <div
                class="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border p-2"
                style={{
                  background: `radial-gradient(circle at 30% 25%, ${theme.glow}, rgba(8, 6, 14, 0.92))`,
                  borderColor: theme.border,
                  color: theme.color,
                }}
              >
                <ToastThumb iconUrl={iconUrl} color={theme.color} />
              </div>

              {/* Copy */}
              <div class="min-w-0 flex-1">
                <p
                  class="text-[10.5px] font-semibold leading-none"
                  style={{ color: theme.color }}
                >
                  {count > 1 ? "Colección actualizada" : "Logro desbloqueado"}
                </p>
                <p class="mt-1 truncate font-anton text-lg font-normal leading-tight tracking-wide text-[#fffaf0]">
                  {title}
                </p>
                <p class="mt-0.5 truncate text-[11px] text-[#e4dcee]/60">{subtitle}</p>
              </div>

              {/* Actions */}
              <div class="flex shrink-0 items-center gap-1">
                <a
                  href={href}
                  onClick={() => toast.dismiss(t)}
                  class="inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-colors hover:bg-white/10"
                  style={{
                    borderColor: theme.border,
                    color: theme.color,
                  }}
                >
                  Ver <LucideArrowUpRight size={12} />
                </a>
                <button
                  type="button"
                  onClick={() => toast.dismiss(t)}
                  aria-label="Cerrar notificación"
                  class="grid size-7 cursor-pointer place-items-center rounded-full text-white/40 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <LucideX size={14} />
                </button>
              </div>
            </div>
          ),
          {
            duration: 6500,
            position: "bottom-center",
          }
        );

        const prefersReduced =
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!prefersReduced) {
          confetti({
            particleCount: rarity === "legendary" ? 130 : 85,
            spread: rarity === "legendary" ? 85 : 68,
            origin: { y: 0.72 },
            colors: theme.confetti,
          });
        }
      },
    }),
    [userId]
  );

  usePusherChannel({
    channelName,
    events,
  });

  return null;
}
