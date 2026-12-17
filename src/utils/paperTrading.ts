import {
  PaperOrder,
  PaperPortfolio,
  PaperPosition,
} from '../types/market';

export const INITIAL_PAPER_PORTFOLIO: PaperPortfolio = {
  cashBalance: 100_000,
  realizedPnl: 0,
  positions: [],
  orders: [],
};

export interface OrderInput {
  symbol: string;
  side: 'buy' | 'sell';
  type: 'market' | 'limit';
  quantity: number;
  limitPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  currentMarketPrice: number;
}

export interface OrderExecutionResult {
  portfolio: PaperPortfolio;
  error?: string;
}

export function calculatePositionUnrealizedPnl(
  pos: PaperPosition,
  currentPrice: number
): number {
  const diff = currentPrice - pos.entryPrice;
  return pos.side === 'buy' ? diff * pos.quantity : -diff * pos.quantity;
}

export function calculatePortfolioEquity(
  portfolio: PaperPortfolio,
  priceMap: Record<string, number>
): { equity: number; unrealizedPnl: number } {
  let unrealizedPnl = 0;
  let positionValue = 0;

  for (const pos of portfolio.positions) {
    const markPrice = priceMap[pos.symbol] ?? pos.entryPrice;
    const pnl = calculatePositionUnrealizedPnl(pos, markPrice);
    unrealizedPnl += pnl;
    positionValue += pos.entryPrice * pos.quantity + pnl;
  }

  return {
    equity: portfolio.cashBalance + positionValue,
    unrealizedPnl,
  };
}

export function executePaperOrder(
  portfolio: PaperPortfolio,
  input: OrderInput,
  now = Date.now()
): OrderExecutionResult {
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    return { portfolio, error: 'Quantity must be greater than zero.' };
  }

  const execPrice =
    input.type === 'limit' ? input.limitPrice ?? 0 : input.currentMarketPrice;

  if (!Number.isFinite(execPrice) || execPrice <= 0) {
    return { portfolio, error: 'Order price must be greater than zero.' };
  }

  const sl =
    typeof input.stopLoss === 'number' && Number.isFinite(input.stopLoss) && input.stopLoss > 0
      ? input.stopLoss
      : undefined;
  const tp =
    typeof input.takeProfit === 'number' && Number.isFinite(input.takeProfit) && input.takeProfit > 0
      ? input.takeProfit
      : undefined;

  if (sl !== undefined) {
    if (input.side === 'buy' && sl >= execPrice) {
      return { portfolio, error: 'Buy Stop Loss must be below entry price.' };
    }
    if (input.side === 'sell' && sl <= execPrice) {
      return { portfolio, error: 'Sell Stop Loss must be above entry price.' };
    }
  }
  if (tp !== undefined) {
    if (input.side === 'buy' && tp <= execPrice) {
      return { portfolio, error: 'Buy Take Profit must be above entry price.' };
    }
    if (input.side === 'sell' && tp >= execPrice) {
      return { portfolio, error: 'Sell Take Profit must be below entry price.' };
    }
  }

  const notional = execPrice * input.quantity;
  if (notional > portfolio.cashBalance) {
    return {
      portfolio,
      error: `Insufficient buying power ($${portfolio.cashBalance.toFixed(2)} available).`,
    };
  }

  const orderId = `ord_${now}_${Math.floor(Math.random() * 10000)}`;
  const shouldFillNow =
    input.type === 'market' ||
    (input.side === 'buy' && execPrice >= input.currentMarketPrice) ||
    (input.side === 'sell' && execPrice <= input.currentMarketPrice);

  const newOrder: PaperOrder = {
    id: orderId,
    symbol: input.symbol,
    side: input.side,
    type: input.type,
    quantity: input.quantity,
    price: execPrice,
    ...(sl !== undefined ? { stopLoss: sl } : {}),
    ...(tp !== undefined ? { takeProfit: tp } : {}),
    status: shouldFillNow ? 'filled' : 'working',
    createdAt: now,
  };

  if (!shouldFillNow) {
    return {
      portfolio: {
        ...portfolio,
        orders: [newOrder, ...portfolio.orders].slice(0, 80),
      },
    };
  }

  const newPosition: PaperPosition = {
    id: `pos_${now}_${Math.floor(Math.random() * 10000)}`,
    symbol: input.symbol,
    side: input.side,
    quantity: input.quantity,
    entryPrice: execPrice,
    ...(sl !== undefined ? { stopLoss: sl } : {}),
    ...(tp !== undefined ? { takeProfit: tp } : {}),
    openedAt: now,
  };

  return {
    portfolio: {
      ...portfolio,
      cashBalance: portfolio.cashBalance - notional,
      positions: [newPosition, ...portfolio.positions],
      orders: [newOrder, ...portfolio.orders].slice(0, 80),
    },
  };
}

