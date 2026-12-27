import type { BackupPayload, BridgeType, ElectronicDevice } from '../types/remote';
import { isNativeHttpAvailable, nativeHttpRequest } from './nativeDiscovery';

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

/** Convert address + command into a valid 32-bit NEC hex payload (0xXXXXXXXX) for Tasmota IRSend. */
export function generateNec32Code(address: string, command: string): string {
  const cleanAddr = address.replace(/^0x/i, '').replace(/[^0-9a-f]/gi, '').padStart(4, '0').slice(0, 4);
  const lowCmd = commandToSamsungNecByte(command);
  if (lowCmd !== null) {
    const inv = (~lowCmd) & 0xff;
    return `0x${cleanAddr.toUpperCase()}${lowCmd.toString(16).toUpperCase().padStart(2, '0')}${inv.toString(16).toUpperCase().padStart(2, '0')}`;
  }
  let hash = 0;
  for (let i = 0; i < command.length; i++) {
    hash = (hash * 33 + command.charCodeAt(i)) & 0xff;
  }
  const inv = (~hash) & 0xff;
  return `0x${cleanAddr.toUpperCase()}${hash.toString(16).toUpperCase().padStart(2, '0')}${inv.toString(16).toUpperCase().padStart(2, '0')}`;
}

function commandToSamsungNecByte(command: string): number | null {
  const c = command.toLowerCase();
  if (c.includes('daya')) return 0x40;
  if (c.includes('bisu') || c.includes('mute') || c.includes('suara aktif')) return 0xf0;
  if (c.includes('volume +') || c.includes('vol +')) return 0xe0;
  if (c.includes('volume -') || c.includes('vol -')) return 0xd0;
  if (c.includes('channel +') || c.includes('ch +')) return 0x48;
  if (c.includes('channel -') || c.includes('ch -')) return 0x08;
  if (c.includes('navigasi atas')) return 0x06;
  if (c.includes('navigasi bawah')) return 0x86;
  if (c.includes('navigasi kiri')) return 0xa6;
  if (c.includes('navigasi kanan')) return 0x46;
  if (c === 'ok' || c.includes('pilih')) return 0x16;
  if (c.includes('kembali')) return 0x1a;
  if (c.includes('home') || c.includes('beranda')) return 0x9e;
  if (c.includes('sumber') || c.includes('input')) return 0x80;
  if (c.includes('menu')) return 0x58;
  return null;
}

export function mapCommandToSamsungKey(command: string): string {
  const c = command.toLowerCase();
  if (c.includes('daya')) return 'KEY_POWER';
  if (c.includes('bisu') || c.includes('mute') || c.includes('suara aktif')) return 'KEY_MUTE';
  if (c.includes('volume +') || c.includes('vol +')) return 'KEY_VOLUP';
  if (c.includes('volume -') || c.includes('vol -')) return 'KEY_VOLDOWN';
  if (c.includes('channel +') || c.includes('ch +')) return 'KEY_CHUP';
  if (c.includes('channel -') || c.includes('ch -')) return 'KEY_CHDOWN';
  if (c.includes('navigasi atas')) return 'KEY_UP';
  if (c.includes('navigasi bawah')) return 'KEY_DOWN';
  if (c.includes('navigasi kiri')) return 'KEY_LEFT';
  if (c.includes('navigasi kanan')) return 'KEY_RIGHT';
  if (c === 'ok' || c.includes('pilih')) return 'KEY_ENTER';
  if (c.includes('kembali')) return 'KEY_RETURN';
  if (c.includes('home') || c.includes('beranda')) return 'KEY_HOME';
  if (c.includes('sumber') || c.includes('input')) return 'KEY_SOURCE';
  if (c.includes('menu') || c.includes('epg')) return 'KEY_MENU';
  if (c.includes('putar') || c.includes('play')) return 'KEY_PLAY';
  if (c.includes('jeda') || c.includes('pause')) return 'KEY_PAUSE';
  if (c.includes('berhenti') || c.includes('stop')) return 'KEY_STOP';
  if (c.includes('maju')) return 'KEY_FF';
  if (c.includes('mundur')) return 'KEY_REWIND';
  const digitMatch = c.match(/^angka\s*(\d)$/);
  if (digitMatch) return `KEY_${digitMatch[1]}`;
  return 'KEY_ENTER';
}

