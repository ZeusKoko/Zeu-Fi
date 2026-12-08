import {Injectable, PLATFORM_ID, computed, inject, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {
  BatteryStatus,
  ConnectedDevice,
  DEFAULT_BATTERY_STATUS,
  DEFAULT_ROUTER_SETTINGS,
  DEFAULT_SIGNAL_METRICS,
  DevicePriority,
  PLAN_CAP_MBPS,
  RouterSettings,
  RouterTab,
  SEED_DEVICES,
  SEED_SPEED_SAMPLES,
  SEED_SPEED_TESTS,
  SignalMetrics,
  SpeedSample,
  SpeedTestResult,
  buildNextSpeedSample,
  calculateTotalThroughput,
  clamp,
  computeSignalQuality,
  estimateBatteryRuntimeMinutes,
  formatDurationMinutes,
  isDeviceOnlineUnderSettings,
  round1,
} from '../logic/router-engine';
import type {
  RouterProbeReport,
  ZltTelemetryDiagnostics,
  ZltTelemetrySnapshot,
} from '../../server/zlt-bridge';

const STORAGE_KEY = 'airtel_5g_router_state_v1';

interface PersistedState {
  settings: RouterSettings;
  devices: ConnectedDevice[];
  battery: BatteryStatus;
  speedTests: SpeedTestResult[];
  bridgeRouterUrl?: string;
}

export type SpeedTestPhase = 'idle' | 'ping' | 'download' | 'upload' | 'complete';

@Injectable({
  providedIn: 'root',
})
export class RouterState {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly activeTab = signal<RouterTab>('overview');
  readonly settings = signal<RouterSettings>({...DEFAULT_ROUTER_SETTINGS});
  readonly devices = signal<ConnectedDevice[]>(SEED_DEVICES.map((d) => ({...d})));
  readonly battery = signal<BatteryStatus>({...DEFAULT_BATTERY_STATUS});
  readonly signalMetrics = signal<SignalMetrics>({...DEFAULT_SIGNAL_METRICS});
  readonly speedSamples = signal<SpeedSample[]>([...SEED_SPEED_SAMPLES]);
  readonly speedTests = signal<SpeedTestResult[]>([...SEED_SPEED_TESTS]);

  readonly telemetryPaused = signal<boolean>(false);
  readonly isRebooting = signal<boolean>(false);
  readonly rebootProgress = signal<number>(0);

  readonly speedTestPhase = signal<SpeedTestPhase>('idle');
  readonly speedTestProgress = signal<number>(0);
  readonly speedTestLiveDownload = signal<number>(0);
  readonly speedTestLiveUpload = signal<number>(0);
  readonly speedTestLivePing = signal<number>(20);

  // ZLT X17U Live Bridge State
  readonly bridgeConnected = signal<boolean>(false);
  readonly bridgeConnecting = signal<boolean>(false);
  readonly bridgeProbing = signal<boolean>(false);
  readonly bridgeRouterUrl = signal<string>('http://192.168.1.1');
  readonly bridgeError = signal<string | null>(null);
  readonly bridgeWarning = signal<string | null>(null);
  readonly bridgeProbeReport = signal<RouterProbeReport | null>(null);
  readonly bridgeDiagnostics = signal<ZltTelemetryDiagnostics | null>(null);
  readonly bridgeLiveDownloadMbps = signal<number | null>(null);
  readonly bridgeLiveUploadMbps = signal<number | null>(null);

  readonly toastMessage = signal<string | null>(null);

  readonly throughput = computed(() => {
    const liveDown = this.bridgeLiveDownloadMbps();
    const liveUp = this.bridgeLiveUploadMbps();
    if (this.bridgeConnected() && liveDown !== null && liveUp !== null) {
      return {
        downloadMbps: liveDown,
        uploadMbps: liveUp,
        activeCount: this.activeDevices().length,
        capMbps: this.settings().dataSaverEnabled ? 10.0 : PLAN_CAP_MBPS,
      };
    }
    return calculateTotalThroughput(this.devices(), this.settings());
  });

  readonly activeDevices = computed(() =>
    this.devices().filter((d) => isDeviceOnlineUnderSettings(d, this.settings()))
  );

  readonly blockedDevicesCount = computed(
    () => this.devices().filter((d) => d.blocked).length
  );

  readonly currentPingMs = computed(() => {
    const samples = this.speedSamples();
    return samples.length > 0 ? samples[samples.length - 1].pingMs : 21;
  });

  readonly batteryRuntimeMinutes = computed(() =>
    estimateBatteryRuntimeMinutes(
      this.battery(),
      this.activeDevices().length,
      this.settings()
    )
  );

  readonly batteryRuntimeLabel = computed(() =>
    formatDurationMinutes(this.batteryRuntimeMinutes())
  );

  readonly signalQuality = computed(() => {
    const m = this.signalMetrics();
    return computeSignalQuality(m.rsrpDbm, m.sinrDb);
  });

  readonly displayedDownloadMbps = computed(() => {
    const phase = this.speedTestPhase();
    if (phase === 'download' || phase === 'upload') {
      return this.speedTestLiveDownload();
    }
    return this.throughput().downloadMbps;
  });

  readonly displayedUploadMbps = computed(() => {
    const phase = this.speedTestPhase();
    if (phase === 'upload') {
      return this.speedTestLiveUpload();
    }
    return this.throughput().uploadMbps;
  });

  private tickCounter = 12;
  private telemetryTimer: ReturnType<typeof setInterval> | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    if (this.isBrowser) {
      this.restoreFromStorage();
      void this.checkBridgeStatus();
      this.startTelemetryLoop();
    }
  }

  setTab(tab: RouterTab): void {
    this.activeTab.set(tab);
  }

  showToast(message: string): void {
    this.toastMessage.set(message);
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }
    if (this.isBrowser) {
      this.toastTimer = setTimeout(() => {
        this.toastMessage.set(null);
      }, 3400);
    }
  }

  dismissToast(): void {
    this.toastMessage.set(null);
  }

  async checkBridgeStatus(): Promise<void> {
    if (!this.isBrowser) return;
    try {
      const res = await fetch('/api/zlt/status');
      if (!res.ok) return;
      const data = (await res.json()) as {
        connected?: boolean;
        routerUrl?: string | null;
        lastError?: string | null;
      };
      this.bridgeConnected.set(Boolean(data.connected));
      if (data.routerUrl) {
        this.bridgeRouterUrl.set(data.routerUrl);
      }
      if (data.connected) {
        await this.pollZltTelemetry();
      }
    } catch {
      // Bridge status check optional when SSR/static
    }
  }

  async probeZltRouter(routerUrl: string): Promise<void> {
    if (!this.isBrowser) return;
    this.bridgeProbing.set(true);
    this.bridgeError.set(null);
    this.bridgeRouterUrl.set(routerUrl);
    this.persistToStorage();

    try {
      const res = await fetch('/api/zlt/probe', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({routerUrl}),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        report?: RouterProbeReport;
      };
      if (!res.ok || !data.ok || !data.report) {
        this.bridgeError.set(data.error ?? 'Probe failed.');
        this.bridgeProbeReport.set(null);
        return;
      }
      this.bridgeProbeReport.set(data.report);
      this.showToast(
        data.report.detectedVariant
          ? `Detected ${data.report.detectedVariant} API on router`
          : 'Router scan complete — see endpoint status below'
      );
    } catch {
      this.bridgeError.set('Unable to run router API scan.');
    } finally {
      this.bridgeProbing.set(false);
    }
  }

  async connectZltBridge(routerUrl: string, password: string, sessionId = ''): Promise<boolean> {
    if (!this.isBrowser) return false;
    this.bridgeConnecting.set(true);
    this.bridgeError.set(null);
    this.bridgeRouterUrl.set(routerUrl);
    this.persistToStorage();

    try {
      const res = await fetch('/api/zlt/connect', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({routerUrl, password, sessionId}),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        connected?: boolean;
        error?: string;
        report?: RouterProbeReport;
        routerUrl?: string;
      };

      if (data.report) {
        this.bridgeProbeReport.set(data.report);
      }

      if (!res.ok || !data.ok) {
        this.bridgeConnected.set(false);
        this.bridgeError.set(data.error ?? 'Failed to connect to ZLT X17U router.');
        this.showToast('Router connection check failed — see details');
        return false;
      }

      this.bridgeConnected.set(true);
      this.bridgeError.set(null);
      await this.pollZltTelemetry();
      this.showToast('Connected to live ZLT X17U router');
      return true;
    } catch {
      this.bridgeConnected.set(false);
      this.bridgeError.set('Bridge API request failed.');
      return false;
    } finally {
      this.bridgeConnecting.set(false);
    }
  }

  async disconnectZltBridge(): Promise<void> {
    if (!this.isBrowser) return;
    try {
      await fetch('/api/zlt/disconnect', {method: 'POST'});
    } catch {
      // Ignore network errors on disconnect
    }
    this.bridgeConnected.set(false);
    this.bridgeLiveDownloadMbps.set(null);
    this.bridgeLiveUploadMbps.set(null);
    this.bridgeError.set(null);
    this.bridgeWarning.set(null);
    this.bridgeDiagnostics.set(null);
    this.showToast('Switched back to Demo Simulation mode');
  }

  private async pollZltTelemetry(): Promise<void> {
    try {
      const res = await fetch('/api/zlt/telemetry');
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        connected?: boolean;
        error?: string;
        telemetry?: ZltTelemetrySnapshot;
      };
      if (!res.ok || !payload.ok || !payload.telemetry) {
        if (payload.connected === false && this.bridgeConnected()) {
          this.bridgeConnected.set(false);
          this.bridgeLiveDownloadMbps.set(null);
          this.bridgeLiveUploadMbps.set(null);
          this.bridgeDiagnostics.set(null);
          this.bridgeWarning.set(null);
          this.bridgeError.set(
            payload.error ?? 'Router session expired. Reconnect to resume live telemetry.'
          );
          this.showToast('Live router session expired — reconnect to resume');
        }
        return;
      }

      const t = payload.telemetry;
      this.bridgeDiagnostics.set(t.diagnostics ?? null);

      const anyLiveTelemetry =
        t.hasLiveTraffic || t.hasLiveSignal || t.hasLiveDevices || t.hasLiveBattery;
      if (!anyLiveTelemetry) {
        this.bridgeWarning.set(
          'Authenticated with ZLT X17U, but live speed/device/signal fields were not present in the queried endpoints yet. Check Live Poll Diagnostics below.'
        );
      } else {
        this.bridgeWarning.set(null);
      }

      if (t.hasLiveTraffic) {
        this.bridgeLiveDownloadMbps.set(t.downloadMbps);
        this.bridgeLiveUploadMbps.set(t.uploadMbps);
      } else {
        this.bridgeLiveDownloadMbps.set(null);
        this.bridgeLiveUploadMbps.set(null);
      }

      this.signalMetrics.update((m) => ({
        ...m,
        routerModel: t.model,
        softwareVersion: t.softwareVersion,
        rsrpDbm: t.hasLiveSignal ? t.rsrpDbm : m.rsrpDbm,
        sinrDb: t.hasLiveSignal ? t.sinrDb : m.sinrDb,
        rsrqDb: t.hasLiveSignal ? t.rsrqDb : m.rsrqDb,
        nrBand: t.hasLiveSignal ? t.nrBand : m.nrBand,
        frequencyMhz: t.frequencyMhz ?? m.frequencyMhz,
        towerId: t.towerId ?? m.towerId,
        monthlyUsedGb: t.monthlyUsedGb > 0 ? t.monthlyUsedGb : m.monthlyUsedGb,
      }));

      this.settings.update((s) => ({
        ...s,
        ssid: t.ssid || s.ssid,
        wifiEnabled: t.wifiEnabled,
        mobileDataEnabled: t.mobileDataEnabled,
        networkMode: t.networkMode,
      }));

      if (t.hasLiveBattery && t.batteryPercent !== null) {
        this.battery.update((b) => ({
          ...b,
          levelPercent: t.batteryPercent ?? b.levelPercent,
          isCharging: t.batteryCharging ?? b.isCharging,
        }));
      }

      if (t.hasLiveDevices) {
        this.devices.set(t.devices);
      }
    } catch {
      // Ignore transient poll errors
    }
  }

  private async sendZltCommand(
    goformId: string,
    params: Record<string, string | number | boolean>
  ): Promise<void> {
    if (!this.isBrowser || !this.bridgeConnected()) return;
    try {
      await fetch('/api/zlt/command', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({goformId, params}),
      });
    } catch {
      // Ignore command transport errors
    }
  }

  toggleWifi(): void {
    const nextEnabled = !this.settings().wifiEnabled;
    this.settings.update((s) => ({...s, wifiEnabled: nextEnabled}));
    this.persistToStorage();
    void this.sendZltCommand('SET_RADIO_SWITCH', {RadioOff: nextEnabled ? '0' : '1'});
    this.showToast(nextEnabled ? 'Wi-Fi radios enabled' : 'Wi-Fi radios paused');
  }

  toggleMobileData(): void {
    const nextEnabled = !this.settings().mobileDataEnabled;
    this.settings.update((s) => ({...s, mobileDataEnabled: nextEnabled}));
    this.persistToStorage();
    void this.sendZltCommand('SET_MOBILE_DATA_SWITCH', {
      mobile_data_switch: nextEnabled ? '1' : '0',
    });
    this.showToast(
      nextEnabled ? '5G mobile data connected' : '5G mobile data disconnected'
    );
  }

  toggleBatterySaver(): void {
    this.settings.update((s) => ({
      ...s,
      batterySaverEnabled: !s.batterySaverEnabled,
    }));
    this.persistToStorage();
    this.showToast(
      this.settings().batterySaverEnabled
        ? 'Battery Saver enabled'
        : 'Battery Saver disabled'
    );
  }

  toggleDataSaver(): void {
    this.settings.update((s) => ({
      ...s,
      dataSaverEnabled: !s.dataSaverEnabled,
    }));
    this.persistToStorage();
    this.showToast(
      this.settings().dataSaverEnabled
        ? 'Bandwidth cap tuned to 10 Mbps'
        : 'Full 15 Mbps plan cap restored'
    );
  }

  toggleChargingSimulation(): void {
    this.battery.update((b) => ({
      ...b,
      isCharging: !b.isCharging,
      temperatureC: !b.isCharging ? 33.4 : 30.8,
    }));
    this.persistToStorage();
    this.showToast(
      this.battery().isCharging ? 'AC power connected' : 'Switched to battery power'
    );
  }

  toggleTelemetryPause(): void {
    this.telemetryPaused.update((p) => !p);
  }

  setDeviceBlocked(deviceId: string, blocked: boolean): void {
    let targetName = '';
    let targetMac = '';
    this.devices.update((list) =>
      list.map((d) => {
        if (d.id === deviceId) {
          targetName = d.name;
          targetMac = d.macAddress;
          return {...d, blocked};
        }
        return d;
      })
    );
    this.persistToStorage();
    if (targetMac) {
      void this.sendZltCommand('SET_MAC_FILTER', {
        mac_addr: targetMac,
        action: blocked ? 'block' : 'unblock',
      });
    }
    if (targetName) {
      this.showToast(blocked ? `Blocked ${targetName}` : `Unblocked ${targetName}`);
    }
  }

  setDevicePriority(deviceId: string, priority: DevicePriority): void {
    let targetName = '';
    this.devices.update((list) =>
      list.map((d) => {
        if (d.id === deviceId) {
          targetName = d.name;
          return {...d, priority};
        }
        return d;
      })
    );
    this.persistToStorage();
    if (targetName) {
      const label =
        priority === 'high'
          ? 'High Priority'
          : priority === 'limit3'
          ? '3 Mbps Limit'
          : 'Auto';
      this.showToast(`${targetName} set to ${label}`);
    }
  }

  renameDevice(deviceId: string, name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    this.devices.update((list) =>
      list.map((d) => (d.id === deviceId ? {...d, name: trimmed} : d))
    );
    this.persistToStorage();
    this.showToast(`Renamed device to ${trimmed}`);
  }

  saveSettings(next: RouterSettings): void {
    this.settings.set({...next});
    this.persistToStorage();
    void this.sendZltCommand('SET_WIFI_INFO', {
      SSID1: next.ssid,
      security_mode: next.securityMode,
      passphrase: next.wifiPassword,
      RadioOff: next.wifiEnabled ? '0' : '1',
    });
    this.showToast('Router settings saved');
  }

  resetFactoryDefaults(): void {
    this.settings.set({...DEFAULT_ROUTER_SETTINGS});
    this.devices.set(SEED_DEVICES.map((d) => ({...d})));
    this.battery.set({...DEFAULT_BATTERY_STATUS});
    this.speedTests.set([...SEED_SPEED_TESTS]);
    this.speedSamples.set([...SEED_SPEED_SAMPLES]);
    this.persistToStorage();
    this.showToast('Restored factory router defaults');
  }

  async runSpeedTest(): Promise<void> {
    if (!this.isBrowser) return;
    if (
      this.speedTestPhase() !== 'idle' &&
      this.speedTestPhase() !== 'complete'
    ) {
      return;
    }

    if (!this.settings().mobileDataEnabled || !this.settings().wifiEnabled) {
      this.showToast('Enable Wi-Fi and 5G data before running a speed test');
      return;
    }

    this.speedTestPhase.set('ping');
    this.speedTestProgress.set(8);
    this.speedTestLiveDownload.set(0);
    this.speedTestLiveUpload.set(0);

    try {
      // Phase 1: Real HTTP Ping & Jitter measurement (4 round trips)
      const pings: number[] = [];
      for (let i = 0; i < 4; i++) {
        const t0 = performance.now();
        await fetch(`/api/speedtest/ping?i=${i}&t=${Date.now()}`, {cache: 'no-store'});
        pings.push(Math.max(1, Math.round(performance.now() - t0)));
        this.speedTestProgress.set(8 + (i + 1) * 5);
      }
      const sortedPings = [...pings].sort((a, b) => a - b);
      const pingMs = sortedPings[Math.floor(sortedPings.length / 2)] ?? 18;
      const jitterMs = Math.max(
        1,
        Math.round(Math.max(...pings) - Math.min(...pings))
      );
      this.speedTestLivePing.set(pingMs);

      // Phase 2: Real Streaming Download Measurement
      this.speedTestPhase.set('download');
      const dlStart = performance.now();
      const dlRes = await fetch(`/api/speedtest/download?kb=1536&t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!dlRes.ok) throw new Error('Download endpoint error');

      let totalBytes = 0;
      const reader = dlRes.body?.getReader();
      if (reader) {
        const expectedBytes = 1536 * 1024;
        while (true) {
          const {done, value} = await reader.read();
          if (done) break;
          totalBytes += value.byteLength;
          const elapsedSec = Math.max(0.02, (performance.now() - dlStart) / 1000);
          const instantMbps = round1((totalBytes * 8) / elapsedSec / 1_000_000);
          this.speedTestLiveDownload.set(instantMbps);
          const pct = Math.min(1, totalBytes / expectedBytes);
          this.speedTestProgress.set(28 + Math.round(pct * 36));
        }
      } else {
        const buf = await dlRes.arrayBuffer();
        totalBytes = buf.byteLength;
      }

      const dlDurationSec = Math.max(0.02, (performance.now() - dlStart) / 1000);
      const measuredDownloadMbps = round1(
        (totalBytes * 8) / dlDurationSec / 1_000_000
      );
      this.speedTestLiveDownload.set(measuredDownloadMbps);
      this.speedTestProgress.set(66);

      // Phase 3: Real Upload Measurement (512 KB payload)
      this.speedTestPhase.set('upload');
      const uploadPayload = new Uint8Array(512 * 1024);
      const ulStart = performance.now();
      const ulRes = await fetch(`/api/speedtest/upload?t=${Date.now()}`, {
        method: 'POST',
        headers: {'Content-Type': 'application/octet-stream'},
        body: uploadPayload,
      });
      if (!ulRes.ok) throw new Error('Upload endpoint error');
      const ulDurationSec = Math.max(0.02, (performance.now() - ulStart) / 1000);
      const measuredUploadMbps = round1(
        (uploadPayload.byteLength * 8) / ulDurationSec / 1_000_000
      );
      this.speedTestLiveUpload.set(measuredUploadMbps);
      this.speedTestProgress.set(100);
      this.speedTestPhase.set('complete');

      const result: SpeedTestResult = {
        id: `st-${Date.now()}`,
        timestamp: 'Just now',
        downloadMbps: measuredDownloadMbps,
        uploadMbps: measuredUploadMbps,
        pingMs,
        jitterMs,
        serverName: 'Live HTTP Test · Active Link',
      };
      this.speedTests.update((list) => [result, ...list].slice(0, 8));
      this.persistToStorage();
      this.showToast(
        `Live speed test: ${measuredDownloadMbps.toFixed(1)} Mbps down · ${pingMs} ms ping`
      );
    } catch {
      this.speedTestPhase.set('idle');
      this.speedTestProgress.set(0);
      this.showToast('Speed test interrupted — check server connection');
    }
  }

  rebootRouter(): void {
    if (!this.isBrowser || this.isRebooting()) return;
    this.isRebooting.set(true);
    this.rebootProgress.set(10);
    void this.sendZltCommand('REBOOT_DEVICE', {});

    let step = 0;
    const timer = setInterval(() => {
      step++;
      this.rebootProgress.set(Math.min(100, step * 18));
      if (step >= 6) {
        clearInterval(timer);
        this.isRebooting.set(false);
        this.rebootProgress.set(0);
        this.showToast('ZLT X17U router rebooted and reconnected');
      }
    }, 420);
  }

  private startTelemetryLoop(): void {
    if (this.telemetryTimer) return;
    this.telemetryTimer = setInterval(() => {
      if (this.telemetryPaused() || this.isRebooting()) return;

      if (this.bridgeConnected()) {
        void this.pollZltTelemetry();
      } else {
        const currentSettings = this.settings();
        if (currentSettings.wifiEnabled && currentSettings.mobileDataEnabled) {
          this.devices.update((list) =>
            list.map((d) => {
              if (d.blocked) return d;
              const online = isDeviceOnlineUnderSettings(d, currentSettings);
              if (!online) return d;

              const baseDown =
                d.category === 'laptop'
                  ? 5.2
                  : d.category === 'tv'
                  ? 4.7
                  : d.category === 'phone'
                  ? 2.1
                  : d.category === 'console'
                  ? 1.4
                  : d.category === 'tablet'
                  ? 0.8
                  : 0.1;

              const delta = (Math.random() - 0.5) * (baseDown * 0.28);
              const nextDown = round1(clamp(baseDown + delta, 0.1, 7.2));
              const nextUp = round1(
                clamp(d.uploadMbps + (Math.random() - 0.5) * 0.25, 0.1, 2.5)
              );
              return {
                ...d,
                downloadMbps: nextDown,
                uploadMbps: nextUp,
                sessionDataMb: Math.round(d.sessionDataMb + nextDown * 0.2),
              };
            })
          );
        }

        // Gentle RSRP/SINR micro-variation in demo mode
        this.signalMetrics.update((m) => ({
          ...m,
          rsrpDbm: Math.round(clamp(m.rsrpDbm + (Math.random() - 0.5) * 2, -92, -76)),
          sinrDb: Math.round(clamp(m.sinrDb + (Math.random() - 0.5) * 2, 16, 26)),
          monthlyUsedGb: round1(m.monthlyUsedGb + this.throughput().downloadMbps * 0.0002),
        }));

        if (this.tickCounter % 8 === 0) {
          this.battery.update((b) => {
            const limit = currentSettings.chargeLimitPercent;
            if (b.isCharging) {
              const next = Math.min(limit, b.levelPercent + 1);
              return {...b, levelPercent: next};
            } else {
              const drain = currentSettings.batterySaverEnabled ? 0.5 : 1;
              const next = Math.max(8, Math.round(b.levelPercent - drain));
              return {...b, levelPercent: next};
            }
          });
        }
      }

      const tp = this.throughput();
      const pingJitter =
        this.settings().networkMode === '4G LTE'
          ? Math.round(30 + Math.random() * 6)
          : Math.round(18 + Math.random() * 5);

      this.tickCounter++;
      const label = String(this.tickCounter).padStart(2, '0');
      this.speedSamples.update((prev) =>
        buildNextSpeedSample(
          prev,
          tp.downloadMbps,
          tp.uploadMbps,
          pingJitter,
          label,
          16
        )
      );
    }, 1500);
  }

  private restoreFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.settings) {
        this.settings.set({...DEFAULT_ROUTER_SETTINGS, ...parsed.settings});
      }
      if (Array.isArray(parsed.devices) && parsed.devices.length > 0) {
        this.devices.set(parsed.devices);
      }
      if (parsed.battery) {
        this.battery.set({...DEFAULT_BATTERY_STATUS, ...parsed.battery});
      }
      if (Array.isArray(parsed.speedTests) && parsed.speedTests.length > 0) {
        this.speedTests.set(parsed.speedTests);
      }
      if (parsed.bridgeRouterUrl) {
        this.bridgeRouterUrl.set(parsed.bridgeRouterUrl);
      }
    } catch {
      // Ignore corrupted local storage
    }
  }

  private persistToStorage(): void {
    if (!this.isBrowser) return;
    try {
      const payload: PersistedState = {
        settings: this.settings(),
        devices: this.devices(),
        battery: this.battery(),
        speedTests: this.speedTests(),
        bridgeRouterUrl: this.bridgeRouterUrl(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }
}
