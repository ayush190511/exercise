import React, { useRef, useState } from 'react';
import {
  X,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Download,
  Upload,
  RotateCcw,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { AppSettings, ComputedWeekContext, FitnessStore, SaturdayMode } from '../types/fitness';
import { exportStoreJson, parseImportedStore } from '../lib/storage';
import { getOrdinalLabel, formatShortDate } from '../lib/dateEngine';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  store: FitnessStore;
  weekCtx: ComputedWeekContext;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToggleSaturdayOverride: (saturdayStr: string, mode: SaturdayMode | null) => void;
  onImportStore: (imported: FitnessStore) => void;
  onResetAll: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  store,
  weekCtx,
  onUpdateSettings,
  onToggleSaturdayOverride,
  onImportStore,
  onResetAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  const { settings } = store;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedStore(String(reader.result ?? ''));
      if (parsed) {
        onImportStore(parsed);
        setStatusMsg({ type: 'ok', text: 'Backup restored successfully.' });
      } else {
        setStatusMsg({ type: 'err', text: 'Invalid JSON backup file.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings and schedule preferences"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-sand bg-elevated p-5 shadow-xl sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-main">
              Settings & Schedule
            </h2>
            <p className="text-xs text-muted">
              100% stored locally in your browser. Zero accounts required.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-sand bg-surface text-main hover:border-sand-strong"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Theme */}
          <div className="flex items-center justify-between rounded-2xl border border-sand bg-surface/60 p-3.5">
            <div className="flex items-center gap-3">
              {settings.theme === 'dark' ? (
                <Moon className="h-4 w-4 text-accent" />
              ) : (
                <Sun className="h-4 w-4 text-accent" />
              )}
              <div>
                <div className="text-sm font-medium text-main">Appearance</div>
                <div className="text-xs text-muted">
                  {settings.theme === 'dark' ? 'High-contrast dark mode' : 'Warm cream daylight mode'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              className="rounded-xl border border-sand bg-elevated px-3.5 py-1.5 text-xs font-semibold text-main hover:border-sand-strong"
            >
              Switch to {settings.theme === 'dark' ? 'Light' : 'Dark'}
            </button>
          </div>

          {/* Program Start Date */}
          <div className="rounded-2xl border border-sand bg-surface/60 p-3.5">
            <div className="mb-2 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-accent" />
              <label htmlFor="start-date" className="text-sm font-medium text-main">
                16-Week Program Start Date
              </label>
            </div>
            <input
              id="start-date"
              type="date"
              value={settings.programStartDate}
              onChange={(e) => {
                if (e.target.value) {
                  onUpdateSettings({ programStartDate: e.target.value });
                }
              }}
              className="w-full rounded-xl border border-sand bg-elevated px-3 py-2 text-sm text-main outline-none focus:border-accent"
            />
            <p className="mt-1.5 text-xs text-muted">
              Currently <strong className="text-main">Week {weekCtx.programWeek}</strong> ({weekCtx.phase} phase). Weeks 5 &amp; 11 automatically halve strength sets.
            </p>
          </div>

          {/* Saturday Work/Off Override */}
          <div className="rounded-2xl border border-sand bg-surface/60 p-3.5">
            <div className="mb-1 flex items-center justify-between">
              <div className="text-sm font-medium text-main">
                This Week&apos;s Saturday Mode
              </div>
              <span className="rounded-full bg-elevated px-2 py-0.5 text-[11px] font-medium text-muted border border-sand">
                {getOrdinalLabel(weekCtx.saturdayOrdinal)} Sat ({formatShortDate(weekCtx.saturdayDate)})
              </span>
            </div>
            <p className="mb-3 text-xs text-muted">
              Auto-detected as <strong className="text-main">{weekCtx.defaultSaturdayMode === 'off' ? 'Sat Off' : 'Sat Work'}</strong>
              {weekCtx.saturdayIsOverridden ? ' (manually flipped for this week).' : '.'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onToggleSaturdayOverride(
                    weekCtx.saturdayStr,
                    weekCtx.defaultSaturdayMode === 'off' ? null : 'off'
                  )
                }
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  weekCtx.saturdayMode === 'off'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-sand bg-elevated text-main hover:border-sand-strong'
                }`}
              >
                Sat Off (Long Run Sat)
              </button>
              <button
                type="button"
                onClick={() =>
                  onToggleSaturdayOverride(
                    weekCtx.saturdayStr,
                    weekCtx.defaultSaturdayMode === 'work' ? null : 'work'
                  )
                }
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  weekCtx.saturdayMode === 'work'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-sand bg-elevated text-main hover:border-sand-strong'
                }`}
              >
                Sat Work (45m Compact)
              </button>
            </div>
          </div>

          {/* Time-Slot Option A/B */}
          <div className="rounded-2xl border border-sand bg-surface/60 p-3.5">
            <div className="mb-2 flex items-center gap-2">
              <Clock className="h-4 w-4 text-accent" />
              <div className="text-sm font-medium text-main">Weekday Time-Slot Preference</div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ timeSlotOption: 'A' })}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  settings.timeSlotOption === 'A'
                    ? 'border-accent bg-accent-soft/70 text-main'
                    : 'border-sand bg-elevated text-main hover:border-sand-strong'
                }`}
              >
                <div className="text-xs font-semibold text-accent">Option A • All Morning</div>
                <div className="mt-0.5 text-[11px] text-muted">6:15 – 7:10 AM (Mon–Fri)</div>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ timeSlotOption: 'B' })}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  settings.timeSlotOption === 'B'
                    ? 'border-accent bg-accent-soft/70 text-main'
                    : 'border-sand bg-elevated text-main hover:border-sand-strong'
                }`}
              >
                <div className="text-xs font-semibold text-accent">Option B • Split Day</div>
                <div className="mt-0.5 text-[11px] text-muted">AM Run 6:30 • PM Mat 6:15</div>
              </button>
            </div>
          </div>

          {/* Audio & Voice Cues */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onUpdateSettings({ audioEnabled: !settings.audioEnabled })}
              className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left ${
                settings.audioEnabled
                  ? 'border-success bg-success-soft/60 text-success'
                  : 'border-sand bg-surface/60 text-muted'
              }`}
            >
              {settings.audioEnabled ? (
                <Volume2 className="h-4 w-4 shrink-0" />
              ) : (
                <VolumeX className="h-4 w-4 shrink-0" />
              )}
              <div>
                <div className="text-xs font-semibold text-main">Timer Chimes</div>
                <div className="text-[11px] text-muted">
                  {settings.audioEnabled ? 'On (Web Audio)' : 'Muted'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ voiceCuesEnabled: !settings.voiceCuesEnabled })
              }
              className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left ${
                settings.voiceCuesEnabled
                  ? 'border-success bg-success-soft/60 text-success'
                  : 'border-sand bg-surface/60 text-muted'
              }`}
            >
              {settings.voiceCuesEnabled ? (
                <Mic className="h-4 w-4 shrink-0" />
              ) : (
                <MicOff className="h-4 w-4 shrink-0" />
              )}
              <div>
                <div className="text-xs font-semibold text-main">Voice Cues</div>
                <div className="text-[11px] text-muted">
                  {settings.voiceCuesEnabled ? 'On (Speech API)' : 'Off'}
                </div>
              </div>
            </button>
          </div>

          {/* JSON Backup & Restore */}
          <div className="rounded-2xl border border-sand bg-surface/60 p-3.5">
            <div className="mb-2 text-sm font-medium text-main">Backup &amp; Restore</div>
            <p className="mb-3 text-xs text-muted">
              Export all check-ins, weigh-ins, notes, and settings to a portable JSON file.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  exportStoreJson(store);
                  setStatusMsg({ type: 'ok', text: 'JSON backup downloaded.' });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sand bg-elevated px-3.5 py-2 text-xs font-semibold text-main hover:border-sand-strong"
              >
                <Upload className="h-3.5 w-3.5" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
            {statusMsg && (
              <div
                className={`mt-2.5 flex items-center gap-1.5 text-xs font-medium ${
                  statusMsg.type === 'ok' ? 'text-success' : 'text-accent'
                }`}
              >
                {statusMsg.type === 'ok' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5" />
                )}
                {statusMsg.text}
              </div>
            )}
          </div>

          {/* Reset */}
          <div className="flex items-center justify-between border-t border-sand pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-accent"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset all local data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-accent">Delete all logs?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setConfirmReset(false);
                    setStatusMsg({ type: 'ok', text: 'All local data cleared.' });
                  }}
                  className="rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-white"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg border border-sand px-2.5 py-1 text-xs font-medium text-main"
                >
                  Cancel
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-sand bg-surface px-4 py-1.5 text-xs font-semibold text-main"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
