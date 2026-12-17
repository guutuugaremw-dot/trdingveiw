import React from 'react';
import { Check, X } from 'lucide-react';
import { IndicatorId } from '../types/market';
import { INDICATOR_CATALOG } from '../utils/indicators';

interface IndicatorsModalProps {
  open: boolean;
  activeIndicators: IndicatorId[];
  onToggleIndicator: (id: IndicatorId) => void;
  onClose: () => void;
}

export const IndicatorsModal: React.FC<IndicatorsModalProps> = ({
  open,
  activeIndicators,
  onToggleIndicator,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Technical Indicators"
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-black/55"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-slate-200 dark:border-[#2A2E39] bg-white dark:bg-[#1E222D] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-[#2A2E39]">
          <div>
            <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
              Indicators & Oscillators
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#787B86]">
              Toggle price overlays or dedicated lower oscillator panes
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Indicators"
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-500 dark:text-[#787B86]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-[#2A2E39]/70">
          {INDICATOR_CATALOG.map((ind) => {
            const active = activeIndicators.includes(ind.id);
            return (
              <button
                key={ind.id}
                type="button"
                onClick={() => onToggleIndicator(ind.id)}
                aria-pressed={active}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-[#2A2E39]/60 transition-colors"
              >
                <div className="min-w-0 pr-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: ind.color }}
                    />
                    <span className="text-xs font-semibold text-slate-900 dark:text-[#D1D4DC]">
                      {ind.name}
                    </span>
                    <span className="text-[11px] text-slate-400 dark:text-[#787B86]">
                      · {ind.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-[#787B86] mt-0.5 pl-4">
                    {ind.description}
                  </p>
                </div>

                <span
                  className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border transition-colors ${
                    active
                      ? 'bg-[#2962FF] border-[#2962FF] text-white'
                      : 'border-slate-300 dark:border-[#363A45]'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
