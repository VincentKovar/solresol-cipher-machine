import React from 'react';
import { SYLLABLE_META } from '../data/solresolDictionary';
import { SolresolSyllable } from '../types/solresol';

interface SolresolGlyphProps {
  syllables: SolresolSyllable[];
  showStaff?: boolean;
  compact?: boolean;
  activeIndex?: number | null;
}

const StenographicSymbol: React.FC<{
  syllable: SolresolSyllable;
  size?: number;
}> = ({ syllable, size = 28 }) => {
  const color = SYLLABLE_META[syllable].colorHex;

  const renderShape = () => {
    switch (syllable) {
      case 'Do':
        return <circle cx="16" cy="16" r="7" fill={color} />;
      case 'Re':
        return <line x1="16" y1="5" x2="16" y2="27" stroke={color} strokeWidth="3.5" strokeLinecap="round" />;
      case 'Mi':
        return <path d="M 6 20 A 10 10 0 0 1 26 20" fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" />;
      case 'Fa':
        return <line x1="7" y1="25" x2="25" y2="7" stroke={color} strokeWidth="3.5" strokeLinecap="round" />;
      case 'Sol':
        return <line x1="5" y1="16" x2="27" y2="16" stroke={color} strokeWidth="3.5" strokeLinecap="round" />;
      case 'La':
        return <line x1="7" y1="7" x2="25" y2="25" stroke={color} strokeWidth="3.5" strokeLinecap="round" />;
      case 'Si':
        return <path d="M 6 12 A 10 10 0 0 0 26 12" fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" />;
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-label={`${syllable} stenographic glyph`}
      className="shrink-0"
    >
      {renderShape()}
    </svg>
  );
};

export const SolresolGlyph: React.FC<SolresolGlyphProps> = ({
  syllables,
  showStaff = true,
  compact = false,
  activeIndex = null,
}) => {
  if (syllables.length === 0) return null;

  const staffWidth = Math.max(120, syllables.length * 36 + 34);
  const staffHeight = 76;
  // Standard treble staff lines at y = 20, 29, 38, 47, 56 (E4..F5)
  // C4 (Do) sits on ledger line at y = 65; step = 4.5px per diatonic step
  const getNoteY = (syl: SolresolSyllable): number => {
    const step = SYLLABLE_META[syl].staffStep;
    return 65 - step * 4.5;
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Stenographic Symbols + Color & Cipher Row */}
      <div className="flex flex-wrap items-center gap-2">
        {syllables.map((syl, idx) => {
          const meta = SYLLABLE_META[syl];
          const isActive = activeIndex === idx;
          return (
            <div
              key={`${syl}-${idx}`}
              className={`flex flex-col items-center justify-center rounded-lg border transition-transform duration-150 ${
                compact ? 'px-2 py-1.5 min-w-[44px]' : 'px-2.5 py-2 min-w-[52px]'
              } ${
                isActive
                  ? 'scale-105 border-cyan-400 bg-cyan-500/15'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70'
              }`}
            >
              <StenographicSymbol syllable={syl} size={compact ? 22 : 26} />
              <div className="mt-1 flex items-baseline gap-1">
                <span className={`text-xs font-semibold ${meta.textClass}`}>{syl}</span>
                <span className="text-[10px] font-mono tabular-nums text-slate-400">
                  {meta.digit}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Musical Staff Visualization */}
      {showStaff && (
        <div className="overflow-x-auto">
          <svg
            width={staffWidth}
            height={staffHeight}
            viewBox={`0 0 ${staffWidth} ${staffHeight}`}
            className="text-slate-400 dark:text-slate-600"
            role="img"
            aria-label={`Musical staff notation for ${syllables.join('-')}`}
          >
            {/* 5 Staff Lines */}
            {[20, 29, 38, 47, 56].map((y) => (
              <line
                key={y}
                x1={8}
                y1={y}
                x2={staffWidth - 8}
                y2={y}
                stroke="currentColor"
                strokeWidth="1"
              />
            ))}

            {/* Notes */}
            {syllables.map((syl, idx) => {
              const x = 28 + idx * 36;
              const y = getNoteY(syl);
              const meta = SYLLABLE_META[syl];
              const isActive = activeIndex === idx;
              return (
                <g key={`note-${idx}`}>
                  {/* C4 ledger line for Do */}
                  {syl === 'Do' && (
                    <line
                      x1={x - 10}
                      y1={65}
                      x2={x + 10}
                      y2={65}
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                  )}
                  {/* Stem */}
                  <line
                    x1={x + 5.5}
                    y1={y}
                    x2={x + 5.5}
                    y2={Math.max(8, y - 22)}
                    stroke={isActive ? '#22D3EE' : meta.colorHex}
                    strokeWidth="1.8"
                  />
                  {/* Notehead */}
                  <ellipse
                    cx={x}
                    cy={y}
                    rx={6.5}
                    ry={4.6}
                    transform={`rotate(-18 ${x} ${y})`}
                    fill={isActive ? '#22D3EE' : meta.colorHex}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};
