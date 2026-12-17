import React, { useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  Briefcase,
  Calculator,
  Calendar,
  Globe,
  Layers,
  List,
  Maximize2,
  MessageSquare,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  AccountSettings,
  CommunityPost,
  DrawingObject,
  IndicatorId,
  Instrument,
  JournalEntry,
  PaperPortfolio,
  PostBias,
  PostComment,
  PriceAlert,
  QuoteSnapshot,
  TechnicalSummary,
  Timeframe,
} from '../types/market';
import {
  formatCompactVolume,
  formatPrice,
  getInstrument,
} from '../utils/marketData';
import {
  buildDomLadder,
  calculatePortfolioEquity,
  calculatePositionUnrealizedPnl,
} from '../utils/paperTrading';
import {
  CalendarPanel,
  CommunityPanel,
  JournalPanel,
  LotCalculatorPanel,
  ObjectTreePanel,
} from './WorkspacePanels';

export type SidebarTab =
  | 'watchlist'
  | 'alerts'
  | 'trade'
  | 'community'
  | 'journal'
  | 'calendar'
  | 'calculator'
  | 'objects';

interface RightSidebarProps {
  open: boolean;
  activeTab: SidebarTab;
  currentSymbol: string;
  currentTimeframe: Timeframe;
  instrument: Instrument;
  watchlist: string[];
  quotes: Record<string, QuoteSnapshot>;
  technicalSummary: TechnicalSummary;
  alerts: PriceAlert[];
  portfolio: PaperPortfolio;
  tradeSideDraft: 'buy' | 'sell';
  isSignedIn: boolean;
  currentUid: string | null;
  posts: CommunityPost[];
  postsLoading: boolean;
  postsError: string | null;
  likedPostIds: Record<string, boolean>;
  postComposerOpen: boolean;
  journalEntries: JournalEntry[];
  activeIndicators: IndicatorId[];
  drawings: DrawingObject[];
  drawingsLocked: boolean;
  sidebarWidth: number;
  accountSettings: AccountSettings;
  onChangeSidebarWidth: (width: number) => void;
  onOpenAccountSettings: () => void;
  onSetPostComposerOpen: (open: boolean) => void;
  onOpenSignIn: () => void;
  onCreatePost: (draft: {
    symbol: string;
    timeframe: Timeframe;
    bias: PostBias;
    title: string;
    body: string;
    entryPrice: number;
    targetPrice: number;
    stopPrice: number;
  }) => Promise<string | null>;
  onDeletePost: (postId: string) => Promise<void>;
  onTogglePostLike: (post: CommunityPost) => Promise<void>;
  onLoadPostComments: (postId: string) => Promise<PostComment[]>;
  onAddPostComment: (postId: string, text: string) => Promise<string | null>;
  onLoadChartSetup: (symbol: string, timeframe: Timeframe) => void;
  onAddJournalEntry: (entry: {
    symbol: string;
    timeframe: Timeframe;
    side: 'buy' | 'sell';
    quantity: number;
    entryPrice: number;
    exitPrice: number;
    pnl: number;
    notes: string;
  }) => Promise<void>;
  onDeleteJournalEntry: (id: string) => Promise<void>;
  onReplaySetup: (symbol: string, timeframe: Timeframe) => void;
  onToggleIndicator: (id: IndicatorId) => void;
  onToggleDrawingVisibility: (id: string) => void;
  onDeleteDrawing: (id: string) => void;
  onToggleLockDrawings: () => void;
  onClearDrawings: () => void;
  onToggleTabOrClose: (tab: SidebarTab) => void;
  onSelectSymbol: (symbol: string) => void;
  onRemoveFromWatchlist: (symbol: string) => void;
  onOpenAddSymbol: () => void;
  onCreateAlert: (alert: Omit<PriceAlert, 'id' | 'createdAt' | 'active'>) => void;
  onDeleteAlert: (id: string) => void;
  onPlacePaperOrder: (input: {
    side: 'buy' | 'sell';
    type: 'market' | 'limit';
    quantity: number;
    limitPrice?: number;
    stopLoss?: number;
    takeProfit?: number;
  }) => string | null;
  onUpdatePositionSlTp: (
    positionId: string,
    stopLoss?: number,
    takeProfit?: number
  ) => string | null;
  onCancelOrder: (orderId: string) => void;
  onFlattenSymbol: () => void;
  onCancelWorkingOrders: () => void;
  onReverseSymbol: () => void;
  onClosePosition: (id: string) => void;
  onResetPortfolio: () => void;
  onCloseDrawer: () => void;
  onOpenScreener: () => void;
  onToggleFullView: () => void;
}

