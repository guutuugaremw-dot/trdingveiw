import {
  DrawingObject,
  DrawingTool,
  StickerKind,
  Timeframe,
} from '../types/market';
import { formatPrice, TIMEFRAME_SECONDS } from './marketData';

const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

export interface LongShortMetrics {
  isLong: boolean;
  stopPrice: number;
  rewardAbs: number;
  riskAbs: number;
  rewardPct: number;
  riskPct: number;
  rrRatio: number;
}

export function computeLongShortMetrics(
  entryPrice: number,
  targetPrice: number,
  customStopPrice?: number
): LongShortMetrics {
  const diff = targetPrice - entryPrice;
  const isLong = diff >= 0;
  const rewardAbs = Math.abs(diff);
  const hasCustomStop =
    typeof customStopPrice === 'number' && Number.isFinite(customStopPrice);
  const stopPrice = hasCustomStop
    ? customStopPrice
    : isLong
      ? entryPrice - rewardAbs * 0.5
      : entryPrice + rewardAbs * 0.5;
  const riskAbs = hasCustomStop
    ? Math.max(0, isLong ? entryPrice - stopPrice : stopPrice - entryPrice)
    : rewardAbs * 0.5;
  const safeEntry = entryPrice !== 0 ? Math.abs(entryPrice) : 1;
  const rewardPct = (rewardAbs / safeEntry) * 100;
  const riskPct = (riskAbs / safeEntry) * 100;
  const rrRatio = riskAbs > 0 ? rewardAbs / riskAbs : rewardAbs > 0 ? 99.99 : 2;
  return {
    isLong,
    stopPrice,
    rewardAbs,
    riskAbs,
    rewardPct,
    riskPct,
    rrRatio,
  };
}

export type LongShortHandle = 'target' | 'entry' | 'stop' | 'width' | 'move';

export interface LongShortGeometry {
  boxLeft: number;
  boxRight: number;
  boxW: number;
  entryY: number;
  targetY: number;
  stopY: number;
  metrics: LongShortMetrics;
}

export function getLongShortGeometry(
  d: Pick<DrawingObject, 'p1' | 'p2' | 'stopPrice'>,
  timeToX: (time: number) => number,
  priceToY: (price: number) => number
): LongShortGeometry | null {
  if (!d.p2) return null;
  const x1 = timeToX(d.p1.time);
  const x2 = timeToX(d.p2.time);
  const boxLeft = Math.min(x1, x2);
  const boxW = Math.max(24, Math.abs(x2 - x1));
  const boxRight = boxLeft + boxW;
  const metrics = computeLongShortMetrics(d.p1.price, d.p2.price, d.stopPrice);
  const entryY = priceToY(d.p1.price);
  const targetY = priceToY(d.p2.price);
  const stopY = priceToY(metrics.stopPrice);
  return {
    boxLeft,
    boxRight,
    boxW,
    entryY,
    targetY,
    stopY,
    metrics,
  };
}

export function hitTestLongShort(
  d: DrawingObject,
  px: number,
  py: number,
  timeToX: (time: number) => number,
  priceToY: (price: number) => number,
  handleRadius = 10
): LongShortHandle | null {
  if (d.tool !== 'longshort' || d.hidden) return null;
  const g = getLongShortGeometry(d, timeToX, priceToY);
  if (!g) return null;

  const dist = (ax: number, ay: number) => Math.hypot(px - ax, py - ay);
  if (dist(g.boxRight, g.entryY) <= handleRadius) return 'width';
  if (dist(g.boxLeft, g.targetY) <= handleRadius) return 'target';
  if (dist(g.boxLeft, g.stopY) <= handleRadius) return 'stop';
  if (dist(g.boxLeft, g.entryY) <= handleRadius) return 'entry';

  const topY = Math.min(g.targetY, g.stopY, g.entryY) - 6;
  const bottomY = Math.max(g.targetY, g.stopY, g.entryY) + 6;
  if (px >= g.boxLeft - 6 && px <= g.boxRight + 6 && py >= topY && py <= bottomY) {
    return 'move';
  }
  return null;
}

