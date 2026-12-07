import {createHash} from 'node:crypto';
import type {
  ConnectedDevice,
  DeviceCategory,
  NetworkMode,
  WifiBand,
} from '../app/logic/router-engine';

export interface ZltTelemetrySnapshot {
  source: 'zlt-live';
  routerUrl: string;
  model: string;
  softwareVersion: string;
  downloadMbps: number;
  uploadMbps: number;
  rsrpDbm: number;
  sinrDb: number;
  rsrqDb: number;
  nrBand: string;
  networkMode: NetworkMode;
  batteryPercent: number | null;
  batteryCharging: boolean | null;
  ssid: string;
  wifiEnabled: boolean;
  mobileDataEnabled: boolean;
  monthlyUsedGb: number;
  devices: ConnectedDevice[];
}

export function validateLocalRouterUrl(rawUrl: string): {ok: true; url: string} | {ok: false; error: string} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {ok: false, error: 'Router URL is required (e.g. http://192.168.1.1).'};
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `http://${trimmed}`);
  } catch {
    return {ok: false, error: 'Invalid router URL format.'};
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {ok: false, error: 'Only HTTP/HTTPS router URLs are supported.'};
  }

  const host = parsed.hostname.toLowerCase();
  const isLocalHost = host === 'localhost' || host === '127.0.0.1';
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);

  let isPrivateLan = false;
  if (ipv4Match) {
    const [a, b, c, d] = ipv4Match.slice(1).map(Number);
    const validOctets = [a, b, c, d].every((n) => n >= 0 && n <= 255);
    if (validOctets) {
      if (a === 192 && b === 168) isPrivateLan = true;
      else if (a === 10) isPrivateLan = true;
      else if (a === 172 && b >= 16 && b <= 31) isPrivateLan = true;
    }
  }

  if (!isLocalHost && !isPrivateLan) {
    return {
      ok: false,
      error: 'For security, only private LAN router IPs (192.168.x.x, 10.x.x.x, 172.16-31.x.x) are allowed.',
    };
  }

  return {ok: true, url: `${parsed.protocol}//${parsed.host}`};
}

export function computeZltPasswordHash(nonce: string, password: string): string {
  const digest = createHash('sha256').update(`${nonce}${password}`).digest();
  return digest.toString('base64');
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value.replace(/[^\d.-]/g, ''));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function inferCategory(hostname: string): DeviceCategory {
  const lower = hostname.toLowerCase();
  if (lower.includes('macbook') || lower.includes('laptop') || lower.includes('pc') || lower.includes('thinkpad')) {
    return 'laptop';
  }
  if (lower.includes('iphone') || lower.includes('pixel') || lower.includes('galaxy') || lower.includes('phone')) {
    return 'phone';
  }
  if (lower.includes('tv') || lower.includes('bravia') || lower.includes('roku') || lower.includes('fire')) {
    return 'tv';
  }
  if (lower.includes('ps5') || lower.includes('playstation') || lower.includes('xbox') || lower.includes('nintendo')) {
    return 'console';
  }
  if (lower.includes('ipad') || lower.includes('tab')) {
    return 'tablet';
  }
  return 'iot';
}

export function parseZltStationList(rawStations: unknown): ConnectedDevice[] {
  if (!Array.isArray(rawStations)) return [];
  return rawStations
    .map((entry, idx): ConnectedDevice | null => {
      if (!entry || typeof entry !== 'object') return null;
      const item = entry as Record<string, unknown>;
      const mac = String(item['mac_addr'] ?? item['mac'] ?? `00:00:00:00:00:0${idx}`);
      const ip = String(item['ip_addr'] ?? item['ip'] ?? `192.168.1.${100 + idx}`);
      const hostname = String(item['hostname'] ?? item['dev_name'] ?? `Client ${idx + 1}`);
      const bandRaw = String(item['wifi_mode'] ?? item['band'] ?? '5G');
      const band: WifiBand = bandRaw.includes('2.4') ? '2.4 GHz' : '5 GHz';

      // ZLT often reports throughput in bytes/sec or kbps
      const rxKbps = toNumber(item['rx_rate'] ?? item['dl_rate'], 0);
      const txKbps = toNumber(item['tx_rate'] ?? item['ul_rate'], 0);

      return {
        id: `zlt-${mac.toLowerCase().replace(/[^a-z0-9]/g, '') || idx}`,
        name: hostname,
        category: inferCategory(hostname),
        ipAddress: ip,
        macAddress: mac.toUpperCase(),
        band,
        downloadMbps: round1(Math.max(0, rxKbps / 1000)),
        uploadMbps: round1(Math.max(0, txKbps / 1000)),
        signalStrengthDbm: toNumber(item['rssi'], -58),
        connectedSince: String(item['connect_time'] ?? 'Active'),
        sessionDataMb: Math.round(toNumber(item['rx_bytes'], 0) / (1024 * 1024)),
        priority: 'auto',
        blocked: Boolean(item['blocked'] === '1' || item['blocked'] === true),
      };
    })
    .filter((d): d is ConnectedDevice => d !== null);
}

