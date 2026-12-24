import React, { useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Info,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { STB_FAVORITE_CHANNELS } from '../../data/presets';
import type { ElectronicDevice, STBState } from '../../types/remote';
import { DPad, PowerButton, RemoteKey, VerticalRocker } from './RemotePrimitives';

interface STBRemoteProps {
  device: ElectronicDevice<'stb'>;
  onCommand: (command: string, patch?: Partial<STBState>, togglePower?: boolean) => void;
}

export const STBRemote: React.FC<STBRemoteProps> = ({ device, onCommand }) => {
  const [keypadMode, setKeypadMode] = useState(true);
  const { power, state } = device;

  const pushDigit = (digit: number) => {
    const next = state.channel < 100 ? state.channel * 10 + digit : digit || 1;
    onCommand(`Saluran ${next}`, { channel: Math.min(999, next) });
  };

  return (
    <div className="space-y-5">
      {/* STB Readout */}
      <div className="rounded-2xl bg-zinc-100 dark:bg-[#121417] amoled:bg-[#050608] border border-black/8 dark:border-white/8 px-4 py-3 flex items-center justify-between gap-4">
        <div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            {power
              ? [state.epgOpen && 'Panduan EPG', state.infoOpen && 'Info Program']
                  .filter(Boolean)
                  .join(' · ') || 'Siaran Aktif'
              : 'Decoder Siaga'}
          </div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
            {power ? `CH ${String(state.channel).padStart(3, '0')}` : 'OFF'}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">Volume</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
            {state.muted ? 'MUTE' : `${state.volume}%`}
          </div>
        </div>
      </div>

      {/* Top Row */}
      <div className="grid grid-cols-4 gap-2">
        <PowerButton
          power={power}
          onToggle={() => onCommand(power ? 'Daya Mati' : 'Daya Nyala', undefined, true)}
        />
        <RemoteKey
          disabled={!power}
          active={power && state.muted}
          onClick={() => onCommand(state.muted ? 'Suara Aktif' : 'Bisukan', { muted: !state.muted })}
        >
          {state.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={power && state.epgOpen}
          onClick={() => onCommand('Panduan EPG', { epgOpen: !state.epgOpen })}
          className="text-xs"
        >
          <CalendarClock className="w-4 h-4" />
          <span className="hidden sm:inline">EPG</span>
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={power && state.infoOpen}
          onClick={() => onCommand('Info Program', { infoOpen: !state.infoOpen })}
          className="text-xs"
        >
          <Info className="w-4 h-4" />
          <span className="hidden sm:inline">Info</span>
        </RemoteKey>
      </div>

      {/* Mode Switch: Angka vs Navigasi */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-zinc-100 dark:bg-[#1E2126]">
        <button
          type="button"
          onClick={() => setKeypadMode(true)}
          className={`remote-key min-h-[40px] rounded-xl text-xs font-medium cursor-pointer ${
            keypadMode
              ? 'bg-white dark:bg-[#2E323A] text-zinc-900 dark:text-zinc-100 shadow-sm'
              : 'text-zinc-600 dark:text-zinc-400'
          }`}
        >
          Tombol Angka
        </button>
        <button
          type="button"
          onClick={() => setKeypadMode(false)}
          className={`remote-key min-h-[40px] rounded-xl text-xs font-medium cursor-pointer ${
            !keypadMode
              ? 'bg-white dark:bg-[#2E323A] text-zinc-900 dark:text-zinc-100 shadow-sm'
              : 'text-zinc-600 dark:text-zinc-400'
          }`}
        >
          Navigasi D-Pad
        </button>
      </div>

      {/* Keypad or D-Pad */}
      {keypadMode ? (
        <div className="grid grid-cols-3 gap-2.5 max-w-[268px] mx-auto">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <RemoteKey
              key={num}
              disabled={!power}
              onClick={() => pushDigit(num)}
              className="font-mono text-lg h-12"
            >
              {num}
            </RemoteKey>
          ))}
          <RemoteKey
            disabled={!power}
            variant="subtle"
            onClick={() => onCommand('Kembali')}
            aria-label="Kembali"
          >
            <ArrowLeft className="w-4 h-4" />
          </RemoteKey>
          <RemoteKey
            disabled={!power}
            onClick={() => pushDigit(0)}
            className="font-mono text-lg h-12"
          >
            0
          </RemoteKey>
          <RemoteKey
            disabled={!power}
            variant="subtle"
            onClick={() => onCommand('Reset Saluran', { channel: 1 })}
            className="text-xs"
          >
            Clear
          </RemoteKey>
        </div>
      ) : (
        <DPad disabled={!power} onPress={(dir) => onCommand(`Navigasi ${dir}`)} />
      )}

      {/* VOL / CH Rockers */}
      <div className="grid grid-cols-2 gap-3">
        <VerticalRocker
          label="VOL"
          value={state.muted ? 'M' : String(state.volume)}
          disabled={!power}
          upLabel="Naikkan volume"
          downLabel="Turunkan volume"
          onUp={() => {
            const v = Math.min(100, state.volume + 2);
            onCommand(`Volume ${v}%`, { volume: v, muted: false });
          }}
          onDown={() => {
            const v = Math.max(0, state.volume - 2);
            onCommand(`Volume ${v}%`, { volume: v, muted: false });
          }}
        />
        <VerticalRocker
          label="CH"
          value={String(state.channel)}
          disabled={!power}
          upLabel="Saluran naik"
          downLabel="Saluran turun"
          onUp={() => {
            const c = Math.min(999, state.channel + 1);
            onCommand(`Saluran ${c}`, { channel: c });
          }}
          onDown={() => {
            const c = Math.max(1, state.channel - 1);
            onCommand(`Saluran ${c}`, { channel: c });
          }}
        />
      </div>

      {/* Favorite Channels */}
      <div>
        <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
          Saluran Favorit
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {STB_FAVORITE_CHANNELS.map((ch) => (
            <RemoteKey
              key={ch.number}
              size="sm"
              disabled={!power}
              active={power && state.channel === ch.number}
              onClick={() => onCommand(`Saluran ${ch.number} (${ch.name})`, { channel: ch.number })}
              className="flex-col gap-0.5 py-2 px-1.5 min-h-[48px]"
            >
              <span className="font-mono text-[11px] opacity-70">{ch.number}</span>
              <span className="text-[11px] truncate max-w-full">{ch.name}</span>
            </RemoteKey>
          ))}
        </div>
      </div>
    </div>
  );
};
