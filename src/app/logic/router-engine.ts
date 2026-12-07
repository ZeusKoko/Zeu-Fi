export type DeviceCategory = 'laptop' | 'phone' | 'tv' | 'console' | 'tablet' | 'iot';
export type WifiBand = '5 GHz' | '2.4 GHz';
export type DevicePriority = 'auto' | 'high' | 'limit3';
export type NetworkMode = '5G Auto' | '5G Only' | '4G LTE';
export type WifiBandMode = 'Dual-Band' | '5 GHz Only' | '2.4 GHz Only';
export type RouterTab = 'overview' | 'devices' | 'speed' | 'battery' | 'settings';

export interface ConnectedDevice {
  id: string;
  name: string;
  category: DeviceCategory;
  ipAddress: string;
  macAddress: string;
  band: WifiBand;
  downloadMbps: number;
  uploadMbps: number;
  signalStrengthDbm: number;
  connectedSince: string;
  sessionDataMb: number;
  priority: DevicePriority;
  blocked: boolean;
}

export interface RouterSettings {
  ssid: string;
  wifiPassword: string;
  securityMode: 'WPA3-Personal' | 'WPA2/WPA3' | 'WPA2-Personal';
  wifiEnabled: boolean;
  wifiBandMode: WifiBandMode;
  networkMode: NetworkMode;
  mobileDataEnabled: boolean;
  dataSaverEnabled: boolean;
  guestWifiEnabled: boolean;
  guestSsid: string;
  guestPassword: string;
  batterySaverEnabled: boolean;
  chargeLimitPercent: number;
  adminPin: string;
}

export interface BatteryStatus {
  levelPercent: number;
  isCharging: boolean;
  temperatureC: number;
  healthPercent: number;
  cycleCount: number;
  capacityMah: number;
}

export interface SpeedSample {
  label: string;
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
}

export interface SpeedTestResult {
  id: string;
  timestamp: string;
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  jitterMs: number;
  serverName: string;
}

export interface SignalMetrics {
  carrier: string;
  routerModel: string;
  softwareVersion: string;
  wanLinkMbps: number;
  planName: string;
  planCapMbps: number;
  uploadCapMbps: number;
  nrBand: string;
  frequencyMhz: number;
  rsrpDbm: number;
  rsrqDb: number;
  sinrDb: number;
  towerId: string;
  monthlyUsedGb: number;
  billingCycleDaysLeft: number;
}

export interface SettingsValidationErrors {
  ssid?: string;
  wifiPassword?: string;
  guestSsid?: string;
  guestPassword?: string;
  adminPin?: string;
  chargeLimitPercent?: string;
}

export const PLAN_CAP_MBPS = 15.0;
export const UPLOAD_CAP_MBPS = 8.0;

export const DEFAULT_ROUTER_SETTINGS: RouterSettings = {
  ssid: 'Airtel_5G_Home',
  wifiPassword: 'Airtel5G@Home99',
  securityMode: 'WPA2/WPA3',
  wifiEnabled: true,
  wifiBandMode: 'Dual-Band',
  networkMode: '5G Auto',
  mobileDataEnabled: true,
  dataSaverEnabled: false,
  guestWifiEnabled: false,
  guestSsid: 'Airtel_5G_Guest',
  guestPassword: 'GuestAccess2026',
  batterySaverEnabled: false,
  chargeLimitPercent: 90,
  adminPin: '4820',
};

export const DEFAULT_BATTERY_STATUS: BatteryStatus = {
  levelPercent: 84,
  isCharging: true,
  temperatureC: 33.4,
  healthPercent: 97,
  cycleCount: 112,
  capacityMah: 5000,
};

export const DEFAULT_SIGNAL_METRICS: SignalMetrics = {
  carrier: 'Airtel 5G',
  routerModel: 'ZLT X17U',
  softwareVersion: '4.1.25',
  wanLinkMbps: 1000,
  planName: 'Unlimited Monthly 5G · 15 Mbps',
  planCapMbps: PLAN_CAP_MBPS,
  uploadCapMbps: UPLOAD_CAP_MBPS,
  nrBand: 'n78 (Sub-6 NR)',
  frequencyMhz: 3500,
  rsrpDbm: -82,
  rsrqDb: -9,
  sinrDb: 21,
  towerId: 'AIR-NR-4418B',
  monthlyUsedGb: 248.6,
  billingCycleDaysLeft: 19,
};

