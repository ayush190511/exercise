/**
 * Offline synthesized Web Audio chimes + optional Web Speech API voice cues.
 * Zero external audio files required.
 */

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function unlockAudio(): void {
  getAudioContext();
}

function playTone(
  frequency: number,
  durationSec: number,
  volume = 0.14,
  type: OscillatorType = 'sine',
  delaySec = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export const soundCues = {
  tick(enabled: boolean) {
    if (!enabled) return;
    playTone(540, 0.055, 0.06, 'triangle');
  },
  tempoLower(enabled: boolean) {
    if (!enabled) return;
    playTone(392, 0.12, 0.1, 'sine'); // G4
  },
  tempoHold(enabled: boolean) {
    if (!enabled) return;
    playTone(440, 0.14, 0.1, 'sine'); // A4
  },
  tempoLift(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.14, 0.12, 'sine'); // C5
  },
  countdownBeep(enabled: boolean) {
    if (!enabled) return;
    playTone(620, 0.1, 0.1, 'sine');
  },
  goChime(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.18, 0.14, 'sine', 0);
    playTone(659.25, 0.25, 0.14, 'sine', 0.12);
    playTone(783.99, 0.38, 0.15, 'sine', 0.24);
  },
  halfwayChime(enabled: boolean) {
    if (!enabled) return;
    playTone(587.33, 0.22, 0.13, 'sine', 0);
    playTone(739.99, 0.32, 0.13, 'sine', 0.16);
  },
  intervalHard(enabled: boolean) {
    if (!enabled) return;
    playTone(659.25, 0.16, 0.16, 'triangle', 0);
    playTone(880, 0.28, 0.16, 'triangle', 0.14);
  },
  intervalEasy(enabled: boolean) {
    if (!enabled) return;
    playTone(587.33, 0.22, 0.13, 'sine', 0);
    playTone(440, 0.35, 0.13, 'sine', 0.18);
  },
  completeChime(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.22, 0.14, 'sine', 0);
    playTone(659.25, 0.22, 0.14, 'sine', 0.14);
    playTone(783.99, 0.28, 0.15, 'sine', 0.28);
    playTone(1046.5, 0.55, 0.14, 'sine', 0.44);
  },
  contractRelax(enabled: boolean) {
    if (!enabled) return;
    playTone(392, 0.32, 0.12, 'sine', 0);
    playTone(493.88, 0.42, 0.11, 'sine', 0.2);
  },
  speak(text: string, enabled: boolean) {
    if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.02;
      utter.pitch = 1.0;
      utter.volume = 0.9;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis failure on unsupported devices
    }
  },
  stopSpeech() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // noop
    }
  },
};
