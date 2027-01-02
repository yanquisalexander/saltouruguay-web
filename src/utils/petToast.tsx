import { toast } from 'sonner';

function renderToast(title: string, message: string, emoji: string, accent: string, border: string) {
  toast.custom(() => (
    <div
      className="flex items-center gap-3 min-w-[270px] max-w-[360px] rounded-2xl px-4 py-3 text-white shadow-2xl backdrop-blur-xl"
      style={{
        background: 'linear-gradient(150deg, rgba(30, 27, 50, 0.96), rgba(11, 8, 22, 0.98))',
        border: `1px solid ${border}`,
        boxShadow: '0 18px 40px -12px rgba(0,0,0,0.75), inset 0 1px 0 rgba(255,255,255,0.1)',
        fontFamily: 'Rubik Variable, Rubik, system-ui, sans-serif',
      }}
    >
      <div
        className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-xl"
        style={{ background: accent }}
      >
        {emoji}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-bold uppercase tracking-wider text-white/60 leading-tight">
          {title}
        </div>
        <p className="text-sm font-semibold text-white leading-snug">{message}</p>
      </div>
    </div>
  ));
}

export const petToast = {
  success: (message: string, emoji = '✨') =>
    renderToast('¡Genial!', message, emoji, 'rgba(180, 205, 2, 0.2)', 'rgba(180, 205, 2, 0.4)'),
  reward: (message: string, emoji = '🪙') =>
    renderToast('Recompensa', message, emoji, 'rgba(229, 190, 106, 0.22)', 'rgba(229, 190, 106, 0.45)'),
  error: (message: string, emoji = '😿') =>
    renderToast('Ups…', message, emoji, 'rgba(255, 79, 139, 0.2)', 'rgba(255, 79, 139, 0.45)'),
  info: (message: string, emoji = '💜') =>
    renderToast('Mascota', message, emoji, 'rgba(145, 70, 255, 0.24)', 'rgba(145, 70, 255, 0.45)'),
};
