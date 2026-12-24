import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  BRAND_PRESETS,
  CATEGORY_LABELS,
  DEFAULT_DEVICE_STATE,
  ROOM_PRESETS,
} from '../data/presets';
import type {
  ConnectionProtocol,
  DeviceCategory,
  ElectronicDevice,
} from '../types/remote';
import { DeviceIcon } from './DeviceIcon';

interface DeviceFormModalProps {
  open: boolean;
  editingDevice?: ElectronicDevice | null;
  onClose: () => void;
  onSave: (device: ElectronicDevice) => void;
}

const CATEGORIES: DeviceCategory[] = ['tv', 'ac', 'fan', 'light', 'audio', 'projector', 'stb'];
const PROTOCOLS: ConnectionProtocol[] = ['IR', 'Wi-Fi', 'Bluetooth'];

export const DeviceFormModal: React.FC<DeviceFormModalProps> = ({
  open,
  editingDevice,
  onClose,
  onSave,
}) => {
  const [category, setCategory] = useState<DeviceCategory>('tv');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('Samsung');
  const [model, setModel] = useState('');
  const [room, setRoom] = useState('Ruang Tamu');
  const [protocol, setProtocol] = useState<ConnectionProtocol>('IR');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookMethod, setWebhookMethod] = useState<'POST' | 'GET'>('POST');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingDevice) {
      setCategory(editingDevice.category);
      setName(editingDevice.name);
      setBrand(editingDevice.brand);
      setModel(editingDevice.model);
      setRoom(editingDevice.room);
      setProtocol(editingDevice.protocol);
      setWebhookUrl(editingDevice.webhookUrl || '');
      setWebhookMethod(editingDevice.webhookMethod || 'POST');
    } else {
      setCategory('tv');
      setName('');
      setBrand(BRAND_PRESETS.tv[0]);
      setModel('');
      setRoom('Ruang Tamu');
      setProtocol('IR');
      setWebhookUrl('');
      setWebhookMethod('POST');
    }
    setError('');
  }, [open, editingDevice]);

  if (!open) return null;

  const handleCategoryChange = (next: DeviceCategory) => {
    setCategory(next);
    if (!editingDevice) {
      const brands = BRAND_PRESETS[next];
      if (!brands.includes(brand)) {
        setBrand(brands[0]);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim() || `${CATEGORY_LABELS[category]} ${brand}`;
    const trimmedUrl = webhookUrl.trim();
    if (trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)) {
      setError('URL Endpoint harus diawali http:// atau https://');
      return;
    }

    const randomAddr =
      editingDevice?.irAddress ||
      `0x${Math.floor(0x1000 + Math.random() * 0xefff)
        .toString(16)
        .toUpperCase()}`;

    const device: ElectronicDevice = editingDevice
      ? {
          ...editingDevice,
          name: trimmedName,
          category,
          brand: brand.trim() || 'Umum',
          model: model.trim() || 'Standar',
          room: room.trim() || 'Ruang Tamu',
          protocol,
          webhookUrl: trimmedUrl || undefined,
          webhookMethod,
          state:
            editingDevice.category === category
              ? editingDevice.state
              : structuredClone(DEFAULT_DEVICE_STATE[category]),
        }
      : {
          id: `dev-${Date.now()}`,
          name: trimmedName,
          category,
          brand: brand.trim() || 'Umum',
          model: model.trim() || 'Standar',
          room: room.trim() || 'Ruang Tamu',
          protocol,
          power: true,
          webhookUrl: trimmedUrl || undefined,
          webhookMethod,
          irAddress: randomAddr,
          state: structuredClone(DEFAULT_DEVICE_STATE[category]),
        };

    onSave(device);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#181A1E] [.amoled_&]:dark:bg-[#0B0C0E] border border-black/10 dark:border-white/10 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-black/6 dark:border-white/6">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            {editingDevice ? 'Edit Perangkat' : 'Tambah Perangkat'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/8 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Category Picker */}
          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
              Jenis Elektronik
            </label>
            <div className="grid grid-cols-4 gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`remote-key min-h-[60px] rounded-2xl border flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium cursor-pointer ${
                    category === cat
                      ? 'bg-[#F95738] text-white border-[#F95738]'
                      : 'bg-zinc-100 dark:bg-[#22252B] text-zinc-700 dark:text-zinc-300 border-black/6 dark:border-white/6'
                  }`}
                >
                  <DeviceIcon category={cat} className="w-4 h-4" />
                  <span className="truncate max-w-full">{CATEGORY_LABELS[cat].split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Device Name */}
          <div>
            <label
              htmlFor="dev-name"
              className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5"
            >
              Nama Perangkat
            </label>
            <input
              id="dev-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`Contoh: ${CATEGORY_LABELS[category]} ${brand}`}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] border border-black/8 dark:border-white/8 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#F95738]"
            />
          </div>

          {/* Brand presets */}
          <div>
            <label
              htmlFor="dev-brand"
              className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5"
            >
              Merek
            </label>
            <input
              id="dev-brand"
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] border border-black/8 dark:border-white/8 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#F95738]"
            />
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar mt-2 pb-0.5">
              {BRAND_PRESETS[category].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBrand(b)}
                  className={`px-3 min-h-[34px] rounded-xl text-xs whitespace-nowrap shrink-0 cursor-pointer border ${
                    brand === b
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                      : 'bg-zinc-100 dark:bg-[#22252B] text-zinc-600 dark:text-zinc-300 border-black/6 dark:border-white/6'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          {/* Model & Room */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="dev-model"
                className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5"
              >
                Model / Seri
              </label>
              <input
                id="dev-model"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="Opsional"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] border border-black/8 dark:border-white/8 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#F95738]"
              />
            </div>
            <div>
              <label
                htmlFor="dev-room"
                className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5"
              >
                Ruangan
              </label>
              <select
                id="dev-room"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-100 dark:bg-[#22252B] border border-black/8 dark:border-white/8 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#F95738]"
              >
                {ROOM_PRESETS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Protocol */}
          <div>
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
              Protokol Kontrol
            </div>
            <div className="grid grid-cols-3 gap-2">
              {PROTOCOLS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setProtocol(p)}
                  className={`min-h-[44px] rounded-xl text-xs font-medium cursor-pointer border ${
                    protocol === p
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                      : 'bg-zinc-100 dark:bg-[#22252B] text-zinc-700 dark:text-zinc-300 border-black/6 dark:border-white/6'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Optional HTTP Hub / IR Blaster Webhook */}
          <div className="pt-3 border-t border-black/6 dark:border-white/6 space-y-2.5">
            <div>
              <label
                htmlFor="dev-webhook"
                className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1"
              >
                URL IR Blaster / Smart Hub (Opsional)
              </label>
              <input
                id="dev-webhook"
                type="url"
                value={webhookUrl}
                onChange={(e) => {
                  setWebhookUrl(e.target.value);
                  setError('');
                }}
                placeholder="http://192.168.1.50/api/ir"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] border border-black/8 dark:border-white/8 text-sm font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#F95738]"
              />
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                Hubungkan ke bridge lokal seperti ESP32 IR, Tasmota, atau Home Assistant untuk kirim sinyal fisik.
              </p>
            </div>

            {webhookUrl.trim() && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">Metode HTTP:</span>
                {(['POST', 'GET'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setWebhookMethod(m)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-mono cursor-pointer border ${
                      webhookMethod === m
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                        : 'bg-zinc-100 dark:bg-[#22252B] text-zinc-600 dark:text-zinc-300 border-black/6 dark:border-white/6'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-xs text-red-500 font-medium">{error}</p>}

          {/* Actions */}
          <div className="flex items-center gap-2.5 pt-2 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-2xl bg-zinc-100 dark:bg-[#22252B] text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-[#2C3038] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[48px] rounded-2xl bg-[#F95738] text-sm font-semibold text-white hover:bg-[#e44a2c] cursor-pointer"
            >
              {editingDevice ? 'Simpan Perubahan' : 'Tambahkan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