const TechnicalGauge: React.FC<{ summary: TechnicalSummary }> = ({ summary }) => {
  const angleDeg = summary.score * 75;
  const ratingColor = summary.rating.includes('Buy')
    ? '#089981'
    : summary.rating.includes('Sell')
      ? '#F23645'
      : '#8A8D98';

  return (
    <div className="pt-3 border-t border-[#2A2B30]">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-white">Technicals</span>
        <span className="text-xs font-semibold" style={{ color: ratingColor }}>
          {summary.rating}
        </span>
      </div>
      <div className="flex flex-col items-center">
        <svg width="176" height="90" viewBox="0 0 176 90" aria-label={`Technical rating: ${summary.rating}`}>
          <path d="M 18 80 A 70 70 0 0 1 48 25" fill="none" stroke="#F23645" strokeWidth="6" strokeLinecap="round" />
          <path d="M 53 21 A 70 70 0 0 1 123 21" fill="none" stroke="#8A8D98" strokeWidth="6" strokeOpacity="0.4" />
          <path d="M 128 25 A 70 70 0 0 1 158 80" fill="none" stroke="#089981" strokeWidth="6" strokeLinecap="round" />
          <g transform={`translate(88, 80) rotate(${angleDeg})`}>
            <line x1="0" y1="0" x2="0" y2="-52" stroke={ratingColor} strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="0" cy="0" r="4.5" fill={ratingColor} />
          </g>
        </svg>
        <div className="w-full grid grid-cols-3 text-center text-[11px] font-mono-tabular mt-1">
          <div>
            <div className="text-[#F23645] font-semibold">{summary.sellCount}</div>
            <div className="text-[#8A8D98]">Sell</div>
          </div>
          <div>
            <div className="text-white font-semibold">{summary.neutralCount}</div>
            <div className="text-[#8A8D98]">Neutral</div>
          </div>
          <div>
            <div className="text-[#089981] font-semibold">{summary.buyCount}</div>
            <div className="text-[#8A8D98]">Buy</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const RightSidebar: React.FC<RightSidebarProps> = ({
  open,
  activeTab,
  currentSymbol,
  currentTimeframe,
  instrument,
  watchlist,
  quotes,
  technicalSummary,
  alerts,
  portfolio,
  tradeSideDraft,
  isSignedIn,
  currentUid,
  posts,
  postsLoading,
  postsError,
  likedPostIds,
  postComposerOpen,
  journalEntries,
  activeIndicators,
  drawings,
  drawingsLocked,
  sidebarWidth,
  accountSettings,
  onChangeSidebarWidth,
  onOpenAccountSettings,
  onSetPostComposerOpen,
  onOpenSignIn,
  onCreatePost,
  onDeletePost,
  onTogglePostLike,
  onLoadPostComments,
  onAddPostComment,
  onLoadChartSetup,
  onAddJournalEntry,
  onDeleteJournalEntry,
  onReplaySetup,
  onToggleIndicator,
  onToggleDrawingVisibility,
  onDeleteDrawing,
  onToggleLockDrawings,
  onClearDrawings,
  onToggleTabOrClose,
  onSelectSymbol,
  onRemoveFromWatchlist,
  onOpenAddSymbol,
  onCreateAlert,
  onDeleteAlert,
  onPlacePaperOrder,
  onUpdatePositionSlTp,
  onCancelOrder,
  onFlattenSymbol,
  onCancelWorkingOrders,
  onReverseSymbol,
  onClosePosition,
  onResetPortfolio,
  onCloseDrawer,
  onOpenScreener,
  onToggleFullView,
}) => {
  const currentQuote = quotes[currentSymbol];
  const currentPrice = currentQuote?.price ?? instrument.basePrice;

  const [tradeSubTab, setTradeSubTab] = useState<'order' | 'dom' | 'positions' | 'history'>('dom');
  const [domQty, setDomQty] = useState(String(accountSettings.defaultUnits || 1));
  const [domStatus, setDomStatus] = useState<string | null>(null);

  const [alertCondition, setAlertCondition] = useState<'above' | 'below'>('above');
  const [alertPriceInput, setAlertPriceInput] = useState('');
  const [alertNote, setAlertNote] = useState('');
  const [alertError, setAlertError] = useState<string | null>(null);

  const [orderSide, setOrderSide] = useState<'buy' | 'sell'>(tradeSideDraft);
  const [orderType, setOrderType] = useState<'market' | 'limit'>('market');
  const [quantityInput, setQuantityInput] = useState(String(accountSettings.defaultUnits || 1));
  const [limitPriceInput, setLimitPriceInput] = useState('');
  const [stopLossInput, setStopLossInput] = useState('');
  const [takeProfitInput, setTakeProfitInput] = useState('');
  const [orderFeedback, setOrderFeedback] = useState<{
    kind: 'error' | 'ok';
    msg: string;
  } | null>(null);

  const [editingPosId, setEditingPosId] = useState<string | null>(null);
  const [editSlInput, setEditSlInput] = useState('');
  const [editTpInput, setEditTpInput] = useState('');
  const [posEditError, setPosEditError] = useState<string | null>(null);

  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  React.useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  React.useEffect(() => {
    setOrderSide(tradeSideDraft);
  }, [tradeSideDraft]);

  React.useEffect(() => {
    setDomQty(String(accountSettings.defaultUnits || 1));
    setQuantityInput(String(accountSettings.defaultUnits || 1));
  }, [accountSettings.defaultUnits]);

  const startSidebarResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    const onMove = (mv: PointerEvent) => {
      const next = Math.max(272, Math.min(520, startW + (startX - mv.clientX)));
      onChangeSidebarWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const priceMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const sym of Object.keys(quotes)) {
      map[sym] = quotes[sym].price;
    }
    return map;
  }, [quotes]);

  const { equity, unrealizedPnl } = useMemo(
    () => calculatePortfolioEquity(portfolio, priceMap),
    [portfolio, priceMap]
  );

  const domRows = useMemo(
    () => buildDomLadder(currentPrice, instrument.decimals, 12),
    [currentPrice, instrument.decimals]
  );

  const symbolPositions = useMemo(
    () => portfolio.positions.filter((p) => p.symbol === currentSymbol),
    [currentSymbol, portfolio.positions]
  );

  const netPositionQty = symbolPositions.reduce(
    (sum, p) => sum + (p.side === 'buy' ? p.quantity : -p.quantity),
    0
  );

  const handleAlertSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(alertPriceInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setAlertError('Enter a valid positive target price.');
      return;
    }
    setAlertError(null);
    onCreateAlert({
      symbol: currentSymbol,
      condition: alertCondition,
      targetPrice: parsed,
      note: alertNote.trim(),
    });
    setAlertPriceInput('');
    setAlertNote('');
  };

  const handleOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantityInput);
    const lim = orderType === 'limit' ? Number(limitPriceInput) : undefined;
    const sl = stopLossInput.trim() ? Number(stopLossInput) : undefined;
    const tp = takeProfitInput.trim() ? Number(takeProfitInput) : undefined;
    const err = onPlacePaperOrder({
      side: orderSide,
      type: orderType,
      quantity: qty,
      limitPrice: lim,
      stopLoss: sl,
      takeProfit: tp,
    });
    if (err) {
      setOrderFeedback({ kind: 'error', msg: err });
    } else {
      setStopLossInput('');
      setTakeProfitInput('');
      setOrderFeedback({
        kind: 'ok',
        msg: `${orderSide === 'buy' ? 'Bought' : 'Sold'} ${qty} ${currentSymbol}`,
      });
    }
  };

  const handleDomOrder = (side: 'buy' | 'sell', type: 'market' | 'limit', price?: number) => {
    const qty = Math.max(0.01, Number(domQty) || 1);
    const err = onPlacePaperOrder({
      side,
      type,
      quantity: qty,
      limitPrice: price,
    });
    if (err) {
      setDomStatus(err);
    } else {
      setDomStatus(
        type === 'market'
          ? `${side === 'buy' ? 'Bought' : 'Sold'} ${qty} ${currentSymbol} @ MKT`
          : `${side.toUpperCase()} Limit ${qty} @ ${formatPrice(price ?? currentPrice, instrument.decimals)}`
      );
    }
  };

  return (
    <div className="flex shrink-0 h-full">
      {/* Expandable & Resizable Side Panel (Responsive drawer on mobile, resizable docked panel on lg+) */}
      {open && (
        <aside
          aria-label="Market Side Panel"
          style={isDesktop ? { width: `${sidebarWidth}px` } : undefined}
          className="fixed top-11 bottom-0 right-11 z-30 w-[calc(100vw-2.75rem)] max-w-[340px] lg:static lg:relative lg:top-auto lg:bottom-auto lg:right-auto lg:max-w-none shrink-0 flex flex-col border-l border-[#2A2B30] bg-[#131315] text-[#D1D4DC] shadow-2xl lg:shadow-none"
        >
          {/* Desktop Left-Edge Width Resize Handle */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize Side Panel Width"
            title="Drag to resize panel width"
            onPointerDown={startSidebarResize}
            className="hidden lg:block absolute left-0 top-0 bottom-0 w-1.5 -translate-x-1/2 cursor-col-resize hover:bg-[#2962FF]/70 transition-colors z-40"
          />
          {/* Panel Header */}
          <div className="h-10 shrink-0 flex items-center justify-between px-3 border-b border-[#2A2B30]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display font-semibold text-xs text-white truncate">
                {activeTab === 'trade'
                  ? currentSymbol
                  : activeTab === 'alerts'
                    ? 'Price Alerts'
                    : activeTab === 'community'
                      ? 'Community Posts'
                      : activeTab === 'journal'
                        ? 'Trade Journal'
                        : activeTab === 'calendar'
                          ? 'Economic Calendar'
                          : activeTab === 'calculator'
                            ? 'Lot Calculator'
                            : activeTab === 'objects'
                              ? 'Object Tree'
                              : 'Watchlist'}
              </span>
              {activeTab === 'trade' && netPositionQty !== 0 && (
                <span
                  className={`font-mono-tabular text-[11px] font-semibold ${
                    netPositionQty > 0 ? 'text-[#2962FF]' : 'text-[#F23645]'
                  }`}
                >
                  Net {netPositionQty > 0 ? `+${netPositionQty}` : netPositionQty}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close Side Panel"
              className="p-1 rounded text-[#8A8D98] hover:text-white hover:bg-[#232429]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto flex flex-col min-h-0">
            {activeTab === 'watchlist' && (
              <div className="flex flex-col h-full">
                <div className="flex items-center justify-between px-3 py-2 border-b border-[#2A2B30]/80">
                  <span className="text-xs font-medium text-[#8A8D98]">
                    Symbols ({watchlist.length})
                  </span>
                  <button
                    type="button"
                    onClick={onOpenAddSymbol}
                    aria-label="Add symbol to watchlist"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-[#60A5FA] hover:bg-[#2962FF]/15 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                <div className="divide-y divide-[#2A2B30]/70">
                  {watchlist.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-[#8A8D98]">
                      Your watchlist is empty. Click Add to track symbols.
                    </div>
                  ) : (
                    watchlist.map((sym) => {
                      const inst = getInstrument(sym);
                      const q = quotes[sym];
                      const active = sym === currentSymbol;
                      const up = (q?.changePercent ?? 0) >= 0;

                      return (
                        <div
                          key={sym}
                          className={`group flex items-center justify-between px-3 py-2 transition-colors ${
                            active ? 'bg-[#2962FF]/15' : 'hover:bg-[#1E2024]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectSymbol(sym)}
                            className="flex-1 min-w-0 text-left pr-2"
                          >
                            <div className="font-display font-semibold text-xs text-white truncate">
                              {inst.symbol}
                            </div>
                            <div className="text-[11px] text-[#8A8D98] truncate">
                              {inst.exchange} · {inst.category}
                            </div>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right font-mono-tabular">
                              <div className="text-xs font-medium text-[#D1D4DC]">
                                {formatPrice(q?.price ?? inst.basePrice, inst.decimals)}
                              </div>
                              <div className={`text-[11px] ${up ? 'text-[#089981]' : 'text-[#F23645]'}`}>
                                {up ? '+' : ''}
                                {(q?.changePercent ?? 0).toFixed(2)}%
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveFromWatchlist(sym)}
                              aria-label={`Remove ${sym} from watchlist`}
                              className="p-1 rounded opacity-60 hover:opacity-100 hover:text-[#F23645] transition-opacity"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="mt-auto p-3.5 border-t border-[#2A2B30] bg-[#0E0E10] space-y-3">
                  <div>
                    <div className="flex items-baseline justify-between">
                      <span className="font-display font-bold text-sm text-white">
                        {instrument.symbol}
                      </span>
                      <span className="font-mono-tabular text-sm font-semibold text-white">
                        {formatPrice(currentPrice, instrument.decimals)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8A8D98] mt-0.5">
                      {instrument.name} · {instrument.sector ?? instrument.category}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-[#8A8D98]">24h High</span>
                      <span className="font-mono-tabular text-[#D1D4DC]">
                        {formatPrice(currentQuote?.high24h ?? currentPrice, instrument.decimals)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8A8D98]">24h Low</span>
                      <span className="font-mono-tabular text-[#D1D4DC]">
                        {formatPrice(currentQuote?.low24h ?? currentPrice, instrument.decimals)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8A8D98]">24h Vol</span>
                      <span className="font-mono-tabular text-[#D1D4DC]">
                        {formatCompactVolume(currentQuote?.volume24h ?? instrument.volumeBase)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8A8D98]">Cap / Class</span>
                      <span className="font-mono-tabular text-[#D1D4DC]">
                        {instrument.marketCapLabel}
                      </span>
                    </div>
                  </div>

                  <TechnicalGauge summary={technicalSummary} />
                </div>
              </div>
            )}

            {activeTab === 'alerts' && (
              <div className="p-3.5 space-y-4">
                <form onSubmit={handleAlertSubmit} className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-white">
                      New Alert for {currentSymbol}
                    </h3>
                    <span className="text-[11px] font-mono-tabular text-[#8A8D98]">
                      Last: {formatPrice(currentPrice, instrument.decimals)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="alert-condition" className="block text-[11px] text-[#8A8D98] mb-1">
                        Condition
                      </label>
                      <select
                        id="alert-condition"
                        value={alertCondition}
                        onChange={(e) => setAlertCondition(e.target.value as 'above' | 'below')}
                        className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2 py-1.5 text-xs text-white focus:outline-none focus:border-[#2962FF]"
                      >
                        <option value="above">Crossing Up</option>
                        <option value="below">Crossing Down</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="alert-target-price" className="block text-[11px] text-[#8A8D98] mb-1">
                        Target Price
                      </label>
                      <input
                        id="alert-target-price"
                        type="number"
                        step="any"
                        value={alertPriceInput}
                        onChange={(e) => setAlertPriceInput(e.target.value)}
                        placeholder={formatPrice(currentPrice * 1.01, instrument.decimals).replace(/,/g, '')}
                        className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-[#2962FF]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="alert-note" className="block text-[11px] text-[#8A8D98] mb-1">
                      Note (optional)
                    </label>
                    <input
                      id="alert-note"
                      type="text"
                      value={alertNote}
                      onChange={(e) => setAlertNote(e.target.value)}
                      placeholder="Breakout level..."
                      className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#2962FF]"
                    />
                  </div>

                  {alertError && (
                    <p className="text-[11px] text-[#F23645]" role="alert">
                      {alertError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2 rounded bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-semibold transition-colors"
                  >
                    Create Alert
                  </button>
                </form>

                <div className="pt-3 border-t border-[#2A2B30]">
                  <h4 className="text-xs font-semibold text-white mb-2">
                    Configured Alerts ({alerts.length})
                  </h4>
                  {alerts.length === 0 ? (
                    <p className="text-xs text-[#8A8D98] py-4 text-center">
                      No price alerts created yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {alerts.map((al) => {
                        const inst = getInstrument(al.symbol);
                        return (
                          <div
                            key={al.id}
                            className="flex items-start justify-between gap-2 p-2.5 rounded border border-[#2A2B30] bg-[#1C1D22]"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                                <span>{al.symbol}</span>
                                <span className="font-normal text-[#8A8D98]">
                                  {al.condition === 'above' ? '≥' : '≤'}{' '}
                                  <span className="font-mono-tabular text-[#D1D4DC]">
                                    {formatPrice(al.targetPrice, inst.decimals)}
                                  </span>
                                </span>
                              </div>
                              {al.note && (
                                <p className="text-[11px] text-[#8A8D98] truncate mt-0.5">
                                  {al.note}
                                </p>
                              )}
                              <div className={`text-[11px] mt-1 font-medium ${al.active ? 'text-[#089981]' : 'text-amber-400'}`}>
                                {al.active ? 'Active · Watching' : 'Triggered'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onDeleteAlert(al.id)}
                              aria-label={`Delete alert for ${al.symbol} at ${al.targetPrice}`}
                              className="p-1 rounded text-[#8A8D98] hover:text-[#F23645]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'trade' && (
              <div className="flex flex-col flex-1 min-h-0">
                {/* Order / DOM / Positions / Order History Sub-Tabs */}
                <div className="px-2.5 pt-2.5 pb-2">
                  <div className="grid grid-cols-4 gap-1 p-1 rounded bg-[#1C1D22]">
                    {(
                      [
                        { id: 'order', label: 'Order' },
                        { id: 'dom', label: 'DOM' },
                        {
                          id: 'positions',
                          label: `Pos (${portfolio.positions.length})`,
                        },
                        {
                          id: 'history',
                          label: `Ord (${portfolio.orders.length})`,
                        },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setTradeSubTab(tab.id)}
                        className={`py-1 px-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap truncate ${
                          tradeSubTab === tab.id
                            ? 'bg-[#2A2B30] text-white'
                            : 'text-[#8A8D98] hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {tradeSubTab === 'dom' ? (
                  <div className="flex flex-col flex-1 min-h-0 px-2.5 pb-2.5">
                    <div className="grid grid-cols-3 text-[11px] text-[#8A8D98] pb-1.5 px-1">
                      <span>Bid size</span>
                      <span className="text-center">Price</span>
                      <span className="text-right">Ask size</span>
                    </div>

                    {/* Depth of Market Ladder */}
                    <div className="flex-1 overflow-y-auto border border-[#2A2B30] rounded bg-[#0C0C0E] divide-y divide-[#1D1E22] font-mono-tabular text-[11px]">
                      {domRows.map((row) => (
                        <button
                          key={row.price}
                          type="button"
                          onClick={() =>
                            handleDomOrder(
                              row.askSize !== null ? 'buy' : 'sell',
                              'limit',
                              row.price
                            )
                          }
                          aria-label={`Place limit order at ${formatPrice(row.price, instrument.decimals)}`}
                          className={`w-full grid grid-cols-3 items-center px-2 py-1 text-left transition-colors ${
                            row.isMid
                              ? 'bg-[#2962FF]/20 text-white font-semibold'
                              : 'hover:bg-[#1E2026]'
                          }`}
                        >
                          <span className="text-[#089981]">
                            {row.bidSize !== null ? row.bidSize : ''}
                          </span>
                          <span
                            className={`text-center ${
                              row.askSize !== null
                                ? 'text-[#F23645]'
                                : row.bidSize !== null
                                  ? 'text-[#089981]'
                                  : 'text-white'
                            }`}
                          >
                            {formatPrice(row.price, instrument.decimals)}
                          </span>
                          <span className="text-right text-[#F23645]">
                            {row.askSize !== null ? row.askSize : ''}
                          </span>
                        </button>
                      ))}
                    </div>

                    {domStatus && (
                      <p role="status" className="text-[11px] text-[#60A5FA] mt-1.5 truncate">
                        {domStatus}
                      </p>
                    )}

                    {/* Flatten / CXL All / Reverse + Buy Mkt / Qty / Sell Mkt */}
                    <div className="pt-2.5 space-y-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onFlattenSymbol();
                            setDomStatus(`Flattened ${currentSymbol}`);
                          }}
                          className="py-1.5 rounded border border-[#2A2B30] bg-[#1C1D22] hover:bg-[#2A2B30] text-[11px] font-medium text-[#D1D4DC]"
                        >
                          Flatten
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onCancelWorkingOrders();
                            setDomStatus(`Cancelled working orders`);
                          }}
                          className="py-1.5 rounded border border-[#2A2B30] bg-[#1C1D22] hover:bg-[#2A2B30] text-[11px] font-medium text-[#D1D4DC]"
                        >
                          CXL All
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onReverseSymbol();
                            setDomStatus(`Reversed ${currentSymbol}`);
                          }}
                          className="py-1.5 rounded border border-[#2A2B30] bg-[#1C1D22] hover:bg-[#2A2B30] text-[11px] font-medium text-[#D1D4DC]"
                        >
                          Reverse
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 items-center">
                        <button
                          type="button"
                          onClick={() => handleDomOrder('buy', 'market')}
                          className="py-2 rounded bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-semibold transition-colors"
                        >
                          Buy Mkt
                        </button>
                        <input
                          type="number"
                          step="any"
                          min="0.01"
                          aria-label="DOM Order Quantity"
                          value={domQty}
                          onChange={(e) => setDomQty(e.target.value)}
                          className="w-full py-1.5 px-2 rounded border border-[#2A2B30] bg-[#0C0C0E] text-center text-xs font-mono-tabular text-white focus:outline-none focus:border-[#2962FF]"
                        />
                        <button
                          type="button"
                          onClick={() => handleDomOrder('sell', 'market')}
                          className="py-2 rounded bg-[#F23645] hover:bg-[#D92D3B] text-white text-xs font-semibold transition-colors"
                        >
                          Sell Mkt
                        </button>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[#8A8D98] pt-1 border-t border-[#2A2B30]">
                        <span>Equity</span>
                        <span className="font-mono-tabular text-white">
                          ${equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : tradeSubTab === 'order' ? (
                  <div className="p-3.5 space-y-4 overflow-y-auto">
                    <div className="grid grid-cols-2 gap-2 pb-3 border-b border-[#2A2B30] text-xs">
                      <div>
                        <div className="text-[11px] text-[#8A8D98]">Paper Equity</div>
                        <div className="font-mono-tabular font-semibold text-white mt-0.5">
                          ${equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-[#8A8D98]">Unrealized P&L</div>
                        <div
                          className={`font-mono-tabular font-semibold mt-0.5 ${
                            unrealizedPnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                          }`}
                        >
                          {unrealizedPnl >= 0 ? '+' : '-'}$
                          {Math.abs(unrealizedPnl).toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#8A8D98]">Cash Available</div>
                        <div className="font-mono-tabular text-[#D1D4DC]">
                          ${portfolio.cashBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                      </div>
                      <div className="text-right flex items-center justify-end gap-2.5 mt-1">
                        <button
                          type="button"
                          onClick={onOpenAccountSettings}
                          className="text-[11px] text-[#8A8D98] hover:text-white hover:underline"
                        >
                          Account
                        </button>
                        <button
                          type="button"
                          onClick={onResetPortfolio}
                          className="text-[11px] text-[#60A5FA] hover:underline"
                        >
                          Reset
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleOrderSubmit} className="space-y-3">
                      <div className="grid grid-cols-2 gap-1 p-1 rounded bg-[#1C1D22]">
                        <button
                          type="button"
                          onClick={() => setOrderSide('buy')}
                          className={`py-1.5 rounded text-xs font-semibold transition-colors ${
                            orderSide === 'buy'
                              ? 'bg-[#2962FF] text-white'
                              : 'text-[#8A8D98]'
                          }`}
                        >
                          Buy
                        </button>
                        <button
                          type="button"
                          onClick={() => setOrderSide('sell')}
                          className={`py-1.5 rounded text-xs font-semibold transition-colors ${
                            orderSide === 'sell'
                              ? 'bg-[#F23645] text-white'
                              : 'text-[#8A8D98]'
                          }`}
                        >
                          Sell
                        </button>
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setOrderType('market')}
                          className={`flex-1 py-1 rounded border text-xs font-medium transition-colors ${
                            orderType === 'market'
                              ? 'border-[#2962FF] text-[#60A5FA] bg-[#2962FF]/15'
                              : 'border-[#2A2B30] text-[#8A8D98]'
                          }`}
                        >
                          Market
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOrderType('limit');
                            if (!limitPriceInput) {
                              setLimitPriceInput(currentPrice.toFixed(instrument.decimals));
                            }
                          }}
                          className={`flex-1 py-1 rounded border text-xs font-medium transition-colors ${
                            orderType === 'limit'
                              ? 'border-[#2962FF] text-[#60A5FA] bg-[#2962FF]/15'
                              : 'border-[#2A2B30] text-[#8A8D98]'
                          }`}
                        >
                          Limit
                        </button>
                      </div>

                      <div>
                        <label htmlFor="order-qty" className="block text-[11px] text-[#8A8D98] mb-1">
                          Units ({currentSymbol})
                        </label>
                        <input
                          id="order-qty"
                          type="number"
                          step="any"
                          min="0.0001"
                          value={quantityInput}
                          onChange={(e) => setQuantityInput(e.target.value)}
                          className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2.5 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-[#2962FF]"
                        />
                      </div>

                      {orderType === 'limit' && (
                        <div>
                          <label htmlFor="order-limit-price" className="block text-[11px] text-[#8A8D98] mb-1">
                            Limit Price
                          </label>
                          <input
                            id="order-limit-price"
                            type="number"
                            step="any"
                            value={limitPriceInput}
                            onChange={(e) => setLimitPriceInput(e.target.value)}
                            className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2.5 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-[#2962FF]"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label htmlFor="order-sl" className="block text-[11px] text-[#F23645] mb-1">
                            Stop Loss
                          </label>
                          <input
                            id="order-sl"
                            type="number"
                            step="any"
                            value={stopLossInput}
                            onChange={(e) => setStopLossInput(e.target.value)}
                            placeholder="Optional"
                            className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-[#F23645]"
                          />
                        </div>
                        <div>
                          <label htmlFor="order-tp" className="block text-[11px] text-[#089981] mb-1">
                            Take Profit
                          </label>
                          <input
                            id="order-tp"
                            type="number"
                            step="any"
                            value={takeProfitInput}
                            onChange={(e) => setTakeProfitInput(e.target.value)}
                            placeholder="Optional"
                            className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-[#089981]"
                          />
                        </div>
                      </div>

                      {orderFeedback && (
                        <p
                          role="status"
                          className={`text-[11px] ${
                            orderFeedback.kind === 'error' ? 'text-[#F23645]' : 'text-[#089981]'
                          }`}
                        >
                          {orderFeedback.msg}
                        </p>
                      )}

                      <button
                        type="submit"
                        className={`w-full py-2 rounded text-xs font-semibold text-white transition-colors ${
                          orderSide === 'buy'
                            ? 'bg-[#2962FF] hover:bg-[#1E53E5]'
                            : 'bg-[#F23645] hover:bg-[#D92D3B]'
                        }`}
                      >
                        {orderSide === 'buy' ? `Buy ${currentSymbol}` : `Sell ${currentSymbol}`}
                      </button>
                    </form>

                    <div className="pt-3 border-t border-[#2A2B30]">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-xs font-semibold text-white">
                          Open Positions ({portfolio.positions.length})
                        </h4>
                        {portfolio.positions.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setTradeSubTab('positions')}
                            className="text-[11px] text-[#60A5FA] hover:underline"
                          >
                            Manage SL/TP
                          </button>
                        )}
                      </div>
                      {portfolio.positions.length === 0 ? (
                        <p className="text-xs text-[#8A8D98] py-3 text-center">
                          No open paper positions.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {portfolio.positions.slice(0, 3).map((pos) => {
                            const inst = getInstrument(pos.symbol);
                            const mark = quotes[pos.symbol]?.price ?? pos.entryPrice;
                            const pnl = calculatePositionUnrealizedPnl(pos, mark);
                            const up = pnl >= 0;

                            return (
                              <div
                                key={pos.id}
                                className="flex items-center justify-between gap-2 p-2.5 rounded border border-[#2A2B30] bg-[#1C1D22] text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 font-semibold">
                                    <span className={pos.side === 'buy' ? 'text-[#089981]' : 'text-[#F23645]'}>
                                      {pos.side.toUpperCase()}
                                    </span>
                                    <span className="text-white">{pos.symbol}</span>
                                    <span className="font-mono-tabular font-normal text-[#8A8D98]">
                                      ×{pos.quantity}
                                    </span>
                                  </div>
                                  <div className="text-[11px] font-mono-tabular text-[#8A8D98]">
                                    Entry {formatPrice(pos.entryPrice, inst.decimals)}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <span className={`font-mono-tabular font-semibold ${up ? 'text-[#089981]' : 'text-[#F23645]'}`}>
                                    {up ? '+' : '-'}${Math.abs(pnl).toFixed(2)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onClosePosition(pos.id)}
                                    aria-label={`Close ${pos.symbol} position`}
                                    className="px-2 py-1 rounded border border-[#2A2B30] hover:bg-[#2A2B30] text-[11px] font-medium"
                                  >
                                    Close
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ) : tradeSubTab === 'positions' ? (
                  <div className="p-3 space-y-3 overflow-y-auto flex-1">
                    <div className="flex items-center justify-between pb-2 border-b border-[#2A2B30] text-xs">
                      <span className="font-semibold text-white">
                        Open Positions ({portfolio.positions.length})
                      </span>
                      <span
                        className={`font-mono-tabular font-semibold ${
                          unrealizedPnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                        }`}
                      >
                        {unrealizedPnl >= 0 ? '+' : '-'}${Math.abs(unrealizedPnl).toFixed(2)}
                      </span>
                    </div>

                    {portfolio.positions.length === 0 ? (
                      <p className="text-xs text-[#8A8D98] py-8 text-center">
                        No open positions. Place an Order or click Buy/Sell Mkt in DOM.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {portfolio.positions.map((pos) => {
                          const inst = getInstrument(pos.symbol);
                          const mark = quotes[pos.symbol]?.price ?? pos.entryPrice;
                          const pnl = calculatePositionUnrealizedPnl(pos, mark);
                          const up = pnl >= 0;
                          const isEditing = editingPosId === pos.id;

                          return (
                            <div
                              key={pos.id}
                              className="p-2.5 rounded border border-[#2A2B30] bg-[#1C1D22] space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 font-semibold">
                                  <span className={pos.side === 'buy' ? 'text-[#089981]' : 'text-[#F23645]'}>
                                    {pos.side.toUpperCase()}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onSelectSymbol(pos.symbol)}
                                    className="text-white hover:text-[#60A5FA]"
                                  >
                                    {pos.symbol}
                                  </button>
                                  <span className="font-mono-tabular font-normal text-[#8A8D98]">
                                    ×{pos.quantity}
                                  </span>
                                </div>
                                <span className={`font-mono-tabular font-semibold ${up ? 'text-[#089981]' : 'text-[#F23645]'}`}>
                                  {up ? '+' : '-'}${Math.abs(pnl).toFixed(2)}
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#8A8D98]">
                                <span>Entry {formatPrice(pos.entryPrice, inst.decimals)}</span>
                                <span>Mark {formatPrice(mark, inst.decimals)}</span>
                              </div>

                              <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                                <span className="text-[#F23645]">
                                  SL: {pos.stopLoss !== undefined ? formatPrice(pos.stopLoss, inst.decimals) : '—'}
                                </span>
                                <span className="text-[#089981]">
                                  TP: {pos.takeProfit !== undefined ? formatPrice(pos.takeProfit, inst.decimals) : '—'}
                                </span>
                              </div>

                              {isEditing ? (
                                <div className="pt-2 border-t border-[#2A2B30] space-y-2">
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <input
                                      type="number"
                                      step="any"
                                      aria-label={`Edit Stop Loss for ${pos.symbol}`}
                                      value={editSlInput}
                                      onChange={(e) => setEditSlInput(e.target.value)}
                                      placeholder="Stop Loss"
                                      className="w-full rounded border border-[#2A2B30] bg-[#131315] px-2 py-1 text-[11px] font-mono-tabular text-white"
                                    />
                                    <input
                                      type="number"
                                      step="any"
                                      aria-label={`Edit Take Profit for ${pos.symbol}`}
                                      value={editTpInput}
                                      onChange={(e) => setEditTpInput(e.target.value)}
                                      placeholder="Take Profit"
                                      className="w-full rounded border border-[#2A2B30] bg-[#131315] px-2 py-1 text-[11px] font-mono-tabular text-white"
                                    />
                                  </div>
                                  {posEditError && (
                                    <p className="text-[11px] text-[#F23645]">{posEditError}</p>
                                  )}
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingPosId(null);
                                        setPosEditError(null);
                                      }}
                                      className="px-2 py-1 rounded text-[11px] text-[#8A8D98] hover:text-white"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const sl = editSlInput.trim() ? Number(editSlInput) : undefined;
                                        const tp = editTpInput.trim() ? Number(editTpInput) : undefined;
                                        const err = onUpdatePositionSlTp(pos.id, sl, tp);
                                        if (err) {
                                          setPosEditError(err);
                                        } else {
                                          setEditingPosId(null);
                                          setPosEditError(null);
                                        }
                                      }}
                                      className="px-2.5 py-1 rounded bg-[#2962FF] hover:bg-[#1E53E5] text-white text-[11px] font-semibold"
                                    >
                                      Save SL/TP
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingPosId(pos.id);
                                      setEditSlInput(
                                        pos.stopLoss !== undefined ? String(pos.stopLoss) : ''
                                      );
                                      setEditTpInput(
                                        pos.takeProfit !== undefined ? String(pos.takeProfit) : ''
                                      );
                                      setPosEditError(null);
                                    }}
                                    className="px-2 py-1 rounded border border-[#2A2B30] hover:bg-[#2A2B30] text-[11px] text-[#60A5FA]"
                                  >
                                    Set SL / TP
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onClosePosition(pos.id)}
                                    aria-label={`Close ${pos.symbol} position`}
                                    className="px-2.5 py-1 rounded border border-[#F23645]/40 text-[#F23645] hover:bg-[#F23645]/15 text-[11px] font-semibold"
                                  >
                                    Close
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3 space-y-3 overflow-y-auto flex-1">
                    <div className="flex items-center justify-between pb-2 border-b border-[#2A2B30] text-xs">
                      <span className="font-semibold text-white">
                        Order History ({portfolio.orders.length})
                      </span>
                      <span className="text-[11px] font-mono-tabular text-[#8A8D98]">
                        Realized: {portfolio.realizedPnl >= 0 ? '+' : '-'}$
                        {Math.abs(portfolio.realizedPnl).toFixed(2)}
                      </span>
                    </div>

                    {portfolio.orders.length === 0 ? (
                      <p className="text-xs text-[#8A8D98] py-8 text-center">
                        No order history yet. Placed Market and Limit orders appear here.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {portfolio.orders.map((ord) => {
                          const inst = getInstrument(ord.symbol);
                          const timeStr = new Date(ord.createdAt).toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                            hour12: false,
                          });
                          return (
                            <div
                              key={ord.id}
                              className="p-2.5 rounded border border-[#2A2B30] bg-[#1C1D22] space-y-1 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 font-semibold">
                                  <span className={ord.side === 'buy' ? 'text-[#089981]' : 'text-[#F23645]'}>
                                    {ord.side.toUpperCase()}
                                  </span>
                                  <span className="text-white">{ord.symbol}</span>
                                  <span className="text-[11px] font-normal text-[#8A8D98] uppercase">
                                    {ord.type}
                                  </span>
                                </div>
                                <span
                                  className={`text-[11px] font-semibold capitalize ${
                                    ord.status === 'filled'
                                      ? 'text-[#089981]'
                                      : ord.status === 'working'
                                        ? 'text-[#60A5FA]'
                                        : 'text-[#8A8D98]'
                                  }`}
                                >
                                  {ord.status}
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#D1D4DC]">
                                <span>
                                  {ord.quantity} @ {formatPrice(ord.price, inst.decimals)}
                                </span>
                                <span className="text-[#8A8D98]">{timeStr}</span>
                              </div>

                              {(ord.stopLoss !== undefined || ord.takeProfit !== undefined) && (
                                <div className="flex items-center gap-3 text-[10px] font-mono-tabular text-[#8A8D98]">
                                  {ord.stopLoss !== undefined && (
                                    <span className="text-[#F23645]">
                                      SL {formatPrice(ord.stopLoss, inst.decimals)}
                                    </span>
                                  )}
                                  {ord.takeProfit !== undefined && (
                                    <span className="text-[#089981]">
                                      TP {formatPrice(ord.takeProfit, inst.decimals)}
                                    </span>
                                  )}
                                </div>
                              )}

                              {ord.status === 'working' && (
                                <div className="pt-1 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => onCancelOrder(ord.id)}
                                    className="px-2 py-0.5 rounded border border-[#2A2B30] hover:bg-[#2A2B30] text-[11px] text-[#F23645]"
                                  >
                                    Cancel Order
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'community' && (
              <CommunityPanel
                isSignedIn={isSignedIn}
                currentUid={currentUid}
                currentSymbol={currentSymbol}
                currentTimeframe={currentTimeframe}
                currentPrice={currentPrice}
                decimals={instrument.decimals}
                posts={posts}
                postsLoading={postsLoading}
                postsError={postsError}
                likedPostIds={likedPostIds}
                composerOpen={postComposerOpen}
                onSetComposerOpen={onSetPostComposerOpen}
                onOpenSignIn={onOpenSignIn}
                onCreatePost={onCreatePost}
                onDeletePost={onDeletePost}
                onToggleLike={onTogglePostLike}
                onLoadComments={onLoadPostComments}
                onAddComment={onAddPostComment}
                onLoadChartSetup={onLoadChartSetup}
              />
            )}

            {activeTab === 'journal' && (
              <JournalPanel
                isSignedIn={isSignedIn}
                currentSymbol={currentSymbol}
                currentTimeframe={currentTimeframe}
                currentPrice={currentPrice}
                decimals={instrument.decimals}
                entries={journalEntries}
                onOpenSignIn={onOpenSignIn}
                onAddEntry={onAddJournalEntry}
                onDeleteEntry={onDeleteJournalEntry}
                onReplayEntry={onReplaySetup}
              />
            )}

            {activeTab === 'calendar' && <CalendarPanel />}

            {activeTab === 'calculator' && (
              <LotCalculatorPanel
                instrument={instrument}
                currentPrice={currentPrice}
              />
            )}

            {activeTab === 'objects' && (
              <ObjectTreePanel
                currentSymbol={currentSymbol}
                activeIndicators={activeIndicators}
                drawings={drawings}
                drawingsLocked={drawingsLocked}
                onToggleIndicator={onToggleIndicator}
                onToggleDrawingVisibility={onToggleDrawingVisibility}
                onDeleteDrawing={onDeleteDrawing}
                onToggleLockDrawings={onToggleLockDrawings}
                onClearDrawings={onClearDrawings}
              />
            )}
          </div>
        </aside>
      )}

      {/* Slim Right Icon Dock */}
      <nav
        aria-label="Workspace Side Dock"
        className="w-11 shrink-0 flex flex-col items-center justify-between py-2 border-l border-[#2A2B30] bg-[#131315]"
      >
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleTabOrClose('watchlist')}
            aria-label="Toggle Watchlist Panel"
            aria-pressed={open && activeTab === 'watchlist'}
            title="Watchlist & Technicals"
            className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
              open && activeTab === 'watchlist'
                ? 'bg-[#2962FF]/20 text-[#60A5FA]'
                : 'text-[#8A8D98] hover:text-white hover:bg-[#232429]'
            }`}
          >
            <List className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleTabOrClose('alerts')}
            aria-label="Toggle Alerts Panel"
            aria-pressed={open && activeTab === 'alerts'}
            title="Price Alerts"
            className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
              open && activeTab === 'alerts'
                ? 'bg-[#2962FF]/20 text-[#60A5FA]'
                : 'text-[#8A8D98] hover:text-white hover:bg-[#232429]'
            }`}
          >
            <Bell className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleTabOrClose('trade')}
            aria-label="Toggle Trade & DOM Panel"
            aria-pressed={open && activeTab === 'trade'}
            title="Order & DOM Ladder"
            className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
              open && activeTab === 'trade'
                ? 'bg-[#2962FF]/20 text-[#60A5FA]'
                : 'text-[#8A8D98] hover:text-white hover:bg-[#232429]'
            }`}
          >
            <Briefcase className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleTabOrClose('community')}
            aria-label="Toggle Community Posts Panel"
            aria-pressed={open && activeTab === 'community'}
            title="Community Posts"
            className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
              open && activeTab === 'community'
                ? 'bg-[#2962FF]/20 text-[#60A5FA]'
                : 'text-[#8A8D98] hover:text-white hover:bg-[#232429]'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleTabOrClose('journal')}
            aria-label="Toggle Trade Journal Panel"
            aria-pressed={open && activeTab === 'journal'}
            title="Trade Journal"
            className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
              open && activeTab === 'journal'
                ? 'bg-[#2962FF]/20 text-[#60A5FA]'
                : 'text-[#8A8D98] hover:text-white hover:bg-[#232429]'
            }`}
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <div className="w-6 h-px my-1 bg-[#2A2B30]" />

          <button
            type="button"
            onClick={() => onToggleTabOrClose('calendar')}
            aria-label="Toggle Economic Calendar Panel"
            aria-pressed={open && activeTab === 'calendar'}
            title="Economic Calendar"
            className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
              open && activeTab === 'calendar'
                ? 'bg-[#2962FF]/20 text-[#60A5FA]'
                : 'text-[#8A8D98] hover:text-white hover:bg-[#232429]'
            }`}
          >
            <Calendar className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleTabOrClose('calculator')}
            aria-label="Toggle Lot Calculator Panel"
            aria-pressed={open && activeTab === 'calculator'}
            title="Lot Size Calculator"
            className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
              open && activeTab === 'calculator'
                ? 'bg-[#2962FF]/20 text-[#60A5FA]'
                : 'text-[#8A8D98] hover:text-white hover:bg-[#232429]'
            }`}
          >
            <Calculator className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleTabOrClose('objects')}
            aria-label="Toggle Object Tree Panel"
            aria-pressed={open && activeTab === 'objects'}
            title="Object Tree"
            className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
              open && activeTab === 'objects'
                ? 'bg-[#2962FF]/20 text-[#60A5FA]'
                : 'text-[#8A8D98] hover:text-white hover:bg-[#232429]'
            }`}
          >
            <Layers className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenScreener}
            aria-label="Open Markets Screener"
            title="Markets Screener"
            className="w-8 h-8 flex items-center justify-center rounded text-[#8A8D98] hover:text-white hover:bg-[#232429] transition-colors"
          >
            <Globe className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleFullView}
          aria-label="Maximize Full Chart View"
          title="Maximize Chart"
          className="w-8 h-8 flex items-center justify-center rounded text-[#8A8D98] hover:text-white hover:bg-[#232429] transition-colors"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </nav>
    </div>
  );
};
