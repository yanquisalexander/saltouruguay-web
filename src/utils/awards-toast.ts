export type AwardsToastType = "info" | "success" | "warning" | "error" | "loading";

export interface AwardsToastOptions {
    id?: string;
    duration?: number;
    description?: string;
    dismissible?: boolean;
}

export interface AwardsToastPayload extends AwardsToastOptions {
    id: string;
    type: AwardsToastType;
    message: string;
}

export const AWARDS_TOAST_EVENT = "awards:toast";
export const AWARDS_TOAST_DISMISS_EVENT = "awards:toast:dismiss";

let toastSeq = 0;

const createId = () => `awards-toast-${++toastSeq}-${Date.now().toString(36)}`;

const emitToast = (type: AwardsToastType, message: string, options: AwardsToastOptions = {}): string => {
    const id = options.id ?? createId();
    if (typeof window === "undefined") return id;

    const payload: AwardsToastPayload = {
        id,
        type,
        message,
        duration: options.duration ?? (type === "loading" ? 0 : 4200),
        description: options.description,
        dismissible: options.dismissible ?? true,
    };

    window.dispatchEvent(new CustomEvent<AwardsToastPayload>(AWARDS_TOAST_EVENT, { detail: payload }));
    return id;
};

export const awardsToast = {
    info: (message: string, options?: AwardsToastOptions) => emitToast("info", message, options),
    success: (message: string, options?: AwardsToastOptions) => emitToast("success", message, options),
    warning: (message: string, options?: AwardsToastOptions) => emitToast("warning", message, options),
    error: (message: string, options?: AwardsToastOptions) => emitToast("error", message, options),
    loading: (message: string, options?: AwardsToastOptions) =>
        emitToast("loading", message, { duration: 0, dismissible: false, ...options }),

    update: (id: string, type: AwardsToastType, message: string, options?: Omit<AwardsToastOptions, "id">) =>
        emitToast(type, message, { ...options, id }),

    dismiss: (id?: string) => {
        if (typeof window === "undefined") return;
        window.dispatchEvent(new CustomEvent<{ id?: string }>(AWARDS_TOAST_DISMISS_EVENT, { detail: { id } }));
    },

    promise: <T>(
        promise: Promise<T>,
        messages: {
            loading: string;
            success: string | ((data: T) => string);
            error: string | ((err: unknown) => string);
        },
        options?: Omit<AwardsToastOptions, "id">
    ): Promise<T> => {
        const id = awardsToast.loading(messages.loading, options);

        return promise
            .then((data) => {
                const msg = typeof messages.success === "function" ? messages.success(data) : messages.success;
                awardsToast.update(id, "success", msg, { duration: 4200, dismissible: true });
                return data;
            })
            .catch((err) => {
                const fallback = err instanceof Error ? err.message : "Ocurrió un error inesperado";
                const msg = typeof messages.error === "function" ? messages.error(err) : messages.error || fallback;
                awardsToast.update(id, "error", msg, { duration: 5200, dismissible: true });
                throw err;
            });
    },
};
