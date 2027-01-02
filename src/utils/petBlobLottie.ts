/**
 * Generador Lottie procedural para la Mascota Saltana ("Blob Saltano").
 * Basado en `Blob saltano en movimiento.html`, extendido con cosméticos
 * dinámicos y estados adicionales para el juego.
 */

export type BlobMood =
  | 'idle'
  | 'saludo'
  | 'festejo'
  | 'enamorado'
  | 'sorpresa'
  | 'llanto'
  | 'siesta'
  | 'comiendo'
  | 'banando'
  | 'hambriento'
  | 'jugando'
  | 'enfermo';

export type BlobHatId = 'none' | 'cap' | 'crown' | 'beanie' | 'antenna' | 'visor' | 'nurse';
export type BlobGlassesId = 'none' | 'sunglasses' | 'nerd' | 'cyber';
export type BlobAuraId = 'none' | 'sparkles' | 'lime-ring' | 'gold';

export interface BlobAppearance {
  bodyColor: string;
  footColor?: string;
  headphoneColor: string;
  bandColor?: string;
  hat?: BlobHatId | null;
  glasses?: BlobGlassesId | null;
  aura?: BlobAuraId | null;
  bgTheme?: string | null;
}

export const DEFAULT_BLOB_APPEARANCE: Required<Pick<BlobAppearance, 'bodyColor' | 'footColor' | 'headphoneColor' | 'bandColor'>> & {
  hat: BlobHatId;
  glasses: BlobGlassesId;
  aura: BlobAuraId;
  bgTheme: string;
} = {
  bodyColor: '#9146ff',
  footColor: '#6d28d9',
  headphoneColor: '#b4cd02',
  bandColor: '#2a2d4a',
  hat: 'none',
  glasses: 'none',
  aura: 'none',
  bgTheme: 'studio',
};

export const LEGACY_COLOR_MAP: Record<string, { body: string; foot: string }> = {
  blue: { body: '#3b82f6', foot: '#1d4ed8' },
  violet: { body: '#9146ff', foot: '#6d28d9' },
  purple: { body: '#9146ff', foot: '#6d28d9' },
  red: { body: '#ef4444', foot: '#b91c1c' },
  coral: { body: '#ff5d8f', foot: '#be123c' },
  green: { body: '#22c55e', foot: '#15803d' },
  lime: { body: '#84cc16', foot: '#4d7c0f' },
  yellow: { body: '#eab308', foot: '#a16207' },
  gold: { body: '#e5be6a', foot: '#a17c32' },
  white: { body: '#e9e5f5', foot: '#9ca3af' },
  dark: { body: '#312e4f', foot: '#18162b' },
};

/**
 * Convierte de forma segura cualquier `appearance` (nuevo o legacy del spritesheet)
 * a una apariencia válida para el Blob Lottie.
 */
export function resolveBlobAppearance(raw: any): BlobAppearance & {
  bodyColor: string;
  footColor: string;
  headphoneColor: string;
  bandColor: string;
  hat: BlobHatId;
  glasses: BlobGlassesId;
  aura: BlobAuraId;
  bgTheme: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_BLOB_APPEARANCE };
  }

  let bodyColor = DEFAULT_BLOB_APPEARANCE.bodyColor;
  let footColor = DEFAULT_BLOB_APPEARANCE.footColor;

  if (typeof raw.bodyColor === 'string' && raw.bodyColor.startsWith('#')) {
    bodyColor = raw.bodyColor;
    footColor = typeof raw.footColor === 'string' && raw.footColor.startsWith('#')
      ? raw.footColor
      : darkenHex(bodyColor, 0.24);
  } else if (typeof raw.color === 'string') {
    if (raw.color.startsWith('#')) {
      bodyColor = raw.color;
      footColor = darkenHex(bodyColor, 0.24);
    } else {
      const mapped = LEGACY_COLOR_MAP[raw.color.toLowerCase()];
      if (mapped) {
        bodyColor = mapped.body;
        footColor = mapped.foot;
      }
    }
  }

  const headphoneColor =
    typeof raw.headphoneColor === 'string' && raw.headphoneColor.startsWith('#')
      ? raw.headphoneColor
      : DEFAULT_BLOB_APPEARANCE.headphoneColor;

  const bandColor =
    typeof raw.bandColor === 'string' && raw.bandColor.startsWith('#')
      ? raw.bandColor
      : DEFAULT_BLOB_APPEARANCE.bandColor;

  const validHats: BlobHatId[] = ['none', 'cap', 'crown', 'beanie', 'antenna', 'visor', 'nurse'];
  let hat: BlobHatId = 'none';
  if (validHats.includes(raw.hat)) {
    hat = raw.hat;
  } else if (typeof raw.hatId === 'string') {
    if (raw.hatId.includes('crown') || raw.hatId.includes('corona')) hat = 'crown';
    else if (raw.hatId.includes('antenna')) hat = 'antenna';
    else if (raw.hatId.includes('cap') || raw.hatId.includes('gorra')) hat = 'cap';
  }

  const validGlasses: BlobGlassesId[] = ['none', 'sunglasses', 'nerd', 'cyber'];
  let glasses: BlobGlassesId = 'none';
  if (validGlasses.includes(raw.glasses)) {
    glasses = raw.glasses;
  }

  const validAuras: BlobAuraId[] = ['none', 'sparkles', 'lime-ring', 'gold'];
  const aura: BlobAuraId = validAuras.includes(raw.aura) ? raw.aura : 'none';

  const bgTheme = typeof raw.bgTheme === 'string' && raw.bgTheme ? raw.bgTheme : 'studio';

  return {
    bodyColor,
    footColor,
    headphoneColor,
    bandColor,
    hat,
    glasses,
    aura,
    bgTheme,
  };
}