export const SEED_DEVICES: ConnectedDevice[] = [
  {
    id: 'dev-1',
    name: 'MacBook Pro 14"',
    category: 'laptop',
    ipAddress: '192.168.1.104',
    macAddress: 'A4:83:E7:21:9C:04',
    band: '5 GHz',
    downloadMbps: 5.4,
    uploadMbps: 1.8,
    signalStrengthDbm: -48,
    connectedSince: '08:15 AM',
    sessionDataMb: 1840,
    priority: 'high',
    blocked: false,
  },
  {
    id: 'dev-2',
    name: 'Samsung Neo QLED TV',
    category: 'tv',
    ipAddress: '192.168.1.109',
    macAddress: '7C:61:66:4B:12:E8',
    band: '5 GHz',
    downloadMbps: 4.8,
    uploadMbps: 0.4,
    signalStrengthDbm: -55,
    connectedSince: 'Yesterday',
    sessionDataMb: 4210,
    priority: 'auto',
    blocked: false,
  },
  {
    id: 'dev-3',
    name: 'iPhone 15 Pro',
    category: 'phone',
    ipAddress: '192.168.1.112',
    macAddress: 'F0:99:B6:8A:30:11',
    band: '5 GHz',
    downloadMbps: 2.1,
    uploadMbps: 0.9,
    signalStrengthDbm: -51,
    connectedSince: '09:42 AM',
    sessionDataMb: 620,
    priority: 'auto',
    blocked: false,
  },
  {
    id: 'dev-4',
    name: 'PlayStation 5',
    category: 'console',
    ipAddress: '192.168.1.118',
    macAddress: '00:D9:D1:55:7E:32',
    band: '5 GHz',
    downloadMbps: 1.2,
    uploadMbps: 0.5,
    signalStrengthDbm: -59,
    connectedSince: '11:20 AM',
    sessionDataMb: 980,
    priority: 'auto',
    blocked: false,
  },
  {
    id: 'dev-5',
    name: 'iPad Air M2',
    category: 'tablet',
    ipAddress: '192.168.1.125',
    macAddress: '3C:22:FB:19:02:8D',
    band: '2.4 GHz',
    downloadMbps: 0.7,
    uploadMbps: 0.2,
    signalStrengthDbm: -63,
    connectedSince: '12:05 PM',
    sessionDataMb: 340,
    priority: 'limit3',
    blocked: false,
  },
  {
    id: 'dev-6',
    name: 'Living Room Thermostat',
    category: 'iot',
    ipAddress: '192.168.1.142',
    macAddress: 'B8:27:EB:90:4F:A2',
    band: '2.4 GHz',
    downloadMbps: 0.1,
    uploadMbps: 0.1,
    signalStrengthDbm: -66,
    connectedSince: '3 days ago',
    sessionDataMb: 48,
    priority: 'auto',
    blocked: false,
  },
];

export const SEED_SPEED_SAMPLES: SpeedSample[] = [
  { label: '01', downloadMbps: 12.8, uploadMbps: 4.1, pingMs: 24 },
  { label: '02', downloadMbps: 13.4, uploadMbps: 4.5, pingMs: 22 },
  { label: '03', downloadMbps: 14.1, uploadMbps: 3.9, pingMs: 21 },
  { label: '04', downloadMbps: 13.6, uploadMbps: 4.2, pingMs: 23 },
  { label: '05', downloadMbps: 14.5, uploadMbps: 4.8, pingMs: 20 },
  { label: '06', downloadMbps: 14.8, uploadMbps: 5.1, pingMs: 19 },
  { label: '07', downloadMbps: 13.9, uploadMbps: 4.4, pingMs: 22 },
  { label: '08', downloadMbps: 14.2, uploadMbps: 4.0, pingMs: 21 },
  { label: '09', downloadMbps: 14.6, uploadMbps: 4.3, pingMs: 20 },
  { label: '10', downloadMbps: 14.0, uploadMbps: 3.8, pingMs: 22 },
  { label: '11', downloadMbps: 14.4, uploadMbps: 4.1, pingMs: 21 },
  { label: '12', downloadMbps: 14.3, uploadMbps: 3.9, pingMs: 20 },
];

