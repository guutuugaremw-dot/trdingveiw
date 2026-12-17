import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { closeMongo, connectMongo, getMongoStatus } from './mongo';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type Timeframe = '1m' | '5m' | '15m' | '1H' | '4H' | '1D' | '1W';

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface QuoteSnapshot {
  symbol: string;
  price: number;
  open24h: number;
  high24h: number;
  low24h: number;
  change: number;
  changePercent: number;
  volume24h: number;
  sparkline: number[];
}

interface SymbolFeedConfig {
  yahoo: string;
  binance?: string;
  kraken?: string;
  decimals: number;
}

const SYMBOL_FEEDS: Record<string, SymbolFeedConfig> = {
  // Major & Exness Crypto CFDs (real-time tier-1 Binance / spot USD feeds)
  BTCUSD: { yahoo: 'BTC-USD', binance: 'BTCUSDT', decimals: 2 },
  ETHUSD: { yahoo: 'ETH-USD', binance: 'ETHUSDT', decimals: 2 },
  BNBUSD: { yahoo: 'BNB-USD', binance: 'BNBUSDT', decimals: 2 },
  SOLUSD: { yahoo: 'SOL-USD', binance: 'SOLUSDT', decimals: 2 },
  XRPUSD: { yahoo: 'XRP-USD', binance: 'XRPUSDT', decimals: 4 },
  ADAUSD: { yahoo: 'ADA-USD', binance: 'ADAUSDT', decimals: 4 },
  DOGEUSD: { yahoo: 'DOGE-USD', binance: 'DOGEUSDT', decimals: 5 },
  LTCUSD: { yahoo: 'LTC-USD', binance: 'LTCUSDT', decimals: 2 },
  BCHUSD: { yahoo: 'BCH-USD', binance: 'BCHUSDT', decimals: 2 },
  AVAXUSD: { yahoo: 'AVAX-USD', binance: 'AVAXUSDT', decimals: 3 },
  DOTUSD: { yahoo: 'DOT-USD', binance: 'DOTUSDT', decimals: 4 },
  LINKUSD: { yahoo: 'LINK-USD', binance: 'LINKUSDT', decimals: 3 },
  TRXUSD: { yahoo: 'TRX-USD', binance: 'TRXUSDT', decimals: 4 },
  TONUSD: { yahoo: 'TON11419-USD', binance: 'TONUSDT', decimals: 3 },
  SHIBUSD: { yahoo: 'SHIB-USD', binance: 'SHIBUSDT', decimals: 8 },
  UNIUSD: { yahoo: 'UNI7083-USD', binance: 'UNIUSDT', decimals: 3 },
  NEARUSD: { yahoo: 'NEAR-USD', binance: 'NEARUSDT', decimals: 3 },
  SUIUSD: { yahoo: 'SUI20947-USD', binance: 'SUIUSDT', decimals: 4 },
  PEPEUSD: { yahoo: 'PEPE24478-USD', binance: 'PEPEUSDT', decimals: 8 },
  XLMUSD: { yahoo: 'XLM-USD', binance: 'XLMUSDT', decimals: 4 },
  ATOMUSD: { yahoo: 'ATOM-USD', binance: 'ATOMUSDT', decimals: 3 },
  ETCUSD: { yahoo: 'ETC-USD', binance: 'ETCUSDT', decimals: 2 },
  FILUSD: { yahoo: 'FIL-USD', binance: 'FILUSDT', decimals: 4 },
  ICPUSD: { yahoo: 'ICP-USD', binance: 'ICPUSDT', decimals: 3 },
  APTUSD: { yahoo: 'APT21794-USD', binance: 'APTUSDT', decimals: 4 },
  ARBUSD: { yahoo: 'ARB11841-USD', binance: 'ARBUSDT', decimals: 4 },
  OPUSD: { yahoo: 'OP-USD', binance: 'OPUSDT', decimals: 4 },
  AAVEUSD: { yahoo: 'AAVE-USD', binance: 'AAVEUSDT', decimals: 2 },
  HBARUSD: { yahoo: 'HBAR-USD', binance: 'HBARUSDT', decimals: 5 },
  ALGOUSD: { yahoo: 'ALGO-USD', binance: 'ALGOUSDT', decimals: 4 },
  INJUSD: { yahoo: 'INJ-USD', binance: 'INJUSDT', decimals: 3 },
  POLUSD: { yahoo: 'POL28321-USD', binance: 'POLUSDT', decimals: 5 },

  // Equities, Indices, Forex & Spot Gold
  NVDA: { yahoo: 'NVDA', decimals: 2 },
  AAPL: { yahoo: 'AAPL', decimals: 2 },
  TSLA: { yahoo: 'TSLA', decimals: 2 },
  MSFT: { yahoo: 'MSFT', decimals: 2 },
  AMZN: { yahoo: 'AMZN', decimals: 2 },
  META: { yahoo: 'META', decimals: 2 },
  SPX: { yahoo: '^GSPC', decimals: 2 },
  NDX: { yahoo: '^NDX', decimals: 2 },
  EURUSD: { yahoo: 'EURUSD=X', kraken: 'EURUSD', decimals: 5 },
  GBPUSD: { yahoo: 'GBPUSD=X', kraken: 'GBPUSD', decimals: 5 },
  USDJPY: { yahoo: 'USDJPY=X', decimals: 3 },
  XAUUSD: { yahoo: 'XAUT-USD', binance: 'PAXGUSDT', kraken: 'XAUTUSD', decimals: 2 },
};

