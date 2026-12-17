import React, { useState } from 'react';
import {
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  Ruler,
  Smile,
  Trash2,
  Type,
  Undo2,
  Unlock,
  ZoomIn,
} from 'lucide-react';
import { DrawingTool, StickerKind } from '../types/market';

interface DrawingToolbarProps {
  activeTool: DrawingTool;
  magnetEnabled: boolean;
  stayInDrawingMode: boolean;
  drawingsLocked: boolean;
  drawingsHidden: boolean;
  selectedSticker: StickerKind;
  drawingCount: number;
  onSelectTool: (tool: DrawingTool) => void;
  onSelectSticker: (sticker: StickerKind) => void;
  onToggleMagnet: () => void;
  onToggleStayInDrawing: () => void;
  onToggleLockDrawings: () => void;
  onToggleHideDrawings: () => void;
  onUndoDrawing: () => void;
  onClearDrawings: () => void;
}

// Custom crisp 18x18 SVGs matching TradingView's left drawing bar glyphs
const CrosshairGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <line x1="12" y1="3" x2="12" y2="9" />
    <line x1="12" y1="15" x2="12" y2="21" />
    <line x1="3" y1="12" x2="9" y2="12" />
    <line x1="15" y1="12" x2="21" y2="12" />
  </svg>
);

const TrendLineGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <line x1="5.5" y1="18.5" x2="18.5" y2="5.5" />
    <circle cx="4.5" cy="19.5" r="2" />
    <circle cx="19.5" cy="4.5" r="2" />
  </svg>
);

const FibGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <line x1="4" y1="5" x2="20" y2="5" />
    <line x1="4" y1="9.5" x2="17" y2="9.5" />
    <line x1="4" y1="14" x2="20" y2="14" />
    <line x1="7" y1="18.5" x2="20" y2="18.5" />
    <circle cx="18.5" cy="9.5" r="1.6" />
    <circle cx="5.5" cy="18.5" r="1.6" />
  </svg>
);

const PatternGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="4.5,17.5 8.5,6.5 14,12.5 18,7.5 19.5,16.5 4.5,17.5" />
    <circle cx="4.5" cy="17.5" r="1.6" />
    <circle cx="8.5" cy="6.5" r="1.6" />
    <circle cx="14" cy="12.5" r="1.6" />
    <circle cx="18" cy="7.5" r="1.6" />
    <circle cx="19.5" cy="16.5" r="1.6" />
  </svg>
);

const LongShortGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <line x1="6.5" y1="6" x2="20" y2="6" />
    <line x1="4" y1="12" x2="20" y2="12" strokeDasharray="2 2" />
    <line x1="6.5" y1="18" x2="20" y2="18" />
    <circle cx="4.5" cy="6" r="1.6" />
    <circle cx="4.5" cy="18" r="1.6" />
    <path d="M10.5 8.5v7h3.5" strokeWidth="1.5" />
  </svg>
);

const RectGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="5" y="5" width="14" height="14" />
    <circle cx="5" cy="5" r="1.6" fill="#131315" />
    <circle cx="19" cy="5" r="1.6" fill="#131315" />
    <circle cx="5" cy="19" r="1.6" fill="#131315" />
    <circle cx="19" cy="19" r="1.6" fill="#131315" />
  </svg>
);

const BrushSparkleGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="4.5" y1="5" x2="4.5" y2="19" />
    <line x1="19.5" y1="5" x2="19.5" y2="19" />
    <path d="M12 7.5l1.3 3.2 3.2 1.3-3.2 1.3L12 16.5l-1.3-3.2-3.2-1.3 3.2-1.3z" />
  </svg>
);

const StayDrawingGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 17l9.5-9.5 3 3L7 20H4v-3z" />
    <rect x="14.5" y="14.5" width="5.5" height="4.5" rx="1" />
    <path d="M16 14.5v-1.2a1.3 1.3 0 0 1 2.6 0v1.2" />
  </svg>
);

