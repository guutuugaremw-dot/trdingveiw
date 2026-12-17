import {
  Candle,
  IndicatorDefinition,
  TechnicalRating,
  TechnicalSummary,
} from '../types/market';

export const INDICATOR_CATALOG: IndicatorDefinition[] = [
  {
    id: 'sma20',
    name: 'Simple Moving Average (20)',
    shortName: 'SMA 20',
    category: 'Overlay',
    description: '20-period arithmetic mean price trend line',
    color: '#2962FF',
  },
  {
    id: 'ema50',
    name: 'Exponential Moving Average (50)',
    shortName: 'EMA 50',
    category: 'Overlay',
    description: '50-period weighted medium-term trend average',
    color: '#FF9800',
  },
  {
    id: 'ema200',
    name: 'Exponential Moving Average (200)',
    shortName: 'EMA 200',
    category: 'Overlay',
    description: '200-period institutional long-term trend baseline',
    color: '#AB47BC',
  },
  {
    id: 'bb20',
    name: 'Bollinger Bands (20, 2)',
    shortName: 'BB (20, 2)',
    category: 'Overlay',
    description: '20-period SMA with ±2 standard deviation volatility envelope',
    color: '#00BCD4',
  },
  {
    id: 'vwap',
    name: 'Volume Weighted Average Price',
    shortName: 'VWAP',
    category: 'Overlay',
    description: 'Rolling cumulative volume-weighted benchmark price',
    color: '#E91E63',
  },
  {
    id: 'rsi14',
    name: 'Relative Strength Index (14)',
    shortName: 'RSI 14',
    category: 'Oscillator',
    description: '14-period momentum oscillator (70 overbought / 30 oversold)',
    color: '#7E57C2',
  },
  {
    id: 'macd',
    name: 'MACD (12, 26, 9)',
    shortName: 'MACD',
    category: 'Oscillator',
    description: 'Moving average convergence divergence with signal & histogram',
    color: '#2962FF',
  },
];

export function calcSMA(candles: Candle[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(candles.length).fill(null);
  if (period <= 0 || candles.length < period) return result;

  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) {
      sum -= candles[i - period].close;
    }
    if (i >= period - 1) {
      result[i] = sum / period;
    }
  }
  return result;
}

export function calcEMA(candles: Candle[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(candles.length).fill(null);
  if (period <= 0 || candles.length < period) return result;

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += candles[i].close;
  }
  let ema = sum / period;
  result[period - 1] = ema;

  const k = 2 / (period + 1);
  for (let i = period; i < candles.length; i++) {
    ema = candles[i].close * k + ema * (1 - k);
    result[i] = ema;
  }
  return result;
}

export interface BollingerBandPoint {
  upper: number | null;
  middle: number | null;
  lower: number | null;
}

export function calcBollingerBands(
  candles: Candle[],
  period = 20,
  mult = 2
): BollingerBandPoint[] {
  const sma = calcSMA(candles, period);
  return candles.map((_, idx) => {
    const mid = sma[idx];
    if (mid === null || idx < period - 1) {
      return { upper: null, middle: null, lower: null };
    }
    let variance = 0;
    for (let j = idx - period + 1; j <= idx; j++) {
      const diff = candles[j].close - mid;
      variance += diff * diff;
    }
    const std = Math.sqrt(variance / period);
    return {
      upper: mid + mult * std,
      middle: mid,
      lower: mid - mult * std,
    };
  });
}

export function calcVWAP(candles: Candle[]): (number | null)[] {
  const result: (number | null)[] = new Array(candles.length).fill(null);
  let cumPV = 0;
  let cumVol = 0;
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const typical = (c.high + c.low + c.close) / 3;
    cumPV += typical * c.volume;
    cumVol += c.volume;
    result[i] = cumVol > 0 ? cumPV / cumVol : c.close;
  }
  return result;
}

export function calcRSI(candles: Candle[], period = 14): (number | null)[] {
  const result: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length <= period) return result;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const change = candles[i].close - candles[i - 1].close;
    if (change > 0) avgGain += change;
    else avgLoss += Math.abs(change);
  }
  avgGain /= period;
  avgLoss /= period;

  const firstRS = avgLoss === 0 ? 100 : avgGain / avgLoss;
  result[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + firstRS);

  for (let i = period + 1; i < candles.length; i++) {
    const change = candles[i].close - candles[i - 1].close;
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? Math.abs(change) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    if (avgLoss === 0) {
      result[i] = 100;
    } else {
      const rs = avgGain / avgLoss;
      result[i] = 100 - 100 / (1 + rs);
    }
  }
  return result;
}

export interface MacdPoint {
  macd: number | null;
  signal: number | null;
  histogram: number | null;
}

