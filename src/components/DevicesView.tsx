import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Pencil,
  Plus,
  Power,
  QrCode,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../data/presets';
import type { ElectronicDevice } from '../types/remote';
import {
  formatRelativeTime,
  getConnectionLabel,
  isDeviceConnected,
} from '../utils/hardware';
import { DeviceIcon } from './DeviceIcon';

interface DevicesViewProps {
  devices: ElectronicDevice[];
  activeDeviceId: string;
  onSelectRemote: (deviceId: string) => void;
  onTogglePower: (deviceId: string) => void;
  onToggleFavorite: (deviceId: string) => void;
  onMoveDevice: (deviceId: string, direction: 'up' | 'down') => void;
  onOpenConnect: (device: ElectronicDevice) => void;
  onAddNew: () => void;
  onEdit: (device: ElectronicDevice) => void;
  onDelete: (deviceId: string) => void;
}

export const DevicesView: React.FC<DevicesViewProps> = ({
  devices,
  activeDeviceId,
  onSelectRemote,
  onTogglePower,
  onToggleFavorite,
  onMoveDevice,
  onOpenConnect,
  onAddNew,
  onEdit,
  onDelete,
}) => {
  const [query, setQuery] = useState('');
  const [roomFilter, setRoomFilter] = useState('Semua');

  const rooms = useMemo(() => {
    const unique = Array.from(new Set(devices.map((d) => d.room)));
    return ['Semua', ...unique];
  }, [devices]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return devices.filter((d) => {
      const matchRoom = roomFilter === 'Semua' || d.room === roomFilter;
      const matchQuery =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.brand.toLowerCase().includes(q) ||
        CATEGORY_LABELS[d.category].toLowerCase().includes(q);
      return matchRoom && matchQuery;
    });
  }, [devices, query, roomFilter]);

  const activeCount = devices.filter((d) => d.power).length;
  const connectedCount = devices.filter((d) => isDeviceConnected(d)).length;
  const canReorder = !query.trim() && roomFilter === 'Semua';

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Perangkat Elektronik
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums">
            {devices.length} perangkat · {connectedCount} terhubung Wi-Fi · {activeCount} menyala
          </p>
        </div>
        <button
          type="button"
          onClick={onAddNew}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-2xl bg-[#F95738] text-white text-sm font-medium hover:bg-[#e44a2c] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Perangkat</span>
        </button>
      </div>

      {/* Search & Room Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari TV, AC, Daikin, Samsung..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#F95738]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {rooms.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoomFilter(r)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                roomFilter === r
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] text-zinc-600 dark:text-zinc-400 border border-black/8 dark:border-white/8 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Device Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-10 text-center">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Tidak ada perangkat yang cocok dengan pencarian Anda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((device, idx) => {
            const isSelected = device.id === activeDeviceId;
            const connected = isDeviceConnected(device);
            return (
              <div
                key={device.id}
                className={`rounded-3xl bg-white dark:bg-[#181A1E] amoled:bg-[#0B0C0E] border p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isSelected
                    ? 'border-[#F95738]/60'
                    : 'border-black/8 dark:border-white/8'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectRemote(device.id)}
                    className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                        device.power
                          ? 'bg-[#F95738]/12 text-[#E04427] dark:text-[#FF7457]'
                          : 'bg-zinc-100 dark:bg-[#22252B] text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <DeviceIcon category={device.category} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {device.name}
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                        {device.brand} · {device.room}
                      </p>
                      <p
                        className={`text-xs font-medium mt-1 ${
                          connected
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {connected ? getConnectionLabel(device) : 'Lokal (Simulasi)'}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(device.id)}
                      aria-label={device.favorite ? `Hapus favorit ${device.name}` : `Favoritkan ${device.name}`}
                      className={`min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center cursor-pointer ${
                        device.favorite
                          ? 'text-amber-500 bg-amber-500/10'
                          : 'text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/8'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${device.favorite ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onTogglePower(device.id)}
                      aria-label={device.power ? `Matikan ${device.name}` : `Nyalakan ${device.name}`}
                      className={`remote-key min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center shrink-0 cursor-pointer ${
                        device.power
                          ? 'bg-[#F95738] text-white'
                          : 'bg-zinc-100 dark:bg-[#22252B] text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-black/6 dark:border-white/6 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    {device.power ? 'Nyala' : 'Mati'} · {formatRelativeTime(device.lastCommandAt)}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {canReorder && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMoveDevice(device.id, 'up')}
                          aria-label={`Geser naik ${device.name}`}
                          className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/8 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === filtered.length - 1}
                          onClick={() => onMoveDevice(device.id, 'down')}
                          aria-label={`Geser turun ${device.name}`}
                          className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/8 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenConnect(device)}
                      aria-label={`Hubungkan ${device.name}`}
                      className={`min-h-[36px] px-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                        connected
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : 'bg-[#F95738]/12 text-[#E04427] dark:text-[#FF7457]'
                      }`}
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>{connected ? 'Atur' : 'Hubungkan'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(device)}
                      aria-label={`Edit ${device.name}`}
                      className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/8 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(device.id)}
                      aria-label={`Hapus ${device.name}`}
                      className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-zinc-500 hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
