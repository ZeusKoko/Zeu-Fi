import {ChangeDetectionStrategy, Component, computed, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterState} from '../services/router-state';
import {SpeedGauge} from './speed-gauge';
import {ThroughputChart} from './throughput-chart';

@Component({
  selector: 'app-signal-panel',
  imports: [MatIconModule, SpeedGauge, ThroughputChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Top Row: Gauge + Live Chart -->
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div class="xl:col-span-5">
          <app-speed-gauge />
        </div>
        <div class="xl:col-span-7">
          <app-throughput-chart />
        </div>
      </div>

      <!-- 5G NR Radio Telemetry + Bandwidth Share -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section
          aria-label="5G NR Radio Telemetry"
          class="nb-card p-6"
        >
          <div class="flex items-start justify-between gap-4">
            <div>
              <p class="text-xs font-semibold text-[#57524A]">
                {{ state.signalMetrics().carrier }} · {{ state.signalMetrics().nrBand }}
              </p>
              <h2 class="text-xl font-extrabold tracking-tight text-[#1F1D1A] mt-1">
                5G Signal Diagnostics
              </h2>
            </div>

            <div class="flex items-end gap-1 h-8 px-3 py-1.5 rounded-xl bg-[#CFEBFF] border-2 border-[#1F1D1A]">
              @for (bar of [1, 2, 3, 4, 5]; track bar) {
                <span
                  class="w-1.5 rounded-xs transition-colors"
                  [style.height.px]="bar * 3 + 3"
                  [class.bg-[#1F1D1A]]="bar <= state.signalQuality().bars"
                  [class.bg-white]="bar > state.signalQuality().bars"
                ></span>
              }
              <span class="ml-1.5 text-xs font-extrabold text-[#1F1D1A]">
                {{ state.signalQuality().label }}
              </span>
            </div>
          </div>

          <div class="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t-2 border-[#1F1D1A]">
            <div>
              <p class="text-xs font-semibold text-[#57524A]">RSRP</p>
              <p class="text-lg font-extrabold text-[#1F1D1A] font-mono tabular-nums mt-0.5">
                {{ state.signalMetrics().rsrpDbm }} <span class="text-xs font-semibold text-[#57524A]">dBm</span>
              </p>
            </div>
            <div>
              <p class="text-xs font-semibold text-[#57524A]">SINR</p>
              <p class="text-lg font-extrabold text-[#1F1D1A] font-mono tabular-nums mt-0.5">
                {{ state.signalMetrics().sinrDb }} <span class="text-xs font-semibold text-[#57524A]">dB</span>
              </p>
            </div>
            <div>
              <p class="text-xs font-semibold text-[#57524A]">RSRQ</p>
              <p class="text-lg font-extrabold text-[#1F1D1A] font-mono tabular-nums mt-0.5">
                {{ state.signalMetrics().rsrqDb }} <span class="text-xs font-semibold text-[#57524A]">dB</span>
              </p>
            </div>
            <div>
              <p class="text-xs font-semibold text-[#57524A]">Frequency</p>
              <p class="text-lg font-extrabold text-[#1F1D1A] font-mono tabular-nums mt-0.5">
                {{ state.signalMetrics().frequencyMhz }} <span class="text-xs font-semibold text-[#57524A]">MHz</span>
              </p>
            </div>
          </div>

          <div class="mt-4 pt-4 border-t-2 border-[#1F1D1A] flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#57524A]">
            <span>
              Router:
              <strong class="font-mono font-bold text-[#1F1D1A]">
                {{ state.signalMetrics().routerModel }} · v{{ state.signalMetrics().softwareVersion }}
              </strong>
            </span>
            <span>
              WAN Link:
              <strong class="font-mono font-bold text-[#1F1D1A]">{{ state.signalMetrics().wanLinkMbps }} Mbps</strong>
              · Mode <strong class="text-[#1F1D1A]">{{ state.settings().networkMode }}</strong>
            </span>
          </div>
        </section>

        <!-- Bandwidth Allocation across 15 Mbps Plan -->
        <section
          aria-label="15 Mbps Bandwidth Allocation"
          class="nb-card p-6"
        >
          <p class="text-xs font-semibold text-[#57524A]">
            Active Clients · {{ state.throughput().capMbps.toFixed(0) }} Mbps Ceiling
          </p>
          <h2 class="text-xl font-extrabold tracking-tight text-[#1F1D1A] mt-1">
            Plan Capacity Share
          </h2>

          <div class="mt-5 space-y-3.5">
            @for (item of deviceShares(); track item.id) {
              <div>
                <div class="flex items-center justify-between text-xs mb-1">
                  <span class="font-bold text-[#1F1D1A] truncate pr-2">{{ item.name }}</span>
                  <span class="font-mono font-bold tabular-nums text-[#57524A] shrink-0">
                    {{ item.mbps.toFixed(1) }} Mbps ({{ item.percent }}%)
                  </span>
                </div>
                <div class="w-full h-3 rounded-md bg-[#FFFCE1] border-2 border-[#1F1D1A] overflow-hidden">
                  <div
                    class="h-full border-r-2 border-[#1F1D1A] transition-all duration-300"
                    [style.width.%]="item.percent"
                    [style.background-color]="item.color"
                  ></div>
                </div>
              </div>
            } @empty {
              <p class="text-sm font-medium text-[#57524A] py-4">
                No active devices are currently drawing bandwidth.
              </p>
            }
          </div>
        </section>
      </div>

      <!-- Recent Speed Tests Table -->
      <section
        aria-label="Speed Test History"
        class="nb-card p-6"
      >
        <div class="flex items-center justify-between gap-4">
          <div>
            <p class="text-xs font-semibold text-[#57524A]">Historical Benchmarks</p>
            <h2 class="text-xl font-extrabold tracking-tight text-[#1F1D1A] mt-1">Speed Test Log</h2>
          </div>
          <button
            type="button"
            (click)="state.runSpeedTest()"
            class="nb-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFBE91] hover:bg-[#FFDDB0] text-[#1F1D1A] text-xs font-bold cursor-pointer"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">speed</mat-icon>
            <span>New Speed Test</span>
          </button>
        </div>

        <div class="mt-4 overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b-2 border-[#1F1D1A] text-xs font-bold text-[#1F1D1A]">
                <th class="py-2.5 pr-4">Run Time</th>
                <th class="py-2.5 pr-4">Server</th>
                <th class="py-2.5 pr-4 text-right">Download</th>
                <th class="py-2.5 pr-4 text-right">Upload</th>
                <th class="py-2.5 pr-4 text-right">Ping</th>
                <th class="py-2.5 text-right">Jitter</th>
              </tr>
            </thead>
            <tbody class="divide-y-2 divide-[#1F1D1A]/15 text-sm">
              @for (test of state.speedTests(); track test.id) {
                <tr class="hover:bg-[#FFDDB0]/40 transition-colors">
                  <td class="py-3 pr-4 font-bold text-[#1F1D1A]">{{ test.timestamp }}</td>
                  <td class="py-3 pr-4 font-medium text-[#57524A]">{{ test.serverName }}</td>
                  <td class="py-3 pr-4 text-right font-mono tabular-nums font-extrabold text-[#1F1D1A]">
                    {{ test.downloadMbps.toFixed(1) }} Mbps
                  </td>
                  <td class="py-3 pr-4 text-right font-mono tabular-nums font-semibold text-[#1F1D1A]">
                    {{ test.uploadMbps.toFixed(1) }} Mbps
                  </td>
                  <td class="py-3 pr-4 text-right font-mono tabular-nums font-medium text-[#57524A]">
                    {{ test.pingMs }} ms
                  </td>
                  <td class="py-3 text-right font-mono tabular-nums font-medium text-[#57524A]">
                    {{ test.jitterMs }} ms
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
})
export class SignalPanel {
  readonly state = inject(RouterState);

  readonly deviceShares = computed(() => {
    const cap = Math.max(1, this.state.throughput().capMbps);
    const palette = ['#FFBE91', '#CFEBFF', '#FFDDB0', '#9ACCF5', '#F3A673'];
    return this.state
      .activeDevices()
      .slice(0, 5)
      .map((d, i) => {
        const mbps = d.priority === 'limit3' ? Math.min(d.downloadMbps, 3.0) : d.downloadMbps;
        const percent = Math.min(100, Math.round((mbps / cap) * 100));
        return {
          id: d.id,
          name: d.name,
          mbps,
          percent,
          color: palette[i % palette.length],
        };
      });
  });
}