export function closePaperPosition(
  portfolio: PaperPortfolio,
  positionId: string,
  closePrice: number
): PaperPortfolio {
  const pos = portfolio.positions.find((p) => p.id === positionId);
  if (!pos) return portfolio;

  const pnl = calculatePositionUnrealizedPnl(pos, closePrice);
  const returnedCapital = pos.entryPrice * pos.quantity + pnl;

  return {
    ...portfolio,
    cashBalance: portfolio.cashBalance + returnedCapital,
    realizedPnl: portfolio.realizedPnl + pnl,
    positions: portfolio.positions.filter((p) => p.id !== positionId),
  };
}

export function flattenSymbolPositions(
  portfolio: PaperPortfolio,
  symbol: string,
  closePrice: number
): PaperPortfolio {
  let next = portfolio;
  const targets = portfolio.positions.filter((p) => p.symbol === symbol);
  for (const pos of targets) {
    next = closePaperPosition(next, pos.id, closePrice);
  }
  return next;
}

export function cancelWorkingOrders(
  portfolio: PaperPortfolio,
  symbol: string
): PaperPortfolio {
  return {
    ...portfolio,
    orders: portfolio.orders.map((o) =>
      o.symbol === symbol && o.status === 'working'
        ? { ...o, status: 'cancelled' as const }
        : o
    ),
  };
}

export function cancelOrderById(
  portfolio: PaperPortfolio,
  orderId: string
): PaperPortfolio {
  return {
    ...portfolio,
    orders: portfolio.orders.map((o) =>
      o.id === orderId && o.status === 'working'
        ? { ...o, status: 'cancelled' as const }
        : o
    ),
  };
}

export function updatePositionSlTp(
  portfolio: PaperPortfolio,
  positionId: string,
  stopLoss?: number,
  takeProfit?: number
): { portfolio: PaperPortfolio; error?: string } {
  const pos = portfolio.positions.find((p) => p.id === positionId);
  if (!pos) return { portfolio };

  const sl =
    typeof stopLoss === 'number' && Number.isFinite(stopLoss) && stopLoss > 0
      ? stopLoss
      : undefined;
  const tp =
    typeof takeProfit === 'number' && Number.isFinite(takeProfit) && takeProfit > 0
      ? takeProfit
      : undefined;

  if (sl !== undefined) {
    if (pos.side === 'buy' && sl >= pos.entryPrice) {
      return { portfolio, error: 'Buy Stop Loss must be below entry price.' };
    }
    if (pos.side === 'sell' && sl <= pos.entryPrice) {
      return { portfolio, error: 'Sell Stop Loss must be above entry price.' };
    }
  }
  if (tp !== undefined) {
    if (pos.side === 'buy' && tp <= pos.entryPrice) {
      return { portfolio, error: 'Buy Take Profit must be above entry price.' };
    }
    if (pos.side === 'sell' && tp >= pos.entryPrice) {
      return { portfolio, error: 'Sell Take Profit must be below entry price.' };
    }
  }

  return {
    portfolio: {
      ...portfolio,
      positions: portfolio.positions.map((p) => {
        if (p.id !== positionId) return p;
        const next: PaperPosition = {
          id: p.id,
          symbol: p.symbol,
          side: p.side,
          quantity: p.quantity,
          entryPrice: p.entryPrice,
          openedAt: p.openedAt,
          ...(sl !== undefined ? { stopLoss: sl } : {}),
          ...(tp !== undefined ? { takeProfit: tp } : {}),
        };
        return next;
      }),
    },
  };
}

export interface TriggeredPositionExit {
  position: PaperPosition;
  reason: 'sl' | 'tp';
  exitPrice: number;
  pnl: number;
}

