import { actions } from "astro:actions";
import { useState, useEffect, useRef } from "preact/hooks";
import { toast } from "sonner";
import {
  BarChart3,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  Flag,
  Flame,
  FlaskConical,
  Gift,
  Loader2,
  MessageCircle,
  PencilLine,
  PiggyBank,
  Radio,
  ShieldX,
  Sparkles,
  Target,
  UserPlus,
  Users,
  CheckCircle2,
} from "lucide-preact";

interface TwitchEvent {
  userId: number | null;
  messageId: string;
  eventType: string;
  processedAt: Date;
  eventData: string | null;
}

const EVENT_META: Record<
  string,
  { label: string; icon: typeof MessageCircle; badgeClass: string }
> = {
  "user.authorization.revoke": {
    label: "Revocación de autorización",
    icon: ShieldX,
    badgeClass: "bg-rose-500/[0.08] text-rose-300 border-rose-400/25",
  },
  "channel.subscribe": {
    label: "Suscripción",
    icon: PiggyBank,
    badgeClass: "bg-amber-500/[0.08] text-amber-300 border-amber-400/25",
  },
  "channel.follow": {
    label: "Nuevo seguidor",
    icon: UserPlus,
    badgeClass: "bg-emerald-500/[0.08] text-emerald-300 border-emerald-400/25",
  },
  "channel.subscription": {
    label: "Suscripción",
    icon: CheckCircle2,
    badgeClass: "bg-sky-500/[0.08] text-sky-300 border-sky-400/25",
  },
  "channel.cheer": {
    label: "Cheer",
    icon: Gift,
    badgeClass: "bg-amber-500/[0.08] text-amber-300 border-amber-400/25",
  },
  "chat.message": {
    label: "Mensaje en chat",
    icon: MessageCircle,
    badgeClass: "bg-violet-500/[0.08] text-violet-300 border-violet-400/25",
  },
  "stream.online": {
    label: "Stream en vivo",
    icon: Radio,
    badgeClass: "bg-rose-500/[0.08] text-rose-300 border-rose-400/25",
  },
  "stream.offline": {
    label: "Stream finalizado",
    icon: Radio,
    badgeClass: "bg-white/[0.04] text-white/60 border-white/[0.08]",
  },
  "channel.update": {
    label: "Canal actualizado",
    icon: PencilLine,
    badgeClass: "bg-sky-500/[0.08] text-sky-300 border-sky-400/25",
  },
  "channel.hype_train.begin": {
    label: "Hype train iniciado",
    icon: Flame,
    badgeClass: "bg-amber-500/[0.08] text-amber-300 border-amber-400/25",
  },
  "channel.hype_train.end": {
    label: "Hype train finalizado",
    icon: Flame,
    badgeClass: "bg-amber-500/[0.08] text-amber-300 border-amber-400/25",
  },
  "channel.poll.begin": {
    label: "Encuesta iniciada",
    icon: BarChart3,
    badgeClass: "bg-sky-500/[0.08] text-sky-300 border-sky-400/25",
  },
  "channel.poll.end": {
    label: "Encuesta finalizada",
    icon: BarChart3,
    badgeClass: "bg-sky-500/[0.08] text-sky-300 border-sky-400/25",
  },
  "channel.prediction.begin": {
    label: "Predicción iniciada",
    icon: Target,
    badgeClass: "bg-violet-500/[0.08] text-violet-300 border-violet-400/25",
  },
  "channel.prediction.end": {
    label: "Predicción finalizada",
    icon: Target,
    badgeClass: "bg-violet-500/[0.08] text-violet-300 border-violet-400/25",
  },
  "channel.goal.begin": {
    label: "Meta iniciada",
    icon: Flag,
    badgeClass: "bg-emerald-500/[0.08] text-emerald-300 border-emerald-400/25",
  },
  "channel.goal.end": {
    label: "Meta finalizada",
    icon: Flag,
    badgeClass: "bg-emerald-500/[0.08] text-emerald-300 border-emerald-400/25",
  },
  "channel.channel_points_custom_reward_redemption.add": {
    label: "Canje de puntos",
    icon: Sparkles,
    badgeClass: "bg-amber-500/[0.08] text-amber-300 border-amber-400/25",
  },
  "channel.raid": {
    label: "Raid recibida",
    icon: Users,
    badgeClass: "bg-emerald-500/[0.08] text-emerald-300 border-emerald-400/25",
  },
};

