import React, { useState } from 'react';
import { Palette, RotateCcw, ShieldCheck, UserCog, X } from 'lucide-react';
import { AccountSettings, CandleColorSettings } from '../types/market';

interface ChartSettingsModalProps {
  open: boolean;
  isDarkCanvas: boolean;
  candleColors: CandleColorSettings;
  accountSettings: AccountSettings;
  userDisplayName: string | null;
  userEmail: string | null;
  onChangeCandleColors: (next: CandleColorSettings) => void;
  onChangeAccountSettings: (next: AccountSettings) => void;
  onResetAccountBalance: (startingBalance: number) => void;
  onResetSidebarWidth: () => void;
  onOpenSignIn: () => void;
  onSignOut: () => void;
  onToggleCanvasTheme: () => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

interface ColorPreset {
  id: string;
  label: string;
  upColor: string;
  downColor: string;
  upWickColor: string;
  downWickColor: string;
  showBorders: boolean;
}

const PRESETS: ColorPreset[] = [
  {
    id: 'tv-green-red',
    label: 'Green / Red',
    upColor: '#089981',
    downColor: '#F23645',
    upWickColor: '#089981',
    downWickColor: '#F23645',
    showBorders: false,
  },
  {
    id: 'white-blue',
    label: 'White / Blue',
    upColor: '#FFFFFF',
    downColor: '#2962FF',
    upWickColor: '#0F172A',
    downWickColor: '#0F172A',
    showBorders: true,
  },
  {
    id: 'emerald-rose',
    label: 'Emerald / Rose',
    upColor: '#10B981',
    downColor: '#FB7185',
    upWickColor: '#10B981',
    downWickColor: '#FB7185',
    showBorders: false,
  },
  {
    id: 'cyan-amber',
    label: 'Cyan / Amber',
    upColor: '#06B6D4',
    downColor: '#F59E0B',
    upWickColor: '#06B6D4',
    downWickColor: '#F59E0B',
    showBorders: false,
  },
  {
    id: 'mono',
    label: 'Monochrome',
    upColor: '#E2E8F0',
    downColor: '#475569',
    upWickColor: '#94A3B8',
    downWickColor: '#64748B',
    showBorders: true,
  },
];

const BALANCE_PRESETS = [10_000, 50_000, 100_000, 250_000];

export const ChartSettingsModal: React.FC<ChartSettingsModalProps> = ({
  open,
  isDarkCanvas,
  candleColors,
  accountSettings,
  userDisplayName,
  userEmail,
  onChangeCandleColors,
  onChangeAccountSettings,
  onResetAccountBalance,
  onResetSidebarWidth,
  onOpenSignIn,
  onSignOut,
  onToggleCanvasTheme,
  onResetDefaults,
  onClose,
}) => {
  const [tab, setTab] = useState<'candles' | 'account'>('candles');
  const [accountSavedMsg, setAccountSavedMsg] = useState<string | null>(null);

  if (!open) return null;

  const effectiveUp = candleColors.customEnabled
    ? candleColors.upColor
    : isDarkCanvas
      ? '#089981'
      : '#FFFFFF';
  const effectiveDown = candleColors.customEnabled
    ? candleColors.downColor
    : isDarkCanvas
      ? '#F23645'
      : '#2962FF';
  const effectiveUpWick = candleColors.customEnabled
    ? candleColors.upWickColor
    : isDarkCanvas
      ? '#089981'
      : '#0F172A';
  const effectiveDownWick = candleColors.customEnabled
    ? candleColors.downWickColor
    : isDarkCanvas
      ? '#F23645'
      : '#0F172A';
  const effectiveBorders = candleColors.customEnabled
    ? candleColors.showBorders
    : !isDarkCanvas;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chart Appearance & Account Settings"
      className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-16 px-4 bg-black/55"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-slate-200 dark:border-[#2A2E39] bg-white dark:bg-[#1E222D] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-[#2A2E39]">
          <div className="flex items-center gap-2">
            {tab === 'candles' ? (
              <Palette className="w-4 h-4 text-[#2962FF]" />
            ) : (
              <UserCog className="w-4 h-4 text-[#2962FF]" />
            )}
            <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
              Candle Colors & Chart Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Chart Settings"
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-500 dark:text-[#787B86]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Settings Category Tabs */}
        <div className="grid grid-cols-2 gap-1 px-4 pt-3">
          <button
            type="button"
            onClick={() => setTab('candles')}
            className={`py-1.5 rounded text-xs font-semibold transition-colors ${
              tab === 'candles'
                ? 'bg-[#2962FF] text-white'
                : 'bg-slate-100 dark:bg-[#131722] text-slate-600 dark:text-[#8A8D98]'
            }`}
          >
            Candle Colors
          </button>
          <button
            type="button"
            onClick={() => setTab('account')}
            className={`py-1.5 rounded text-xs font-semibold transition-colors ${
              tab === 'account'
                ? 'bg-[#2962FF] text-white'
                : 'bg-slate-100 dark:bg-[#131722] text-slate-600 dark:text-[#8A8D98]'
            }`}
          >
            Account Settings
          </button>
        </div>

        {tab === 'candles' ? (
          <div className="p-4 space-y-4 text-xs">
            {/* Live Mini Candle Preview */}
            <div
              className={`rounded-md border p-3 flex items-center justify-between ${
                isDarkCanvas
                  ? 'bg-[#131722] border-[#2A2E39] text-[#D1D4DC]'
                  : 'bg-white border-slate-200 text-slate-800'
              }`}
            >
              <div>
                <div className="font-semibold text-xs">Live Preview</div>
                <div className="text-[11px] opacity-70 mt-0.5">
                  {isDarkCanvas ? 'Dark Canvas' : 'Classic White Canvas'}
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex flex-col items-center gap-1">
                  <div className="relative h-10 w-4 flex items-center justify-center">
                    <div
                      className="w-[1.5px] h-10"
                      style={{ backgroundColor: effectiveUpWick }}
                    />
                    <div
                      className="absolute w-3 h-5 rounded-[1px]"
                      style={{
                        backgroundColor: effectiveUp,
                        border: effectiveBorders ? '1px solid #0F172A' : 'none',
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-medium opacity-75">Bullish</span>
                </div>

                <div className="flex flex-col items-center gap-1">
                  <div className="relative h-10 w-4 flex items-center justify-center">
                    <div
                      className="w-[1.5px] h-10"
                      style={{ backgroundColor: effectiveDownWick }}
                    />
                    <div
                      className="absolute w-3 h-5 rounded-[1px]"
                      style={{
                        backgroundColor: effectiveDown,
                        border: effectiveBorders ? '1px solid #0F172A' : 'none',
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-medium opacity-75">Bearish</span>
                </div>
              </div>
            </div>

            {/* Quick Color Presets */}
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-700 dark:text-[#D1D4DC]">
                Quick Presets
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {PRESETS.map((preset) => {
                  const isActive =
                    candleColors.customEnabled &&
                    candleColors.upColor.toUpperCase() === preset.upColor &&
                    candleColors.downColor.toUpperCase() === preset.downColor;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onChangeCandleColors({
                          customEnabled: true,
                          upColor: preset.upColor,
                          downColor: preset.downColor,
                          upWickColor: preset.upWickColor,
                          downWickColor: preset.downWickColor,
                          showBorders: preset.showBorders,
                        })
                      }
                      className={`flex items-center gap-2 px-2.5 py-2 rounded border text-left transition-colors ${
                        isActive
                          ? 'border-[#2962FF] bg-[#2962FF]/10 text-[#2962FF] dark:text-white font-semibold'
                          : 'border-slate-200 dark:border-[#2A2E39] hover:bg-slate-50 dark:hover:bg-[#2A2E39]/70 text-slate-700 dark:text-[#D1D4DC]'
                      }`}
                    >
                      <span className="flex items-center gap-0.5 shrink-0">
                        <span
                          className="w-2.5 h-3.5 rounded-[1px] border border-slate-400/50"
                          style={{ backgroundColor: preset.upColor }}
                        />
                        <span
                          className="w-2.5 h-3.5 rounded-[1px] border border-slate-400/50"
                          style={{ backgroundColor: preset.downColor }}
                        />
                      </span>
                      <span className="truncate text-[11px]">{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Color Pickers */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="flex items-center justify-between gap-2 p-2.5 rounded border border-slate-200 dark:border-[#2A2E39] bg-slate-50 dark:bg-[#131722] cursor-pointer">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-[#D1D4DC]">
                    Bullish (Up)
                  </div>
                  <div className="text-[10px] font-mono-tabular text-slate-500 dark:text-[#787B86] uppercase">
                    {effectiveUp}
                  </div>
                </div>
                <input
                  type="color"
                  aria-label="Bullish Candle Color"
                  value={effectiveUp}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChangeCandleColors({
                      customEnabled: true,
                      upColor: val,
                      downColor: effectiveDown,
                      upWickColor: val.toUpperCase() === '#FFFFFF' ? '#0F172A' : val,
                      downWickColor: effectiveDownWick,
                      showBorders: effectiveBorders,
                    });
                  }}
                  className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 p-2.5 rounded border border-slate-200 dark:border-[#2A2E39] bg-slate-50 dark:bg-[#131722] cursor-pointer">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-[#D1D4DC]">
                    Bearish (Down)
                  </div>
                  <div className="text-[10px] font-mono-tabular text-slate-500 dark:text-[#787B86] uppercase">
                    {effectiveDown}
                  </div>
                </div>
                <input
                  type="color"
                  aria-label="Bearish Candle Color"
                  value={effectiveDown}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChangeCandleColors({
                      customEnabled: true,
                      upColor: effectiveUp,
                      downColor: val,
                      upWickColor: effectiveUpWick,
                      downWickColor: val.toUpperCase() === '#FFFFFF' ? '#0F172A' : val,
                      showBorders: effectiveBorders,
                    });
                  }}
                  className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>
            </div>

            {/* Options Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700 dark:text-[#D1D4DC]">
                <input
                  type="checkbox"
                  checked={effectiveBorders}
                  onChange={(e) =>
                    onChangeCandleColors({
                      customEnabled: true,
                      upColor: effectiveUp,
                      downColor: effectiveDown,
                      upWickColor: effectiveUpWick,
                      downWickColor: effectiveDownWick,
                      showBorders: e.target.checked,
                    })
                  }
                  className="rounded border-slate-300 dark:border-[#363A45] text-[#2962FF] focus:ring-[#2962FF]"
                />
                <span>Show Candle Borders</span>
              </label>

              <button
                type="button"
                onClick={onToggleCanvasTheme}
                className="px-2.5 py-1 rounded border border-slate-200 dark:border-[#2A2E39] hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-700 dark:text-[#D1D4DC] font-medium transition-colors"
              >
                Switch to {isDarkCanvas ? 'White' : 'Dark'} Background
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-[#2A2E39]">
              <button
                type="button"
                onClick={onResetDefaults}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-slate-600 dark:text-[#787B86] hover:bg-slate-100 dark:hover:bg-[#2A2E39] hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Default</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded bg-[#2962FF] hover:bg-[#1E53E5] text-white font-semibold transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 space-y-4 text-xs">
            {/* Trader Auth Status */}
            <div className="rounded-md border border-slate-200 dark:border-[#2A2E39] bg-slate-50 dark:bg-[#131722] p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#089981] shrink-0" />
                  <span className="truncate">
                    {userDisplayName ?? 'Guest Workspace'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-[#8A8D98] truncate mt-0.5">
                  {userEmail ?? 'Local storage mode — sign in for cloud sync'}
                </div>
              </div>
              {userDisplayName ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-[#2A2E39] hover:bg-slate-200 dark:hover:bg-[#2A2E39] font-medium shrink-0"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSignIn();
                  }}
                  className="px-2.5 py-1 rounded bg-[#2962FF] hover:bg-[#1E53E5] text-white font-semibold shrink-0"
                >
                  Login / Register
                </button>
              )}
            </div>

            {/* Paper Account Starting Capital */}
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-700 dark:text-[#D1D4DC]">
                Paper Account Starting Balance
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {BALANCE_PRESETS.map((bal) => (
                  <button
                    key={bal}
                    type="button"
                    onClick={() =>
                      onChangeAccountSettings({
                        ...accountSettings,
                        startingBalance: bal,
                      })
                    }
                    className={`py-1.5 rounded border font-mono-tabular text-[11px] transition-colors ${
                      accountSettings.startingBalance === bal
                        ? 'border-[#2962FF] bg-[#2962FF]/15 text-[#2962FF] dark:text-white font-semibold'
                        : 'border-slate-200 dark:border-[#2A2E39] text-slate-700 dark:text-[#D1D4DC]'
                    }`}
                  >
                    ${(bal / 1000).toFixed(0)}K
                  </button>
                ))}
              </div>
            </div>

            {/* Default Units & Risk % */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="acct-default-units"
                  className="block font-semibold text-slate-700 dark:text-[#D1D4DC] mb-1"
                >
                  Default Order Units
                </label>
                <input
                  id="acct-default-units"
                  type="number"
                  step="any"
                  min="0.01"
                  value={accountSettings.defaultUnits}
                  onChange={(e) =>
                    onChangeAccountSettings({
                      ...accountSettings,
                      defaultUnits: Math.max(0.01, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full rounded border border-slate-300 dark:border-[#2A2E39] bg-slate-50 dark:bg-[#131722] px-2.5 py-1.5 font-mono-tabular text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="acct-default-risk"
                  className="block font-semibold text-slate-700 dark:text-[#D1D4DC] mb-1"
                >
                  Default Risk (%)
                </label>
                <input
                  id="acct-default-risk"
                  type="number"
                  step="0.25"
                  min="0.1"
                  max="25"
                  value={accountSettings.defaultRiskPercent}
                  onChange={(e) =>
                    onChangeAccountSettings({
                      ...accountSettings,
                      defaultRiskPercent: Math.max(
                        0.1,
                        Math.min(25, Number(e.target.value) || 1)
                      ),
                    })
                  }
                  className="w-full rounded border border-slate-300 dark:border-[#2A2E39] bg-slate-50 dark:bg-[#131722] px-2.5 py-1.5 font-mono-tabular text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {accountSavedMsg && (
              <p role="status" className="text-[11px] text-[#089981] font-medium">
                {accountSavedMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-[#2A2E39]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetAccountBalance(accountSettings.startingBalance);
                    setAccountSavedMsg(
                      `Paper balance reset to $${accountSettings.startingBalance.toLocaleString()}`
                    );
                  }}
                  className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-[#2A2E39] hover:bg-slate-100 dark:hover:bg-[#2A2E39] text-slate-700 dark:text-[#D1D4DC] font-medium"
                >
                  Reset Balance
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetSidebarWidth();
                    setAccountSavedMsg('Panel width reset to default.');
                  }}
                  className="px-2.5 py-1.5 rounded text-slate-600 dark:text-[#8A8D98] hover:text-white"
                >
                  Reset Panel Width
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded bg-[#2962FF] hover:bg-[#1E53E5] text-white font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
