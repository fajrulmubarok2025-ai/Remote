export type DeviceCategory =
  | 'tv'
  | 'ac'
  | 'fan'
  | 'light'
  | 'audio'
  | 'projector'
  | 'stb';

export type ConnectionProtocol = 'IR' | 'Wi-Fi' | 'Bluetooth';

export type AcMode = 'cool' | 'dry' | 'fan' | 'auto' | 'heat';
export type AcFanSpeed = 'auto' | 'pelan' | 'sedang' | 'kencang' | 'turbo';
export type AudioEq = 'normal' | 'bass' | 'vokal' | 'bioskop' | 'musik';

export interface TVState {
  volume: number;
  muted: boolean;
  channel: number;
  input: string;
  playing: boolean;
  sleepTimerMin: number;
  lastApp?: string;
}

export interface ACState {
  temperature: number;
  mode: AcMode;
  fanSpeed: AcFanSpeed;
  swingVertical: boolean;
  swingHorizontal: boolean;
  eco: boolean;
  sleep: boolean;
  timerHours: number;
}

export interface FanState {
  speed: number; // 1..5
  oscillating: boolean;
  naturalMode: boolean;
  lightOn: boolean;
  timerHours: number;
}

export interface LightState {
  brightness: number; // 1..100
  colorTemp: number; // 2700..6500
  colorHex: string;
  preset: 'fokus' | 'santai' | 'tidur' | 'film' | 'kustom';
}

export interface AudioState {
  volume: number;
  muted: boolean;
  input: 'Bluetooth' | 'HDMI ARC' | 'Optical' | 'AUX' | 'USB';
  playing: boolean;
  eq: AudioEq;
  bass: number; // -6..6
  treble: number; // -6..6
}

export interface ProjectorState {
  input: 'HDMI 1' | 'HDMI 2' | 'USB' | 'Wireless';
  keystone: number; // -15..15
  focus: number; // 0..20
  zoom: number; // 80..120
  blank: boolean;
  frozen: boolean;
  aspect: '16:9' | '4:3' | 'Auto';
  volume: number;
  muted: boolean;
}

export interface STBState {
  volume: number;
  muted: boolean;
  channel: number;
  epgOpen: boolean;
  infoOpen: boolean;
}

export type DeviceStateMap = {
  tv: TVState;
  ac: ACState;
  fan: FanState;
  light: LightState;
  audio: AudioState;
  projector: ProjectorState;
  stb: STBState;
};

export type BridgeType =
  | 'custom'
  | 'tasmota'
  | 'esp'
  | 'homeassistant'
  | 'samsung_ws'
  | 'lg_ws';

export interface ElectronicDevice<C extends DeviceCategory = DeviceCategory> {
  id: string;
  name: string;
  category: C;
  brand: string;
  model: string;
  room: string;
  protocol: ConnectionProtocol;
  power: boolean;
  webhookUrl?: string;
  webhookMethod?: 'POST' | 'GET';
  bridgeType?: BridgeType;
  testUrl?: string;
  wsToken?: string;
  favorite?: boolean;
  irAddress: string;
  lastCommand?: string;
  lastCommandAt?: number;
  state: DeviceStateMap[C];
}

export interface ScenarioAction {
  deviceId: string;
  power: boolean;
  label: string;
  patch?:
    | Partial<TVState>
    | Partial<ACState>
    | Partial<FanState>
    | Partial<LightState>
    | Partial<AudioState>
    | Partial<ProjectorState>
    | Partial<STBState>;
}

export interface Scenario {
  id: string;
  name: string;
  description: string;
  actions: ScenarioAction[];
}

export interface CommandLog {
  id: string;
  timestamp: number;
  deviceId: string;
  deviceName: string;
  command: string;
  code: string;
  status: 'lokal' | 'terkirim' | 'gagal';
  detail?: string;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  amoledBlack: boolean;
  soundEnabled: boolean;
  hapticEnabled: boolean;
  showIrCodes: boolean;
  batterySaverMode: 'auto' | 'on' | 'off';
  batteryThreshold: number; // e.g., 15, 20, 30
  showMiniWidget: boolean;
  widgetDeviceIds: string[];
  widgetLayout: 'grid' | 'row';
  keepScreenAwake: boolean;
  oneHandMode: boolean;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  devices: ElectronicDevice[];
  scenarios: Scenario[];
  settings: Partial<AppSettings>;
}

export type NavTab = 'remote' | 'perangkat' | 'skenario' | 'widget' | 'pengaturan';
