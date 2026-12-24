import React from 'react';
import { Moon, Sun, Sunrise, Tv } from 'lucide-react';
import { LIGHT_COLOR_SWATCHES } from '../../data/presets';
import type { ElectronicDevice, LightState } from '../../types/remote';
import { PowerButton, RemoteKey } from './RemotePrimitives';

interface LightRemoteProps {
  device: ElectronicDevice<'light'>;
  onCommand: (command: string, patch?: Partial<LightState>, togglePower?: boolean) => void;
}

const MOOD_PRESETS: {
  id: LightState['preset'];
  label: string;
  brightness: number;
  colorTemp: number;
  colorHex: string;
  icon: React.ReactNode;
}[] = [
  { id: 'fokus', label: 'Fokus', brightness: 95, colorTemp: 5600, colorHex: '#F0F6FF', icon: <Sun className="w-4 h-4" /> },
  { id: 'santai', label: 'Santai', brightness: 55, colorTemp: 3200, colorHex: '#FFE4C4', icon: <Sunrise className="w-4 h-4" /> },
  { id: 'film', label: 'Film', brightness: 20, colorTemp: 2700, colorHex: '#FFB570', icon: <Tv className="w-4 h-4" /> },
  { id: 'tidur', label: 'Tidur', brightness: 8, colorTemp: 2700, colorHex: '#FDBA74', icon: <Moon className="w-4 h-4" /> },
];

export const LightRemote: React.FC<LightRemoteProps> = ({ device, onCommand }) => {
  const { power, state } = device;
  const glowOpacity = power ? Math.max(0.16, state.brightness / 100) : 0;

  return (
    <div className="space-y-6">
      {/* Live Ceramic Lamp Glow Preview */}
      <div className="rounded-3xl bg-zinc-100 dark:bg-[#121417] border border-black/8 dark:border-white/8 py-7 px-5 flex flex-col items-center justify-center relative overflow-hidden">
        <div
          className="absolute inset-0 transition-opacity duration-300 pointer-events-none"
          style={{
            opacity: glowOpacity * 0.28,
            background: `radial-gradient(circle at 50% 42%, ${state.colorHex}, transparent 68%)`,
          }}
        />
        <div
          className="relative w-28 h-28 rounded-full border border-black/10 dark:border-white/15 transition-all duration-300 flex items-center justify-center"
          style={{
            backgroundColor: power ? state.colorHex : '#27272A',
            boxShadow: power
              ? `0 0 ${Math.round(14 + state.brightness * 0.42)}px ${state.colorHex}88`
              : 'none',
          }}
        >
          <span
            className={`font-mono tabular-nums text-xl font-semibold ${
              power ? 'text-zinc-900' : 'text-zinc-400'
            }`}
          >
            {power ? `${state.brightness}%` : 'OFF'}
          </span>
        </div>
        <div className="relative mt-4 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
          {power ? `${state.colorTemp}K · Preset ${state.preset}` : 'Lampu dimatikan'}
        </div>
      </div>

      {/* Power Row */}
      <PowerButton
        power={power}
        label={power ? 'Matikan Lampu' : 'Nyalakan Lampu'}
        onToggle={() => onCommand(power ? 'Daya Mati' : 'Daya Nyala', undefined, true)}
      />

      {/* Brightness Slider */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-zinc-600 dark:text-zinc-300">Kecerahan</span>
          <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
            {state.brightness}%
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={100}
          value={state.brightness}
          disabled={!power}
          onChange={(e) => {
            const val = Number(e.target.value);
            onCommand(`Kecerahan ${val}%`, { brightness: val, preset: 'kustom' });
          }}
          className="hardware-slider w-full disabled:opacity-40"
          style={{
            background: `linear-gradient(to right, #F95738 0%, #F95738 ${state.brightness}%, rgba(128,128,128,0.28) ${state.brightness}%, rgba(128,128,128,0.28) 100%)`,
          }}
        />
      </div>

      {/* Color Temp Slider */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-zinc-600 dark:text-zinc-300">Suhu Warna</span>
          <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
            {state.colorTemp}K
          </span>
        </div>
        <input
          type="range"
          min={2700}
          max={6500}
          step={100}
          value={state.colorTemp}
          disabled={!power}
          onChange={(e) => {
            const val = Number(e.target.value);
            const hex = val < 3600 ? '#FFD7A8' : val < 4800 ? '#FFF3E0' : '#EBF4FF';
            onCommand(`Warna ${val}K`, { colorTemp: val, colorHex: hex, preset: 'kustom' });
          }}
          className="hardware-slider w-full disabled:opacity-40"
          style={{
            background: 'linear-gradient(to right, #FDBA74, #FEF3C7, #DBEAFE)',
          }}
        />
        <div className="flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
          <span>Hangat 2700K</span>
          <span>Putih Sejuk 6500K</span>
        </div>
      </div>

      {/* Mood Presets */}
      <div>
        <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">Preset Suasana</div>
        <div className="grid grid-cols-4 gap-2">
          {MOOD_PRESETS.map((p) => (
            <RemoteKey
              key={p.id}
              disabled={!power}
              active={power && state.preset === p.id}
              onClick={() =>
                onCommand(`Preset ${p.label}`, {
                  brightness: p.brightness,
                  colorTemp: p.colorTemp,
                  colorHex: p.colorHex,
                  preset: p.id,
                })
              }
              className="flex-col gap-1 min-h-[58px] px-2 text-xs"
            >
              {p.icon}
              <span>{p.label}</span>
            </RemoteKey>
          ))}
        </div>
      </div>

      {/* Color Swatches */}
      <div>
        <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">Pilihan Warna</div>
        <div className="grid grid-cols-6 gap-2.5">
          {LIGHT_COLOR_SWATCHES.map((sw) => {
            const isActive = power && state.colorHex.toLowerCase() === sw.hex.toLowerCase();
            return (
              <button
                key={sw.name}
                type="button"
                disabled={!power}
                title={sw.name}
                aria-label={`Warna ${sw.name}`}
                onClick={() =>
                  onCommand(`Warna ${sw.name}`, {
                    colorHex: sw.hex,
                    colorTemp: sw.temp,
                    preset: 'kustom',
                  })
                }
                className={`remote-key min-h-[44px] rounded-2xl border-2 cursor-pointer disabled:opacity-35 ${
                  isActive
                    ? 'border-[#F95738] scale-105'
                    : 'border-black/10 dark:border-white/15 hover:scale-105'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
