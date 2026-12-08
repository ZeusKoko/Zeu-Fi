import {ChangeDetectionStrategy, Component, computed, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterState} from '../services/router-state';
import {BatteryWidget} from './battery-widget';

@Component({
  selector: 'app-battery-panel',
  imports: [MatIconModule, BatteryWidget],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div class="lg:col-span-5">
          <app-battery-widget />
        </div>

        <section
          aria-label="Power Consumption Breakdown"
          class="lg:col-span-7 nb-card p-6 flex flex-col justify-between"
        >
          <div>
            <p class="text-xs font-semibold text-[#57524A]">
              Live Subsystem Draw · {{ totalDrawMa() }} mA Total
            </p>
            <h2 class="text-xl font-extrabold tracking-tight text-[#1F1D1A] mt-1">
              Power &amp; Battery Diagnostics
            </h2>

            <div class="mt-5 space-y-4">
              @for (item of powerBreakdown(); track item.label) {
                <div>
                  <div class="flex items-center justify-between text-xs mb-1.5">
                    <span class="font-bold text-[#1F1D1A]">{{ item.label }}</span>
                    <span class="font-mono font-bold tabular-nums text-[#57524A]">
                      {{ item.ma }} mA ({{ item.percent }}%)
                    </span>
                  </div>
                  <div class="w-full h-3.5 rounded-md bg-[#FFFCE1] border-2 border-[#1F1D1A] overflow-hidden">
                    <div
                      class="h-full border-r-2 border-[#1F1D1A] transition-all duration-300"
                      [style.width.%]="item.percent"
                      [style.background-color]="item.color"
                    ></div>
                  </div>
                </div>
              }
            </div>
          </div>

          <div class="mt-6 pt-4 border-t-2 border-[#1F1D1A] grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <p class="text-xs font-semibold text-[#57524A]">Charge Cycles</p>
              <p class="text-base font-extrabold text-[#1F1D1A] font-mono tabular-nums mt-0.5">
                {{ state.battery().cycleCount }}
              </p>
            </div>
            <div>
              <p class="text-xs font-semibold text-[#57524A]">Protection Limit</p>
              <p class="text-base font-extrabold text-[#1F1D1A] font-mono tabular-nums mt-0.5">
                {{ state.settings().chargeLimitPercent }}%
              </p>
            </div>
            <div>
              <p class="text-xs font-semibold text-[#57524A]">Active Clients</p>
              <p class="text-base font-extrabold text-[#1F1D1A] font-mono tabular-nums mt-0.5">
                {{ state.activeDevices().length }} connected
              </p>
            </div>
          </div>
        </section>
      </div>

      <!-- Charge Protection Quick Selector -->
      <section
        aria-label="Battery Charge Protection"
        class="nb-card p-6"
      >
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="text-xs font-semibold text-[#57524A]">Longevity Settings</p>
            <h3 class="text-lg font-extrabold tracking-tight text-[#1F1D1A] mt-0.5">
              Maximum Charge Threshold
            </h3>
            <p class="text-xs font-medium text-[#57524A] mt-1">
              Stopping charge below 100% reduces Li-Po cell wear when the router stays plugged into AC power.
            </p>
          </div>

          <div class="flex items-center gap-1.5 p-1 rounded-xl bg-[#FFFCE1] border-2 border-[#1F1D1A]">
            @for (limit of [80, 90, 100]; track limit) {
              <button
                type="button"
                (click)="setChargeLimit(limit)"
                class="px-4 py-2 rounded-lg text-xs font-bold font-mono tabular-nums transition-colors cursor-pointer"
                [class.bg-[#FFBE91]]="state.settings().chargeLimitPercent === limit"
                [class.border]="state.settings().chargeLimitPercent === limit"
                [class.border-[#1F1D1A]]="state.settings().chargeLimitPercent === limit"
                [class.text-[#1F1D1A]]="true"
                [class.hover:bg-[#FFDDB0]]="state.settings().chargeLimitPercent !== limit"
              >
                {{ limit }}%
              </button>
            }
          </div>
        </div>
      </section>
    </div>
  `,
})
export class BatteryPanel {
  readonly state = inject(RouterState);

  readonly powerBreakdown = computed(() => {
    const s = this.state.settings();
    const saverMult = s.batterySaverEnabled ? 0.76 : 1;

    const socMa = Math.round(260 * saverMult);
    const modemMa = s.mobileDataEnabled
      ? Math.round((s.networkMode === '4G LTE' ? 120 : 195) * saverMult)
      : 0;
    const wifiMa = s.wifiEnabled
      ? Math.round((s.wifiBandMode === 'Dual-Band' ? 160 : 105) * saverMult)
      : 0;
    const clientsMa = Math.round(this.state.activeDevices().length * 22 * saverMult);

    const total = Math.max(1, socMa + modemMa + wifiMa + clientsMa);

    return [
      {
        label: `Cellular Modem (${s.mobileDataEnabled ? s.networkMode : 'Off'})`,
        ma: modemMa,
        percent: Math.round((modemMa / total) * 100),
        color: '#FFBE91',
      },
      {
        label: `Wi-Fi Radios (${s.wifiEnabled ? s.wifiBandMode : 'Off'})`,
        ma: wifiMa,
        percent: Math.round((wifiMa / total) * 100),
        color: '#CFEBFF',
      },
      {
        label: 'Router SoC & Telemetry',
        ma: socMa,
        percent: Math.round((socMa / total) * 100),
        color: '#FFDDB0',
      },
      {
        label: `Active Client Overhead (${this.state.activeDevices().length} devices)`,
        ma: clientsMa,
        percent: Math.round((clientsMa / total) * 100),
        color: '#A5D4F7',
      },
    ];
  });

  readonly totalDrawMa = computed(() =>
    this.powerBreakdown().reduce((sum, item) => sum + item.ma, 0)
  );

  setChargeLimit(limit: number): void {
    this.state.saveSettings({
      ...this.state.settings(),
      chargeLimitPercent: limit,
    });
  }
}
