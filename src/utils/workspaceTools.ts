import { EconomicEvent, JournalEntry, PostBias } from '../types/market';

export interface PositionSizeInput {
  accountBalance: number;
  riskPercent: number;
  entryPrice: number;
  stopPrice: number;
  contractSize: number;
}

export interface PositionSizeResult {
  riskAmount: number;
  stopDistance: number;
  units: number;
  lots: number;
  targetAt2R: number;
  valid: boolean;
}

export function calculatePositionSize(
  input: PositionSizeInput
): PositionSizeResult {
  const { accountBalance, riskPercent, entryPrice, stopPrice, contractSize } = input;
  const stopDistance = Math.abs(entryPrice - stopPrice);
  const safeContract = contractSize > 0 ? contractSize : 1;

  if (
    !Number.isFinite(accountBalance) ||
    !Number.isFinite(riskPercent) ||
    !Number.isFinite(entryPrice) ||
    !Number.isFinite(stopPrice) ||
    accountBalance <= 0 ||
    riskPercent <= 0 ||
    entryPrice <= 0 ||
    stopDistance <= 0
  ) {
    return {
      riskAmount: 0,
      stopDistance: 0,
      units: 0,
      lots: 0,
      targetAt2R: entryPrice,
      valid: false,
    };
  }

  const riskAmount = accountBalance * (riskPercent / 100);
  const units = riskAmount / stopDistance;
  const lots = units / safeContract;
  const isLong = entryPrice > stopPrice;
  const targetAt2R = isLong
    ? entryPrice + stopDistance * 2
    : Math.max(0.00001, entryPrice - stopDistance * 2);

  return {
    riskAmount,
    stopDistance,
    units,
    lots,
    targetAt2R,
    valid: true,
  };
}

export interface JournalStats {
  totalTrades: number;
  winCount: number;
  lossCount: number;
  winRate: number;
  netPnl: number;
  profitFactor: number;
}

export function calculateJournalStats(entries: JournalEntry[]): JournalStats {
  let winCount = 0;
  let lossCount = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let netPnl = 0;

  for (const e of entries) {
    netPnl += e.pnl;
    if (e.pnl > 0) {
      winCount += 1;
      grossProfit += e.pnl;
    } else if (e.pnl < 0) {
      lossCount += 1;
      grossLoss += Math.abs(e.pnl);
    }
  }

  const totalTrades = entries.length;
  const winRate = totalTrades > 0 ? (winCount / totalTrades) * 100 : 0;
  const profitFactor =
    grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99 : 0;

  return {
    totalTrades,
    winCount,
    lossCount,
    winRate,
    netPnl,
    profitFactor,
  };
}

export interface PostDraftInput {
  title: string;
  body: string;
  bias: PostBias;
  entryPrice: number;
  targetPrice: number;
  stopPrice: number;
}

export function validatePostDraft(draft: PostDraftInput): {
  valid: boolean;
  error?: string;
} {
  const title = draft.title.trim();
  const body = draft.body.trim();

  if (title.length < 2 || title.length > 100) {
    return { valid: false, error: 'Title must be between 2 and 100 characters.' };
  }
  if (body.length < 2 || body.length > 1200) {
    return { valid: false, error: 'Analysis notes must be between 2 and 1200 characters.' };
  }
  if (!Number.isFinite(draft.entryPrice) || draft.entryPrice <= 0) {
    return { valid: false, error: 'Entry price must be greater than zero.' };
  }
  if (!Number.isFinite(draft.targetPrice) || draft.targetPrice < 0) {
    return { valid: false, error: 'Target price cannot be negative.' };
  }
  if (!Number.isFinite(draft.stopPrice) || draft.stopPrice < 0) {
    return { valid: false, error: 'Stop price cannot be negative.' };
  }

  return { valid: true };
}

export const ECONOMIC_CALENDAR_EVENTS: EconomicEvent[] = [
  {
    id: 'cal_1',
    timeLabel: '08:30 EST',
    currency: 'USD',
    impact: 'High',
    title: 'US Core CPI (MoM)',
    forecast: '0.3%',
    previous: '0.2%',
  },
  {
    id: 'cal_2',
    timeLabel: '10:00 EST',
    currency: 'USD',
    impact: 'High',
    title: 'ISM Services PMI',
    forecast: '53.4',
    previous: '52.8',
  },
  {
    id: 'cal_3',
    timeLabel: '12:15 EST',
    currency: 'EUR',
    impact: 'High',
    title: 'ECB Monetary Policy Statement',
    forecast: '3.25%',
    previous: '3.25%',
  },
  {
    id: 'cal_4',
    timeLabel: '14:00 EST',
    currency: 'USD',
    impact: 'High',
    title: 'FOMC Rate Decision & Press Briefing',
    forecast: '4.50%',
    previous: '4.50%',
  },
  {
    id: 'cal_5',
    timeLabel: '16:30 EST',
    currency: 'XAU',
    impact: 'Medium',
    title: 'COMEX Vault Gold Inventory Report',
    forecast: '18.4M oz',
    previous: '18.2M oz',
  },
  {
    id: 'cal_6',
    timeLabel: '02:00 EST',
    currency: 'GBP',
    impact: 'Medium',
    title: 'UK Monthly GDP (MoM)',
    forecast: '0.2%',
    previous: '0.1%',
  },
  {
    id: 'cal_7',
    timeLabel: '23:50 EST',
    currency: 'JPY',
    impact: 'High',
    title: 'BoJ Monetary Policy Outlook',
    forecast: '0.50%',
    previous: '0.50%',
  },
  {
    id: 'cal_8',
    timeLabel: '09:45 EST',
    currency: 'USD',
    impact: 'Low',
    title: 'US S&P Global Manufacturing PMI Final',
    forecast: '50.1',
    previous: '49.9',
  },
];
