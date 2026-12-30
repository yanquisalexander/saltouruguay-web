import { useEffect, useState } from "preact/hooks";
import { actions } from "astro:actions";
import {
  LucideAppWindow,
  LucideCheck,
  LucideChevronRight,
  LucideKey,
  LucideLoader2,
  LucidePlus,
  LucideSearch,
  LucideTrash2,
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

interface Client {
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
  tokens: { id: string }[];
  createdAt: string;
}

const STATUS_FILTERS: { value: "all" | OAuthClientStatus; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "pending", label: "Pendientes" },
  { value: "approved", label: "Aprobadas" },
  { value: "denied", label: "Denegadas" },
];

export function OAuthClientsManager() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | OAuthClientStatus>("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadClients = async () => {
    setLoading(true);
    try {
      const { data, error } = await actions.admin.oauth.list();
      if (error) {
        toast.error("Error al cargar las aplicaciones");
        return;
      }
      setClients(data as unknown as Client[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients();
  }, []);

  const runAction = async (
    clientId: string,
    fn: () => Promise<{ error: unknown }>,
    okMsg: string,
    reload = true,
  ) => {
    setBusyId(clientId);
    try {
      const { error } = await fn();
      if (error) {
        toast.error("No se pudo completar la acción");
        return;
      }
      toast.success(okMsg);
      if (reload) await loadClients();
    } finally {
      setBusyId(null);
    }
  };

  const handleApprove = (clientId: string) =>
    runAction(clientId, () => actions.admin.oauth.approve({ clientId }), "Aplicación aprobada");

  const handleDeny = (clientId: string) =>
    runAction(clientId, () => actions.admin.oauth.deny({ clientId }), "Aplicación denegada");

  const handleDelete = async (clientId: string) => {
    if (!confirm("¿Seguro que querés eliminar esta aplicación? Se revocan todos sus tokens.")) return;
    await runAction(clientId, () => actions.admin.oauth.delete({ clientId }), "Aplicación eliminada");
  };

  const handleRegenerateSecret = async (clientId: string) => {
    await runAction(
      clientId,
      async () => {
        const { data, error } = await actions.admin.oauth.regenerateSecret({ clientId });
        if (!error && data) setNewSecret(data.clientSecret);
        return { error };
      },
      "Secreto regenerado",
      false,
    );
  };

  const matchesSearch = (c: Client) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [c.name, c.description ?? "", c.owner.displayName, c.owner.email, c.id]
      .some((f) => f.toLowerCase().includes(q));
  };

  const filteredClients = clients.filter(
    (c) => matchesSearch(c) && (statusFilter === "all" || c.status === statusFilter),
  );

  const filterCount = (value: "all" | OAuthClientStatus) =>
    value === "all" ? clients.length : clients.filter((c) => c.status === value).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-xs font-rubik text-white/40">
        <LucideLoader2 size={16} className="animate-spin text-violet-400" />
        Cargando aplicaciones…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Barra superior de herramientas y filtros */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#0f0f16]/90 border border-white/[0.08] shadow-xl">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <LucideSearch
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40"
          />
          <input
            type="text"
            placeholder="Buscar por nombre, propietario o email…"
            value={search}
            onInput={(e) => setSearch((e.target as HTMLInputElement).value)}
            className="w-full pl-10 pr-9 py-2 text-sm bg-black/40 text-white placeholder:text-white/30 border border-white/10 rounded-xl focus:outline-none focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/20 transition-all"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors cursor-pointer"
              aria-label="Limpiar búsqueda"
            >
              <LucideX size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <div className="flex items-center p-1 rounded-xl bg-black/40 border border-white/10 text-xs">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setStatusFilter(f.value)}
                className={`px-3 py-1 rounded-lg font-medium transition-all cursor-pointer whitespace-nowrap ${
                  statusFilter === f.value
                    ? "bg-violet-600/30 text-white border border-violet-400/30 font-semibold"
                    : "text-white/50 hover:text-white border border-transparent"
                }`}
              >
                {f.label} ({filterCount(f.value)})
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowNewForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-rubik font-semibold transition-colors shrink-0 cursor-pointer"
          >
            <LucidePlus size={14} />
            Nueva aplicación
          </button>
        </div>
      </div>

      {newSecret && (
        <OAuthSecretBanner secret={newSecret} onDismiss={() => setNewSecret(null)} />
      )}

      {showNewForm && (
        <NewClientForm
          onCreated={(secret) => {
            setNewSecret(secret);
            setShowNewForm(false);
            loadClients();
          }}
          onCancel={() => setShowNewForm(false)}
        />
      )}

      {/* Tabla principal */}
      <div className="relative overflow-hidden rounded-2xl bg-[#0f0f16]/90 border border-white/[0.08] shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-white/[0.02] text-xs font-rubik font-semibold text-white/50 tracking-wider">
                <th className="py-3.5 px-5">Aplicación</th>
                <th className="py-3.5 px-5">Propietario</th>
                <th className="py-3.5 px-5">Estado</th>
                <th className="py-3.5 px-5">Scopes</th>
                <th className="py-3.5 px-5">Tokens</th>
                <th className="py-3.5 px-5">Creada</th>
                <th className="py-3.5 px-5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-sm">
              {filteredClients.map((client) => (
                <tr key={client.id} className="group hover:bg-white/[0.03] transition-colors">
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-9 rounded-xl overflow-hidden bg-black/60 border border-white/10 shrink-0 flex items-center justify-center">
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
                          <span className="font-anton text-xs text-white/60">
                            {client.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <a
                          href={`/admin/developer/apps/${client.id}`}
                          className="font-rubik font-semibold text-white truncate group-hover:text-violet-200 transition-colors"
                        >
                          {client.name}
                        </a>
                        {client.description && (
                          <span className="text-[11px] font-rubik text-white/35 truncate max-w-[220px]">
                            {client.description}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="flex flex-col min-w-0">
                      <span className="font-rubik text-white/80 truncate">{client.owner.displayName}</span>
                      <span className="text-[11px] font-mono text-white/35 truncate">{client.owner.email}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-5">
                    <OAuthStatusBadge status={client.status} />
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="flex gap-1 flex-wrap max-w-[220px]">
                      {client.allowedScopes.map((s) => (
                        <span key={s} className="text-[11px] bg-white/[0.06] border border-white/[0.07] px-1.5 py-0.5 rounded-md font-mono text-white/55">
                          {s}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3.5 px-5 font-rubik text-white/70">{client.tokens.length}</td>
                  <td className="py-3.5 px-5 font-rubik text-white/50 text-xs whitespace-nowrap">
                    {new Date(client.createdAt).toLocaleDateString("es-UY", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="flex items-center justify-end gap-1">
                      {client.status === "pending" && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === client.id}
                            onClick={() => handleApprove(client.id)}
                            className="p-1.5 hover:bg-emerald-500/15 rounded-lg text-emerald-400 transition-colors disabled:opacity-40 cursor-pointer"
                            title="Aprobar"
                          >
                            <LucideCheck size={15} />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === client.id}
                            onClick={() => handleDeny(client.id)}
                            className="p-1.5 hover:bg-rose-500/15 rounded-lg text-rose-400 transition-colors disabled:opacity-40 cursor-pointer"
                            title="Denegar"
                          >
                            <LucideX size={15} />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={busyId === client.id}
                        onClick={() => handleRegenerateSecret(client.id)}
                        className="p-1.5 hover:bg-violet-500/15 rounded-lg text-violet-400 transition-colors disabled:opacity-40 cursor-pointer"
                        title="Regenerar secreto"
                      >
                        <LucideKey size={15} />
                      </button>
                      <a
                        href={`/admin/developer/apps/${client.id}`}
                        className="p-1.5 hover:bg-white/10 rounded-lg text-white/50 hover:text-white transition-colors"
                        title="Ver detalle"
                      >
                        <LucideChevronRight size={15} />
                      </a>
                      <button
                        type="button"
                        disabled={busyId === client.id}
                        onClick={() => handleDelete(client.id)}
                        className="p-1.5 hover:bg-rose-500/15 rounded-lg text-rose-400 transition-colors disabled:opacity-40 cursor-pointer"
                        title="Eliminar"
                      >
                        <LucideTrash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredClients.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <div className="size-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-white/30 mb-3">
              <LucideAppWindow size={22} />
            </div>
            <p className="font-rubik font-medium text-white text-sm">
              {clients.length === 0 ? "Todavía no hay aplicaciones OAuth" : "Sin resultados"}
            </p>
            <p className="font-rubik text-xs text-white/40 mt-1 max-w-sm">
              {clients.length === 0
                ? "Creá la primera aplicación con «Nueva aplicación»."
                : search
                  ? `No hay aplicaciones que coincidan con "${search}".`
                  : "No hay aplicaciones con este estado."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function NewClientForm({
  onCreated,
  onCancel,
}: {
  onCreated: (secret: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [redirectUris, setRedirectUris] = useState<string[]>([""]);
  const [selectedScopes, setSelectedScopes] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    );
  };

  const updateRedirectUri = (index: number, value: string) => {
    const uris = [...redirectUris];
    uris[index] = value;
    setRedirectUris(uris);
  };

  const addRedirectUri = () => setRedirectUris([...redirectUris, ""]);

  const removeRedirectUri = (index: number) => {
    if (redirectUris.length > 1) {
      setRedirectUris(redirectUris.filter((_, i) => i !== index));
    }
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (!name.trim()) return toast.error("El nombre es obligatorio");
    if (selectedScopes.length === 0) return toast.error("Seleccioná al menos un scope");
    const validUris = redirectUris.filter((u) => u.trim());
    if (validUris.length === 0) return toast.error("Agregá al menos una redirect URI");

    setSubmitting(true);
    try {
      const { data, error } = await actions.admin.oauth.create({
        name: name.trim(),
        description: description.trim() || undefined,
        website: website.trim() || undefined,
        redirectUris: validUris,
        allowedScopes: selectedScopes as any,
      });

      if (error) {
        toast.error(error.message || "No se pudo crear la aplicación");
        return;
      }
      onCreated((data as { clientSecret: string }).clientSecret);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl bg-[#0f0f16]/90 border border-white/[0.08] shadow-xl p-6 space-y-4"
    >
      <h3 className="font-anton text-sm uppercase tracking-wide text-white">Nueva aplicación OAuth</h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className={oauthLabelClass}>Nombre *</label>
          <input
            value={name}
            onInput={(e) => setName((e.target as HTMLInputElement).value)}
            className={oauthInputClass}
            placeholder="Mi app"
          />
        </div>
        <div className="space-y-1.5">
          <label className={oauthLabelClass}>Sitio web</label>
          <input
            value={website}
            onInput={(e) => setWebsite((e.target as HTMLInputElement).value)}
            className={oauthInputClass}
            placeholder="https://example.com"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className={oauthLabelClass}>Descripción</label>
        <textarea
          value={description}
          onInput={(e) => setDescription((e.target as HTMLTextAreaElement).value)}
          className={`${oauthInputClass} resize-none`}
          rows={2}
          placeholder="Descripción breve de la aplicación"
        />
      </div>

      <div className="space-y-1.5">
        <label className={oauthLabelClass}>Redirect URIs *</label>
        {redirectUris.map((uri, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              value={uri}
              onInput={(e) => updateRedirectUri(i, (e.target as HTMLInputElement).value)}
              className={oauthInputClass}
              placeholder="https://example.com/callback"
            />
            <button
              type="button"
              onClick={() => removeRedirectUri(i)}
              className="p-2 hover:bg-rose-500/15 rounded-lg text-rose-400 transition-colors shrink-0 cursor-pointer"
              title="Quitar URI"
            >
              <LucideX size={15} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addRedirectUri}
          className="inline-flex items-center gap-1 text-xs font-rubik font-medium text-violet-400 hover:text-violet-300 transition-colors cursor-pointer"
        >
          <LucidePlus size={13} />
          Agregar URI
        </button>
      </div>

      <div className="space-y-1.5">
        <label className={oauthLabelClass}>Scopes permitidos *</label>
        <div className="flex flex-wrap gap-2">
          {AVAILABLE_SCOPES.map((scope) => {
            const selected = selectedScopes.includes(scope);
            return (
              <button
                type="button"
                key={scope}
                onClick={() => toggleScope(scope)}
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

      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-rubik text-white/60 hover:text-white transition-colors cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-rubik font-semibold transition-colors disabled:opacity-50 cursor-pointer"
        >
          {submitting && <LucideLoader2 size={14} className="animate-spin" />}
          {submitting ? "Creando…" : "Crear aplicación"}
        </button>
      </div>
    </form>
  );
}
