import React from 'react';
import {
  ArrowLeftRight,
  ArrowUpDown,
  Droplets,
  Fan,
  Flame,
  Leaf,
  Moon,
  RefreshCw,
  Snowflake,
  Timer,
  Wind,
} from 'lucide-react';
import type { AcFanSpeed, AcMode, ACState, ElectronicDevice } from '../../types/remote';
import { PowerButton, RemoteKey } from './RemotePrimitives';

interface ACRemoteProps {
  device: ElectronicDevice<'ac'>;
  onCommand: (command: string, patch?: Partial<ACState>, togglePower?: boolean) => void;
}

const MODES: { id: AcMode; label: string; icon: React.ReactNode }[] = [
  { id: 'cool', label: 'Sejuk', icon: <Snowflake className="w-4 h-4" /> },
  { id: 'dry', label: 'Kering', icon: <Droplets className="w-4 h-4" /> },
  { id: 'fan', label: 'Kipas', icon: <Wind className="w-4 h-4" /> },
  { id: 'auto', label: 'Auto', icon: <RefreshCw className="w-4 h-4" /> },
  { id: 'heat', label: 'Hangat', icon: <Flame className="w-4 h-4" /> },
];

const FAN_SPEEDS: { id: AcFanSpeed; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'pelan', label: 'Pelan' },
  { id: 'sedang', label: 'Sedang' },
  { id: 'kencang', label: 'Cepat' },
  { id: 'turbo', label: 'Turbo' },
];

const TIMER_OPTIONS = [0, 1, 2, 4, 6, 8];

