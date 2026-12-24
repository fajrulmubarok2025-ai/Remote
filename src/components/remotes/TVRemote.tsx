import React, { useState } from 'react';
import {
  ArrowLeft,
  FastForward,
  Grid3X3,
  Home,
  Menu,
  Pause,
  Play,
  Rewind,
  Timer,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ElectronicDevice, TVState } from '../../types/remote';
import { DPad, PowerButton, RemoteKey, VerticalRocker } from './RemotePrimitives';

interface TVRemoteProps {
  device: ElectronicDevice<'tv'>;
  onCommand: (command: string, patch?: Partial<TVState>, togglePower?: boolean) => void;
}

const TV_INPUTS = ['HDMI 1', 'HDMI 2', 'HDMI 3', 'TV Digital', 'AV'];
const TV_APPS = ['Netflix', 'YouTube', 'Prime', 'Disney+'];
const SLEEP_OPTIONS = [0, 15, 30, 60, 90];

export const TVRemote: React.FC<TVRemoteProps> = ({ device, onCommand }) => {
  const [showNumpad, setShowNumpad] = useState(false);
  const { power, state } = device;

  const cycleInput = () => {
    const idx = TV_INPUTS.indexOf(state.input);
    const next = TV_INPUTS[(idx + 1) % TV_INPUTS.length];
    onCommand(`Sumber: ${next}`, { input: next });
  };

  const cycleSleep = () => {
    const idx = SLEEP_OPTIONS.indexOf(state.sleepTimerMin);
    const next = SLEEP_OPTIONS[(idx + 1) % SLEEP_OPTIONS.length];
    onCommand(next === 0 ? 'Sleep Timer Mati' : `Sleep Timer ${next} mnt`, {
      sleepTimerMin: next,
    });
  };

  const appendDigit = (digit: number) => {
    const nextCh = state.channel < 10 ? state.channel * 10 + digit : digit || 1;
    onCommand(`Saluran ${nextCh}`, { channel: Math.min(999, nextCh) });
  };

  return (
    <div className="space-y-5">
      {/* Compact LCD Readout */}
      <div className="rounded-2xl bg-zinc-100 dark:bg-[#121417] amoled:bg-[#050608] border border-black/8 dark:border-white/8 px-4 py-3 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            {power ? `${state.input} · ${state.lastApp || 'Siaran'}` : 'Siaga'}
          </div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
            {power ? `CH ${String(state.channel).padStart(2, '0')}` : 'OFF'}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            {state.sleepTimerMin > 0 ? `Timer ${state.sleepTimerMin} mnt` : 'Volume'}
          </div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
            {state.muted ? 'MUTE' : `${state.volume}%`}
          </div>
        </div>
      </div>

      {/* Top Row: Power, Source, Mute, Numpad */}
      <div className="grid grid-cols-4 gap-2.5">
        <PowerButton
          power={power}
          onToggle={() => onCommand(power ? 'Daya Mati' : 'Daya Nyala', undefined, true)}
        />
        <RemoteKey disabled={!power} onClick={cycleInput} title="Ganti input sumber">
          <Tv className="w-4 h-4" />
          <span className="hidden sm:inline text-xs">Sumber</span>
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={state.muted && power}
          onClick={() => onCommand(state.muted ? 'Suara Aktif' : 'Bisukan', { muted: !state.muted })}
          aria-label="Bisukan suara"
        >
          {state.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={showNumpad}
          onClick={() => setShowNumpad((prev) => !prev)}
          aria-label="Tampilkan tombol angka"
        >
          <Grid3X3 className="w-5 h-5" />
        </RemoteKey>
      </div>

      {/* Center: D-Pad or Numeric Keypad */}
      <div className="py-1">
        {showNumpad ? (
          <div className="grid grid-cols-3 gap-2.5 max-w-[268px] mx-auto">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <RemoteKey
                key={num}
                disabled={!power}
                onClick={() => appendDigit(num)}
                className="font-mono text-lg h-12"
              >
                {num}
              </RemoteKey>
            ))}
            <RemoteKey
              disabled={!power}
              variant="subtle"
              onClick={() => onCommand('Saluran Sebelumnya', { channel: Math.max(1, state.channel - 1) })}
              className="text-xs"
            >
              Prev
            </RemoteKey>
            <RemoteKey
              disabled={!power}
              onClick={() => appendDigit(0)}
              className="font-mono text-lg h-12"
            >
              0
            </RemoteKey>
            <RemoteKey
              disabled={!power}
              variant="subtle"
              onClick={() => setShowNumpad(false)}
              className="text-xs"
            >
              D-Pad
            </RemoteKey>
          </div>
        ) : (
          <DPad
            disabled={!power}
            onPress={(dir) => onCommand(`Navigasi ${dir}`)}
          />
        )}
      </div>

      {/* Back / Home / Menu */}
      <div className="grid grid-cols-3 gap-2">
        <RemoteKey disabled={!power} onClick={() => onCommand('Kembali')} className="px-2">
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span className="text-xs truncate">Kembali</span>
        </RemoteKey>
        <RemoteKey disabled={!power} onClick={() => onCommand('Beranda')} className="px-2">
          <Home className="w-4 h-4 shrink-0" />
          <span className="text-xs truncate">Beranda</span>
        </RemoteKey>
        <RemoteKey disabled={!power} onClick={() => onCommand('Menu')} className="px-2">
          <Menu className="w-4 h-4 shrink-0" />
          <span className="text-xs truncate">Menu</span>
        </RemoteKey>
      </div>

      {/* Volume & Channel Rockers + Media Controls */}
      <div className="grid grid-cols-3 gap-3 items-stretch">
        <VerticalRocker
          label="VOL"
          value={state.muted ? 'M' : String(state.volume)}
          disabled={!power}
          upLabel="Naikkan volume"
          downLabel="Turunkan volume"
          onUp={() => {
            const next = Math.min(100, state.volume + 2);
            onCommand(`Volume ${next}%`, { volume: next, muted: false });
          }}
          onDown={() => {
            const next = Math.max(0, state.volume - 2);
            onCommand(`Volume ${next}%`, { volume: next, muted: false });
          }}
        />
        <div className="flex flex-col justify-between gap-2">
          <RemoteKey
            disabled={!power}
            onClick={() => onCommand(state.playing ? 'Jeda' : 'Putar', { playing: !state.playing })}
            className="flex-1 flex-col gap-1 py-3"
          >
            {state.playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            <span className="text-[11px]">{state.playing ? 'Jeda' : 'Putar'}</span>
          </RemoteKey>
          <div className="grid grid-cols-2 gap-2">
            <RemoteKey
              disabled={!power}
              size="sm"
              onClick={() => onCommand('Mundur')}
              aria-label="Mundur"
              className="px-0"
            >
              <Rewind className="w-4 h-4" />
            </RemoteKey>
            <RemoteKey
              disabled={!power}
              size="sm"
              onClick={() => onCommand('Maju')}
              aria-label="Maju"
              className="px-0"
            >
              <FastForward className="w-4 h-4" />
            </RemoteKey>
          </div>
          <RemoteKey
            disabled={!power}
            size="sm"
            active={state.sleepTimerMin > 0}
            onClick={cycleSleep}
            className="text-xs"
          >
            <Timer className="w-3.5 h-3.5" />
            <span>{state.sleepTimerMin > 0 ? `${state.sleepTimerMin}m` : 'Timer'}</span>
          </RemoteKey>
        </div>
        <VerticalRocker
          label="CH"
          value={String(state.channel)}
          disabled={!power}
          upLabel="Saluran berikutnya"
          downLabel="Saluran sebelumnya"
          onUp={() => {
            const next = Math.min(999, state.channel + 1);
            onCommand(`Saluran ${next}`, { channel: next });
          }}
          onDown={() => {
            const next = Math.max(1, state.channel - 1);
            onCommand(`Saluran ${next}`, { channel: next });
          }}
        />
      </div>

      {/* App Shortcuts */}
      <div className="grid grid-cols-4 gap-1.5">
        {TV_APPS.map((app) => (
          <RemoteKey
            key={app}
            size="sm"
            disabled={!power}
            variant="subtle"
            active={power && state.lastApp === app}
            onClick={() => onCommand(`Buka ${app}`, { lastApp: app })}
            className="text-[11px] px-1 truncate"
          >
            {app}
          </RemoteKey>
        ))}
      </div>
    </div>
  );
};
