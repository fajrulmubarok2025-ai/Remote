import { useEffect, useState } from 'react';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
  chargingTime: number;
  dischargingTime: number;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void;
}

interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<BatteryManagerLike>;
}

export interface BatteryInfo {
  supported: boolean;
  level: number; // 0..100
  charging: boolean;
}

export function useBatteryStatus(): BatteryInfo {
  const [battery, setBattery] = useState<BatteryInfo>({
    supported: false,
    level: 100,
    charging: false,
  });

  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as NavigatorWithBattery;
    if (typeof nav.getBattery !== 'function') return;

    let mounted = true;
    let manager: BatteryManagerLike | null = null;

    const sync = () => {
      if (!mounted || !manager) return;
      setBattery({
        supported: true,
        level: Math.round(manager.level * 100),
        charging: manager.charging,
      });
    };

    nav
      .getBattery()
      .then((bm) => {
        if (!mounted) return;
        manager = bm;
        sync();
        bm.addEventListener('levelchange', sync);
        bm.addEventListener('chargingchange', sync);
      })
      .catch(() => {
        // Silently ignore if browser blocks Battery API
      });

    return () => {
      mounted = false;
      if (manager) {
        manager.removeEventListener('levelchange', sync);
        manager.removeEventListener('chargingchange', sync);
      }
    };
  }, []);

  return battery;
}