const VALID_TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1H', '4H', '1D', '1W'];

const BINANCE_INTERVALS: Record<Timeframe, string> = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '1H': '1h',
  '4H': '4h',
  '1D': '1d',
  '1W': '1w',
};

const YAHOO_PARAMS: Record<Timeframe, { interval: string; range: string }> = {
  '1m': { interval: '1m', range: '5d' },
  '5m': { interval: '5m', range: '5d' },
  '15m': { interval: '15m', range: '1mo' },
  '1H': { interval: '60m', range: '1mo' },
  '4H': { interval: '60m', range: '3mo' },
  '1D': { interval: '1d', range: '1y' },
  '1W': { interval: '1wk', range: '5y' },
};

function roundDecimals(val: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const candlesCache = new Map<string, CacheEntry<{ candles: Candle[]; prevClose?: number }>>();
const quotesCache = new Map<string, CacheEntry<Record<string, QuoteSnapshot>>>();

async function fetchWithTimeout(url: string, timeoutMs = 6000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ChartVista/1.0)',
        Accept: 'application/json',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchBinanceCandles(
  pair: string,
  timeframe: Timeframe,
  decimals: number,
  limit = 260
): Promise<{ candles: Candle[]; prevClose?: number } | null> {
  try {
    const interval = BINANCE_INTERVALS[timeframe];
    const url = `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(pair)}&interval=${encodeURIComponent(interval)}&limit=${limit}`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const rows = (await res.json()) as unknown[][];
    if (!Array.isArray(rows) || rows.length === 0) return null;

    const candles: Candle[] = [];
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 6) continue;
      const openTimeMs = Number(row[0]);
      const open = roundDecimals(Number(row[1]), decimals);
      const high = roundDecimals(Number(row[2]), decimals);
      const low = roundDecimals(Number(row[3]), decimals);
      const close = roundDecimals(Number(row[4]), decimals);
      const volume = Math.max(1, Math.round(Number(row[5]) || 1));
      if (
        !Number.isFinite(openTimeMs) ||
        !Number.isFinite(open) ||
        !Number.isFinite(high) ||
        !Number.isFinite(low) ||
        !Number.isFinite(close) ||
        close <= 0
      ) {
        continue;
      }
      candles.push({
        time: Math.floor(openTimeMs / 1000),
        open,
        high: Math.max(high, open, close),
        low: Math.min(low, open, close),
        close,
        volume,
      });
    }

    if (candles.length === 0) return null;
    return { candles };
  } catch {
    return null;
  }
}