export function inferBridgeType(device: Pick<ElectronicDevice, 'bridgeType' | 'webhookUrl'>): BridgeType {
  if (device.bridgeType) return device.bridgeType;
  const url = (device.webhookUrl || '').toLowerCase();
  if (url.startsWith('ws://') || url.startsWith('wss://')) {
    if (url.includes(':3000')) return 'lg_ws';
    return 'samsung_ws';
  }
  if (url.includes('/cm')) return 'tasmota';
  if (url.includes('/api/webhook')) return 'homeassistant';
  if (url.includes('/api/ir')) return 'esp';
  return 'custom';
}

export function isDeviceConnected(device: Pick<ElectronicDevice, 'webhookUrl'>): boolean {
  return Boolean(device.webhookUrl?.trim());
}

export function getConnectionLabel(device: Pick<ElectronicDevice, 'webhookUrl' | 'bridgeType'>): string {
  if (!device.webhookUrl?.trim()) return 'Lokal (Simulasi)';
  const type = inferBridgeType(device);
  switch (type) {
    case 'tasmota':
      return 'Tasmota IR';
    case 'esp':
      return 'ESP IR Hub';
    case 'homeassistant':
      return 'Home Assistant';
    case 'samsung_ws':
      return 'Samsung TV (WS)';
    case 'lg_ws':
      return 'LG WebOS (WS)';
    default:
      return 'HTTP Bridge';
  }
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

/** Build the concrete Tasmota IRSend endpoint from any pasted Tasmota IP or /cm URL. */
export function buildTasmotaIrUrl(rawUrl: string, nec32Code: string): string {
  const base = rawUrl.trim().replace(/\/cm\?.*$/i, '').replace(/\/+$/, '');
  const payload = JSON.stringify({
    Protocol: 'NEC',
    Bits: 32,
    Data: nec32Code,
  });
  return `${base}/cm?cmnd=${encodeURIComponent(`IRSend ${payload}`)}`;
}

/** Send a Samsung Tizen Smart TV WebSocket key command. */
function sendSamsungWsCommand(
  wsUrl: string,
  command: string,
  token?: string
): Promise<{ status: 'terkirim' | 'gagal'; detail?: string; newToken?: string }> {
  return new Promise((resolve) => {
    const cleanBase = wsUrl.trim().replace(/\?.*$/, '');
    const appName = btoa('Kendali');
    const url = `${cleanBase}?name=${encodeURIComponent(appName)}${token ? `&token=${encodeURIComponent(token)}` : ''}`;
    let settled = false;

    const finish = (res: { status: 'terkirim' | 'gagal'; detail?: string; newToken?: string }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        ws.close();
      } catch {
        // Ignore close errors
      }
      resolve(res);
    };

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      resolve({ status: 'gagal', detail: 'WebSocket diblokir browser' });
      return;
    }

    const timer = window.setTimeout(() => {
      finish({ status: 'gagal', detail: 'Timeout TV' });
    }, 3500);

    ws.onopen = () => {
      const key = mapCommandToSamsungKey(command);
      ws.send(
        JSON.stringify({
          method: 'ms.remote.control',
          params: {
            Cmd: 'Click',
            DataOfCmd: key,
            Option: 'false',
            TypeOfRemote: 'SendRemoteKey',
          },
        })
      );
      // Allow TV a brief moment to respond with pairing token if first time
      window.setTimeout(() => finish({ status: 'terkirim', detail: key }), 350);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as {
          event?: string;
          data?: { token?: string };
        };
        if (msg.event === 'ms.channel.connect' && msg.data?.token) {
          finish({ status: 'terkirim', detail: 'Pairing OK', newToken: msg.data.token });
        }
      } catch {
        // Ignore non-JSON frames
      }
    };

    ws.onerror = () => {
      finish({
        status: 'gagal',
        detail:
          window.location.protocol === 'https:' && wsUrl.startsWith('ws://')
            ? 'Gunakan APK Android untuk ws://'
            : 'TV menolak / tidak terjangkau',
      });
    };
  });
}

