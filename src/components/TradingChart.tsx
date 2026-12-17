import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Candle,
  CandleColorSettings,
  ChartPoint,
  ChartType,
  DrawingObject,
  DrawingTool,
  IndicatorId,
  Instrument,
  PaperPosition,
  PriceAlert,
  ScaleMode,
  StickerKind,
  Timeframe,
} from '../types/market';
import {
  calcBollingerBands,
  calcEMA,
  calcMACD,
  calcRSI,
  calcSMA,
  calcVWAP,
} from '../utils/indicators';
import {
  formatCompactVolume,
  formatPrice,
  TIMEFRAME_SECONDS,
} from '../utils/marketData';
import {
  applyDrawingHandleDrag,
  DrawingHandleKind,
  hitTestDrawing,
  renderChartDrawing,
} from '../utils/chartDrawings';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Scan,
  SkipForward,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface TradingChartProps {
  instrument: Instrument;
  timeframe: Timeframe;
  candles: Candle[];
  chartType: ChartType;
  scaleMode: ScaleMode;
  activeIndicators: IndicatorId[];
  activeTool: DrawingTool;
  selectedSticker: StickerKind;
  magnetEnabled: boolean;
  stayInDrawingMode: boolean;
  drawingsLocked: boolean;
  drawingsHidden: boolean;
  drawings: DrawingObject[];
  alerts: PriceAlert[];
  positions?: PaperPosition[];
  isDarkCanvas: boolean;
  candleColors: CandleColorSettings;
  isFullView: boolean;
  autoScaleNonce: number;
  visibleBarsPreset: number | null;
  replayIndex: number | null;
  replayPlaying: boolean;
  onReplayTogglePlay: () => void;
  onReplayStep: () => void;
  onReplayReset: () => void;
  onReplayExit: () => void;
  onAddDrawing: (drawing: DrawingObject) => void;
  onUpdateDrawing?: (drawing: DrawingObject) => void;
  onSelectCrosshair: () => void;
  onRegisterExport: (fn: () => void) => void;
  onToggleFullView: () => void;
  onQuickTradeSide?: (side: 'buy' | 'sell') => void;
}

const PRICE_AXIS_W = 90;
const TIME_AXIS_H = 26;