const KRAKEN_INTERVALS: Record<Timeframe, number> = {
  '1m': 1,
  '5m': 5,
  '15m': 15,
  '1H': 60,
  '4H': 240,
  '1D': 1440,
  '1W': 10080,
};

async function fetchKrakenCandles(
  pair: string,
  timeframe: Timeframe,
  decimals: number,
  limit = 260
): Promise<{ candles: Candle[]; prevClose?: number } | null> {
  try {
    const interval = KRAKEN_INTERVALS[timeframe];
    const url = `https://api.kraken.com/0/public/OHLC?pair=${encodeURIComponent(pair)}&interval=${interval}`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      error?: string[];
      result?: Record<string, unknown>;
    };
    if (!payload.result || (payload.error && payload.error.length > 0)) return null;
    const seriesKey = Object.keys(payload.result).find((k) => k !== 'last');
    if (!seriesKey) return null;
    const rows = payload.result[seriesKey];
    if (!Array.isArray(rows) || rows.length === 0) return null;

    const candles: Candle[] = [];
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 7) continue;
      const time = Number(row[0]);
      const open = roundDecimals(Number(row[1]), decimals);
      const high = roundDecimals(Number(row[2]), decimals);
      const low = roundDecimals(Number(row[3]), decimals);
      const close = roundDecimals(Number(row[4]), decimals);
      const volume = Math.max(0, Math.round(Number(row[6]) || 0));
      if (
        !Number.isFinite(time) ||
        !Number.isFinite(open) ||
        !Number.isFinite(high) ||
        !Number.isFinite(low) ||
        !Number.isFinite(close) ||
        close <= 0
      ) {
        continue;
      }
      candles.push({
        time,
        open,
        high: Math.max(high, open, close),
        low: Math.min(low, open, close),
        close,
        volume,
      });
    }
    if (candles.length === 0) return null;
    return { candles: candles.slice(-limit) };
  } catch {
    return null;
  }
}