export function darkenHex(hex: string, amount = 0.22): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#6d28d9';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function mixHex(a: string, b: string, ratio = 0.5): string {
  const ca = a.replace('#', '');
  const cb = b.replace('#', '');
  if (ca.length !== 6 || cb.length !== 6) return a;
  const r = Math.round(parseInt(ca.slice(0, 2), 16) * (1 - ratio) + parseInt(cb.slice(0, 2), 16) * ratio);
  const g = Math.round(parseInt(ca.slice(2, 4), 16) * (1 - ratio) + parseInt(cb.slice(2, 4), 16) * ratio);
  const bl = Math.round(parseInt(ca.slice(4, 6), 16) * (1 - ratio) + parseInt(cb.slice(4, 6), 16) * ratio);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

// ── Lottie JSON micro-DSL (idéntico al HTML entregado) ──
const S = (v: any) => ({ a: 0, k: v });
const K = (f: Array<[number, any]>) => ({
  a: 1,
  k: f.map(([t, v], n) =>
    n < f.length - 1
      ? { t, s: ([] as any[]).concat(v), i: { x: [0.6], y: [1] }, o: { x: [0.4], y: [0] } }
      : { t, s: ([] as any[]).concat(v) }
  ),
});
const col = (h: string): number[] => {
  const clean = h.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255);
};
const el = (x: number, y: number, w: number, h = w) => ({ ty: 'el', p: S([x, y]), s: S([w, h]) });
const rc = (x: number, y: number, w: number, h: number, r: number) => ({
  ty: 'rc',
  p: S([x + w / 2, y + h / 2]),
  s: S([w, h]),
  r: S(r),
});
const sh = (
  v: number[][],
  i?: number[][] | 0,
  o?: number[][] | 0,
  c = true
) => ({
  ty: 'sh',
  ks: S({
    v,
    i: i || v.map(() => [0, 0]),
    o: o || v.map(() => [0, 0]),
    c,
  }),
});
const fl = (h: string, op = 100) => ({ ty: 'fl', c: S(col(h)), o: S(op) });
const st = (h: string, w: number, op = 100) => ({
  ty: 'st',
  c: S(col(h)),
  w: S(w),
  o: S(op),
  lc: 2,
  lj: 2,
});
const gr = (...it: any[]) => ({
  ty: 'gr',
  it: [...it, { ty: 'tr', p: S([0, 0]), a: S([0, 0]), s: S([100, 100]), r: S(0), o: S(100) }],
});
const H = (f: Array<[number, number]>) => ({ a: 1, k: f.map(([t, v]) => ({ t, s: [v], h: 1 })) });
const arc = (x: number, y: number, w: number, h: number, c = '#160b2b', l = 13) =>
  gr(sh([[x - w, y], [x + w, y]], [[0, 0], [-w * 0.5, h * 1.3]], [[w * 0.5, h * 1.3], [0, 0]], false), st(c, l));
