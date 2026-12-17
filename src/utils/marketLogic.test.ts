import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLiveTick,
  buildQuoteFromCandles,
  generateCandles,
  INSTRUMENTS,
} from './marketData';
import {
  calcBollingerBands,
  calcEMA,
  calcMACD,
  calcRSI,
  calcSMA,
  computeTechnicalSummary,
} from './indicators';
import {
  buildDomLadder,
  calculatePortfolioEquity,
  closePaperPosition,
  executePaperOrder,
  flattenSymbolPositions,
  INITIAL_PAPER_PORTFOLIO,
  reverseSymbolPositions,
} from './paperTrading';
import {
  applyLongShortHandleDrag,
  computeLongShortMetrics,
  hitTestLongShort,
} from './chartDrawings';
import { DrawingObject } from '../types/market';
import {
  calculateJournalStats,
  calculatePositionSize,
  validatePostDraft,
} from './workspaceTools';

test('computeLongShortMetrics computes exact 2:1 R:R stop and target percentages', () => {
  const longM = computeLongShortMetrics(3600, 3660);
  assert.equal(longM.isLong, true);
  assert.equal(longM.stopPrice, 3570);
  assert.equal(longM.rrRatio, 2);
  assert.ok(Math.abs(longM.rewardPct - (60 / 3600) * 100) < 1e-9);
  assert.ok(Math.abs(longM.riskPct - (30 / 3600) * 100) < 1e-9);

  const shortM = computeLongShortMetrics(3600, 3540);
  assert.equal(shortM.isLong, false);
  assert.equal(shortM.stopPrice, 3630);
  assert.equal(shortM.rrRatio, 2);

  const customM = computeLongShortMetrics(3600, 3690, 3570);
  assert.equal(customM.isLong, true);
  assert.equal(customM.stopPrice, 3570);
  assert.equal(customM.riskAbs, 30);
  assert.equal(customM.rewardAbs, 90);
  assert.equal(customM.rrRatio, 3);
});

test('hitTestLongShort and applyLongShortHandleDrag resize width, target, stop, and entry accurately', () => {
  const drawing: DrawingObject = {
    id: 'ls_1',
    symbol: 'XAUUSD',
    tool: 'longshort',
    p1: { time: 1000, price: 3600 },
    p2: { time: 2000, price: 3660 },
    color: '#2962FF',
  };
  const timeToX = (t: number) => (t - 1000) * 0.2 + 100; // 100..300
  const priceToY = (p: number) => 400 - (p - 3550) * 2; // 3600 -> 300, 3660 -> 180, 3570 -> 360

  assert.equal(hitTestLongShort(drawing, 300, 300, timeToX, priceToY), 'width');
  assert.equal(hitTestLongShort(drawing, 100, 180, timeToX, priceToY), 'target');
  assert.equal(hitTestLongShort(drawing, 100, 360, timeToX, priceToY), 'stop');
  assert.equal(hitTestLongShort(drawing, 100, 300, timeToX, priceToY), 'entry');
  assert.equal(hitTestLongShort(drawing, 200, 240, timeToX, priceToY), 'move');
  assert.equal(hitTestLongShort(drawing, 20, 20, timeToX, priceToY), null);

  const widened = applyLongShortHandleDrag(drawing, 'width', 600, 0);
  assert.equal(widened.p1.time, 1000);
  assert.equal(widened.p2?.time, 2600);
  assert.equal(widened.p2?.price, 3660);

  const tightStop = applyLongShortHandleDrag(drawing, 'stop', 0, 15);
  assert.equal(tightStop.stopPrice, 3585);
  assert.equal(tightStop.p2?.price, 3660);

  const higherTarget = applyLongShortHandleDrag(tightStop, 'target', 0, 30);
  assert.equal(higherTarget.p2?.price, 3690);
  assert.equal(higherTarget.stopPrice, 3585);

  const shifted = applyLongShortHandleDrag(tightStop, 'entry', 300, 20);
  assert.equal(shifted.p1.time, 1300);
  assert.equal(shifted.p2?.time, 2300);
  assert.equal(shifted.p1.price, 3620);
  assert.equal(shifted.p2?.price, 3680);
  assert.equal(shifted.stopPrice, 3605);
});

test('generateCandles is deterministic and preserves valid OHLCV invariants', () => {
  const c1 = generateCandles('BTCUSD', '1D', 120);
  const c2 = generateCandles('BTCUSD', '1D', 120);

  assert.equal(c1.length, 120);
  assert.deepEqual(c1, c2);

  for (let i = 0; i < c1.length; i++) {
    const bar = c1[i];
    assert.ok(bar.high >= Math.max(bar.open, bar.close), 'high must be >= body');
    assert.ok(bar.low <= Math.min(bar.open, bar.close), 'low must be <= body');
    assert.ok(bar.volume > 0, 'volume must be positive');
    if (i > 0) {
      assert.ok(bar.time > c1[i - 1].time, 'timestamps strictly increasing');
    }
  }
});