function aggregateFourHourCandles(hourly: Candle[], decimals: number): Candle[] {
  const buckets = new Map<number, Candle>();
  const bucketSec = 14400;
  for (const bar of hourly) {
    const bucketTime = Math.floor(bar.time / bucketSec) * bucketSec;
    const existing = buckets.get(bucketTime);
    if (!existing) {
      buckets.set(bucketTime, {
        time: bucketTime,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        volume: bar.volume,
      });
    } else {
      existing.high = roundDecimals(Math.max(existing.high, bar.high), decimals);
      existing.low = roundDecimals(Math.min(existing.low, bar.low), decimals);
      existing.close = bar.close;
      existing.volume += bar.volume;
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        regularMarketTime?: number;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
  };
}

async function fetchYahooCandles(
  yahooSymbol: string,
  timeframe: Timeframe,
  decimals: number,
  limit = 260
): Promise<{ candles: Candle[]; prevClose?: number } | null> {
  try {
    const params = YAHOO_PARAMS[timeframe];
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=${params.interval}&range=${params.range}&includePrePost=true`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const payload = (await res.json()) as YahooChartResponse;
    const result = payload.chart?.result?.[0];
    if (!result || !Array.isArray(result.timestamp)) return null;

    const quote = result.indicators?.quote?.[0];
    if (!quote) return null;

    const timestamps = result.timestamp;
    const opens = quote.open ?? [];
    const highs = quote.high ?? [];
    const lows = quote.low ?? [];
    const closes = quote.close ?? [];
    const volumes = quote.volume ?? [];

    let candles: Candle[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const t = timestamps[i];
      const o = opens[i];
      const h = highs[i];
      const l = lows[i];
      const c = closes[i];
      const v = volumes[i];
      if (
        typeof t !== 'number' ||
        typeof o !== 'number' ||
        typeof h !== 'number' ||
        typeof l !== 'number' ||
        typeof c !== 'number' ||
        !Number.isFinite(c) ||
        c <= 0
      ) {
        continue;
      }

      const open = roundDecimals(o, decimals);
      const close = roundDecimals(c, decimals);
      const high = roundDecimals(Math.max(h, open, close), decimals);
      const low = roundDecimals(Math.min(l, open, close), decimals);
      const volume =
        typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0;

      if (candles.length > 0) {
        const prev = candles[candles.length - 1];
        if (t <= prev.time) continue;
        // Merge trailing live-tick stub if it falls inside the same timeframe bucket
        const bucketSec =
          timeframe === '1m'
            ? 60
            : timeframe === '5m'
              ? 300
              : timeframe === '15m'
                ? 900
                : timeframe === '1H'
                  ? 3600
                  : timeframe === '4H'
                    ? 14400
                    : timeframe === '1D'
                      ? 86400
                      : 604800;
        if (Math.floor(t / bucketSec) === Math.floor(prev.time / bucketSec)) {
          prev.high = roundDecimals(Math.max(prev.high, high), decimals);
          prev.low = roundDecimals(Math.min(prev.low, low), decimals);
          prev.close = close;
          prev.volume += volume;
          continue;
        }
      }

      candles.push({ time: t, open, high, low, close, volume });
    }

    if (candles.length === 0) return null;

    if (timeframe === '4H') {
      candles = aggregateFourHourCandles(candles, decimals);
    }

    const regularPrice = result.meta?.regularMarketPrice;
    if (typeof regularPrice === 'number' && Number.isFinite(regularPrice) && regularPrice > 0) {
      const last = candles[candles.length - 1];
      const roundedLive = roundDecimals(regularPrice, decimals);
      last.close = roundedLive;
      last.high = Math.max(last.high, roundedLive);
      last.low = Math.min(last.low, roundedLive);
    }

    const sliced = candles.slice(-limit);
    const prevCloseRaw = result.meta?.chartPreviousClose ?? result.meta?.previousClose;
    const prevClose =
      typeof prevCloseRaw === 'number' && Number.isFinite(prevCloseRaw) && prevCloseRaw > 0
        ? roundDecimals(prevCloseRaw, decimals)
        : undefined;

    return { candles: sliced, prevClose };
  } catch {
    return null;
  }
}

async function getLiveCandles(
  symbol: string,
  timeframe: Timeframe,
  limit = 260
): Promise<{ candles: Candle[]; prevClose?: number } | null> {
  const cfg = SYMBOL_FEEDS[symbol];
  if (!cfg) return null;

  const cacheKey = `${symbol}:${timeframe}`;
  const now = Date.now();
  const cached = candlesCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  let data: { candles: Candle[]; prevClose?: number } | null = null;
  if (cfg.binance) {
    data = await fetchBinanceCandles(cfg.binance, timeframe, cfg.decimals, limit);
  }
  if (!data && cfg.kraken) {
    data = await fetchKrakenCandles(cfg.kraken, timeframe, cfg.decimals, limit);
  }
  if (!data) {
    data = await fetchYahooCandles(cfg.yahoo, timeframe, cfg.decimals, limit);
  }

  if (data) {
    candlesCache.set(cacheKey, {
      expiresAt: now + 1800,
      data,
    });
  }
  return data;
}

interface BinanceTicker24hr {
  symbol: string;
  lastPrice: string;
  openPrice: string;
  highPrice: string;
  lowPrice: string;
  priceChange: string;
  priceChangePercent: string;
  volume: string;
}

async function fetchBinanceBatchQuotes(
  cryptoSymbols: string[]
): Promise<Record<string, QuoteSnapshot>> {
  const out: Record<string, QuoteSnapshot> = {};
  if (cryptoSymbols.length === 0) return out;

  const pairToSym = new Map<string, { sym: string; decimals: number }>();
  const pairs: string[] = [];
  for (const sym of cryptoSymbols) {
    const cfg = SYMBOL_FEEDS[sym];
    if (cfg?.binance) {
      pairToSym.set(cfg.binance, { sym, decimals: cfg.decimals });
      pairs.push(cfg.binance);
    }
  }
  if (pairs.length === 0) return out;

  try {
    const url = `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(pairs))}`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return out;
    const rows = (await res.json()) as BinanceTicker24hr[];
    if (!Array.isArray(rows)) return out;

    for (const row of rows) {
      const meta = pairToSym.get(row.symbol);
      if (!meta) continue;
      const price = roundDecimals(Number(row.lastPrice), meta.decimals);
      const open24h = roundDecimals(Number(row.openPrice), meta.decimals);
      const high24h = roundDecimals(Number(row.highPrice), meta.decimals);
      const low24h = roundDecimals(Number(row.lowPrice), meta.decimals);
      const change = roundDecimals(Number(row.priceChange), meta.decimals);
      const changePercent = Number(row.priceChangePercent) || 0;
      const volume24h = Math.max(1, Math.round(Number(row.volume) || 1));

      if (!Number.isFinite(price) || price <= 0) continue;
      const mid = roundDecimals((open24h + price) / 2, meta.decimals);

      out[meta.sym] = {
        symbol: meta.sym,
        price,
        open24h,
        high24h,
        low24h,
        change,
        changePercent,
        volume24h,
        sparkline: [open24h, low24h, mid, high24h, price],
      };
    }
  } catch {
    // fallback handled individually if needed
  }
  return out;
}

interface KrakenTickerEntry {
  c?: [string, string];
  v?: [string, string];
  l?: [string, string];
  h?: [string, string];
  o?: string;
}

async function fetchKrakenBatchQuotes(
  krakenSymbols: string[]
): Promise<Record<string, QuoteSnapshot>> {
  const out: Record<string, QuoteSnapshot> = {};
  if (krakenSymbols.length === 0) return out;

  const pairs = krakenSymbols
    .map((sym) => SYMBOL_FEEDS[sym]?.kraken)
    .filter((p): p is string => Boolean(p));
  if (pairs.length === 0) return out;

  try {
    const url = `https://api.kraken.com/0/public/Ticker?pair=${encodeURIComponent(pairs.join(','))}`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return out;
    const payload = (await res.json()) as {
      error?: string[];
      result?: Record<string, KrakenTickerEntry>;
    };
    if (!payload.result || (payload.error && payload.error.length > 0)) return out;

    const resultEntries = Object.entries(payload.result);
    for (const sym of krakenSymbols) {
      const cfg = SYMBOL_FEEDS[sym];
      if (!cfg?.kraken) continue;
      // Kraken prefixes Z/X (e.g., EURUSD -> ZEURZUSD, GBPUSD -> ZGBPZUSD)
      const entry = resultEntries.find(
        ([k]) =>
          k === cfg.kraken ||
          k.replace(/^[XZ]/, '').replace(/Z(?=[A-Z]{3}$)/, '') === cfg.kraken
      )?.[1];
      if (!entry) continue;
      const price = roundDecimals(Number(entry.c?.[0] ?? 0), cfg.decimals);
      const open24h = roundDecimals(Number(entry.o ?? price), cfg.decimals);
      const high24h = roundDecimals(Number(entry.h?.[1] ?? price), cfg.decimals);
      const low24h = roundDecimals(Number(entry.l?.[1] ?? price), cfg.decimals);
      const volume24h = Math.max(0, Math.round(Number(entry.v?.[1] ?? 0)));
      if (!Number.isFinite(price) || price <= 0) continue;

      const change = roundDecimals(price - open24h, cfg.decimals);
      const changePercent = open24h > 0 ? ((price - open24h) / open24h) * 100 : 0;
      const mid = roundDecimals((open24h + price) / 2, cfg.decimals);

      out[sym] = {
        symbol: sym,
        price,
        open24h,
        high24h,
        low24h,
        change,
        changePercent,
        volume24h,
        sparkline: [open24h, low24h, mid, high24h, price],
      };
    }
  } catch {
    // fallback handled below
  }
  return out;
}