export const SEED_SPEED_TESTS: SpeedTestResult[] = [
  {
    id: 'st-1',
    timestamp: 'Today, 1:40 PM',
    downloadMbps: 14.7,
    uploadMbps: 6.4,
    pingMs: 19,
    jitterMs: 3,
    serverName: 'Airtel Core · Mumbai',
  },
  {
    id: 'st-2',
    timestamp: 'Today, 9:15 AM',
    downloadMbps: 14.4,
    uploadMbps: 5.9,
    pingMs: 21,
    jitterMs: 4,
    serverName: 'Airtel Core · Mumbai',
  },
  {
    id: 'st-3',
    timestamp: 'Yesterday, 8:30 PM',
    downloadMbps: 13.8,
    uploadMbps: 5.2,
    pingMs: 24,
    jitterMs: 5,
    serverName: 'Airtel Core · Pune',
  },
];

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function isDeviceOnlineUnderSettings(
  device: ConnectedDevice,
  settings: RouterSettings
): boolean {
  if (device.blocked) return false;
  if (!settings.wifiEnabled) return false;
  if (settings.wifiBandMode === '5 GHz Only' && device.band !== '5 GHz') return false;
  if (settings.wifiBandMode === '2.4 GHz Only' && device.band !== '2.4 GHz') return false;
  return true;
}

export function calculateTotalThroughput(
  devices: ConnectedDevice[],
  settings: RouterSettings
): { downloadMbps: number; uploadMbps: number; activeCount: number; capMbps: number } {
  if (!settings.mobileDataEnabled || !settings.wifiEnabled) {
    return {
      downloadMbps: 0,
      uploadMbps: 0,
      activeCount: devices.filter((d) => isDeviceOnlineUnderSettings(d, settings)).length,
      capMbps: PLAN_CAP_MBPS,
    };
  }

  const effectiveCap = settings.dataSaverEnabled ? 10.0 : PLAN_CAP_MBPS;
  const activeDevices = devices.filter((d) => isDeviceOnlineUnderSettings(d, settings));

  let rawDown = 0;
  let rawUp = 0;
  for (const d of activeDevices) {
    const devDown = d.priority === 'limit3' ? Math.min(d.downloadMbps, 3.0) : d.downloadMbps;
    rawDown += devDown;
    rawUp += d.uploadMbps;
  }

  // Network mode adjustment (4G LTE fallback peaks slightly lower in practice)
  const modeMultiplier = settings.networkMode === '4G LTE' ? 0.82 : 1.0;

  const downloadMbps = round1(clamp(rawDown * modeMultiplier, 0, effectiveCap));
  const uploadMbps = round1(clamp(rawUp * modeMultiplier, 0, UPLOAD_CAP_MBPS));

  return {
    downloadMbps,
    uploadMbps,
    activeCount: activeDevices.length,
    capMbps: effectiveCap,
  };
}

export function estimateBatteryRuntimeMinutes(
  battery: BatteryStatus,
  activeDeviceCount: number,
  settings: RouterSettings
): number {
  if (battery.levelPercent <= 0) return 0;

  // Base router draw in mA (modem + SoC + Wi-Fi radios)
  let drawMa = 260;
  if (settings.mobileDataEnabled) {
    drawMa += settings.networkMode === '4G LTE' ? 120 : 195;
  }
  if (settings.wifiEnabled) {
    drawMa += settings.wifiBandMode === 'Dual-Band' ? 160 : 105;
  }
  if (settings.guestWifiEnabled) {
    drawMa += 35;
  }
  drawMa += activeDeviceCount * 22;

  if (settings.batterySaverEnabled) {
    drawMa *= 0.76;
  }

  const effectiveCapacityMah = battery.capacityMah * (battery.healthPercent / 100);
  const remainingMah = effectiveCapacityMah * (battery.levelPercent / 100);
  const hours = remainingMah / drawMa;
  return Math.max(5, Math.round(hours * 60));
}

export function formatDurationMinutes(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0m';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  return `${hours}h ${mins}m`;
}

export function filterDevices(
  devices: ConnectedDevice[],
  query: string,
  bandFilter: 'all' | WifiBand,
  statusFilter: 'all' | 'active' | 'blocked'
): ConnectedDevice[] {
  const q = query.trim().toLowerCase();
  return devices.filter((device) => {
    if (bandFilter !== 'all' && device.band !== bandFilter) return false;
    if (statusFilter === 'active' && device.blocked) return false;
    if (statusFilter === 'blocked' && !device.blocked) return false;
    if (!q) return true;
    return (
      device.name.toLowerCase().includes(q) ||
      device.ipAddress.toLowerCase().includes(q) ||
      device.macAddress.toLowerCase().includes(q) ||
      device.category.toLowerCase().includes(q)
    );
  });
}

