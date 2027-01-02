import { h } from 'preact';

/**
 * Props SVG para el escenario de la mascota (reemplazan a los emojis de muebles).
 * Estilo: rellenos planos sin contorno, formas redondeadas, paleta
 * violeta/lima/ámbar/coral pensada para fondos oscuros. viewBox 240x240, sin fondo.
 */

interface PetFurnitureIconProps {
  className?: string;
}

export function PetSofaIcon({ className }: PetFurnitureIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 240"
      width="100%"
      height="100%"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect x="52" y="178" width="34" height="34" rx="15" fill="#b99248" />
      <rect x="154" y="178" width="34" height="34" rx="15" fill="#b99248" />
      <path d="M46 110 C46 54 76 34 120 34 C164 34 194 54 194 110 V160 H46 Z" fill="#9146ff" />
      <rect x="34" y="128" width="172" height="68" rx="32" fill="#7a35e0" />
      <rect x="52" y="124" width="70" height="42" rx="21" fill="#a96dff" />
      <rect x="118" y="124" width="70" height="42" rx="21" fill="#a96dff" />
      <rect x="14" y="98" width="50" height="94" rx="25" fill="#9146ff" />
      <rect x="176" y="98" width="50" height="94" rx="25" fill="#9146ff" />
      <rect x="128" y="86" width="50" height="46" rx="20" fill="#ff4f8b" transform="rotate(12 153 109)" />
    </svg>
  );
}

export function PetSideTableIcon({ className }: PetFurnitureIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 240"
      width="100%"
      height="100%"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect x="48" y="104" width="34" height="108" rx="17" fill="#b99248" />
      <rect x="158" y="104" width="34" height="108" rx="17" fill="#b99248" />
      <rect x="44" y="88" width="152" height="66" rx="28" fill="#b99248" />
      <rect x="20" y="62" width="200" height="48" rx="24" fill="#e5be6a" />
      <rect x="84" y="118" width="72" height="24" rx="12" fill="#e5be6a" />
      <circle cx="120" cy="130" r="7" fill="#1d1035" />
    </svg>
  );
}

export function PetPlantIcon({ className }: PetFurnitureIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 240"
      width="100%"
      height="100%"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M120 148 C70 156 24 128 30 92 C36 62 106 76 120 148 Z" fill="#b4cd02" />
      <path d="M120 148 C170 156 216 128 210 92 C204 62 134 76 120 148 Z" fill="#b4cd02" />
      <path d="M120 148 C72 124 66 28 120 22 C174 28 168 124 120 148 Z" fill="#c9e31a" />
      <path d="M54 152 H186 L174 196 C168 214 154 220 120 220 C86 220 72 214 66 196 Z" fill="#ff4f8b" />
      <rect x="44" y="134" width="152" height="36" rx="18" fill="#ff77a6" />
    </svg>
  );
}

export function PetTvIcon({ className }: PetFurnitureIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 240"
      width="100%"
      height="100%"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M108 72 L76 32 M132 72 L164 32" stroke="#2dd4bf" stroke-width="12" stroke-linecap="round" />
      <circle cx="74" cy="30" r="14" fill="#ff4f8b" />
      <circle cx="166" cy="30" r="14" fill="#ff4f8b" />
      <rect x="52" y="184" width="36" height="34" rx="15" fill="#159e91" />
      <rect x="152" y="184" width="36" height="34" rx="15" fill="#159e91" />
      <rect x="20" y="60" width="200" height="142" rx="58" fill="#2dd4bf" />
      <rect x="40" y="78" width="130" height="106" rx="40" fill="#fff1cf" />
      <ellipse cx="83" cy="122" rx="10" ry="12" fill="#1d1035" />
      <ellipse cx="127" cy="122" rx="10" ry="12" fill="#1d1035" />
      <circle cx="86" cy="118" r="4" fill="#ffffff" />
      <circle cx="130" cy="118" r="4" fill="#ffffff" />
      <path d="M89 143 H121 C118 163 92 163 89 143 Z" fill="#1d1035" />
      <ellipse cx="62" cy="142" rx="10" ry="6" fill="#ff9dbd" />
      <ellipse cx="148" cy="142" rx="10" ry="6" fill="#ff9dbd" />
      <circle cx="194" cy="114" r="11" fill="#e5be6a" />
      <circle cx="194" cy="146" r="11" fill="#e5be6a" />
    </svg>
  );
}

