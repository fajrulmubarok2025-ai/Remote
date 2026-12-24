import React from 'react';
import { Lightbulb, MoveHorizontal, Timer, Wind } from 'lucide-react';
import type { ElectronicDevice, FanState } from '../../types/remote';
import { PowerButton, RemoteKey } from './RemotePrimitives';

interface FanRemoteProps {
  device: ElectronicDevice<'fan'>;
  onCommand: (command: string, patch?: Partial<FanState>, togglePower?: boolean) => void;
}

const TIMER_OPTIONS = [0, 1, 2, 4, 8];

export const FanRemote: React.FC<FanRemoteProps> = ({ device, onCommand }) => {
  const { power, state } = device;
  const durationMap: Record<number, string> = {
    1: '2.4s',
    2: '1.6s',
    3: '1.0s',
    4: '0.68s',
    5: '0.45s',
  };

  const cycleTimer = () => {
    const idx = TIMER_OPTIONS.indexOf(state.timerHours);
    const next = TIMER_OPTIONS[(idx + 1) % TIMER_OPTIONS.length];
    onCommand(next === 0 ? 'Timer Kipas Mati' : `Timer Kipas ${next} jam`, { timerHours: next });
  };

  return (
    <div className="space-y-6">
      {/* Minimal Geometric Fan Blade Preview */}
      <div className="rounded-3xl bg-zinc-100 dark:bg-[#121417] amoled:bg-[#050608] border border-black/8 dark:border-white/8 py-6 px-4 flex flex-col items-center justify-center">
        <div
          className="relative w-36 h-36 rounded-full border-2 border-zinc-300 dark:border-zinc-700 flex items-center justify-center"
          style={
            {
              '--fan-duration': durationMap[state.speed] || '1.4s',
            } as React.CSSProperties
          }
        >
          <svg
            viewBox="0 0 120 120"
            className={`w-28 h-28 ${power ? 'fan-blade-spin text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 dark:text-zinc-600'}`}
          >
            {[0, 120, 240].map((angle) => (
              <path
                key={angle}
                transform={`rotate(${angle} 60 60)`}
                d="M60 54 C46 38, 42 18, 60 12 C78 18, 74 38, 60 54 Z"
                fill="currentColor"
                opacity={power ? 0.85 : 0.45}
              />
            ))}
            <circle cx="60" cy="60" r="10" fill={power ? '#F95738' : '#71717A'} />
          </svg>
        </div>
        <div className="mt-4 text-center">
          <div className="font-mono tabular-nums text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {power ? `Level ${state.speed}` : 'Mati'}
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {[
              state.oscillating && 'Geleng Aktif',
              state.naturalMode && 'Angin Alami',
              state.timerHours > 0 && `Timer ${state.timerHours}j`,
            ]
              .filter(Boolean)
              .join(' · ') || 'Mode Biasa'}
          </div>
        </div>
      </div>

      {/* Power Row */}
      <PowerButton
        power={power}
        className="w-full"
        label={power ? 'Matikan Kipas' : 'Nyalakan Kipas'}
        onToggle={() => onCommand(power ? 'Daya Mati' : 'Daya Nyala', undefined, true)}
      />

      {/* Speed Selector 1..5 */}
      <div>
        <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
          Kecepatan Putaran
        </div>
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((lvl) => (
            <RemoteKey
              key={lvl}
              disabled={!power}
              active={power && state.speed === lvl}
              onClick={() => onCommand(`Kecepatan ${lvl}`, { speed: lvl })}
              className="font-mono text-base h-14"
            >
              {lvl}
            </RemoteKey>
          ))}
        </div>
      </div>

      {/* Function Keys */}
      <div className="grid grid-cols-2 gap-2.5">
        <RemoteKey
          disabled={!power}
          active={power && state.oscillating}
          onClick={() =>
            onCommand(state.oscillating ? 'Geleng Berhenti' : 'Geleng Aktif', {
              oscillating: !state.oscillating,
            })
          }
        >
          <MoveHorizontal className="w-4 h-4" />
          <span className="text-xs">Geleng / Swing</span>
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={power && state.naturalMode}
          onClick={() =>
            onCommand(state.naturalMode ? 'Angin Alami Mati' : 'Angin Alami Nyala', {
              naturalMode: !state.naturalMode,
            })
          }
        >
          <Wind className="w-4 h-4" />
          <span className="text-xs">Angin Alami</span>
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={power && state.lightOn}
          onClick={() =>
            onCommand(state.lightOn ? 'Lampu Kipas Mati' : 'Lampu Kipas Nyala', {
              lightOn: !state.lightOn,
            })
          }
        >
          <Lightbulb className="w-4 h-4" />
          <span className="text-xs">Lampu Kipas</span>
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={power && state.timerHours > 0}
          onClick={cycleTimer}
        >
          <Timer className="w-4 h-4" />
          <span className="text-xs">
            {state.timerHours > 0 ? `Timer ${state.timerHours} Jam` : 'Timer'}
          </span>
        </RemoteKey>
      </div>
    </div>
  );
};