export function calcMACD(
  candles: Candle[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MacdPoint[] {
  const fast = calcEMA(candles, fastPeriod);
  const slow = calcEMA(candles, slowPeriod);
  const macdLine: (number | null)[] = candles.map((_, i) =>
    fast[i] !== null && slow[i] !== null ? fast[i]! - slow[i]! : null
  );

  const validIndices: number[] = [];
  for (let i = 0; i < macdLine.length; i++) {
    if (macdLine[i] !== null) validIndices.push(i);
  }

  const signalLine: (number | null)[] = new Array(candles.length).fill(null);
  if (validIndices.length >= signalPeriod) {
    let sum = 0;
    for (let j = 0; j < signalPeriod; j++) {
      sum += macdLine[validIndices[j]]!;
    }
    let sig = sum / signalPeriod;
    signalLine[validIndices[signalPeriod - 1]] = sig;
    const k = 2 / (signalPeriod + 1);
    for (let j = signalPeriod; j < validIndices.length; j++) {
      const idx = validIndices[j];
      sig = macdLine[idx]! * k + sig * (1 - k);
      signalLine[idx] = sig;
    }
  }

  return candles.map((_, i) => {
    const m = macdLine[i];
    const s = signalLine[i];
    return {
      macd: m,
      signal: s,
      histogram: m !== null && s !== null ? m - s : null,
    };
  });
}

export function computeTechnicalSummary(candles: Candle[]): TechnicalSummary {
  if (candles.length < 30) {
    return {
      rating: 'Neutral',
      score: 0,
      buyCount: 0,
      neutralCount: 4,
      sellCount: 0,
      rsiValue: null,
      macdHistogram: null,
      sma20Signal: 'Neutral',
      ema50Signal: 'Neutral',
    };
  }

  const latestClose = candles[candles.length - 1].close;
  const sma20 = calcSMA(candles, 20);
  const ema50 = calcEMA(candles, 50);
  const ema200 = calcEMA(candles, 200);
  const rsi = calcRSI(candles, 14);
  const macd = calcMACD(candles);

  const lastSma20 = sma20[sma20.length - 1];
  const lastEma50 = ema50[ema50.length - 1];
  const lastEma200 = ema200[ema200.length - 1];
  const lastRsi = rsi[rsi.length - 1];
  const lastMacd = macd[macd.length - 1];

  let buyCount = 0;
  let sellCount = 0;
  let neutralCount = 0;

  const tally = (signal: 'Buy' | 'Sell' | 'Neutral') => {
    if (signal === 'Buy') buyCount++;
    else if (signal === 'Sell') sellCount++;
    else neutralCount++;
  };

  const sma20Signal: 'Buy' | 'Sell' | 'Neutral' =
    lastSma20 === null
      ? 'Neutral'
      : latestClose > lastSma20 * 1.001
        ? 'Buy'
        : latestClose < lastSma20 * 0.999
          ? 'Sell'
          : 'Neutral';
  tally(sma20Signal);

  const ema50Signal: 'Buy' | 'Sell' | 'Neutral' =
    lastEma50 === null
      ? 'Neutral'
      : latestClose > lastEma50 * 1.001
        ? 'Buy'
        : latestClose < lastEma50 * 0.999
          ? 'Sell'
          : 'Neutral';
  tally(ema50Signal);

  const ema200Signal: 'Buy' | 'Sell' | 'Neutral' =
    lastEma200 === null
      ? 'Neutral'
      : latestClose > lastEma200
        ? 'Buy'
        : 'Sell';
  tally(ema200Signal);

  const rsiSignal: 'Buy' | 'Sell' | 'Neutral' =
    lastRsi === null
      ? 'Neutral'
      : lastRsi < 38
        ? 'Buy'
        : lastRsi > 62
          ? 'Sell'
          : 'Neutral';
  tally(rsiSignal);

  const macdSignal: 'Buy' | 'Sell' | 'Neutral' =
    lastMacd.histogram === null
      ? 'Neutral'
      : lastMacd.histogram > 0
        ? 'Buy'
        : lastMacd.histogram < 0
          ? 'Sell'
          : 'Neutral';
  tally(macdSignal);

  const total = buyCount + sellCount + neutralCount;
  const score = total > 0 ? (buyCount - sellCount) / total : 0;

  let rating: TechnicalRating = 'Neutral';
  if (score >= 0.55) rating = 'Strong Buy';
  else if (score >= 0.2) rating = 'Buy';
  else if (score <= -0.55) rating = 'Strong Sell';
  else if (score <= -0.2) rating = 'Sell';

  return {
    rating,
    score,
    buyCount,
    neutralCount,
    sellCount,
    rsiValue: lastRsi,
    macdHistogram: lastMacd.histogram,
    sma20Signal,
    ema50Signal,
  };
}