test('all catalog instruments generate valid quotes', () => {
  for (const inst of INSTRUMENTS) {
    const candles = generateCandles(inst.symbol, '1H', 60);
    const quote = buildQuoteFromCandles(inst.symbol, candles);
    assert.equal(quote.symbol, inst.symbol);
    assert.ok(quote.price > 0);
    assert.ok(quote.high24h >= quote.low24h);
    assert.equal(quote.sparkline.length, 24);
  }
});

test('applyLiveTick updates last candle without mutating previous bars', () => {
  const candles = generateCandles('ETHUSD', '15m', 40);
  const next = applyLiveTick(candles, 'ETHUSD', 9991);
  assert.equal(next.length, candles.length);
  assert.deepEqual(next[0], candles[0]);
  const last = next[next.length - 1];
  assert.ok(last.high >= Math.max(last.open, last.close));
  assert.ok(last.low <= Math.min(last.open, last.close));
  assert.ok(last.volume >= candles[candles.length - 1].volume);
});

test('SMA, EMA, Bollinger Bands, RSI, and MACD produce mathematically consistent outputs', () => {
  const candles = generateCandles('NVDA', '1D', 220);
  const sma20 = calcSMA(candles, 20);
  const ema50 = calcEMA(candles, 50);
  const bb = calcBollingerBands(candles, 20, 2);
  const rsi = calcRSI(candles, 14);
  const macd = calcMACD(candles);

  assert.equal(sma20[18], null);
  assert.ok(typeof sma20[19] === 'number');
  assert.equal(ema50[48], null);
  assert.ok(typeof ema50[49] === 'number');

  const lastBB = bb[bb.length - 1];
  assert.ok(lastBB.upper! > lastBB.middle! && lastBB.middle! > lastBB.lower!);

  for (const r of rsi) {
    if (r !== null) {
      assert.ok(r >= 0 && r <= 100, `RSI out of [0, 100]: ${r}`);
    }
  }

  const lastMacd = macd[macd.length - 1];
  assert.ok(lastMacd.macd !== null && lastMacd.signal !== null && lastMacd.histogram !== null);
  assert.ok(
    Math.abs(lastMacd.histogram! - (lastMacd.macd! - lastMacd.signal!)) < 1e-9
  );
});

test('computeTechnicalSummary returns bounded counts and rating', () => {
  const candles = generateCandles('AAPL', '4H', 240);
  const summary = computeTechnicalSummary(candles);
  assert.equal(summary.buyCount + summary.neutralCount + summary.sellCount, 5);
  assert.ok(summary.score >= -1 && summary.score <= 1);
  assert.ok(
    ['Strong Sell', 'Sell', 'Neutral', 'Buy', 'Strong Buy'].includes(summary.rating)
  );
});

test('paper trading validates orders, tracks unrealized P&L, and closes positions accurately', () => {
  const bad = executePaperOrder(INITIAL_PAPER_PORTFOLIO, {
    symbol: 'AAPL',
    side: 'buy',
    type: 'market',
    quantity: 0,
    currentMarketPrice: 200,
  });
  assert.ok(bad.error);

  const filled = executePaperOrder(INITIAL_PAPER_PORTFOLIO, {
    symbol: 'AAPL',
    side: 'buy',
    type: 'market',
    quantity: 10,
    currentMarketPrice: 200,
  }, 1000);
  assert.equal(filled.error, undefined);
  assert.equal(filled.portfolio.cashBalance, 98_000);
  assert.equal(filled.portfolio.positions.length, 1);

  const equityCheck = calculatePortfolioEquity(filled.portfolio, { AAPL: 215 });
  assert.equal(equityCheck.unrealizedPnl, 150);
  assert.equal(equityCheck.equity, 100_150);

  const closed = closePaperPosition(
    filled.portfolio,
    filled.portfolio.positions[0].id,
    215
  );
  assert.equal(closed.positions.length, 0);
  assert.equal(closed.cashBalance, 100_150);
  assert.equal(closed.realizedPnl, 150);
});

