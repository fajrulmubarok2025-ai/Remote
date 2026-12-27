import React, { useRef, useState } from 'react';
import {
  BatteryCharging,
  BatteryLow,
  BatteryMedium,
  Download,
  FileDown,
  FileUp,
  Hand,
  Moon,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Sun,
  SunMedium,
  Trash2,
  Vibrate,
  Volume2,
} from 'lucide-react';
import { APP_VERSION, type AppUpdateState } from '../hooks/useAppUpdate';
import type { BatteryInfo } from '../hooks/useBattery';
import { usePWAInstall } from '../hooks/usePWA';
import type { AppSettings, CommandLog } from '../types/remote';
import { formatClock } from '../utils/hardware';

interface SettingsViewProps {
  settings: AppSettings;
  logs: CommandLog[];
  battery: BatteryInfo;
  batterySaverActive: boolean;
  appUpdate: AppUpdateState;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearLogs: () => void;
  onExportData: () => void;
  onImportData: (rawJson: string) => boolean;
  onResetAllData: () => void;
}

const THRESHOLDS = [15, 20, 30];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  logs,
  battery,
  batterySaverActive,
  appUpdate,
  onUpdateSettings,
  onClearLogs,
  onExportData,
  onImportData,
  onResetAllData,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const batteryIcon = battery.charging ? (
    <BatteryCharging className="w-5 h-5 text-emerald-500 shrink-0" />
  ) : battery.supported && battery.level <= settings.batteryThreshold ? (
    <BatteryLow className="w-5 h-5 text-[#F95738] shrink-0" />
  ) : (
    <BatteryMedium className="w-5 h-5 text-zinc-500 shrink-0" />
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Pengaturan &amp; Riwayat
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Kelola hemat baterai otomatis, pembaruan langsung tanpa uninstall, dan tampilan Samsung Galaxy A15.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left Column: Battery Saver, In-Place Updates, Install, Preferences */}
        <div className="space-y-5">
          {/* In-Place App Update Card (No Uninstall Needed) */}
          <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-zinc-100 dark:bg-[#22252B] amoled:bg-[#14161A] text-zinc-900 dark:text-zinc-100 flex items-center justify-center shrink-0">
                  <RefreshCw className={`w-5 h-5 ${appUpdate.checking ? 'animate-spin' : ''}`} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Pembaruan Langsung (Tanpa Uninstall)
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                    Versi terpasang v{APP_VERSION}
                    {appUpdate.lastCheckedAt
                      ? ` · Dicek ${formatClock(appUpdate.lastCheckedAt)}`
                      : ''}
                  </p>
                </div>
              </div>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Pembaruan diterapkan langsung di tempat melalui cache aplikasi sehingga semua perangkat, skenario, dan riwayat Anda tetap aman tanpa perlu menghapus aplikasi.
            </p>

            {appUpdate.statusMessage && (
              <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                {appUpdate.statusMessage}
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {appUpdate.updateAvailable ? (
                <button
                  type="button"
                  onClick={() => void appUpdate.applyUpdate()}
                  className="remote-key inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-[#F95738] text-white text-sm font-medium hover:bg-[#e44a2c] cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Perbarui Sekarang</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={appUpdate.checking}
                  onClick={() => void appUpdate.checkForUpdate()}
                  className="remote-key inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${appUpdate.checking ? 'animate-spin' : ''}`} />
                  <span>{appUpdate.checking ? 'Memeriksa...' : 'Periksa Pembaruan'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Battery Saver Settings */}
          <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {batteryIcon}
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Hemat Baterai
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {battery.supported
                      ? `Baterai perangkat: ${battery.level}%${battery.charging ? ' · Mengisi daya' : ''}`
                      : 'Pembacaan level baterai otomatis aktif di Chrome Android'}
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-medium shrink-0 ${
                  batterySaverActive
                    ? 'text-[#E04427] dark:text-[#FF7457]'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {batterySaverActive ? 'Aktif' : 'Normal'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-zinc-100 dark:bg-[#1E2126]">
              {(
                [
                  { id: 'auto', label: 'Otomatis' },
                  { id: 'on', label: 'Selalu Aktif' },
                  { id: 'off', label: 'Nonaktif' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ batterySaverMode: opt.id })}
                  className={`min-h-[40px] rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                    settings.batterySaverMode === opt.id
                      ? 'bg-white dark:bg-[#2E323A] text-zinc-900 dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {settings.batterySaverMode === 'auto' && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  Aktifkan saat baterai di bawah
                </span>
                <div className="flex items-center gap-1.5">
                  {THRESHOLDS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => onUpdateSettings({ batteryThreshold: t })}
                      className={`min-h-[36px] px-3 rounded-xl font-mono tabular-nums text-xs font-medium cursor-pointer ${
                        settings.batteryThreshold === t
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                          : 'bg-zinc-100 dark:bg-[#22252B] text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {t}%
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Saat aktif, animasi IR pulse diredupkan, putaran animasi kipas dijeda, dan getaran haptic dinonaktifkan otomatis untuk menghemat daya baterai.
            </p>
          </div>

          {/* Install as App (PWA) Card */}
          <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-5 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#F95738]/12 text-[#E04427] dark:text-[#FF7457] flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Pasang Kendali di Layar Utama
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                  {isInstalled
                    ? 'Kendali sudah terpasang sebagai aplikasi mandiri dan mendukung pembaruan otomatis tanpa uninstall.'
                    : 'Gunakan di Samsung Galaxy A15 atau iPhone sebagai aplikasi mandiri dengan dukungan mode offline dan pintasan widget.'}
                </p>
              </div>
            </div>

            {!isInstalled && (
              <div className="flex flex-wrap gap-2 pt-1">
                {isInstallable ? (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="remote-key inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-[#F95738] text-white text-sm font-medium hover:bg-[#e44a2c] cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Pasang Sekarang</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowGuide((v) => !v)}
                    className="remote-key inline-flex items-center gap-2 min-h-[44px] px-4 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{showGuide ? 'Tutup Panduan' : 'Cara Pasang di HP'}</span>
                  </button>
                )}
              </div>
            )}

            {showGuide && !isInstalled && (
              <div className="rounded-2xl bg-zinc-100 dark:bg-[#22252B] p-4 text-xs text-zinc-700 dark:text-zinc-300 space-y-2 leading-relaxed">
                {isIOS ? (
                  <>
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                      Panduan iPhone / iPad (Safari):
                    </div>
                    <p>1. Ketuk ikon Bagikan (Share) di bilah bawah Safari.</p>
                    <p>2. Pilih Tambahkan ke Layar Utama (Add to Home Screen).</p>
                    <p>3. Ketuk Tambah di pojok kanan atas.</p>
                  </>
                ) : (
                  <>
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                      Panduan Samsung Galaxy A15 (Chrome / Samsung Internet):
                    </div>
                    <p>1. Ketuk ikon menu titik tiga atau garis tiga di browser.</p>
                    <p>2. Pilih Instal aplikasi atau Tambahkan ke layar utama.</p>
                    <p>3. Saat ada versi baru, cukup ketuk Perbarui di dalam aplikasi tanpa uninstall.</p>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Toggles */}
          <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 divide-y divide-black/6 dark:divide-white/6">
            <div className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {settings.theme === 'dark' ? (
                  <Moon className="w-5 h-5 text-zinc-500" />
                ) : (
                  <Sun className="w-5 h-5 text-zinc-500" />
                )}
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Tema Tampilan
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {settings.theme === 'dark' ? 'Mode Gelap' : 'Mode Terang'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
                }
                className="min-h-[40px] px-3.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] text-xs font-medium text-zinc-900 dark:text-zinc-100 cursor-pointer"
              >
                {settings.theme === 'dark' ? 'Ke Terang' : 'Ke Gelap'}
              </button>
            </div>

            <ToggleRow
              icon={<Moon className="w-5 h-5 text-zinc-500" />}
              title="Hitam Pekat AMOLED"
              subtitle="Optimal untuk layar Super AMOLED Samsung Galaxy A15."
              checked={settings.amoledBlack}
              onChange={(v) => onUpdateSettings({ amoledBlack: v })}
            />

            <ToggleRow
              icon={<Volume2 className="w-5 h-5 text-zinc-500" />}
              title="Suara Klik Tombol"
              subtitle="Bunyi klik mekanis halus saat tombol ditekan."
              checked={settings.soundEnabled}
              onChange={(v) => onUpdateSettings({ soundEnabled: v })}
            />

            <ToggleRow
              icon={<Vibrate className="w-5 h-5 text-zinc-500" />}
              title="Getaran (Haptic)"
              subtitle={
                batterySaverActive
                  ? 'Dijeda otomatis karena Hemat Baterai sedang aktif.'
                  : 'Umpan balik getar ringan pada perangkat yang mendukung.'
              }
              checked={settings.hapticEnabled}
              onChange={(v) => onUpdateSettings({ hapticEnabled: v })}
            />

            <ToggleRow
              icon={<Smartphone className="w-5 h-5 text-zinc-500" />}
              title="Tampilkan Kode IR"
              subtitle="Perlihatkan kode hex sinyal di bagian bawah remote."
              checked={settings.showIrCodes}
              onChange={(v) => onUpdateSettings({ showIrCodes: v })}
            />

            <ToggleRow
              icon={<SunMedium className="w-5 h-5 text-zinc-500" />}
              title="Layar Tetap Menyala"
              subtitle="Cegah layar Galaxy A15 mati saat tab Remote terbuka."
              checked={settings.keepScreenAwake}
              onChange={(v) => onUpdateSettings({ keepScreenAwake: v })}
            />

            <ToggleRow
              icon={<Hand className="w-5 h-5 text-zinc-500" />}
              title="Mode Satu Tangan"
              subtitle="Layout remote lebih ringkas agar mudah dijangkau jempol."
              checked={settings.oneHandMode}
              onChange={(v) => onUpdateSettings({ oneHandMode: v })}
            />

            <div className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <RotateCcw className="w-5 h-5 text-zinc-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Reset Data Lokal
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {confirmReset
                      ? 'Yakin hapus semua perangkat & kembalikan bawaan?'
                      : 'Kembalikan daftar perangkat & skenario ke bawaan awal.'}
                  </div>
                </div>
              </div>
              {confirmReset ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[38px] px-3 rounded-xl bg-zinc-100 dark:bg-[#22252B] text-zinc-700 dark:text-zinc-300 text-xs font-medium cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllData();
                      setConfirmReset(false);
                    }}
                    className="min-h-[38px] px-3 rounded-xl bg-red-600 text-white text-xs font-medium cursor-pointer"
                  >
                    Ya, Reset
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-500/20 cursor-pointer shrink-0"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Backup & Restore JSON */}
          <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-5 space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Backup &amp; Pulihkan Data
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                Simpan semua daftar TV, alamat IP bridge, skenario, dan setelan ke file JSON agar mudah dipindahkan ke HP lain.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onExportData();
                  setBackupMessage({ ok: true, text: 'File backup JSON berhasil diunduh.' });
                }}
                className="min-h-[44px] rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="min-h-[44px] rounded-2xl bg-zinc-100 dark:bg-[#22252B] text-zinc-900 dark:text-zinc-100 text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileUp className="w-4 h-4" />
                <span>Import JSON</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  void file.text().then((text) => {
                    const ok = onImportData(text);
                    setBackupMessage(
                      ok
                        ? { ok: true, text: 'Data backup berhasil dipulihkan.' }
                        : { ok: false, text: 'File JSON tidak valid atau bukan backup Kendali.' }
                    );
                  });
                  e.target.value = '';
                }}
              />
            </div>
            {backupMessage && (
              <p
                className={`text-xs font-medium ${
                  backupMessage.ok
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {backupMessage.text}
              </p>
            )}
          </div>

          {/* Hardware Controls Info */}
          <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-5 space-y-2">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Catatan Koneksi Fisik
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Samsung Galaxy A15 tidak memiliki IR Blaster bawaan. Untuk kontrol TV/AC/kipas biasa,
              hubungkan ke <strong>Tasmota IR</strong>, <strong>ESP32 IR</strong>, atau{' '}
              <strong>Home Assistant</strong>. Untuk Smart TV Samsung/LG, gunakan mode{' '}
              <strong>WebSocket (WS)</strong> di dalam APK Android agar bisa pairing langsung lewat
              Wi-Fi tanpa dibatasi browser.
            </p>
          </div>
        </div>

        {/* Right Column: Command History Log */}
        <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 overflow-hidden">
          <div className="px-5 py-4 border-b border-black/6 dark:border-white/6 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Riwayat Perintah
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {logs.length} aktivitas terakhir tersimpan lokal
              </p>
            </div>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={onClearLogs}
                aria-label="Hapus riwayat"
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-medium text-zinc-500 hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bersihkan</span>
              </button>
            )}
          </div>

          {logs.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
              Belum ada tombol yang ditekan. Riwayat perintah akan muncul di sini.
            </div>
          ) : (
            <ul className="divide-y divide-black/6 dark:divide-white/6 max-h-[520px] overflow-y-auto">
              {logs.map((log) => (
                <li key={log.id} className="px-5 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {log.command}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                      {log.deviceName} · <span className="font-mono">{log.code}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400">
                      {formatClock(log.timestamp)}
                    </div>
                    <div
                      className={`text-[11px] font-medium ${
                        log.status === 'terkirim'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : log.status === 'gagal'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {log.status === 'terkirim'
                        ? `HTTP OK${log.detail ? ` (${log.detail})` : ''}`
                        : log.status === 'gagal'
                          ? `Gagal${log.detail ? ` (${log.detail})` : ''}`
                          : 'Lokal'}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

interface ToggleRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ icon, title, subtitle, checked, onChange }) => (
  <div className="p-4 flex items-center justify-between gap-4">
    <div className="flex items-center gap-3 min-w-0">
      {icon}
      <div className="min-w-0">
        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{title}</div>
        <div className="text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</div>
      </div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={title}
      onClick={() => onChange(!checked)}
      className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
        checked ? 'bg-[#F95738]' : 'bg-zinc-300 dark:bg-zinc-700'
      }`}
    >
      <span
        className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform duration-150 ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);