export function applyLongShortHandleDrag(
  orig: DrawingObject,
  handle: LongShortHandle,
  deltaTime: number,
  deltaPrice: number,
  minPriceSpan = 1e-8
): DrawingObject {
  if (!orig.p2) return orig;
  const origMetrics = computeLongShortMetrics(
    orig.p1.price,
    orig.p2.price,
    orig.stopPrice
  );
  const entry = orig.p1.price;
  const target = orig.p2.price;
  const stop = origMetrics.stopPrice;

  if (handle === 'width') {
    const leftT = Math.min(orig.p1.time, orig.p2.time);
    const rightT = Math.max(orig.p1.time, orig.p2.time);
    const nextRight = Math.max(leftT + 1, rightT + deltaTime);
    return {
      ...orig,
      p1: { ...orig.p1, time: leftT },
      p2: { ...orig.p2, time: nextRight },
      stopPrice: stop,
    };
  }

  if (handle === 'target') {
    const nextTarget = Math.max(minPriceSpan, target + deltaPrice);
    const wasLong = target >= entry;
    const isNowLong = nextTarget >= entry;
    let nextStop = stop;
    if (wasLong !== isNowLong) {
      const reward = Math.abs(nextTarget - entry);
      nextStop = isNowLong
        ? Math.max(minPriceSpan, entry - reward * 0.5)
        : entry + reward * 0.5;
    }
    return {
      ...orig,
      p2: { ...orig.p2, price: nextTarget },
      stopPrice: nextStop,
    };
  }

  if (handle === 'stop') {
    const isLong = origMetrics.isLong;
    const rawStop = Math.max(minPriceSpan, stop + deltaPrice);
    const nextStop = isLong
      ? Math.min(entry - minPriceSpan, rawStop)
      : Math.max(entry + minPriceSpan, rawStop);
    return {
      ...orig,
      stopPrice: nextStop,
    };
  }

  // 'entry' or 'move': translate time & price while preserving width & TP/SL offsets
  const nextEntry = Math.max(minPriceSpan, entry + deltaPrice);
  const actualDeltaP = nextEntry - entry;
  return {
    ...orig,
    p1: {
      time: orig.p1.time + deltaTime,
      price: nextEntry,
    },
    p2: {
      time: orig.p2.time + deltaTime,
      price: Math.max(minPriceSpan, target + actualDeltaP),
    },
    stopPrice: Math.max(minPriceSpan, stop + actualDeltaP),
  };
}

export type DrawingHandleKind =
  | LongShortHandle
  | 'p1'
  | 'p2'
  | 'rect-tl'
  | 'rect-tr'
  | 'rect-bl'
  | 'rect-br'
  | 'rect-width';

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function hitTestDrawing(
  d: DrawingObject,
  px: number,
  py: number,
  timeToX: (time: number) => number,
  priceToY: (price: number) => number,
  handleRadius = 11
): DrawingHandleKind | null {
  if (d.hidden) return null;

  if (d.tool === 'longshort') {
    return hitTestLongShort(d, px, py, timeToX, priceToY, handleRadius);
  }

  const x1 = timeToX(d.p1.time);
  const y1 = priceToY(d.p1.price);
  const x2 = d.p2 ? timeToX(d.p2.time) : x1;
  const y2 = d.p2 ? priceToY(d.p2.price) : y1;

  if (d.tool === 'hline') {
    return Math.abs(py - y1) <= 8 ? 'move' : null;
  }
  if (d.tool === 'vline') {
    return Math.abs(px - x1) <= 8 ? 'move' : null;
  }
  if (d.tool === 'sticker') {
    return Math.hypot(px - x1, py - y1) <= 16 ? 'move' : null;
  }
  if (d.tool === 'text') {
    return px >= x1 - 6 && px <= x1 + 140 && py >= y1 - 18 && py <= y1 + 14
      ? 'move'
      : null;
  }
  if (d.tool === 'trendline' && d.p2) {
    if (Math.hypot(px - x1, py - y1) <= handleRadius) return 'p1';
    if (Math.hypot(px - x2, py - y2) <= handleRadius) return 'p2';
    if (distToSegment(px, py, x1, y1, x2, y2) <= 8) return 'move';
    return null;
  }
  if (d.tool === 'rect' && d.p2) {
    const left = Math.min(x1, x2);
    const right = Math.max(x1, x2);
    const top = Math.min(y1, y2);
    const bottom = Math.max(y1, y2);
    const midY = (top + bottom) / 2;
    if (Math.hypot(px - right, py - midY) <= handleRadius) return 'rect-width';
    if (Math.hypot(px - left, py - top) <= handleRadius) return 'rect-tl';
    if (Math.hypot(px - right, py - top) <= handleRadius) return 'rect-tr';
    if (Math.hypot(px - left, py - bottom) <= handleRadius) return 'rect-bl';
    if (Math.hypot(px - right, py - bottom) <= handleRadius) return 'rect-br';
    if (px >= left - 6 && px <= right + 6 && py >= top - 6 && py <= bottom + 6) {
      return 'move';
    }
    return null;
  }
  if (d.tool === 'fib' && d.p2) {
    const left = Math.min(x1, x2);
    const right = Math.max(x1, x2, left + 80);
    const top = Math.min(y1, y2);
    const bottom = Math.max(y1, y2);
    if (Math.hypot(px - right, py - (top + bottom) / 2) <= handleRadius) {
      return 'width';
    }
    if (Math.hypot(px - x1, py - y1) <= handleRadius) return 'p1';
    if (Math.hypot(px - x2, py - y2) <= handleRadius) return 'p2';
    if (px >= left - 6 && px <= right + 6 && py >= top - 8 && py <= bottom + 8) {
      return 'move';
    }
    return null;
  }
  if (d.tool === 'range' && d.p2) {
    const left = Math.min(x1, x2);
    const right = Math.max(x1, x2);
    const top = Math.min(y1, y2);
    const bottom = Math.max(y1, y2);
    if (Math.hypot(px - right, py - (top + bottom) / 2) <= handleRadius) {
      return 'width';
    }
    if (Math.hypot(px - x1, py - y1) <= handleRadius) return 'p1';
    if (Math.hypot(px - x2, py - y2) <= handleRadius) return 'p2';
    if (px >= left - 6 && px <= right + 6 && py >= top - 6 && py <= bottom + 6) {
      return 'move';
    }
    return null;
  }
  return null;
}

