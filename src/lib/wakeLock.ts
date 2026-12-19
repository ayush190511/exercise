import { useEffect, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: string, listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

/**
 * Keeps the phone screen awake during active timers using the Screen Wake Lock API.
 * Gracefully degrades on browsers without Wake Lock support.
 */
export function useWakeLock(active: boolean): boolean {
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const nav = navigator as unknown as NavigatorWithWakeLock;
    if (!nav.wakeLock) return;

    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (!active || cancelled || document.visibilityState !== 'visible') return;
      try {
        sentinel = await nav.wakeLock!.request('screen');
        if (cancelled) {
          await sentinel.release();
          return;
        }
        setIsLocked(true);
        sentinel.addEventListener('release', () => {
          setIsLocked(false);
        });
      } catch {
        setIsLocked(false);
      }
    };

    const release = async () => {
      if (sentinel && !sentinel.released) {
        try {
          await sentinel.release();
        } catch {
          // noop
        }
      }
      sentinel = null;
      setIsLocked(false);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && active) {
        acquire();
      }
    };

    if (active) {
      acquire();
      document.addEventListener('visibilitychange', handleVisibility);
    } else {
      release();
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      release();
    };
  }, [active]);

  return isLocked;
}