test('flatten, reverse, and DOM ladder behave accurately', () => {
  const bought = executePaperOrder(INITIAL_PAPER_PORTFOLIO, {
    symbol: 'XAUUSD',
    side: 'buy',
    type: 'market',
    quantity: 2,
    currentMarketPrice: 2650,
  }, 1000).portfolio;

  const reversed = reverseSymbolPositions(bought, 'XAUUSD', 2660, 2000);
  assert.equal(reversed.positions.length, 1);
  assert.equal(reversed.positions[0].side, 'sell');
  assert.equal(reversed.positions[0].quantity, 2);
  assert.equal(reversed.realizedPnl, 20);

  const flattened = flattenSymbolPositions(reversed, 'XAUUSD', 2655);
  assert.equal(flattened.positions.length, 0);
  assert.equal(flattened.realizedPnl, 30);

  const dom = buildDomLadder(2664.8, 2, 8);
  assert.equal(dom.length, 17);
  assert.ok(dom[0].price > dom[dom.length - 1].price);
  assert.ok(dom[0].askSize !== null && dom[0].bidSize === null);
  assert.ok(dom[dom.length - 1].bidSize !== null && dom[dom.length - 1].askSize === null);
});

test('calculatePositionSize computes accurate risk, lots, units, and 2R target', () => {
  const longSize = calculatePositionSize({
    accountBalance: 10_000,
    riskPercent: 1,
    entryPrice: 3650,
    stopPrice: 3640,
    contractSize: 100,
  });
  assert.equal(longSize.valid, true);
  assert.equal(longSize.riskAmount, 100);
  assert.equal(longSize.stopDistance, 10);
  assert.equal(longSize.units, 10);
  assert.equal(longSize.lots, 0.1);
  assert.equal(longSize.targetAt2R, 3670);

  const invalid = calculatePositionSize({
    accountBalance: 10_000,
    riskPercent: 1,
    entryPrice: 3650,
    stopPrice: 3650,
    contractSize: 100,
  });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.lots, 0);
});

test('calculateJournalStats computes win rate, net P&L, and profit factor', () => {
  const stats = calculateJournalStats([
    {
      id: '1',
      ownerId: 'u1',
      symbol: 'XAUUSD',
      timeframe: '5m',
      side: 'buy',
      quantity: 1,
      entryPrice: 3600,
      exitPrice: 3630,
      pnl: 300,
      notes: '',
      barTime: 1,
      createdAtMs: 1,
    },
    {
      id: '2',
      ownerId: 'u1',
      symbol: 'EURUSD',
      timeframe: '1H',
      side: 'sell',
      quantity: 1,
      entryPrice: 1.1,
      exitPrice: 1.105,
      pnl: -100,
      notes: '',
      barTime: 2,
      createdAtMs: 2,
    },
  ]);

  assert.equal(stats.totalTrades, 2);
  assert.equal(stats.winCount, 1);
  assert.equal(stats.lossCount, 1);
  assert.equal(stats.winRate, 50);
  assert.equal(stats.netPnl, 200);
  assert.equal(stats.profitFactor, 3);
});

test('validatePostDraft rejects invalid titles/prices and accepts valid setups', () => {
  const badTitle = validatePostDraft({
    title: 'A',
    body: 'Clean breakout retest above London session high.',
    bias: 'Long',
    entryPrice: 3650,
    targetPrice: 3690,
    stopPrice: 3630,
  });
  assert.equal(badTitle.valid, false);

  const badPrice = validatePostDraft({
    title: 'Gold Breakout',
    body: 'Clean breakout retest above London session high.',
    bias: 'Long',
    entryPrice: 0,
    targetPrice: 3690,
    stopPrice: 3630,
  });
  assert.equal(badPrice.valid, false);

  const good = validatePostDraft({
    title: 'XAUUSD NY Open Sweep',
    body: 'Waiting for reclaim of 3655 before targeting prior day high.',
    bias: 'Long',
    entryPrice: 3655,
    targetPrice: 3685,
    stopPrice: 3640,
  });
  assert.equal(good.valid, true);
});

test('sub-cent tokens (PEPEUSD/SHIBUSD) and 5-decimal FX (EURUSD) preserve positive OHLC precision', () => {
  for (const sym of ['PEPEUSD', 'SHIBUSD', 'EURUSD', 'XAUUSD']) {
    const candles = generateCandles(sym, '5m', 120);
    const quote = buildQuoteFromCandles(sym, candles);
    assert.ok(quote.price > 0, `${sym} price must stay positive`);
    for (const bar of candles) {
      assert.ok(bar.low > 0, `${sym} bar low must stay positive`);
      assert.ok(bar.high >= bar.low, `${sym} high >= low`);
    }
  }
});