export function applyDrawingHandleDrag(
  orig: DrawingObject,
  handle: DrawingHandleKind,
  deltaTime: number,
  deltaPrice: number,
  minPriceSpan = 1e-8
): DrawingObject {
  if (orig.tool === 'longshort') {
    return applyLongShortHandleDrag(
      orig,
      handle as LongShortHandle,
      deltaTime,
      deltaPrice,
      minPriceSpan
    );
  }

  if (orig.tool === 'rect' && orig.p2) {
    const leftT = Math.min(orig.p1.time, orig.p2.time);
    const rightT = Math.max(orig.p1.time, orig.p2.time);
    const highP = Math.max(orig.p1.price, orig.p2.price);
    const lowP = Math.min(orig.p1.price, orig.p2.price);

    if (handle === 'rect-width') {
      return {
        ...orig,
        p1: { time: leftT, price: highP },
        p2: { time: Math.max(leftT + 1, rightT + deltaTime), price: lowP },
      };
    }
    if (handle === 'rect-tl') {
      return {
        ...orig,
        p1: { time: leftT + deltaTime, price: Math.max(minPriceSpan, highP + deltaPrice) },
        p2: { time: rightT, price: lowP },
      };
    }
    if (handle === 'rect-tr') {
      return {
        ...orig,
        p1: { time: leftT, price: Math.max(minPriceSpan, highP + deltaPrice) },
        p2: { time: rightT + deltaTime, price: lowP },
      };
    }
    if (handle === 'rect-bl') {
      return {
        ...orig,
        p1: { time: leftT + deltaTime, price: highP },
        p2: { time: rightT, price: Math.max(minPriceSpan, lowP + deltaPrice) },
      };
    }
    if (handle === 'rect-br') {
      return {
        ...orig,
        p1: { time: leftT, price: highP },
        p2: { time: rightT + deltaTime, price: Math.max(minPriceSpan, lowP + deltaPrice) },
      };
    }
  }

  if (handle === 'width' && orig.p2) {
    const leftT = Math.min(orig.p1.time, orig.p2.time);
    const rightT = Math.max(orig.p1.time, orig.p2.time);
    const leftIsP1 = orig.p1.time <= orig.p2.time;
    const nextRight = Math.max(leftT + 1, rightT + deltaTime);
    return leftIsP1
      ? { ...orig, p2: { ...orig.p2, time: nextRight } }
      : { ...orig, p1: { ...orig.p1, time: nextRight } };
  }

  if (handle === 'p1') {
    return {
      ...orig,
      p1: {
        time: orig.p1.time + deltaTime,
        price: Math.max(minPriceSpan, orig.p1.price + deltaPrice),
      },
    };
  }

  if (handle === 'p2' && orig.p2) {
    return {
      ...orig,
      p2: {
        time: orig.p2.time + deltaTime,
        price: Math.max(minPriceSpan, orig.p2.price + deltaPrice),
      },
    };
  }

  // 'move'
  return {
    ...orig,
    p1: {
      time: orig.p1.time + deltaTime,
      price: Math.max(minPriceSpan, orig.p1.price + deltaPrice),
    },
    ...(orig.p2
      ? {
          p2: {
            time: orig.p2.time + deltaTime,
            price: Math.max(minPriceSpan, orig.p2.price + deltaPrice),
          },
        }
      : {}),
  };
}