export const ACRemote: React.FC<ACRemoteProps> = ({ device, onCommand }) => {
  const { power, state } = device;

  const adjustTemp = (delta: number) => {
    const next = Math.min(30, Math.max(16, state.temperature + delta));
    if (next !== state.temperature) {
      onCommand(`Suhu ${next}°C`, { temperature: next });
    }
  };

  const cycleTimer = () => {
    const idx = TIMER_OPTIONS.indexOf(state.timerHours);
    const next = TIMER_OPTIONS[(idx + 1) % TIMER_OPTIONS.length];
    onCommand(next === 0 ? 'Timer AC Mati' : `Timer AC ${next} jam`, { timerHours: next });
  };

  const modeLabel = MODES.find((m) => m.id === state.mode)?.label ?? 'Sejuk';
  const fanLabel = FAN_SPEEDS.find((f) => f.id === state.fanSpeed)?.label ?? 'Auto';

  return (
    <div className="space-y-5">
      {/* Crisp Monochrome Instrument LCD Screen */}
      <div className="rounded-3xl bg-[#E7EAE5] dark:bg-[#101315] amoled:bg-[#050608] border border-black/10 dark:border-white/10 p-4 sm:p-5 text-zinc-900 dark:text-zinc-100">
        <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
          <span>{power ? `Mode ${modeLabel}` : 'Unit Mati'}</span>
          <span>{power ? `Kipas ${fanLabel}` : 'Siaga'}</span>
        </div>

        <div className="flex items-center justify-between my-4 gap-3">
          <button
            type="button"
            disabled={!power || state.temperature <= 16}
            onClick={() => adjustTemp(-1)}
            aria-label="Turunkan suhu"
            className="remote-key w-14 h-14 rounded-2xl bg-white dark:bg-[#1E2228] border border-black/10 dark:border-white/10 text-2xl font-semibold text-zinc-900 dark:text-zinc-100 flex items-center justify-center hover:border-[#F95738]/60 disabled:opacity-35 cursor-pointer"
          >
            −
          </button>

          <div className="text-center select-none">
            <div className="font-mono tabular-nums text-6xl font-semibold tracking-tight leading-none">
              {power ? state.temperature : '--'}
              <span className="text-2xl align-top ml-0.5 text-zinc-500 dark:text-zinc-400">°C</span>
            </div>
          </div>

          <button
            type="button"
            disabled={!power || state.temperature >= 30}
            onClick={() => adjustTemp(1)}
            aria-label="Naikkan suhu"
            className="remote-key w-14 h-14 rounded-2xl bg-white dark:bg-[#1E2228] border border-black/10 dark:border-white/10 text-2xl font-semibold text-zinc-900 dark:text-zinc-100 flex items-center justify-center hover:border-[#F95738]/60 disabled:opacity-35 cursor-pointer"
          >
            +
          </button>
        </div>

        {/* Temperature bar */}
        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
          <span>16°</span>
          <div className="flex-1 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#F95738] rounded-full transition-transform duration-200 origin-left"
              style={{
                transform: `scaleX(${power ? (state.temperature - 16) / 14 : 0})`,
              }}
            />
          </div>
          <span>30°</span>
        </div>

        {/* Quiet status line */}
        <div className="mt-3 pt-3 border-t border-black/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
          <span>
            Swing: {state.swingVertical ? 'Vertikal' : '—'}
            {state.swingHorizontal ? ' · Horizontal' : ''}
          </span>
          <span>
            {[
              state.eco && 'Eco',
              state.sleep && 'Sleep',
              state.timerHours > 0 && `Timer ${state.timerHours}j`,
            ]
              .filter(Boolean)
              .join(' · ') || 'Standar'}
          </span>
        </div>
      </div>

      {/* Power Row */}
      <div className="grid grid-cols-2 gap-2.5">
        <PowerButton
          power={power}
          label={power ? 'Matikan AC' : 'Nyalakan AC'}
          onToggle={() => onCommand(power ? 'Daya Mati' : 'Daya Nyala', undefined, true)}
        />
        <RemoteKey
          disabled={!power}
          active={power && state.timerHours > 0}
          onClick={cycleTimer}
        >
          <Timer className="w-4 h-4" />
          <span>{state.timerHours > 0 ? `Timer ${state.timerHours} Jam` : 'Timer Mati'}</span>
        </RemoteKey>
      </div>

      {/* Mode selector */}
      <div>
        <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">Mode Operasi</div>
        <div className="grid grid-cols-5 gap-1">
          {MODES.map((m) => (
            <RemoteKey
              key={m.id}
              disabled={!power}
              active={power && state.mode === m.id}
              onClick={() => onCommand(`Mode ${m.label}`, { mode: m.id })}
              className="flex-col gap-1 px-0.5 py-2 min-h-[58px] text-[10px] sm:text-[11px]"
            >
              {m.icon}
              <span className="truncate max-w-full">{m.label}</span>
            </RemoteKey>
          ))}
        </div>
      </div>

      {/* Fan Speed selector */}
      <div>
        <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
          <span className="inline-flex items-center gap-1.5">
            <Fan className="w-3.5 h-3.5" /> Kecepatan Kipas
          </span>
          <span className="font-mono text-zinc-700 dark:text-zinc-300">{fanLabel}</span>
        </div>
        <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-zinc-100 dark:bg-[#1E2126]">
          {FAN_SPEEDS.map((spd) => (
            <button
              key={spd.id}
              type="button"
              disabled={!power}
              onClick={() => onCommand(`Kipas ${spd.label}`, { fanSpeed: spd.id })}
              className={`remote-key min-w-0 min-h-[44px] px-0.5 rounded-xl text-[10px] sm:text-[11px] font-medium cursor-pointer disabled:opacity-40 whitespace-nowrap truncate ${
                power && state.fanSpeed === spd.id
                  ? 'bg-white dark:bg-[#2E323A] text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {spd.label}
            </button>
          ))}
        </div>
      </div>

      {/* Swing & Comfort Toggles */}
      <div className="grid grid-cols-2 gap-2.5">
        <RemoteKey
          disabled={!power}
          active={power && state.swingVertical}
          onClick={() =>
            onCommand(state.swingVertical ? 'Swing Vertikal Mati' : 'Swing Vertikal Nyala', {
              swingVertical: !state.swingVertical,
            })
          }
        >
          <ArrowUpDown className="w-4 h-4" />
          <span className="text-xs">Swing Vertikal</span>
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={power && state.swingHorizontal}
          onClick={() =>
            onCommand(
              state.swingHorizontal ? 'Swing Horizontal Mati' : 'Swing Horizontal Nyala',
              { swingHorizontal: !state.swingHorizontal }
            )
          }
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span className="text-xs">Swing Horizontal</span>
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={power && state.eco}
          onClick={() => onCommand(state.eco ? 'Eco Mati' : 'Eco Nyala', { eco: !state.eco })}
        >
          <Leaf className="w-4 h-4" />
          <span className="text-xs">Mode Eco</span>
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={power && state.sleep}
          onClick={() =>
            onCommand(state.sleep ? 'Sleep Mati' : 'Sleep Nyala', { sleep: !state.sleep })
          }
        >
          <Moon className="w-4 h-4" />
          <span className="text-xs">Mode Tidur</span>
        </RemoteKey>
      </div>
    </div>
  );
};
