import React, { useEffect, useState } from 'react';
import { ScaleMode } from '../types/market';

interface BottomBarProps {
  scaleMode: ScaleMode;
  onChangeScaleMode: (mode: ScaleMode) => void;
  onSelectRangePreset: (bars: number) => void;
  onResetAutoScale: () => void;
}

const RANGE_PRESETS: { label: string; bars: number }[] = [
  { label: '1D', bars: 45 },
  { label: '5D', bars: 90 },
  { label: '1M', bars: 130 },
  { label: '3M', bars: 185 },
  { label: '1Y', bars: 235 },
  { label: 'ALL', bars: 278 },
];

export const BottomBar: React.FC<BottomBarProps> = ({
  scaleMode,
  onChangeScaleMode,
  onSelectRangePreset,
  onResetAutoScale,
}) => {
  const [utcTime, setUtcTime] = useState(() =>
    new Date().toISOString().slice(11, 19)
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setUtcTime(new Date().toISOString().slice(11, 19));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <footer className="h-8 shrink-0 flex items-center justify-between gap-2 px-2.5 sm:px-3 border-t border-[#2A2B30] bg-[#131315] text-[11px] text-[#8A8D98]">
      <div className="flex items-center gap-0.5 sm:gap-1 min-w-0 overflow-x-auto no-scrollbar">
        {RANGE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => onSelectRangePreset(preset.bars)}
            className="px-1.5 sm:px-2 py-0.5 rounded hover:bg-[#232429] hover:text-white font-medium transition-colors whitespace-nowrap shrink-0"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <span className="hidden sm:inline font-mono-tabular">
          {utcTime} UTC
        </span>
        <div className="hidden sm:block h-3.5 w-px bg-[#2A2B30]" />
        <button
          type="button"
          onClick={() =>
            onChangeScaleMode(scaleMode === 'percent' ? 'regular' : 'percent')
          }
          aria-pressed={scaleMode === 'percent'}
          title="Percentage Price Scale"
          className={`px-1.5 py-0.5 rounded font-mono-tabular transition-colors whitespace-nowrap ${
            scaleMode === 'percent'
              ? 'bg-[#2962FF]/20 text-[#60A5FA] font-semibold'
              : 'hover:bg-[#232429] hover:text-white'
          }`}
        >
          %
        </button>
        <button
          type="button"
          onClick={() =>
            onChangeScaleMode(scaleMode === 'log' ? 'regular' : 'log')
          }
          aria-pressed={scaleMode === 'log'}
          title="Logarithmic Price Scale"
          className={`px-1.5 py-0.5 rounded transition-colors whitespace-nowrap ${
            scaleMode === 'log'
              ? 'bg-[#2962FF]/20 text-[#60A5FA] font-semibold'
              : 'hover:bg-[#232429] hover:text-white'
          }`}
        >
          log
        </button>
        <button
          type="button"
          onClick={onResetAutoScale}
          title="Reset Chart Auto-Scale"
          className="px-1.5 py-0.5 rounded hover:bg-[#232429] text-[#60A5FA] font-medium transition-colors whitespace-nowrap"
        >
          auto
        </button>
      </div>
    </footer>
  );
};
