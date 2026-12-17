import {
  Candle,
  Instrument,
  QuoteSnapshot,
  Timeframe,
} from '../types/market';

export const INSTRUMENTS: Instrument[] = [
  {
    symbol: 'BTCUSD',
    name: 'Bitcoin / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 43768.49,
    volatility: 0.0185,
    drift: 0.0006,
    decimals: 2,
    volumeBase: 28400,
    marketCapLabel: '$860.4B',
    sector: 'Digital Assets',
  },
  {
    symbol: 'ETHUSD',
    name: 'Ethereum / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 2310.5,
    volatility: 0.021,
    drift: 0.0005,
    decimals: 2,
    volumeBase: 192000,
    marketCapLabel: '$278.2B',
    sector: 'Smart Contracts',
  },
  {
    symbol: 'SOLUSD',
    name: 'Solana / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 142.8,
    volatility: 0.028,
    drift: 0.0008,
    decimals: 2,
    volumeBase: 1850000,
    marketCapLabel: '$68.5B',
    sector: 'Layer 1',
  },
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    exchange: 'NASDAQ',
    category: 'Stocks',
    basePrice: 119.22,
    volatility: 0.017,
    drift: 0.0007,
    decimals: 2,
    volumeBase: 42500000,
    marketCapLabel: '$2.92T',
    sector: 'Semiconductors',
  },
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    exchange: 'NASDAQ',
    category: 'Stocks',
    basePrice: 248.12,
    volatility: 0.0105,
    drift: 0.0004,
    decimals: 2,
    volumeBase: 36200000,
    marketCapLabel: '$3.75T',
    sector: 'Consumer Tech',
  },
  {
    symbol: 'TSLA',
    name: 'Tesla, Inc.',
    exchange: 'NASDAQ',
    category: 'Stocks',
    basePrice: 418.6,
    volatility: 0.024,
    drift: 0.0006,
    decimals: 2,
    volumeBase: 64100000,
    marketCapLabel: '$1.34T',
    sector: 'Automotive & AI',
  },
  {
    symbol: 'MSFT',
    name: 'Microsoft Corporation',
    exchange: 'NASDAQ',
    category: 'Stocks',
    basePrice: 452.3,
    volatility: 0.01,
    drift: 0.00035,
    decimals: 2,
    volumeBase: 19400000,
    marketCapLabel: '$3.36T',
    sector: 'Enterprise Cloud',
  },
  {
    symbol: 'AMZN',
    name: 'Amazon.com, Inc.',
    exchange: 'NASDAQ',
    category: 'Stocks',
    basePrice: 229.45,
    volatility: 0.013,
    drift: 0.0004,
    decimals: 2,
    volumeBase: 31800000,
    marketCapLabel: '$2.41T',
    sector: 'Cloud & Commerce',
  },
  {
    symbol: 'META',
    name: 'Meta Platforms, Inc.',
    exchange: 'NASDAQ',
    category: 'Stocks',
    basePrice: 621.8,
    volatility: 0.015,
    drift: 0.0005,
    decimals: 2,
    volumeBase: 14100000,
    marketCapLabel: '$1.57T',
    sector: 'Interactive Media',
  },
  {
    symbol: 'SPX',
    name: 'S&P 500 Index',
    exchange: 'SP',
    category: 'Indices',
    basePrice: 6893.46,
    volatility: 0.0068,
    drift: 0.00025,
    decimals: 2,
    volumeBase: 2400000000,
    marketCapLabel: 'US 500',
    sector: 'Broad Market',
  },
  {
    symbol: 'NDX',
    name: 'Nasdaq 100 Index',
    exchange: 'NASDAQ',
    category: 'Indices',
    basePrice: 25728.48,
    volatility: 0.0088,
    drift: 0.00032,
    decimals: 2,
    volumeBase: 1850000000,
    marketCapLabel: 'US Tech 100',
    sector: 'Technology',
  },
  {
    symbol: 'EURUSD',
    name: 'Euro / U.S. Dollar',
    exchange: 'FX SPOT',
    category: 'Forex',
    basePrice: 1.0677,
    volatility: 0.0036,
    drift: -0.00005,
    decimals: 5,
    volumeBase: 1450000,
    marketCapLabel: 'Major FX',
    sector: 'G10 Currency',
  },
  {
    symbol: 'GBPUSD',
    name: 'British Pound / U.S. Dollar',
    exchange: 'FX SPOT',
    category: 'Forex',
    basePrice: 1.2772,
    volatility: 0.0041,
    drift: 0.00003,
    decimals: 5,
    volumeBase: 980000,
    marketCapLabel: 'Major FX',
    sector: 'G10 Currency',
  },
  {
    symbol: 'USDJPY',
    name: 'U.S. Dollar / Japanese Yen',
    exchange: 'FX SPOT',
    category: 'Forex',
    basePrice: 162.125,
    volatility: 0.0045,
    drift: 0.00008,
    decimals: 3,
    volumeBase: 1290000,
    marketCapLabel: 'Major FX',
    sector: 'G10 Currency',
  },
  {
    symbol: 'XAUUSD',
    name: 'Gold Spot / U.S. Dollar',
    exchange: 'SPOT',
    category: 'Commodities',
    basePrice: 3664.42,
    volatility: 0.0072,
    drift: 0.00028,
    decimals: 2,
    volumeBase: 310000,
    marketCapLabel: 'Precious Metal',
    sector: 'Commodities',
  },
  {
    symbol: 'XRPUSD',
    name: 'XRP / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.7325,
    volatility: 0.032,
    drift: 0.0009,
    decimals: 4,
    volumeBase: 89000000,
    marketCapLabel: '$41.4B',
    sector: 'Payments',
  },
  {
    symbol: 'BNBUSD',
    name: 'BNB / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 426.46,
    volatility: 0.02,
    drift: 0.0005,
    decimals: 2,
    volumeBase: 410000,
    marketCapLabel: '$62.1B',
    sector: 'Exchange Token',
  },
  {
    symbol: 'ADAUSD',
    name: 'Cardano / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.1197,
    volatility: 0.031,
    drift: 0.0004,
    decimals: 4,
    volumeBase: 95000000,
    marketCapLabel: '$4.2B',
    sector: 'Layer 1',
  },
  {
    symbol: 'DOGEUSD',
    name: 'Dogecoin / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.0437,
    volatility: 0.038,
    drift: 0.0006,
    decimals: 5,
    volumeBase: 640000000,
    marketCapLabel: '$6.4B',
    sector: 'Meme & Payments',
  },
  {
    symbol: 'LTCUSD',
    name: 'Litecoin / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 40.99,
    volatility: 0.025,
    drift: 0.0003,
    decimals: 2,
    volumeBase: 680000,
    marketCapLabel: '$3.1B',
    sector: 'Payments',
  },
  {
    symbol: 'BCHUSD',
    name: 'Bitcoin Cash / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 178.3,
    volatility: 0.029,
    drift: 0.0003,
    decimals: 2,
    volumeBase: 160000,
    marketCapLabel: '$3.5B',
    sector: 'Payments',
  },
  {
    symbol: 'AVAXUSD',
    name: 'Avalanche / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 5.607,
    volatility: 0.033,
    drift: 0.0005,
    decimals: 3,
    volumeBase: 3200000,
    marketCapLabel: '$2.3B',
    sector: 'Layer 1',
  },
  {
    symbol: 'DOTUSD',
    name: 'Polkadot / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.538,
    volatility: 0.03,
    drift: 0.0003,
    decimals: 4,
    volumeBase: 9100000,
    marketCapLabel: '$810M',
    sector: 'Interoperability',
  },
  {
    symbol: 'LINKUSD',
    name: 'Chainlink / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 6.932,
    volatility: 0.031,
    drift: 0.0005,
    decimals: 3,
    volumeBase: 4100000,
    marketCapLabel: '$4.3B',
    sector: 'Oracles',
  },
  {
    symbol: 'TRXUSD',
    name: 'TRON / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.2813,
    volatility: 0.022,
    drift: 0.0004,
    decimals: 4,
    volumeBase: 240000000,
    marketCapLabel: '$24.3B',
    sector: 'Layer 1',
  },
  {
    symbol: 'TONUSD',
    name: 'Toncoin / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 1.6,
    volatility: 0.032,
    drift: 0.0005,
    decimals: 3,
    volumeBase: 7200000,
    marketCapLabel: '$4.0B',
    sector: 'Layer 1',
  },
  {
    symbol: 'SHIBUSD',
    name: 'Shiba Inu / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.00000311,
    volatility: 0.042,
    drift: 0.0004,
    decimals: 8,
    volumeBase: 180000000000,
    marketCapLabel: '$1.8B',
    sector: 'Meme & Ecosystem',
  },
  {
    symbol: 'UNIUSD',
    name: 'Uniswap / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 3.791,
    volatility: 0.032,
    drift: 0.0004,
    decimals: 3,
    volumeBase: 3100000,
    marketCapLabel: '$2.3B',
    sector: 'DeFi',
  },
  {
    symbol: 'NEARUSD',
    name: 'NEAR Protocol / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 2.197,
    volatility: 0.035,
    drift: 0.0005,
    decimals: 3,
    volumeBase: 11000000,
    marketCapLabel: '$2.6B',
    sector: 'AI & Layer 1',
  },
  {
    symbol: 'SUIUSD',
    name: 'Sui / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.5222,
    volatility: 0.039,
    drift: 0.0006,
    decimals: 4,
    volumeBase: 38000000,
    marketCapLabel: '$1.5B',
    sector: 'Layer 1',
  },
  {
    symbol: 'PEPEUSD',
    name: 'Pepe / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.0000036,
    volatility: 0.048,
    drift: 0.0005,
    decimals: 8,
    volumeBase: 420000000000,
    marketCapLabel: '$1.5B',
    sector: 'Meme',
  },
  {
    symbol: 'XLMUSD',
    name: 'Stellar / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.115,
    volatility: 0.029,
    drift: 0.0003,
    decimals: 4,
    volumeBase: 42000000,
    marketCapLabel: '$3.5B',
    sector: 'Payments',
  },
  {
    symbol: 'ATOMUSD',
    name: 'Cosmos / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.911,
    volatility: 0.032,
    drift: 0.0003,
    decimals: 3,
    volumeBase: 4900000,
    marketCapLabel: '$360M',
    sector: 'Interoperability',
  },
  {
    symbol: 'ETCUSD',
    name: 'Ethereum Classic / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 4.49,
    volatility: 0.028,
    drift: 0.0003,
    decimals: 2,
    volumeBase: 1400000,
    marketCapLabel: '$670M',
    sector: 'Layer 1',
  },
  {
    symbol: 'FILUSD',
    name: 'Filecoin / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.3875,
    volatility: 0.035,
    drift: 0.0003,
    decimals: 4,
    volumeBase: 8400000,
    marketCapLabel: '$235M',
    sector: 'Storage',
  },
  {
    symbol: 'ICPUSD',
    name: 'Internet Computer / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 1.379,
    volatility: 0.034,
    drift: 0.0004,
    decimals: 3,
    volumeBase: 3100000,
    marketCapLabel: '$650M',
    sector: 'Compute',
  },
  {
    symbol: 'APTUSD',
    name: 'Aptos / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.3161,
    volatility: 0.036,
    drift: 0.0004,
    decimals: 4,
    volumeBase: 7100000,
    marketCapLabel: '$185M',
    sector: 'Layer 1',
  },
  {
    symbol: 'ARBUSD',
    name: 'Arbitrum / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.0996,
    volatility: 0.036,
    drift: 0.0004,
    decimals: 4,
    volumeBase: 28000000,
    marketCapLabel: '$410M',
    sector: 'Layer 2',
  },
  {
    symbol: 'OPUSD',
    name: 'Optimism / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.0624,
    volatility: 0.036,
    drift: 0.0004,
    decimals: 4,
    volumeBase: 19000000,
    marketCapLabel: '$110M',
    sector: 'Layer 2',
  },
  {
    symbol: 'AAVEUSD',
    name: 'Aave / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 85.12,
    volatility: 0.031,
    drift: 0.0005,
    decimals: 2,
    volumeBase: 290000,
    marketCapLabel: '$1.3B',
    sector: 'DeFi Lending',
  },
  {
    symbol: 'HBARUSD',
    name: 'Hedera / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.04458,
    volatility: 0.033,
    drift: 0.0004,
    decimals: 5,
    volumeBase: 84000000,
    marketCapLabel: '$1.7B',
    sector: 'Enterprise DLT',
  },
  {
    symbol: 'ALGOUSD',
    name: 'Algorand / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.0925,
    volatility: 0.032,
    drift: 0.0003,
    decimals: 4,
    volumeBase: 32000000,
    marketCapLabel: '$780M',
    sector: 'Layer 1',
  },
  {
    symbol: 'INJUSD',
    name: 'Injective / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 4.769,
    volatility: 0.038,
    drift: 0.0005,
    decimals: 3,
    volumeBase: 1900000,
    marketCapLabel: '$470M',
    sector: 'DeFi & L1',
  },
  {
    symbol: 'POLUSD',
    name: 'Polygon (MATIC/POL) / U.S. Dollar',
    exchange: 'BINANCE',
    category: 'Crypto',
    basePrice: 0.05771,
    volatility: 0.034,
    drift: 0.0003,
    decimals: 5,
    volumeBase: 41000000,
    marketCapLabel: '$580M',
    sector: 'Layer 2',
  },
];