function formatEventData(raw: string | null): string {
  if (!raw) return "Sin datos";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

export default function TwitchProcessedEvents() {
  const [events, setEvents] = useState<TwitchEvent[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const loaderRef = useRef<HTMLDivElement>(null);
  // Guard sin estado: meter `loading` en las deps del efecto cancela el fetch
  // en curso apenas empieza (mismo bug que tenía UsersManager).
  const loadingRef = useRef(false);

  useEffect(() => {
    if (!hasMore) return;

    let cancelled = false;

    const loadMore = async () => {
      if (loadingRef.current) return;
      loadingRef.current = true;
      setLoading(true);

      try {
        const { data, error } = await actions.admin.serverTools.getTwitchEvents({
          page,
          limit: 10,
        });

        if (cancelled) return;

        if (error) {
          toast.error("Error al cargar los eventos de Twitch");
          console.error("Error loading Twitch events:", error);
          return;
        }

        if (data) {
          setEvents((prev) => [...prev, ...data.events]);
          setHasMore(data.hasMore);
          setPage((prev) => prev + 1);
        }
      } finally {
        if (!cancelled) {
          loadingRef.current = false;
          setLoading(false);
        }
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadMore();
      },
      { rootMargin: "150px" },
    );

    if (loaderRef.current) observer.observe(loaderRef.current);
    return () => {
      cancelled = true;
      loadingRef.current = false;
      observer.disconnect();
    };
  }, [page, hasMore]);

  const toggleExpanded = (messageId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(messageId)) next.delete(messageId);
      else next.add(messageId);
      return next;
    });
  };

  const copyMessageId = (messageId: string) => {
    navigator.clipboard.writeText(messageId);
    setCopiedId(messageId);
    toast.success("ID del mensaje copiado");
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#0f0f16]/90 border border-white/[0.08] shadow-xl">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/[0.08] bg-white/[0.02] text-xs font-rubik font-semibold text-white/50 tracking-wider">
              <th className="py-3.5 px-5 whitespace-nowrap">Fecha</th>
              <th className="py-3.5 px-5">Tipo de evento</th>
              <th className="py-3.5 px-5">ID del mensaje</th>
              <th className="py-3.5 px-5">Datos del evento</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] text-sm">
            {events.map((event) => {
              const formatted = formatEventData(event.eventData);
              const expanded = expandedIds.has(event.messageId);
              return (
                <tr key={event.messageId} className="group hover:bg-white/[0.03] transition-colors align-top">
                  <td className="py-3.5 px-5 font-rubik text-white/60 text-xs whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <Calendar size={13} className="text-white/30 shrink-0" />
                      {new Date(event.processedAt).toLocaleString("es-UY", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </div>
                  </td>

                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <EventChip eventType={event.eventType} />
                  </td>

                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs text-violet-300 truncate max-w-[180px]">
                        {event.messageId}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyMessageId(event.messageId)}
                        className="text-white/35 hover:text-violet-300 transition-colors cursor-pointer shrink-0"
                        title="Copiar ID"
                      >
                        {copiedId === event.messageId ? (
                          <Check size={13} className="text-emerald-400" />
                        ) : (
                          <Copy size={13} />
                        )}
                      </button>
                    </div>
                  </td>

                  <td className="py-3.5 px-5 min-w-[320px]">
                    <pre
                      className={`font-mono text-[11px] leading-relaxed text-white/60 bg-black/40 border border-white/10 rounded-xl p-3 whitespace-pre-wrap break-all ${
                        expanded ? "" : "max-h-[120px] overflow-hidden"
                      }`}
                    >
                      {formatted}
                    </pre>
                    {formatted.length > 300 && (
                      <button
                        type="button"
                        onClick={() => toggleExpanded(event.messageId)}
                        className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-rubik font-medium text-violet-400 hover:text-violet-300 transition-colors cursor-pointer"
                      >
                        <ChevronDown
                          size={12}
                          className={`transition-transform ${expanded ? "rotate-180" : ""}`}
                        />
                        {expanded ? "Contraer" : "Ver todo"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Empty State */}
      {events.length === 0 && !loading && (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
          <div className="size-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-white/30 mb-3">
            <FlaskConical size={22} />
          </div>
          <p className="font-rubik font-medium text-white text-sm">Sin eventos procesados</p>
          <p className="font-rubik text-xs text-white/40 mt-1 max-w-sm">
            Todavía no se registró ningún evento de Twitch.
          </p>
        </div>
      )}

      {/* Trigger de Infinite Scroll */}
      <div ref={loaderRef} className="py-4 flex items-center justify-center">
        {loading && (
          <div className="flex items-center gap-2 text-xs font-rubik text-white/40">
            <Loader2 size={16} className="animate-spin text-violet-400" />
            Cargando más eventos…
          </div>
        )}
        {!hasMore && events.length > 0 && (
          <span className="text-[11px] font-rubik text-white/30">
            Has llegado al final de la lista ({events.length} eventos)
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Muestra un chip con icono según el tipo de evento
 */
function EventChip({ eventType }: { eventType: string }) {
  const meta = EVENT_META[eventType];
  const Icon = meta?.icon ?? MessageCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-rubik font-semibold border shadow-xs ${
        meta?.badgeClass ?? "bg-white/[0.04] text-white/60 border-white/[0.08]"
      }`}
      title={eventType}
    >
      <Icon size={12} />
      {meta?.label ?? eventType}
    </span>
  );
}