export function parseZltTelemetryPayload(
  raw: Record<string, unknown>,
  routerUrl: string
): ZltTelemetrySnapshot {
  // ZLT reports realtime_rx_thrpt / realtime_tx_thrpt in bytes/sec
  const rxBytesPerSec = toNumber(raw['realtime_rx_thrpt'], 0);
  const txBytesPerSec = toNumber(raw['realtime_tx_thrpt'], 0);
  const downloadMbps = round1((rxBytesPerSec * 8) / 1_000_000);
  const uploadMbps = round1((txBytesPerSec * 8) / 1_000_000);

  const rsrpDbm = toNumber(raw['Z5g_rsrp'] ?? raw['nr_rsrp'] ?? raw['lte_rsrp'], -82);
  const sinrDb = toNumber(raw['Z5g_sinr'] ?? raw['nr_sinr'] ?? raw['lte_sinr'], 20);
  const rsrqDb = toNumber(raw['Z5g_rsrq'] ?? raw['nr_rsrq'] ?? raw['lte_rsrq'], -9);

  const netType = String(raw['network_type'] ?? 'NR5G');
  const nrBand = String(raw['nr5g_action_band'] ?? 'n78 (Sub-6 NR)');
  const modeRaw = String(raw['net_select'] ?? '5G_AUTO');
  const networkMode: NetworkMode =
    modeRaw.includes('4G') || netType === 'LTE'
      ? '4G LTE'
      : modeRaw.includes('ONLY')
      ? '5G Only'
      : '5G Auto';

  const batteryRaw = raw['battery_pers'];
  const batteryPercent =
    batteryRaw !== undefined && batteryRaw !== '' && batteryRaw !== null
      ? Math.min(100, Math.max(0, Math.round(toNumber(batteryRaw, 0))))
      : null;

  const chargingRaw = raw['battery_charging'];
  const batteryCharging =
    chargingRaw !== undefined && chargingRaw !== '' && chargingRaw !== null
      ? chargingRaw === '1' || chargingRaw === 1 || chargingRaw === true
      : null;

  const monthlyBytes =
    toNumber(raw['monthly_rx_bytes'], 0) + toNumber(raw['monthly_tx_bytes'], 0);
  const monthlyUsedGb = round1(monthlyBytes / (1024 * 1024 * 1024));

  const devices = parseZltStationList(raw['station_list'] ?? raw['sta_list']);

  return {
    source: 'zlt-live',
    routerUrl,
    model: String(raw['hardware_version'] ?? raw['device_name'] ?? 'ZLT X17U'),
    softwareVersion: String(raw['wa_inner_version'] ?? raw['cr_version'] ?? '4.1.25'),
    downloadMbps,
    uploadMbps,
    rsrpDbm,
    sinrDb,
    rsrqDb,
    nrBand,
    networkMode,
    batteryPercent,
    batteryCharging,
    ssid: String(raw['SSID1'] ?? 'Airtel_5G_Home'),
    wifiEnabled: String(raw['RadioOff'] ?? '0') !== '1',
    mobileDataEnabled: String(raw['ppp_status'] ?? 'ppp_connected') !== 'ppp_disconnected',
    monthlyUsedGb,
    devices,
  };
}

export class ZltBridgeClient {
  private routerUrl: string | null = process.env['ZLT_ROUTER_URL'] ?? null;
  private password: string = process.env['ZLT_ROUTER_PASSWORD'] ?? '';
  private sessionCookie = '';
  private connected = false;
  private lastError: string | null = null;

  getStatus(): {connected: boolean; routerUrl: string | null; lastError: string | null} {
    return {
      connected: this.connected,
      routerUrl: this.routerUrl,
      lastError: this.lastError,
    };
  }

  disconnect(): void {
    this.connected = false;
    this.sessionCookie = '';
    this.lastError = null;
  }

