import { AccentColor, ItemCategory } from '../types';

interface ItemCoverArtProps {
  category: ItemCategory;
  accentColor: AccentColor;
  fileName: string;
  version: string;
}

const PALETTE: Record<
  AccentColor,
  { bg: string; stroke: string; accent: string; ink: string }
> = {
  teal: {
    bg: '#EEF7F7',
    stroke: '#BCE0E0',
    accent: '#2A9294',
    ink: '#164E50',
  },
  gold: {
    bg: '#FBF6E8',
    stroke: '#EAD9A8',
    accent: '#D49B27',
    ink: '#6B4D0E',
  },
  slate: {
    bg: '#EFF3F6',
    stroke: '#D2DCE4',
    accent: '#344956',
    ink: '#1B2830',
  },
  indigo: {
    bg: '#EEF2FA',
    stroke: '#CAD5EC',
    accent: '#3B5998',
    ink: '#1F3159',
  },
  emerald: {
    bg: '#EDF7F2',
    stroke: '#BEE0CE',
    accent: '#1E825A',
    ink: '#124D36',
  },
};

export function ItemCoverArt({
  category,
  accentColor,
  fileName,
  version,
}: ItemCoverArtProps) {
  const colors = PALETTE[accentColor] || PALETTE.teal;
  const ext = fileName.includes('.')
    ? `.${fileName.split('.').pop()?.toUpperCase()}`
    : 'PKG';

  return (
    <div
      className="relative w-full aspect-[16/10] overflow-hidden border-b border-[#E2E8EE] flex items-center justify-center select-none"
      style={{ backgroundColor: colors.bg }}
    >
      <svg
        viewBox="0 0 320 200"
        className="w-full h-full"
        aria-hidden="true"
      >
        {/* Subtle blueprint grid */}
        <defs>
          <pattern
            id={`grid-${accentColor}-${category.replace(/\s+/g, '')}`}
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              stroke={colors.stroke}
              strokeWidth="0.75"
            />
          </pattern>
        </defs>
        <rect
          width="320"
          height="200"
          fill={`url(#grid-${accentColor}-${category.replace(/\s+/g, '')})`}
        />

        {/* Domain-specific crisp architectural artwork */}
        {category === 'Games' && (
          <g transform="translate(56, 36)">
            <rect
              x="0"
              y="0"
              width="208"
              height="128"
              rx="18"
              fill="#FFFFFF"
              stroke={colors.stroke}
              strokeWidth="1.5"
            />
            <rect
              x="22"
              y="22"
              width="164"
              height="84"
              rx="10"
              fill={colors.bg}
              stroke={colors.stroke}
              strokeWidth="1"
            />
            {/* D-Pad */}
            <path
              d="M52 50 h12 v12 h12 v12 h-12 v12 h-12 v-12 h-12 v-12 h12 z"
              fill={colors.accent}
            />
            {/* Action Buttons */}
            <circle cx="146" cy="58" r="7" fill={colors.accent} />
            <circle cx="162" cy="72" r="7" fill={colors.ink} opacity="0.75" />
            {/* Center bars */}
            <rect x="92" y="72" width="12" height="5" rx="2.5" fill={colors.stroke} />
            <rect x="108" y="72" width="12" height="5" rx="2.5" fill={colors.stroke} />
          </g>
        )}

        {category === 'UI Kits' && (
          <g transform="translate(56, 36)">
            <rect
              x="0"
              y="0"
              width="208"
              height="128"
              rx="10"
              fill="#FFFFFF"
              stroke={colors.stroke}
              strokeWidth="1.5"
            />
            <rect
              x="16"
              y="18"
              width="76"
              height="38"
              rx="6"
              fill={colors.bg}
              stroke={colors.accent}
              strokeWidth="1.5"
            />
            <rect x="104" y="18" width="88" height="10" rx="3" fill={colors.stroke} />
            <rect x="104" y="36" width="60" height="8" rx="3" fill={colors.stroke} />
            <rect x="16" y="72" width="176" height="1" fill={colors.stroke} />
            <rect x="16" y="86" width="52" height="24" rx="5" fill={colors.accent} />
            <rect x="78" y="86" width="52" height="24" rx="5" fill={colors.bg} stroke={colors.stroke} />
            <rect x="140" y="86" width="52" height="24" rx="5" fill={colors.bg} stroke={colors.stroke} />
          </g>
        )}

        {category === 'Tools & CLI' && (
          <g transform="translate(56, 36)">
            <rect
              x="0"
              y="0"
              width="208"
              height="128"
              rx="10"
              fill="#17252E"
            />
            <circle cx="18" cy="18" r="3.5" fill="#465E6E" />
            <circle cx="30" cy="18" r="3.5" fill="#465E6E" />
            <circle cx="42" cy="18" r="3.5" fill="#465E6E" />
            <path
              d="M22 50 L36 62 L22 74"
              fill="none"
              stroke={colors.accent}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="46" y="59" width="84" height="6" rx="3" fill="#DDE6EC" />
            <rect x="22" y="88" width="128" height="5" rx="2.5" fill="#526D7E" />
            <rect x="22" y="102" width="94" height="5" rx="2.5" fill="#526D7E" />
          </g>
        )}

        {category === 'Templates' && (
          <g transform="translate(64, 30)">
            <rect
              x="16"
              y="10"
              width="160"
              height="124"
              rx="8"
              fill="#FFFFFF"
              stroke={colors.stroke}
              strokeWidth="1.5"
            />
            <rect
              x="0"
              y="0"
              width="160"
              height="124"
              rx="8"
              fill="#FFFFFF"
              stroke={colors.accent}
              strokeWidth="1.5"
            />
            <rect x="18" y="20" width="68" height="9" rx="3" fill={colors.accent} />
            <rect x="18" y="42" width="124" height="6" rx="2" fill={colors.stroke} />
            <rect x="18" y="56" width="110" height="6" rx="2" fill={colors.stroke} />
            <rect x="18" y="70" width="118" height="6" rx="2" fill={colors.stroke} />
            <rect x="18" y="92" width="44" height="14" rx="4" fill={colors.bg} stroke={colors.stroke} />
          </g>
        )}

        {category === 'Scripts' && (
          <g transform="translate(56, 36)">
            <rect
              x="0"
              y="0"
              width="208"
              height="128"
              rx="10"
              fill="#FFFFFF"
              stroke={colors.stroke}
              strokeWidth="1.5"
            />
            <rect x="18" y="22" width="44" height="7" rx="3" fill={colors.accent} />
            <rect x="70" y="22" width="96" height="7" rx="3" fill={colors.stroke} />
            <rect x="34" y="44" width="122" height="7" rx="3" fill={colors.stroke} />
            <rect x="34" y="64" width="84" height="7" rx="3" fill={colors.accent} opacity="0.65" />
            <rect x="34" y="84" width="136" height="7" rx="3" fill={colors.stroke} />
            <rect x="18" y="104" width="56" height="7" rx="3" fill={colors.accent} />
          </g>
        )}

        {category === 'Audio & Assets' && (
          <g transform="translate(56, 36)">
            <rect
              x="0"
              y="0"
              width="208"
              height="128"
              rx="10"
              fill="#FFFFFF"
              stroke={colors.stroke}
              strokeWidth="1.5"
            />
            {[28, 44, 60, 76, 92, 108, 124, 140, 156, 172].map((x, idx) => {
              const heights = [26, 48, 36, 68, 52, 74, 42, 60, 32, 44];
              const h = heights[idx];
              const y = 64 - h / 2;
              return (
                <rect
                  key={x}
                  x={x}
                  y={y}
                  width="7"
                  height={h}
                  rx="3.5"
                  fill={idx % 2 === 0 ? colors.accent : colors.stroke}
                />
              );
            })}
          </g>
        )}
      </svg>

      {/* Clean corner monospace filetype & version text (no pill wrapper) */}
      <div
        className="absolute bottom-2.5 right-3 font-mono text-[11px] font-medium tabular-nums"
        style={{ color: colors.ink }}
      >
        {ext} · v{version}
      </div>
    </div>
  );
}