const shape = (w: number, y: number, up: number, dn: number, c = 0) => ({
  v: [[256 - w, y + c], [256, y - up], [256 + w, y + c], [256, y + dn]],
  i: [[0, dn * 0.55], [-w * 0.55, 0], [0, -up * 0.55], [w * 0.55, 0]],
  o: [[0, -up * 0.55], [w * 0.55, 0], [0, dn * 0.55], [-w * 0.55, 0]],
  c: true,
});
const mouth = (f: Array<[number, [number, number, number, number, number?]]>) =>
  gr({ ty: 'sh', ks: K(f.map(([t, a]) => [t, shape(...a)])) }, fl('#2b0b55'));
const heart = (x: number, y: number, r: number, c = '#ff4f8b') =>
  gr(
    sh(
      [[x, y - r * 0.4], [x, y + r]],
      [[-r * 0.5, -r * 0.9], [r * 1.4, -r * 0.9]],
      [[r * 0.5, -r * 0.9], [-r * 1.4, -r * 0.9]]
    ),
    fl(c)
  );
const white = (x: number, w = 80, h = 96) => gr(el(x, 234, w, h), fl('#ffffff'));
const ball = (x: number, y: number, d = 42) => [
  gr(el(x + 8, y - 9, d / 3), fl('#ffffff')),
  gr(el(x, y, d), fl('#160b2b')),
];

const M = [256, 325];

interface LayerOpts {
  a?: number[];
  p?: any;
  r?: any;
  s?: any;
  o?: any;
  parent?: number;
}

type AddLayerFn = (shapes: any[], opts?: LayerOpts) => void;

interface MoodDef {
  pos?: any;
  rot?: any;
  sc?: any;
  left?: any;
  right?: any;
  face: (add: AddLayerFn, bodyCol: string, hpCol: string) => void;
  bodyTint?: string;
}

const BEAT = K([
  [0, [100, 100]], [10, [118, 118]], [20, [100, 100]], [30, [118, 118]],
  [45, [100, 100]], [60, [100, 100]], [70, [118, 118]], [80, [100, 100]],
  [90, [118, 118]], [105, [100, 100]], [120, [100, 100]],
]);