export type RenderableDrawing = Omit<DrawingObject, 'id' | 'symbol' | 'tool'> & {
  tool: Exclude<DrawingTool, 'crosshair'>;
};

export interface DrawingRenderContext {
  chartW: number;
  mainH: number;
  decimals: number;
  timeframe: Timeframe;
  bg: string;
  textBright: string;
  isDarkCanvas: boolean;
  timeToX: (time: number) => number;
  priceToY: (price: number) => number;
}

function drawStickerGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: StickerKind
) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'up') {
    ctx.fillStyle = '#089981';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(10, -1);
    ctx.lineTo(4, -1);
    ctx.lineTo(4, 11);
    ctx.lineTo(-4, 11);
    ctx.lineTo(-4, -1);
    ctx.lineTo(-10, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'down') {
    ctx.fillStyle = '#F23645';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 13);
    ctx.lineTo(10, 1);
    ctx.lineTo(4, 1);
    ctx.lineTo(4, -11);
    ctx.lineTo(-4, -11);
    ctx.lineTo(-4, 1);
    ctx.lineTo(-10, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'star') {
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 11 : 4.8;
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // flag
    ctx.strokeStyle = '#2962FF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(-6, -11);
    ctx.stroke();
    ctx.fillStyle = '#2962FF';
    ctx.beginPath();
    ctx.moveTo(-5, -11);
    ctx.lineTo(11, -5.5);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function renderChartDrawing(
  ctx: CanvasRenderingContext2D,
  d: RenderableDrawing,
  rc: DrawingRenderContext,
  isDraft = false,
  showHandles = false
) {
  const { chartW, mainH, decimals, timeframe, bg, textBright, isDarkCanvas, timeToX, priceToY } =
    rc;
  const x1 = timeToX(d.p1.time);
  const y1 = priceToY(d.p1.price);
  const x2 = d.p2 ? timeToX(d.p2.time) : x1;
  const y2 = d.p2 ? priceToY(d.p2.price) : y1;

  ctx.save();
  if (isDraft) ctx.globalAlpha = 0.88;

  if (d.tool === 'hline') {
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y1);
    ctx.lineTo(chartW, y1);
    ctx.stroke();
  } else if (d.tool === 'vline') {
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(Math.round(x1) + 0.5, 0);
    ctx.lineTo(Math.round(x1) + 0.5, mainH);
    ctx.stroke();
    ctx.setLineDash([]);
    const dt = new Date(d.p1.time * 1000);
    const label = dt.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    ctx.fillStyle = d.color;
    ctx.fillRect(x1 - 24, 6, 48, 17);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x1, 14.5);
  } else if (d.tool === 'trendline') {
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    for (const [ax, ay] of [
      [x1, y1],
      [x2, y2],
    ]) {
      ctx.fillStyle = bg;
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ax, ay, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (d.tool === 'fib' && d.p2) {
    const leftX = Math.min(x1, x2);
    const rightX = Math.max(x1, x2, leftX + 80);
    const pDiff = d.p2.price - d.p1.price;
    FIB_LEVELS.forEach((lvl, idx) => {
      const priceAtLvl = d.p1.price + pDiff * lvl;
      const ly = priceToY(priceAtLvl);
      ctx.strokeStyle =
        idx === 0 || idx === FIB_LEVELS.length - 1
          ? '#2962FF'
          : 'rgba(41, 98, 255, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(leftX, ly);
      ctx.lineTo(rightX, ly);
      ctx.stroke();

      ctx.fillStyle = '#2962FF';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        `${(lvl * 100).toFixed(1)}% (${formatPrice(priceAtLvl, decimals)})`,
        leftX + 4,
        ly - 6
      );
    });
    // Fib corners + right-edge width handle
    if (showHandles || isDraft) {
      for (const [hx, hy] of [
        [x1, y1],
        [x2, y2],
        [rightX, (y1 + y2) / 2],
      ]) {
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#2962FF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (d.tool === 'rect' && d.p2) {
    const rx = Math.min(x1, x2);
    const ry = Math.min(y1, y2);
    const rw = Math.max(12, Math.abs(x2 - x1));
    const rh = Math.max(8, Math.abs(y2 - y1));
    ctx.fillStyle = 'rgba(41, 98, 255, 0.14)';
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 1.5;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeRect(rx, ry, rw, rh);
    for (const [cx, cy] of [
      [rx, ry],
      [rx + rw, ry],
      [rx, ry + rh],
      [rx + rw, ry + rh],
      ...(showHandles || isDraft ? [[rx + rw, ry + rh / 2]] : []),
    ]) {
      ctx.fillStyle = bg;
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, showHandles ? 4.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (d.tool === 'longshort' && d.p2) {
    const geom = getLongShortGeometry(d, timeToX, priceToY);
    if (!geom) {
      ctx.restore();
      return;
    }
    const { boxLeft, boxRight, boxW, entryY, targetY, stopY, metrics } = geom;

    // Reward zone
    const rewTop = Math.min(entryY, targetY);
    const rewH = Math.max(2, Math.abs(targetY - entryY));
    ctx.fillStyle = 'rgba(8, 153, 129, 0.22)';
    ctx.strokeStyle = '#089981';
    ctx.lineWidth = 1.25;
    ctx.fillRect(boxLeft, rewTop, boxW, rewH);
    ctx.strokeRect(boxLeft, rewTop, boxW, rewH);

    // Risk / Stop zone
    const riskTop = Math.min(entryY, stopY);
    const riskH = Math.max(2, Math.abs(stopY - entryY));
    ctx.fillStyle = 'rgba(242, 54, 69, 0.22)';
    ctx.strokeStyle = '#F23645';
    ctx.lineWidth = 1.25;
    ctx.fillRect(boxLeft, riskTop, boxW, riskH);
    ctx.strokeRect(boxLeft, riskTop, boxW, riskH);

    // Entry divider line
    ctx.strokeStyle = textBright;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(boxLeft, entryY);
    ctx.lineTo(boxRight, entryY);
    ctx.stroke();

    // Summary badge
    const badgeText = `${metrics.isLong ? 'Long' : 'Short'} · R:R ${metrics.rrRatio.toFixed(2)} (+${metrics.rewardPct.toFixed(2)}% / -${metrics.riskPct.toFixed(2)}%)`;
    ctx.font = '600 10px "JetBrains Mono", monospace';
    const badgeW = Math.max(120, ctx.measureText(badgeText).width + 14);
    const badgeX = boxLeft + boxW / 2 - badgeW / 2;
    const badgeY = entryY - 10;
    ctx.fillStyle = metrics.isLong ? '#089981' : '#F23645';
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + 10);

    // Target / Stop corner readouts + 4 TradingView-style blue resize handles (Target, Entry, Stop, Width)
    if (showHandles || isDraft) {
      const targetPriceText = `Target: ${formatPrice(d.p2.price, decimals)}`;
      const stopPriceText = `Stop: ${formatPrice(metrics.stopPrice, decimals)}`;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      const drawCornerTag = (text: string, color: string, yPos: number) => {
        const w = ctx.measureText(text).width + 8;
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = bg;
        ctx.fillRect(boxRight - w - 2, yPos - 7, w, 14);
        ctx.restore();
        ctx.fillStyle = color;
        ctx.fillText(text, boxRight - 6, yPos);
      };

      drawCornerTag(
        targetPriceText,
        '#089981',
        metrics.isLong ? targetY - 10 : targetY + 10
      );
      drawCornerTag(
        stopPriceText,
        '#F23645',
        metrics.isLong ? stopY + 10 : stopY - 10
      );

      for (const [hx, hy] of [
        [boxLeft, targetY],
        [boxLeft, entryY],
        [boxLeft, stopY],
        [boxRight, entryY],
      ]) {
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#2962FF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(hx, hy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (d.tool === 'pattern') {
    const pts = d.points && d.points.length > 0 ? d.points : [d.p1, ...(d.p2 ? [d.p2] : [])];
    const pxPts = pts.map((p) => ({ x: timeToX(p.time), y: priceToY(p.price) }));

    if (pxPts.length >= 3) {
      ctx.fillStyle = 'rgba(41, 98, 255, 0.14)';
      ctx.beginPath();
      ctx.moveTo(pxPts[0].x, pxPts[0].y);
      ctx.lineTo(pxPts[1].x, pxPts[1].y);
      ctx.lineTo(pxPts[2].x, pxPts[2].y);
      ctx.closePath();
      ctx.fill();
    }
    if (pxPts.length >= 4) {
      ctx.fillStyle = 'rgba(41, 98, 255, 0.14)';
      ctx.beginPath();
      ctx.moveTo(pxPts[1].x, pxPts[1].y);
      ctx.lineTo(pxPts[2].x, pxPts[2].y);
      ctx.lineTo(pxPts[3].x, pxPts[3].y);
      ctx.closePath();
      ctx.fill();
    }

    if (pxPts.length >= 2) {
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(pxPts[0].x, pxPts[0].y);
      for (let i = 1; i < pxPts.length; i++) {
        ctx.lineTo(pxPts[i].x, pxPts[i].y);
      }
      ctx.stroke();
    }

    const labels = ['X', 'A', 'B', 'C', 'D'];
    pxPts.forEach((pt, idx) => {
      ctx.fillStyle = bg;
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = d.color;
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(labels[idx] ?? String(idx + 1), pt.x, pt.y - 12);
    });
  } else if (d.tool === 'brush') {
    const pts = d.points && d.points.length > 0 ? d.points : [d.p1];
    if (pts.length >= 2) {
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(timeToX(pts[0].time), priceToY(pts[0].price));
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(timeToX(pts[i].time), priceToY(pts[i].price));
      }
      ctx.stroke();
    }
  } else if (d.tool === 'sticker') {
    drawStickerGlyph(ctx, x1, y1, d.sticker ?? 'up');
  } else if (d.tool === 'range' && d.p2) {
    const rx = Math.min(x1, x2);
    const ry = Math.min(y1, y2);
    const rw = Math.abs(x2 - x1);
    const rh = Math.abs(y2 - y1);
    const up = d.p2.price >= d.p1.price;
    ctx.fillStyle = up ? 'rgba(41, 98, 255, 0.14)' : 'rgba(242, 54, 69, 0.14)';
    ctx.strokeStyle = up ? '#2962FF' : '#F23645';
    ctx.lineWidth = 1.25;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeRect(rx, ry, rw, rh);

    const delta = d.p2.price - d.p1.price;
    const pct = d.p1.price !== 0 ? (delta / d.p1.price) * 100 : 0;
    const stepSec = TIMEFRAME_SECONDS[timeframe];
    const barsCount = Math.round(Math.abs(d.p2.time - d.p1.time) / Math.max(1, stepSec));
    const label = `${delta >= 0 ? '+' : ''}${formatPrice(delta, decimals)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) · ${barsCount} bars`;
    ctx.font = '11px "JetBrains Mono", monospace';
    const pillW = Math.max(140, ctx.measureText(label).width + 16);
    const pillX = rx + rw / 2 - pillW / 2;
    const pillY = Math.max(6, ry - 26);
    ctx.fillStyle = up ? '#2962FF' : '#F23645';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pillX + pillW / 2, pillY + 11);

    if (showHandles || isDraft) {
      for (const [hx, hy] of [
        [x1, y1],
        [x2, y2],
        [rx + rw, ry + rh / 2],
      ]) {
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#2962FF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (d.tool === 'zoombox' && d.p2) {
    const rx = Math.min(x1, x2);
    const ry = Math.min(y1, y2);
    const rw = Math.abs(x2 - x1);
    const rh = Math.abs(y2 - y1);
    ctx.fillStyle = 'rgba(41, 98, 255, 0.10)';
    ctx.strokeStyle = '#2962FF';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.setLineDash([]);
  } else if (d.tool === 'text' && d.text) {
    ctx.font = '12px "DM Sans", sans-serif';
    const tw = ctx.measureText(d.text).width + 14;
    ctx.fillStyle = isDarkCanvas ? 'rgba(30, 34, 45, 0.92)' : '#FFFFFF';
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 1;
    ctx.fillRect(x1, y1 - 12, tw, 22);
    ctx.strokeRect(x1, y1 - 12, tw, 22);
    ctx.fillStyle = textBright;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.text, x1 + 7, y1 - 1);
  }

  ctx.restore();
}
