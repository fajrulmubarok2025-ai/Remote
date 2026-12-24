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
      <div className="rounded-2xl bg-zinc-100 dark:bg-[#121417] border border-black/8 dark:border-white/8 px-4 py-3.5 flex items-center justify-between gap-3">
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
      <div className="grid grid-cols-3 gap-2.5">
        <PowerButton
          power={power}
          label={power ? 'Matikan' : 'Nyalakan'}
          onToggle={() => onCommand(power ? 'Daya Mati' : 'Daya Nyala', undefined, true)}
        />
        <RemoteKey
          disabled={!power}
          active={power && state.blank}
          onClick={() =>
            onCommand(state.blank ? 'Tampilkan Layar' : 'Layar Kosong', { blank: !state.blank })
          }
        >
          <EyeOff className="w-4 h-4" />
          <span className="text-xs">Kosong</span>
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          active={power && state.frozen}
          onClick={() =>
            onCommand(state.frozen ? 'Lanjutkan Gambar' : 'Bekukan Gambar', {
              frozen: !state.frozen,
            })
          }
        >
          <Snowflake className="w-4 h-4" />
          <span className="text-xs">Beku</span>
        </RemoteKey>
      </div>

      {/* Input Selector */}
      <div className="grid grid-cols-4 gap-2">
        {PROJ_INPUTS.map((inp) => (
          <RemoteKey
            key={inp}
            size="sm"
            disabled={!power}
            active={power && state.input === inp}
            onClick={() => onCommand(`Input ${inp}`, { input: inp })}
            className="text-xs px-2"
          >
            {inp}
          </RemoteKey>
        ))}
      </div>

      {/* Optics Calibration Steppers */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-zinc-100 dark:bg-[#202329] p-2 text-center space-y-1.5">
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Keystone</div>
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              disabled={!power}
              onClick={() => {
                const v = Math.max(-15, state.keystone - 1);
                onCommand(`Keystone ${v}°`, { keystone: v });
              }}
              className="remote-key w-9 h-10 rounded-xl bg-white dark:bg-[#15171B] text-base font-semibold disabled:opacity-35 cursor-pointer"
            >
              −
            </button>
            <span className="font-mono tabular-nums text-xs">{state.keystone}°</span>
            <button
              type="button"
              disabled={!power}
              onClick={() => {
                const v = Math.min(15, state.keystone + 1);
                onCommand(`Keystone ${v}°`, { keystone: v });
              }}
              className="remote-key w-9 h-10 rounded-xl bg-white dark:bg-[#15171B] text-base font-semibold disabled:opacity-35 cursor-pointer"
            >
              +
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-zinc-100 dark:bg-[#202329] p-2 text-center space-y-1.5">
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Fokus</div>
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              disabled={!power}
              onClick={() => {
                const v = Math.max(0, state.focus - 1);
                onCommand(`Fokus ${v}`, { focus: v });
              }}
              className="remote-key w-9 h-10 rounded-xl bg-white dark:bg-[#15171B] text-base font-semibold disabled:opacity-35 cursor-pointer"
            >
              −
            </button>
            <span className="font-mono tabular-nums text-xs">{state.focus}</span>
            <button
              type="button"
              disabled={!power}
              onClick={() => {
                const v = Math.min(20, state.focus + 1);
                onCommand(`Fokus ${v}`, { focus: v });
              }}
              className="remote-key w-9 h-10 rounded-xl bg-white dark:bg-[#15171B] text-base font-semibold disabled:opacity-35 cursor-pointer"
            >
              +
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-zinc-100 dark:bg-[#202329] p-2 text-center space-y-1.5">
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Zoom</div>
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              disabled={!power}
              onClick={() => {
                const v = Math.max(80, state.zoom - 5);
                onCommand(`Zoom ${v}%`, { zoom: v });
              }}
              className="remote-key w-9 h-10 rounded-xl bg-white dark:bg-[#15171B] text-base font-semibold disabled:opacity-35 cursor-pointer"
            >
              −
            </button>
            <span className="font-mono tabular-nums text-xs">{state.zoom}%</span>
            <button
              type="button"
              disabled={!power}
              onClick={() => {
                const v = Math.min(120, state.zoom + 5);
                onCommand(`Zoom ${v}%`, { zoom: v });
              }}
              className="remote-key w-9 h-10 rounded-xl bg-white dark:bg-[#15171B] text-base font-semibold disabled:opacity-35 cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* D-Pad */}
      <DPad disabled={!power} onPress={(dir) => onCommand(`Navigasi ${dir}`)} />

      {/* Bottom Row: Aspect, Mute, Vol */}
      <div className="grid grid-cols-4 gap-2">
        <RemoteKey disabled={!power} size="sm" onClick={cycleAspect}>
          <Maximize2 className="w-3.5 h-3.5" />
          <span>{state.aspect}</span>
        </RemoteKey>
        <RemoteKey
          disabled={!power}
          size="sm"
          active={power && state.muted}
          onClick={() => onCommand(state.muted ? 'Suara Aktif' : 'Bisukan', { muted: !state.muted })}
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
          className="font-mono text-xs"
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
          className="font-mono text-xs"
        >
          Vol +
        </RemoteKey>
      </div>
    </div>
  );
};