export function PetLampIcon({ className }: PetFurnitureIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 240"
      width="100%"
      height="100%"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M146 194 Q210 140 140 72" fill="none" stroke="#7a35e0" stroke-width="20" stroke-linecap="round" />
      <path d="M82 208 C82 182 106 174 142 174 C178 174 202 182 202 208 Q202 220 188 220 H96 Q82 220 82 208 Z" fill="#9146ff" />
      <g transform="rotate(28 100 82)">
        <circle cx="100" cy="122" r="27" fill="#fff1cf" />
        <path d="M36 112 C36 64 62 40 100 40 C138 40 164 64 164 112 Q164 130 146 130 H54 Q36 130 36 112 Z" fill="#b4cd02" />
      </g>
    </svg>
  );
}

export function PetBedIcon({ className }: PetFurnitureIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 240"
      width="100%"
      height="100%"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect x="44" y="188" width="28" height="30" rx="12" fill="#b99248" />
      <rect x="172" y="188" width="28" height="30" rx="12" fill="#b99248" />
      <rect x="24" y="52" width="42" height="128" rx="21" fill="#7a35e0" />
      <rect x="36" y="140" width="180" height="56" rx="24" fill="#9146ff" />
      <rect x="40" y="112" width="176" height="36" rx="18" fill="#fff1cf" />
      <rect x="50" y="88" width="62" height="34" rx="16" fill="#ffffff" />
      <rect x="108" y="118" width="108" height="46" rx="20" fill="#b4cd02" />
      <rect x="108" y="118" width="108" height="18" rx="9" fill="#c9e31a" />
    </svg>
  );
}

export function PetBathtubIcon({ className }: PetFurnitureIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 240"
      width="100%"
      height="100%"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect x="52" y="188" width="26" height="28" rx="12" fill="#b99248" />
      <rect x="162" y="188" width="26" height="28" rx="12" fill="#b99248" />
      <path d="M196 96 Q196 40 154 34" fill="none" stroke="#e5be6a" stroke-width="12" stroke-linecap="round" />
      <circle cx="202" cy="98" r="13" fill="#ff4f8b" />
      <circle cx="70" cy="72" r="17" fill="#ffffff" />
      <circle cx="104" cy="58" r="13" fill="#ffffff" />
      <circle cx="136" cy="74" r="15" fill="#ffffff" />
      <rect x="28" y="98" width="184" height="80" rx="38" fill="#2dd4bf" />
      <rect x="28" y="98" width="184" height="34" rx="17" fill="#159e91" />
      <rect x="44" y="106" width="152" height="18" rx="9" fill="#7dd3fc" />
    </svg>
  );
}

export function PetMirrorIcon({ className }: PetFurnitureIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 240"
      width="100%"
      height="100%"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect x="66" y="182" width="24" height="36" rx="11" fill="#9146ff" />
      <rect x="150" y="182" width="24" height="36" rx="11" fill="#9146ff" />
      <circle cx="120" cy="106" r="66" fill="#2dd4bf" />
      <circle cx="120" cy="106" r="52" fill="#dff6ff" />
      <ellipse cx="98" cy="86" rx="16" ry="9" fill="#ffffff" transform="rotate(-28 98 86)" />
      <path d="M186 52 L190 66 L204 70 L190 74 L186 88 L182 74 L168 70 L182 66 Z" fill="#e5be6a" />
    </svg>
  );
}
