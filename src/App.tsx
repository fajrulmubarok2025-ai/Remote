import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryLow,
  Download,
  Layers,
  LayoutGrid,
  LayoutPanelTop,
  Pencil,
  Play,
  Plus,
  Power,
  Radio,
  RefreshCw,
  Settings,
  X,
} from 'lucide-react';
import { ConnectDeviceModal } from './components/ConnectDeviceModal';
import { DeviceFormModal } from './components/DeviceFormModal';
import { DeviceIcon } from './components/DeviceIcon';
import { DevicesView } from './components/DevicesView';
import { OfflineBanner } from './components/OfflineBanner';
import { RemoteDeck } from './components/remotes/RemoteDeck';
import { ScenariosView } from './components/ScenariosView';
import { SettingsView } from './components/SettingsView';
import { WidgetView } from './components/WidgetView';
import {
  CATEGORY_LABELS,
  DEFAULT_SETTINGS,
  INITIAL_DEVICES,
  INITIAL_SCENARIOS,
} from './data/presets';
import { useAppUpdate } from './hooks/useAppUpdate';
import { useBatteryStatus } from './hooks/useBattery';
import { usePWAInstall } from './hooks/usePWA';
import { useWakeLock } from './hooks/useWakeLock';
import type {
  AppSettings,
  CommandLog,
  ElectronicDevice,
  NavTab,
  Scenario,
} from './types/remote';
import {
  dispatchWebhookCommand,
  downloadBackupJson,
  formatClock,
  generateIrCode,
  loadFromStorage,
  parseBackupJson,
  playTactileClick,
  saveToStorage,
  triggerHaptic,
} from './utils/hardware';

const STORAGE_KEYS = {
  devices: 'kendali_devices_v1',
  scenarios: 'kendali_scenarios_v1',
  logs: 'kendali_logs_v1',
  settings: 'kendali_settings_v1',
  activeId: 'kendali_active_id_v1',
};

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'remote', label: 'Remote', icon: Radio },
  { id: 'perangkat', label: 'Perangkat', icon: LayoutGrid },
  { id: 'widget', label: 'Widget', icon: LayoutPanelTop },
  { id: 'skenario', label: 'Skenario', icon: Layers },
  { id: 'pengaturan', label: 'Setelan', icon: Settings },
];