async function getLiveQuotes(symbols: string[]): Promise<Record<string, QuoteSnapshot>> {
  const validSymbols = symbols.filter((s) => s in SYMBOL_FEEDS);
  const key = validSymbols.slice().sort().join(',');
  const now = Date.now();
  const cached = quotesCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const binanceSymbols = validSymbols.filter((s) => Boolean(SYMBOL_FEEDS[s].binance));
  const krakenOnlySymbols = validSymbols.filter(
    (s) => !SYMBOL_FEEDS[s].binance && Boolean(SYMBOL_FEEDS[s].kraken)
  );
  const yahooOnlySymbols = validSymbols.filter(
    (s) => !SYMBOL_FEEDS[s].binance && !SYMBOL_FEEDS[s].kraken
  );

  const [binanceQuotes, krakenQuotes] = await Promise.all([
    fetchBinanceBatchQuotes(binanceSymbols),
    fetchKrakenBatchQuotes(krakenOnlySymbols),
  ]);

  const out: Record<string, QuoteSnapshot> = { ...binanceQuotes, ...krakenQuotes };

  const missingForYahoo = [
    ...yahooOnlySymbols,
    ...krakenOnlySymbols.filter((s) => !out[s]),
  ];

  await Promise.all(
    missingForYahoo.map(async (sym) => {
      const cfg = SYMBOL_FEEDS[sym];
      const res = await getLiveCandles(sym, '1D', 30);
      if (!res || res.candles.length === 0) return;

      const candles = res.candles;
      const latest = candles[candles.length - 1];
      const prev = candles.length >= 2 ? candles[candles.length - 2] : latest;
      const refClose = prev.close;
      const change = roundDecimals(latest.close - refClose, cfg.decimals);
      const changePercent = refClose > 0 ? ((latest.close - refClose) / refClose) * 100 : 0;

      out[sym] = {
        symbol: sym,
        price: latest.close,
        open24h: latest.open,
        high24h: latest.high,
        low24h: latest.low,
        change,
        changePercent,
        volume24h: latest.volume,
        sparkline: candles.slice(-24).map((c) => c.close),
      };
    })
  );

  if (Object.keys(out).length > 0) {
    quotesCache.set(key, {
      expiresAt: now + 5000,
      data: out,
    });
  }
  return out;
}

