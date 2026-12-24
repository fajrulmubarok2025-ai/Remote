import React from 'react';
import { CATEGORY_LABELS } from '../../data/presets';
import type { ElectronicDevice } from '../../types/remote';
import { DeviceIcon } from '../DeviceIcon';
import { ACRemote } from './ACRemote';
import { AudioRemote } from './AudioRemote';
import { FanRemote } from './FanRemote';
import { LightRemote } from './LightRemote';
import { ProjectorRemote } from './ProjectorRemote';
import { STBRemote } from './STBRemote';
import { TVRemote } from './TVRemote';

interface RemoteDeckProps {
  device: ElectronicDevice;
  pulseKey: number;
  lastCode?: string;
  showIrCodes: boolean;
  batterySaverActive?: boolean;
  onCommand: (
    deviceId: string,
    command: string,
    patch?: Record<string, unknown>,
    togglePower?: boolean
  ) => void;
}

export const RemoteDeck: React.FC<RemoteDeckProps> = ({
  device,
  pulseKey,
  lastCode,
  showIrCodes,
  batterySaverActive = false,
  onCommand,
}) => {
  const handle = (
    command: string,
    patch?: Record<string, unknown>,
    togglePower?: boolean
  ) => {
    onCommand(device.id, command, patch, togglePower);
  };

  return (
    <div className="relative rounded-[2rem] bg-white dark:bg-[#181A1E] [.amoled_&]:dark:bg-[#0B0C0E] border border-black/8 dark:border-white/8 p-4 sm:p-6 shadow-sm">
      {/* Top IR / Signal Emitter Bar */}
      <div className="flex flex-col items-center mb-4">
        <div
          className={`relative w-20 h-1.5 rounded-full overflow-hidden ${
            batterySaverActive
              ? 'bg-zinc-200/70 dark:bg-[#1E2025]'
              : 'bg-zinc-200 dark:bg-[#2A2D34]'
          }`}
        >
          {pulseKey > 0 && (
            <div
              key={pulseKey}
              className={`absolute inset-0 rounded-full ${
                batterySaverActive
                  ? 'animate-ir-pulse-dim bg-[#F95738]/45'
                  : 'animate-ir-pulse bg-[#F95738]'
              }`}
            />
          )}
        </div>
      </div>

      {/* Device Header inside Remote Deck */}
      <div className="flex items-start justify-between gap-3 mb-5 pb-4 border-b border-black/6 dark:border-white/6">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-zinc-100 dark:bg-[#22252B] [.amoled_&]:dark:bg-[#14161A] text-zinc-900 dark:text-zinc-100 flex items-center justify-center shrink-0">
            <DeviceIcon category={device.category} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {device.name}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              {device.brand} · {device.room} · {CATEGORY_LABELS[device.category]}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <span
            className={`text-xs font-medium ${
              device.power
                ? batterySaverActive
                  ? 'text-zinc-700 dark:text-zinc-300'
                  : 'text-[#E04427] dark:text-[#FF7457]'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            {device.power ? 'Nyala' : 'Mati'}
          </span>
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
            {device.webhookUrl ? 'HTTP Hub' : device.protocol}
          </div>
        </div>
      </div>

      {/* Category-specific Remote Controls */}
      {device.category === 'tv' && (
        <TVRemote device={device as ElectronicDevice<'tv'>} onCommand={handle} />
      )}
      {device.category === 'ac' && (
        <ACRemote device={device as ElectronicDevice<'ac'>} onCommand={handle} />
      )}
      {device.category === 'fan' && (
        <FanRemote device={device as ElectronicDevice<'fan'>} onCommand={handle} />
      )}
      {device.category === 'light' && (
        <LightRemote device={device as ElectronicDevice<'light'>} onCommand={handle} />
      )}
      {device.category === 'audio' && (
        <AudioRemote device={device as ElectronicDevice<'audio'>} onCommand={handle} />
      )}
      {device.category === 'projector' && (
        <ProjectorRemote device={device as ElectronicDevice<'projector'>} onCommand={handle} />
      )}
      {device.category === 'stb' && (
        <STBRemote device={device as ElectronicDevice<'stb'>} onCommand={handle} />
      )}

      {/* Optional subtle footer showing last command / IR code */}
      {showIrCodes && (device.lastCommand || lastCode) && (
        <div className="mt-5 pt-3.5 border-t border-black/6 dark:border-white/6 flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="truncate">
            Perintah: <span className="text-zinc-800 dark:text-zinc-200">{device.lastCommand || '—'}</span>
          </span>
          {lastCode && (
            <span className="font-mono tabular-nums shrink-0">{lastCode}</span>
          )}
        </div>
      )}
    </div>
  );
};
