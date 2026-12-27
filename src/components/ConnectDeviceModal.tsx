import jsQR from 'jsqr';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  ImageUp,
  Loader2,
  Power,
  QrCode,
  Radio,
  Router,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { BRAND_PRESETS, CATEGORY_LABELS } from '../data/presets';
import type { BridgeType, ElectronicDevice } from '../types/remote';
import {
  inferBridgeType,
  testDeviceConnection,
} from '../utils/hardware';
import {
  isNativeDiscoveryAvailable,
  nativeDiscoverDevices,
} from '../utils/nativeDiscovery';

interface BarcodeResult {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<BarcodeResult[]>;
}

interface WindowWithBarcode extends Window {
  BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike;
}

interface ConnectDeviceModalProps {
  open: boolean;
  device: ElectronicDevice | null;
  onClose: () => void;
  onSaveConnection: (
    deviceId: string,
    patch: Partial<
      Pick<
        ElectronicDevice,
        'brand' | 'protocol' | 'webhookUrl' | 'webhookMethod' | 'bridgeType' | 'testUrl'
      >
    >
  ) => void;
  onQuickTestCommand?: (deviceId: string, command: string, togglePower?: boolean) => void;
}

type ConnectTab = 'manual' | 'qr' | 'scan';

interface BridgeTemplate {
  id: BridgeType;
  label: string;
  hint: string;
  scheme: 'http' | 'ws';
  port: string;
  path: string;
  testPath?: string;
  method: 'GET' | 'POST';
}

const BRIDGE_TEMPLATES: BridgeTemplate[] = [
  {
    id: 'tasmota',
    label: 'Tasmota IR',
    hint: 'Kirim IRSend otomatis via /cm',
    scheme: 'http',
    port: '80',
    path: '/cm',
    testPath: '/cm?cmnd=Status',
    method: 'GET',
  },
  {
    id: 'esp',
    label: 'ESP32 / ESP8266 IR',
    hint: 'Bridge IR lokal JSON (POST)',
    scheme: 'http',
    port: '80',
    path: '/api/ir',
    method: 'POST',
  },
  {
    id: 'homeassistant',
    label: 'Home Assistant',
    hint: 'Webhook HA lokal port 8123',
    scheme: 'http',
    port: '8123',
    path: '/api/webhook/kendali',
    method: 'POST',
  },
  {
    id: 'samsung_ws',
    label: 'Samsung TV (WS)',
    hint: 'Pairing langsung Smart TV Tizen',
    scheme: 'ws',
    port: '8001',
    path: '/api/v2/channels/samsung.remote.control',
    method: 'GET',
  },
  {
    id: 'lg_ws',
    label: 'LG webOS (WS)',
    hint: 'Pairing langsung Smart TV LG',
    scheme: 'ws',
    port: '3000',
    path: '',
    method: 'GET',
  },
  {
    id: 'custom',
    label: 'HTTP Kustom',
    hint: 'Endpoint server/relay sendiri',
    scheme: 'http',
    port: '8080',
    path: '/ir',
    method: 'POST',
  },
];

const SUBNET_PRESETS = [
  { label: 'IndiHome / ZTE', prefix: '192.168.1.' },
  { label: 'Biznet / Umum', prefix: '192.168.0.' },
  { label: 'Hotspot HP', prefix: '192.168.43.' },
];

const OFFICIAL_APPS: { brand: string; name: string; url: string }[] = [
  {
    brand: 'Samsung',
    name: 'SmartThings (TV Samsung)',
    url: 'https://play.google.com/store/apps/details?id=com.samsung.android.oneconnect',
  },
  {
    brand: 'LG',
    name: 'LG ThinQ (TV LG WebOS)',
    url: 'https://play.google.com/store/apps/details?id=com.lgeha.nuts',
  },
  {
    brand: 'Android TV',
    name: 'Google TV Remote (Sony/TCL/Xiaomi/Sharp)',
    url: 'https://play.google.com/store/apps/details?id=com.google.android.videos',
  },
];

