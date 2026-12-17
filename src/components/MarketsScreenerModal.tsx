import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Search, X } from 'lucide-react';
import {
  AssetCategory,
  QuoteSnapshot,
  TechnicalSummary,
} from '../types/market';
import {
  formatCompactVolume,
  formatPrice,
  INSTRUMENTS,
} from '../utils/marketData';

interface MarketsScreenerModalProps {
  open: boolean;
  currentSymbol: string;
  quotes: Record<string, QuoteSnapshot>;
  summaries: Record<string, TechnicalSummary>;
  onClose: () => void;
  onSelectSymbol: (symbol: string) => void;
}

type SortKey = 'symbol' | 'price' | 'changePercent' | 'volume24h';

const CATEGORIES: ('All' | AssetCategory)[] = [
  'All',
  'Crypto',
  'Stocks',
  'Indices',
  'Forex',
  'Commodities',
];

const Sparkline: React.FC<{ values: number[]; positive: boolean }> = ({
  values,
  positive,
}) => {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1e-9, max - min);
  const w = 72;
  const h = 22;
  const pts = values
    .map((v, idx) => {
      const x = (idx / (values.length - 1)) * w;
      const y = h - 2 - ((v - min) / span) * (h - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polyline
        fill="none"
        stroke={positive ? '#089981' : '#F23645'}
        strokeWidth="1.5"
        points={pts}
      />
    </svg>
  );
};

export const MarketsScreenerModal: React.FC<MarketsScreenerModalProps> = ({
  open,
  currentSymbol,
  quotes,
  summaries,
  onClose,
  onSelectSymbol,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | AssetCategory>('All');
  const [sortKey, setSortKey] = useState<SortKey>('changePercent');
  const [sortAsc, setSortAsc] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = INSTRUMENTS.filter((inst) => {
      if (category !== 'All' && inst.category !== category) return false;
      if (!q) return true;
      return (
        inst.symbol.toLowerCase().includes(q) ||
        inst.name.toLowerCase().includes(q) ||
        (inst.sector ?? '').toLowerCase().includes(q)
      );
    }).map((inst) => {
      const quote = quotes[inst.symbol];
      const summary = summaries[inst.symbol];
      return {
        inst,
        price: quote?.price ?? inst.basePrice,
        changePercent: quote?.changePercent ?? 0,
        volume24h: quote?.volume24h ?? inst.volumeBase,
        sparkline: quote?.sparkline ?? [inst.basePrice],
        rating: summary?.rating ?? 'Neutral',
      };
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'symbol') cmp = a.inst.symbol.localeCompare(b.inst.symbol);
      else cmp = a[sortKey] - b[sortKey];
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [category, query, quotes, sortAsc, sortKey, summaries]);

  if (!open) return null;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Markets Screener"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[85vh] flex flex-col rounded-lg border border-slate-200 dark:border-[#2A2E39] bg-white dark:bg-[#1E222D] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-[#2A2E39]">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Global Markets Screener
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#787B86]">
              Click any instrument to open its live chart and technical breakdown
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Markets Screener"
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-500 dark:text-[#787B86]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 border-b border-slate-200 dark:border-[#2A2E39] bg-slate-50 dark:bg-[#131722]">
          <div className="flex items-center gap-1 overflow-x-auto">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-[#2962FF] text-white'
                    : 'text-slate-600 dark:text-[#787B86] hover:bg-slate-200/60 dark:hover:bg-[#2A2E39]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter ticker or sector..."
              aria-label="Filter screener instruments"
              className="w-full pl-8 pr-3 py-1.5 rounded border border-slate-200 dark:border-[#2A2E39] bg-white dark:bg-[#1E222D] text-xs text-slate-900 dark:text-[#D1D4DC] focus:outline-none focus:border-[#2962FF]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 dark:bg-[#1E222D] border-b border-slate-200 dark:border-[#2A2E39] text-[11px] font-medium text-slate-500 dark:text-[#787B86]">
              <tr>
                <th className="py-2.5 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('symbol')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    Symbol <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('price')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    Last <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('changePercent')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    Change % <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right hidden sm:table-cell">
                  <button
                    type="button"
                    onClick={() => toggleSort('volume24h')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    Volume <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 hidden md:table-cell">24h Trend</th>
                <th className="py-2.5 px-4 text-right">Technicals</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2A2E39]/70 text-xs">
              {rows.map(({ inst, price, changePercent, volume24h, sparkline, rating }) => {
                const up = changePercent >= 0;
                const active = inst.symbol === currentSymbol;
                const ratingColor =
                  rating.includes('Buy')
                    ? 'text-[#089981]'
                    : rating.includes('Sell')
                      ? 'text-[#F23645]'
                      : 'text-slate-500 dark:text-[#787B86]';

                return (
                  <tr
                    key={inst.symbol}
                    className={`hover:bg-slate-50 dark:hover:bg-[#2A2E39]/50 transition-colors ${
                      active ? 'bg-[#2962FF]/10' : ''
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSymbol(inst.symbol);
                          onClose();
                        }}
                        className="text-left block w-full"
                      >
                        <div className="font-display font-semibold text-slate-900 dark:text-white">
                          {inst.symbol}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#787B86]">
                          {inst.name} · {inst.category}
                        </div>
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular font-medium text-slate-900 dark:text-[#D1D4DC]">
                      {formatPrice(price, inst.decimals)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono-tabular font-medium ${
                        up ? 'text-[#089981]' : 'text-[#F23645]'
                      }`}
                    >
                      {up ? '+' : ''}
                      {changePercent.toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-600 dark:text-[#787B86] hidden sm:table-cell">
                      {formatCompactVolume(volume24h)}
                    </td>
                    <td className="py-2.5 px-3 hidden md:table-cell">
                      <Sparkline values={sparkline} positive={up} />
                    </td>
                    <td className={`py-2.5 px-4 text-right font-medium ${ratingColor}`}>
                      {rating}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
