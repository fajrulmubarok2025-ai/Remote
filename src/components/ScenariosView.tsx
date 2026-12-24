import React, { useState } from 'react';
import { Play, Plus, Trash2, X } from 'lucide-react';
import type { ElectronicDevice, Scenario, ScenarioAction } from '../types/remote';
import { DeviceIcon } from './DeviceIcon';

interface ScenariosViewProps {
  devices: ElectronicDevice[];
  scenarios: Scenario[];
  onRunScenario: (scenario: Scenario) => void;
  onAddScenario: (scenario: Scenario) => void;
  onDeleteScenario: (scenarioId: string) => void;
}

export const ScenariosView: React.FC<ScenariosViewProps> = ({
  devices,
  scenarios,
  onRunScenario,
  onAddScenario,
  onDeleteScenario,
}) => {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedActions, setSelectedActions] = useState<Record<string, boolean>>({});

  const toggleDeviceAction = (deviceId: string) => {
    setSelectedActions((prev) => {
      if (deviceId in prev) {
        const next = { ...prev };
        delete next[deviceId];
        return next;
      }
      return { ...prev, [deviceId]: true };
    });
  };

  const setDeviceTargetPower = (deviceId: string, power: boolean) => {
    setSelectedActions((prev) => ({ ...prev, [deviceId]: power }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const entries = Object.entries(selectedActions);
    if (!name.trim() || entries.length === 0) return;

    const actions: ScenarioAction[] = entries.map(([deviceId, power]) => {
      const dev = devices.find((d) => d.id === deviceId);
      return {
        deviceId,
        power,
        label: `${dev?.name || 'Perangkat'} ${power ? 'Nyala' : 'Mati'}`,
      };
    });

    onAddScenario({
      id: `scene-${Date.now()}`,
      name: name.trim(),
      description: description.trim() || `${actions.length} perangkat diatur otomatis.`,
      actions,
    });

    setName('');
    setDescription('');
    setSelectedActions({});
    setCreating(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Skenario Cepat
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Jalankan beberapa perintah elektronik sekaligus dengan satu ketukan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-2xl bg-[#F95738] text-white text-sm font-medium hover:bg-[#e44a2c] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Skenario</span>
        </button>
      </div>

      {/* Scenarios Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {scenarios.map((scene) => (
          <div
            key={scene.id}
            className="rounded-3xl bg-white dark:bg-[#181A1E] [.amoled_&]:dark:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-5 flex flex-col justify-between gap-5"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {scene.name}
                </h3>
                <button
                  type="button"
                  onClick={() => onDeleteScenario(scene.id)}
                  aria-label={`Hapus skenario ${scene.name}`}
                  className="min-w-[36px] min-h-[36px] -mt-1 -mr-1 rounded-xl flex items-center justify-center text-zinc-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                {scene.description}
              </p>

              <ul className="mt-4 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                {scene.actions.map((act, idx) => (
                  <li
                    key={`${act.deviceId}-${idx}`}
                    className="flex items-center justify-between py-1.5 border-b border-black/5 dark:border-white/5 last:border-b-0"
                  >
                    <span className="truncate">{act.label}</span>
                    <span
                      className={`shrink-0 ml-2 font-medium ${
                        act.power ? 'text-[#E04427] dark:text-[#FF7457]' : 'text-zinc-400'
                      }`}
                    >
                      {act.power ? 'Nyala' : 'Mati'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onRunScenario(scene)}
              className="remote-key w-full min-h-[48px] rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Jalankan Skenario</span>
            </button>
          </div>
        ))}
      </div>

      {/* Create Scenario Modal */}
      {creating && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setCreating(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#181A1E] [.amoled_&]:dark:bg-[#0B0C0E] border border-black/10 dark:border-white/10 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-black/6 dark:border-white/6">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Buat Skenario Baru
              </h2>
              <button
                type="button"
                onClick={() => setCreating(false)}
                aria-label="Tutup"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/8 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              <div>
                <label
                  htmlFor="scene-name"
                  className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5"
                >
                  Nama Skenario
                </label>
                <input
                  id="scene-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Pagi Hari"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] border border-black/8 dark:border-white/8 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#F95738]"
                />
              </div>

              <div>
                <label
                  htmlFor="scene-desc"
                  className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5"
                >
                  Deskripsi Singkat
                </label>
                <input
                  id="scene-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Opsional"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-100 dark:bg-[#22252B] border border-black/8 dark:border-white/8 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#F95738]"
                />
              </div>

              <div>
                <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
                  Pilih Perangkat & Kondisi
                </div>
                <div className="space-y-2">
                  {devices.map((dev) => {
                    const included = dev.id in selectedActions;
                    const targetPower = selectedActions[dev.id] ?? true;
                    return (
                      <div
                        key={dev.id}
                        className={`rounded-2xl border p-3 flex items-center justify-between gap-2 ${
                          included
                            ? 'border-[#F95738]/60 bg-[#F95738]/5'
                            : 'border-black/8 dark:border-white/8 bg-zinc-50 dark:bg-[#202329]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleDeviceAction(dev.id)}
                          className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <DeviceIcon category={dev.category} className="w-4 h-4 shrink-0 text-zinc-500" />
                          <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {dev.name}
                          </span>
                        </button>
                        {included && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setDeviceTargetPower(dev.id, true)}
                              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                                targetPower
                                  ? 'bg-[#F95738] text-white'
                                  : 'bg-zinc-200 dark:bg-[#2C3038] text-zinc-600 dark:text-zinc-300'
                              }`}
                            >
                              Nyala
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeviceTargetPower(dev.id, false)}
                              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                                !targetPower
                                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                                  : 'bg-zinc-200 dark:bg-[#2C3038] text-zinc-600 dark:text-zinc-300'
                              }`}
                            >
                              Mati
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-2.5 pt-2 pb-safe">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="flex-1 min-h-[48px] rounded-2xl bg-zinc-100 dark:bg-[#22252B] text-sm font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!name.trim() || Object.keys(selectedActions).length === 0}
                  className="flex-1 min-h-[48px] rounded-2xl bg-[#F95738] text-sm font-semibold text-white disabled:opacity-40 cursor-pointer"
                >
                  Simpan Skenario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
