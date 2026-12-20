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
  FlaskConical,
  Link2,
} from 'lucide-react';
import type {
  AppSettings,
  ComputedWeekContext,
  FitnessStore,
  SaturdayMode,
} from '../types/fitness';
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

  const { settings, activeProfile } = store;
  const isMami = activeProfile === 'mami';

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

  const handleCopyLink = (profile: 'me' | 'mami') => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}${window.location.pathname}?profile=${profile}`;
    navigator.clipboard?.writeText(url).then(
      () => setStatusMsg({ type: 'ok', text: `Copied direct link for ${profile === 'mami' ? "Mami's Plan" : 'My Plan'}.` }),
      () => setStatusMsg({ type: 'err', text: 'Copy failed — copy the URL from your address bar.' })
    );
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
              Settings {isMami ? "• Mami's Plan" : '• My Plan'}
            </h2>
            <p className="text-xs text-muted">
              Stored locally in your browser. Zero accounts required.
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

        <div className="space-y-4">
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
              {settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>

          {/* Direct Bookmark Links */}
          <div className="rounded-2xl border border-sand bg-surface/60 p-3.5">
            <div className="mb-2 flex items-center gap-2">
              <Link2 className="h-4 w-4 text-accent" />
              <div className="text-sm font-medium text-main">Direct Profile Links</div>
            </div>
            <p className="mb-2.5 text-xs text-muted">
              Share or bookmark a direct URL so each phone opens its own plan automatically.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCopyLink('me')}
                className="rounded-xl border border-sand bg-elevated px-3 py-2 text-xs font-semibold text-main hover:border-accent"
              >
                Copy ?profile=me
              </button>
              <button
                type="button"
                onClick={() => handleCopyLink('mami')}
                className="rounded-xl border border-sand bg-elevated px-3 py-2 text-xs font-semibold text-success hover:border-success"
              >
                Copy ?profile=mami
              </button>
            </div>
          </div>

          {/* My Plan–only scheduling options */}
          {!isMami && (
            <>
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
                  Currently <strong className="text-main">Week {weekCtx.programWeek}</strong> ({weekCtx.phase} phase). Weeks 5 &amp; 11 halve strength sets.
                </p>
              </div>

              <div className="rounded-2xl border border-sand bg-surface/60 p-3.5">
                <div className="mb-1 flex items-center justify-between">
                  <div className="text-sm font-medium text-main">
                    This Week&apos;s Saturday Mode
                  </div>
                  <span className="rounded-full border border-sand bg-elevated px-2 py-0.5 text-[11px] font-medium text-muted">
                    {getOrdinalLabel(weekCtx.saturdayOrdinal)} Sat ({formatShortDate(weekCtx.saturdayDate)})
                  </span>
                </div>
                <p className="mb-3 text-xs text-muted">
                  Auto-detected: <strong className="text-main">{weekCtx.defaultSaturdayMode === 'off' ? 'Sat Off' : 'Sat Work'}</strong>
                  {weekCtx.saturdayIsOverridden ? ' (manually flipped).' : '.'}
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
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      weekCtx.saturdayMode === 'off'
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-sand bg-elevated text-main'
                    }`}
                  >
                    Sat Off (Long Run)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onToggleSaturdayOverride(
                        weekCtx.saturdayStr,
                        weekCtx.defaultSaturdayMode === 'work' ? null : 'work'
                      )
                    }
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      weekCtx.saturdayMode === 'work'
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-sand bg-elevated text-main'
                    }`}
                  >
                    Sat Work (45m)
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-sand bg-surface/60 p-3.5">
                <div className="mb-2 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-accent" />
                  <div className="text-sm font-medium text-main">Weekday Time-Slot</div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ timeSlotOption: 'A' })}
                    className={`rounded-xl border p-2.5 text-left ${
                      settings.timeSlotOption === 'A'
                        ? 'border-accent bg-accent-soft/70 text-main'
                        : 'border-sand bg-elevated text-main'
                    }`}
                  >
                    <div className="text-xs font-semibold text-accent">Option A • AM</div>
                    <div className="mt-0.5 text-[11px] text-muted">6:15 – 7:10 AM</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ timeSlotOption: 'B' })}
                    className={`rounded-xl border p-2.5 text-left ${
                      settings.timeSlotOption === 'B'
                        ? 'border-accent bg-accent-soft/70 text-main'
                        : 'border-sand bg-elevated text-main'
                    }`}
                  >
                    <div className="text-xs font-semibold text-accent">Option B • Split</div>
                    <div className="mt-0.5 text-[11px] text-muted">AM Run • PM Mat</div>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Simulate Date Picker (Test Sat Off/Work, Intervals, Deload Weeks) */}
          <div className="rounded-2xl border border-sand bg-surface/60 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-accent" />
                <label htmlFor="simulate-date" className="text-sm font-medium text-main">
                  Simulate Date
                </label>
              </div>
              {settings.simulatedDate && (
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ simulatedDate: null })}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  Reset to Today
                </button>
              )}
            </div>
            <input
              id="simulate-date"
              type="date"
              value={settings.simulatedDate ?? ''}
              onChange={(e) =>
                onUpdateSettings({ simulatedDate: e.target.value || null })
              }
              className="w-full rounded-xl border border-sand bg-elevated px-3 py-2 text-sm text-main outline-none focus:border-accent"
            />
            <p className="mt-1.5 text-xs text-muted">
              {settings.simulatedDate
                ? `Previewing ${settings.simulatedDate} (Week ${weekCtx.programWeek} • ${weekCtx.phase}).`
                : 'Preview any Saturday ordinal, Wednesday interval, or Week 5/11 Deload.'}
            </p>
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
                <div className="text-xs font-semibold text-main">Gentle Chimes</div>
                <div className="text-[11px] text-muted">
                  {settings.audioEnabled ? 'On' : 'Muted'}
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
                  {settings.voiceCuesEnabled ? 'On' : 'Off'}
                </div>
              </div>
            </button>
          </div>

          {/* JSON Backup & Restore */}
          <div className="rounded-2xl border border-sand bg-surface/60 p-3.5">
            <div className="mb-1.5 text-sm font-medium text-main">Backup &amp; Restore</div>
            <p className="mb-3 text-xs text-muted">
              Exports both profiles, check-ins, weigh-ins, and settings as one portable JSON file.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  exportStoreJson(store);
                  setStatusMsg({ type: 'ok', text: 'JSON backup downloaded.' });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sand bg-elevated px-3.5 py-2 text-xs font-semibold text-main"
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

          <div className="flex items-center justify-between border-t border-sand pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-accent"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset local data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-accent">Clear everything?</span>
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
