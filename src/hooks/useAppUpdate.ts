import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export const APP_VERSION = '1.1.0';

export interface AppUpdateState {
  updateAvailable: boolean;
  checking: boolean;
  offlineReady: boolean;
  lastCheckedAt: number | null;
  statusMessage: string | null;
  applyUpdate: () => Promise<void>;
  checkForUpdate: () => Promise<void>;
  dismissUpdate: () => void;
}

export function useAppUpdate(): AppUpdateState {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [checking, setChecking] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const updateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setUpdateAvailable(true);
        setStatusMessage('Versi baru siap dipasang tanpa uninstall.');
      },
      onOfflineReady() {
        setOfflineReady(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        registrationRef.current = registration;
        setLastCheckedAt(Date.now());

        if (intervalRef.current) {
          window.clearInterval(intervalRef.current);
        }
        // Check for updates silently every 30 minutes while app stays open
        intervalRef.current = window.setInterval(() => {
          void registration.update().catch(() => {});
        }, 30 * 60 * 1000);
      },
    });

    updateFnRef.current = updateSW;

    // Also re-check when user returns to app from home screen
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && registrationRef.current) {
        void registrationRef.current.update().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, []);

  const checkForUpdate = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      setStatusMessage('Browser ini belum mendukung pembaruan otomatis.');
      return;
    }

    setChecking(true);
    setStatusMessage(null);
    try {
      const reg =
        registrationRef.current || (await navigator.serviceWorker.getRegistration());
      if (!reg) {
        setStatusMessage('Aplikasi sudah berjalan pada versi terbaru.');
        return;
      }
      registrationRef.current = reg;
      await reg.update();
      setLastCheckedAt(Date.now());

      if (reg.waiting) {
        setUpdateAvailable(true);
        setStatusMessage('Pembaruan ditemukan dan siap diterapkan.');
      } else {
        setStatusMessage(`Sudah versi terbaru (v${APP_VERSION}).`);
      }
    } catch {
      setStatusMessage('Tidak dapat memeriksa pembaruan saat offline.');
    } finally {
      setChecking(false);
    }
  }, []);

  const applyUpdate = useCallback(async () => {
    if (updateFnRef.current) {
      await updateFnRef.current(true);
    } else if (registrationRef.current?.waiting) {
      registrationRef.current.waiting.postMessage({ type: 'SKIP_WAITING' });
      window.location.reload();
    } else {
      window.location.reload();
    }
  }, []);

  const dismissUpdate = useCallback(() => {
    setUpdateAvailable(false);
  }, []);

  return {
    updateAvailable,
    checking,
    offlineReady,
    lastCheckedAt,
    statusMessage,
    applyUpdate,
    checkForUpdate,
    dismissUpdate,
  };
}