export function checkAndTriggerPositionExits(
  portfolio: PaperPortfolio,
  priceMap: Record<string, number>,
  now = Date.now()
): { portfolio: PaperPortfolio; triggered: TriggeredPositionExit[] } {
  if (portfolio.positions.length === 0) {
    return { portfolio, triggered: [] };
  }

  let next = portfolio;
  const triggered: TriggeredPositionExit[] = [];

  for (const pos of portfolio.positions) {
    const market = priceMap[pos.symbol];
    if (typeof market !== 'number' || !Number.isFinite(market) || market <= 0) {
      continue;
    }

    let reason: 'sl' | 'tp' | null = null;
    if (pos.side === 'buy') {
      if (pos.stopLoss !== undefined && market <= pos.stopLoss) reason = 'sl';
      else if (pos.takeProfit !== undefined && market >= pos.takeProfit) reason = 'tp';
    } else {
      if (pos.stopLoss !== undefined && market >= pos.stopLoss) reason = 'sl';
      else if (pos.takeProfit !== undefined && market <= pos.takeProfit) reason = 'tp';
    }

    if (!reason) continue;

    const pnl = calculatePositionUnrealizedPnl(pos, market);
    next = closePaperPosition(next, pos.id, market);
    const closeOrder: PaperOrder = {
      id: `ord_${now}_${Math.floor(Math.random() * 10000)}`,
      symbol: pos.symbol,
      side: pos.side === 'buy' ? 'sell' : 'buy',
      type: 'market',
      quantity: pos.quantity,
      price: market,
      status: 'filled',
      createdAt: now,
    };
    next = {
      ...next,
      orders: [closeOrder, ...next.orders].slice(0, 80),
    };
    triggered.push({ position: pos, reason, exitPrice: market, pnl });
  }

  return { portfolio: next, triggered };
}

export function resetPortfolioWithBalance(startingBalance: number): PaperPortfolio {
  const safe =
    Number.isFinite(startingBalance) && startingBalance >= 100
      ? startingBalance
      : INITIAL_PAPER_PORTFOLIO.cashBalance;
  return {
    cashBalance: safe,
    realizedPnl: 0,
    positions: [],
    orders: [],
  };
}

export function reverseSymbolPositions(
  portfolio: PaperPortfolio,
  symbol: string,
  marketPrice: number,
  now = Date.now()
): PaperPortfolio {
  const symPositions = portfolio.positions.filter((p) => p.symbol === symbol);
  if (symPositions.length === 0) return portfolio;

  let netQty = 0;
  for (const p of symPositions) {
    netQty += p.side === 'buy' ? p.quantity : -p.quantity;
  }

  const flattened = flattenSymbolPositions(portfolio, symbol, marketPrice);
  if (netQty === 0) return flattened;

  const reversedSide: 'buy' | 'sell' = netQty > 0 ? 'sell' : 'buy';
  const res = executePaperOrder(
    flattened,
    {
      symbol,
      side: reversedSide,
      type: 'market',
      quantity: Math.abs(netQty),
      currentMarketPrice: marketPrice,
    },
    now
  );
  return res.error ? flattened : res.portfolio;
}

export interface DomLevel {
  price: number;
  bidSize: number | null;
  askSize: number | null;
  isMid: boolean;
}

export function buildDomLadder(
  midPrice: number,
  decimals: number,
  levelsEachSide = 12
): DomLevel[] {
  const tick = Math.max(Math.pow(10, -decimals), midPrice * 0.00018);
  const roundedTick = Number(tick.toFixed(decimals)) || Math.pow(10, -decimals);
  const center = Math.round(midPrice / roundedTick) * roundedTick;

  const rows: DomLevel[] = [];
  for (let i = levelsEachSide; i >= -levelsEachSide; i--) {
    const p = Number((center + i * roundedTick).toFixed(decimals));
    const dist = Math.abs(i);
    // Deterministic realistic depth distribution
    const size = Math.max(1, Math.round(((dist * 7 + 3) % 19) + 2 + dist * 0.6));
    rows.push({
      price: p,
      askSize: i > 0 ? size : null,
      bidSize: i < 0 ? size : null,
      isMid: i === 0,
    });
  }
  return rows;
}