const MOODS: Record<BlobMood, MoodDef> = {
  idle: {
    sc: K([[0, [100, 100]], [60, [103.5, 96.5]], [120, [100, 100]]]),
    left: K([[0, 0], [60, -8], [120, 0]]),
    right: K([[0, 0], [60, 10], [120, 0]]),
    face(add) {
      const blinkOpen = H([[0, 100], [54, 0], [60, 100], [120, 100]]);
      const blinkClosed = H([[0, 0], [54, 100], [60, 0], [120, 0]]);
      // Blush sutil
      add([gr(el(164, 294, 34, 18), el(348, 294, 34, 18), fl('#ff7ab6', 45))]);
      add([mouth([[0, [36, 322, 4, 22]], [60, [40, 322, 4, 26]], [120, [36, 322, 4, 22]]])]);
      add(ball(212, 240), { o: blinkOpen });
      add([white(208)], { o: blinkOpen });
      add(ball(300, 240), { o: blinkOpen });
      add([white(304)], { o: blinkOpen });
      add([arc(208, 238, 30, 14), arc(304, 238, 30, 14)], { o: blinkClosed });
    },
  },
  saludo: {
    right: K([[0, 0], [15, -30], [30, 20], [45, -30], [60, 20], [75, -30], [100, 0], [120, 0]]),
    face(add) {
      const on = H([[0, 0], [40, 100], [85, 0]]);
      const off = H([[0, 100], [40, 0], [85, 100]]);
      add([mouth([[0, [36, 322, 4, 24]], [40, [52, 320, 6, 48]], [85, [52, 320, 6, 48]], [100, [36, 322, 4, 24]]])]);
      add(ball(216, 242), { o: off });
      add([white(208)], { o: off });
      add([arc(208, 240, 30, -24)], { o: on });
      add(ball(296, 242));
      add([white(304)]);
    },
  },
  festejo: {
    pos: K([[0, [256, 432]], [20, [256, 432]], [50, [256, 340]], [80, [256, 432]], [120, [256, 432]]]),
    sc: K([[0, [100, 100]], [18, [115, 82]], [35, [90, 112]], [55, [100, 100]], [86, [118, 80]], [105, [100, 100]], [120, [100, 100]]]),
    left: K([[0, 0], [18, -20], [45, 90], [90, 90], [120, 0]]),
    right: K([[0, 0], [18, 20], [45, -30], [90, -30], [120, 0]]),
    face(add, _b, hpCol) {
      [hpCol, '#e5be6a', '#ff4f8b', '#b3c8ff', '#ffffff', hpCol, '#e5be6a', '#ff4f8b'].forEach((c, i) => {
        const x = 40 + i * 62;
        const d = (i * 23) % 50;
        add([gr(rc(-8, -13, 16, 26, 4), fl(c))], {
          parent: 0,
          p: K([[d, [x, -30, 0]], [d + 70, [x + (i % 2 ? 30 : -30), 470, 0]]]),
          r: K([[d, 0], [d + 70, 540]]),
        });
      });
      add([gr(el(256, 348, 54, 22), fl('#ff7ab6'))], { a: M });
      add([mouth([[0, [60, 315, 2, 55]], [60, [68, 312, 2, 66]], [120, [60, 315, 2, 55]]])]);
      add([arc(208, 240, 32, -30), arc(304, 240, 32, -30)]);
    },
  },
  enamorado: {
    rot: K([[0, -6], [60, 6], [120, -6]]),
    left: S(-35),
    right: S(75),
    face(add) {
      ([[80, 0], [420, 30], [130, 55]] as Array<[number, number]>).forEach(([x, d]) =>
        add([heart(0, 0, 24)], {
          parent: 0,
          p: K([[d, [x, 330, 0]], [d + 60, [x - 20, 70, 0]]]),
          o: K([[d, 0], [d + 10, 100], [d + 45, 100], [d + 60, 0]]),
        })
      );
      add([arc(256, 322, 34, 24)]);
      add([heart(208, 232, 42)], { a: [208, 232], s: BEAT });
      add([heart(304, 232, 42)], { a: [304, 232], s: BEAT });
      add([gr(el(168, 300, 44, 24), el(344, 300, 44, 24), fl('#ff7ab6'))]);
    },
  },
  sorpresa: {
    pos: K([[0, [256, 432]], [30, [256, 432]], [40, [256, 395]], [52, [256, 432]], [120, [256, 432]]]),
    left: K([[0, 0], [30, 0], [40, 70], [95, 70], [115, 0]]),
    right: K([[0, 0], [30, 0], [40, -25], [95, -25], [115, 0]]),
    face(add) {
      add([gr(rc(440, 70, 22, 70, 11), el(451, 166, 24), fl('#e5be6a'))], {
        parent: 0,
        o: H([[0, 0], [35, 100], [100, 0]]),
      });
      add([arc(208, 168, 28, -10), arc(304, 168, 28, -10)], {
        p: K([[0, [0, 20]], [30, [0, 20]], [40, [0, -10]], [95, [0, -10]], [115, [0, 20]]]),
      });
      add([mouth([[0, [24, 325, 4, 6]], [30, [24, 325, 4, 6]], [40, [30, 332, 36, 36]], [95, [30, 332, 36, 36]], [115, [24, 325, 4, 6]]])]);
      const pup = K([[0, [100, 100]], [30, [100, 100]], [40, [50, 50]], [95, [50, 50]], [115, [100, 100]]]);
      add(ball(214, 240), { a: [214, 240], s: pup });
      add(ball(298, 240), { a: [298, 240], s: pup });
      add([white(208, 84, 104), white(304, 84, 104)]);
    },
  },
  llanto: {
    sc: K([[0, [100, 100]], [15, [104, 95]], [30, [100, 100]], [45, [104, 95]], [60, [100, 100]], [75, [104, 95]], [90, [100, 100]], [105, [104, 95]], [120, [100, 100]]]),
    left: S(-35),
    right: S(75),
    face(add) {
      ([[180, 0], [332, 20], [180, 50], [332, 70]] as Array<[number, number]>).forEach(([x, d]) =>
        add([gr(el(0, 0, 22, 34), fl('#7dd3fc'))], {
          p: K([[d, [x, 272, 0]], [d + 45, [x + (x < 256 ? -20 : 20), 420, 0]]]),
          o: H([[0, 0], [d, 100], [d + 45, 0]]),
        })
      );
      add([mouth([[0, [40, 335, 18, 6, 18]], [20, [34, 338, 24, 14, 14]], [40, [40, 335, 18, 6, 18]], [60, [34, 338, 24, 14, 14]], [80, [40, 335, 18, 6, 18]], [100, [34, 338, 24, 14, 14]], [120, [40, 335, 18, 6, 18]]])]);
      add([gr(sh([[176, 190], [236, 170]], 0, 0, false), st('#2b0b55', 12)), gr(sh([[276, 170], [336, 190]], 0, 0, false), st('#2b0b55', 12))]);
      add([arc(208, 244, 30, 20), arc(304, 244, 30, 20)]);
    },
  },
  siesta: {
    left: S(-20),
    right: S(70),
    rot: K([[0, -4], [60, 4], [120, -4]]),
    sc: K([[0, [100, 100]], [60, [107, 92]], [120, [100, 100]]]),
    face(add, _b, hpCol) {
      [0, 40].forEach((d) =>
        add([gr(sh([[0, 0], [34, 0], [0, 34], [34, 34]], 0, 0, false), st(hpCol, 10))], {
          parent: 0,
          p: K([[d, [390, 190, 0]], [d + 80, [450, 50, 0]]]),
          s: K([[d, [40, 40]], [d + 80, [120, 120]]]),
          o: K([[d, 100], [d + 60, 100], [d + 80, 0]]),
        })
      );
      add([gr(el(300, 330, 56), fl('#b3c8ff'))], {
        a: [276, 325],
        s: K([[0, [30, 30]], [60, [110, 110]], [120, [30, 30]]]),
        o: S(80),
      });
      add([mouth([[0, [14, 328, 6, 8]], [60, [20, 330, 16, 18]], [120, [14, 328, 6, 8]]])]);
      add([arc(208, 240, 30, 20), arc(304, 240, 30, 20)]);
    },
  },
  comiendo: {
    sc: K([[0, [100, 100]], [20, [108, 93]], [40, [97, 105]], [60, [108, 93]], [80, [97, 105]], [100, [106, 95]], [120, [100, 100]]]),
    left: K([[0, -25], [30, -45], [60, -25], [90, -45], [120, -25]]),
    right: K([[0, 55], [30, 25], [60, 55], [90, 25], [120, 55]]),
    face(add) {
      // Miguitas / chispitas felices
      [[-30, 10], [32, 35], [-18, 65]].forEach(([dx, d]) =>
        add([gr(el(0, 0, 14, 14), fl('#e5be6a'))], {
          parent: 0,
          p: K([[d, [256 + dx, 330, 0]], [d + 35, [256 + dx * 2.4, 390, 0]]]),
          o: K([[d, 100], [d + 25, 80], [d + 35, 0]]),
        })
      );
      add([gr(el(164, 298, 42, 22), el(348, 298, 42, 22), fl('#ff7ab6', 75))]);
      add([mouth([[0, [48, 324, 10, 44]], [20, [34, 324, 8, 12]], [40, [50, 324, 12, 46]], [60, [34, 324, 8, 12]], [80, [48, 324, 10, 44]], [100, [36, 324, 8, 14]], [120, [48, 324, 10, 44]]])]);
      add([arc(208, 238, 30, -26), arc(304, 238, 30, -26)]);
    },
  },
  banando: {
    rot: K([[0, -5], [60, 5], [120, -5]]),
    sc: K([[0, [100, 100]], [60, [105, 95]], [120, [100, 100]]]),
    left: K([[0, 15], [60, -15], [120, 15]]),
    right: K([[0, -15], [60, 20], [120, -15]]),
    face(add) {
      // Burbujas flotantes
      ([[130, 240, 34, 0], [385, 220, 28, 25], [200, 120, 22, 45], [330, 130, 30, 15]] as Array<[number, number, number, number]>).forEach(([x, y, sz, d]) =>
        add([gr(el(0, 0, sz), fl('#bae6fd', 45), st('#e0f2fe', 4))], {
          parent: 0,
          p: K([[d, [x, y, 0]], [d + 60, [x + (x < 256 ? -18 : 18), y - 105, 0]]]),
          o: K([[d, 0], [d + 12, 100], [d + 48, 90], [d + 60, 0]]),
        })
      );
      add([gr(el(164, 294, 38, 20), el(348, 294, 38, 20), fl('#ff7ab6', 55))]);
      add([mouth([[0, [44, 322, 4, 34]], [60, [48, 322, 4, 40]], [120, [44, 322, 4, 34]]])]);
      add([arc(208, 238, 30, -24), arc(304, 238, 30, -24)]);
    },
  },
  hambriento: {
    sc: K([[0, [100, 100]], [40, [103, 96]], [80, [98, 101]], [120, [100, 100]]]),
    rot: K([[0, -3], [60, 3], [120, -3]]),
    left: S(-18),
    right: S(35),
    face(add) {
      add([gr(rc(415, 110, 14, 14, 7), fl('#e5be6a'))], {
        parent: 0,
        o: K([[0, 0], [45, 100], [90, 0]]),
      });
      add([mouth([[0, [36, 336, 18, 8, 12]], [60, [32, 338, 22, 12, 14]], [120, [36, 336, 18, 8, 12]]])]);
      add(ball(212, 248, 38));
      add([white(208, 76, 86)]);
      add(ball(300, 248, 38));
      add([white(304, 76, 86)]);
      add([gr(sh([[176, 192], [234, 178]], 0, 0, false), st('#2b0b55', 10)), gr(sh([[278, 178], [336, 192]], 0, 0, false), st('#2b0b55', 10))]);
    },
  },
  jugando: {
    pos: K([[0, [256, 432]], [30, [256, 386]], [60, [256, 432]], [90, [256, 386]], [120, [256, 432]]]),
    rot: K([[0, -5], [30, 5], [60, -5], [90, 5], [120, -5]]),
    sc: K([[0, [108, 92]], [30, [94, 108]], [60, [108, 92]], [90, [94, 108]], [120, [108, 92]]]),
    left: K([[0, -20], [30, 65], [60, -20], [90, 65], [120, -20]]),
    right: K([[0, 20], [30, -50], [60, 20], [90, -50], [120, 20]]),
    face(add, _b, hpCol) {
      // Notas musicales flotando
      [[420, 120, 0], [82, 160, 35]].forEach(([x, y, d]) =>
        add([gr(el(0, 0, 20, 16), st(hpCol, 0), fl(hpCol)), gr(rc(6, -34, 7, 34, 3), rc(6, -34, 22, 8, 3), fl(hpCol))], {
          parent: 0,
          p: K([[d, [x, y + 60, 0]], [d + 70, [x + (x > 256 ? 25 : -25), y - 35, 0]]]),
          o: K([[d, 0], [d + 15, 100], [d + 55, 100], [d + 70, 0]]),
        })
      );
      add([mouth([[0, [54, 318, 4, 48]], [60, [62, 316, 4, 54]], [120, [54, 318, 4, 48]]])]);
      add([arc(208, 238, 30, -26), arc(304, 238, 30, -26)]);
    },
  },
  enfermo: {
    bodyTint: '#7a7899',
    rot: K([[0, -3], [60, 3], [120, -3]]),
    sc: K([[0, [102, 97]], [60, [106, 93]], [120, [102, 97]]]),
    left: S(-25),
    right: S(65),
    face(add) {
      // Termómetro sutil saliendo de la boca
      add([gr(rc(266, 326, 68, 14, 7), fl('#ffffff'), st('#cbd5e1', 3)), gr(el(332, 333, 20), fl('#fb7185')), gr(rc(278, 330, 52, 6, 3), fl('#fb7185'))]);
      // Curita / band-aid en la frente
      add([gr(rc(282, 134, 54, 22, 6), fl('#fde68a'), st('#d97706', 3)), gr(rc(300, 136, 18, 18, 2), fl('#fef3c7'))]);
      // Ojos cansados / mareados
      add([
        gr(sh([[188, 224], [228, 256]], 0, 0, false), st('#160b2b', 11)),
        gr(sh([[228, 224], [188, 256]], 0, 0, false), st('#160b2b', 11)),
        gr(sh([[284, 224], [324, 256]], 0, 0, false), st('#160b2b', 11)),
        gr(sh([[324, 224], [284, 256]], 0, 0, false), st('#160b2b', 11)),
      ]);
      add([mouth([[0, [26, 334, 10, 6, 8]], [60, [30, 336, 14, 8, 10]], [120, [26, 334, 10, 6, 8]]])]);
    },
  },
};

