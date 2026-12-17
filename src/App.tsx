import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AccountSettings,
  Candle,
  CandleColorSettings,
  ChartType,
  CommunityPost,
  DrawingObject,
  DrawingTool,
  IndicatorId,
  JournalEntry,
  PaperPortfolio,
  PostBias,
  PostComment,
  PriceAlert,
  QuoteSnapshot,
  ScaleMode,
  StickerKind,
  TechnicalSummary,
  Timeframe,
} from './types/market';
import {
  applyLiveTick,
  buildQuoteFromCandles,
  DEFAULT_WATCHLIST,
  fetchLiveCandles,
  fetchLiveQuotes,
  formatPrice,
  generateCandles,
  getInstrument,
  INSTRUMENTS,
  TIMEFRAMES,
} from './utils/marketData';
import { computeTechnicalSummary } from './utils/indicators';
import {
  cancelOrderById,
  cancelWorkingOrders,
  checkAndTriggerPositionExits,
  closePaperPosition,
  executePaperOrder,
  flattenSymbolPositions,
  INITIAL_PAPER_PORTFOLIO,
  resetPortfolioWithBalance,
  reverseSymbolPositions,
  updatePositionSlTp,
} from './utils/paperTrading';
import {
  auth,
  db,
  googleProvider,
  OperationType,
  testFirestoreConnection,
} from './firebase';
import { TopToolbar } from './components/TopToolbar';
import { DrawingToolbar } from './components/DrawingToolbar';
import { TradingChart } from './components/TradingChart';
import { RightSidebar, SidebarTab } from './components/RightSidebar';
import { BottomBar } from './components/BottomBar';
import { SymbolSearchModal } from './components/SymbolSearchModal';
import { IndicatorsModal } from './components/IndicatorsModal';
import { MarketsScreenerModal } from './components/MarketsScreenerModal';
import { ChartSettingsModal } from './components/ChartSettingsModal';
import { SignInPage } from './components/SignInPage';
import { BellRing, X } from 'lucide-react';

const STORAGE_KEYS = {
  canvasTheme: 'chartvista:canvasTheme:v2',
  candleColors: 'chartvista:candleColors:v1',
  symbol: 'chartvista:symbol:v2',
  timeframe: 'chartvista:timeframe:v2',
  watchlist: 'chartvista:watchlist',
  indicators: 'chartvista:indicators',
  drawings: 'chartvista:drawings',
  alerts: 'chartvista:alerts',
  portfolio: 'chartvista:portfolio',
  guestJournal: 'chartvista:journal:guest',
  sidebarWidth: 'chartvista:sidebarWidth:v1',
  accountSettings: 'chartvista:accountSettings:v1',
};

const DEFAULT_SIDEBAR_WIDTH = 312;

const DEFAULT_ACCOUNT_SETTINGS: AccountSettings = {
  startingBalance: 100_000,
  defaultUnits: 1,
  defaultRiskPercent: 1,
};

const DEFAULT_CANDLE_COLORS: CandleColorSettings = {
  customEnabled: false,
  upColor: '#089981',
  downColor: '#F23645',
  upWickColor: '#089981',
  downWickColor: '#F23645',
  showBorders: false,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function makeDocId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function timestampToMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'object' && value !== null && 'toMillis' in value) {
    const fn = (value as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn.call(value);
  }
  return Date.now();
}

function logStructuredFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string
): void {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
}

