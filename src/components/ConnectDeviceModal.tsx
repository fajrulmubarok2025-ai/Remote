import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  ImageUp,
  Loader2,
  QrCode,
  Radio,
  Router,
  Wifi,
  X,
} from 'lucide-react';
import { BRAND_PRESETS, CATEGORY_LABELS } from '../data/presets';
import type { ElectronicDevice } from '../types/remote';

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
    patch: Partial<Pick<ElectronicDevice, 'brand' | 'protocol' | 'webhookUrl' | 'webhookMethod'>>
  ) => void;
}

type ConnectTab = 'qr' | 'scan' | 'manual';

interface BridgeTemplate {
  id: 'tasmota' | 'esp' | 'ha' | 'tv_http';
  label: string;
  hint: string;
  port: string;
  path: string;
  method: 'GET' | 'POST';
}

const BRIDGE_TEMPLATES: BridgeTemplate[] = [
  {
    id: 'tasmota',
    label: 'Tasmota IR',
    hint: 'Dongle / Modul IR Tasmota Wi-Fi',
    port: '80',
    path: '/cm?cmnd=Status',
    method: 'GET',
  },
  {
    id: 'esp',
    label: 'ESP32 / ESP8266 IR',
    hint: 'Bridge IR lokal DIY port 80',
    port: '80',
    path: '/api/ir',
    method: 'POST',
  },
  {
    id: 'ha',
    label: 'Home Assistant',
    hint: 'Webhook HA lokal port 8123',
    port: '8123',
    path: '/api/webhook/kendali',
    method: 'POST',
  },
  {
    id: 'tv_http',
    label: 'Smart TV HTTP',
    hint: 'API kontrol lokal port 8001',
    port: '8001',
    path: '/api/v2/',
    method: 'GET',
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
} | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    return { url: trimmed };
  }

  // Allow plain local IP address like 192.168.1.25
  if (/^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(trimmed)) {
    return { url: `http://${trimmed}` };
  }

  // Allow JSON payload from QR generator
  try {
    const parsed = JSON.parse(trimmed) as {
      url?: string;
      brand?: string;
      method?: string;
    };
    if (parsed.url && /^https?:\/\//i.test(parsed.url)) {
      return {
        url: parsed.url,
        brand: parsed.brand,
        method: parsed.method === 'GET' ? 'GET' : 'POST',
      };
    }
  } catch {
    // Not JSON
  }
  return null;
}