test('hitTestDrawing and applyDrawingHandleDrag resize rect, fib, and trendline widths', async () => {
  const { hitTestDrawing, applyDrawingHandleDrag } = await import('./chartDrawings');

  const timeToX = (t: number) => (t - 1000) * 0.2 + 100; // 1000 -> 100, 2000 -> 300
  const priceToY = (p: number) => 400 - (p - 100) * 2; // 200 -> 200, 150 -> 300

  const rect: DrawingObject = {
    id: 'r1',
    symbol: 'BTCUSD',
    tool: 'rect',
    p1: { time: 1000, price: 200 },
    p2: { time: 2000, price: 150 },
    color: '#2962FF',
  };
  assert.equal(hitTestDrawing(rect, 300, 250, timeToX, priceToY), 'rect-width');
  assert.equal(hitTestDrawing(rect, 100, 200, timeToX, priceToY), 'rect-tl');
  assert.equal(hitTestDrawing(rect, 300, 300, timeToX, priceToY), 'rect-br');

  const widenedRect = applyDrawingHandleDrag(rect, 'rect-width', 500, 0);
  assert.equal(widenedRect.p1.time, 1000);
  assert.equal(widenedRect.p2?.time, 2500);
  assert.equal(widenedRect.p1.price, 200);
  assert.equal(widenedRect.p2?.price, 150);

  const fib: DrawingObject = {
    id: 'f1',
    symbol: 'BTCUSD',
    tool: 'fib',
    p1: { time: 1000, price: 200 },
    p2: { time: 2000, price: 150 },
    color: '#2962FF',
  };
  assert.equal(hitTestDrawing(fib, 300, 250, timeToX, priceToY), 'width');
  const widenedFib = applyDrawingHandleDrag(fib, 'width', 400, 0);
  assert.equal(widenedFib.p2?.time, 2400);

  const trend: DrawingObject = {
    id: 't1',
    symbol: 'BTCUSD',
    tool: 'trendline',
    p1: { time: 1000, price: 200 },
    p2: { time: 2000, price: 150 },
    color: '#2962FF',
  };
  assert.equal(hitTestDrawing(trend, 300, 300, timeToX, priceToY), 'p2');
  const movedTrend = applyDrawingHandleDrag(trend, 'p2', 250, 10);
  assert.equal(movedTrend.p2?.time, 2250);
  assert.equal(movedTrend.p2?.price, 160);
});

test('SL/TP validation, updatePositionSlTp, cancelOrderById, auto-exits, and balance reset', async () => {
  const {
    cancelOrderById,
    checkAndTriggerPositionExits,
    resetPortfolioWithBalance,
    updatePositionSlTp,
  } = await import('./paperTrading');

  const invalidSl = executePaperOrder(INITIAL_PAPER_PORTFOLIO, {
    symbol: 'XAUUSD',
    side: 'buy',
    type: 'market',
    quantity: 1,
    stopLoss: 2700,
    currentMarketPrice: 2650,
  });
  assert.ok(invalidSl.error);

  const withSlTp = executePaperOrder(
    INITIAL_PAPER_PORTFOLIO,
    {
      symbol: 'XAUUSD',
      side: 'buy',
      type: 'market',
      quantity: 2,
      stopLoss: 2630,
      takeProfit: 2690,
      currentMarketPrice: 2650,
    },
    5000
  );
  assert.equal(withSlTp.error, undefined);
  assert.equal(withSlTp.portfolio.positions[0].stopLoss, 2630);
  assert.equal(withSlTp.portfolio.positions[0].takeProfit, 2690);

  const posId = withSlTp.portfolio.positions[0].id;
  const updatedSl = updatePositionSlTp(withSlTp.portfolio, posId, 2635, 2700);
  assert.equal(updatedSl.error, undefined);
  assert.equal(updatedSl.portfolio.positions[0].stopLoss, 2635);
  assert.equal(updatedSl.portfolio.positions[0].takeProfit, 2700);

  const notTriggered = checkAndTriggerPositionExits(updatedSl.portfolio, { XAUUSD: 2660 });
  assert.equal(notTriggered.triggered.length, 0);

  const tpHit = checkAndTriggerPositionExits(updatedSl.portfolio, { XAUUSD: 2705 }, 6000);
  assert.equal(tpHit.triggered.length, 1);
  assert.equal(tpHit.triggered[0].reason, 'tp');
  assert.equal(tpHit.triggered[0].pnl, 110);
  assert.equal(tpHit.portfolio.positions.length, 0);
  assert.equal(tpHit.portfolio.realizedPnl, 110);

  const limitRes = executePaperOrder(
    INITIAL_PAPER_PORTFOLIO,
    {
      symbol: 'BTCUSD',
      side: 'buy',
      type: 'limit',
      quantity: 0.5,
      limitPrice: 80_000,
      currentMarketPrice: 90_000,
    },
    7000
  );
  assert.equal(limitRes.portfolio.orders[0].status, 'working');
  const cancelled = cancelOrderById(limitRes.portfolio, limitRes.portfolio.orders[0].id);
  assert.equal(cancelled.orders[0].status, 'cancelled');

  const reset = resetPortfolioWithBalance(25_000);
  assert.equal(reset.cashBalance, 25_000);
  assert.equal(reset.positions.length, 0);
  assert.equal(reset.orders.length, 0);
});