export const DrawingToolbar: React.FC<DrawingToolbarProps> = ({
  activeTool,
  magnetEnabled,
  stayInDrawingMode,
  drawingsLocked,
  drawingsHidden,
  selectedSticker,
  drawingCount,
  onSelectTool,
  onSelectSticker,
  onToggleMagnet,
  onToggleStayInDrawing,
  onToggleLockDrawings,
  onToggleHideDrawings,
  onUndoDrawing,
  onClearDrawings,
}) => {
  const [flyout, setFlyout] = useState<'lines' | 'stickers' | null>(null);

  const isLineActive =
    activeTool === 'trendline' || activeTool === 'hline' || activeTool === 'vline';

  const btnCls = (active: boolean) =>
    `relative w-8 h-8 flex items-center justify-center rounded transition-colors ${
      active
        ? 'bg-[#2A2E39] text-white'
        : 'text-[#9BA1AE] hover:text-white hover:bg-[#232429]'
    }`;

  return (
    <aside
      aria-label="Drawing Tools"
      className="relative w-11 shrink-0 flex flex-col items-center justify-between py-1.5 border-r border-[#2A2B30] bg-[#131315] select-none z-20"
    >
      <div className="flex flex-col items-center gap-0.5 overflow-y-auto no-scrollbar">
        {/* 1. Crosshair */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('crosshair');
            setFlyout(null);
          }}
          aria-label="Crosshair & Pan"
          title="Crosshair & Pan"
          aria-pressed={activeTool === 'crosshair'}
          className={btnCls(activeTool === 'crosshair')}
        >
          <CrosshairGlyph />
        </button>

        {/* 2. Trend Line / Horizontal Line / Vertical Line */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              if (!isLineActive) onSelectTool('trendline');
              setFlyout((f) => (f === 'lines' ? null : 'lines'));
            }}
            aria-label="Trend Line & Line Tools"
            title="Trend Line / Horizontal / Vertical Line"
            aria-pressed={isLineActive}
            className={btnCls(isLineActive)}
          >
            <TrendLineGlyph />
            <ChevronRight className="w-2.5 h-2.5 absolute bottom-0.5 right-0.5 opacity-65" />
          </button>

          {flyout === 'lines' && (
            <div className="fixed left-12 top-20 z-50 w-40 rounded-md border border-[#2A2B30] bg-[#1C1D22] py-1 shadow-xl text-xs text-[#D1D4DC]">
              <button
                type="button"
                onClick={() => {
                  onSelectTool('trendline');
                  setFlyout(null);
                }}
                className={`w-full px-3 py-1.5 text-left hover:bg-[#2A2E39] ${
                  activeTool === 'trendline' ? 'text-[#60A5FA] font-semibold' : ''
                }`}
              >
                Trend Line
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectTool('hline');
                  setFlyout(null);
                }}
                className={`w-full px-3 py-1.5 text-left hover:bg-[#2A2E39] ${
                  activeTool === 'hline' ? 'text-[#60A5FA] font-semibold' : ''
                }`}
              >
                Horizontal Line
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectTool('vline');
                  setFlyout(null);
                }}
                className={`w-full px-3 py-1.5 text-left hover:bg-[#2A2E39] ${
                  activeTool === 'vline' ? 'text-[#60A5FA] font-semibold' : ''
                }`}
              >
                Vertical Line
              </button>
            </div>
          )}
        </div>

        {/* 3. Fib Retracement */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('fib');
            setFlyout(null);
          }}
          aria-label="Fib Retracement"
          title="Fib Retracement"
          aria-pressed={activeTool === 'fib'}
          className={btnCls(activeTool === 'fib')}
        >
          <FibGlyph />
        </button>

        {/* 4. Pattern / Connected Nodes */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('pattern');
            setFlyout(null);
          }}
          aria-label="Pattern Polyline"
          title="Pattern Polyline (Click 4 points)"
          aria-pressed={activeTool === 'pattern'}
          className={btnCls(activeTool === 'pattern')}
        >
          <PatternGlyph />
        </button>

        {/* 5. Long / Short Position Tool */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('longshort');
            setFlyout(null);
          }}
          aria-label="Long / Short Position Risk Reward"
          title="Long / Short Position (Drag Entry to Target)"
          aria-pressed={activeTool === 'longshort'}
          className={btnCls(activeTool === 'longshort')}
        >
          <LongShortGlyph />
        </button>

        {/* 6. Rectangle / Zone Box */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('rect');
            setFlyout(null);
          }}
          aria-label="Rectangle Zone"
          title="Rectangle / Supply-Demand Zone"
          aria-pressed={activeTool === 'rect'}
          className={btnCls(activeTool === 'rect')}
        >
          <RectGlyph />
        </button>

        {/* 7. Text Annotation */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('text');
            setFlyout(null);
          }}
          aria-label="Text Annotation"
          title="Text Note"
          aria-pressed={activeTool === 'text'}
          className={btnCls(activeTool === 'text')}
        >
          <Type className="w-4 h-4" />
        </button>

        {/* 8. Sticker / Signal Markers */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              onSelectTool('sticker');
              setFlyout((f) => (f === 'stickers' ? null : 'stickers'));
            }}
            aria-label="Chart Markers & Icons"
            title="Buy/Sell Arrow & Marker Icons"
            aria-pressed={activeTool === 'sticker'}
            className={btnCls(activeTool === 'sticker')}
          >
            <Smile className="w-4 h-4" />
            <ChevronRight className="w-2.5 h-2.5 absolute bottom-0.5 right-0.5 opacity-65" />
          </button>

          {flyout === 'stickers' && (
            <div className="fixed left-12 top-64 z-50 w-40 rounded-md border border-[#2A2B30] bg-[#1C1D22] py-1 shadow-xl text-xs text-[#D1D4DC]">
              {(
                [
                  { id: 'up', label: 'Buy Arrow Up' },
                  { id: 'down', label: 'Sell Arrow Down' },
                  { id: 'star', label: 'Star Marker' },
                  { id: 'flag', label: 'Flag Marker' },
                ] as { id: StickerKind; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectSticker(item.id);
                    onSelectTool('sticker');
                    setFlyout(null);
                  }}
                  className={`w-full px-3 py-1.5 text-left hover:bg-[#2A2E39] ${
                    selectedSticker === item.id && activeTool === 'sticker'
                      ? 'text-[#60A5FA] font-semibold'
                      : ''
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="w-6 h-px my-1 bg-[#2A2B30]" />

        {/* 9. Freehand Brush / Highlight */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('brush');
            setFlyout(null);
          }}
          aria-label="Freehand Brush"
          title="Freehand Brush Draw"
          aria-pressed={activeTool === 'brush'}
          className={btnCls(activeTool === 'brush')}
        >
          <BrushSparkleGlyph />
        </button>

        {/* 10. Measure / Ruler */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('range');
            setFlyout(null);
          }}
          aria-label="Price Range Measure"
          title="Measure Price & Bars"
          aria-pressed={activeTool === 'range'}
          className={btnCls(activeTool === 'range')}
        >
          <Ruler className="w-4 h-4" />
        </button>

        {/* 11. Zoom In Box */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('zoombox');
            setFlyout(null);
          }}
          aria-label="Zoom In Tool"
          title="Zoom In (Click or Drag Area)"
          aria-pressed={activeTool === 'zoombox'}
          className={btnCls(activeTool === 'zoombox')}
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        <div className="w-6 h-px my-1 bg-[#2A2B30]" />

        {/* 12. Magnet Mode (White active surface matching screenshot) */}
        <button
          type="button"
          onClick={onToggleMagnet}
          aria-label="Toggle OHLC Magnet Snap"
          title="OHLC Magnet Snap"
          aria-pressed={magnetEnabled}
          className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${
            magnetEnabled
              ? 'bg-[#F1F5F9] text-[#131315]'
              : 'text-[#9BA1AE] hover:text-white hover:bg-[#232429]'
          }`}
        >
          <Magnet className="w-4 h-4" />
        </button>

        {/* 13. Stay in Drawing Mode */}
        <button
          type="button"
          onClick={onToggleStayInDrawing}
          aria-label="Stay in Drawing Mode"
          title="Stay in Drawing Mode"
          aria-pressed={stayInDrawingMode}
          className={btnCls(stayInDrawingMode)}
        >
          <StayDrawingGlyph />
        </button>

        {/* 14. Lock All Drawings */}
        <button
          type="button"
          onClick={onToggleLockDrawings}
          aria-label={drawingsLocked ? 'Unlock All Drawings' : 'Lock All Drawings'}
          title={drawingsLocked ? 'Unlock All Drawings' : 'Lock All Drawings'}
          aria-pressed={drawingsLocked}
          className={btnCls(drawingsLocked)}
        >
          {drawingsLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
        </button>

        {/* 15. Hide All Drawings */}
        <button
          type="button"
          onClick={onToggleHideDrawings}
          aria-label={drawingsHidden ? 'Show All Drawings' : 'Hide All Drawings'}
          title={drawingsHidden ? 'Show All Drawings' : 'Hide All Drawings'}
          aria-pressed={drawingsHidden}
          className={btnCls(drawingsHidden)}
        >
          {drawingsHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>

      {/* 16. Undo & Remove / Trash */}
      <div className="flex flex-col items-center gap-0.5 pt-1 border-t border-[#2A2B30] w-full">
        <button
          type="button"
          onClick={onUndoDrawing}
          disabled={drawingCount === 0 || drawingsLocked}
          aria-label="Undo Last Drawing"
          title="Undo Last Drawing"
          className="w-8 h-7 flex items-center justify-center rounded text-[#9BA1AE] hover:text-white hover:bg-[#232429] disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onClearDrawings}
          disabled={drawingCount === 0 || drawingsLocked}
          aria-label="Clear All Drawings"
          title="Remove All Drawings"
          className="w-8 h-7 flex items-center justify-center rounded text-[#9BA1AE] hover:text-[#F23645] hover:bg-[#F23645]/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
};