function addHatLayer(add: AddLayerFn, hat: BlobHatId, hpColor: string) {
  if (hat === 'none') return;
  if (hat === 'crown') {
    add([
      gr(
        sh([[196, 106], [190, 56], [224, 82], [256, 40], [288, 82], [322, 56], [316, 106]], 0, 0, true),
        fl('#facc15'),
        st('#ca8a04', 5)
      ),
      gr(el(256, 88, 14), fl('#ff4f8b')),
      gr(el(222, 92, 10), fl('#7dd3fc')),
      gr(el(290, 92, 10), fl('#7dd3fc')),
    ]);
  } else if (hat === 'cap') {
    add([
      gr(sh([[176, 128], [256, 62], [336, 128]], [[0, 0], [-42, 0], [0, 0]], [[0, 0], [42, 0], [0, 0]], true), fl('#1e293b'), st(hpColor, 5)),
      gr(rc(170, 120, 198, 22, 11), fl('#0f172a'), st(hpColor, 4)),
    ]);
  } else if (hat === 'beanie') {
    add([
      gr(sh([[176, 134], [256, 56], [336, 134]], [[0, 0], [-46, 0], [0, 0]], [[0, 0], [46, 0], [0, 0]], true), fl('#ff4f8b')),
      gr(rc(172, 118, 168, 30, 15), fl('#fb7185')),
      gr(el(256, 52, 34), fl('#fff1f2')),
    ]);
  } else if (hat === 'antenna') {
    add([
      gr(sh([[256, 92], [256, 36]], 0, 0, false), st('#2a2d4a', 12)),
      gr(el(256, 28, 34), fl(hpColor)),
      gr(el(250, 22, 10), fl('#ffffff', 75)),
    ]);
  } else if (hat === 'visor') {
    add([
      gr(rc(176, 108, 160, 22, 11), fl('#2a2d4a')),
      gr(rc(186, 122, 180, 18, 9), fl(hpColor, 85)),
    ]);
  } else if (hat === 'nurse') {
    add([
      gr(rc(200, 62, 112, 48, 12), fl('#f8fafc'), st('#cbd5e1', 4)),
      gr(rc(248, 72, 16, 28, 3), fl('#ef4444')),
      gr(rc(242, 78, 28, 16, 3), fl('#ef4444')),
    ]);
  }
}

