/**
 * Offline synthesized Web Audio chimes + optional Web Speech API voice cues.
 * Supports a calm, warm female voice preference for Mami's Plan.
 * Zero external audio files required.
 */

export type VoiceProfile = 'default' | 'female';

let sharedCtx: AudioContext | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function loadVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    cachedVoices = voices;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', () => {
      loadVoices();
    });
  } else {
    window.speechSynthesis.onvoiceschanged = () => {
      loadVoices();
    };
  }
}

const FEMALE_NAME_HINTS = [
  // Indian English & South Asian natural voices
  'neerja',
  'heera',
  'veena',
  'lekha',
  'aditi',
  'kavya',
  'swara',
  'riya',
  'priya',
  'sangeeta',
  'ishi',
  // Common iOS / macOS / Windows / Android / Chrome female English voices
  'samantha',
  'aria',
  'jenny',
  'zira',
  'sonia',
  'libby',
  'michelle',
  'emma',
  'ava',
  'allison',
  'karen',
  'moira',
  'tessa',
  'fiona',
  'serena',
  'kate',
  'martha',
  'victoria',
  'susan',
  'hazel',
  'linda',
  'eva',
  'catherine',
  'english female',
  'female',
];

const MALE_NAME_HINTS = [
  'male',
  'david',
  'mark',
  'george',
  'ravi',
  'prabhat',
  'daniel',
  'alex',
  'fred',
  'oliver',
  'james',
  'arthur',
  'thomas',
  'guy',
  'ryan',
  'christopher',
  'eric',
  'roger',
  'steffan',
  'andrew',
  'brian',
];

function scoreFemaleVoice(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  const lang = (voice.lang || '').toLowerCase();

  let score = 0;
  const isEnglish = lang.startsWith('en');
  if (!isEnglish) return -100;

  if (MALE_NAME_HINTS.some((hint) => name.includes(hint) && !name.includes('female'))) {
    score -= 40;
  }

  // Prefer natural/neural/enhanced voices when available
  if (name.includes('natural') || name.includes('neural') || name.includes('enhanced') || name.includes('premium')) {
    score += 20;
  }

  // Prefer explicit female voice hints
  const hintIndex = FEMALE_NAME_HINTS.findIndex((hint) => name.includes(hint));
  if (hintIndex !== -1) {
    score += 60 - Math.min(20, hintIndex * 0.4);
  }

  // Prefer warm Indian English slightly when matched as female
  if (lang === 'en-in' && hintIndex !== -1) {
    score += 18;
  } else if (lang === 'en-gb' || lang === 'en-us' || lang === 'en-au') {
    score += 5;
  }

  // Chrome's default "Google US English" is female on desktop
  if (name === 'google us english') {
    score += 35;
  }

  return score;
}

export function pickPreferredFemaleVoice(): SpeechSynthesisVoice | null {
  const voices = loadVoices();
  if (voices.length === 0) return null;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -999;

  for (const voice of voices) {
    const score = scoreFemaleVoice(voice);
    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }

  return bestScore > 0 ? best : null;
}

export function unlockAudio(): void {
  getAudioContext();
  loadVoices();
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
    playTone(392, 0.12, 0.1, 'sine');
  },
  tempoHold(enabled: boolean) {
    if (!enabled) return;
    playTone(440, 0.14, 0.1, 'sine');
  },
  tempoLift(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.14, 0.12, 'sine');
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
  speak(text: string, enabled: boolean, profile: VoiceProfile = 'default') {
    if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);

      if (profile === 'female') {
        const femaleVoice = pickPreferredFemaleVoice();
        if (femaleVoice) {
          utter.voice = femaleVoice;
          utter.lang = femaleVoice.lang;
          utter.rate = 0.92;
          utter.pitch = 1.03;
        } else {
          // Gentle warmer pitch fallback if device doesn't expose a labeled female voice
          utter.rate = 0.92;
          utter.pitch = 1.15;
        }
        utter.volume = 0.9;
      } else {
        utter.rate = 1.02;
        utter.pitch = 1.0;
        utter.volume = 0.9;
      }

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