  async connect(routerUrl: string, password: string): Promise<{ok: boolean; error?: string}> {
    const validated = validateLocalRouterUrl(routerUrl);
    if (!validated.ok) {
      this.lastError = validated.error;
      this.connected = false;
      return {ok: false, error: validated.error};
    }

    this.routerUrl = validated.url;
    this.password = password;

    try {
      // Step 1: Fetch login nonce / random_login token from ZLT router
      const nonceRes = await fetch(
        `${this.routerUrl}/reqproc/proc_get?isTest=false&cmd=loginfo,random_login`,
        {
          headers: {Referer: `${this.routerUrl}/index.html`},
          signal: AbortSignal.timeout(4000),
        }
      );

      if (!nonceRes.ok) {
        throw new Error(`Router responded with HTTP ${nonceRes.status}`);
      }

      const nonceData = (await nonceRes.json()) as Record<string, unknown>;
      const nonce = String(nonceData['random_login'] ?? '');
      const hashedPassword = nonce
        ? computeZltPasswordHash(nonce, password)
        : Buffer.from(password).toString('base64');

      // Step 2: Submit LOGIN command to /reqproc/proc_post
      const body = new URLSearchParams({
        isTest: 'false',
        goformId: 'LOGIN',
        password: hashedPassword,
      });

      const loginRes = await fetch(`${this.routerUrl}/reqproc/proc_post`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Referer: `${this.routerUrl}/index.html`,
        },
        body: body.toString(),
        signal: AbortSignal.timeout(4000),
      });

      const setCookie = loginRes.headers.get('set-cookie');
      if (setCookie) {
        this.sessionCookie = setCookie.split(';')[0];
      }

      const loginJson = (await loginRes.json()) as Record<string, unknown>;
      const result = String(loginJson['result'] ?? '');
      if (result === 'failure' || result === '3' || result === '2') {
        this.connected = false;
        this.lastError = 'Router rejected admin password.';
        return {ok: false, error: this.lastError};
      }

      this.connected = true;
      this.lastError = null;
      return {ok: true};
    } catch (err) {
      this.connected = false;
      const msg = err instanceof Error ? err.message : 'Unable to reach ZLT X17U router';
      this.lastError = `Cannot reach ${this.routerUrl} (${msg}). Ensure this server is running on the same Wi-Fi/LAN as your ZLT X17U.`;
      return {ok: false, error: this.lastError};
    }
  }

  async fetchTelemetry(): Promise<{ok: true; data: ZltTelemetrySnapshot} | {ok: false; error: string}> {
    if (!this.connected || !this.routerUrl) {
      return {ok: false, error: 'ZLT X17U bridge is not connected.'};
    }

    const cmds = [
      'device_name',
      'wa_inner_version',
      'realtime_rx_thrpt',
      'realtime_tx_thrpt',
      'Z5g_rsrp',
      'Z5g_sinr',
      'Z5g_rsrq',
      'lte_rsrp',
      'nr5g_action_band',
      'network_type',
      'net_select',
      'battery_pers',
      'battery_charging',
      'SSID1',
      'RadioOff',
      'ppp_status',
      'monthly_rx_bytes',
      'monthly_tx_bytes',
      'station_list',
    ].join(',');

    try {
      const res = await fetch(
        `${this.routerUrl}/reqproc/proc_get?isTest=false&cmd=${encodeURIComponent(cmds)}&multi_data=1`,
        {
          headers: {
            Referer: `${this.routerUrl}/index.html`,
            ...(this.sessionCookie ? {Cookie: this.sessionCookie} : {}),
          },
          signal: AbortSignal.timeout(4000),
        }
      );

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const raw = (await res.json()) as Record<string, unknown>;
      return {ok: true, data: parseZltTelemetryPayload(raw, this.routerUrl)};
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Telemetry poll failed';
      this.lastError = msg;
      return {ok: false, error: msg};
    }
  }

  async sendCommand(
    goformId: string,
    params: Record<string, string>
  ): Promise<{ok: boolean; error?: string}> {
    if (!this.connected || !this.routerUrl) {
      return {ok: false, error: 'ZLT X17U bridge is not connected.'};
    }

    try {
      const body = new URLSearchParams({
        isTest: 'false',
        goformId,
        ...params,
      });

      const res = await fetch(`${this.routerUrl}/reqproc/proc_post`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Referer: `${this.routerUrl}/index.html`,
          ...(this.sessionCookie ? {Cookie: this.sessionCookie} : {}),
        },
        body: body.toString(),
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        throw new Error(`Router command returned HTTP ${res.status}`);
      }
      return {ok: true};
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Command failed';
      return {ok: false, error: msg};
    }
  }
}