/** Send an LG webOS SSAP WebSocket command. */
function sendLgWsCommand(
  wsUrl: string,
  command: string,
  clientKey?: string
): Promise<{ status: 'terkirim' | 'gagal'; detail?: string; newToken?: string }> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: { status: 'terkirim' | 'gagal'; detail?: string; newToken?: string }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        ws.close();
      } catch {
        // Ignore
      }
      resolve(res);
    };

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl.trim());
    } catch {
      resolve({ status: 'gagal', detail: 'WebSocket diblokir browser' });
      return;
    }

    const timer = window.setTimeout(() => finish({ status: 'gagal', detail: 'Timeout TV' }), 3500);

    const mapLgUri = (cmd: string): string => {
      const c = cmd.toLowerCase();
      if (c.includes('daya mati') || c === 'daya') return 'ssap://system/turnOff';
      if (c.includes('volume +') || c.includes('vol +')) return 'ssap://audio/volumeUp';
      if (c.includes('volume -') || c.includes('vol -')) return 'ssap://audio/volumeDown';
      if (c.includes('bisu') || c.includes('mute')) return 'ssap://audio/setMute';
      if (c.includes('channel +') || c.includes('ch +')) return 'ssap://tv/channelUp';
      if (c.includes('channel -') || c.includes('ch -')) return 'ssap://tv/channelDown';
      if (c.includes('putar') || c.includes('play')) return 'ssap://media.controls/play';
      if (c.includes('jeda') || c.includes('pause')) return 'ssap://media.controls/pause';
      return 'ssap://system.notifications/createToast';
    };

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'register',
          id: 'reg_1',
          payload: clientKey ? { 'client-key': clientKey } : {},
        })
      );
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as {
          type?: string;
          payload?: { 'client-key'?: string };
        };
        if (msg.type === 'registered') {
          const uri = mapLgUri(command);
          const payload = uri.includes('createToast')
            ? { message: `Kendali: ${command}` }
            : uri.includes('setMute')
              ? { mute: command.toLowerCase().includes('bisu') }
              : {};
          ws.send(JSON.stringify({ type: 'request', id: 'cmd_1', uri, payload }));
          window.setTimeout(
            () =>
              finish({
                status: 'terkirim',
                detail: 'webOS OK',
                newToken: msg.payload?.['client-key'],
              }),
            250
          );
        }
      } catch {
        // Ignore parse error
      }
    };

    ws.onerror = () => {
      finish({
        status: 'gagal',
        detail:
          window.location.protocol === 'https:' && wsUrl.startsWith('ws://')
            ? 'Gunakan APK Android untuk ws://'
            : 'TV LG tidak terjangkau',
      });
    };
  });
}

async function performHttpRequest(
  url: string,
  method: 'GET' | 'POST',
  body?: string
): Promise<{ ok: boolean; status: number }> {
  if (isNativeHttpAvailable()) {
    const res = await nativeHttpRequest({
      url,
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
      body,
      timeoutMs: 3500,
    });
    return { ok: res.status >= 200 && res.status < 300, status: res.status };
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(url, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
      body: method === 'POST' ? body : undefined,
      signal: controller.signal,
    });
    return { ok: response.ok, status: response.status };
  } finally {
    window.clearTimeout(timeout);
  }
}

/**
 * Send a real command to a configured local IR blaster (Tasmota / ESP32),
 * Home Assistant webhook, Smart TV WebSocket (Samsung Tizen / LG webOS),
 * or custom HTTP endpoint.
 */
export async function dispatchWebhookCommand(
  device: ElectronicDevice,
  command: string,
  code: string
): Promise<{ status: 'lokal' | 'terkirim' | 'gagal'; detail?: string; newToken?: string }> {
  const url = device.webhookUrl?.trim();
  if (!url) {
    return { status: 'lokal' };
  }

  const bridge = inferBridgeType(device);

  if (bridge === 'samsung_ws') {
    return sendSamsungWsCommand(url, command, device.wsToken);
  }

  if (bridge === 'lg_ws') {
    return sendLgWsCommand(url, command, device.wsToken);
  }

  try {
    if (bridge === 'tasmota') {
      const nec32 = generateNec32Code(device.irAddress, command);
      const tasmotaUrl = buildTasmotaIrUrl(url, nec32);
      const res = await performHttpRequest(tasmotaUrl, 'GET');
      return res.ok
        ? { status: 'terkirim', detail: `Tasmota ${nec32}` }
        : { status: 'gagal', detail: `HTTP ${res.status}` };
    }

    const method = bridge === 'esp' || bridge === 'homeassistant' ? 'POST' : device.webhookMethod || 'POST';
    const targetUrl =
      method === 'GET'
        ? `${url}${url.includes('?') ? '&' : '?'}cmd=${encodeURIComponent(command)}&code=${encodeURIComponent(code)}`
        : url;

    const payload =
      bridge === 'homeassistant'
        ? JSON.stringify({
            device_id: device.id,
            device_name: device.name,
            brand: device.brand,
            category: device.category,
            command,
            ir_code: code,
            power: device.power,
            state: device.state,
          })
        : JSON.stringify({
            deviceId: device.id,
            deviceName: device.name,
            brand: device.brand,
            category: device.category,
            protocol: 'NEC',
            command,
            irCode: code,
            nec32: generateNec32Code(device.irAddress, command),
            power: device.power,
            state: device.state,
          });

    const res = await performHttpRequest(targetUrl, method, method === 'POST' ? payload : undefined);
    if (res.ok) {
      return { status: 'terkirim', detail: `HTTP ${res.status}` };
    }
    return { status: 'gagal', detail: `HTTP ${res.status}` };
  } catch (err) {
    const message = err instanceof Error && err.name === 'AbortError' ? 'Timeout' : 'Tidak terjangkau';
    return { status: 'gagal', detail: message };
  }
}