function parseScannedPayload(raw: string): {
  url?: string;
  brand?: string;
  method?: 'GET' | 'POST';
  bridgeType?: BridgeType;
} | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^(https?|wss?):\/\//i.test(trimmed)) {
    const inferred = inferBridgeType({ webhookUrl: trimmed });
    return { url: trimmed, bridgeType: inferred };
  }

  // Plain local IP address like 192.168.1.25 or 192.168.1.25:8001
  if (/^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(trimmed)) {
    const isSamsung = trimmed.includes(':8001');
    const isLg = trimmed.includes(':3000');
    if (isSamsung) {
      return {
        url: `ws://${trimmed.replace(/\/.*$/, '')}/api/v2/channels/samsung.remote.control`,
        bridgeType: 'samsung_ws',
      };
    }
    if (isLg) {
      return { url: `ws://${trimmed.replace(/\/.*$/, '')}`, bridgeType: 'lg_ws' };
    }
    return { url: `http://${trimmed}`, bridgeType: 'tasmota' };
  }

  // JSON payload from QR generator
  try {
    const parsed = JSON.parse(trimmed) as {
      url?: string;
      brand?: string;
      method?: string;
      bridgeType?: BridgeType;
    };
    if (parsed.url && /^(https?|wss?):\/\//i.test(parsed.url)) {
      return {
        url: parsed.url,
        brand: parsed.brand,
        method: parsed.method === 'GET' ? 'GET' : 'POST',
        bridgeType: parsed.bridgeType || inferBridgeType({ webhookUrl: parsed.url }),
      };
    }
  } catch {
    // Not JSON
  }
  return null;
}

function decodeQrFromCanvas(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || canvas.width === 0 || canvas.height === 0) return null;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const result = jsQR(img.data, img.width, img.height, {
    inversionAttempts: 'attemptBoth',
  });
  return result?.data || null;
}