async function startServer() {
  await connectMongo();

  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      mongo: getMongoStatus(),
    });
  });

  app.get('/api/market/candles', async (req, res) => {
    const symbol = String(req.query.symbol ?? 'XAUUSD').toUpperCase();
    const timeframeRaw = String(req.query.timeframe ?? '5m');
    const timeframe = VALID_TIMEFRAMES.includes(timeframeRaw as Timeframe)
      ? (timeframeRaw as Timeframe)
      : '5m';
    const limit = Math.min(350, Math.max(50, Number(req.query.limit) || 260));

    if (!(symbol in SYMBOL_FEEDS)) {
      res.status(400).json({ error: 'Unsupported symbol' });
      return;
    }

    const data = await getLiveCandles(symbol, timeframe, limit);
    if (!data) {
      res.status(502).json({ error: 'Market feed temporarily unavailable' });
      return;
    }

    res.json({
      source: 'live',
      symbol,
      timeframe,
      prevClose: data.prevClose ?? null,
      candles: data.candles,
    });
  });

  app.get('/api/market/quotes', async (req, res) => {
    const raw = String(req.query.symbols ?? Object.keys(SYMBOL_FEEDS).join(','));
    const requested = raw
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s in SYMBOL_FEEDS)
      .slice(0, 60);

    const quotes = await getLiveQuotes(requested);
    res.json({ source: 'live', quotes });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`ChartVista server running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = async () => {
    await closeMongo();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