/** Test connectivity against an HTTP bridge URL or Smart TV WebSocket URL. */
export async function testDeviceConnection(
  url: string,
  bridgeType: BridgeType
): Promise<{ ok: boolean; message: string }> {
  const trimmed = url.trim();
  if (!trimmed) {
    return { ok: false, message: 'Masukkan IP atau URL terlebih dahulu.' };
  }

  if (bridgeType === 'samsung_ws' || bridgeType === 'lg_ws' || /^wss?:\/\//i.test(trimmed)) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean, message: string) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        try {
          ws.close();
        } catch {
          // Ignore
        }
        resolve({ ok, message });
      };
      let ws: WebSocket;
      try {
        ws = new WebSocket(trimmed);
      } catch {
        resolve({
          ok: false,
          message:
            window.location.protocol === 'https:' && trimmed.startsWith('ws://')
              ? 'Browser HTTPS memblokir ws:// lokal. Gunakan APK Android (GitHub Actions) untuk pairing Smart TV langsung.'
              : 'Tidak bisa membuka koneksi WebSocket.',
        });
        return;
      }
      const timer = window.setTimeout(
        () => done(false, 'Waktu habis. Pastikan TV menyala dan satu Wi-Fi dengan HP.'),
        3200
      );
      ws.onopen = () => done(true, `WebSocket terhubung ke ${trimmed}. Simpan & coba tombol Tes!`);
      ws.onerror = () =>
        done(
          false,
          window.location.protocol === 'https:' && trimmed.startsWith('ws://')
            ? 'Browser HTTPS memblokir ws:// lokal. Gunakan APK Android (GitHub Actions).'
            : 'Tidak terjangkau. Periksa IP TV dan pastikan kontrol remote Wi-Fi aktif di TV.'
        );
    });
  }

  if (!/^https?:\/\//i.test(trimmed)) {
    return { ok: false, message: 'URL harus diawali http://, https://, atau ws://' };
  }

  try {
    const res = await performHttpRequest(trimmed, 'GET');
    if (res.ok || res.status === 405) {
      // 405 Method Not Allowed on GET means a POST-only webhook (e.g. Home Assistant / ESP) IS alive!
      return {
        ok: true,
        message:
          res.status === 405
            ? `Endpoint aktif (HTTP 405 — siap menerima perintah POST).`
            : `Terhubung ke ${trimmed} (HTTP ${res.status}).`,
      };
    }
    return {
      ok: false,
      message: `Perangkat merespons HTTP ${res.status}. Periksa alamat endpoint.`,
    };
  } catch {
    const isHttpsPage = window.location.protocol === 'https:';
    return {
      ok: false,
      message:
        isHttpsPage && trimmed.startsWith('http://')
          ? 'Browser HTTPS memblokir HTTP lokal. Gunakan APK Android (GitHub Actions) atau aktifkan HTTPS di bridge.'
          : 'Tidak terjangkau. Pastikan HP & perangkat berada di Wi-Fi yang sama dan IP sudah benar.',
    };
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

export function downloadBackupJson(payload: BackupPayload): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `kendali-backup-${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBackupJson(raw: string): BackupPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<BackupPayload>;
    if (!Array.isArray(parsed.devices) || !Array.isArray(parsed.scenarios)) {
      return null;
    }
    return {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      devices: parsed.devices,
      scenarios: parsed.scenarios,
      settings: parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {},
    };
  } catch {
    return null;
  }
}
