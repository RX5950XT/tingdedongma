// Mode 2 picture (SPEC §10.5): an original park scene drawn in the wall-chart palette.
// Six things to get across: yellow slide (centre), child in red on it, brown dog (bottom left),
// old person on a bench (right), big tree (background), blue balloon (sky).
// Extra detail (clouds, hills, grass, flowers) stays small and muted so the six things remain the obvious ones.
import { useId } from 'react';

const INK = '#0F1E3A';
const SKIN = '#F2C9A0';
const SKIN_SHADE = '#E3B184';
const WOOD = '#8A5A3B';
const WOOD_DARK = '#6E4529';
const DOG = '#8B5E34';
const DOG_DARK = '#6B4423';

export function Picture({ className = '' }: { className?: string }) {
  const id = useId().replace(/:/g, '');
  const sky = `${id}-sky`;
  const lawn = `${id}-lawn`;
  return (
    <svg viewBox="0 0 400 260" role="img" aria-label="一張公園的圖" className={`block h-auto w-full ${className}`}>
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D3E2F8" />
          <stop offset="1" stopColor="#EEF3FB" />
        </linearGradient>
        <linearGradient id={lawn} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#C4E6CC" />
          <stop offset="1" stopColor="#A9D8B6" />
        </linearGradient>
      </defs>

      {/* sky, sun, clouds */}
      <rect width="400" height="260" fill={`url(#${sky})`} />
      <circle cx="342" cy="44" r="29" fill="#FFF8DC" opacity="0.75" />
      <circle cx="342" cy="44" r="20" fill="#FFEFB0" />
      <path d="M30 46a10 10 0 0 1 14-9 14 14 0 0 1 26 2 9 9 0 0 1 4 17H34a8 8 0 0 1-4-10z" fill="#FFFFFF" opacity="0.85" />
      <path d="M168 30a8 8 0 0 1 11-7 11 11 0 0 1 21 2 7 7 0 0 1 3 13h-32a6 6 0 0 1-3-8z" fill="#FFFFFF" opacity="0.7" />

      {/* far hills */}
      <path d="M0 176c40-22 90-30 140-18s70 10 110-6 100-18 150 4v30H0z" fill="#CFE8D6" />
      <path d="M0 184c60-12 110-10 170-2 70 8 140-2 230-10v30H0z" fill="#C2E2CB" />

      {/* tree, background left of centre */}
      <ellipse cx="102" cy="194" rx="34" ry="5" fill="#7FB48F" opacity="0.45" />
      <path d="M94 194c3-26 4-58 2-98h12c-2 40-1 72 2 98z" fill={WOOD} />
      <path d="M104 132c8-6 14-12 18-22" stroke={WOOD} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M100 194c1-30 2-64 1-98" stroke={WOOD_DARK} strokeWidth="2" opacity="0.35" fill="none" />
      <circle cx="70" cy="104" r="28" fill="#25784A" />
      <circle cx="132" cy="100" r="30" fill="#25784A" />
      <circle cx="100" cy="80" r="44" fill="#2E8B57" />
      <circle cx="76" cy="100" r="24" fill="#2E8B57" />
      <circle cx="128" cy="98" r="25" fill="#349A61" />
      <circle cx="92" cy="62" r="20" fill="#3FA56E" />
      <circle cx="120" cy="74" r="14" fill="#3FA56E" />
      <g fill="#5BBB84" opacity="0.8">
        <circle cx="84" cy="54" r="5" />
        <circle cx="114" cy="66" r="4" />
        <circle cx="62" cy="92" r="4" />
        <circle cx="138" cy="90" r="4" />
      </g>

      {/* lawn */}
      <path d="M0 192c80-10 160-12 240-8s120 6 160 2v74H0z" fill={`url(#${lawn})`} />
      <g stroke="#8CC79F" strokeWidth="1.6" strokeLinecap="round">
        <path d="M128 232l2-6M132 232l-1-7M226 242l2-6M230 242l-1-7M300 238l2-6M304 238l-1-7M20 206l2-5M24 206l-1-6M262 210l2-5M266 210l-1-6" />
      </g>
      <g>
        <circle cx="140" cy="244" r="2.4" fill="#FFFFFF" />
        <circle cx="146" cy="240" r="2.4" fill="#F4A3B4" />
        <circle cx="248" cy="232" r="2.4" fill="#FFFFFF" />
        <circle cx="290" cy="248" r="2.4" fill="#F4A3B4" />
        <circle cx="216" cy="250" r="2.4" fill="#FFFFFF" />
      </g>

      {/* balloon in the sky */}
      <path d="M262 79c-5 10 5 18-1 28s4 16 0 24" stroke="#4D5B75" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <path d="M259 74h6l2 5h-10z" fill="#1F63C0" />
      <ellipse cx="262" cy="55" rx="16" ry="20" fill="#2F7DE1" />
      <path d="M262 75c-9-2-15-10-15-20" stroke="#1F63C0" strokeWidth="3" fill="none" opacity="0.5" />
      <ellipse cx="256" cy="46" rx="4" ry="7" fill="#FFFFFF" opacity="0.5" transform="rotate(20 256 46)" />

      {/* slide, centre */}
      <ellipse cx="226" cy="216" rx="64" ry="6" fill="#7FB48F" opacity="0.45" />
      <g stroke="#B7791F" strokeWidth="3.4" strokeLinecap="round">
        <path d="M168 214V118M196 214V118" />
        <path d="M172 136h20M172 156h20M172 176h20M172 196h20" />
      </g>
      <path d="M163 98v16M201 98v16" stroke="#B7791F" strokeWidth="3" strokeLinecap="round" />
      <path d="M163 98h38" stroke="#B7791F" strokeWidth="3" strokeLinecap="round" />
      <path d="M201 122c24 4 38 30 50 62 6 16 14 24 30 28l-3 9c-22-4-33-16-39-34-10-28-21-52-38-56z" fill="#E0A82E" />
      <path d="M200 116c24 4 38 30 50 62 6 16 14 24 30 28l-3 8c-20-4-31-16-37-33-10-28-22-52-40-56z" fill="#F6C343" />
      <path d="M206 120c18 6 30 28 40 56" stroke="#FCE08A" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <rect x="158" y="112" width="48" height="10" rx="4" fill="#F6C343" />
      <rect x="158" y="118" width="48" height="4" rx="2" fill="#E0A82E" />

      {/* child in red on top of the slide, waving */}
      <path d="M176 112v-9M188 112v-9" stroke="#2C3B57" strokeWidth="5" strokeLinecap="round" />
      <path d="M173 104v-8c0-6 4-10 9-10s9 4 9 10v8z" fill="#D7263D" />
      <path d="M173 100h18" stroke="#B51D31" strokeWidth="2" opacity="0.6" />
      <path d="M175 92l-6 10" stroke="#D7263D" strokeWidth="5" strokeLinecap="round" />
      <circle cx="168" cy="103" r="2.6" fill={SKIN} />
      <path d="M189 91l11-9" stroke="#D7263D" strokeWidth="5" strokeLinecap="round" />
      <circle cx="202" cy="80" r="2.8" fill={SKIN} />
      <circle cx="182" cy="76" r="9.5" fill={SKIN} />
      <path d="M172.5 75c0-7 5-11 10-11s9 3 9.5 9c-4-3-10-4-15-1z" fill={INK} />
      <circle cx="179" cy="77" r="1.2" fill={INK} />
      <circle cx="186" cy="77" r="1.2" fill={INK} />
      <path d="M179.5 81c1.5 1.4 3.5 1.4 5 0" stroke={INK} strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <circle cx="177" cy="80" r="1.6" fill="#F4A3B4" opacity="0.8" />
      <circle cx="188" cy="80" r="1.6" fill="#F4A3B4" opacity="0.8" />

      {/* bench + old person, right */}
      <ellipse cx="342" cy="222" rx="48" ry="5" fill="#7FB48F" opacity="0.45" />
      <path d="M308 182v38M374 182v38" stroke={WOOD_DARK} strokeWidth="5" strokeLinecap="round" />
      <rect x="300" y="166" width="82" height="6" rx="3" fill={WOOD} />
      <rect x="300" y="176" width="82" height="6" rx="3" fill={WOOD} />
      {/* person sits in front of the backrest */}
      <path d="M327 196v-24c0-7 5-12 12-12s12 5 12 12v24z" fill="#5D6A84" />
      <path d="M339 162v34" stroke="#4D5B75" strokeWidth="1.6" />
      <circle cx="339" cy="174" r="1.2" fill="#C8D6EF" />
      <circle cx="339" cy="182" r="1.2" fill="#C8D6EF" />
      <path d="M347 176l10 8" stroke="#5D6A84" strokeWidth="6" strokeLinecap="round" />
      <circle cx="359" cy="185" r="3" fill={SKIN} />
      <path d="M359 168l7 50" stroke={WOOD_DARK} strokeWidth="3" strokeLinecap="round" />
      <path d="M355 168c2-4 6-4 8 0" stroke={WOOD_DARK} strokeWidth="3" strokeLinecap="round" fill="none" />
      <circle cx="339" cy="148" r="10.5" fill={SKIN} />
      <path d="M346 151a8 8 0 0 1-3 5" stroke={SKIN_SHADE} strokeWidth="1.4" fill="none" />
      <path d="M328.5 148c0-9 5-13 10.5-13s10.5 4 10.5 13c-2-5-6-7-10.5-7s-8.5 2-10.5 7z" fill="#E5E7EB" />
      <path d="M328.5 149c-.5 3 0 5 1.5 6M349.5 149c.5 3 0 5-1.5 6" stroke="#E5E7EB" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <g stroke="#4D5B75" strokeWidth="1.2" fill="none">
        <circle cx="335" cy="149" r="3" />
        <circle cx="343.5" cy="149" r="3" />
        <path d="M338 149h2.5" />
      </g>
      <path d="M336 155c1.6 1 3.6 1 5 0" stroke={INK} strokeWidth="1.1" strokeLinecap="round" fill="none" />
      <rect x="300" y="194" width="82" height="7" rx="3" fill={WOOD} />
      <path d="M300 197h82" stroke={WOOD_DARK} strokeWidth="1.4" opacity="0.5" />
      <path d="M346 198h14v16" stroke="#2C3B57" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M357 217h9" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M332 198h12v16" stroke="#2C3B57" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M341 217h9" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />

      {/* brown dog, bottom left */}
      <ellipse cx="70" cy="252" rx="36" ry="4" fill="#7FB48F" opacity="0.5" />
      <path d="M42 222c-10-4-14-12-10-20" stroke={DOG} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M50 236v13M84 236v13" stroke={DOG_DARK} strokeWidth="5.5" strokeLinecap="round" />
      <ellipse cx="66" cy="226" rx="27" ry="14" fill={DOG} />
      <ellipse cx="58" cy="220" rx="8" ry="5" fill={DOG_DARK} opacity="0.55" />
      <path d="M58 238v13M76 238v13" stroke={DOG} strokeWidth="5.5" strokeLinecap="round" />
      <path d="M55 252h6M73 252h6" stroke={DOG_DARK} strokeWidth="3" strokeLinecap="round" />
      <circle cx="94" cy="212" r="12" fill={DOG} />
      <ellipse cx="104" cy="216" rx="7" ry="5" fill="#A9764A" />
      <circle cx="109" cy="214" r="2.4" fill={INK} />
      <path d="M86 204c-6 0-9 8-6 16 5-2 8-8 6-16z" fill={DOG_DARK} />
      <circle cx="97" cy="208" r="1.9" fill={INK} />
      <circle cx="97.6" cy="207.4" r="0.6" fill="#FFFFFF" />
      <path d="M102 220c2 1 4 1 5 0" stroke={INK} strokeWidth="1.1" strokeLinecap="round" fill="none" />
    </svg>
  );
}