export const DEFAULT_WATCHLIST = [
  'BTCUSD',
  'ETHUSD',
  'SOLUSD',
  'BNBUSD',
  'XRPUSD',
  'DOGEUSD',
  'NVDA',
  'SPX',
  'EURUSD',
  'XAUUSD',
];

export const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1H': 3600,
  '4H': 14400,
  '1D': 86400,
  '1W': 604800,
};

export const TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1H', '4H', '1D', '1W'];

// Deterministic Mulberry32 PRNG
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getInstrument(symbol: string): Instrument {
  return INSTRUMENTS.find((i) => i.symbol === symbol) ?? INSTRUMENTS[0];
}

export function roundToDecimals(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function formatPrice(value: number, decimals: number): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCompactVolume(vol: number): string {
  if (!Number.isFinite(vol)) return '0';
  if (vol >= 1_000_000_000) return `${(vol / 1_000_000_000).toFixed(2)}B`;
  if (vol >= 1_000_000) return `${(vol / 1_000_000).toFixed(2)}M`;
  if (vol >= 1_000) return `${(vol / 1_000).toFixed(1)}K`;
  return vol.toFixed(0);
}

/**
 * Generates deterministic, realistic OHLCV candlestick history for a given symbol & timeframe.
 * Anchors the final candle close near instrument.basePrice while preserving realistic swings,
 * market regimes, and volume expansion on high-range bars.
 */
export function generateCandles(
  symbol: string,
  timeframe: Timeframe,
  count = 260,
  anchorEndTimeSec = 1797400000 // Deterministic reference timestamp (~Dec 2026)
): Candle[] {
  const inst = getInstrument(symbol);
  const stepSec = TIMEFRAME_SECONDS[timeframe];
  const seed = hashString(`${inst.symbol}:${timeframe}`);
  const rng = createSeededRng(seed);

  // Scale volatility smoothly by sqrt(timeframe / 1D)
  const tfScale = Math.sqrt(stepSec / 86400);
  const barVol = Math.max(0.0012, inst.volatility * Math.min(1.6, Math.max(0.18, tfScale)));

  const alignedEnd = Math.floor(anchorEndTimeSec / stepSec) * stepSec;
  const startTime = alignedEnd - (count - 1) * stepSec;

  // Build normalized log-price path using multi-regime trends & volatility clustering (no artificial sine wave)
  const rawCloses: number[] = new Array(count);
  let logPrice = 0;
  let regimeBias = 0;
  let regimeVolScale = 1;
  let nextRegimeSwitch = 0;
  let momentum = 0;

  for (let i = 0; i < count; i++) {
    if (i >= nextRegimeSwitch) {
      const regimeLen = 14 + Math.floor(rng() * 32);
      nextRegimeSwitch = i + regimeLen;
      const roll = rng();
      if (roll < 0.28) {
        // Bullish expansion leg
        regimeBias = barVol * (0.28 + rng() * 0.45);
        regimeVolScale = 0.9 + rng() * 0.55;
      } else if (roll < 0.56) {
        // Bearish pullback / distribution leg
        regimeBias = -barVol * (0.25 + rng() * 0.45);
        regimeVolScale = 0.95 + rng() * 0.65;
      } else {
        // Tight consolidation / range
        regimeBias = (rng() - 0.5) * barVol * 0.12;
        regimeVolScale = 0.55 + rng() * 0.45;
      }
    }

    const shock = (rng() + rng() + rng() - 1.5) * barVol * 0.95 * regimeVolScale;
    momentum = momentum * 0.35 + shock * 0.22;
    logPrice += inst.drift * tfScale + regimeBias + momentum + shock;
    rawCloses[i] = Math.exp(logPrice);
  }

  const endFactor = inst.basePrice / rawCloses[count - 1];
  const candles: Candle[] = [];

  for (let i = 0; i < count; i++) {
    const close = roundToDecimals(rawCloses[i] * endFactor, inst.decimals);
    const prevClose =
      i === 0
        ? roundToDecimals(close * (1 - (rng() - 0.5) * barVol * 0.4), inst.decimals)
        : candles[i - 1].close;

    // Slight overnight/session gap on Stocks & Indices
    const hasGap = inst.category === 'Stocks' || inst.category === 'Indices';
    const gapPct = hasGap && rng() > 0.72 ? (rng() - 0.5) * barVol * 0.45 : 0;
    const open = roundToDecimals(
      Math.max(1e-9, prevClose * (1 + gapPct)),
      inst.decimals
    );

    const bodyHigh = Math.max(open, close);
    const bodyLow = Math.min(open, close);
    const upperWick = bodyHigh * (0.08 + rng() * 0.75) * barVol;
    const lowerWick = bodyLow * (0.08 + rng() * 0.75) * barVol;

    const high = roundToDecimals(bodyHigh + upperWick, inst.decimals);
    const low = roundToDecimals(Math.max(1e-9, bodyLow - lowerWick), inst.decimals);

    const rangeRatio = Math.abs(close - open) / Math.max(1e-9, close * barVol);
    const volMultiplier = 0.65 + rng() * 0.8 + Math.min(2.2, rangeRatio * 0.65);
    const volume = Math.round(inst.volumeBase * Math.max(0.15, tfScale) * volMultiplier);

    candles.push({
      time: startTime + i * stepSec,
      open,
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      close,
      volume,
    });
  }

  return candles;
}

/**
 * Advances the last candle by one live market micro-tick (pure function).
 */
export function applyLiveTick(
  candles: Candle[],
  symbol: string,
  tickSeed: number
): Candle[] {
  if (candles.length === 0) return candles;
  const inst = getInstrument(symbol);
  const rng = createSeededRng(tickSeed ^ hashString(symbol));
  const last = candles[candles.length - 1];

  const microPct = (rng() - 0.495) * inst.volatility * 0.18;
  const nextClose = roundToDecimals(
    Math.max(1e-9, last.close * (1 + microPct)),
    inst.decimals
  );

  const updated: Candle = {
    ...last,
    close: nextClose,
    high: Math.max(last.high, nextClose),
    low: Math.min(last.low, nextClose),
    volume: last.volume + Math.round(inst.volumeBase * 0.004 * (0.3 + rng())),
  };

  return [...candles.slice(0, -1), updated];
}

export function buildQuoteFromCandles(
  symbol: string,
  candles: Candle[],
  sessionPrevClose?: number
): QuoteSnapshot {
  const inst = getInstrument(symbol);
  if (candles.length === 0) {
    return {
      symbol,
      price: inst.basePrice,
      open24h: inst.basePrice,
      high24h: inst.basePrice,
      low24h: inst.basePrice,
      change: 0,
      changePercent: 0,
      volume24h: inst.volumeBase,
      sparkline: [inst.basePrice],
    };
  }

  const recent = candles.slice(-24);
  const latest = candles[candles.length - 1];
  const refCandle = candles.length >= 2 ? candles[candles.length - 2] : latest;
  const refPrice =
    typeof sessionPrevClose === 'number' && sessionPrevClose > 0
      ? sessionPrevClose
      : refCandle.close;
  const open24h = recent[0].open;
  const high24h = Math.max(...recent.map((c) => c.high));
  const low24h = Math.min(...recent.map((c) => c.low));
  const change = roundToDecimals(latest.close - refPrice, inst.decimals);
  const changePercent =
    refPrice !== 0 ? ((latest.close - refPrice) / refPrice) * 100 : 0;
  const volume24h = recent.reduce((acc, c) => acc + c.volume, 0);

  return {
    symbol,
    price: latest.close,
    open24h,
    high24h,
    low24h,
    change,
    changePercent,
    volume24h,
    sparkline: recent.map((c) => c.close),
  };
}

export async function fetchLiveCandles(
  symbol: string,
  timeframe: Timeframe,
  limit = 260
): Promise<{ candles: Candle[]; prevClose?: number } | null> {
  try {
    const res = await fetch(
      `/api/market/candles?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}&limit=${limit}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candles?: Candle[];
      prevClose?: number | null;
    };
    if (!Array.isArray(data.candles) || data.candles.length === 0) return null;
    return {
      candles: data.candles,
      prevClose: typeof data.prevClose === 'number' ? data.prevClose : undefined,
    };
  } catch {
    return null;
  }
}

export async function fetchLiveQuotes(
  symbols: string[]
): Promise<Record<string, QuoteSnapshot> | null> {
  try {
    const res = await fetch(
      `/api/market/quotes?symbols=${encodeURIComponent(symbols.join(','))}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      quotes?: Record<string, QuoteSnapshot>;
    };
    return data.quotes ?? null;
  } catch {
    return null;
  }
}