export const ConnectDeviceModal: React.FC<ConnectDeviceModalProps> = ({
  open,
  device,
  onClose,
  onSaveConnection,
  onQuickTestCommand,
}) => {
  const [tab, setTab] = useState<ConnectTab>('manual');
  const [brand, setBrand] = useState('Samsung');
  const [bridgeType, setBridgeType] = useState<BridgeType>('tasmota');
  const [ipAddress, setIpAddress] = useState('192.168.1.50');
  const [customUrl, setCustomUrl] = useState('');
  const [method, setMethod] = useState<'GET' | 'POST'>('GET');

  // Test & saved feedback
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [savedReadyToTest, setSavedReadyToTest] = useState(false);

  // QR Scanner state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [qrStatus, setQrStatus] = useState<string | null>(null);

  // Wi-Fi Discovery state
  const [subnet, setSubnet] = useState('192.168.1.');
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(60);
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [foundHosts, setFoundHosts] = useState<
    { url: string; label: string; kind: BridgeType }[]
  >([]);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const abortScanRef = useRef(false);

  const hasNativeSsdp = isNativeDiscoveryAvailable();

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!open) {
      stopCamera();
      abortScanRef.current = true;
      setScanning(false);
      return;
    }
    if (device) {
      setBrand(device.brand);
      setBridgeType(inferBridgeType(device));
      setCustomUrl(device.webhookUrl || '');
      setMethod(device.webhookMethod || (inferBridgeType(device) === 'tasmota' ? 'GET' : 'POST'));
      if (device.webhookUrl) {
        const match = device.webhookUrl.match(/(?:https?|wss?):\/\/([^/:]+)/i);
        if (match) setIpAddress(match[1]);
      }
      setSavedReadyToTest(Boolean(device.webhookUrl));
    }
    setTestResult(null);
    setQrStatus(null);
    setScanMessage(null);
    setFoundHosts([]);
  }, [open, device, stopCamera]);

  useEffect(() => {
    if (tab !== 'qr') {
      stopCamera();
    }
    return () => stopCamera();
  }, [tab, stopCamera]);

  if (!open || !device) return null;

  const activeTemplate =
    BRIDGE_TEMPLATES.find((t) => t.id === bridgeType) || BRIDGE_TEMPLATES[0];

  const builtUrl = (() => {
    const cleanCustom = customUrl.trim();
    if (cleanCustom) return cleanCustom;
    const cleanIp = ipAddress
      .trim()
      .replace(/^(https?|wss?):\/\//i, '')
      .replace(/\/.*$/, '');
    if (!cleanIp) return '';
    const hasPort = /:\d+$/.test(cleanIp);
    const portSuffix =
      hasPort || activeTemplate.port === '80' ? '' : `:${activeTemplate.port}`;
    return `${activeTemplate.scheme}://${cleanIp}${portSuffix}${activeTemplate.path}`;
  })();

  const builtTestUrl = (() => {
    if (customUrl.trim()) return customUrl.trim();
    const cleanIp = ipAddress
      .trim()
      .replace(/^(https?|wss?):\/\//i, '')
      .replace(/\/.*$/, '');
    if (!cleanIp) return '';
    if (activeTemplate.testPath) {
      return `${activeTemplate.scheme}://${cleanIp}${activeTemplate.testPath}`;
    }
    return builtUrl;
  })();

  const saveConnection = (
    url: string,
    chosenMethod: 'GET' | 'POST',
    chosenBrand?: string,
    chosenBridge?: BridgeType,
    testUrl?: string,
    closeAfter = false
  ) => {
    const resolvedBridge = chosenBridge || bridgeType;
    onSaveConnection(device.id, {
      brand: chosenBrand || brand,
      protocol: 'Wi-Fi',
      webhookUrl: url.trim(),
      webhookMethod: chosenMethod,
      bridgeType: resolvedBridge,
      testUrl: testUrl || undefined,
    });
    setCustomUrl(url.trim());
    setSavedReadyToTest(true);
    if (closeAfter) {
      stopCamera();
      abortScanRef.current = true;
      onClose();
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testDeviceConnection(builtTestUrl || builtUrl, bridgeType);
    setTestResult(res);
    setTesting(false);
  };

  const handleDisconnect = () => {
    onSaveConnection(device.id, {
      protocol: 'IR',
      webhookUrl: undefined,
      bridgeType: undefined,
      testUrl: undefined,
    });
    setCustomUrl('');
    setSavedReadyToTest(false);
    setTestResult({ ok: true, message: 'Perangkat kembali ke mode lokal (simulasi).' });
  };

  const applyScannedValue = (raw: string, sourceLabel: string) => {
    const parsed = parseScannedPayload(raw);
    if (!parsed?.url) {
      setQrStatus(`QR dari ${sourceLabel} terbaca, tetapi bukan alamat IP / URL perangkat.`);
      return false;
    }
    setCustomUrl(parsed.url);
    if (parsed.brand) setBrand(parsed.brand);
    if (parsed.method) setMethod(parsed.method);
    if (parsed.bridgeType) setBridgeType(parsed.bridgeType);
    const ipMatch = parsed.url.match(/(?:https?|wss?):\/\/([^/:]+)/i);
    if (ipMatch) setIpAddress(ipMatch[1]);
    setQrStatus(`QR dari ${sourceLabel} terbaca: ${parsed.url}`);
    return true;
  };

  const startCameraScan = async () => {
    setQrStatus(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setQrStatus('Akses kamera tidak tersedia. Gunakan "Pilih Foto QR" atau tempel IP/URL.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);

      const NativeDetector = (window as WindowWithBarcode).BarcodeDetector;
      const detector = NativeDetector ? new NativeDetector({ formats: ['qr_code'] }) : null;

      scanTimerRef.current = window.setInterval(() => {
        const video = videoRef.current;
        if (!video || video.readyState < 2 || video.videoWidth === 0) return;

        // 1) Try native BarcodeDetector first when supported
        if (detector) {
          void detector
            .detect(video)
            .then((codes) => {
              const raw = codes[0]?.rawValue;
              if (raw && applyScannedValue(raw, 'kamera')) {
                stopCamera();
              }
            })
            .catch(() => {
              // Fallback handled below on next frame if needed
            });
          return;
        }

        // 2) Pure JS jsQR fallback (works on Samsung Internet, iOS Safari & Android WebView)
        const canvas = canvasRef.current || document.createElement('canvas');
        canvasRef.current = canvas;
        const maxW = 480;
        const scale = Math.min(1, maxW / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const decoded = decodeQrFromCanvas(canvas);
        if (decoded && applyScannedValue(decoded, 'kamera')) {
          stopCamera();
        }
      }, 320);
    } catch {
      setQrStatus('Izin kamera ditolak. Izinkan kamera di pengaturan atau pilih foto QR dari galeri.');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      let raw: string | null = null;

      // Try native BarcodeDetector when available
      const NativeDetector = (window as WindowWithBarcode).BarcodeDetector;
      if (NativeDetector) {
        try {
          const detector = new NativeDetector({ formats: ['qr_code'] });
          const codes = await detector.detect(bitmap);
          raw = codes[0]?.rawValue || null;
        } catch {
          raw = null;
        }
      }

      // Pure JS jsQR fallback
      if (!raw) {
        const canvas = document.createElement('canvas');
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          raw = decodeQrFromCanvas(canvas);
        }
      }

      bitmap.close();
      if (raw) {
        applyScannedValue(raw, 'galeri');
      } else {
        setQrStatus('Tidak ditemukan kode QR pada gambar. Pastikan QR terlihat jelas dan terang.');
      }
    } catch {
      setQrStatus('Gagal membaca gambar. Coba foto atau screenshot QR yang lebih jelas.');
    } finally {
      e.target.value = '';
    }
  };

  const runNativeSsdpScan = async () => {
    abortScanRef.current = false;
    setScanning(true);
    setScanProgress(45);
    setFoundHosts([]);
    setScanMessage('Mencari Smart TV & perangkat lokal via SSDP...');
    const devicesFound = await nativeDiscoverDevices(3200);
    setScanProgress(100);
    setScanning(false);

    if (devicesFound.length === 0) {
      setScanMessage(
        'Belum ada Smart TV terdeteksi otomatis. Pastikan TV menyala dan satu Wi-Fi, atau lanjutkan dengan Scan Rentang IP.'
      );
      return;
    }

    setFoundHosts(
      devicesFound.map((d) => ({
        url: d.url,
        label: `${d.name} (${d.ip})`,
        kind: d.kind === 'http' ? 'custom' : d.kind,
      }))
    );
    setScanMessage(`Ditemukan ${devicesFound.length} perangkat di Wi-Fi rumah.`);
  };

  const runSubnetScan = async () => {
    const cleanPrefix = subnet.trim().endsWith('.') ? subnet.trim() : `${subnet.trim()}.`;
    const start = Math.max(1, Math.min(254, rangeStart));
    const end = Math.max(start, Math.min(254, rangeEnd));
    const ips: string[] = [];
    for (let i = start; i <= end; i++) ips.push(`${cleanPrefix}${i}`);

    abortScanRef.current = false;
    setScanning(true);
    setScanProgress(0);
    setFoundHosts([]);
    setScanMessage(null);

    const detected: { url: string; label: string; kind: BridgeType }[] = [];
    const batchSize = 10;
    const scanTemplate =
      activeTemplate.scheme === 'ws'
        ? BRIDGE_TEMPLATES.find((t) => t.id === 'tasmota') || activeTemplate
        : activeTemplate;

    for (let i = 0; i < ips.length; i += batchSize) {
      if (abortScanRef.current) break;
      const batch = ips.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (ip) => {
          const portSuffix = scanTemplate.port === '80' ? '' : `:${scanTemplate.port}`;
          const probePath = scanTemplate.testPath || scanTemplate.path;
          const probeUrl = `http://${ip}${portSuffix}${probePath}`;
          const saveUrl = `http://${ip}${portSuffix}${scanTemplate.path}`;
          try {
            const ctrl = new AbortController();
            const timer = window.setTimeout(() => ctrl.abort(), 750);
            const res = await fetch(probeUrl, { method: 'GET', signal: ctrl.signal });
            window.clearTimeout(timer);
            if (res.status > 0 && res.status < 500) {
              detected.push({
                url: saveUrl,
                label: `${ip} (${scanTemplate.label})`,
                kind: scanTemplate.id,
              });
              setFoundHosts([...detected]);
            }
          } catch {
            // Host unreachable or blocked by browser CORS/HTTPS policy
          }
        })
      );
      setScanProgress(Math.round((Math.min(i + batchSize, ips.length) / ips.length) * 100));
    }

    setScanning(false);
    if (abortScanRef.current) return;
    if (detected.length === 0) {
      setScanMessage(
        window.location.protocol === 'https:'
          ? 'Browser HTTPS membatasi pemindaian IP lokal. Gunakan APK Android (dengan SSDP otomatis) atau masukkan IP secara manual.'
          : 'Tidak ada perangkat merespons di rentang IP tersebut. Perluas rentang atau pilih prefix router lain.'
      );
    } else {
      setScanMessage(`Ditemukan ${detected.length} perangkat aktif.`);
    }
  };

  const quickTestButtons =
    device.category === 'tv' || device.category === 'stb' || device.category === 'audio'
      ? [
          { label: 'Tes Power', command: device.power ? 'Daya Mati' : 'Daya Nyala', toggle: true, icon: Power },
          { label: 'Tes Mute', command: 'Bisukan', toggle: false, icon: VolumeX },
          { label: 'Tes Vol +', command: 'Volume +', toggle: false, icon: Volume2 },
        ]
      : [
          { label: 'Tes Power', command: device.power ? 'Daya Mati' : 'Daya Nyala', toggle: true, icon: Power },
        ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={() => {
        stopCamera();
        abortScanRef.current = true;
        onClose();
      }}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/10 dark:border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-black/6 dark:border-white/6">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              Hubungkan {device.name}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              {CATEGORY_LABELS[device.category]} ·{' '}
              {device.webhookUrl ? 'Terhubung Wi-Fi/WS' : 'Mode Lokal (Simulasi)'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              abortScanRef.current = true;
              onClose();
            }}
            aria-label="Tutup"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/8 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-3.5">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-zinc-100 dark:bg-[#202329]">
            {(
              [
                { id: 'manual', label: 'Cepat / IP', icon: Radio },
                { id: 'qr', label: 'Scan QR', icon: QrCode },
                { id: 'scan', label: 'Scan Wi-Fi', icon: Wifi },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`min-h-[42px] px-1.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    tab === t.id
                      ? 'bg-white dark:bg-[#2E323A] text-zinc-900 dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* TAB 1: Manual / Quick Brand + Bridge + IP Setup */}
          {tab === 'manual' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
                  1. Pilih Merek
                </div>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {BRAND_PRESETS[device.category].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBrand(b)}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border ${
                        brand === b
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                          : 'bg-zinc-100 dark:bg-[#22252B] text-zinc-700 dark:text-zinc-300 border-black/6 dark:border-white/6'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
                  2. Pilih Tipe Koneksi / Bridge
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {BRIDGE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setBridgeType(tpl.id);
                        setMethod(tpl.method);
                        setCustomUrl('');
                        setTestResult(null);
                      }}
                      className={`p-2.5 rounded-2xl border text-left cursor-pointer transition-colors ${
                        bridgeType === tpl.id && !customUrl
                          ? 'border-[#F95738] bg-[#F95738]/8'
                          : 'border-black/8 dark:border-white/8 bg-zinc-50 dark:bg-[#202329]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {tpl.label}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {tpl.hint}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="connect-ip"
                  className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5"
                >
                  3. Alamat IP Perangkat di Wi-Fi
                </label>
                <input
                  id="connect-ip"
                  type="text"
                  value={ipAddress}
                  onChange={(e) => {
                    setIpAddress(e.target.value);
                    setCustomUrl('');
                    setTestResult(null);
                  }}
                  placeholder="192.168.1.50"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] border border-black/8 dark:border-white/8 text-sm font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#F95738]"
                />
                {builtUrl && (
                  <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-1.5 break-all">
                    Kirim: {builtUrl}
                    {activeTemplate.testPath ? ` · Uji: ${activeTemplate.testPath}` : ''}
                  </p>
                )}
              </div>

              {testResult && (
                <div
                  className={`rounded-2xl p-3 text-xs leading-relaxed ${
                    testResult.ok
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/12 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {testResult.message}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={testing || !builtUrl}
                  onClick={() => void handleTestConnection()}
                  className="min-h-[46px] rounded-2xl bg-zinc-100 dark:bg-[#22252B] text-zinc-900 dark:text-zinc-100 text-xs font-medium inline-flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer"
                >
                  {testing && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{testing ? 'Menguji...' : 'Uji Koneksi'}</span>
                </button>
                <button
                  type="button"
                  disabled={!builtUrl}
                  onClick={() =>
                    saveConnection(builtUrl, method, brand, bridgeType, builtTestUrl, false)
                  }
                  className="min-h-[46px] rounded-2xl bg-[#F95738] text-white text-xs font-semibold hover:bg-[#e44a2c] disabled:opacity-45 cursor-pointer"
                >
                  Simpan &amp; Tes Tombol
                </button>
              </div>

              {/* 1-Tap Real Command Verification Panel */}
              {savedReadyToTest && onQuickTestCommand && (
                <div className="rounded-2xl bg-zinc-50 dark:bg-[#202329] border border-black/8 dark:border-white/8 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      Kirim 1 Perintah Tes
                    </span>
                    <button
                      type="button"
                      onClick={handleDisconnect}
                      className="text-[11px] text-zinc-500 hover:text-red-500 cursor-pointer"
                    >
                      Putuskan
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {quickTestButtons.map((btn) => {
                      const Icon = btn.icon;
                      return (
                        <button
                          key={btn.label}
                          type="button"
                          onClick={() => onQuickTestCommand(device.id, btn.command, btn.toggle)}
                          className="remote-key min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#2A2E36] border border-black/8 dark:border-white/8 text-xs font-medium text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Icon className="w-3.5 h-3.5 text-[#F95738]" />
                          <span>{btn.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Practical alternative for Samsung Galaxy A15 without IR bridge */}
              {device.category === 'tv' && (
                <div className="pt-3 border-t border-black/6 dark:border-white/6 space-y-2">
                  <div className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    TV tanpa IR bridge? Pakai aplikasi resmi (pairing PIN langsung):
                  </div>
                  <div className="space-y-1.5">
                    {OFFICIAL_APPS.map((app) => (
                      <a
                        key={app.brand}
                        href={app.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] px-3 rounded-xl bg-zinc-50 dark:bg-[#202329] border border-black/6 dark:border-white/6 flex items-center justify-between gap-2 text-xs text-zinc-800 dark:text-zinc-200 hover:border-[#F95738]/50"
                      >
                        <span className="truncate">{app.name}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Camera QR Scan & Gallery QR (Native BarcodeDetector + jsQR fallback) */}
          {tab === 'qr' && (
            <div className="space-y-4">
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Arahkan kamera ke kode QR IP/URL dari IR bridge atau dashboard Home Assistant Anda. Berfungsi di semua browser (dilengkapi decoder QR bawaan).
              </p>

              <div className="rounded-3xl bg-zinc-950 aspect-[4/3] w-full overflow-hidden relative flex items-center justify-center border border-black/10 dark:border-white/10">
                {cameraActive ? (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-[#F95738]/80" />
                  </>
                ) : (
                  <div className="text-center px-6 space-y-2">
                    <QrCode className="w-10 h-10 text-zinc-500 mx-auto" />
                    <p className="text-xs text-zinc-400">
                      Kamera belum aktif. Tekan tombol di bawah untuk mulai memindai.
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {cameraActive ? (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="min-h-[46px] rounded-2xl bg-zinc-200 dark:bg-[#262930] text-zinc-900 dark:text-zinc-100 text-xs font-medium cursor-pointer"
                  >
                    Hentikan Kamera
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void startCameraScan()}
                    className="min-h-[46px] rounded-2xl bg-[#F95738] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Buka Kamera QR</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[46px] rounded-2xl bg-zinc-100 dark:bg-[#22252B] text-zinc-900 dark:text-zinc-100 text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ImageUp className="w-4 h-4" />
                  <span>Pilih Foto QR</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleImageUpload(e)}
                  className="hidden"
                />
              </div>

              {qrStatus && (
                <p className="text-xs text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-[#202329] rounded-2xl p-3 break-all">
                  {qrStatus}
                </p>
              )}

              <div>
                <label
                  htmlFor="qr-paste"
                  className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5"
                >
                  Hasil Scan / Tempel Alamat URL atau IP
                </label>
                <input
                  id="qr-paste"
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="http://192.168.1.50/cm atau ws://192.168.1.20:8001/..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] border border-black/8 dark:border-white/8 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#F95738]"
                />
              </div>

              <button
                type="button"
                disabled={!customUrl.trim()}
                onClick={() => {
                  const parsed = parseScannedPayload(customUrl);
                  saveConnection(
                    parsed?.url || customUrl.trim(),
                    parsed?.method || method,
                    parsed?.brand || brand,
                    parsed?.bridgeType || inferBridgeType({ webhookUrl: customUrl }),
                    undefined,
                    true
                  );
                }}
                className="w-full min-h-[48px] rounded-2xl bg-[#F95738] text-white text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                Hubungkan Sekarang
              </button>
            </div>
          )}

          {/* TAB 3: Local Wi-Fi SSDP / Subnet Scan */}
          {tab === 'scan' && (
            <div className="space-y-4">
              {hasNativeSsdp ? (
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-3.5 space-y-2">
                  <p className="text-xs text-emerald-800 dark:text-emerald-200">
                    Deteksi otomatis SSDP Android aktif. Cari Smart TV Samsung/LG/Android TV di Wi-Fi rumah dengan 1 ketukan.
                  </p>
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => void runNativeSsdpScan()}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Wifi className="w-4 h-4" />
                    <span>{scanning ? 'Mencari TV...' : 'Cari Smart TV Otomatis (SSDP)'}</span>
                  </button>
                </div>
              ) : (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Memindai rentang IP lokal di Wi-Fi rumah. Di APK Android (GitHub Actions), fitur deteksi otomatis SSDP akan aktif untuk menemukan Smart TV tanpa menebak IP.
                </p>
              )}

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {SUBNET_PRESETS.map((p) => (
                  <button
                    key={p.prefix}
                    type="button"
                    onClick={() => setSubnet(p.prefix)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs whitespace-nowrap shrink-0 cursor-pointer border ${
                      subnet === p.prefix
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                        : 'bg-zinc-100 dark:bg-[#22252B] text-zinc-700 dark:text-zinc-300 border-black/6 dark:border-white/6'
                    }`}
                  >
                    {p.label} ({p.prefix}x)
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">Prefix</label>
                  <input
                    type="text"
                    value={subnet}
                    onChange={(e) => setSubnet(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">Dari IP</label>
                  <input
                    type="number"
                    min={1}
                    max={254}
                    value={rangeStart}
                    onChange={(e) => setRangeStart(Number(e.target.value))}
                    className="w-full min-h-[42px] px-2.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">Sampai IP</label>
                  <input
                    type="number"
                    min={1}
                    max={254}
                    value={rangeEnd}
                    onChange={(e) => setRangeEnd(Number(e.target.value))}
                    className="w-full min-h-[42px] px-2.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] text-xs font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {BRIDGE_TEMPLATES.filter((t) => t.scheme === 'http').map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setBridgeType(tpl.id);
                      setMethod(tpl.method);
                    }}
                    className={`min-h-[40px] px-2.5 rounded-xl text-xs font-medium border cursor-pointer truncate ${
                      bridgeType === tpl.id
                        ? 'border-[#F95738] bg-[#F95738]/10 text-zinc-900 dark:text-zinc-100'
                        : 'border-black/8 dark:border-white/8 bg-zinc-50 dark:bg-[#202329] text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {tpl.label} (:{tpl.port})
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                {scanning ? (
                  <button
                    type="button"
                    onClick={() => {
                      abortScanRef.current = true;
                      setScanning(false);
                    }}
                    className="w-full min-h-[46px] rounded-2xl bg-zinc-200 dark:bg-[#262930] text-zinc-900 dark:text-zinc-100 text-xs font-medium cursor-pointer"
                  >
                    Hentikan Scan ({scanProgress}%)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void runSubnetScan()}
                    className="w-full min-h-[46px] rounded-2xl bg-[#F95738] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Router className="w-4 h-4" />
                    <span>Mulai Scan Rentang IP</span>
                  </button>
                )}
              </div>

              {scanning && (
                <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-[#262930] overflow-hidden">
                  <div
                    className="h-full bg-[#F95738] transition-all duration-150"
                    style={{ width: `${scanProgress}%` }}
                  />
                </div>
              )}

              {scanMessage && (
                <p className="text-xs text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-[#202329] rounded-2xl p-3 leading-relaxed">
                  {scanMessage}
                </p>
              )}

              {foundHosts.length > 0 && (
                <ul className="divide-y divide-black/6 dark:divide-white/6 rounded-2xl border border-black/8 dark:border-white/8 overflow-hidden">
                  {foundHosts.map((host) => (
                    <li
                      key={host.url}
                      className="px-3.5 py-3 flex items-center justify-between gap-2 bg-zinc-50 dark:bg-[#202329]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span className="truncate">{host.label}</span>
                        </div>
                        <div className="font-mono text-[11px] text-zinc-500 truncate mt-0.5">
                          {host.url}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setBridgeType(host.kind);
                          saveConnection(host.url, method, brand, host.kind, undefined, false);
                          setTab('manual');
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-[#F95738] text-white text-xs font-medium shrink-0 cursor-pointer"
                      >
                        Pakai
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