export default function App() {
  const [viewMode, setViewMode] = useState<'terminal' | 'signin'>('terminal');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signInLoading, setSignInLoading] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [signInInfo, setSignInInfo] = useState<string | null>(null);

  // Default to TradingView Classic hybrid look (dark obsidian toolbars + crisp white chart canvas)
  const [isDarkCanvas, setIsDarkCanvas] = useState<boolean>(() => {
    const saved = readStorage<string>(STORAGE_KEYS.canvasTheme, 'classic');
    return saved === 'dark';
  });
  const [candleColors, setCandleColors] = useState<CandleColorSettings>(() =>
    readStorage<CandleColorSettings>(STORAGE_KEYS.candleColors, DEFAULT_CANDLE_COLORS)
  );
  const [accountSettings, setAccountSettings] = useState<AccountSettings>(() =>
    readStorage<AccountSettings>(STORAGE_KEYS.accountSettings, DEFAULT_ACCOUNT_SETTINGS)
  );
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = readStorage<number>(STORAGE_KEYS.sidebarWidth, DEFAULT_SIDEBAR_WIDTH);
    return Number.isFinite(saved) ? Math.min(520, Math.max(272, saved)) : DEFAULT_SIDEBAR_WIDTH;
  });

  const [symbol, setSymbol] = useState<string>(() =>
    readStorage<string>(STORAGE_KEYS.symbol, 'XAUUSD')
  );
  const [timeframe, setTimeframe] = useState<Timeframe>(() =>
    readStorage<Timeframe>(STORAGE_KEYS.timeframe, '5m')
  );
  const [chartType, setChartType] = useState<ChartType>('candles');
  const [scaleMode, setScaleMode] = useState<ScaleMode>('regular');
  const [activeIndicators, setActiveIndicators] = useState<IndicatorId[]>(() =>
    readStorage<IndicatorId[]>(STORAGE_KEYS.indicators, [])
  );

  const [watchlist, setWatchlist] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.watchlist, DEFAULT_WATCHLIST)
  );
  const [drawings, setDrawings] = useState<DrawingObject[]>(() =>
    readStorage<DrawingObject[]>(STORAGE_KEYS.drawings, [])
  );
  const [alerts, setAlerts] = useState<PriceAlert[]>(() =>
    readStorage<PriceAlert[]>(STORAGE_KEYS.alerts, [])
  );
  const [portfolio, setPortfolio] = useState<PaperPortfolio>(() =>
    readStorage<PaperPortfolio>(STORAGE_KEYS.portfolio, INITIAL_PAPER_PORTFOLIO)
  );

  const [guestJournal, setGuestJournal] = useState<JournalEntry[]>(() =>
    readStorage<JournalEntry[]>(STORAGE_KEYS.guestJournal, [])
  );
  const [cloudJournal, setCloudJournal] = useState<JournalEntry[]>([]);

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState<string | null>(null);
  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({});
  const [postComposerOpen, setPostComposerOpen] = useState(false);

  const [activeTool, setActiveTool] = useState<DrawingTool>('crosshair');
  const [selectedSticker, setSelectedSticker] = useState<StickerKind>('up');
  const [magnetEnabled, setMagnetEnabled] = useState(false);
  const [stayInDrawingMode, setStayInDrawingMode] = useState(false);
  const [drawingsLocked, setDrawingsLocked] = useState(false);
  const [drawingsHidden, setDrawingsHidden] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  useEffect(() => {
    let wasDesktop = typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
    const onResize = () => {
      const nowDesktop = window.innerWidth >= 1024;
      if (wasDesktop && !nowDesktop) {
        setSidebarOpen(false);
      }
      wasDesktop = nowDesktop;
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('trade');
  const [isFullView, setIsFullView] = useState(false);
  const [tradeSideDraft, setTradeSideDraft] = useState<'buy' | 'sell'>('buy');

  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchAddsToWatchlist, setSearchAddsToWatchlist] = useState(false);
  const [indicatorsModalOpen, setIndicatorsModalOpen] = useState(false);
  const [screenerOpen, setScreenerOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  const [autoScaleNonce, setAutoScaleNonce] = useState(0);
  const [visibleBarsPreset, setVisibleBarsPreset] = useState<number | null>(null);

  const [replayIndex, setReplayIndex] = useState<number | null>(null);
  const [replayPlaying, setReplayPlaying] = useState(false);

  const [triggeredBanner, setTriggeredBanner] = useState<string | null>(null);
  const exportChartFnRef = useRef<() => void>(() => {});
  const settingsSyncedUidRef = useRef<string | null>(null);
  const settingsDocExistsRef = useRef(false);

  const syncPrivateProfile = useCallback(async (u: User) => {
    if (!u.emailVerified) return;
    const profilePath = `users/${u.uid}/private/profile`;
    const profileRef = doc(db, 'users', u.uid, 'private', 'profile');
    const displayName = (u.displayName || u.email?.split('@')[0] || 'Trader').slice(0, 80);
    const email = (u.email || `${u.uid}@trader.local`).slice(0, 160);
    const photoURL =
      u.photoURL && u.photoURL.length <= 500 ? u.photoURL : undefined;

    try {
      const snap = await getDoc(profileRef);
      if (!snap.exists()) {
        await setDoc(profileRef, {
          uid: u.uid,
          displayName,
          email,
          ...(photoURL ? { photoURL } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(profileRef, {
          displayName,
          email,
          ...(photoURL ? { photoURL } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      logStructuredFirestoreError(err, OperationType.WRITE, profilePath);
    }
  }, []);

  // Test Firestore connection once on boot
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        settingsSyncedUidRef.current = null;
        settingsDocExistsRef.current = false;
        setCloudJournal([]);
        setLikedPostIds({});
      } else {
        void syncPrivateProfile(nextUser);
      }
    });
    return () => unsub();
  }, [syncPrivateProfile]);

  // Load workspace settings for signed-in verified user
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    let active = true;
    const settingsPath = `users/${user.uid}/workspace/settings`;
    const settingsRef = doc(db, 'users', user.uid, 'workspace', 'settings');

    getDoc(settingsRef)
      .then((snap) => {
        if (!active) return;
        if (snap.exists()) {
          settingsDocExistsRef.current = true;
          const data = snap.data();
          if (Array.isArray(data.watchlist) && data.watchlist.length > 0) {
            setWatchlist(
              data.watchlist.filter((s): s is string => typeof s === 'string').slice(0, 50)
            );
          }
          if (typeof data.defaultSymbol === 'string' && data.defaultSymbol.length > 0) {
            setSymbol(data.defaultSymbol);
          }
          if (
            typeof data.defaultTimeframe === 'string' &&
            TIMEFRAMES.includes(data.defaultTimeframe as Timeframe)
          ) {
            setTimeframe(data.defaultTimeframe as Timeframe);
          }
        } else {
          settingsDocExistsRef.current = false;
        }
        settingsSyncedUidRef.current = user.uid;
      })
      .catch((err) => {
        logStructuredFirestoreError(err, OperationType.GET, settingsPath);
      });

    return () => {
      active = false;
    };
  }, [authReady, user]);

  // Debounced cloud sync for workspace settings
  useEffect(() => {
    if (
      !authReady ||
      !user ||
      !user.emailVerified ||
      settingsSyncedUidRef.current !== user.uid
    ) {
      return;
    }

    const timer = window.setTimeout(async () => {
      const settingsPath = `users/${user.uid}/workspace/settings`;
      const settingsRef = doc(db, 'users', user.uid, 'workspace', 'settings');
      const cleanWatchlist = watchlist.slice(0, 50);
      const cleanSymbol = symbol.slice(0, 24);
      try {
        if (settingsDocExistsRef.current) {
          await updateDoc(settingsRef, {
            watchlist: cleanWatchlist,
            defaultSymbol: cleanSymbol,
            defaultTimeframe: timeframe,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(settingsRef, {
            ownerId: user.uid,
            watchlist: cleanWatchlist,
            defaultSymbol: cleanSymbol,
            defaultTimeframe: timeframe,
            updatedAt: serverTimestamp(),
          });
          settingsDocExistsRef.current = true;
        }
      } catch (err) {
        logStructuredFirestoreError(err, OperationType.WRITE, settingsPath);
      }
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [authReady, symbol, timeframe, user, watchlist]);

  // Public Community Posts live subscription
  useEffect(() => {
    const q = query(
      collection(db, 'communityPosts'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const next: CommunityPost[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            authorId: String(d.authorId ?? ''),
            authorName: String(d.authorName ?? 'Trader'),
            symbol: String(d.symbol ?? 'XAUUSD'),
            timeframe: (TIMEFRAMES.includes(d.timeframe) ? d.timeframe : '1D') as Timeframe,
            bias: (d.bias === 'Long' || d.bias === 'Short' || d.bias === 'Neutral'
              ? d.bias
              : 'Neutral') as PostBias,
            title: String(d.title ?? ''),
            body: String(d.body ?? ''),
            entryPrice: Number(d.entryPrice ?? 0),
            targetPrice: Number(d.targetPrice ?? 0),
            stopPrice: Number(d.stopPrice ?? 0),
            likesCount: Number(d.likesCount ?? 0),
            commentsCount: Number(d.commentsCount ?? 0),
            createdAtMs: timestampToMs(d.createdAt),
          };
        });
        setPosts(next);
        setPostsLoading(false);
        setPostsError(null);
      },
      (err) => {
        logStructuredFirestoreError(err, OperationType.LIST, 'communityPosts');
        setPostsError('Could not load community posts. Please try again shortly.');
        setPostsLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Hydrate liked status for visible community posts when signed in
  useEffect(() => {
    if (!authReady || !user || posts.length === 0) return;
    let active = true;

    Promise.all(
      posts.slice(0, 25).map(async (p) => {
        try {
          const snap = await getDoc(doc(db, 'communityPosts', p.id, 'likes', user.uid));
          return [p.id, snap.exists()] as const;
        } catch {
          return [p.id, false] as const;
        }
      })
    ).then((pairs) => {
      if (!active) return;
      setLikedPostIds((prev) => {
        const next = { ...prev };
        for (const [id, liked] of pairs) {
          next[id] = liked;
        }
        return next;
      });
    });

    return () => {
      active = false;
    };
  }, [authReady, posts, user]);

  // Owner-only Trade Journal subscription
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    const path = `users/${user.uid}/journal`;
    const q = query(
      collection(db, 'users', user.uid, 'journal'),
      where('ownerId', '==', user.uid),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items: JournalEntry[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: String(d.ownerId ?? user.uid),
            symbol: String(d.symbol ?? 'XAUUSD'),
            timeframe: (TIMEFRAMES.includes(d.timeframe) ? d.timeframe : '5m') as Timeframe,
            side: d.side === 'sell' ? 'sell' : 'buy',
            quantity: Number(d.quantity ?? 1),
            entryPrice: Number(d.entryPrice ?? 0),
            exitPrice: Number(d.exitPrice ?? 0),
            pnl: Number(d.pnl ?? 0),
            notes: String(d.notes ?? ''),
            barTime: Number(d.barTime ?? 0),
            createdAtMs: timestampToMs(d.createdAt),
          };
        });
        items.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setCloudJournal(items);
      },
      (err) => {
        logStructuredFirestoreError(err, OperationType.LIST, path);
      }
    );
    return () => unsub();
  }, [authReady, user]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.canvasTheme,
        JSON.stringify(isDarkCanvas ? 'dark' : 'classic')
      );
      localStorage.setItem(STORAGE_KEYS.candleColors, JSON.stringify(candleColors));
    } catch {
      // ignore storage errors
    }
  }, [candleColors, isDarkCanvas]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.symbol, JSON.stringify(symbol));
      localStorage.setItem(STORAGE_KEYS.timeframe, JSON.stringify(timeframe));
      localStorage.setItem(STORAGE_KEYS.watchlist, JSON.stringify(watchlist));
      localStorage.setItem(STORAGE_KEYS.indicators, JSON.stringify(activeIndicators));
      localStorage.setItem(STORAGE_KEYS.drawings, JSON.stringify(drawings));
      localStorage.setItem(STORAGE_KEYS.alerts, JSON.stringify(alerts));
      localStorage.setItem(STORAGE_KEYS.portfolio, JSON.stringify(portfolio));
      localStorage.setItem(STORAGE_KEYS.guestJournal, JSON.stringify(guestJournal));
      localStorage.setItem(STORAGE_KEYS.sidebarWidth, JSON.stringify(sidebarWidth));
      localStorage.setItem(STORAGE_KEYS.accountSettings, JSON.stringify(accountSettings));
    } catch {
      // ignore storage errors
    }
  }, [
    symbol,
    timeframe,
    watchlist,
    activeIndicators,
    drawings,
    alerts,
    portfolio,
    guestJournal,
    sidebarWidth,
    accountSettings,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (viewMode === 'signin') return;
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchAddsToWatchlist(false);
        setSearchModalOpen(true);
        return;
      }
      if (!inInput && e.key === '/') {
        e.preventDefault();
        setSearchAddsToWatchlist(false);
        setSearchModalOpen(true);
        return;
      }
      if (e.key === 'Escape') {
        setSearchModalOpen(false);
        setIndicatorsModalOpen(false);
        setScreenerOpen(false);
        setSettingsModalOpen(false);
        setIsFullView(false);
        setActiveTool('crosshair');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode]);

  const [candlesByKey, setCandlesByKey] = useState<Record<string, Candle[]>>(() => {
    const nowAnchor = Math.floor(Date.now() / 1000);
    const initial: Record<string, Candle[]> = {};
    for (const inst of INSTRUMENTS) {
      initial[`${inst.symbol}:1D`] = generateCandles(inst.symbol, '1D', 260, nowAnchor);
    }
    initial['XAUUSD:5m'] = generateCandles('XAUUSD', '5m', 260, nowAnchor);
    return initial;
  });
  const [prevCloseByKey, setPrevCloseByKey] = useState<Record<string, number>>({});
  const [liveQuotes, setLiveQuotes] = useState<Record<string, QuoteSnapshot>>({});
  const liveKeysRef = useRef<Record<string, boolean>>({});

  const activeKey = `${symbol}:${timeframe}`;

  useEffect(() => {
    setCandlesByKey((prev) => {
      if (prev[activeKey]) return prev;
      return {
        ...prev,
        [activeKey]: generateCandles(symbol, timeframe, 260, Math.floor(Date.now() / 1000)),
      };
    });
  }, [activeKey, symbol, timeframe]);

  // Real-time live market candles polling for active symbol & timeframe
  useEffect(() => {
    let active = true;

    const loadLiveActive = async () => {
      const res = await fetchLiveCandles(symbol, timeframe, 260);
      if (!active || !res || res.candles.length === 0) return;
      liveKeysRef.current[activeKey] = true;
      setCandlesByKey((prev) => ({
        ...prev,
        [activeKey]: res.candles,
      }));
      if (typeof res.prevClose === 'number') {
        const pc = res.prevClose;
        setPrevCloseByKey((prev) => ({ ...prev, [activeKey]: pc }));
      }
    };

    void loadLiveActive();
    const id = window.setInterval(() => {
      void loadLiveActive();
    }, 2000);

    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [activeKey, symbol, timeframe]);

  // Live watchlist & screener quotes polling
  useEffect(() => {
    let active = true;
    const allSymbols = INSTRUMENTS.map((i) => i.symbol);

    const loadQuotes = async () => {
      const q = await fetchLiveQuotes(allSymbols);
      if (!active || !q) return;
      setLiveQuotes(q);
    };

    void loadQuotes();
    const id = window.setInterval(() => {
      void loadQuotes();
    }, 8000);

    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  // Offline fallback micro-tick ONLY for series that have not received a live market feed
  const tickCounterRef = useRef(1);
  useEffect(() => {
    const id = window.setInterval(() => {
      tickCounterRef.current += 1;
      const seed = tickCounterRef.current * 7919;

      setCandlesByKey((prev) => {
        let changed = false;
        const next = { ...prev };
        if (next[activeKey] && !liveKeysRef.current[activeKey]) {
          next[activeKey] = applyLiveTick(next[activeKey], symbol, seed);
          changed = true;
        }
        for (const inst of INSTRUMENTS) {
          const k = `${inst.symbol}:1D`;
          if (k !== activeKey && next[k] && !liveQuotes[inst.symbol]) {
            next[k] = applyLiveTick(next[k], inst.symbol, seed);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 2000);
    return () => window.clearInterval(id);
  }, [activeKey, liveQuotes, symbol]);

  const activeCandles = useMemo(
    () =>
      candlesByKey[activeKey] ??
      generateCandles(symbol, timeframe, 260, Math.floor(Date.now() / 1000)),
    [activeKey, candlesByKey, symbol, timeframe]
  );

  const { quotes, summaries } = useMemo(() => {
    const qMap: Record<string, QuoteSnapshot> = {};
    const sMap: Record<string, TechnicalSummary> = {};

    for (const inst of INSTRUMENTS) {
      const liveQ = liveQuotes[inst.symbol];
      const series =
        inst.symbol === symbol
          ? activeCandles
          : candlesByKey[`${inst.symbol}:1D`] ?? [];
      if (inst.symbol === symbol) {
        const fromSeries = buildQuoteFromCandles(
          inst.symbol,
          series,
          liveQ?.open24h ?? prevCloseByKey[activeKey]
        );
        if (liveQ && liveQ.open24h > 0 && series.length > 0) {
          const latestPrice = series[series.length - 1].close;
          const change = Number((latestPrice - liveQ.open24h).toFixed(inst.decimals));
          const changePercent =
            liveQ.open24h > 0 ? ((latestPrice - liveQ.open24h) / liveQ.open24h) * 100 : 0;
          qMap[inst.symbol] = {
            ...liveQ,
            price: latestPrice,
            change,
            changePercent,
          };
        } else {
          qMap[inst.symbol] = fromSeries;
        }
      } else if (liveQ) {
        qMap[inst.symbol] = liveQ;
      } else {
        qMap[inst.symbol] = buildQuoteFromCandles(inst.symbol, series);
      }
      sMap[inst.symbol] = computeTechnicalSummary(series);
    }
    return { quotes: qMap, summaries: sMap };
  }, [activeCandles, activeKey, candlesByKey, liveQuotes, prevCloseByKey, symbol]);

  useEffect(() => {
    setAlerts((prev) => {
      let changed = false;
      const next = prev.map((al) => {
        if (!al.active) return al;
        const price = quotes[al.symbol]?.price;
        if (price === undefined) return al;
        const hit =
          (al.condition === 'above' && price >= al.targetPrice) ||
          (al.condition === 'below' && price <= al.targetPrice);
        if (hit) {
          changed = true;
          const inst = getInstrument(al.symbol);
          setTriggeredBanner(
            `Alert triggered: ${al.symbol} crossed ${al.condition === 'above' ? 'above' : 'below'} ${formatPrice(al.targetPrice, inst.decimals)}`
          );
          return { ...al, active: false, triggeredAt: Date.now() };
        }
        return al;
      });
      return changed ? next : prev;
    });
  }, [quotes]);

  useEffect(() => {
    if (replayIndex === null || !replayPlaying) return;
    const id = window.setInterval(() => {
      setReplayIndex((prev) => {
        if (prev === null) return null;
        if (prev >= activeCandles.length) {
          setReplayPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 450);
    return () => window.clearInterval(id);
  }, [activeCandles.length, replayIndex, replayPlaying]);

  const instrument = getInstrument(symbol);
  const symbolDrawings = useMemo(
    () => drawings.filter((d) => d.symbol === symbol),
    [drawings, symbol]
  );

  const handleGoogleSignIn = useCallback(async () => {
    setSignInLoading(true);
    setSignInError(null);
    setSignInInfo(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await syncPrivateProfile(cred.user);
      setViewMode('terminal');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setSignInError('Sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setSignInError('Popup was blocked by your browser. Allow popups and try again.');
      } else {
        setSignInError('Could not complete Google Sign-In. Please try again.');
      }
    } finally {
      setSignInLoading(false);
    }
  }, [syncPrivateProfile]);

  const handleEmailSignIn = useCallback(
    async (email: string, password: string) => {
      setSignInLoading(true);
      setSignInError(null);
      setSignInInfo(null);
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        if (cred.user.emailVerified) {
          await syncPrivateProfile(cred.user);
        } else {
          setTriggeredBanner(
            'Signed in. Verify your email inbox to unlock cloud community posts & journal sync.'
          );
        }
        setViewMode('terminal');
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
          setSignInError('Incorrect email or password.');
        } else if (code === 'auth/operation-not-allowed') {
          setSignInError('Email login is not enabled in Firebase Auth yet. Use Continue with Google.');
        } else if (code === 'auth/too-many-requests') {
          setSignInError('Too many failed attempts. Please wait a moment and try again.');
        } else {
          setSignInError('Could not sign in with email. Please try again.');
        }
      } finally {
        setSignInLoading(false);
      }
    },
    [syncPrivateProfile]
  );

  const handleEmailRegister = useCallback(
    async (name: string, email: string, password: string) => {
      setSignInLoading(true);
      setSignInError(null);
      setSignInInfo(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(cred.user, { displayName: name });
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // ignore email verification delivery failure
        }
        setTriggeredBanner(
          'Trader account created! Check your email to verify for cloud posting & sync.'
        );
        setViewMode('terminal');
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'auth/email-already-in-use') {
          setSignInError('An account already exists with this email. Switch to Login.');
        } else if (code === 'auth/weak-password') {
          setSignInError('Password is too weak. Use at least 6 characters.');
        } else if (code === 'auth/operation-not-allowed') {
          setSignInError('Email registration is not enabled in Firebase Auth yet. Use Continue with Google.');
        } else {
          setSignInError('Could not create account. Please check your details and try again.');
        }
      } finally {
        setSignInLoading(false);
      }
    },
    []
  );

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore sign-out errors
    }
  }, []);

  const handleOpenSignIn = useCallback(() => {
    setSignInError(null);
    setSignInInfo(null);
    setViewMode('signin');
  }, []);

  const handleSelectSymbol = useCallback(
    (nextSym: string) => {
      if (searchAddsToWatchlist) {
        setWatchlist((prev) =>
          prev.includes(nextSym) ? prev : [...prev, nextSym]
        );
        setSearchAddsToWatchlist(false);
      }
      setSymbol(nextSym);
      setReplayIndex(null);
      setReplayPlaying(false);
      setVisibleBarsPreset(null);
    },
    [searchAddsToWatchlist]
  );

  const handleToggleIndicator = useCallback((id: IndicatorId) => {
    setActiveIndicators((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleAddDrawing = useCallback((d: DrawingObject) => {
    setDrawings((prev) => [...prev, d]);
  }, []);

  const handleUpdateDrawing = useCallback((updated: DrawingObject) => {
    setDrawings((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
  }, []);

  const handleUndoDrawing = useCallback(() => {
    if (drawingsLocked) return;
    setDrawings((prev) => {
      const idx = [...prev].reverse().findIndex((d) => d.symbol === symbol);
      if (idx === -1) return prev;
      const realIdx = prev.length - 1 - idx;
      return [...prev.slice(0, realIdx), ...prev.slice(realIdx + 1)];
    });
  }, [drawingsLocked, symbol]);

  const handleClearDrawings = useCallback(() => {
    if (drawingsLocked) return;
    setDrawings((prev) => prev.filter((d) => d.symbol !== symbol));
  }, [drawingsLocked, symbol]);

  const handleToggleDrawingVisibility = useCallback((id: string) => {
    setDrawings((prev) =>
      prev.map((d) => (d.id === id ? { ...d, hidden: !d.hidden } : d))
    );
  }, []);

  const handleDeleteDrawing = useCallback(
    (id: string) => {
      if (drawingsLocked) return;
      setDrawings((prev) => prev.filter((d) => d.id !== id));
    },
    [drawingsLocked]
  );

  const handleCreateAlert = useCallback(
    (input: Omit<PriceAlert, 'id' | 'createdAt' | 'active'>) => {
      setAlerts((prev) => [
        {
          ...input,
          id: makeDocId('al'),
          active: true,
          createdAt: Date.now(),
        },
        ...prev,
      ]);
    },
    []
  );

  const handleAddJournalEntry = useCallback(
    async (entry: {
      symbol: string;
      timeframe: Timeframe;
      side: 'buy' | 'sell';
      quantity: number;
      entryPrice: number;
      exitPrice: number;
      pnl: number;
      notes: string;
    }) => {
      const barTime =
        activeCandles[activeCandles.length - 1]?.time ?? Math.floor(Date.now() / 1000);
      const entryId = makeDocId('j');

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/journal/${entryId}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'journal', entryId), {
            ownerId: user.uid,
            symbol: entry.symbol.slice(0, 24),
            timeframe: entry.timeframe,
            side: entry.side,
            quantity: entry.quantity,
            entryPrice: entry.entryPrice,
            exitPrice: entry.exitPrice,
            pnl: entry.pnl,
            notes: entry.notes.slice(0, 800),
            barTime,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          logStructuredFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        setGuestJournal((prev) => [
          {
            id: entryId,
            ownerId: 'guest',
            symbol: entry.symbol,
            timeframe: entry.timeframe,
            side: entry.side,
            quantity: entry.quantity,
            entryPrice: entry.entryPrice,
            exitPrice: entry.exitPrice,
            pnl: entry.pnl,
            notes: entry.notes,
            barTime,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
      }
    },
    [activeCandles, user]
  );

  const handleDeleteJournalEntry = useCallback(
    async (id: string) => {
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/journal/${id}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'journal', id));
        } catch (err) {
          logStructuredFirestoreError(err, OperationType.DELETE, path);
        }
      } else {
        setGuestJournal((prev) => prev.filter((e) => e.id !== id));
      }
    },
    [user]
  );

  // Auto Stop Loss / Take Profit execution against live quotes
  useEffect(() => {
    if (portfolio.positions.length === 0) return;
    const priceMap: Record<string, number> = {};
    for (const [sym, q] of Object.entries(quotes)) {
      priceMap[sym] = q.price;
    }
    const res = checkAndTriggerPositionExits(portfolio, priceMap);
    if (res.triggered.length === 0) return;

    setPortfolio(res.portfolio);
    const first = res.triggered[0];
    const inst = getInstrument(first.position.symbol);
    setTriggeredBanner(
      `${first.reason === 'sl' ? 'Stop Loss' : 'Take Profit'} triggered on ${first.position.symbol} @ ${formatPrice(first.exitPrice, inst.decimals)} (${first.pnl >= 0 ? '+' : ''}$${first.pnl.toFixed(2)})`
    );

    for (const item of res.triggered) {
      void handleAddJournalEntry({
        symbol: item.position.symbol,
        timeframe,
        side: item.position.side,
        quantity: item.position.quantity,
        entryPrice: item.position.entryPrice,
        exitPrice: item.exitPrice,
        pnl: Number(item.pnl.toFixed(2)),
        notes: `Auto ${item.reason === 'sl' ? 'Stop Loss' : 'Take Profit'} triggered`,
      });
    }
  }, [handleAddJournalEntry, portfolio, quotes, timeframe]);

  const handlePlacePaperOrder = useCallback(
    (input: {
      side: 'buy' | 'sell';
      type: 'market' | 'limit';
      quantity: number;
      limitPrice?: number;
      stopLoss?: number;
      takeProfit?: number;
    }): string | null => {
      const marketPrice = quotes[symbol]?.price ?? instrument.basePrice;
      const res = executePaperOrder(portfolio, {
        symbol,
        side: input.side,
        type: input.type,
        quantity: input.quantity,
        limitPrice: input.limitPrice,
        stopLoss: input.stopLoss,
        takeProfit: input.takeProfit,
        currentMarketPrice: marketPrice,
      });
      if (res.error) return res.error;
      setPortfolio(res.portfolio);
      return null;
    },
    [instrument.basePrice, portfolio, quotes, symbol]
  );

  const handleUpdatePositionSlTp = useCallback(
    (positionId: string, stopLoss?: number, takeProfit?: number): string | null => {
      const res = updatePositionSlTp(portfolio, positionId, stopLoss, takeProfit);
      if (res.error) return res.error;
      setPortfolio(res.portfolio);
      return null;
    },
    [portfolio]
  );

  const handleCancelOrder = useCallback((orderId: string) => {
    setPortfolio((prev) => cancelOrderById(prev, orderId));
  }, []);

  const handleResetAccountBalance = useCallback((startingBalance: number) => {
    setAccountSettings((prev) => ({ ...prev, startingBalance }));
    setPortfolio(resetPortfolioWithBalance(startingBalance));
  }, []);

  const handleClosePosition = useCallback(
    (posId: string) => {
      const pos = portfolio.positions.find((p) => p.id === posId);
      if (!pos) return;
      const closePrice = quotes[pos.symbol]?.price ?? pos.entryPrice;
      const pnl =
        (pos.side === 'buy' ? closePrice - pos.entryPrice : pos.entryPrice - closePrice) *
        pos.quantity;
      setPortfolio((prev) => closePaperPosition(prev, posId, closePrice));
      void handleAddJournalEntry({
        symbol: pos.symbol,
        timeframe,
        side: pos.side,
        quantity: pos.quantity,
        entryPrice: pos.entryPrice,
        exitPrice: closePrice,
        pnl: Number(pnl.toFixed(2)),
        notes: 'Closed paper position',
      });
    },
    [handleAddJournalEntry, portfolio.positions, quotes, timeframe]
  );

  const handleFlattenSymbol = useCallback(() => {
    const closePrice = quotes[symbol]?.price ?? instrument.basePrice;
    const symbolOpen = portfolio.positions.filter((p) => p.symbol === symbol);
    setPortfolio((prev) => flattenSymbolPositions(prev, symbol, closePrice));
    for (const pos of symbolOpen) {
      const pnl =
        (pos.side === 'buy' ? closePrice - pos.entryPrice : pos.entryPrice - closePrice) *
        pos.quantity;
      void handleAddJournalEntry({
        symbol: pos.symbol,
        timeframe,
        side: pos.side,
        quantity: pos.quantity,
        entryPrice: pos.entryPrice,
        exitPrice: closePrice,
        pnl: Number(pnl.toFixed(2)),
        notes: 'Flattened via DOM',
      });
    }
  }, [handleAddJournalEntry, instrument.basePrice, portfolio.positions, quotes, symbol, timeframe]);

  const handleCreatePost = useCallback(
    async (draft: {
      symbol: string;
      timeframe: Timeframe;
      bias: PostBias;
      title: string;
      body: string;
      entryPrice: number;
      targetPrice: number;
      stopPrice: number;
    }): Promise<string | null> => {
      if (!user || !user.emailVerified) {
        return 'Please sign in with Google or verify your email to publish a post.';
      }
      const postId = makeDocId('post');
      const path = `communityPosts/${postId}`;
      try {
        await setDoc(doc(db, 'communityPosts', postId), {
          authorId: user.uid,
          authorName: (user.displayName || user.email?.split('@')[0] || 'Trader').slice(0, 80),
          symbol: draft.symbol.slice(0, 24),
          timeframe: draft.timeframe,
          bias: draft.bias,
          title: draft.title.slice(0, 100),
          body: draft.body.slice(0, 1200),
          entryPrice: draft.entryPrice,
          targetPrice: draft.targetPrice,
          stopPrice: draft.stopPrice,
          likesCount: 0,
          commentsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return null;
      } catch (err) {
        logStructuredFirestoreError(err, OperationType.CREATE, path);
        return 'Unable to publish post right now. Please try again.';
      }
    },
    [user]
  );

  const handleDeletePost = useCallback(async (postId: string) => {
    const path = `communityPosts/${postId}`;
    try {
      await deleteDoc(doc(db, 'communityPosts', postId));
    } catch (err) {
      logStructuredFirestoreError(err, OperationType.DELETE, path);
    }
  }, []);

  const handleTogglePostLike = useCallback(
    async (post: CommunityPost) => {
      if (!user || !user.emailVerified) return;
      const postRef = doc(db, 'communityPosts', post.id);
      const likeRef = doc(db, 'communityPosts', post.id, 'likes', user.uid);
      const path = `communityPosts/${post.id}/likes/${user.uid}`;

      try {
        const [postSnap, likeSnap] = await Promise.all([getDoc(postRef), getDoc(likeRef)]);
        if (!postSnap.exists()) return;
        const currentCount = Number(postSnap.data()?.likesCount ?? post.likesCount);
        const alreadyLiked = likeSnap.exists();

        const batch = writeBatch(db);
        if (alreadyLiked) {
          batch.delete(likeRef);
          batch.update(postRef, {
            likesCount: Math.max(0, currentCount - 1),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(likeRef, {
            userId: user.uid,
            createdAt: serverTimestamp(),
          });
          batch.update(postRef, {
            likesCount: currentCount + 1,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        setLikedPostIds((prev) => ({ ...prev, [post.id]: !alreadyLiked }));
      } catch (err) {
        logStructuredFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [user]
  );

  const handleLoadPostComments = useCallback(async (postId: string): Promise<PostComment[]> => {
    const path = `communityPosts/${postId}/comments`;
    try {
      const snap = await getDocs(
        query(collection(db, 'communityPosts', postId, 'comments'), orderBy('createdAt', 'asc'), limit(50))
      );
      return snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          postId: String(d.postId ?? postId),
          authorId: String(d.authorId ?? ''),
          authorName: String(d.authorName ?? 'Trader'),
          text: String(d.text ?? ''),
          createdAtMs: timestampToMs(d.createdAt),
        };
      });
    } catch (err) {
      logStructuredFirestoreError(err, OperationType.LIST, path);
      return [];
    }
  }, []);

  const handleAddPostComment = useCallback(
    async (postId: string, text: string): Promise<string | null> => {
      if (!user || !user.emailVerified) {
        return 'Please sign in with Google or verify your email to comment.';
      }
      const commentId = makeDocId('c');
      const path = `communityPosts/${postId}/comments/${commentId}`;
      try {
        const postRef = doc(db, 'communityPosts', postId);
        const postSnap = await getDoc(postRef);
        if (!postSnap.exists()) return 'Post not found.';
        const currentCommentsCount = Number(postSnap.data()?.commentsCount ?? 0);

        const batch = writeBatch(db);
        batch.set(doc(db, 'communityPosts', postId, 'comments', commentId), {
          postId,
          authorId: user.uid,
          authorName: (user.displayName || user.email?.split('@')[0] || 'Trader').slice(0, 80),
          text: text.slice(0, 500),
          createdAt: serverTimestamp(),
        });
        batch.update(postRef, {
          commentsCount: currentCommentsCount + 1,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        return null;
      } catch (err) {
        logStructuredFirestoreError(err, OperationType.CREATE, path);
        return 'Could not post comment.';
      }
    },
    [user]
  );

  const handleLoadChartSetup = useCallback((nextSym: string, nextTf: Timeframe) => {
    setSymbol(nextSym);
    setTimeframe(nextTf);
    setReplayIndex(null);
    setReplayPlaying(false);
    setVisibleBarsPreset(null);
  }, []);

  const handleReplaySetup = useCallback(
    (nextSym: string, nextTf: Timeframe) => {
      const targetKey = `${nextSym}:${nextTf}`;
      const series = candlesByKey[targetKey] ?? generateCandles(nextSym, nextTf, 260);
      setCandlesByKey((prev) => (prev[targetKey] ? prev : { ...prev, [targetKey]: series }));
      setSymbol(nextSym);
      setTimeframe(nextTf);
      setVisibleBarsPreset(null);
      setReplayIndex(Math.max(40, series.length - 45));
      setReplayPlaying(false);
    },
    [candlesByKey]
  );

  const handleToggleFullView = useCallback(() => {
    setIsFullView((prev) => {
      const next = !prev;
      if (next) setSidebarOpen(false);
      else if (window.innerWidth >= 1024) setSidebarOpen(true);
      return next;
    });
  }, []);

  const handleToggleTabOrClose = useCallback(
    (tab: SidebarTab) => {
      if (sidebarOpen && sidebarTab === tab) {
        setSidebarOpen(false);
      } else {
        setSidebarTab(tab);
        setSidebarOpen(true);
        setIsFullView(false);
      }
    },
    [sidebarOpen, sidebarTab]
  );

  const handleOpenPostComposer = useCallback(() => {
    setPostComposerOpen(true);
    setSidebarTab('community');
    setSidebarOpen(true);
    setIsFullView(false);
  }, []);

  const userDisplayName = user
    ? user.displayName || user.email?.split('@')[0] || 'Trader'
    : null;
  const activeJournalEntries = user && user.emailVerified ? cloudJournal : guestJournal;

  if (viewMode === 'signin') {
    return (
      <SignInPage
        loading={signInLoading}
        error={signInError}
        infoMessage={signInInfo}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailRegister={handleEmailRegister}
        onBackToChart={() => setViewMode('terminal')}
      />
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#131315] text-[#D1D4DC]">
      {!isFullView && (
        <TopToolbar
          instrument={instrument}
          timeframe={timeframe}
          chartType={chartType}
          activeIndicatorCount={activeIndicators.length}
          replayActive={replayIndex !== null}
          isDarkCanvas={isDarkCanvas}
          isFullView={isFullView}
          sidebarOpen={sidebarOpen}
          userDisplayName={userDisplayName}
          onOpenSymbolSearch={() => {
            setSearchAddsToWatchlist(false);
            setSearchModalOpen(true);
          }}
          onOpenAddWatchlist={() => {
            setSearchAddsToWatchlist(true);
            setSearchModalOpen(true);
          }}
          onSelectTimeframe={(tf) => {
            setTimeframe(tf);
            setReplayIndex(null);
            setReplayPlaying(false);
            setVisibleBarsPreset(null);
          }}
          onSelectChartType={setChartType}
          onOpenIndicators={() => setIndicatorsModalOpen(true)}
          onOpenAlerts={() => {
            setSidebarTab('alerts');
            setSidebarOpen(true);
          }}
          onToggleReplay={() => {
            if (replayIndex === null) {
              setReplayIndex(Math.max(40, activeCandles.length - 45));
              setReplayPlaying(false);
            } else {
              setReplayIndex(null);
              setReplayPlaying(false);
            }
          }}
          onOpenScreener={() => setScreenerOpen(true)}
          onExportSnapshot={() => exportChartFnRef.current()}
          onOpenSettings={() => setSettingsModalOpen(true)}
          onToggleCanvasTheme={() => setIsDarkCanvas((d) => !d)}
          onToggleFullView={handleToggleFullView}
          onOpenTrade={() => handleToggleTabOrClose('trade')}
          onOpenPostComposer={handleOpenPostComposer}
          onOpenSignIn={handleOpenSignIn}
          onSignOut={handleSignOut}
        />
      )}

      {triggeredBanner && (
        <div
          role="status"
          className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2 rounded-lg border border-amber-500/40 bg-[#1E222D] text-xs font-medium text-white shadow-xl"
        >
          <BellRing className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{triggeredBanner}</span>
          <button
            type="button"
            onClick={() => setTriggeredBanner(null)}
            aria-label="Dismiss alert notification"
            className="p-0.5 rounded hover:bg-[#2A2E39]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <main className="flex-1 min-h-0 flex overflow-hidden">
        {!isFullView && (
          <DrawingToolbar
            activeTool={activeTool}
            magnetEnabled={magnetEnabled}
            stayInDrawingMode={stayInDrawingMode}
            drawingsLocked={drawingsLocked}
            drawingsHidden={drawingsHidden}
            selectedSticker={selectedSticker}
            drawingCount={symbolDrawings.length}
            onSelectTool={setActiveTool}
            onSelectSticker={setSelectedSticker}
            onToggleMagnet={() => setMagnetEnabled((m) => !m)}
            onToggleStayInDrawing={() => setStayInDrawingMode((s) => !s)}
            onToggleLockDrawings={() => setDrawingsLocked((l) => !l)}
            onToggleHideDrawings={() => setDrawingsHidden((h) => !h)}
            onUndoDrawing={handleUndoDrawing}
            onClearDrawings={handleClearDrawings}
          />
        )}

        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          <TradingChart
            instrument={instrument}
            timeframe={timeframe}
            candles={activeCandles}
            chartType={chartType}
            scaleMode={scaleMode}
            activeIndicators={activeIndicators}
            activeTool={activeTool}
            selectedSticker={selectedSticker}
            magnetEnabled={magnetEnabled}
            stayInDrawingMode={stayInDrawingMode}
            drawingsLocked={drawingsLocked}
            drawingsHidden={drawingsHidden}
            drawings={drawings}
            alerts={alerts}
            positions={portfolio.positions}
            isDarkCanvas={isDarkCanvas}
            candleColors={candleColors}
            isFullView={isFullView}
            autoScaleNonce={autoScaleNonce}
            visibleBarsPreset={visibleBarsPreset}
            replayIndex={replayIndex}
            replayPlaying={replayPlaying}
            onReplayTogglePlay={() => setReplayPlaying((p) => !p)}
            onReplayStep={() =>
              setReplayIndex((prev) =>
                prev === null ? null : Math.min(activeCandles.length, prev + 1)
              )
            }
            onReplayReset={() => {
              setReplayPlaying(false);
              setReplayIndex(Math.max(40, activeCandles.length - 45));
            }}
            onReplayExit={() => {
              setReplayPlaying(false);
              setReplayIndex(null);
            }}
            onAddDrawing={handleAddDrawing}
            onUpdateDrawing={handleUpdateDrawing}
            onSelectCrosshair={() => setActiveTool('crosshair')}
            onRegisterExport={(fn) => {
              exportChartFnRef.current = fn;
            }}
            onToggleFullView={handleToggleFullView}
            onQuickTradeSide={(side) => {
              setTradeSideDraft(side);
              setSidebarTab('trade');
              setSidebarOpen(true);
              setIsFullView(false);
            }}
          />

          <BottomBar
            scaleMode={scaleMode}
            onChangeScaleMode={setScaleMode}
            onSelectRangePreset={(bars) => {
              setVisibleBarsPreset(bars);
              setAutoScaleNonce((n) => n + 1);
            }}
            onResetAutoScale={() => {
              setVisibleBarsPreset(null);
              setAutoScaleNonce((n) => n + 1);
            }}
          />
        </div>

        {!isFullView && (
          <RightSidebar
            open={sidebarOpen}
            activeTab={sidebarTab}
            currentSymbol={symbol}
            currentTimeframe={timeframe}
            instrument={instrument}
            watchlist={watchlist}
            quotes={quotes}
            technicalSummary={summaries[symbol]}
            alerts={alerts}
            portfolio={portfolio}
            tradeSideDraft={tradeSideDraft}
            isSignedIn={Boolean(user && user.emailVerified)}
            currentUid={user?.uid ?? null}
            posts={posts}
            postsLoading={postsLoading}
            postsError={postsError}
            likedPostIds={likedPostIds}
            postComposerOpen={postComposerOpen}
            journalEntries={activeJournalEntries}
            activeIndicators={activeIndicators}
            drawings={drawings}
            drawingsLocked={drawingsLocked}
            sidebarWidth={sidebarWidth}
            accountSettings={accountSettings}
            onChangeSidebarWidth={setSidebarWidth}
            onOpenAccountSettings={() => setSettingsModalOpen(true)}
            onSetPostComposerOpen={setPostComposerOpen}
            onOpenSignIn={handleOpenSignIn}
            onCreatePost={handleCreatePost}
            onDeletePost={handleDeletePost}
            onTogglePostLike={handleTogglePostLike}
            onLoadPostComments={handleLoadPostComments}
            onAddPostComment={handleAddPostComment}
            onLoadChartSetup={handleLoadChartSetup}
            onAddJournalEntry={handleAddJournalEntry}
            onDeleteJournalEntry={handleDeleteJournalEntry}
            onReplaySetup={handleReplaySetup}
            onToggleIndicator={handleToggleIndicator}
            onToggleDrawingVisibility={handleToggleDrawingVisibility}
            onDeleteDrawing={handleDeleteDrawing}
            onToggleLockDrawings={() => setDrawingsLocked((l) => !l)}
            onClearDrawings={handleClearDrawings}
            onToggleTabOrClose={handleToggleTabOrClose}
            onSelectSymbol={handleSelectSymbol}
            onRemoveFromWatchlist={(sym) =>
              setWatchlist((prev) => prev.filter((item) => item !== sym))
            }
            onOpenAddSymbol={() => {
              setSearchAddsToWatchlist(true);
              setSearchModalOpen(true);
            }}
            onCreateAlert={handleCreateAlert}
            onDeleteAlert={(id) =>
              setAlerts((prev) => prev.filter((a) => a.id !== id))
            }
            onPlacePaperOrder={handlePlacePaperOrder}
            onUpdatePositionSlTp={handleUpdatePositionSlTp}
            onCancelOrder={handleCancelOrder}
            onFlattenSymbol={handleFlattenSymbol}
            onCancelWorkingOrders={() =>
              setPortfolio((prev) => cancelWorkingOrders(prev, symbol))
            }
            onReverseSymbol={() =>
              setPortfolio((prev) =>
                reverseSymbolPositions(
                  prev,
                  symbol,
                  quotes[symbol]?.price ?? instrument.basePrice
                )
              )
            }
            onClosePosition={handleClosePosition}
            onResetPortfolio={() =>
              handleResetAccountBalance(accountSettings.startingBalance)
            }
            onCloseDrawer={() => setSidebarOpen(false)}
            onOpenScreener={() => setScreenerOpen(true)}
            onToggleFullView={handleToggleFullView}
          />
        )}
      </main>

      <SymbolSearchModal
        open={searchModalOpen}
        currentSymbol={symbol}
        quotes={quotes}
        onClose={() => {
          setSearchModalOpen(false);
          setSearchAddsToWatchlist(false);
        }}
        onSelectSymbol={handleSelectSymbol}
      />

      <IndicatorsModal
        open={indicatorsModalOpen}
        activeIndicators={activeIndicators}
        onToggleIndicator={handleToggleIndicator}
        onClose={() => setIndicatorsModalOpen(false)}
      />

      <MarketsScreenerModal
        open={screenerOpen}
        currentSymbol={symbol}
        quotes={quotes}
        summaries={summaries}
        onClose={() => setScreenerOpen(false)}
        onSelectSymbol={handleSelectSymbol}
      />

      <ChartSettingsModal
        open={settingsModalOpen}
        isDarkCanvas={isDarkCanvas}
        candleColors={candleColors}
        accountSettings={accountSettings}
        userDisplayName={userDisplayName}
        userEmail={user?.email ?? null}
        onChangeCandleColors={setCandleColors}
        onChangeAccountSettings={setAccountSettings}
        onResetAccountBalance={handleResetAccountBalance}
        onResetSidebarWidth={() => setSidebarWidth(DEFAULT_SIDEBAR_WIDTH)}
        onOpenSignIn={() => {
          setSettingsModalOpen(false);
          handleOpenSignIn();
        }}
        onSignOut={handleSignOut}
        onToggleCanvasTheme={() => setIsDarkCanvas((d) => !d)}
        onResetDefaults={() => setCandleColors(DEFAULT_CANDLE_COLORS)}
        onClose={() => setSettingsModalOpen(false)}
      />
    </div>
  );
}
