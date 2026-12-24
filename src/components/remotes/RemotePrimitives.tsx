import React from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Power } from 'lucide-react';

interface KeyProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  variant?: 'default' | 'subtle' | 'accent' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const RemoteKey: React.FC<KeyProps> = ({
  active = false,
  variant = 'default',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}) => {
  const sizeClass =
    size === 'sm'
      ? 'min-h-[44px] px-2.5 py-2 text-xs'
      : size === 'lg'
        ? 'min-h-[54px] px-4 py-3 text-sm'
        : 'min-h-[48px] px-3 py-2.5 text-sm';

  let variantClass = '';
  if (variant === 'accent') {
    variantClass =
      'bg-[#F95738] text-white hover:bg-[#e44a2c] border border-[#F95738] shadow-sm';
  } else if (variant === 'danger') {
    variantClass = active
      ? 'bg-[#F95738] text-white hover:bg-[#e44a2c] border border-[#F95738] shadow-sm'
      : 'bg-zinc-200/80 dark:bg-[#23262D] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-300/80 dark:hover:bg-[#2B2F37] border border-black/8 dark:border-white/8';
  } else if (variant === 'subtle') {
    variantClass = active
      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border border-zinc-900 dark:border-zinc-100'
      : 'bg-transparent text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/6 border border-black/10 dark:border-white/10';
  } else {
    variantClass = active
      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border border-zinc-900 dark:border-zinc-100 shadow-sm'
      : 'bg-zinc-100 dark:bg-[#22252B] text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200/90 dark:hover:bg-[#2A2E36] border border-black/8 dark:border-white/8';
  }

  return (
    <button
      type={type}
      className={`remote-key min-w-0 inline-flex items-center justify-center gap-1.5 rounded-2xl font-medium whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F95738] disabled:opacity-40 disabled:cursor-not-allowed ${sizeClass} ${variantClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

interface PowerButtonProps {
  power: boolean;
  onToggle: () => void;
  label?: string;
  className?: string;
}

export const PowerButton: React.FC<PowerButtonProps> = ({
  power,
  onToggle,
  label,
  className = '',
}) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={power ? 'Matikan perangkat' : 'Nyalakan perangkat'}
    aria-pressed={power}
    className={`remote-key min-h-[48px] min-w-[44px] inline-flex items-center justify-center gap-2 px-3 rounded-2xl font-semibold text-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F95738] ${
      power
        ? 'bg-[#F95738] text-white shadow-sm hover:bg-[#e44a2c]'
        : 'bg-zinc-200/90 dark:bg-[#262A31] text-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-[#30353E]'
    } ${className}`}
  >
    <Power className="w-5 h-5 shrink-0" />
    {label && <span className="whitespace-nowrap truncate">{label}</span>}
  </button>
);

interface DPadProps {
  disabled?: boolean;
  onPress: (direction: 'Atas' | 'Bawah' | 'Kiri' | 'Kanan' | 'OK') => void;
}

export const DPad: React.FC<DPadProps> = ({ disabled = false, onPress }) => (
  <div className="relative mx-auto w-[196px] h-[196px] sm:w-[212px] sm:h-[212px] rounded-full bg-zinc-100 dark:bg-[#202329] border border-black/10 dark:border-white/10 p-2 flex items-center justify-center select-none touch-manipulation">
    <button
      type="button"
      disabled={disabled}
      onClick={() => onPress('Atas')}
      aria-label="Arah atas"
      className="remote-key absolute top-1.5 left-1/2 -translate-x-1/2 w-[54px] h-[50px] rounded-2xl flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F95738]"
    >
      <ChevronUp className="w-6 h-6" />
    </button>
    <button
      type="button"
      disabled={disabled}
      onClick={() => onPress('Bawah')}
      aria-label="Arah bawah"
      className="remote-key absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[54px] h-[50px] rounded-2xl flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F95738]"
    >
      <ChevronDown className="w-6 h-6" />
    </button>
    <button
      type="button"
      disabled={disabled}
      onClick={() => onPress('Kiri')}
      aria-label="Arah kiri"
      className="remote-key absolute left-1.5 top-1/2 -translate-y-1/2 w-[50px] h-[54px] rounded-2xl flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F95738]"
    >
      <ChevronLeft className="w-6 h-6" />
    </button>
    <button
      type="button"
      disabled={disabled}
      onClick={() => onPress('Kanan')}
      aria-label="Arah kanan"
      className="remote-key absolute right-1.5 top-1/2 -translate-y-1/2 w-[50px] h-[54px] rounded-2xl flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F95738]"
    >
      <ChevronRight className="w-6 h-6" />
    </button>
    <button
      type="button"
      disabled={disabled}
      onClick={() => onPress('OK')}
      aria-label="Pilih OK"
      className="remote-key w-[74px] h-[74px] sm:w-[78px] sm:h-[78px] rounded-full bg-white dark:bg-[#15171B] border border-black/12 dark:border-white/12 text-zinc-900 dark:text-zinc-100 font-semibold text-sm tracking-wide hover:border-[#F95738]/60 hover:text-[#F95738] disabled:opacity-35 cursor-pointer shadow-sm focus-visible:outline-2 focus-visible:outline-[#F95738]"
    >
      OK
    </button>
  </div>
);

interface RockerProps {
  label: string;
  value: string;
  onUp: () => void;
  onDown: () => void;
  upLabel: string;
  downLabel: string;
  disabled?: boolean;
}

export const VerticalRocker: React.FC<RockerProps> = ({
  label,
  value,
  onUp,
  onDown,
  upLabel,
  downLabel,
  disabled = false,
}) => (
  <div className="min-w-0 flex flex-col items-center rounded-3xl bg-zinc-100 dark:bg-[#202329] border border-black/8 dark:border-white/8 p-1.5 gap-1">
    <button
      type="button"
      disabled={disabled}
      onClick={onUp}
      aria-label={upLabel}
      className="remote-key w-full min-h-[50px] rounded-2xl flex items-center justify-center text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200/90 dark:hover:bg-white/10 disabled:opacity-35 font-semibold text-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F95738]"
    >
      +
    </button>
    <div className="py-1.5 text-center select-none">
      <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">{label}</div>
      <div className="font-mono tabular-nums text-sm font-semibold text-zinc-900 dark:text-zinc-100">
        {value}
      </div>
    </div>
    <button
      type="button"
      disabled={disabled}
      onClick={onDown}
      aria-label={downLabel}
      className="remote-key w-full min-h-[50px] rounded-2xl flex items-center justify-center text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200/90 dark:hover:bg-white/10 disabled:opacity-35 font-semibold text-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F95738]"
    >
      −
    </button>
  </div>
);