function addGlassesLayer(add: AddLayerFn, glasses: BlobGlassesId, hpColor: string) {
  if (glasses === 'none') return;
  if (glasses === 'sunglasses') {
    add([
      gr(rc(160, 212, 86, 54, 18), fl('#0f172a', 92), st('#e5be6a', 5)),
      gr(rc(266, 212, 86, 54, 18), fl('#0f172a', 92), st('#e5be6a', 5)),
      gr(sh([[246, 232], [266, 232]], 0, 0, false), st('#e5be6a', 8)),
      gr(sh([[176, 224], [198, 246]], 0, 0, false), st('#ffffff', 5, 40)),
      gr(sh([[282, 224], [304, 246]], 0, 0, false), st('#ffffff', 5, 40)),
    ]);
  } else if (glasses === 'nerd') {
    add([
      gr(el(206, 236, 86, 72), fl('#ffffff', 12), st('#1e1b4b', 10)),
      gr(el(306, 236, 86, 72), fl('#ffffff', 12), st('#1e1b4b', 10)),
      gr(sh([[249, 234], [263, 234]], 0, 0, false), st('#1e1b4b', 9)),
    ]);
  } else if (glasses === 'cyber') {
    add([
      gr(rc(148, 210, 216, 48, 20), fl('#090d1a', 85), st(hpColor, 6)),
      gr(rc(166, 228, 180, 10, 5), fl(hpColor, 95)),
    ]);
  }
}