export function validateRouterSettings(settings: RouterSettings): SettingsValidationErrors {
  const errors: SettingsValidationErrors = {};

  const ssid = settings.ssid.trim();
  if (ssid.length < 2 || ssid.length > 32) {
    errors.ssid = 'Wi-Fi name (SSID) must be between 2 and 32 characters.';
  }

  if (settings.wifiPassword.length < 8 || settings.wifiPassword.length > 63) {
    errors.wifiPassword = 'Wi-Fi password must be between 8 and 63 characters.';
  }

  if (settings.guestWifiEnabled) {
    const gSsid = settings.guestSsid.trim();
    if (gSsid.length < 2 || gSsid.length > 32) {
      errors.guestSsid = 'Guest network name must be between 2 and 32 characters.';
    } else if (gSsid === ssid) {
      errors.guestSsid = 'Guest network name must differ from main Wi-Fi name.';
    }

    if (settings.guestPassword.length < 8 || settings.guestPassword.length > 63) {
      errors.guestPassword = 'Guest password must be between 8 and 63 characters.';
    }
  }

  if (!/^\d{4,6}$/.test(settings.adminPin)) {
    errors.adminPin = 'Admin PIN must be 4 to 6 digits.';
  }

  if (
    Number.isNaN(settings.chargeLimitPercent) ||
    settings.chargeLimitPercent < 60 ||
    settings.chargeLimitPercent > 100
  ) {
    errors.chargeLimitPercent = 'Charge threshold must be between 60% and 100%.';
  }

  return errors;
}

export function computeSignalQuality(
  rsrpDbm: number,
  sinrDb: number
): { score: number; bars: number; label: 'Excellent' | 'Good' | 'Fair' | 'Weak' } {
  const rsrpScore = clamp(((rsrpDbm + 120) / 55) * 100, 0, 100);
  const sinrScore = clamp(((sinrDb + 5) / 35) * 100, 0, 100);
  const score = Math.round(rsrpScore * 0.6 + sinrScore * 0.4);

  if (score >= 78) return { score, bars: 5, label: 'Excellent' };
  if (score >= 58) return { score, bars: 4, label: 'Good' };
  if (score >= 38) return { score, bars: 3, label: 'Fair' };
  return { score, bars: score >= 18 ? 2 : 1, label: 'Weak' };
}

export function buildNextSpeedSample(
  prev: SpeedSample[],
  downloadMbps: number,
  uploadMbps: number,
  pingMs: number,
  label: string,
  maxPoints = 16
): SpeedSample[] {
  const next = [
    ...prev,
    {
      label,
      downloadMbps: round1(clamp(downloadMbps, 0, PLAN_CAP_MBPS)),
      uploadMbps: round1(clamp(uploadMbps, 0, UPLOAD_CAP_MBPS)),
      pingMs: Math.round(clamp(pingMs, 8, 250)),
    },
  ];
  if (next.length > maxPoints) {
    return next.slice(next.length - maxPoints);
  }
  return next;
}

export function generateSvgChartPaths(
  values: number[],
  width: number,
  height: number,
  maxVal: number,
  padX = 8,
  padY = 12
): { linePath: string; areaPath: string; points: { x: number; y: number }[] } {
  if (values.length === 0) {
    return { linePath: '', areaPath: '', points: [] };
  }

  const usableW = Math.max(1, width - padX * 2);
  const usableH = Math.max(1, height - padY * 2);
  const stepX = values.length > 1 ? usableW / (values.length - 1) : 0;

  const points = values.map((v, i) => {
    const ratio = clamp(v / Math.max(0.1, maxVal), 0, 1);
    const x = round1(padX + i * stepX);
    const y = round1(padY + usableH * (1 - ratio));
    return { x, y };
  });

  if (points.length === 1) {
    const p = points[0];
    const linePath = `M ${p.x} ${p.y} L ${p.x + usableW} ${p.y}`;
    const bottomY = round1(height - padY);
    const areaPath = `${linePath} L ${p.x + usableW} ${bottomY} L ${p.x} ${bottomY} Z`;
    return { linePath, areaPath, points };
  }

  // Smooth cubic bezier curve between sample points
  let linePath = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = round1((curr.x + next.x) / 2);
    linePath += ` C ${midX} ${curr.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
  }

  const bottomY = round1(height - padY);
  const last = points[points.length - 1];
  const first = points[0];
  const areaPath = `${linePath} L ${last.x} ${bottomY} L ${first.x} ${bottomY} Z`;

  return { linePath, areaPath, points };
}
