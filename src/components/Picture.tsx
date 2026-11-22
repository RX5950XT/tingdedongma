// Mode 2 picture (SPEC §10.5): an original park scene drawn in the wall-chart palette.
// Six things to get across: yellow slide (centre), child in red on it, brown dog (bottom left),
// old person on a bench (right), big tree (background), blue balloon (sky).
export function Picture({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 260" role="img" aria-label="一張公園的圖" className={`block h-auto w-full ${className}`}>
      <rect width="400" height="260" fill="#E3EAF7" />
      <circle cx="342" cy="44" r="20" fill="#FFF3C4" />
      {/* tree, background left of centre */}
      <rect x="92" y="96" width="16" height="96" rx="5" fill="#8A5A3B" />
      <circle cx="100" cy="82" r="44" fill="#2E8B57" />
      <circle cx="72" cy="104" r="28" fill="#2E8B57" />
      <circle cx="130" cy="102" r="30" fill="#3A9D66" />
      {/* ground */}
      <path d="M0 186c80-10 160-12 240-8s120 6 160 2v80H0z" fill="#BFE3C8" />
      {/* balloon in the sky */}
      <path d="M262 74c4 16-6 26 2 44" stroke="#4D5B75" strokeWidth="1.6" fill="none" />
      <ellipse cx="262" cy="56" rx="15" ry="19" fill="#2F7DE1" />
      <path d="M258 74h8l-4 5z" fill="#2F7DE1" />
      {/* slide, centre */}
      <g stroke="#B7791F" strokeWidth="3" strokeLinecap="round">
        <path d="M168 210V120M196 210V120" />
        <path d="M172 136h20M172 156h20M172 176h20M172 196h20" />
      </g>
      <rect x="160" y="112" width="44" height="10" rx="4" fill="#F6C343" />
      <path d="M200 118c24 4 38 30 50 62 6 16 14 26 30 30l-4 10c-22-4-32-18-38-36-10-28-22-52-40-56z" fill="#F6C343" />
      {/* child in red at the top of the slide */}
      <circle cx="182" cy="86" r="10" fill="#F2C9A0" />
      <path d="M176 80c2-6 10-8 14-3" stroke="#0F1E3A" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M172 112v-12c0-6 4-10 10-10s10 4 10 10v12z" fill="#D7263D" />
      <path d="M190 98l12-8" stroke="#D7263D" strokeWidth="5" strokeLinecap="round" />
      {/* bench + old person, right */}
      <rect x="300" y="196" width="82" height="7" rx="3" fill="#8A5A3B" />
      <path d="M306 203v16M376 203v16" stroke="#8A5A3B" strokeWidth="5" strokeLinecap="round" />
      <rect x="300" y="176" width="82" height="6" rx="3" fill="#8A5A3B" />
      <circle cx="338" cy="150" r="10" fill="#F2C9A0" />
      <path d="M328 146c2-8 18-10 21 0" fill="#E5E7EB" />
      <path d="M328 196v-24c0-6 4-10 10-10s10 4 10 10v24z" fill="#5D6A84" />
      <path d="M348 196l14 2v14" stroke="#2C3B57" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M356 168l10 30" stroke="#8A5A3B" strokeWidth="3" strokeLinecap="round" />
      {/* brown dog, bottom left */}
      <ellipse cx="66" cy="226" rx="26" ry="13" fill="#8B5E34" />
      <circle cx="94" cy="214" r="11" fill="#8B5E34" />
      <path d="M90 204l-6-10 10 4z" fill="#6B4423" />
      <circle cx="98" cy="212" r="1.8" fill="#0F1E3A" />
      <path d="M48 238v10M60 240v10M74 240v10M84 238v10" stroke="#8B5E34" strokeWidth="5" strokeLinecap="round" />
      <path d="M41 220c-8-4-10-10-8-14" stroke="#8B5E34" strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  );
}
