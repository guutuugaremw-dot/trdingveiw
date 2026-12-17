export type AssetCategory = 'Crypto' | 'Stocks' | 'Forex' | 'Indices' | 'Commodities';

export type Timeframe = '1m' | '5m' | '15m' | '1H' | '4H' | '1D' | '1W';

export type ChartType = 'candles' | 'hollow' | 'bars' | 'line' | 'area';

export type ScaleMode = 'regular' | 'percent' | 'log';

export interface CandleColorSettings {
  customEnabled: boolean;
  upColor: string;
  downColor: string;
  upWickColor: string;
  downWickColor: string;
  showBorders: boolean;
}

export type DrawingTool =
  | 'crosshair'
  | 'trendline'
  | 'hline'
  | 'vline'
  | 'fib'
  | 'pattern'
  | 'longshort'
  | 'rect'
  | 'text'
  | 'sticker'
  | 'brush'
  | 'range'
  | 'zoombox';

export type StickerKind = 'up' | 'down' | 'star' | 'flag';

export interface Instrument {
  symbol: string;
  name: string;
  exchange: string;
  category: AssetCategory;
  basePrice: number;
  volatility: number;
  drift: number;
  decimals: number;
  volumeBase: number;
  marketCapLabel: string;
  sector?: string;
}

export interface Candle {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface QuoteSnapshot {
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

export type IndicatorId =
  | 'sma20'
  | 'ema50'
  | 'ema200'
  | 'bb20'
  | 'vwap'
  | 'rsi14'
  | 'macd';

export interface IndicatorDefinition {
  id: IndicatorId;
  name: string;
  shortName: string;
  category: 'Overlay' | 'Oscillator';
  description: string;
  color: string;
}

export interface ChartPoint {
  time: number;
  price: number;
}

export interface DrawingObject {
  id: string;
  symbol: string;
  tool: Exclude<DrawingTool, 'crosshair' | 'zoombox'>;
  p1: ChartPoint;
  p2?: ChartPoint;
  stopPrice?: number;
  points?: ChartPoint[];
  color: string;
  text?: string;
  sticker?: StickerKind;
  hidden?: boolean;
}

export interface PriceAlert {
  id: string;
  symbol: string;
  condition: 'above' | 'below';
  targetPrice: number;
  note: string;
  active: boolean;
  triggeredAt?: number;
  createdAt: number;
}

export interface PaperPosition {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  quantity: number;
  entryPrice: number;
  stopLoss?: number;
  takeProfit?: number;
  openedAt: number;
}

export interface PaperOrder {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  type: 'market' | 'limit';
  quantity: number;
  price: number;
  stopLoss?: number;
  takeProfit?: number;
  status: 'filled' | 'working' | 'cancelled';
  createdAt: number;
}

export interface PaperPortfolio {
  cashBalance: number;
  realizedPnl: number;
  positions: PaperPosition[];
  orders: PaperOrder[];
}

export interface AccountSettings {
  startingBalance: number;
  defaultUnits: number;
  defaultRiskPercent: number;
}

export type TechnicalRating =
  | 'Strong Sell'
  | 'Sell'
  | 'Neutral'
  | 'Buy'
  | 'Strong Buy';

export interface TechnicalSummary {
  rating: TechnicalRating;
  score: number;
  buyCount: number;
  neutralCount: number;
  sellCount: number;
  rsiValue: number | null;
  macdHistogram: number | null;
  sma20Signal: 'Buy' | 'Sell' | 'Neutral';
  ema50Signal: 'Buy' | 'Sell' | 'Neutral';
}

export type PostBias = 'Long' | 'Short' | 'Neutral';

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  symbol: string;
  timeframe: Timeframe;
  bias: PostBias;
  title: string;
  body: string;
  entryPrice: number;
  targetPrice: number;
  stopPrice: number;
  likesCount: number;
  commentsCount: number;
  createdAtMs: number;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAtMs: number;
}

export interface JournalEntry {
  id: string;
  ownerId: string;
  symbol: string;
  timeframe: Timeframe;
  side: 'buy' | 'sell';
  quantity: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  notes: string;
  barTime: number;
  createdAtMs: number;
}

export interface EconomicEvent {
  id: string;
  timeLabel: string;
  currency: 'USD' | 'EUR' | 'GBP' | 'JPY' | 'XAU';
  impact: 'High' | 'Medium' | 'Low';
  title: string;
  forecast: string;
  previous: string;
  actual?: string;
}

