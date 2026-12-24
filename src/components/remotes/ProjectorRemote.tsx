import React from 'react';
import {
  EyeOff,
  Maximize2,
  Snowflake,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ElectronicDevice, ProjectorState } from '../../types/remote';
import { DPad, PowerButton, RemoteKey } from './RemotePrimitives';

interface ProjectorRemoteProps {
  device: ElectronicDevice<'projector'>;
  onCommand: (command: string, patch?: Partial<ProjectorState>, togglePower?: boolean) => void;
}

const PROJ_INPUTS: ProjectorState['input'][] = ['HDMI 1', 'HDMI 2', 'USB', 'Wireless'];
const ASPECTS: ProjectorState['aspect'][] = ['16:9', '4:3', 'Auto'];

export const ProjectorRemote: React.FC<ProjectorRemoteProps> = ({ device, onCommand }) => {
  const { power, state } = device;

  const cycleAspect = () => {
    const idx = ASPECTS.indexOf(state.aspect);
    const next = ASPECTS[(idx + 1) % ASPECTS.length];
    onCommand(`Rasio ${next}`, { aspect: next });
  };

  return (
    <div className="space-y-5">
      {/* Projector Status Readout */}
      <div className="rounded-2xl bg-zinc-100 dark:bg-[#121417] amoled:bg-[#050608] border border-black/8 dark:border-white/8 px-4 py-3.5 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            {power ? `${state.input} · Rasio ${state.aspect}` : 'Lampu Proyektor Mati'}
          </div>
          <div className="font-mono tabular-nums text-lg font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
            {power
              ? state.blank
                ? 'LAYAR KOSONG'
                : state.frozen
                  ? 'FRAME BEKU'
                  : `Keystone ${state.keystone > 0 ? `+${state.keystone}` : state.keystone}°`
              : 'SIAGA'}
          </div>
        </div>
        <div className="text-right font-mono tabular-nums text-xs text-zinc-500 dark:text-zinc-400">
          <div>Fokus: {state.focus}</div>
          <div>Zoom: {state.zoom}%</div>
        </div>
      </div>

      {/* Power & Quick Screen Controls */}
      <div className="grid grid-cols-3 gap-2">
        <PowerButton
          power={power}
          className="px-2 text-xs sm:text-sm"
          label={power ? 'Mati' : 'Nyala'}
          onToggle={() => onCommand(power ? 'Daya Mati' : 'Daya Nyala', undefined, true)}
        />
        <RemoteKey
          disabled={!power}
          active={power && state.blank}
          className="px-2 text-xs"
          onClick={() =>
            onCommand(state.blank ? 'Tampilkan Layar' : 'Layar Kosong', { blank: !state.blank })
          }
        >
          <EyeOff className="w-4 h-4 shrink-0" />
          <span className="truncate">Kosong</span>
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={power && state.frozen}
          className="px-2 text-xs"
          onClick={() =>
            onCommand(state.frozen ? 'Lanjutkan Gambar' : 'Bekukan Gambar', {
              frozen: !state.frozen,
            })
          }
        >
          <Snowflake className="w-4 h-4 shrink-0" />
          <span className="truncate">Beku</span>
        </RemoteKey>
      </div>

      {/* Input Selector */}
      <div className="grid grid-cols-4 gap-1.5">
        {PROJ_INPUTS.map((inp) => (
          <RemoteKey
            key={inp}
            size="sm"
            disabled={!power}
            active={power && state.input === inp}
            onClick={() => onCommand(`Input ${inp}`, { input: inp })}
            className="text-[11px] px-1 truncate"
          >
            {inp}
          </RemoteKey>
        ))}
      </div>

      {/* Optics Calibration Steppers (stacked full-width on narrow phones to prevent overflow) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="rounded-2xl bg-zinc-100 dark:bg-[#202329] px-3 py-2 flex sm:flex-col items-center justify-between gap-2">
          <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Keystone</div>
          <div className="flex items-center gap-2 sm:w-full sm:justify-between">
            <button
              type="button"
              disabled={!power}
              onClick={() => {
                const v = Math.max(-15, state.keystone - 1);
                onCommand(`Keystone ${v}°`, { keystone: v });
              }}
              aria-label="Kurangi keystone"
              className="remote-key w-11 h-10 sm:w-9 sm:h-10 rounded-xl bg-white dark:bg-[#15171B] text-base font-semibold disabled:opacity-35 cursor-pointer"
            >
              −
            </button>
            <span className="font-mono tabular-nums text-xs min-w-[38px] text-center">
              {state.keystone}°
            </span>
            <button
              type="button"
              disabled={!power}
              onClick={() => {
                const v = Math.min(15, state.keystone + 1);
                onCommand(`Keystone ${v}°`, { keystone: v });
              }}
              aria-label="Tambah keystone"
              className="remote-key w-11 h-10 sm:w-9 sm:h-10 rounded-xl bg-white dark:bg-[#15171B] text-base font-semibold disabled:opacity-35 cursor-pointer"
            >
              +
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-zinc-100 dark:bg-[#202329] px-3 py-2 flex sm:flex-col items-center justify-between gap-2">
          <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Fokus</div>
          <div className="flex items-center gap-2 sm:w-full sm:justify-between">
            <button
              type="button"
              disabled={!power}
              onClick={() => {
                const v = Math.max(0, state.focus - 1);
                onCommand(`Fokus ${v}`, { focus: v });
              }}
              aria-label="Kurangi fokus"
              className="remote-key w-11 h-10 sm:w-9 sm:h-10 rounded-xl bg-white dark:bg-[#15171B] text-base font-semibold disabled:opacity-35 cursor-pointer"
            >
              −
            </button>
            <span className="font-mono tabular-nums text-xs min-w-[38px] text-center">
              {state.focus}
            </span>
            <button
              type="button"
              disabled={!power}
              onClick={() => {
                const v = Math.min(20, state.focus + 1);
                onCommand(`Fokus ${v}`, { focus: v });
              }}
              aria-label="Tambah fokus"
              className="remote-key w-11 h-10 sm:w-9 sm:h-10 rounded-xl bg-white dark:bg-[#15171B] text-base font-semibold disabled:opacity-35 cursor-pointer"
            >
              +
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-zinc-100 dark:bg-[#202329] px-3 py-2 flex sm:flex-col items-center justify-between gap-2">
          <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Zoom</div>
          <div className="flex items-center gap-2 sm:w-full sm:justify-between">
            <button
              type="button"
              disabled={!power}
              onClick={() => {
                const v = Math.max(80, state.zoom - 5);
                onCommand(`Zoom ${v}%`, { zoom: v });
              }}
              aria-label="Kurangi zoom"
              className="remote-key w-11 h-10 sm:w-9 sm:h-10 rounded-xl bg-white dark:bg-[#15171B] text-base font-semibold disabled:opacity-35 cursor-pointer"
            >
              −
            </button>
            <span className="font-mono tabular-nums text-xs min-w-[38px] text-center">
              {state.zoom}%
            </span>
            <button
              type="button"
              disabled={!power}
              onClick={() => {
                const v = Math.min(120, state.zoom + 5);
                onCommand(`Zoom ${v}%`, { zoom: v });
              }}
              aria-label="Tambah zoom"
              className="remote-key w-11 h-10 sm:w-9 sm:h-10 rounded-xl bg-white dark:bg-[#15171B] text-base font-semibold disabled:opacity-35 cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* D-Pad */}
      <DPad disabled={!power} onPress={(dir) => onCommand(`Navigasi ${dir}`)} />

      {/* Bottom Row: Aspect, Mute, Vol */}
      <div className="grid grid-cols-4 gap-1.5">
        <RemoteKey disabled={!power} size="sm" onClick={cycleAspect} className="px-1.5 text-[11px]">
          <Maximize2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{state.aspect}</span>
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          size="sm"
          active={power && state.muted}
          onClick={() => onCommand(state.muted ? 'Suara Aktif' : 'Bisukan', { muted: !state.muted })}
          aria-label="Bisukan suara"
          className="px-1.5"
        >
          {state.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          size="sm"
          onClick={() => {
            const v = Math.max(0, state.volume - 2);
            onCommand(`Volume ${v}%`, { volume: v, muted: false });
          }}
          className="font-mono text-[11px] px-1"
        >
          Vol −
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          size="sm"
          onClick={() => {
            const v = Math.min(100, state.volume + 2);
            onCommand(`Volume ${v}%`, { volume: v, muted: false });
          }}
          className="font-mono text-[11px] px-1"
        >
          Vol +
        </RemoteKey>
      </div>
    </div>
  );
};
