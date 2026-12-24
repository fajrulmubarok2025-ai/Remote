import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Pin,
  Power,
  Smartphone,
} from 'lucide-react';
import { CATEGORY_SHORT_LABELS } from '../data/presets';
import type { AppSettings, ElectronicDevice, Scenario } from '../types/remote';
import { DeviceIcon } from './DeviceIcon';

interface WidgetViewProps {
  devices: ElectronicDevice[];
  scenarios: Scenario[];
  settings: AppSettings;
  batterySaverActive: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onTogglePower: (deviceId: string) => void;
  onOpenRemote: (deviceId: string) => void;
  onRunScenario: (scenario: Scenario) => void;
}

export const WidgetView: React.FC<WidgetViewProps> = ({
  devices,
  scenarios,
  settings,
  batterySaverActive,
  onUpdateSettings,
  onTogglePower,
  onOpenRemote,
  onRunScenario,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const pinnedDevices = useMemo(() => {
    const picked = settings.widgetDeviceIds
      .map((id) => devices.find((d) => d.id === id))
      .filter((d): d is ElectronicDevice => Boolean(d));
    return picked.length > 0 ? picked : devices.slice(0, 4);
  }, [devices, settings.widgetDeviceIds]);

  const togglePin = (deviceId: string) => {
    const exists = settings.widgetDeviceIds.includes(deviceId);
    if (exists) {
      if (settings.widgetDeviceIds.length <= 1) return;
      onUpdateSettings({
        widgetDeviceIds: settings.widgetDeviceIds.filter((id) => id !== deviceId),
      });
    } else {
      if (settings.widgetDeviceIds.length >= 6) return;
      onUpdateSettings({
        widgetDeviceIds: [...settings.widgetDeviceIds, deviceId],
      });
    }
  };

  const copyShortcutUrl = async (id: string, query: string) => {
    const basePath = window.location.pathname.endsWith('/')
      ? window.location.pathname
      : `${window.location.pathname}/`;
    const url = `${window.location.origin}${basePath}${query}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const getDeviceQuickStat = (dev: ElectronicDevice): string => {
    if (!dev.power) return 'Mati';
    switch (dev.category) {
      case 'ac':
        return `${(dev.state as { temperature: number }).temperature}°C`;
      case 'tv':
      case 'stb':
        return `CH ${(dev.state as { channel: number }).channel}`;
      case 'fan':
        return `Lvl ${(dev.state as { speed: number }).speed}`;
      case 'light':
        return `${(dev.state as { brightness: number }).brightness}%`;
      case 'audio':
        return `Vol ${(dev.state as { volume: number }).volume}`;
      case 'projector':
        return (dev.state as { input: string }).input;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Widget Cepat
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Atur widget kontrol untuk layar Samsung Galaxy A15 dan pintasan cepat One UI.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Interactive One UI-style Widget Preview */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Pratinjau Widget Aktif (Dapat Ditekan Langsung)
            </span>
            <div className="inline-flex p-1 rounded-xl bg-zinc-200/80 dark:bg-[#1E2126]">
              {(['grid', 'row'] as const).map((layout) => (
                <button
                  key={layout}
                  type="button"
                  onClick={() => onUpdateSettings({ widgetLayout: layout })}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    settings.widgetLayout === layout
                      ? 'bg-white dark:bg-[#2E323A] text-zinc-900 dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {layout === 'grid' ? 'Grid 2×2' : 'Baris'}
                </button>
              ))}
            </div>
          </div>

          {/* Samsung One UI Widget Frame */}
          <div className="rounded-[2rem] bg-zinc-200/70 dark:bg-[#0D0F12] [.amoled_&]:dark:bg-[#050506] border border-black/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">Kendali</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {devices.filter((d) => d.power).length}/{devices.length} nyala
                </span>
              </div>
              {scenarios.find((s) => s.id === 'scene-away') && (
                <button
                  type="button"
                  onClick={() => {
                    const sc = scenarios.find((s) => s.id === 'scene-away');
                    if (sc) onRunScenario(sc);
                  }}
                  className="remote-key min-h-[36px] px-3 rounded-xl bg-zinc-900 dark:bg-white/12 text-white text-xs font-medium cursor-pointer"
                >
                  Matikan Semua
                </button>
              )}
            </div>

            <div
              className={
                settings.widgetLayout === 'grid'
                  ? 'grid grid-cols-2 gap-3'
                  : 'flex gap-2.5 overflow-x-auto no-scrollbar pb-1'
              }
            >
              {pinnedDevices.map((dev) => (
                <div
                  key={dev.id}
                  className={`rounded-3xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                    settings.widgetLayout === 'row' ? 'min-w-[144px] shrink-0' : ''
                  } ${
                    dev.power
                      ? 'bg-white dark:bg-[#1B1E24] [.amoled_&]:dark:bg-[#121418] border-[#F95738]/40'
                      : 'bg-white/75 dark:bg-[#15171B] [.amoled_&]:dark:bg-[#0A0B0D] border-black/8 dark:border-white/8'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onTogglePower(dev.id)}
                      aria-label={dev.power ? `Matikan ${dev.name}` : `Nyalakan ${dev.name}`}
                      className={`remote-key w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer ${
                        dev.power
                          ? batterySaverActive
                            ? 'bg-zinc-800 dark:bg-zinc-200 text-white dark:text-zinc-900'
                            : 'bg-[#F95738] text-white'
                          : 'bg-zinc-200/80 dark:bg-[#23262D] text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenRemote(dev.id)}
                      aria-label={`Buka remote ${dev.name}`}
                      className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/8 cursor-pointer"
                    >
                      <DeviceIcon category={dev.category} className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenRemote(dev.id)}
                    className="text-left min-w-0 cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {dev.name}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate">{CATEGORY_SHORT_LABELS[dev.category]}</span>
                      <span className="font-mono tabular-nums shrink-0">
                        {getDeviceQuickStat(dev)}
                      </span>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Toggle Mini Widget inside Remote Tab */}
          <div className="rounded-3xl bg-white dark:bg-[#181A1E] [.amoled_&]:dark:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Tampilkan Widget Mini di Layar Remote
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Akses saklar cepat perangkat lain tanpa berpindah tab.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showMiniWidget}
              aria-label="Tampilkan Widget Mini di Layar Remote"
              onClick={() => onUpdateSettings({ showMiniWidget: !settings.showMiniWidget })}
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                settings.showMiniWidget ? 'bg-[#F95738]' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform duration-150 ${
                  settings.showMiniWidget ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Samsung Galaxy A15 Home Screen Guide */}
          <div className="rounded-3xl bg-white dark:bg-[#181A1E] [.amoled_&]:dark:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-5 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-5 h-5 text-[#F95738] shrink-0" />
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Cara Pasang Pintasan di Samsung Galaxy A15
              </h2>
            </div>
            <ol className="text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5 leading-relaxed list-decimal list-inside">
              <li>Pasang Kendali dari Chrome/Samsung Internet ke layar utama.</li>
              <li>Tekan &amp; tahan ikon <strong>Kendali</strong> di One UI untuk membuka widget pintasan: Remote TV, Remote AC, Matikan Semua, dan Widget Cepat.</li>
              <li>Tarik pintasan langsung ke layar utama Galaxy A15 agar sekali ketuk langsung membuka remote.</li>
              <li>Untuk widget kustom KWGT atau Samsung Modes &amp; Routines, salin tautan cepat di panel sebelah kanan.</li>
            </ol>
          </div>
        </section>

        {/* Right: Pin Device Selector & Deep Link Copy */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl bg-white dark:bg-[#181A1E] [.amoled_&]:dark:bg-[#0B0C0E] border border-black/8 dark:border-white/8 overflow-hidden">
            <div className="px-5 py-4 border-b border-black/6 dark:border-white/6 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Pilih Perangkat Widget
              </h2>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                {settings.widgetDeviceIds.length}/6
              </span>
            </div>
            <ul className="divide-y divide-black/6 dark:divide-white/6">
              {devices.map((dev) => {
                const pinned = settings.widgetDeviceIds.includes(dev.id);
                const query = `?device=${encodeURIComponent(dev.id)}`;
                return (
                  <li
                    key={dev.id}
                    className="px-4 py-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <DeviceIcon category={dev.category} className="w-4 h-4 text-zinc-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {dev.name}
                        </div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {dev.room} · {dev.brand}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void copyShortcutUrl(dev.id, query)}
                        aria-label={`Salin tautan pintasan ${dev.name}`}
                        title="Salin tautan untuk Samsung Routines / KWGT"
                        className="min-w-[38px] min-h-[38px] rounded-xl bg-zinc-100 dark:bg-[#22252B] text-zinc-600 dark:text-zinc-300 flex items-center justify-center hover:bg-zinc-200 dark:hover:bg-[#2B2F37] cursor-pointer"
                      >
                        {copiedId === dev.id ? (
                          <Check className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePin(dev.id)}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                          pinned
                            ? 'bg-[#F95738] text-white'
                            : 'bg-zinc-100 dark:bg-[#22252B] text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                        <span>{pinned ? 'Disematkan' : 'Sematkan'}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Scenario Deep Link Shortcuts */}
          <div className="rounded-3xl bg-white dark:bg-[#181A1E] [.amoled_&]:dark:bg-[#0B0C0E] border border-black/8 dark:border-white/8 overflow-hidden">
            <div className="px-5 py-4 border-b border-black/6 dark:border-white/6">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Tautan Pintasan Skenario
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Tempel di One UI Modes &amp; Routines atau widget URL.
              </p>
            </div>
            <ul className="divide-y divide-black/6 dark:divide-white/6">
              {scenarios.map((sc) => {
                const query = `?scene=${encodeURIComponent(sc.id)}`;
                return (
                  <li key={sc.id} className="px-5 py-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {sc.name}
                      </div>
                      <div className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        /{query}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyShortcutUrl(sc.id, query)}
                      className="min-h-[38px] px-3 rounded-xl bg-zinc-100 dark:bg-[#22252B] text-xs font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {copiedId === sc.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Disalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
};
