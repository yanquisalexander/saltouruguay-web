import { LucideCheck, LucideCopy, LucideEyeOff } from "lucide-preact";
import { toast } from "sonner";

export type OAuthClientStatus = "pending" | "approved" | "denied";

const STATUS_META: Record<OAuthClientStatus, { label: string; classes: string }> = {
  pending: {
    label: "Pendiente",
    classes: "bg-amber-500/[0.08] text-amber-300 border-amber-400/25",
  },
  approved: {
    label: "Aprobada",
    classes: "bg-emerald-500/[0.08] text-emerald-300 border-emerald-400/25",
  },
  denied: {
    label: "Denegada",
    classes: "bg-rose-500/[0.08] text-rose-300 border-rose-400/25",
  },
};

export function OAuthStatusBadge({ status }: { status: OAuthClientStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-rubik font-semibold border shadow-xs ${meta.classes}`}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {meta.label}
    </span>
  );
}

export function OAuthSecretBanner({
  secret,
  onDismiss,
}: {
  secret: string;
  onDismiss: () => void;
}) {
  return (
    <div className="rounded-2xl bg-violet-500/[0.07] border border-violet-400/25 p-4 space-y-2.5">
      <p className="flex items-center gap-2 text-sm font-rubik font-semibold text-violet-300">
        <LucideEyeOff size={15} />
        Nuevo secreto del cliente
      </p>
      <p className="text-xs font-rubik text-white/60">
        Copialo ahora: no vas a poder volver a verlo.
      </p>
      <div className="flex flex-col sm:flex-row gap-2">
        <code className="flex-1 min-w-0 bg-black/40 border border-white/10 px-3 py-2 rounded-xl text-sm font-mono text-white break-all">
          {secret}
        </code>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard.writeText(secret);
            toast.success("Secreto copiado");
          }}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-violet-600/90 hover:bg-violet-500 text-white text-xs font-rubik font-semibold transition-colors shrink-0 cursor-pointer"
        >
          <LucideCopy size={13} />
          Copiar
        </button>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="inline-flex items-center gap-1 text-xs font-rubik text-white/45 hover:text-white transition-colors cursor-pointer"
      >
        <LucideCheck size={12} />
        Ya lo guardé, descartar
      </button>
    </div>
  );
}

export const oauthInputClass =
  "w-full bg-black/40 text-white placeholder:text-white/30 border border-white/10 rounded-xl px-3 py-2 text-sm font-rubik focus:outline-none focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/20 transition-all";

export const oauthLabelClass =
  "block text-[11px] font-rubik font-semibold uppercase tracking-wider text-white/45";
