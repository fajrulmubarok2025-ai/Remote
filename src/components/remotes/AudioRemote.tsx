import React from 'react';
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AudioEq, AudioState, ElectronicDevice } from '../../types/remote';
import { PowerButton, RemoteKey } from './RemotePrimitives';

interface AudioRemoteProps {
  device: ElectronicDevice<'audio'>;
  onCommand: (command: string, patch?: Partial<AudioState>, togglePower?: boolean) => void;
  onPreviewPatch?: (patch: Partial<AudioState>) => void;
}

const AUDIO_INPUTS: AudioState['input'][] = ['Bluetooth', 'HDMI ARC', 'Optical', 'AUX', 'USB'];
const EQ_PRESETS: { id: AudioEq; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'bass', label: 'Bass' },
  { id: 'vokal', label: 'Vokal' },
  { id: 'bioskop', label: 'Bioskop' },
  { id: 'musik', label: 'Musik' },
];

export const AudioRemote: React.FC<AudioRemoteProps> = ({
  device,
  onCommand,
  onPreviewPatch,
}) => {
  const { power, state } = device;

  const adjustVol = (delta: number) => {
    const next = Math.min(100, Math.max(0, state.volume + delta));
    onCommand(`Volume ${next}%`, { volume: next, muted: false });
  };

  return (
    <div className="space-y-5">
      {/* Volume Instrument Readout */}
      <div className="rounded-3xl bg-zinc-100 dark:bg-[#121417] amoled:bg-[#050608] border border-black/8 dark:border-white/8 p-4 sm:p-5">
        <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>{power ? state.input : 'Speaker Siaga'}</span>
          <span>EQ: {EQ_PRESETS.find((e) => e.id === state.eq)?.label}</span>
        </div>

        <div className="flex items-center justify-between gap-2 my-4">
          <button
            type="button"
            disabled={!power}
            onClick={() => adjustVol(-4)}
            aria-label="Kurangi volume"
            className="remote-key w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-white dark:bg-[#1E2228] border border-black/10 dark:border-white/10 text-2xl font-semibold flex items-center justify-center disabled:opacity-35 cursor-pointer shrink-0"
          >
            −
          </button>
          <div className="text-center select-none min-w-0">
            <div className="font-mono tabular-nums text-4xl sm:text-5xl font-semibold text-zinc-900 dark:text-zinc-100">
              {!power ? '--' : state.muted ? 'MUTE' : state.volume}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {power ? (state.muted ? 'Suara dibisukan' : 'Volume dB / %') : 'Mati'}
            </div>
          </div>
          <button
            type="button"
            disabled={!power}
            onClick={() => adjustVol(4)}
            aria-label="Tambah volume"
            className="remote-key w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-white dark:bg-[#1E2228] border border-black/10 dark:border-white/10 text-2xl font-semibold flex items-center justify-center disabled:opacity-35 cursor-pointer shrink-0"
          >
            +
          </button>
        </div>

        {/* Volume Bar */}
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }).map((_, idx) => {
            const threshold = (idx + 1) * 10;
            const lit = power && !state.muted && state.volume >= threshold - 4;
            return (
              <div
                key={idx}
                className={`h-2 rounded-sm transition-colors ${
                  lit
                    ? idx >= 8
                      ? 'bg-[#F95738]'
                      : 'bg-zinc-900 dark:bg-zinc-100'
                    : 'bg-black/10 dark:bg-white/10'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Power & Mute */}
      <div className="grid grid-cols-2 gap-2.5">
        <PowerButton
          power={power}
          label={power ? 'Matikan' : 'Nyalakan'}
          onToggle={() => onCommand(power ? 'Daya Mati' : 'Daya Nyala', undefined, true)}
        />
        <RemoteKey
          disabled={!power}
          active={power && state.muted}
          onClick={() => onCommand(state.muted ? 'Suara Aktif' : 'Bisukan', { muted: !state.muted })}
        >
          {state.muted ? <VolumeX className="w-4 h-4 shrink-0" /> : <Volume2 className="w-4 h-4 shrink-0" />}
          <span className="truncate text-xs sm:text-sm">
            {state.muted ? 'Aktifkan' : 'Bisukan'}
          </span>
        </RemoteKey>
      </div>

      {/* Transport Controls */}
      <div className="grid grid-cols-3 gap-2.5">
        <RemoteKey disabled={!power} onClick={() => onCommand('Lagu Sebelumnya')}>
          <SkipBack className="w-5 h-5" />
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={power && state.playing}
          onClick={() => onCommand(state.playing ? 'Jeda' : 'Putar', { playing: !state.playing })}
        >
          {state.playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
        </RemoteKey>
        <RemoteKey disabled={!power} onClick={() => onCommand('Lagu Berikutnya')}>
          <SkipForward className="w-5 h-5" />
        </RemoteKey>
      </div>

      {/* Input Selector */}
      <div>
        <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">Sumber Input</div>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
          {AUDIO_INPUTS.map((inp) => (
            <RemoteKey
              key={inp}
              size="sm"
              disabled={!power}
              active={power && state.input === inp}
              onClick={() => onCommand(`Input ${inp}`, { input: inp })}
              className="text-[11px] px-1.5 truncate"
            >
              {inp}
            </RemoteKey>
          ))}
        </div>
      </div>

      {/* Equalizer Presets */}
      <div>
        <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">Equalizer</div>
        <div className="grid grid-cols-5 gap-1">
          {EQ_PRESETS.map((eq) => (
            <RemoteKey
              key={eq.id}
              size="sm"
              disabled={!power}
              active={power && state.eq === eq.id}
              onClick={() => onCommand(`EQ ${eq.label}`, { eq: eq.id })}
              className="text-[10px] sm:text-[11px] px-1"
            >
              <span className="truncate">{eq.label}</span>
            </RemoteKey>
          ))}
        </div>
      </div>

      {/* Bass & Treble Fine Sliders */}
      <div className="grid grid-cols-2 gap-4 pt-1">
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">Bass</span>
            <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
              {state.bass > 0 ? `+${state.bass}` : state.bass}
            </span>
          </div>
          <input
            type="range"
            min={-6}
            max={6}
            step={1}
            value={state.bass}
            disabled={!power}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (onPreviewPatch) {
                onPreviewPatch({ bass: v });
              } else {
                onCommand(`Bass ${v > 0 ? `+${v}` : v}`, { bass: v });
              }
            }}
            onPointerUp={() =>
              onCommand(`Bass ${state.bass > 0 ? `+${state.bass}` : state.bass}`, {
                bass: state.bass,
              })
            }
            onTouchEnd={() =>
              onCommand(`Bass ${state.bass > 0 ? `+${state.bass}` : state.bass}`, {
                bass: state.bass,
              })
            }
            className="hardware-slider w-full bg-zinc-300 dark:bg-zinc-700 disabled:opacity-40"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">Treble</span>
            <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
              {state.treble > 0 ? `+${state.treble}` : state.treble}
            </span>
          </div>
          <input
            type="range"
            min={-6}
            max={6}
            step={1}
            value={state.treble}
            disabled={!power}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (onPreviewPatch) {
                onPreviewPatch({ treble: v });
              } else {
                onCommand(`Treble ${v > 0 ? `+${v}` : v}`, { treble: v });
              }
            }}
            onPointerUp={() =>
              onCommand(`Treble ${state.treble > 0 ? `+${state.treble}` : state.treble}`, {
                treble: state.treble,
              })
            }
            onTouchEnd={() =>
              onCommand(`Treble ${state.treble > 0 ? `+${state.treble}` : state.treble}`, {
                treble: state.treble,
              })
            }
            className="hardware-slider w-full bg-zinc-300 dark:bg-zinc-700 disabled:opacity-40"
          />
        </div>
      </div>
    </div>
  );
};