export const ConnectDeviceModal: React.FC<ConnectDeviceModalProps> = ({
  open,
  device,
  onClose,
  onSaveConnection,
}) => {
  const [tab, setTab] = useState<ConnectTab>('manual');
  const [brand, setBrand] = useState('Samsung');
  const [templateId, setTemplateId] = useState<BridgeTemplate['id']>('tasmota');
  const [ipAddress, setIpAddress] = useState('192.168.1.50');
  const [customUrl, setCustomUrl] = useState('');
  const [method, setMethod] = useState<'GET' | 'POST'>('GET');

  // Test connection state
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // QR Scanner state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [qrStatus, setQrStatus] = useState<string | null>(null);

  // Wi-Fi Subnet probe state
  const [subnet, setSubnet] = useState('192.168.1.');
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(40);
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [foundHosts, setFoundHosts] = useState<{ url: string; label: string }[]>([]);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const abortScanRef = useRef(false);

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
      setCustomUrl(device.webhookUrl || '');
      setMethod(device.webhookMethod || 'POST');
      if (device.webhookUrl) {
        const match = device.webhookUrl.match(/https?:\/\/([^/:]+)/i);
        if (match) setIpAddress(match[1]);
      }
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
    BRIDGE_TEMPLATES.find((t) => t.id === templateId) || BRIDGE_TEMPLATES[0];

  const builtUrl = (() => {
    const cleanCustom = customUrl.trim();
    if (cleanCustom) return cleanCustom;
    const cleanIp = ipAddress.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    if (!cleanIp) return '';
    const portSuffix = activeTemplate.port === '80' ? '' : `:${activeTemplate.port}`;
    return `http://${cleanIp}${portSuffix}${activeTemplate.path}`;
  })();

  const applyAndClose = (url: string, chosenMethod: 'GET' | 'POST', chosenBrand?: string) => {
    onSaveConnection(device.id, {
      brand: chosenBrand || brand,
      protocol: 'Wi-Fi',
      webhookUrl: url.trim(),
      webhookMethod: chosenMethod,
    });
    stopCamera();
    abortScanRef.current = true;
    onClose();
  };

  const handleTestConnection = async () => {
    if (!builtUrl || !/^https?:\/\//i.test(builtUrl)) {
      setTestResult({ ok: false, message: 'Masukkan IP atau URL yang valid (http://...).' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 3000);
      const res = await fetch(builtUrl, {
        method: 'GET',
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      if (res.ok) {
        setTestResult({ ok: true, message: `Terhubung ke ${builtUrl} (HTTP ${res.status}).` });
      } else {
        setTestResult({
          ok: false,
          message: `Perangkat merespons HTTP ${res.status}. Periksa path endpoint.`,
        });
      }
    } catch {
      const isHttpsPage = window.location.protocol === 'https:';
      setTestResult({
        ok: false,
        message:
          isHttpsPage && builtUrl.startsWith('http://')
            ? 'Browser HTTPS memblokir koneksi langsung ke HTTP lokal. Gunakan APK Android (GitHub Actions) atau aktifkan HTTPS pada bridge.'
            : 'Tidak terjangkau. Pastikan HP & TV berada di Wi-Fi yang sama dan IP sudah benar.',
      });
    } finally {
      setTesting(false);
    }
  };

  const startCameraScan = async () => {
    setQrStatus(null);
    const Detector = (window as WindowWithBarcode).BarcodeDetector;
    if (!Detector) {
      setQrStatus(
        'Browser ini belum mendukung pemindai QR kamera otomatis. Gunakan tombol "Pilih Foto QR" atau tempel IP/URL di bawah.'
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setQrStatus('Akses kamera tidak tersedia di perangkat ini.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      // Attach stream after render
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);

      const detector = new Detector({ formats: ['qr_code'] });
      scanTimerRef.current = window.setInterval(() => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        void detector
          .detect(videoRef.current)
          .then((codes) => {
            const raw = codes[0]?.rawValue;
            if (!raw) return;
            const parsed = parseScannedPayload(raw);
            if (parsed?.url) {
              setCustomUrl(parsed.url);
              if (parsed.brand) setBrand(parsed.brand);
              if (parsed.method) setMethod(parsed.method);
              setQrStatus(`QR terbaca: ${parsed.url}`);
              stopCamera();
            } else {
              setQrStatus('QR terbaca, tetapi bukan alamat IP / URL perangkat.');
            }
          })
          .catch(() => {});
      }, 350);
    } catch {
      setQrStatus('Izin kamera ditolak. Izinkan kamera di pengaturan browser atau pilih foto QR.');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const Detector = (window as WindowWithBarcode).BarcodeDetector;
    if (!Detector) {
      setQrStatus('Browser ini belum mendukung pembacaan QR dari gambar.');
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const detector = new Detector({ formats: ['qr_code'] });
      const codes = await detector.detect(bitmap);
      bitmap.close();
      const raw = codes[0]?.rawValue;
      const parsed = raw ? parseScannedPayload(raw) : null;
      if (parsed?.url) {
        setCustomUrl(parsed.url);
        if (parsed.brand) setBrand(parsed.brand);
        if (parsed.method) setMethod(parsed.method);
        setQrStatus(`QR dari galeri terbaca: ${parsed.url}`);
      } else {
        setQrStatus('Tidak ditemukan kode QR alamat IP/URL pada gambar tersebut.');
      }
    } catch {
      setQrStatus('Gagal membaca gambar. Coba foto yang lebih jelas.');
    } finally {
      e.target.value = '';
    }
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

    const detected: { url: string; label: string }[] = [];
    const batchSize = 8;

    for (let i = 0; i < ips.length; i += batchSize) {
      if (abortScanRef.current) break;
      const batch = ips.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (ip) => {
          const portSuffix = activeTemplate.port === '80' ? '' : `:${activeTemplate.port}`;
          const probeUrl = `http://${ip}${portSuffix}${activeTemplate.path}`;
          try {
            const ctrl = new AbortController();
            const timer = window.setTimeout(() => ctrl.abort(), 850);
            const res = await fetch(probeUrl, { method: 'GET', signal: ctrl.signal });
            window.clearTimeout(timer);
            if (res.status > 0 && res.status < 500) {
              detected.push({ url: probeUrl, label: `${ip} (${activeTemplate.label})` });
              setFoundHosts([...detected]);
            }
          } catch {
            // Host not reachable or blocked by browser CORS/HTTPS policy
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
          ? 'Tidak ada perangkat terdeteksi melalui browser HTTPS (akses IP lokal sering diblokir browser). Gunakan APK Android atau masukkan IP manual.'
          : 'Tidak ada perangkat merespons di rentang IP tersebut. Coba perluas rentang atau pilih prefix router lain.'
      );
    } else {
      setScanMessage(`Ditemukan ${detected.length} perangkat aktif.`);
    }
  };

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
              {CATEGORY_LABELS[device.category]} · {device.brand}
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
          {/* TAB 1: Manual / Quick Brand + IP Setup */}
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
                  2. Pilih Tipe Koneksi / IR Bridge
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {BRIDGE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setTemplateId(tpl.id);
                        setMethod(tpl.method);
                        setCustomUrl('');
                        setTestResult(null);
                      }}
                      className={`p-3 rounded-2xl border text-left cursor-pointer transition-colors ${
                        templateId === tpl.id && !customUrl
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
                    URL: {builtUrl} ({method})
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
                  onClick={() => applyAndClose(builtUrl, method, brand)}
                  className="min-h-[46px] rounded-2xl bg-[#F95738] text-white text-xs font-semibold hover:bg-[#e44a2c] disabled:opacity-45 cursor-pointer"
                >
                  Simpan &amp; Pakai
                </button>
              </div>

              {/* Practical alternative for Samsung Galaxy A15 without IR bridge */}
              {device.category === 'tv' && (
                <div className="pt-3 border-t border-black/6 dark:border-white/6 space-y-2">
                  <div className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    TV tanpa IR bridge? Pakai aplikasi resmi (pairing PIN/Wi-Fi langsung):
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

          {/* TAB 2: Camera QR Scan & Gallery QR */}
          {tab === 'qr' && (
            <div className="space-y-4">
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Arahkan kamera Samsung Galaxy A15 ke kode QR alamat IP / Webhook dari perangkat IR bridge atau dashboard Home Assistant Anda.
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
                  Hasil Scan / Tempel Alamat URL
                </label>
                <input
                  id="qr-paste"
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="http://192.168.1.50/cm?cmnd=Status"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] border border-black/8 dark:border-white/8 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#F95738]"
                />
              </div>

              <button
                type="button"
                disabled={!customUrl.trim()}
                onClick={() => applyAndClose(customUrl, method, brand)}
                className="w-full min-h-[48px] rounded-2xl bg-[#F95738] text-white text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                Hubungkan Sekarang
              </button>
            </div>
          )}

          {/* TAB 3: Local Wi-Fi Subnet Scan */}
          {tab === 'scan' && (
            <div className="space-y-4">
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Memindai rentang IP lokal di Wi-Fi rumah untuk mencari perangkat IR bridge atau endpoint Smart TV yang aktif.
              </p>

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
                <div className="col-span-1">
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
                {BRIDGE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setTemplateId(tpl.id);
                      setMethod(tpl.method);
                    }}
                    className={`min-h-[40px] px-2.5 rounded-xl text-xs font-medium border cursor-pointer truncate ${
                      templateId === tpl.id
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
                    <span>Mulai Scan Jaringan</span>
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
                        onClick={() => applyAndClose(host.url, method, brand)}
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
