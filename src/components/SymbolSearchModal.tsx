import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { AssetCategory, Instrument, QuoteSnapshot } from '../types/market';
import { formatPrice, INSTRUMENTS } from '../utils/marketData';

interface SymbolSearchModalProps {
  open: boolean;
  currentSymbol: string;
  quotes: Record<string, QuoteSnapshot>;
  onClose: () => void;
  onSelectSymbol: (symbol: string) => void;
}

const CATEGORIES: ('All' | AssetCategory)[] = [
  'All',
  'Crypto',
  'Stocks',
  'Indices',
  'Forex',
  'Commodities',
];

export const SymbolSearchModal: React.FC<SymbolSearchModalProps> = ({
  open,
  currentSymbol,
  quotes,
  onClose,
  onSelectSymbol,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | AssetCategory>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INSTRUMENTS.filter((inst: Instrument) => {
      if (category !== 'All' && inst.category !== category) return false;
      if (!q) return true;
      return (
        inst.symbol.toLowerCase().includes(q) ||
        inst.name.toLowerCase().includes(q) ||
        inst.exchange.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Symbol Search"
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-black/55"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-lg border border-slate-200 dark:border-[#2A2E39] bg-white dark:bg-[#1E222D] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-[#2A2E39]">
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
            Symbol Search
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Symbol Search"
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-500 dark:text-[#787B86]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-slate-200 dark:border-[#2A2E39] bg-slate-50 dark:bg-[#131722]">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered.length > 0) {
                e.preventDefault();
                onSelectSymbol(filtered[0].symbol);
                setQuery('');
                onClose();
              }
            }}
            placeholder="Search symbol or company (e.g. NVDA, BTCUSD, EURUSD)..."
            aria-label="Filter symbols"
            className="w-full bg-transparent text-sm text-slate-900 dark:text-[#D1D4DC] placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 px-4 py-2 border-b border-slate-200 dark:border-[#2A2E39] overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-[#2962FF] text-white'
                  : 'text-slate-600 dark:text-[#787B86] hover:bg-slate-100 dark:hover:bg-[#2A2E39]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-[#2A2E39]/70">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-slate-500 dark:text-[#787B86]">
              No matching instruments found for "{query}".
            </div>
          ) : (
            filtered.map((inst) => {
              const q = quotes[inst.symbol];
              const isSelected = inst.symbol === currentSymbol;
              const up = (q?.changePercent ?? 0) >= 0;
              return (
                <button
                  key={inst.symbol}
                  type="button"
                  onClick={() => {
                    onSelectSymbol(inst.symbol);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-[#2A2E39]/70 transition-colors ${
                    isSelected ? 'bg-[#2962FF]/10' : ''
                  }`}
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                        {inst.symbol}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-[#787B86] truncate">
                        {inst.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-[#787B86]">
                      {inst.category} · {inst.exchange}
                    </div>
                  </div>
                  <div className="text-right font-mono-tabular shrink-0">
                    <div className="text-xs font-medium text-slate-900 dark:text-[#D1D4DC]">
                      {formatPrice(q?.price ?? inst.basePrice, inst.decimals)}
                    </div>
                    <div
                      className={`text-[11px] ${
                        up ? 'text-[#089981]' : 'text-[#F23645]'
                      }`}
                    >
                      {up ? '+' : ''}
                      {(q?.changePercent ?? 0).toFixed(2)}%
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