function addAuraLayer(add: AddLayerFn, aura: BlobAuraId, hpColor: string) {
  if (aura === 'none') return;
  if (aura === 'lime-ring') {
    add(
      [gr(el(256, 270, 390, 390), st(hpColor, 8, 55))],
      {
        parent: 0,
        a: [256, 270],
        s: K([[0, [94, 94]], [60, [104, 104]], [120, [94, 94]]]),
        o: K([[0, 35], [60, 80], [120, 35]]),
      }
    );
  } else if (aura === 'gold') {
    add(
      [gr(el(256, 270, 410, 410), fl('#e5be6a', 14), st('#facc15', 6, 60))],
      {
        parent: 0,
        a: [256, 270],
        s: K([[0, [96, 96]], [60, [106, 106]], [120, [96, 96]]]),
      }
    );
  } else if (aura === 'sparkles') {
    [[86, 120, 0], [428, 160, 35], [96, 360, 65], [420, 350, 95]].forEach(([x, y, d]) => {
      add(
        [gr(sh([[0, -20], [5, -5], [20, 0], [5, 5], [0, 20], [-5, 5], [-20, 0], [-5, -5]], 0, 0, true), fl('#e5be6a'))],
        {
          parent: 0,
          p: S([x, y, 0]),
          s: K([[d, [20, 20]], [(d + 30) % 120, [110, 110]], [(d + 60) % 120, [20, 20]]]),
          o: K([[d, 10], [(d + 30) % 120, 100], [(d + 60) % 120, 10]]),
        }
      );
    });
  }
}