export default function App() {
  const [devices, setDevices] = useState<ElectronicDevice[]>(() =>
    loadFromStorage(STORAGE_KEYS.devices, INITIAL_DEVICES)
  );
  const [scenarios, setScenarios] = useState<Scenario[]>(() =>
    loadFromStorage(STORAGE_KEYS.scenarios, INITIAL_SCENARIOS)
  );
  const [logs, setLogs] = useState<CommandLog[]>(() =>
    loadFromStorage(STORAGE_KEYS.logs, [])
  );
  // Merge with DEFAULT_SETTINGS so in-place updates keep existing user prefs
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadFromStorage<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const [activeDeviceId, setActiveDeviceId] = useState<string>(() => {
    const saved = loadFromStorage<string>(STORAGE_KEYS.activeId, INITIAL_DEVICES[0].id);
    return saved || INITIAL_DEVICES[0].id;
  });

  const [activeTab, setActiveTab] = useState<NavTab>('remote');
  const [roomFilter, setRoomFilter] = useState<string>('Semua');
  const [pulseKey, setPulseKey] = useState(0);
  const [lastCode, setLastCode] = useState<string | undefined>(undefined);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<ElectronicDevice | null>(null);
  const [connectDevice, setConnectDevice] = useState<ElectronicDevice | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const deepLinkHandledRef = useRef(false);
  const devicesRef = useRef<ElectronicDevice[]>(devices);
  devicesRef.current = devices;

  const battery = useBatteryStatus();
  const appUpdate = useAppUpdate();
  const { isInstallable, isInstalled, install } = usePWAInstall();
  useWakeLock(settings.keepScreenAwake && activeTab === 'remote');

  const batterySaverActive = useMemo(() => {
    if (settings.batterySaverMode === 'on') return true;
    if (settings.batterySaverMode === 'off') return false;
    return battery.supported && !battery.charging && battery.level <= settings.batteryThreshold;
  }, [settings.batterySaverMode, settings.batteryThreshold, battery]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  // Sync theme, AMOLED pure black, and battery-saver class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
      root.classList.toggle('amoled', settings.amoledBlack);
    } else {
      root.classList.remove('dark', 'amoled');
    }

    if (batterySaverActive) {
      root.classList.add('battery-saver');
    } else {
      root.classList.remove('battery-saver');
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        settings.theme === 'dark' ? (settings.amoledBlack ? '#000000' : '#111214') : '#F3F4F6'
      );
    }
  }, [settings.theme, settings.amoledBlack, batterySaverActive]);

  // Debounced persistence to localStorage keeps taps & slider drags 90Hz smooth on mobile
  useEffect(() => {
    const id = window.setTimeout(() => saveToStorage(STORAGE_KEYS.devices, devices), 180);
    return () => window.clearTimeout(id);
  }, [devices]);
  useEffect(() => {
    const id = window.setTimeout(() => saveToStorage(STORAGE_KEYS.scenarios, scenarios), 180);
    return () => window.clearTimeout(id);
  }, [scenarios]);
  useEffect(() => {
    const id = window.setTimeout(() => saveToStorage(STORAGE_KEYS.logs, logs), 260);
    return () => window.clearTimeout(id);
  }, [logs]);
  useEffect(() => {
    const id = window.setTimeout(() => saveToStorage(STORAGE_KEYS.settings, settings), 120);
    return () => window.clearTimeout(id);
  }, [settings]);
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.activeId, activeDeviceId);
  }, [activeDeviceId]);

  const activeDevice = useMemo(
    () => devices.find((d) => d.id === activeDeviceId) || devices[0] || null,
    [devices, activeDeviceId]
  );

  const pinnedWidgetDevices = useMemo(() => {
    const pinned = settings.widgetDeviceIds
      .map((id) => devices.find((d) => d.id === id))
      .filter((d): d is ElectronicDevice => Boolean(d));
    return pinned.length > 0 ? pinned.slice(0, 4) : devices.slice(0, 4);
  }, [devices, settings.widgetDeviceIds]);

  const rooms = useMemo(() => {
    const unique = Array.from(new Set(devices.map((d) => d.room)));
    return ['Semua', ...unique];
  }, [devices]);

  const sortedDevices = useMemo(() => {
    return [...devices].sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)));
  }, [devices]);

  const sidebarDevices = useMemo(
    () =>
      roomFilter === 'Semua'
        ? sortedDevices
        : sortedDevices.filter((d) => d.room === roomFilter),
    [sortedDevices, roomFilter]
  );

  const recentDeviceLogs = useMemo(
    () =>
      activeDevice
        ? logs.filter((l) => l.deviceId === activeDevice.id).slice(0, 5)
        : [],
    [logs, activeDevice]
  );

  const handlePreviewPatch = useCallback(
    (deviceId: string, patch: Record<string, unknown>) => {
      setDevices((prev) =>
        prev.map((d) =>
          d.id === deviceId
            ? { ...d, state: { ...d.state, ...patch } as ElectronicDevice['state'] }
            : d
        )
      );
    },
    []
  );

  const handleCommand = useCallback(
    (
      deviceId: string,
      command: string,
      patch?: Record<string, unknown>,
      togglePower?: boolean
    ) => {
      const target = devicesRef.current.find((d) => d.id === deviceId);
      if (!target) return;

      if (settings.soundEnabled) {
        playTactileClick(Boolean(togglePower));
      }
      // Automatically disable haptic vibration when battery saver is active
      if (settings.hapticEnabled && !batterySaverActive) {
        triggerHaptic(togglePower ? 22 : 12);
      }

      const code = generateIrCode(target.irAddress, command);
      const nextPower = togglePower ? !target.power : target.power;
      const now = Date.now();
      const updatedDevice: ElectronicDevice = {
        ...target,
        power: nextPower,
        lastCommand: command,
        lastCommandAt: now,
        state: patch ? ({ ...target.state, ...patch } as ElectronicDevice['state']) : target.state,
      };

      setDevices((prev) =>
        prev.map((d) => (d.id === deviceId ? updatedDevice : d))
      );
      setLastCode(code);
      setPulseKey((k) => k + 1);

      const logId = `log-${now}-${Math.random().toString(36).slice(2, 6)}`;
      setLogs((prev) =>
        [
          {
            id: logId,
            timestamp: now,
            deviceId: target.id,
            deviceName: target.name,
            command,
            code,
            status: 'lokal' as const,
          },
          ...prev,
        ].slice(0, 60)
      );

      if (updatedDevice.webhookUrl) {
        void dispatchWebhookCommand(updatedDevice, command, code).then((res) => {
          if (res.newToken) {
            setDevices((prev) =>
              prev.map((d) => (d.id === deviceId ? { ...d, wsToken: res.newToken } : d))
            );
          }
          setLogs((prev) =>
            prev.map((entry) =>
              entry.id === logId
                ? { ...entry, status: res.status, detail: res.detail }
                : entry
            )
          );
          if (res.status === 'gagal') {
            showToast(`Hub tidak terjangkau (${res.detail || 'Gagal'})`);
          }
        });
      }
    },
    [settings.soundEnabled, settings.hapticEnabled, batterySaverActive, showToast]
  );

  const handleTogglePowerById = useCallback(
    (deviceId: string) => {
      const target = devicesRef.current.find((d) => d.id === deviceId);
      if (!target) return;
      handleCommand(deviceId, target.power ? 'Daya Mati' : 'Daya Nyala', undefined, true);
    },
    [handleCommand]
  );

  const handleRunScenario = useCallback(
    (scenario: Scenario) => {
      if (settings.soundEnabled) playTactileClick(true);
      if (settings.hapticEnabled && !batterySaverActive) triggerHaptic(28);

      const now = Date.now();
      const updatedTargets: { device: ElectronicDevice; command: string; code: string; logId: string }[] = [];

      const nextDevices = devicesRef.current.map((dev) => {
        const action = scenario.actions.find((a) => a.deviceId === dev.id);
        if (!action) return dev;
        const command = `${scenario.name}: ${action.power ? 'Nyala' : 'Mati'}`;
        const code = generateIrCode(dev.irAddress, command);
        const updated: ElectronicDevice = {
          ...dev,
          power: action.power,
          lastCommand: `Skenario: ${scenario.name}`,
          lastCommandAt: now,
          state: action.patch
            ? ({ ...dev.state, ...action.patch } as ElectronicDevice['state'])
            : dev.state,
        };
        if (updated.webhookUrl) {
          updatedTargets.push({
            device: updated,
            command,
            code,
            logId: `log-scene-${now}-${dev.id}`,
          });
        }
        return updated;
      });

      setDevices(nextDevices);

      const macroLog: CommandLog = {
        id: `log-scene-${now}`,
        timestamp: now,
        deviceId: 'scenario',
        deviceName: `Skenario · ${scenario.name}`,
        command: `${scenario.actions.length} perangkat dijalankan`,
        code: 'MACRO',
        status: 'lokal',
      };

      const dispatchLogs: CommandLog[] = updatedTargets.map((t) => ({
        id: t.logId,
        timestamp: now,
        deviceId: t.device.id,
        deviceName: t.device.name,
        command: t.command,
        code: t.code,
        status: 'lokal',
      }));

      setLogs((prev) => [...dispatchLogs, macroLog, ...prev].slice(0, 60));
      setPulseKey((k) => k + 1);

      let failedCount = 0;
      if (updatedTargets.length > 0) {
        void Promise.all(
          updatedTargets.map(async (t) => {
            const res = await dispatchWebhookCommand(t.device, t.command, t.code);
            if (res.status === 'gagal') failedCount += 1;
            setLogs((prev) =>
              prev.map((entry) =>
                entry.id === t.logId
                  ? { ...entry, status: res.status, detail: res.detail }
                  : entry
              )
            );
          })
        ).then(() => {
          if (failedCount > 0) {
            showToast(`Skenario selesai (${failedCount} perangkat gagal dijangkau)`);
          }
        });
        showToast(`Skenario "${scenario.name}" dikirim ke ${updatedTargets.length} hub`);
      } else {
        showToast(`Skenario "${scenario.name}" dijalankan (lokal)`);
      }
    },
    [settings.soundEnabled, settings.hapticEnabled, batterySaverActive, showToast]
  );

  // Handle One UI / Android App Shortcuts & KWGT deep links (?device=, ?scene=, ?tab=)
  useEffect(() => {
    if (deepLinkHandledRef.current || typeof window === 'undefined') return;
    deepLinkHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const devParam = params.get('device');
    const sceneParam = params.get('scene');
    const tabParam = params.get('tab') as NavTab | null;

    if (devParam && devices.some((d) => d.id === devParam)) {
      setActiveDeviceId(devParam);
      setActiveTab('remote');
      window.history.replaceState({}, '', window.location.pathname);
    } else if (sceneParam) {
      const targetScene = scenarios.find((s) => s.id === sceneParam);
      if (targetScene) {
        handleRunScenario(targetScene);
      }
      window.history.replaceState({}, '', window.location.pathname);
    } else if (tabParam && NAV_ITEMS.some((i) => i.id === tabParam)) {
      setActiveTab(tabParam);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [devices, scenarios, handleRunScenario]);

  // Subtle keyboard shortcuts on desktop while Remote tab is active
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeTab !== 'remote' || modalOpen || !activeDevice) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!activeDevice.power && e.key.toLowerCase() !== 'p') return;

      if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        handleTogglePowerById(activeDevice.id);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (activeDevice.category === 'ac') {
          const temp = (activeDevice.state as { temperature: number }).temperature;
          handleCommand(activeDevice.id, `Suhu ${Math.min(30, temp + 1)}°C`, {
            temperature: Math.min(30, temp + 1),
          });
        } else {
          handleCommand(activeDevice.id, 'Navigasi Atas');
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (activeDevice.category === 'ac') {
          const temp = (activeDevice.state as { temperature: number }).temperature;
          handleCommand(activeDevice.id, `Suhu ${Math.max(16, temp - 1)}°C`, {
            temperature: Math.max(16, temp - 1),
          });
        } else {
          handleCommand(activeDevice.id, 'Navigasi Bawah');
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleCommand(activeDevice.id, 'Navigasi Kiri');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleCommand(activeDevice.id, 'Navigasi Kanan');
      } else if (e.key.toLowerCase() === 'm') {
        if ('muted' in activeDevice.state) {
          const cur = Boolean((activeDevice.state as { muted: boolean }).muted);
          handleCommand(activeDevice.id, cur ? 'Suara Aktif' : 'Bisukan', { muted: !cur });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, modalOpen, activeDevice, handleCommand, handleTogglePowerById]);

  const handleSaveDevice = (device: ElectronicDevice) => {
    setDevices((prev) => {
      const exists = prev.some((d) => d.id === device.id);
      if (exists) {
        return prev.map((d) => (d.id === device.id ? device : d));
      }
      return [...prev, device];
    });
    setActiveDeviceId(device.id);
    setActiveTab('remote');
    showToast(editingDevice ? 'Perangkat diperbarui' : `${device.name} ditambahkan`);
    setEditingDevice(null);
  };

  const handleDeleteDevice = (deviceId: string) => {
    const target = devices.find((d) => d.id === deviceId);
    setDevices((prev) => prev.filter((d) => d.id !== deviceId));
    if (activeDeviceId === deviceId) {
      const remaining = devices.filter((d) => d.id !== deviceId);
      if (remaining[0]) setActiveDeviceId(remaining[0].id);
    }
    if (target) showToast(`${target.name} dihapus`);
  };

  const handleSaveConnection = useCallback(
    (
      deviceId: string,
      patch: Partial<
        Pick<
          ElectronicDevice,
          'brand' | 'protocol' | 'webhookUrl' | 'webhookMethod' | 'bridgeType' | 'testUrl'
        >
      >
    ) => {
      setDevices((prev) =>
        prev.map((d) => (d.id === deviceId ? { ...d, ...patch } : d))
      );
      showToast(patch.webhookUrl ? 'Koneksi perangkat disimpan' : 'Koneksi diputus (mode lokal)');
    },
    [showToast]
  );

  const handleToggleFavorite = useCallback((deviceId: string) => {
    setDevices((prev) =>
      prev.map((d) => (d.id === deviceId ? { ...d, favorite: !d.favorite } : d))
    );
  }, []);

  const handleMoveDevice = useCallback((deviceId: string, direction: 'up' | 'down') => {
    setDevices((prev) => {
      const idx = prev.findIndex((d) => d.id === deviceId);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
  }, []);

  const handleExportData = useCallback(() => {
    downloadBackupJson({
      version: 1,
      exportedAt: new Date().toISOString(),
      devices: devicesRef.current,
      scenarios,
      settings,
    });
    showToast('Backup JSON diunduh');
  }, [scenarios, settings, showToast]);

  const handleImportData = useCallback(
    (rawJson: string): boolean => {
      const parsed = parseBackupJson(rawJson);
      if (!parsed) return false;
      setDevices(parsed.devices);
      setScenarios(parsed.scenarios);
      setSettings((prev) => ({ ...prev, ...parsed.settings }));
      if (parsed.devices[0]) setActiveDeviceId(parsed.devices[0].id);
      showToast(`Backup dipulihkan (${parsed.devices.length} perangkat)`);
      return true;
    },
    [showToast]
  );

  const handleResetAllData = () => {
    setDevices(INITIAL_DEVICES);
    setScenarios(INITIAL_SCENARIOS);
    setLogs([]);
    setSettings(DEFAULT_SETTINGS);
    setActiveDeviceId(INITIAL_DEVICES[0].id);
    showToast('Data dikembalikan ke bawaan');
  };

  return (
    <div className="min-h-dvh bg-[#F3F4F6] dark:bg-[#111214] amoled:bg-[#000000] text-zinc-900 dark:text-zinc-100 transition-colors duration-200">
      {/* Top Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/85 dark:bg-[#111214]/85 amoled:bg-[#000000]/90 backdrop-blur-md border-b border-black/8 dark:border-white/8 pt-safe">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line Brand wordmark */}
          <a
            href="#remote"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('remote');
            }}
            className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0"
          >
            Kendali
          </a>

          {/* Zone 2: 5 single-line nav links (desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 ${
                    active
                      ? 'text-zinc-900 dark:text-zinc-100 border-[#F95738]'
                      : 'text-zinc-500 dark:text-zinc-400 border-transparent hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingDevice(null);
                setModalOpen(true);
              }}
              className="remote-key inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#F95738] text-white text-xs sm:text-sm font-medium hover:bg-[#e44a2c] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-12 space-y-4">
        {/* Seamless In-Place App Update Banner (no uninstall needed) */}
        {appUpdate.updateAvailable && (
          <div className="rounded-2xl bg-zinc-900 dark:bg-[#1C1F26] border border-[#F95738]/40 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm">
              <RefreshCw className="w-4 h-4 text-[#F95738] shrink-0" />
              <span>Pembaruan tersedia — langsung update tanpa uninstall APK.</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void appUpdate.applyUpdate()}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#F95738] text-white text-xs font-semibold hover:bg-[#e44a2c] cursor-pointer whitespace-nowrap"
              >
                Perbarui
              </button>
              <button
                type="button"
                onClick={appUpdate.dismissUpdate}
                aria-label="Tutup pemberitahuan pembaruan"
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'remote' && (
          <div className="space-y-4">
            {/* Subtle Battery Saver Notice when active */}
            {batterySaverActive && (
              <div className="flex items-center justify-between gap-2 px-1 text-xs text-zinc-600 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <BatteryLow className="w-4 h-4 text-[#F95738]" />
                  <span>
                    Hemat baterai aktif
                    {battery.supported ? ` (${battery.level}%)` : ''} · IR redup &amp; haptic mati
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('pengaturan')}
                  className="text-zinc-800 dark:text-zinc-200 underline underline-offset-2 cursor-pointer whitespace-nowrap"
                >
                  Atur
                </button>
              </div>
            )}

            {/* Compact Mini Quick Widget Bar (mobile/tablet & Galaxy A15 friendly) */}
            {settings.showMiniWidget && pinnedWidgetDevices.length > 0 && (
              <div className="lg:hidden grid grid-cols-4 gap-2">
                {pinnedWidgetDevices.map((dev) => (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => handleTogglePowerById(dev.id)}
                    className={`remote-key min-h-[58px] px-2 py-2 rounded-2xl border flex flex-col items-center justify-center gap-1 cursor-pointer ${
                      dev.power
                        ? batterySaverActive
                          ? 'bg-zinc-200 dark:bg-[#1E2025] border-black/10 dark:border-white/15 text-zinc-900 dark:text-zinc-100'
                          : 'bg-white dark:bg-[#1A1D22] amoled:bg-[#0D0E12] border-[#F95738]/45 text-[#E04427] dark:text-[#FF7457]'
                        : 'bg-white/70 dark:bg-[#14161A] amoled:bg-[#07080A] border-black/6 dark:border-white/6 text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    <DeviceIcon category={dev.category} className="w-4 h-4" />
                    <span className="text-[10px] font-medium truncate max-w-full">
                      {dev.name.split(' ')[0]}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Mobile Horizontal Device Switcher */}
            <div className="lg:hidden flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {sortedDevices.map((dev) => {
                const selected = activeDevice?.id === dev.id;
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => setActiveDeviceId(dev.id)}
                    className={`remote-key inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-2xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border ${
                      selected
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                        : 'bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] text-zinc-700 dark:text-zinc-300 border-black/8 dark:border-white/8'
                    }`}
                  >
                    <DeviceIcon category={dev.category} className="w-4 h-4" />
                    <span>{dev.name}</span>
                  </button>
                );
              })}
            </div>

            {devices.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-12 text-center space-y-4">
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Belum ada perangkat elektronik tersimpan.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingDevice(null);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-2xl bg-[#F95738] text-white text-sm font-medium cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Perangkat Pertama</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Desktop Left Rail: Device List */}
                <aside className="hidden lg:block lg:col-span-3 space-y-4">
                  <div className="flex items-center justify-between">
                    <h1 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Daftar Perangkat
                    </h1>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {devices.filter((d) => d.power).length}/{devices.length} nyala
                    </span>
                  </div>

                  {/* Room Filter */}
                  <div className="flex flex-wrap gap-1.5">
                    {rooms.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRoomFilter(r)}
                        className={`min-h-[34px] px-2.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                          roomFilter === r
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                            : 'bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] text-zinc-600 dark:text-zinc-400 border border-black/8 dark:border-white/8'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>

                  <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 divide-y divide-black/6 dark:divide-white/6 overflow-hidden">
                    {sidebarDevices.map((dev) => {
                      const selected = activeDevice?.id === dev.id;
                      return (
                        <div
                          key={dev.id}
                          className={`p-3 flex items-center justify-between gap-2 transition-colors ${
                            selected ? 'bg-zinc-100/90 dark:bg-[#22252B] amoled:bg-[#14161A]' : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveDeviceId(dev.id)}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                selected
                                  ? 'bg-[#F95738] text-white'
                                  : dev.power
                                    ? 'bg-[#F95738]/12 text-[#E04427] dark:text-[#FF7457]'
                                    : 'bg-zinc-100 dark:bg-[#262930] text-zinc-500'
                              }`}
                            >
                              <DeviceIcon category={dev.category} className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                                {dev.name}
                              </div>
                              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                {dev.brand} · {dev.room}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleTogglePowerById(dev.id)}
                            aria-label={dev.power ? `Matikan ${dev.name}` : `Nyalakan ${dev.name}`}
                            className={`remote-key min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                              dev.power
                                ? 'text-[#F95738] bg-[#F95738]/10'
                                : 'text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-white/10'
                            }`}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </aside>

                {/* Center Focal Anchor: Tactile Remote Deck */}
                <section className="lg:col-span-5 max-w-[440px] w-full mx-auto lg:max-w-none">
                  {activeDevice && (
                    <RemoteDeck
                      device={activeDevice}
                      pulseKey={pulseKey}
                      lastCode={lastCode}
                      showIrCodes={settings.showIrCodes}
                      batterySaverActive={batterySaverActive}
                      oneHandMode={settings.oneHandMode}
                      onCommand={handleCommand}
                      onPreviewPatch={handlePreviewPatch}
                      onOpenConnect={(dev) => setConnectDevice(dev)}
                    />
                  )}
                </section>

                {/* Right Panel: Device Details, Quick Scenarios & Install Prompt */}
                <aside className="lg:col-span-4 space-y-5">
                  {activeDevice && (
                    <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          Detail Perangkat
                        </h2>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConnectDevice(activeDevice)}
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[#F95738] text-white text-xs font-medium hover:bg-[#e44a2c] cursor-pointer"
                          >
                            <span>Hubungkan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDevice(activeDevice);
                              setModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-zinc-100 dark:bg-[#22252B] text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-[#2B2F37] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </div>

                      <dl className="divide-y divide-black/6 dark:divide-white/6 text-xs">
                        <div className="py-2 flex justify-between gap-2">
                          <dt className="text-zinc-500 dark:text-zinc-400">Kategori</dt>
                          <dd className="text-zinc-900 dark:text-zinc-100 font-medium">
                            {CATEGORY_LABELS[activeDevice.category]}
                          </dd>
                        </div>
                        <div className="py-2 flex justify-between gap-2">
                          <dt className="text-zinc-500 dark:text-zinc-400">Merek &amp; Model</dt>
                          <dd className="text-zinc-900 dark:text-zinc-100 font-medium text-right">
                            {activeDevice.brand} · {activeDevice.model}
                          </dd>
                        </div>
                        <div className="py-2 flex justify-between gap-2">
                          <dt className="text-zinc-500 dark:text-zinc-400">Ruangan</dt>
                          <dd className="text-zinc-900 dark:text-zinc-100 font-medium">
                            {activeDevice.room}
                          </dd>
                        </div>
                        <div className="py-2 flex justify-between gap-2">
                          <dt className="text-zinc-500 dark:text-zinc-400">Alamat Sinyal</dt>
                          <dd className="font-mono text-zinc-900 dark:text-zinc-100">
                            {activeDevice.irAddress}
                          </dd>
                        </div>
                        <div className="py-2 flex justify-between gap-2">
                          <dt className="text-zinc-500 dark:text-zinc-400">Mode Kirim</dt>
                          <dd className="text-zinc-900 dark:text-zinc-100 font-medium">
                            {activeDevice.webhookUrl ? 'HTTP Hub Terhubung' : `${activeDevice.protocol} (Lokal)`}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}

                  {/* Quick Scenarios */}
                  <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        Skenario Cepat
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('skenario')}
                        className="text-xs text-[#E04427] dark:text-[#FF7457] font-medium cursor-pointer"
                      >
                        Lihat semua
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {scenarios.slice(0, 4).map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => handleRunScenario(sc)}
                          className="remote-key min-h-[48px] px-3 py-2.5 rounded-2xl bg-zinc-100 dark:bg-[#22252B] amoled:bg-[#14161A] hover:bg-zinc-200 dark:hover:bg-[#2B2F37] text-left flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {sc.name}
                          </span>
                          <Play className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Recent Device Activity */}
                  {recentDeviceLogs.length > 0 && (
                    <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          Perintah Terakhir
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('pengaturan')}
                          className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                        >
                          Riwayat
                        </button>
                      </div>
                      <ul className="divide-y divide-black/6 dark:divide-white/6 text-xs">
                        {recentDeviceLogs.map((l) => (
                          <li key={l.id} className="py-2 flex items-center justify-between gap-2">
                            <span className="text-zinc-800 dark:text-zinc-200 truncate">
                              {l.command}
                            </span>
                            <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
                              {formatClock(l.timestamp)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* In-App PWA Install Prompt (shown only when browser offers install) */}
                  {!isInstalled && isInstallable && (
                    <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          Pasang Aplikasi
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                          Pasang di Galaxy A15, update langsung tanpa uninstall.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void install()}
                        className="remote-key inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-2xl bg-[#F95738] text-white text-xs font-medium cursor-pointer shrink-0"
                      >
                        <Download className="w-4 h-4" />
                        <span>Pasang</span>
                      </button>
                    </div>
                  )}
                </aside>
              </div>
            )}
          </div>
        )}

        {activeTab === 'perangkat' && (
          <DevicesView
            devices={sortedDevices}
            activeDeviceId={activeDeviceId}
            onSelectRemote={(id) => {
              setActiveDeviceId(id);
              setActiveTab('remote');
            }}
            onTogglePower={handleTogglePowerById}
            onToggleFavorite={handleToggleFavorite}
            onMoveDevice={handleMoveDevice}
            onOpenConnect={(dev) => setConnectDevice(dev)}
            onAddNew={() => {
              setEditingDevice(null);
              setModalOpen(true);
            }}
            onEdit={(dev) => {
              setEditingDevice(dev);
              setModalOpen(true);
            }}
            onDelete={handleDeleteDevice}
          />
        )}

        {activeTab === 'widget' && (
          <WidgetView
            devices={devices}
            scenarios={scenarios}
            settings={settings}
            batterySaverActive={batterySaverActive}
            onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
            onTogglePower={handleTogglePowerById}
            onOpenRemote={(id) => {
              setActiveDeviceId(id);
              setActiveTab('remote');
            }}
            onRunScenario={handleRunScenario}
          />
        )}

        {activeTab === 'skenario' && (
          <ScenariosView
            devices={devices}
            scenarios={scenarios}
            onRunScenario={handleRunScenario}
            onAddScenario={(sc) => {
              setScenarios((prev) => [sc, ...prev]);
              showToast(`Skenario "${sc.name}" disimpan`);
            }}
            onDeleteScenario={(id) => {
              setScenarios((prev) => prev.filter((s) => s.id !== id));
              showToast('Skenario dihapus');
            }}
          />
        )}

        {activeTab === 'pengaturan' && (
          <SettingsView
            settings={settings}
            logs={logs}
            battery={battery}
            batterySaverActive={batterySaverActive}
            appUpdate={appUpdate}
            onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
            onClearLogs={() => {
              setLogs([]);
              showToast('Riwayat dibersihkan');
            }}
            onExportData={handleExportData}
            onImportData={handleImportData}
            onResetAllData={handleResetAllData}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (5 tabs tailored for Galaxy A15 360px–412px) */}
      <nav
        aria-label="Navigasi utama"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/92 dark:bg-[#141619]/92 amoled:bg-[#000000]/95 backdrop-blur-md border-t border-black/8 dark:border-white/8"
      >
        <div className="grid grid-cols-5 h-full items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                  active
                    ? 'text-[#F95738]'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Add / Edit Device Modal */}
      <DeviceFormModal
        open={modalOpen}
        editingDevice={editingDevice}
        onClose={() => {
          setModalOpen(false);
          setEditingDevice(null);
        }}
        onSave={handleSaveDevice}
      />

      {/* Easy Connect TV / QR / Wi-Fi Modal */}
      <ConnectDeviceModal
        open={Boolean(connectDevice)}
        device={connectDevice ? devices.find((d) => d.id === connectDevice.id) || connectDevice : null}
        onClose={() => setConnectDevice(null)}
        onSaveConnection={handleSaveConnection}
        onQuickTestCommand={(deviceId, command, togglePower) => {
          handleCommand(deviceId, command, undefined, togglePower);
          showToast(`Mengirim tes: ${command}`);
        }}
      />

      {/* Offline Status Banner */}
      <OfflineBanner />

      {/* Transient Confirmation Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
