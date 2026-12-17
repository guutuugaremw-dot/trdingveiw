import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlarmClock,
  BarChart2,
  Camera,
  ChevronDown,
  Globe,
  LogIn,
  LogOut,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Moon,
  MoreHorizontal,
  Plus,
  Rewind,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { ChartType, Instrument, Timeframe } from '../types/market';
import { TIMEFRAMES } from '../utils/marketData';

interface TopToolbarProps {
  instrument: Instrument;
  timeframe: Timeframe;
  chartType: ChartType;
  activeIndicatorCount: number;
  replayActive: boolean;
  isDarkCanvas: boolean;
  isFullView: boolean;
  sidebarOpen: boolean;
  userDisplayName: string | null;
  onOpenSymbolSearch: () => void;
  onOpenAddWatchlist: () => void;
  onSelectTimeframe: (tf: Timeframe) => void;
  onSelectChartType: (ct: ChartType) => void;
  onOpenIndicators: () => void;
  onOpenAlerts: () => void;
  onToggleReplay: () => void;
  onOpenScreener: () => void;
  onExportSnapshot: () => void;
  onOpenSettings: () => void;
  onToggleCanvasTheme: () => void;
  onToggleFullView: () => void;
  onOpenTrade: () => void;
  onOpenPostComposer: () => void;
  onOpenSignIn: () => void;
  onSignOut: () => void;
}

const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: 'candles', label: 'Candles' },
  { id: 'hollow', label: 'Hollow Candles' },
  { id: 'bars', label: 'OHLC Bars' },
  { id: 'line', label: 'Line' },
  { id: 'area', label: 'Area' },
];

