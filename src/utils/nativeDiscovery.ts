export interface DiscoveredNativeDevice {
  name: string;
  ip: string;
  port: number;
  url: string;
  kind: 'samsung_ws' | 'lg_ws' | 'tasmota' | 'http';
  location?: string;
}

interface NativeHttpOptions {
  url: string;
  method: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}

interface NativeHttpResponse {
  status: number;
  body: string;
}

interface KendaliNativePlugin {
  discoverDevices(opts?: { timeoutMs?: number }): Promise<{ devices: DiscoveredNativeDevice[] }>;
  httpRequest(opts: NativeHttpOptions): Promise<NativeHttpResponse>;
}

interface CapacitorWindow extends Window {
  Capacitor?: {
    Plugins?: {
      KendaliDiscovery?: KendaliNativePlugin;
    };
    isNativePlatform?: () => boolean;
  };
}

function getNativePlugin(): KendaliNativePlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as CapacitorWindow).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.KendaliDiscovery || null;
}

export function isNativeDiscoveryAvailable(): boolean {
  return Boolean(getNativePlugin()?.discoverDevices);
}

export function isNativeHttpAvailable(): boolean {
  return Boolean(getNativePlugin()?.httpRequest);
}

export async function nativeDiscoverDevices(timeoutMs = 2800): Promise<DiscoveredNativeDevice[]> {
  const plugin = getNativePlugin();
  if (!plugin) return [];
  try {
    const res = await plugin.discoverDevices({ timeoutMs });
    return Array.isArray(res?.devices) ? res.devices : [];
  } catch {
    return [];
  }
}

export async function nativeHttpRequest(opts: NativeHttpOptions): Promise<NativeHttpResponse> {
  const plugin = getNativePlugin();
  if (!plugin) {
    throw new Error('Native HTTP plugin unavailable');
  }
  return plugin.httpRequest(opts);
}
