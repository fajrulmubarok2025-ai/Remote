import type { ElectronicDevice } from '../types/remote';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  return audioCtx;
}

/** Synthesize a crisp tactile mechanical key click using Web Audio API. */
export function playTactileClick(isPower = false) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isPower ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isPower ? 520 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(isPower ? 180 : 320, now + 0.035);
    gain.gain.setValueAtTime(isPower ? 0.08 : 0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  } catch {
    // Ignore audio errors on restricted environments
  }
}

export function triggerHaptic(ms = 14) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore if vibration blocked
    }
  }
}

/** Produce a deterministic NEC-like hex command code from device address + command name. */
export function generateIrCode(address: string, command: string): string {
  let hash = 0;
  for (let i = 0; i < command.length; i++) {
    hash = (hash * 31 + command.charCodeAt(i)) & 0xffff;
  }
  const suffix = hash.toString(16).toUpperCase().padStart(4, '0');
  return `${address.replace(/^0x/i, '0x')}${suffix}`;
}

export function formatRelativeTime(timestamp?: number): string {
  if (!timestamp) return 'Belum pernah';
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 10) return 'Baru saja';
  if (diffSec < 60) return `${diffSec} dtk lalu`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  return new Date(timestamp).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/** Send an optional real HTTP command to a local IR blaster / Home Assistant / Tasmota endpoint. */
export async function dispatchWebhookCommand(
  device: ElectronicDevice,
  command: string,
  code: string
): Promise<{ status: 'lokal' | 'terkirim' | 'gagal'; detail?: string }> {
  const url = device.webhookUrl?.trim();
  if (!url) {
    return { status: 'lokal' };
  }

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 3500);
    const method = device.webhookMethod || 'POST';

    const targetUrl =
      method === 'GET'
        ? `${url}${url.includes('?') ? '&' : '?'}cmd=${encodeURIComponent(command)}&code=${encodeURIComponent(code)}`
        : url;

    const response = await fetch(targetUrl, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
      body:
        method === 'POST'
          ? JSON.stringify({
              deviceId: device.id,
              deviceName: device.name,
              brand: device.brand,
              command,
              irCode: code,
              power: device.power,
              state: device.state,
            })
          : undefined,
      signal: controller.signal,
    });
    window.clearTimeout(timeout);

    if (response.ok) {
      return { status: 'terkirim', detail: `HTTP ${response.status}` };
    }
    return { status: 'gagal', detail: `HTTP ${response.status}` };
  } catch (err) {
    const message = err instanceof Error && err.name === 'AbortError' ? 'Timeout' : 'Tidak terjangkau';
    return { status: 'gagal', detail: message };
  }
}

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}