export const TradingChart: React.FC<TradingChartProps> = ({
  instrument,
  timeframe,
  candles,
  chartType,
  scaleMode,
  activeIndicators,
  activeTool,
  selectedSticker,
  magnetEnabled,
  stayInDrawingMode,
  drawingsLocked,
  drawingsHidden,
  drawings,
  alerts,
  positions = [],
  isDarkCanvas,
  candleColors,
  isFullView,
  autoScaleNonce,
  visibleBarsPreset,
  replayIndex,
  replayPlaying,
  onReplayTogglePlay,
  onReplayStep,
  onReplayReset,
  onReplayExit,
  onAddDrawing,
  onUpdateDrawing,
  onSelectCrosshair,
  onRegisterExport,
  onToggleFullView,
  onQuickTradeSide,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const visibleCandles = useMemo(() => {
    if (replayIndex === null) return candles;
    return candles.slice(0, Math.max(15, Math.min(candles.length, replayIndex)));
  }, [candles, replayIndex]);

  // rightOffset < 0 means future whitespace bars to the right of the last candle (TradingView style)
  const [viewState, setViewState] = useState({
    visibleCount: 110,
    rightOffset: -10,
  });
  const lastViewportKeyRef = useRef<string>('');
  const hadCandlesRef = useRef<boolean>(false);

  // When non-null, user has manually panned/zoomed the vertical price scale
  const [manualYRange, setManualYRange] = useState<{ min: number; max: number } | null>(null);

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [countdownLabel, setCountdownLabel] = useState('04:40');

  const pointerRef = useRef<{ x: number; y: number; inside: boolean }>({
    x: 0,
    y: 0,
    inside: false,
  });

  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [hoveredDrawingHandle, setHoveredDrawingHandle] = useState<{
    id: string;
    handle: DrawingHandleKind;
  } | null>(null);

  const dragModeRef = useRef<
    | {
        mode: 'none';
      }
    | {
        mode: 'pan2d';
        startX: number;
        startY: number;
        startRightOffset: number;
        startMinP: number;
        startMaxP: number;
        mainH: number;
      }
    | {
        mode: 'yAxisZoom';
        startY: number;
        startMinP: number;
        startMaxP: number;
      }
    | {
        mode: 'xAxisZoom';
        startX: number;
        startVisibleCount: number;
      }
    | {
        mode: 'editDrawing';
        drawingId: string;
        handle: DrawingHandleKind;
        origDrawing: DrawingObject;
        startTime: number;
        startPrice: number;
        minPriceSpan: number;
      }
  >({ mode: 'none' });

  const [draftDrawing, setDraftDrawing] = useState<{
    tool: Exclude<DrawingTool, 'crosshair' | 'hline' | 'vline' | 'text' | 'sticker' | 'pattern'>;
    p1: ChartPoint;
    p2: ChartPoint;
    points?: ChartPoint[];
  } | null>(null);

  const [patternPoints, setPatternPoints] = useState<ChartPoint[]>([]);
  const [patternHoverPt, setPatternHoverPt] = useState<ChartPoint | null>(null);

  const [pendingTextPoint, setPendingTextPoint] = useState<ChartPoint | null>(null);
  const [textInputValue, setTextInputValue] = useState('');

  useEffect(() => {
    if (activeTool !== 'pattern') {
      setPatternPoints([]);
      setPatternHoverPt(null);
    }
  }, [activeTool]);

  // Live bar countdown timer
  useEffect(() => {
    const updateTimer = () => {
      const step = TIMEFRAME_SECONDS[timeframe];
      const nowSec = Math.floor(Date.now() / 1000);
      const rem = step - (nowSec % step);
      const hrs = Math.floor(rem / 3600);
      const mins = Math.floor((rem % 3600) / 60);
      const secs = rem % 60;
      if (hrs > 0) {
        setCountdownLabel(
          `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
        );
      } else {
        setCountdownLabel(
          `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
        );
      }
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(id);
  }, [timeframe]);

  // Reset viewport only when symbol, timeframe, preset, or auto-scale button triggers (not on live candle updates)
  useEffect(() => {
    const key = `${instrument.symbol}:${timeframe}:${autoScaleNonce}:${visibleBarsPreset ?? 'default'}`;
    const hasCandles = visibleCandles.length > 0;
    if (lastViewportKeyRef.current === key && hadCandlesRef.current === hasCandles) {
      return;
    }
    lastViewportKeyRef.current = key;
    hadCandlesRef.current = hasCandles;

    const targetCount = visibleBarsPreset
      ? Math.min(visibleCandles.length + 12, Math.max(20, visibleBarsPreset))
      : Math.min(Math.max(20, visibleCandles.length), 110);
    setViewState({
      visibleCount: targetCount,
      rightOffset: visibleBarsPreset && visibleBarsPreset >= visibleCandles.length ? -8 : -10,
    });
    setManualYRange(null);
  }, [instrument.symbol, timeframe, autoScaleNonce, visibleBarsPreset, visibleCandles.length]);

  const indicators = useMemo(() => {
    const has = (id: IndicatorId) => activeIndicators.includes(id);
    return {
      sma20: has('sma20') ? calcSMA(visibleCandles, 20) : null,
      ema50: has('ema50') ? calcEMA(visibleCandles, 50) : null,
      ema200: has('ema200') ? calcEMA(visibleCandles, 200) : null,
      bb20: has('bb20') ? calcBollingerBands(visibleCandles, 20, 2) : null,
      vwap: has('vwap') ? calcVWAP(visibleCandles) : null,
      rsi14: has('rsi14') ? calcRSI(visibleCandles, 14) : null,
      macd: has('macd') ? calcMACD(visibleCandles) : null,
    };
  }, [visibleCandles, activeIndicators]);

  useEffect(() => {
    onRegisterExport(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const link = document.createElement('a');
      link.download = `${instrument.symbol}_${timeframe}_chart.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    });
  }, [instrument.symbol, timeframe, onRegisterExport]);

  const getLayoutMetrics = useCallback(
    (width: number, height: number) => {
      const chartW = Math.max(120, width - PRICE_AXIS_W);
      const totalChartH = Math.max(180, height - TIME_AXIS_H);

      const hasRsi = indicators.rsi14 !== null;
      const hasMacd = indicators.macd !== null;
      const subPaneCount = (hasRsi ? 1 : 0) + (hasMacd ? 1 : 0);
      const subPaneH = subPaneCount > 0 ? Math.min(115, Math.floor(totalChartH * 0.2)) : 0;
      const mainH = totalChartH - subPaneCount * subPaneH;

      const total = visibleCandles.length;
      const visCount = Math.max(16, Math.min(total + 60, viewState.visibleCount));
      const minRightOffset = -Math.floor(visCount * 0.55);
      const maxRightOffset = Math.max(0, total - 12);
      const offset = Math.max(minRightOffset, Math.min(maxRightOffset, viewState.rightOffset));

      // Rightmost virtual slot index is total - 1 - offset
      // Leftmost virtual slot index is rightmost - visCount + 1
      const rightVirtualIdx = total - 1 - offset;
      const leftVirtualIdx = rightVirtualIdx - visCount + 1;

      const startIdx = Math.max(0, Math.floor(leftVirtualIdx));
      const endIdx = Math.min(total, Math.ceil(rightVirtualIdx) + 1);
      const slotW = chartW / Math.max(1, visCount);

      let minP = Infinity;
      let maxP = -Infinity;
      for (let i = startIdx; i < endIdx; i++) {
        const c = visibleCandles[i];
        if (!c) continue;
        if (c.low < minP) minP = c.low;
        if (c.high > maxP) maxP = c.high;
        if (indicators.bb20 && indicators.bb20[i]) {
          const b = indicators.bb20[i];
          if (b.lower !== null && b.lower < minP) minP = b.lower;
          if (b.upper !== null && b.upper > maxP) maxP = b.upper;
        }
      }

      if (!Number.isFinite(minP) || !Number.isFinite(maxP) || minP === maxP) {
        minP = instrument.basePrice * 0.985;
        maxP = instrument.basePrice * 1.015;
      }

      if (manualYRange) {
        minP = manualYRange.min;
        maxP = manualYRange.max;
      } else {
        const pad = (maxP - minP) * 0.11;
        minP = Math.max(1e-10, minP - pad);
        maxP = maxP + pad;
      }

      const baseRefPrice = visibleCandles[startIdx]?.open ?? instrument.basePrice;

      const priceToVal = (p: number) => {
        if (scaleMode === 'log') return Math.log(Math.max(1e-10, p));
        if (scaleMode === 'percent') return ((p - baseRefPrice) / baseRefPrice) * 100;
        return p;
      };

      const minVal = priceToVal(minP);
      const maxVal = priceToVal(maxP);
      const valSpan = Math.max(1e-9, maxVal - minVal);

      const priceToY = (p: number) => {
        const v = priceToVal(p);
        const norm = (v - minVal) / valSpan;
        return 14 + (mainH - 28) * (1 - norm);
      };

      const yToPrice = (y: number) => {
        const norm = 1 - (y - 14) / Math.max(1, mainH - 28);
        const v = minVal + norm * valSpan;
        if (scaleMode === 'log') return Math.exp(v);
        if (scaleMode === 'percent') return baseRefPrice * (1 + v / 100);
        return v;
      };

      const idxToX = (virtualIdx: number) => {
        const rel = virtualIdx - leftVirtualIdx;
        return (rel + 0.5) * slotW;
      };

      const xToVirtualIdx = (x: number) => {
        return Math.round(leftVirtualIdx + x / slotW - 0.5);
      };

      const xToIdx = (x: number) => {
        return Math.max(0, Math.min(total - 1, xToVirtualIdx(x)));
      };

      const stepSec = TIMEFRAME_SECONDS[timeframe];

      const timeToX = (time: number) => {
        if (visibleCandles.length === 0) return 0;
        const firstT = visibleCandles[0].time;
        const lastT = visibleCandles[visibleCandles.length - 1].time;
        if (time <= firstT) {
          const barsBefore = (firstT - time) / Math.max(1, stepSec);
          return idxToX(-barsBefore);
        }
        if (time >= lastT) {
          const extraBars = (time - lastT) / Math.max(1, stepSec);
          return idxToX(visibleCandles.length - 1 + extraBars);
        }
        let lo = 0;
        let hi = visibleCandles.length - 1;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if (visibleCandles[mid].time === time) return idxToX(mid);
          if (visibleCandles[mid].time < time) lo = mid + 1;
          else hi = mid - 1;
        }
        const i1 = Math.max(0, hi);
        const i2 = Math.min(visibleCandles.length - 1, lo);
        const t1 = visibleCandles[i1].time;
        const t2 = visibleCandles[i2].time;
        const frac = t2 > t1 ? (time - t1) / (t2 - t1) : 0;
        return idxToX(i1 + frac);
      };

      const virtualIdxToTime = (vIdx: number) => {
        if (vIdx >= 0 && vIdx < total) return visibleCandles[vIdx].time;
        if (total === 0) return Math.floor(Date.now() / 1000);
        if (vIdx >= total) {
          return visibleCandles[total - 1].time + (vIdx - (total - 1)) * stepSec;
        }
        return visibleCandles[0].time + vIdx * stepSec;
      };

      const floatIdxToTime = (floatVIdx: number) => {
        if (total === 0) return Math.floor(Date.now() / 1000);
        const i1 = Math.floor(floatVIdx);
        const frac = floatVIdx - i1;
        if (i1 < 0) return visibleCandles[0].time + floatVIdx * stepSec;
        if (i1 >= total - 1) {
          return visibleCandles[total - 1].time + (floatVIdx - (total - 1)) * stepSec;
        }
        const t1 = visibleCandles[i1].time;
        const t2 = visibleCandles[i1 + 1].time;
        return t1 + frac * (t2 - t1);
      };

      return {
        width,
        height,
        chartW,
        totalChartH,
        mainH,
        subPaneH,
        hasRsi,
        hasMacd,
        visCount,
        leftVirtualIdx,
        rightVirtualIdx,
        startIdx,
        endIdx,
        slotW,
        minP,
        maxP,
        baseRefPrice,
        priceToY,
        yToPrice,
        idxToX,
        xToVirtualIdx,
        xToIdx,
        timeToX,
        virtualIdxToTime,
        floatIdxToTime,
      };
    },
    [
      indicators,
      instrument.basePrice,
      manualYRange,
      scaleMode,
      timeframe,
      viewState,
      visibleCandles,
    ]
  );

  const drawChart = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const width = Math.floor(rect.width);
    const height = Math.floor(rect.height);
    if (width <= 0 || height <= 0) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Classic mode = crisp pure white TradingView chart canvas; Dark mode = #131722
    const bg = isDarkCanvas ? '#131722' : '#FFFFFF';
    const gridColor = isDarkCanvas
      ? 'rgba(42, 46, 57, 0.72)'
      : 'rgba(226, 232, 240, 0.75)';
    const borderColor = isDarkCanvas ? '#2A2E39' : '#CBD5E1';
    const textMuted = isDarkCanvas ? '#787B86' : '#334155';
    const textBright = isDarkCanvas ? '#D1D4DC' : '#0F172A';

    // Classic screenshot candle style: White w/ black outline for Up, Royal Blue w/ black outline for Down (or custom user candle colors)
    const upFill = candleColors.customEnabled
      ? candleColors.upColor
      : isDarkCanvas
        ? '#089981'
        : '#FFFFFF';
    const downFill = candleColors.customEnabled
      ? candleColors.downColor
      : isDarkCanvas
        ? '#F23645'
        : '#2962FF';
    const wickColorUp = candleColors.customEnabled
      ? candleColors.upWickColor
      : isDarkCanvas
        ? '#089981'
        : '#0F172A';
    const wickColorDown = candleColors.customEnabled
      ? candleColors.downWickColor
      : isDarkCanvas
        ? '#F23645'
        : '#0F172A';
    const drawCandleBorders = candleColors.customEnabled
      ? candleColors.showBorders
      : !isDarkCanvas;

    const bullVol = isDarkCanvas ? 'rgba(8, 153, 129, 0.34)' : 'rgba(8, 153, 129, 0.32)';
    const bearVol = isDarkCanvas ? 'rgba(242, 54, 69, 0.34)' : 'rgba(242, 54, 69, 0.32)';
    const crosshairColor = isDarkCanvas ? 'rgba(148, 163, 184, 0.55)' : '#F23645';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const m = getLayoutMetrics(width, height);
    const {
      chartW,
      mainH,
      subPaneH,
      hasRsi,
      hasMacd,
      leftVirtualIdx,
      rightVirtualIdx,
      startIdx,
      endIdx,
      slotW,
      priceToY,
      yToPrice,
      idxToX,
      timeToX,
      virtualIdxToTime,
      baseRefPrice,
    } = m;

    const latestCandle = visibleCandles[visibleCandles.length - 1];
    const latestBadgeY = latestCandle
      ? Math.max(14, Math.min(mainH - 22, priceToY(latestCandle.close)))
      : null;

    // 1. Horizontal price grid + right axis ticks
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    const priceSteps = 10;
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= priceSteps; i++) {
      const y = Math.round(14 + ((mainH - 28) * i) / priceSteps) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(chartW, y);
      ctx.stroke();

      if (latestBadgeY !== null && Math.abs(y - latestBadgeY) < 20) {
        continue;
      }

      const p = yToPrice(y);
      const label =
        scaleMode === 'percent'
          ? `${(((p - baseRefPrice) / baseRefPrice) * 100).toFixed(2)}%`
          : formatPrice(p, instrument.decimals);
      ctx.fillStyle = textMuted;
      ctx.textAlign = 'left';
      ctx.fillText(label, chartW + 8, y);
    }

    // 2. Vertical time grid & labels across BOTH historical candles AND future whitespace
    const visTotal = Math.max(1, rightVirtualIdx - leftVirtualIdx + 1);
    const minLabelSpacingPx = 80;
    const labelEvery = Math.max(
      4,
      Math.ceil((visTotal * minLabelSpacingPx) / Math.max(120, chartW))
    );
    const firstTickV = Math.ceil(leftVirtualIdx / labelEvery) * labelEvery;

    for (let v = firstTickV; v <= rightVirtualIdx; v += labelEvery) {
      const x = Math.round(idxToX(v)) + 0.5;
      if (x < 30 || x > chartW - 30) continue;

      ctx.strokeStyle = gridColor;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, m.totalChartH);
      ctx.stroke();

      const t = virtualIdxToTime(v);
      const d = new Date(t * 1000);
      const timeStr =
        timeframe === '1D' || timeframe === '1W'
          ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : d.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            });
      ctx.fillStyle = textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(timeStr, x, m.totalChartH + TIME_AXIS_H / 2);
    }

    // Clip main pane
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, chartW, mainH);
    ctx.clip();

    // 3. Volume Histogram (bottom 22% of main pane)
    let maxVol = 0;
    for (let i = startIdx; i < endIdx; i++) {
      if (visibleCandles[i].volume > maxVol) maxVol = visibleCandles[i].volume;
    }
    const volMaxH = mainH * 0.22;
    const barW = Math.max(1.5, Math.min(18, slotW * 0.72));

    if (maxVol > 0) {
      for (let i = startIdx; i < endIdx; i++) {
        const c = visibleCandles[i];
        if (c.volume <= 0) continue;
        const x = idxToX(i);
        const vh = (c.volume / maxVol) * volMaxH;
        ctx.fillStyle = c.close >= c.open ? bullVol : bearVol;
        ctx.fillRect(x - barW / 2, mainH - vh, barW, vh);
      }
    }

    // 4. Bollinger Bands
    if (indicators.bb20) {
      ctx.beginPath();
      let started = false;
      const lowerPts: { x: number; y: number }[] = [];
      for (let i = startIdx; i < endIdx; i++) {
        const pt = indicators.bb20[i];
        if (!pt || pt.upper === null || pt.lower === null) continue;
        const x = idxToX(i);
        const yU = priceToY(pt.upper);
        const yL = priceToY(pt.lower);
        if (!started) {
          ctx.moveTo(x, yU);
          started = true;
        } else {
          ctx.lineTo(x, yU);
        }
        lowerPts.push({ x, y: yL });
      }
      if (started && lowerPts.length > 0) {
        for (let k = lowerPts.length - 1; k >= 0; k--) {
          ctx.lineTo(lowerPts[k].x, lowerPts[k].y);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(0, 188, 212, 0.07)';
        ctx.fill();
      }
      const drawBandLine = (getter: (idx: number) => number | null, color: string, dashed = false) => {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        if (dashed) ctx.setLineDash([4, 4]);
        let on = false;
        for (let i = startIdx; i < endIdx; i++) {
          const val = getter(i);
          if (val === null) continue;
          const x = idxToX(i);
          const y = priceToY(val);
          if (!on) {
            ctx.moveTo(x, y);
            on = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
      };
      drawBandLine((i) => indicators.bb20![i]?.upper ?? null, '#00BCD4');
      drawBandLine((i) => indicators.bb20![i]?.middle ?? null, 'rgba(0, 188, 212, 0.65)', true);
      drawBandLine((i) => indicators.bb20![i]?.lower ?? null, '#00BCD4');
    }

    // 5. Price Series
    if (chartType === 'line' || chartType === 'area') {
      ctx.beginPath();
      let on = false;
      for (let i = startIdx; i < endIdx; i++) {
        const x = idxToX(i);
        const y = priceToY(visibleCandles[i].close);
        if (!on) {
          ctx.moveTo(x, y);
          on = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.strokeStyle = '#2962FF';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (chartType === 'area' && endIdx - startIdx > 1) {
        const lastX = idxToX(endIdx - 1);
        const firstX = idxToX(startIdx);
        ctx.lineTo(lastX, mainH);
        ctx.lineTo(firstX, mainH);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, 0, 0, mainH);
        grad.addColorStop(0, 'rgba(41, 98, 255, 0.28)');
        grad.addColorStop(1, 'rgba(41, 98, 255, 0.01)');
        ctx.fillStyle = grad;
        ctx.fill();
      }
    } else if (chartType === 'bars') {
      const tickW = Math.max(2, barW * 0.55);
      const barUpColor =
        upFill.toUpperCase() === '#FFFFFF' && !isDarkCanvas ? wickColorUp : upFill;
      const barDownColor =
        downFill.toUpperCase() === '#FFFFFF' && !isDarkCanvas ? wickColorDown : downFill;
      ctx.lineWidth = Math.max(1.2, Math.min(2.2, slotW * 0.16));
      for (let i = startIdx; i < endIdx; i++) {
        const c = visibleCandles[i];
        const x = Math.round(idxToX(i)) + 0.5;
        const yH = priceToY(c.high);
        const yL = priceToY(c.low);
        const yO = priceToY(c.open);
        const yC = priceToY(c.close);
        ctx.strokeStyle = c.close >= c.open ? barUpColor : barDownColor;
        ctx.beginPath();
        ctx.moveTo(x, yH);
        ctx.lineTo(x, yL);
        ctx.moveTo(x - tickW, yO);
        ctx.lineTo(x, yO);
        ctx.moveTo(x, yC);
        ctx.lineTo(x + tickW, yC);
        ctx.stroke();
      }
    } else {
      const candleW = Math.max(2, Math.min(18, slotW * 0.68));
      for (let i = startIdx; i < endIdx; i++) {
        const c = visibleCandles[i];
        const isUp = c.close >= c.open;
        const x = idxToX(i);
        const yH = priceToY(c.high);
        const yL = priceToY(c.low);
        const yO = priceToY(c.open);
        const yC = priceToY(c.close);
        const top = Math.min(yO, yC);
        const bodyH = Math.max(1.4, Math.abs(yC - yO));

        ctx.strokeStyle = isUp ? wickColorUp : wickColorDown;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, yH);
        ctx.lineTo(Math.round(x) + 0.5, yL);
        ctx.stroke();

        if (chartType === 'hollow' && isUp) {
          ctx.fillStyle = bg;
          ctx.fillRect(x - candleW / 2, top, candleW, bodyH);
          ctx.strokeStyle =
            upFill.toUpperCase() === '#FFFFFF' && !isDarkCanvas ? '#0F172A' : upFill;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(x - candleW / 2, top, candleW, bodyH);
        } else {
          const fill = isUp ? upFill : downFill;
          ctx.fillStyle = fill;
          ctx.fillRect(x - candleW / 2, top, candleW, bodyH);
          if (drawCandleBorders || (fill.toUpperCase() === '#FFFFFF' && !isDarkCanvas)) {
            ctx.strokeStyle = isDarkCanvas ? '#334155' : '#0F172A';
            ctx.lineWidth = 1;
            ctx.strokeRect(x - candleW / 2, top, candleW, bodyH);
          }
        }
      }
    }

    // 6. Overlays
    const drawOverlay = (series: (number | null)[] | null, color: string) => {
      if (!series) return;
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      let started = false;
      for (let i = startIdx; i < endIdx; i++) {
        const v = series[i];
        if (v === null) continue;
        const x = idxToX(i);
        const y = priceToY(v);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    };
    drawOverlay(indicators.sma20, '#2962FF');
    drawOverlay(indicators.ema50, '#FF9800');
    drawOverlay(indicators.ema200, '#AB47BC');
    drawOverlay(indicators.vwap, '#E91E63');

    // 7. Alert lines
    const symbolAlerts = alerts.filter((a) => a.symbol === instrument.symbol && a.active);
    for (const alert of symbolAlerts) {
      const ay = Math.round(priceToY(alert.targetPrice)) + 0.5;
      if (ay >= 0 && ay <= mainH) {
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, ay);
        ctx.lineTo(chartW, ay);
        ctx.stroke();
        ctx.fillStyle = '#D97706';
        ctx.font = '10px "DM Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Alert ${formatPrice(alert.targetPrice, instrument.decimals)}`, 10, ay - 8);
        ctx.restore();
      }
    }

    // 7b. Active Paper Positions (Entry, Stop Loss, Take Profit lines)
    const symbolPositions = positions.filter((p) => p.symbol === instrument.symbol);
    for (const pos of symbolPositions) {
      const drawPosLine = (priceVal: number, color: string, label: string, dashed = true) => {
        const py = Math.round(priceToY(priceVal)) + 0.5;
        if (py < 0 || py > mainH) return;
        ctx.save();
        if (dashed) ctx.setLineDash([4, 3]);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(chartW, py);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '600 10px "JetBrains Mono", monospace';
        const tw = ctx.measureText(label).width + 10;
        ctx.fillStyle = color;
        ctx.fillRect(10, py - 9, tw, 18);
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 15, py);
        ctx.restore();
      };
      drawPosLine(
        pos.entryPrice,
        pos.side === 'buy' ? '#2962FF' : '#F23645',
        `${pos.side.toUpperCase()} ×${pos.quantity} @ ${formatPrice(pos.entryPrice, instrument.decimals)}`,
        false
      );
      if (pos.takeProfit !== undefined) {
        drawPosLine(
          pos.takeProfit,
          '#089981',
          `TP ${formatPrice(pos.takeProfit, instrument.decimals)}`
        );
      }
      if (pos.stopLoss !== undefined) {
        drawPosLine(
          pos.stopLoss,
          '#F23645',
          `SL ${formatPrice(pos.stopLoss, instrument.decimals)}`
        );
      }
    }

    // 8. User Drawings
    const drawRc = {
      chartW,
      mainH,
      decimals: instrument.decimals,
      timeframe,
      bg,
      textBright,
      isDarkCanvas,
      timeToX,
      priceToY,
    };

    if (!drawingsHidden) {
      for (const d of drawings) {
        if (d.symbol === instrument.symbol && !d.hidden) {
          const showHandles =
            !drawingsLocked &&
            (selectedDrawingId === d.id || hoveredDrawingHandle?.id === d.id);
          renderChartDrawing(ctx, d, drawRc, false, showHandles);
        }
      }
    }
    if (draftDrawing) {
      renderChartDrawing(ctx, { ...draftDrawing, color: '#2962FF' }, drawRc, true, true);
    }
    if (patternPoints.length > 0) {
      const previewPts = patternHoverPt ? [...patternPoints, patternHoverPt] : patternPoints;
      renderChartDrawing(
        ctx,
        {
          tool: 'pattern',
          p1: previewPts[0],
          points: previewPts,
          color: '#2962FF',
        },
        drawRc,
        true
      );
    }

    // 9. Current Price Horizontal Dotted Line
    if (latestCandle) {
      const ly = priceToY(latestCandle.close);
      if (ly >= 0 && ly <= mainH) {
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = isDarkCanvas ? '#089981' : '#64748B';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, Math.round(ly) + 0.5);
        ctx.lineTo(chartW, Math.round(ly) + 0.5);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore(); // End main pane clip

    // Right-axis horizontal drawing tags + current price + countdown
    if (!drawingsHidden) {
      for (const d of drawings) {
        if (d.symbol === instrument.symbol && !d.hidden && d.tool === 'hline') {
          const y = priceToY(d.p1.price);
          if (y >= 0 && y <= mainH) {
            ctx.fillStyle = d.color;
            ctx.fillRect(chartW + 1, y - 9, PRICE_AXIS_W - 2, 18);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = '11px "JetBrains Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(formatPrice(d.p1.price, instrument.decimals), chartW + 7, y);
          }
        }
      }
    }

    if (latestCandle && latestBadgeY !== null) {
      const priceBg = isDarkCanvas
        ? latestCandle.close >= latestCandle.open
          ? '#089981'
          : '#F23645'
        : '#E2E8F0';
      const priceFg = isDarkCanvas ? '#FFFFFF' : '#0F172A';

      ctx.fillStyle = priceBg;
      ctx.fillRect(chartW + 1, latestBadgeY - 10, PRICE_AXIS_W - 2, 28);
      ctx.fillStyle = priceFg;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      const priceLabel =
        scaleMode === 'percent'
          ? `${(((latestCandle.close - baseRefPrice) / baseRefPrice) * 100).toFixed(2)}%`
          : formatPrice(latestCandle.close, instrument.decimals);
      ctx.fillText(priceLabel, chartW + 7, latestBadgeY - 1);

      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = isDarkCanvas ? 'rgba(255,255,255,0.85)' : '#475569';
      ctx.fillText(countdownLabel, chartW + 7, latestBadgeY + 11);
    }

    // 10. Oscillator Sub-Panes
    let curY = mainH;
    if (hasRsi && indicators.rsi14) {
      const top = curY;
      curY += subPaneH;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, top + 0.5);
      ctx.lineTo(width, top + 0.5);
      ctx.stroke();

      const rsiToY = (val: number) => top + 12 + (subPaneH - 22) * (1 - val / 100);
      const y70 = rsiToY(70);
      const y30 = rsiToY(30);
      ctx.fillStyle = 'rgba(126, 87, 194, 0.08)';
      ctx.fillRect(0, y70, chartW, y30 - y70);

      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(126, 87, 194, 0.45)';
      ctx.beginPath();
      ctx.moveTo(0, y70);
      ctx.lineTo(chartW, y70);
      ctx.moveTo(0, y30);
      ctx.lineTo(chartW, y30);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.strokeStyle = '#7E57C2';
      ctx.lineWidth = 1.6;
      let on = false;
      for (let i = startIdx; i < endIdx; i++) {
        const v = indicators.rsi14[i];
        if (v === null) continue;
        const x = idxToX(i);
        const y = rsiToY(v);
        if (!on) {
          ctx.moveTo(x, y);
          on = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      ctx.fillStyle = textMuted;
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('70', chartW + 8, y70);
      ctx.fillText('30', chartW + 8, y30);

      const activeIdx = hoveredIdx !== null ? hoveredIdx : visibleCandles.length - 1;
      const curRsi = indicators.rsi14[activeIdx];
      ctx.fillStyle = textBright;
      ctx.font = '11px "DM Sans", sans-serif';
      ctx.fillText(
        `RSI (14)  ${curRsi !== null && curRsi !== undefined ? curRsi.toFixed(2) : '—'}`,
        10,
        top + 13
      );
    }

    if (hasMacd && indicators.macd) {
      const top = curY;
      curY += subPaneH;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, top + 0.5);
      ctx.lineTo(width, top + 0.5);
      ctx.stroke();

      let maxAbs = 1e-6;
      for (let i = startIdx; i < endIdx; i++) {
        const pt = indicators.macd[i];
        if (!pt) continue;
        if (pt.macd !== null) maxAbs = Math.max(maxAbs, Math.abs(pt.macd));
        if (pt.signal !== null) maxAbs = Math.max(maxAbs, Math.abs(pt.signal));
        if (pt.histogram !== null) maxAbs = Math.max(maxAbs, Math.abs(pt.histogram));
      }

      const midY = top + subPaneH / 2 + 4;
      const halfSpan = (subPaneH - 26) / 2;
      const macdToY = (v: number) => midY - (v / maxAbs) * halfSpan;

      ctx.strokeStyle = gridColor;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(chartW, midY);
      ctx.stroke();

      for (let i = startIdx; i < endIdx; i++) {
        const pt = indicators.macd[i];
        if (!pt || pt.histogram === null) continue;
        const x = idxToX(i);
        const y = macdToY(pt.histogram);
        ctx.fillStyle =
          pt.histogram >= 0 ? 'rgba(8, 153, 129, 0.55)' : 'rgba(242, 54, 69, 0.55)';
        ctx.fillRect(x - barW / 2, Math.min(midY, y), barW, Math.max(1, Math.abs(y - midY)));
      }

      const drawMacdLine = (getter: (i: number) => number | null, color: string) => {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        let on = false;
        for (let i = startIdx; i < endIdx; i++) {
          const v = getter(i);
          if (v === null) continue;
          const x = idxToX(i);
          const y = macdToY(v);
          if (!on) {
            ctx.moveTo(x, y);
            on = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      };
      drawMacdLine((i) => indicators.macd![i]?.macd ?? null, '#2962FF');
      drawMacdLine((i) => indicators.macd![i]?.signal ?? null, '#FF9800');

      const activeIdx = hoveredIdx !== null ? hoveredIdx : visibleCandles.length - 1;
      const curM = indicators.macd[activeIdx];
      ctx.fillStyle = textBright;
      ctx.font = '11px "DM Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        `MACD (12, 26, 9)  ${curM?.macd != null ? curM.macd.toFixed(2) : '—'} / ${curM?.signal != null ? curM.signal.toFixed(2) : '—'}`,
        10,
        top + 13
      );
    }

    // 11. Axis Borders
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(chartW + 0.5, 0);
    ctx.lineTo(chartW + 0.5, height);
    ctx.moveTo(0, m.totalChartH + 0.5);
    ctx.lineTo(width, m.totalChartH + 0.5);
    ctx.stroke();

    // 12. Crosshair & Blue Axis Badges (Matching Classic TradingView Screenshot)
    const ptr = pointerRef.current;
    if (ptr.inside && ptr.x >= 0 && ptr.x <= chartW && ptr.y >= 0 && ptr.y <= m.totalChartH) {
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = crosshairColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(ptr.x) + 0.5, 0);
      ctx.lineTo(Math.round(ptr.x) + 0.5, m.totalChartH);
      ctx.moveTo(0, Math.round(ptr.y) + 0.5);
      ctx.lineTo(chartW, Math.round(ptr.y) + 0.5);
      ctx.stroke();
      ctx.restore();

      if (ptr.y <= mainH) {
        const hoverP = yToPrice(ptr.y);
        ctx.fillStyle = '#2962FF';
        ctx.fillRect(chartW + 1, ptr.y - 10, PRICE_AXIS_W - 2, 20);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        const label =
          scaleMode === 'percent'
            ? `${(((hoverP - baseRefPrice) / baseRefPrice) * 100).toFixed(2)}%`
            : formatPrice(hoverP, instrument.decimals);
        ctx.fillText(label, chartW + 7, ptr.y);
      }

      const vIdx = m.xToVirtualIdx(ptr.x);
      const t = virtualIdxToTime(vIdx);
      const d = new Date(t * 1000);
      const tLabel = d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: timeframe === '1D' || timeframe === '1W' ? undefined : '2-digit',
        minute: timeframe === '1D' || timeframe === '1W' ? undefined : '2-digit',
        hour12: false,
      });
      ctx.font = '600 11px "JetBrains Mono", monospace';
      const badgeW = Math.max(96, ctx.measureText(tLabel).width + 18);
      const bx = Math.max(2, Math.min(chartW - badgeW - 2, ptr.x - badgeW / 2));
      ctx.fillStyle = '#2962FF';
      ctx.fillRect(bx, m.totalChartH + 3, badgeW, TIME_AXIS_H - 6);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(tLabel, bx + badgeW / 2, m.totalChartH + TIME_AXIS_H / 2);
    }

    ctx.restore();
  }, [
    alerts,
    candleColors,
    chartType,
    countdownLabel,
    draftDrawing,
    drawings,
    drawingsHidden,
    drawingsLocked,
    getLayoutMetrics,
    hoveredDrawingHandle,
    hoveredIdx,
    indicators,
    instrument.decimals,
    isDarkCanvas,
    patternHoverPt,
    patternPoints,
    positions,
    scaleMode,
    selectedDrawingId,
    timeframe,
    visibleCandles,
  ]);

  useEffect(() => {
    drawChart();
  }, [drawChart]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => drawChart());
    ro.observe(el);
    return () => ro.disconnect();
  }, [drawChart]);

  const pixelToChartPoint = useCallback(
    (x: number, y: number, continuous = false): ChartPoint => {
      const container = containerRef.current;
      if (!container) return { time: 0, price: instrument.basePrice };
      const rect = container.getBoundingClientRect();
      const m = getLayoutMetrics(rect.width, rect.height);
      const floatVIdx = m.leftVirtualIdx + x / m.slotW - 0.5;
      const vIdx = m.xToVirtualIdx(x);
      const candle =
        vIdx >= 0 && vIdx < visibleCandles.length ? visibleCandles[vIdx] : null;
      let price = m.yToPrice(Math.min(m.mainH - 10, Math.max(10, y)));

      if (magnetEnabled && !continuous && candle) {
        const candidates = [candle.open, candle.high, candle.low, candle.close];
        let best = candidates[0];
        let bestDist = Infinity;
        for (const cand of candidates) {
          const d = Math.abs(m.priceToY(cand) - y);
          if (d < bestDist) {
            bestDist = d;
            best = cand;
          }
        }
        if (bestDist < 28) price = best;
      }

      if (continuous && visibleCandles.length > 0) {
        return {
          time: m.floatIdxToTime(floatVIdx),
          price,
        };
      }

      return {
        time: m.virtualIdxToTime(vIdx),
        price,
      };
    },
    [getLayoutMetrics, instrument.basePrice, magnetEnabled, visibleCandles]
  );

  const finishToolIfNotStaying = useCallback(() => {
    if (!stayInDrawingMode) {
      onSelectCrosshair();
    }
  }, [onSelectCrosshair, stayInDrawingMode]);

  const findHitDrawing = useCallback(
    (
      px: number,
      py: number,
      m: ReturnType<typeof getLayoutMetrics>
    ): { drawing: DrawingObject; handle: DrawingHandleKind } | null => {
      if (drawingsHidden || drawingsLocked) return null;
      for (let i = drawings.length - 1; i >= 0; i--) {
        const d = drawings[i];
        if (d.symbol !== instrument.symbol || d.hidden) continue;
        const handle = hitTestDrawing(d, px, py, m.timeToX, m.priceToY, 11);
        if (handle) return { drawing: d, handle };
      }
      return null;
    },
    [drawings, drawingsHidden, drawingsLocked, instrument.symbol]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const m = getLayoutMetrics(rect.width, rect.height);

    // Dragging on Right Price Axis -> Vertical Scale Zoom!
    if (x > m.chartW && y <= m.mainH) {
      dragModeRef.current = {
        mode: 'yAxisZoom',
        startY: y,
        startMinP: m.minP,
        startMaxP: m.maxP,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // Dragging on Bottom Time Axis -> Horizontal Scale Zoom!
    if (y > m.totalChartH && x <= m.chartW) {
      dragModeRef.current = {
        mode: 'xAxisZoom',
        startX: x,
        startVisibleCount: viewState.visibleCount,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (x > m.chartW || y > m.mainH) return;

    // Crosshair: first check if user clicked any drawing handle or body to resize/move
    if (activeTool === 'crosshair') {
      const hit = findHitDrawing(x, y, m);
      if (hit && onUpdateDrawing) {
        setSelectedDrawingId(hit.drawing.id);
        const startPt = pixelToChartPoint(x, y, true);
        dragModeRef.current = {
          mode: 'editDrawing',
          drawingId: hit.drawing.id,
          handle: hit.handle,
          origDrawing: hit.drawing,
          startTime: startPt.time,
          startPrice: startPt.price,
          minPriceSpan: Math.max(1e-8, (m.maxP - m.minP) * 0.005),
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
      setSelectedDrawingId(null);
      dragModeRef.current = {
        mode: 'pan2d',
        startX: x,
        startY: y,
        startRightOffset: viewState.rightOffset,
        startMinP: m.minP,
        startMaxP: m.maxP,
        mainH: m.mainH,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // Locked drawings (except zoombox) -> pan chart
    if (drawingsLocked && activeTool !== 'zoombox') {
      dragModeRef.current = {
        mode: 'pan2d',
        startX: x,
        startY: y,
        startRightOffset: viewState.rightOffset,
        startMinP: m.minP,
        startMaxP: m.maxP,
        mainH: m.mainH,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    const pt = pixelToChartPoint(x, y, activeTool === 'brush');

    if (activeTool === 'hline' || activeTool === 'vline') {
      onAddDrawing({
        id: `drw_${Date.now()}`,
        symbol: instrument.symbol,
        tool: activeTool,
        p1: pt,
        color: '#2962FF',
      });
      finishToolIfNotStaying();
      return;
    }

    if (activeTool === 'sticker') {
      onAddDrawing({
        id: `drw_${Date.now()}`,
        symbol: instrument.symbol,
        tool: 'sticker',
        p1: pt,
        color: '#2962FF',
        sticker: selectedSticker,
      });
      finishToolIfNotStaying();
      return;
    }

    if (activeTool === 'text') {
      setPendingTextPoint(pt);
      setTextInputValue('');
      return;
    }

    if (activeTool === 'pattern') {
      const nextPts = [...patternPoints, pt];
      if (nextPts.length >= 4) {
        onAddDrawing({
          id: `drw_${Date.now()}`,
          symbol: instrument.symbol,
          tool: 'pattern',
          p1: nextPts[0],
          points: nextPts,
          color: '#2962FF',
        });
        setPatternPoints([]);
        setPatternHoverPt(null);
        finishToolIfNotStaying();
      } else {
        setPatternPoints(nextPts);
        setPatternHoverPt(pt);
      }
      return;
    }

    setDraftDrawing({
      tool: activeTool,
      p1: pt,
      p2: pt,
      points: activeTool === 'brush' ? [pt] : undefined,
    });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const m = getLayoutMetrics(rect.width, rect.height);

    pointerRef.current = { x, y, inside: true };

    if (x >= 0 && x <= m.chartW) {
      setHoveredIdx(m.xToIdx(x));
    }

    const dm = dragModeRef.current;
    if (dm.mode === 'editDrawing' && onUpdateDrawing) {
      const curPt = pixelToChartPoint(x, y, true);
      const updated = applyDrawingHandleDrag(
        dm.origDrawing,
        dm.handle,
        curPt.time - dm.startTime,
        curPt.price - dm.startPrice,
        dm.minPriceSpan
      );
      onUpdateDrawing(updated);
      return;
    }

    if (dm.mode === 'pan2d') {
      const dx = x - dm.startX;
      const dy = y - dm.startY;
      const barShift = Math.round(dx / Math.max(2, m.slotW));
      const minRightOffset = -Math.floor(viewState.visibleCount * 0.55);
      const maxRightOffset = Math.max(0, visibleCandles.length - 12);
      const nextOffset = Math.max(
        minRightOffset,
        Math.min(maxRightOffset, dm.startRightOffset + barShift)
      );

      setViewState((prev) =>
        prev.rightOffset === nextOffset ? prev : { ...prev, rightOffset: nextOffset }
      );

      // Vertical price panning when user drags noticeably up/down
      if (Math.abs(dy) > 3) {
        const span = dm.startMaxP - dm.startMinP;
        const priceShift = (dy / Math.max(60, dm.mainH - 28)) * span;
        setManualYRange({
          min: Math.max(1e-10, dm.startMinP + priceShift),
          max: Math.max(2e-10, dm.startMaxP + priceShift),
        });
      }
      return;
    }

    if (dm.mode === 'yAxisZoom') {
      const dy = y - dm.startY;
      const scale = Math.max(0.25, Math.min(4, Math.exp(dy * 0.006)));
      const mid = (dm.startMinP + dm.startMaxP) / 2;
      const half = ((dm.startMaxP - dm.startMinP) / 2) * scale;
      setManualYRange({
        min: Math.max(1e-10, mid - half),
        max: mid + half,
      });
      return;
    }

    if (dm.mode === 'xAxisZoom') {
      const dx = x - dm.startX;
      const factor = Math.exp(-dx * 0.004);
      const nextCount = Math.max(
        16,
        Math.min(visibleCandles.length + 60, Math.round(dm.startVisibleCount * factor))
      );
      setViewState((prev) => ({ ...prev, visibleCount: nextCount }));
      return;
    }

    if (activeTool === 'pattern' && patternPoints.length > 0) {
      setPatternHoverPt(pixelToChartPoint(x, y));
      return;
    }

    if (draftDrawing) {
      const pt = pixelToChartPoint(
        x,
        y,
        draftDrawing.tool === 'brush' ||
          draftDrawing.tool === 'longshort' ||
          draftDrawing.tool === 'rect' ||
          draftDrawing.tool === 'fib' ||
          draftDrawing.tool === 'range'
      );
      setDraftDrawing((prev) =>
        prev
          ? {
              ...prev,
              p2: pt,
              points:
                prev.tool === 'brush'
                  ? [...(prev.points ?? [prev.p1]), pt]
                  : prev.points,
            }
          : null
      );
      return;
    }

    if (activeTool === 'crosshair') {
      const hit = findHitDrawing(x, y, m);
      setHoveredDrawingHandle((prev) => {
        if (!hit && !prev) return prev;
        if (hit && prev && prev.id === hit.drawing.id && prev.handle === hit.handle) {
          return prev;
        }
        return hit ? { id: hit.drawing.id, handle: hit.handle } : null;
      });
    } else if (hoveredDrawingHandle !== null) {
      setHoveredDrawingHandle(null);
    }

    drawChart();
  };

  const handlePointerUp = () => {
    dragModeRef.current = { mode: 'none' };
    if (!draftDrawing) return;

    if (draftDrawing.tool === 'zoombox') {
      const container = containerRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        const m = getLayoutMetrics(rect.width, rect.height);
        const x1 = m.timeToX(draftDrawing.p1.time);
        const x2 = m.timeToX(draftDrawing.p2.time);
        const y1 = m.priceToY(draftDrawing.p1.price);
        const y2 = m.priceToY(draftDrawing.p2.price);

        if (Math.abs(x2 - x1) < 12) {
          setViewState((prev) => ({
            ...prev,
            visibleCount: Math.max(16, Math.round(prev.visibleCount * 0.72)),
          }));
        } else {
          const leftV = m.xToVirtualIdx(Math.min(x1, x2));
          const rightV = m.xToVirtualIdx(Math.max(x1, x2));
          const count = Math.max(16, Math.round(rightV - leftV + 1));
          const nextRightOffset = Math.max(
            -Math.floor(count * 0.55),
            Math.min(
              Math.max(0, visibleCandles.length - 12),
              Math.round(visibleCandles.length - 1 - rightV)
            )
          );
          setViewState({
            visibleCount: count,
            rightOffset: nextRightOffset,
          });
          if (Math.abs(y2 - y1) >= 20) {
            const pLow = Math.min(draftDrawing.p1.price, draftDrawing.p2.price);
            const pHigh = Math.max(draftDrawing.p1.price, draftDrawing.p2.price);
            if (pHigh > pLow) {
              setManualYRange({ min: pLow, max: pHigh });
            }
          }
        }
      }
      setDraftDrawing(null);
      finishToolIfNotStaying();
      return;
    }

    const newId = `drw_${Date.now()}`;
    let p1 = draftDrawing.p1;
    let p2 = draftDrawing.p2;

    if (
      draftDrawing.tool === 'longshort' ||
      draftDrawing.tool === 'rect' ||
      draftDrawing.tool === 'fib' ||
      draftDrawing.tool === 'range' ||
      draftDrawing.tool === 'trendline'
    ) {
      const stepSec = TIMEFRAME_SECONDS[timeframe];
      const container = containerRef.current;
      const rect = container?.getBoundingClientRect();
      const m = rect ? getLayoutMetrics(rect.width, rect.height) : null;
      const span = m ? Math.max(1e-8, m.maxP - m.minP) : Math.max(1e-8, p1.price * 0.01);
      const minTimeWidth = stepSec * 10;
      if (draftDrawing.tool === 'longshort') {
        const leftTime = Math.min(p1.time, p2.time);
        const rightTime = Math.max(p1.time, p2.time, leftTime + minTimeWidth);
        const targetPrice =
          Math.abs(p2.price - p1.price) < span * 0.025
            ? p1.price + span * 0.14
            : p2.price;
        p1 = { time: leftTime, price: p1.price };
        p2 = { time: rightTime, price: targetPrice };
      } else if (
        Math.abs(p2.time - p1.time) < stepSec * 2 &&
        Math.abs(p2.price - p1.price) < span * 0.02
      ) {
        p2 = {
          time: p1.time + minTimeWidth,
          price: p1.price + span * 0.12,
        };
      }
      setSelectedDrawingId(newId);
    }

    onAddDrawing({
      id: newId,
      symbol: instrument.symbol,
      tool: draftDrawing.tool,
      p1,
      p2,
      points: draftDrawing.points,
      color: '#2962FF',
    });
    setDraftDrawing(null);
    finishToolIfNotStaying();
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.12 : 0.88;
    setViewState((prev) => {
      const nextCount = Math.max(
        16,
        Math.min(visibleCandles.length + 60, Math.round(prev.visibleCount * factor))
      );
      return {
        ...prev,
        visibleCount: nextCount,
      };
    });
  };

  // Interactive navigation helpers for visible navigation HUD
  const zoomBy = (factor: number) => {
    setViewState((prev) => ({
      ...prev,
      visibleCount: Math.max(
        16,
        Math.min(visibleCandles.length + 60, Math.round(prev.visibleCount * factor))
      ),
    }));
  };

  const scrollBars = (deltaBars: number) => {
    setViewState((prev) => {
      const minRightOffset = -Math.floor(prev.visibleCount * 0.55);
      const maxRightOffset = Math.max(0, visibleCandles.length - 12);
      return {
        ...prev,
        rightOffset: Math.max(
          minRightOffset,
          Math.min(maxRightOffset, prev.rightOffset + deltaBars)
        ),
      };
    });
  };

  const fitAllBars = () => {
    setManualYRange(null);
    setViewState({
      visibleCount: visibleCandles.length + 12,
      rightOffset: -8,
    });
  };

  const jumpToLatest = () => {
    setManualYRange(null);
    setViewState({
      visibleCount: Math.min(Math.max(20, visibleCandles.length), 110),
      rightOffset: -10,
    });
  };

  const legendIdx =
    hoveredIdx !== null && visibleCandles[hoveredIdx]
      ? hoveredIdx
      : visibleCandles.length - 1;
  const legendCandle = visibleCandles[legendIdx];
  const barChange = legendCandle ? legendCandle.close - legendCandle.open : 0;
  const legendPct =
    legendCandle && legendCandle.open !== 0
      ? (barChange / legendCandle.open) * 100
      : 0;
  const legendUp = barChange >= 0;

  return (
    <div
      ref={containerRef}
      className={`relative flex-1 w-full h-full overflow-hidden select-none ${
        isDarkCanvas ? 'bg-[#131722]' : 'bg-white'
      }`}
      data-testid="trading-chart-container"
    >
      {/* OHLCV Legend */}
      <div
        className={`pointer-events-none absolute top-2.5 left-3 right-24 z-10 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${
          isDarkCanvas ? 'text-[#D1D4DC]' : 'text-slate-900'
        }`}
      >
        <div className="flex items-center gap-2 font-medium">
          <span className="font-display font-semibold text-sm tracking-tight">
            {instrument.symbol}
          </span>
          <span
            className={`hidden sm:inline ${
              isDarkCanvas ? 'text-[#787B86]' : 'text-slate-500'
            }`}
          >
            {instrument.name} · {instrument.exchange} · {timeframe}
          </span>
        </div>

        {legendCandle && (
          <div className="flex flex-wrap items-center gap-2.5 font-mono-tabular text-[11px]">
            <span className={isDarkCanvas ? 'text-[#787B86]' : 'text-slate-500'}>
              O <span className={legendUp ? 'text-[#089981]' : 'text-[#F23645]'}>{formatPrice(legendCandle.open, instrument.decimals)}</span>
            </span>
            <span className={isDarkCanvas ? 'text-[#787B86]' : 'text-slate-500'}>
              H <span className={legendUp ? 'text-[#089981]' : 'text-[#F23645]'}>{formatPrice(legendCandle.high, instrument.decimals)}</span>
            </span>
            <span className={isDarkCanvas ? 'text-[#787B86]' : 'text-slate-500'}>
              L <span className={legendUp ? 'text-[#089981]' : 'text-[#F23645]'}>{formatPrice(legendCandle.low, instrument.decimals)}</span>
            </span>
            <span className={isDarkCanvas ? 'text-[#787B86]' : 'text-slate-500'}>
              C <span className={legendUp ? 'text-[#089981]' : 'text-[#F23645]'}>{formatPrice(legendCandle.close, instrument.decimals)}</span>
            </span>
            <span className={legendUp ? 'text-[#089981]' : 'text-[#F23645]'}>
              {barChange >= 0 ? '+' : ''}
              {formatPrice(barChange, instrument.decimals)} ({legendPct >= 0 ? '+' : ''}
              {legendPct.toFixed(2)}%)
            </span>
            <span
              className={`hidden md:inline ${
                isDarkCanvas ? 'text-[#787B86]' : 'text-slate-500'
              }`}
            >
              Vol <span className={isDarkCanvas ? 'text-[#D1D4DC]' : 'text-slate-800'}>{formatCompactVolume(legendCandle.volume)}</span>
            </span>
          </div>
        )}
      </div>

      {/* Quick Buy / Sell Floating Action Buttons */}
      {legendCandle && onQuickTradeSide && (
        <div className="hidden sm:flex items-center gap-1.5 absolute top-9 left-3 z-10">
          <button
            type="button"
            onClick={() => onQuickTradeSide('sell')}
            className="px-2.5 py-1 rounded text-[11px] font-mono-tabular font-semibold bg-[#F23645]/10 hover:bg-[#F23645]/20 text-[#F23645] border border-[#F23645]/35 transition-colors whitespace-nowrap"
          >
            Sell {formatPrice(legendCandle.close, instrument.decimals)}
          </button>
          <button
            type="button"
            onClick={() => onQuickTradeSide('buy')}
            className="px-2.5 py-1 rounded text-[11px] font-mono-tabular font-semibold bg-[#2962FF]/10 hover:bg-[#2962FF]/20 text-[#2962FF] border border-[#2962FF]/35 transition-colors whitespace-nowrap"
          >
            Buy {formatPrice(legendCandle.close, instrument.decimals)}
          </button>
        </div>
      )}

      {/* Active Overlays Legend */}
      {activeIndicators.some((id) => id !== 'rsi14' && id !== 'macd') && (
        <div className="pointer-events-none absolute top-17 left-3 z-10 hidden sm:flex flex-wrap items-center gap-3 text-[11px] font-mono-tabular">
          {indicators.sma20 && (
            <span className="text-[#2962FF]">
              SMA 20: {indicators.sma20[legendIdx] != null ? formatPrice(indicators.sma20[legendIdx]!, instrument.decimals) : '—'}
            </span>
          )}
          {indicators.ema50 && (
            <span className="text-[#FF9800]">
              EMA 50: {indicators.ema50[legendIdx] != null ? formatPrice(indicators.ema50[legendIdx]!, instrument.decimals) : '—'}
            </span>
          )}
          {indicators.ema200 && (
            <span className="text-[#AB47BC]">
              EMA 200: {indicators.ema200[legendIdx] != null ? formatPrice(indicators.ema200[legendIdx]!, instrument.decimals) : '—'}
            </span>
          )}
          {indicators.bb20 && indicators.bb20[legendIdx]?.upper != null && (
            <span className="text-[#00BCD4]">
              BB(20): {formatPrice(indicators.bb20[legendIdx].upper!, instrument.decimals)} / {formatPrice(indicators.bb20[legendIdx].lower!, instrument.decimals)}
            </span>
          )}
          {indicators.vwap && (
            <span className="text-[#E91E63]">
              VWAP: {indicators.vwap[legendIdx] != null ? formatPrice(indicators.vwap[legendIdx]!, instrument.decimals) : '—'}
            </span>
          )}
        </div>
      )}

      {/* Floating Chart Navigation Strip (Zoom, Pan, Fit All, Full View) */}
      <div
        aria-label="Chart Navigation Controls"
        className="absolute bottom-9 left-1/2 -translate-x-1/2 z-10 flex items-center gap-0.5 px-1.5 py-1 rounded-md border border-slate-200/90 dark:border-[#2A2E39] bg-white/90 dark:bg-[#1E222D]/90 text-slate-700 dark:text-[#D1D4DC] shadow-sm backdrop-blur-xs"
      >
        <button
          type="button"
          onClick={() => scrollBars(18)}
          aria-label="Pan Left in History"
          title="Pan Left"
          className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-[#2A2E39] transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => scrollBars(-18)}
          aria-label="Pan Right"
          title="Pan Right"
          className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-[#2A2E39] transition-colors"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <div className="w-px h-3.5 bg-slate-200 dark:bg-[#2A2E39] mx-0.5" />
        <button
          type="button"
          onClick={() => zoomBy(1.25)}
          aria-label="Zoom Out Chart"
          title="Zoom Out"
          className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-[#2A2E39] transition-colors"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(0.8)}
          aria-label="Zoom In Chart"
          title="Zoom In"
          className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-[#2A2E39] transition-colors"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <div className="w-px h-3.5 bg-slate-200 dark:bg-[#2A2E39] mx-0.5" />
        <button
          type="button"
          onClick={fitAllBars}
          aria-label="Fit All Chart Data"
          title="Fit All Bars"
          className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium hover:bg-slate-200/70 dark:hover:bg-[#2A2E39] transition-colors whitespace-nowrap"
        >
          <Scan className="w-3 h-3" />
          <span className="hidden sm:inline">Fit All</span>
        </button>
        <button
          type="button"
          onClick={jumpToLatest}
          aria-label="Jump to Latest Price"
          title="Jump to Latest"
          className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-[#2A2E39] transition-colors"
        >
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onToggleFullView}
          aria-label={isFullView ? 'Exit Full Chart View' : 'Full Chart View'}
          title={isFullView ? 'Exit Full View' : 'Maximize Chart'}
          className={`p-1 rounded transition-colors ${
            isFullView
              ? 'bg-[#2962FF]/15 text-[#2962FF]'
              : 'hover:bg-slate-200/70 dark:hover:bg-[#2A2E39]'
          }`}
        >
          {isFullView ? (
            <Minimize2 className="w-3.5 h-3.5" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Pattern Polyline Hint Pill */}
      {activeTool === 'pattern' && patternPoints.length > 0 && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-md border border-[#2962FF]/40 bg-[#1E222D]/95 px-3 py-1 text-xs text-white shadow-lg">
          <span>Pattern point {patternPoints.length} of 4 placed</span>
          {patternPoints.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                onAddDrawing({
                  id: `drw_${Date.now()}`,
                  symbol: instrument.symbol,
                  tool: 'pattern',
                  p1: patternPoints[0],
                  points: patternPoints,
                  color: '#2962FF',
                });
                setPatternPoints([]);
                setPatternHoverPt(null);
                finishToolIfNotStaying();
              }}
              className="px-2 py-0.5 rounded bg-[#2962FF] hover:bg-[#1E53E5] text-[11px] font-medium"
            >
              Finish
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setPatternPoints([]);
              setPatternHoverPt(null);
            }}
            className="text-slate-300 hover:text-white text-[11px]"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Text Annotation Popover */}
      {pendingTextPoint && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/30">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (textInputValue.trim()) {
                onAddDrawing({
                  id: `drw_${Date.now()}`,
                  symbol: instrument.symbol,
                  tool: 'text',
                  p1: pendingTextPoint,
                  color: '#2962FF',
                  text: textInputValue.trim(),
                });
              }
              setPendingTextPoint(null);
              finishToolIfNotStaying();
            }}
            className="w-72 rounded-lg border border-slate-200 dark:border-[#2A2E39] bg-white dark:bg-[#1E222D] p-3.5 shadow-xl"
          >
            <label htmlFor="chart-note-input" className="block text-xs font-semibold text-slate-800 dark:text-[#D1D4DC] mb-2">
              Add Chart Note at {formatPrice(pendingTextPoint.price, instrument.decimals)}
            </label>
            <input
              id="chart-note-input"
              type="text"
              autoFocus
              value={textInputValue}
              onChange={(e) => setTextInputValue(e.target.value)}
              placeholder="Breakout, support retest..."
              className="w-full rounded border border-slate-300 dark:border-[#2A2E39] bg-slate-50 dark:bg-[#131722] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#D1D4DC] focus:outline-none focus:border-[#2962FF]"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingTextPoint(null);
                  finishToolIfNotStaying();
                }}
                className="px-2.5 py-1 text-xs rounded text-slate-600 dark:text-[#787B86] hover:bg-slate-100 dark:hover:bg-[#2A2E39]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 text-xs font-medium rounded bg-[#2962FF] text-white hover:bg-[#1E53E5]"
              >
                Add Note
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bar Replay Controls */}
      {replayIndex !== null && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#2A2E39] bg-white/95 dark:bg-[#1E222D]/95 px-3 py-1.5 shadow-lg">
          <span className="text-xs font-medium text-slate-700 dark:text-[#D1D4DC] pr-1">
            Bar Replay ({replayIndex}/{candles.length})
          </span>
          <button
            type="button"
            onClick={onReplayTogglePlay}
            aria-label={replayPlaying ? 'Pause Replay' : 'Play Replay'}
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-800 dark:text-[#D1D4DC]"
          >
            {replayPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onReplayStep}
            aria-label="Step Forward One Bar"
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-800 dark:text-[#D1D4DC]"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onReplayReset}
            aria-label="Reset Replay"
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-800 dark:text-[#D1D4DC]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onReplayExit}
            aria-label="Exit Bar Replay"
            className="p-1.5 rounded hover:bg-red-500/15 text-[#F23645]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <canvas
        ref={canvasRef}
        data-testid="chart-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          pointerRef.current.inside = false;
          setHoveredIdx(null);
          drawChart();
        }}
        onDoubleClick={jumpToLatest}
        onWheel={handleWheel}
        className={`w-full h-full block touch-none ${
          activeTool === 'crosshair'
            ? hoveredDrawingHandle?.handle === 'width' ||
              hoveredDrawingHandle?.handle === 'rect-width'
              ? 'cursor-ew-resize'
              : hoveredDrawingHandle?.handle === 'target' ||
                  hoveredDrawingHandle?.handle === 'stop'
                ? 'cursor-ns-resize'
                : hoveredDrawingHandle?.handle === 'rect-tl' ||
                    hoveredDrawingHandle?.handle === 'rect-br'
                  ? 'cursor-nwse-resize'
                  : hoveredDrawingHandle?.handle === 'rect-tr' ||
                      hoveredDrawingHandle?.handle === 'rect-bl'
                    ? 'cursor-nesw-resize'
                    : hoveredDrawingHandle?.handle
                      ? 'cursor-move'
                      : 'cursor-grab active:cursor-grabbing'
            : 'cursor-cell'
        }`}
      />
    </div>
  );
};
