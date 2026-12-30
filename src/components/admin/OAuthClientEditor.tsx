import { useEffect, useState } from "preact/hooks";
import { actions } from "astro:actions";
import {
  LucideArrowLeft,
  LucideCalendar,
  LucideCheck,
  LucideCopy,
  LucideEye,
  LucideEyeOff,
  LucideKey,
  LucideLoader2,
  LucidePlus,
  LucideRefreshCw,
  LucideSettings2,
  LucideShieldOff,
  LucideTrash2,
  LucideUser,
  LucideX,
} from "lucide-preact";
import { toast } from "sonner";
import { AVAILABLE_SCOPES, SCOPE_META } from "@/lib/oauth/scopes";
import {
  OAuthSecretBanner,
  OAuthStatusBadge,
  oauthInputClass,
  oauthLabelClass,
  type OAuthClientStatus,
} from "./OAuthUi";

interface Props {
  clientId: string;
}

interface ClientData {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  website: string | null;
  status: OAuthClientStatus;
  clientSecret: string;
  allowedScopes: string[];
  redirectUris: { redirectUri: string }[];
  owner: { id: number; email: string; displayName: string };
  createdAt: string;
}

interface TokenData {
  id: string;
  userId: number;
  scopes: string[];
  createdAt: string;
  accessTokenExpiresAt: string;
  user?: { displayName: string; avatar: string | null } | null;
}

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("es-UY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export function OAuthClientEditor({ clientId }: Props) {
  const [client, setClient] = useState<ClientData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tokens, setTokens] = useState<TokenData[]>([]);
  const [showSecret, setShowSecret] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const loadClient = async () => {
    setLoading(true);
    try {
      const { data, error } = await actions.admin.oauth.get({ clientId });
      if (error) {
        setLoadFailed(true);
        return;
      }
      setClient(data as unknown as ClientData);
    } finally {
      setLoading(false);
    }
  };

  const loadTokens = async () => {
    const { data, error } = await actions.admin.oauth.getTokens({ clientId });
    if (!error) setTokens(data as unknown as TokenData[]);
  };

  useEffect(() => {
    loadClient();
    loadTokens();
  }, [clientId]);

  const handleSave = async () => {
    if (!client) return;
    setSaving(true);
    try {
      const { error } = await actions.admin.oauth.update({
        clientId: client.id,
        name: client.name,
        description: client.description,
        icon: client.icon,
        website: client.website,
        allowedScopes: client.allowedScopes as any,
        redirectUris: client.redirectUris.map((r) => r.redirectUri),
      });
      if (error) {
        toast.error(error.message || "No se pudo guardar la aplicación");
        return;
      }
      toast.success("Aplicación actualizada");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("¿Seguro que querés eliminar esta aplicación? Se revocan todos sus tokens.")) {
      return;
    }
    setBusy(true);
    const { error } = await actions.admin.oauth.delete({ clientId });
    if (error) {
      setBusy(false);
      toast.error("No se pudo eliminar la aplicación");
      return;
    }
    toast.success("Aplicación eliminada");
    window.location.href = "/admin/developer/apps";
  };

  const handleRegenerateSecret = async () => {
    if (!confirm("Al regenerar el secreto, el actual deja de funcionar. ¿Continuar?")) return;
    setBusy(true);
    try {
      const { data, error } = await actions.admin.oauth.regenerateSecret({ clientId });
      if (error) {
        toast.error("No se pudo regenerar el secreto");
        return;
      }
      setNewSecret((data as { clientSecret: string }).clientSecret);
      setShowSecret(false);
      toast.success("Secreto regenerado");
      await loadClient();
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async () => {
    setBusy(true);
    try {
      const { error } = await actions.admin.oauth.approve({ clientId });
      if (error) return toast.error("No se pudo aprobar la aplicación");
      toast.success("Aplicación aprobada");
      await loadClient();
    } finally {
      setBusy(false);
    }
  };

  const handleDeny = async () => {
    setBusy(true);
    try {
      const { error } = await actions.admin.oauth.deny({ clientId });
      if (error) return toast.error("No se pudo denegar la aplicación");
      toast.success("Aplicación denegada");
      await loadClient();
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeToken = async (tokenId: string) => {
    const { error } = await actions.admin.oauth.revokeToken({ tokenId });
    if (error) {
      toast.error("No se pudo revocar el token");
      return;
    }
    toast.success("Token revocado");
    loadTokens();
  };

  const copyClientId = () => {
    navigator.clipboard.writeText(clientId);
    setCopiedId(true);
    toast.success("Client ID copiado");
    setTimeout(() => setCopiedId(false), 2000);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-xs font-rubik text-white/40">
        <LucideLoader2 size={16} className="animate-spin text-violet-400" />
        Cargando aplicación…
      </div>
    );
  }

  if (!client) {
    return (
      <div className="rounded-2xl bg-[#0f0f16]/90 border border-white/[0.08] shadow-xl p-10 text-center">
        <p className="font-rubik font-medium text-white text-sm">
          {loadFailed ? "No se pudo cargar la aplicación" : "Aplicación no encontrada"}
        </p>
        <a
          href="/admin/developer/apps"
          className="inline-flex items-center gap-1.5 mt-4 px-3.5 py-2 rounded-full bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.07] text-white/70 hover:text-white text-[11px] font-rubik font-medium transition-colors"
        >
          <LucideArrowLeft size={13} />
          Volver al listado
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Encabezado de la aplicación */}
      <section className="rounded-2xl bg-[#0f0f16]/90 border border-white/[0.08] shadow-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="size-12 rounded-2xl overflow-hidden bg-black/60 border border-white/10 shrink-0 flex items-center justify-center">
              {client.icon ? (
                <img
                  src={client.icon}
                  alt=""
                  className="size-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = "none";
                  }}
                />
              ) : (
                <span className="font-anton text-sm text-white/60">
                  {client.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-anton text-lg uppercase tracking-wide text-white leading-none truncate">
                  {client.name}
                </h2>
                <OAuthStatusBadge status={client.status} />
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] font-rubik text-white/40">
                <span className="inline-flex items-center gap-1.5 font-mono min-w-0">
                  <span className="truncate max-w-[280px]">{client.id}</span>
                  <button
                    type="button"
                    onClick={copyClientId}
                    className="text-white/40 hover:text-violet-300 transition-colors cursor-pointer shrink-0"
                    title="Copiar Client ID"
                  >
                    {copiedId ? <LucideCheck size={12} className="text-emerald-400" /> : <LucideCopy size={12} />}
                  </button>
                </span>
                <span className="inline-flex items-center gap-1">
                  <LucideUser size={12} />
                  {client.owner.displayName} · {client.owner.email}
                </span>
                <span className="inline-flex items-center gap-1">
                  <LucideCalendar size={12} />
                  Creada el {formatDate(client.createdAt)}
                </span>
              </div>
              {client.description && (
                <p className="text-xs font-rubik text-white/50 mt-1.5 max-w-2xl">{client.description}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/admin/developer/apps"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.07] text-white/70 hover:text-white text-[11px] font-rubik font-medium transition-colors"
            >
              <LucideArrowLeft size={13} />
              Volver al listado
            </a>
            {client.status === "pending" && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleApprove}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-emerald-400/30 bg-emerald-500/[0.08] text-emerald-300 hover:bg-emerald-500/15 text-[11px] font-rubik font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <LucideCheck size={13} />
                  Aprobar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDeny}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-rose-400/30 bg-rose-500/[0.08] text-rose-300 hover:bg-rose-500/15 text-[11px] font-rubik font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <LucideX size={13} />
                  Denegar
                </button>
              </>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-rose-400/30 bg-rose-500/[0.08] text-rose-300 hover:bg-rose-500/15 text-[11px] font-rubik font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              title="Eliminar aplicación"
            >
              <LucideTrash2 size={13} />
              Eliminar
            </button>
          </div>
        </div>
      </section>

      {newSecret && (
        <OAuthSecretBanner secret={newSecret} onDismiss={() => setNewSecret(null)} />
      )}

      {/* Configuración */}
      <section className="rounded-2xl bg-[#0f0f16]/90 border border-white/[0.08] shadow-xl p-6 space-y-4">
        <h3 className="flex items-center gap-2 font-anton text-[13px] uppercase tracking-[0.08em] text-white">
          <LucideSettings2 size={14} className="text-violet-400" />
          Configuración
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className={oauthLabelClass}>Nombre</label>
            <input
              value={client.name}
              onInput={(e) => setClient({ ...client, name: (e.target as HTMLInputElement).value })}
              className={oauthInputClass}
            />
          </div>
          <div className="space-y-1.5">
            <label className={oauthLabelClass}>Sitio web</label>
            <input
              value={client.website || ""}
              onInput={(e) => setClient({ ...client, website: (e.target as HTMLInputElement).value || null })}
              className={oauthInputClass}
              placeholder="https://example.com"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className={oauthLabelClass}>URL del ícono</label>
          <input
            value={client.icon || ""}
            onInput={(e) => setClient({ ...client, icon: (e.target as HTMLInputElement).value || null })}
            className={oauthInputClass}
            placeholder="https://example.com/icon.png"
          />
        </div>

        <div className="space-y-1.5">
          <label className={oauthLabelClass}>Descripción</label>
          <textarea
            value={client.description || ""}
            onInput={(e) =>
              setClient({ ...client, description: (e.target as HTMLTextAreaElement).value || null })
            }
            className={`${oauthInputClass} resize-none`}
            rows={3}
          />
        </div>

        <div className="space-y-1.5">
          <label className={oauthLabelClass}>Redirect URIs</label>
          {client.redirectUris.map((uri, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                value={uri.redirectUri}
                onInput={(e) => {
                  const uris = [...client.redirectUris];
                  uris[i] = { ...uris[i], redirectUri: (e.target as HTMLInputElement).value };
                  setClient({ ...client, redirectUris: uris });
                }}
                className={oauthInputClass}
              />
              <button
                type="button"
                onClick={() => {
                  if (client.redirectUris.length <= 1) return;
                  setClient({
                    ...client,
                    redirectUris: client.redirectUris.filter((_, j) => j !== i),
                  });
                }}
                className="p-2 hover:bg-rose-500/15 rounded-lg text-rose-400 transition-colors shrink-0 cursor-pointer"
                title="Quitar URI"
              >
                <LucideX size={15} />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setClient({ ...client, redirectUris: [...client.redirectUris, { redirectUri: "" }] })
            }
            className="inline-flex items-center gap-1 text-xs font-rubik font-medium text-violet-400 hover:text-violet-300 transition-colors cursor-pointer"
          >
            <LucidePlus size={13} />
            Agregar URI
          </button>
        </div>

        <div className="space-y-1.5">
          <label className={oauthLabelClass}>Scopes permitidos</label>
          <div className="flex flex-wrap gap-2">
            {AVAILABLE_SCOPES.map((scope) => {
              const selected = client.allowedScopes.includes(scope);
              return (
                <button
                  type="button"
                  key={scope}
                  onClick={() => {
                    setClient({
                      ...client,
                      allowedScopes: selected
                        ? client.allowedScopes.filter((s) => s !== scope)
                        : [...client.allowedScopes, scope],
                    });
                  }}
                  title={SCOPE_META[scope].description}
                  className={`text-xs font-mono px-3 py-1.5 rounded-full transition-all border cursor-pointer ${
                    selected
                      ? "bg-violet-600/30 border-violet-400/40 text-violet-200 font-semibold"
                      : "bg-white/[0.03] border-white/10 text-white/50 hover:text-white"
                  }`}
                >
                  {scope}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-rubik font-semibold uppercase tracking-wider text-white/45">
              <LucideKey size={13} />
              Secreto
            </span>
            <code className="font-mono text-xs text-white/70 bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 truncate max-w-[320px]">
              {showSecret ? client.clientSecret : "••••••••••••••••••••"}
            </code>
            <button
              type="button"
              onClick={() => setShowSecret(!showSecret)}
              className="inline-flex items-center gap-1 text-xs font-rubik font-medium text-violet-400 hover:text-violet-300 transition-colors cursor-pointer"
            >
              {showSecret ? <LucideEyeOff size={13} /> : <LucideEye size={13} />}
              {showSecret ? "Ocultar" : "Mostrar"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleRegenerateSecret}
              className="inline-flex items-center gap-1 text-xs font-rubik font-medium text-white/50 hover:text-violet-300 transition-colors disabled:opacity-50 cursor-pointer"
              title="Regenerar secreto"
            >
              <LucideRefreshCw size={13} />
              Regenerar
            </button>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-rubik font-semibold transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            {saving && <LucideLoader2 size={14} className="animate-spin" />}
            {saving ? "Guardando…" : "Guardar cambios"}
          </button>
        </div>
      </section>

      {/* Tokens activos */}
      <section className="rounded-2xl bg-[#0f0f16]/90 border border-white/[0.08] shadow-xl overflow-hidden">
        <div className="px-6 pt-5 pb-3 flex items-center gap-2">
          <h3 className="font-anton text-[13px] uppercase tracking-[0.08em] text-white">
            Tokens activos
          </h3>
          <span className="px-2 py-0.5 rounded-full border border-white/10 bg-white/[0.04] text-[11px] font-rubik font-semibold text-white/55">
            {tokens.length}
          </span>
        </div>

        {tokens.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <div className="size-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-white/30 mb-3">
              <LucideShieldOff size={22} />
            </div>
            <p className="font-rubik font-medium text-white text-sm">Sin tokens activos</p>
            <p className="font-rubik text-xs text-white/40 mt-1 max-w-sm">
              Ningún usuario autorizó esta aplicación todavía.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-y border-white/[0.08] bg-white/[0.02] text-xs font-rubik font-semibold text-white/50 tracking-wider">
                  <th className="py-3 px-6">Usuario</th>
                  <th className="py-3 px-6">Scopes</th>
                  <th className="py-3 px-6">Creado</th>
                  <th className="py-3 px-6">Vence</th>
                  <th className="py-3 px-6 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-sm">
                {tokens.map((token) => (
                  <tr key={token.id} className="group hover:bg-white/[0.03] transition-colors">
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="size-9 rounded-full overflow-hidden bg-black/60 border border-white/10 shrink-0 flex items-center justify-center">
                          {token.user?.avatar ? (
                            <img
                              src={token.user.avatar}
                              alt=""
                              className="size-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = "none";
                              }}
                            />
                          ) : (
                            <LucideUser size={14} className="text-white/40" />
                          )}
                        </div>
                        <span className="font-rubik text-white/85 truncate">
                          {token.user?.displayName || `Usuario #${token.userId}`}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-6">
                      <div className="flex gap-1 flex-wrap max-w-[240px]">
                        {token.scopes?.map((s) => (
                          <span key={s} className="text-[11px] bg-white/[0.06] border border-white/[0.07] px-1.5 py-0.5 rounded-md font-mono text-white/55">
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-6 font-rubik text-white/50 text-xs whitespace-nowrap">
                      {formatDate(token.createdAt)}
                    </td>
                    <td className="py-3.5 px-6 font-rubik text-white/50 text-xs whitespace-nowrap">
                      {token.accessTokenExpiresAt ? formatDate(token.accessTokenExpiresAt) : "—"}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => handleRevokeToken(token.id)}
                        className="p-1.5 hover:bg-rose-500/15 rounded-lg text-rose-400 transition-colors cursor-pointer"
                        title="Revocar token"
                      >
                        <LucideShieldOff size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