export const TopToolbar: React.FC<TopToolbarProps> = ({
  instrument,
  timeframe,
  chartType,
  activeIndicatorCount,
  replayActive,
  isDarkCanvas,
  isFullView,
  sidebarOpen,
  userDisplayName,
  onOpenSymbolSearch,
  onOpenAddWatchlist,
  onSelectTimeframe,
  onSelectChartType,
  onOpenIndicators,
  onOpenAlerts,
  onToggleReplay,
  onOpenScreener,
  onExportSnapshot,
  onOpenSettings,
  onToggleCanvasTheme,
  onToggleFullView,
  onOpenTrade,
  onOpenPostComposer,
  onOpenSignIn,
  onSignOut,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(e.target as Node)
      ) {
        setMobileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  return (
    <header className="h-11 shrink-0 flex items-center justify-between gap-1 sm:gap-2 px-1.5 sm:px-2.5 border-b border-[#2A2B30] bg-[#131315] text-[#D1D4DC] relative z-40">
      {/* Left: Brand, Symbol Search, Add, Timeframes, Chart Type, Indicators, Alert, Replay */}
      <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onOpenScreener();
          }}
          className="font-display font-bold text-xs sm:text-sm tracking-tight text-white pr-1.5 sm:pr-2 border-r border-[#2A2B30] whitespace-nowrap shrink-0"
        >
          ChartVista
        </a>

        {/* Symbol Search Trigger */}
        <button
          type="button"
          onClick={onOpenSymbolSearch}
          aria-label={`Search symbol, current ${instrument.symbol}`}
          className="flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded hover:bg-[#232429] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Search className="w-3.5 h-3.5 text-[#8A8D98]" />
          <span>{instrument.symbol}</span>
        </button>

        <button
          type="button"
          onClick={onOpenAddWatchlist}
          aria-label="Add symbol to watchlist"
          title="Add symbol to watchlist"
          className="hidden sm:inline-flex p-1 rounded hover:bg-[#232429] text-[#8A8D98] hover:text-white transition-colors shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        <div className="h-5 w-px bg-[#2A2B30] shrink-0 mx-0.5" />

        {/* Timeframe Compact Select (Mobile) */}
        <div className="sm:hidden relative flex items-center shrink-0">
          <select
            aria-label="Select Timeframe"
            value={timeframe}
            onChange={(e) => onSelectTimeframe(e.target.value as Timeframe)}
            className="appearance-none pl-1.5 pr-4 py-1 rounded bg-transparent hover:bg-[#232429] text-xs font-semibold text-[#2962FF] focus:outline-none cursor-pointer"
          >
            {TIMEFRAMES.map((tf) => (
              <option key={tf} value={tf} className="bg-[#1E222D] text-white">
                {tf}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3 h-3 text-[#8A8D98] pointer-events-none absolute right-0.5" />
        </div>

        {/* Timeframe Segmented Controls (Desktop) */}
        <div className="hidden sm:flex items-center gap-0.5 shrink-0" role="group" aria-label="Timeframes">
          {TIMEFRAMES.map((tf) => {
            const active = tf === timeframe;
            return (
              <button
                key={tf}
                type="button"
                onClick={() => onSelectTimeframe(tf)}
                className={`px-1.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#2A2E39] text-white font-semibold'
                    : 'text-[#8A8D98] hover:text-white hover:bg-[#232429]'
                }`}
              >
                {tf}
              </button>
            );
          })}
        </div>

        <div className="hidden sm:block h-5 w-px bg-[#2A2B30] shrink-0 mx-0.5" />

        {/* Chart Style Selector (Desktop) */}
        <div className="hidden sm:flex relative items-center shrink-0">
          <BarChart2 className="w-3.5 h-3.5 text-[#8A8D98] pointer-events-none absolute left-2" />
          <select
            aria-label="Chart Type"
            value={chartType}
            onChange={(e) => onSelectChartType(e.target.value as ChartType)}
            className="appearance-none pl-7 pr-6 py-1 rounded bg-transparent hover:bg-[#232429] text-xs font-medium text-[#D1D4DC] focus:outline-none cursor-pointer"
          >
            {CHART_TYPES.map((ct) => (
              <option key={ct.id} value={ct.id} className="bg-[#1E222D] text-white">
                {ct.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3 h-3 text-[#8A8D98] pointer-events-none absolute right-1.5" />
        </div>

        <div className="hidden sm:block h-5 w-px bg-[#2A2B30] shrink-0 mx-0.5" />

        {/* Indicators */}
        <button
          type="button"
          onClick={onOpenIndicators}
          aria-label={`Indicators (${activeIndicatorCount})`}
          className="flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded hover:bg-[#232429] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Activity className="w-3.5 h-3.5 text-[#8A8D98]" />
          <span className="hidden md:inline">Indicators</span>
          {activeIndicatorCount > 0 && (
            <span className="font-mono-tabular text-[11px] text-[#2962FF] font-semibold">
              ({activeIndicatorCount})
            </span>
          )}
        </button>

        {/* Alert */}
        <button
          type="button"
          onClick={onOpenAlerts}
          aria-label="Price Alerts"
          className="hidden md:flex items-center gap-1.5 px-2 py-1 rounded hover:bg-[#232429] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <AlarmClock className="w-3.5 h-3.5 text-[#8A8D98]" />
          <span>Alert</span>
        </button>

        {/* Bar Replay */}
        <button
          type="button"
          onClick={onToggleReplay}
          className={`hidden lg:flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            replayActive
              ? 'bg-[#2962FF]/20 text-[#60A5FA]'
              : 'hover:bg-[#232429]'
          }`}
        >
          <Rewind className="w-3.5 h-3.5 text-[#8A8D98]" />
          <span>Replay</span>
        </button>
      </div>

      {/* Right: Markets, Full View, Snapshot, Canvas Theme, Settings, Post, Trade, Sign In, Mobile More */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenScreener}
          aria-label="Markets Screener"
          className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded hover:bg-[#232429] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Globe className="w-3.5 h-3.5 text-[#8A8D98]" />
          <span className="hidden md:inline">Markets</span>
        </button>

        <button
          type="button"
          onClick={onToggleFullView}
          aria-label={isFullView ? 'Exit Full Chart View' : 'Full Chart View'}
          title={isFullView ? 'Exit Full View' : 'Maximize Full View'}
          className={`hidden sm:inline-flex p-1.5 rounded transition-colors shrink-0 ${
            isFullView
              ? 'bg-[#2962FF] text-white'
              : 'text-[#8A8D98] hover:text-white hover:bg-[#232429]'
          }`}
        >
          {isFullView ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onExportSnapshot}
          aria-label="Download Chart Snapshot"
          title="Download Chart PNG"
          className="hidden sm:inline-flex p-1.5 rounded hover:bg-[#232429] text-[#8A8D98] hover:text-white transition-colors shrink-0"
        >
          <Camera className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleCanvasTheme}
          aria-label={isDarkCanvas ? 'Switch Chart to Classic White' : 'Switch Chart to Dark'}
          title={isDarkCanvas ? 'Classic White Chart' : 'Dark Chart'}
          className="hidden sm:inline-flex p-1.5 rounded hover:bg-[#232429] text-[#8A8D98] hover:text-white transition-colors shrink-0"
        >
          {isDarkCanvas ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Candle Colors & Account Settings"
          title="Candle Colors & Account Settings"
          className="p-1.5 rounded hover:bg-[#232429] text-[#8A8D98] hover:text-white transition-colors shrink-0"
        >
          <Settings className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenPostComposer}
          aria-label="Publish Chart Post"
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          <span>Post</span>
        </button>

        <button
          type="button"
          onClick={onOpenTrade}
          aria-expanded={sidebarOpen}
          className="px-2.5 sm:px-3 py-1 rounded bg-white text-[#131315] hover:bg-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Trade
        </button>

        {userDisplayName ? (
          <button
            type="button"
            onClick={onSignOut}
            aria-label={`Signed in as ${userDisplayName}, click to sign out`}
            title={`Signed in as ${userDisplayName} (Click to sign out)`}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#2A2B30] hover:bg-[#232429] text-xs font-medium text-[#D1D4DC] transition-colors whitespace-nowrap shrink-0"
          >
            <span className="max-w-[60px] sm:max-w-[84px] truncate">{userDisplayName}</span>
            <LogOut className="w-3.5 h-3.5 text-[#8A8D98]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenSignIn}
            aria-label="Sign In"
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#2A2B30] hover:bg-[#232429] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5 text-[#60A5FA]" />
            <span className="hidden sm:inline">Sign In</span>
          </button>
        )}

        {/* Mobile / Compact Overflow Menu (< lg) */}
        <div className="relative lg:hidden" ref={mobileMenuRef}>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="More chart tools"
            aria-expanded={mobileMenuOpen}
            className="p-1.5 rounded hover:bg-[#232429] text-[#8A8D98] hover:text-white transition-colors shrink-0"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {mobileMenuOpen && (
            <div
              role="menu"
              aria-label="Mobile chart tools"
              className="absolute right-0 top-10 w-56 rounded-xl border border-[#2A2B30] bg-[#1C1D22] shadow-2xl p-2 space-y-1 z-50"
            >
              <div className="px-2 py-1.5 border-b border-[#2A2B30] sm:hidden">
                <label htmlFor="mobile-chart-type" className="block text-[10px] text-[#8A8D98] mb-1">
                  Chart Type
                </label>
                <select
                  id="mobile-chart-type"
                  value={chartType}
                  onChange={(e) => {
                    onSelectChartType(e.target.value as ChartType);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full px-2 py-1.5 rounded bg-[#131315] border border-[#2A2B30] text-xs text-white focus:outline-none"
                >
                  {CHART_TYPES.map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenAddWatchlist();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#232429] text-xs text-[#D1D4DC] text-left sm:hidden"
              >
                <Plus className="w-3.5 h-3.5 text-[#8A8D98]" />
                <span>Add to Watchlist</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenScreener();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#232429] text-xs text-[#D1D4DC] text-left sm:hidden"
              >
                <Globe className="w-3.5 h-3.5 text-[#8A8D98]" />
                <span>Markets Screener</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggleReplay();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#232429] text-xs text-[#D1D4DC] text-left"
              >
                <Rewind className="w-3.5 h-3.5 text-[#60A5FA]" />
                <span>{replayActive ? 'Exit Bar Replay' : 'Start Bar Replay'}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenAlerts();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#232429] text-xs text-[#D1D4DC] text-left md:hidden"
              >
                <AlarmClock className="w-3.5 h-3.5 text-[#8A8D98]" />
                <span>Price Alerts</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenPostComposer();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#232429] text-xs text-[#D1D4DC] text-left sm:hidden"
              >
                <MessageSquarePlus className="w-3.5 h-3.5 text-[#2962FF]" />
                <span>Publish Post</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggleCanvasTheme();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#232429] text-xs text-[#D1D4DC] text-left sm:hidden"
              >
                {isDarkCanvas ? (
                  <Sun className="w-3.5 h-3.5 text-[#8A8D98]" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[#8A8D98]" />
                )}
                <span>{isDarkCanvas ? 'Classic White Chart' : 'Dark Chart'}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onExportSnapshot();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#232429] text-xs text-[#D1D4DC] text-left sm:hidden"
              >
                <Camera className="w-3.5 h-3.5 text-[#8A8D98]" />
                <span>Download Snapshot</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggleFullView();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#232429] text-xs text-[#D1D4DC] text-left sm:hidden"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#8A8D98]" />
                <span>{isFullView ? 'Exit Full View' : 'Full Chart View'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