/**
 * Construye el objeto animationData listo para `lottie.loadAnimation`.
 */
export function buildBlobAnimationData(
  mood: BlobMood,
  appearanceInput?: Partial<BlobAppearance> | any
) {
  const D = 120;
  const appearance = resolveBlobAppearance(appearanceInput);
  const m = MOODS[mood] || MOODS.idle;
  const bodyCol = m.bodyTint ? mixHex(appearance.bodyColor, m.bodyTint, 0.45) : appearance.bodyColor;
  const footCol = m.bodyTint ? darkenHex(bodyCol, 0.25) : appearance.footColor;
  const hpCol = appearance.headphoneColor;
  const bandCol = appearance.bandColor;

  const layers: any[] = [];
  let n = 1;
  const add: AddLayerFn = (shapes, { a = [0, 0], p, r, s, o, parent = 1 } = {}) => {
    layers.push({
      ty: 4,
      ind: ++n,
      parent: parent || undefined,
      ip: 0,
      op: D,
      st: 0,
      shapes,
      ks: {
        a: S(a),
        p: p || S(a),
        r: r || S(0),
        s: s || S([100, 100]),
        o: o || S(100),
      },
    });
  };

  // En Lottie, las capas primeras se dibujan ARRIBA
  // 1) Sombrero (delante de vincha)
  const effectiveHat: BlobHatId = mood === 'enfermo' && appearance.hat === 'none' ? 'nurse' : appearance.hat;
  addHatLayer(add, effectiveHat, hpCol);

  // 2) Lentes (encima de los ojos)
  if (mood !== 'siesta') {
    addGlassesLayer(add, appearance.glasses, hpCol);
  }

  // 3) Cara / expresiones / partículas
  m.face(add, bodyCol, hpCol);

  // 4) Auriculares (copas lima + vincha)
  add([
    gr(rc(78, 198, 54, 92, 27), rc(380, 198, 54, 92, 27), fl(hpCol)),
    gr(sh([[112, 228], [400, 228]], [[0, 0], [12, -208]], [[-12, -208], [0, 0]], false), st(bandCol, 24)),
  ]);

  // 5) Cuerpo blob
  add([
    gr(
      sh(
        [[256, 82], [412, 292], [256, 432], [100, 292]],
        [[-110, 0], [0, -116], [100, 0], [0, 98]],
        [[110, 0], [0, 98], [-100, 0], [0, -116]]
      ),
      fl(bodyCol)
    ),
  ]);

  // 6) Brazos
  const arm = (x: number, y: number, x2: number, y2: number, r: any) =>
    add([gr(sh([[x, y], [x2, y2]], 0, 0, false), st(bodyCol, 44))], { a: [x, y], r });
  arm(130, 312, 76, 350, m.left);
  arm(382, 300, 438, 236, m.right);

  // 7) Pies
  add([gr(rc(166, 408, 70, 44, 22), rc(276, 408, 70, 44, 22), fl(footCol))]);

  // 8) Aura detrás del cuerpo
  addAuraLayer(add, appearance.aura, hpCol);

  // 9) Controlador raíz (pivote en la base)
  layers.push({
    ty: 3,
    ind: 1,
    ip: 0,
    op: D,
    st: 0,
    ks: {
      a: S([256, 432]),
      p: m.pos || S([256, 432]),
      r: m.rot || S(0),
      s: m.sc || K([[0, [100, 100]], [60, [103, 97]], [120, [100, 100]]]),
      o: S(0),
    },
  });

  // 10) Sombra en el piso
  add([gr(el(256, 452, 280, 36), fl('#000000'))], { parent: 0, a: [256, 452], o: S(32) });

  return { v: '5.12.2', fr: 60, ip: 0, op: D, w: 512, h: 512, layers };
}
