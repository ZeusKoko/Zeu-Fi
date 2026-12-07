import {ChangeDetectionStrategy, Component, computed, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterState} from '../services/router-state';

@Component({
  selector: 'app-battery-widget',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      aria-label="Router Battery Status"
      class="bg-[#FFFDF5] border border-[#E6DEC6] rounded-2xl p-6 flex flex-col justify-between h-full"
    >
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-xs font-medium text-[#57524A]">
            Power & Backup · {{ state.battery().capacityMah }} mAh Li-Po
          </p>
          <h2 class="text-xl font-semibold text-[#1F1D1A] mt-1">
            Battery Status
          </h2>
        </div>

        <button
          type="button"
          (click)="state.toggleChargingSimulation()"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E6DEC6] bg-[#FFDDB0]/55 hover:bg-[#FFDDB0] text-xs font-medium text-[#1F1D1A] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          title="Toggle AC Adapter / Battery Mode"
        >
          <mat-icon class="!text-[16px] !w-[16px] !h-[16px] leading-none">
            {{ state.battery().isCharging ? 'power' : 'battery_std' }}
          </mat-icon>
          <span>{{ state.battery().isCharging ? 'AC Connected' : 'On Battery' }}</span>
        </button>
      </div>

      <!-- Visual Animated Battery Meter -->
      <div class="my-5">
        <div class="flex items-baseline justify-between mb-2">
          <div class="flex items-baseline gap-2">
            <span
              data-testid="battery-level-percent"
              class="text-4xl font-bold text-[#1F1D1A] font-mono tabular-nums"
            >
              {{ state.battery().levelPercent }}%
            </span>
            <span class="text-xs font-medium text-[#57524A]">
              {{ statusDescription() }}
            </span>
          </div>
          <span class="text-xs font-mono tabular-nums text-[#57524A]">
            Cap {{ state.settings().chargeLimitPercent }}%
          </span>
        </div>

        <div class="flex items-center gap-1.5">
          <div
            class="relative flex-1 h-11 rounded-xl border-2 border-[#1F1D1A] p-1 bg-[#FFFCE1] overflow-hidden"
            role="progressbar"
            [attr.aria-valuenow]="state.battery().levelPercent"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="Router battery charge level"
          >
            <div
              class="relative h-full rounded-lg transition-all duration-500 ease-out overflow-hidden"
              [style.width.%]="state.battery().levelPercent"
              [style.background-color]="batteryFillColor()"
            >
              @if (state.battery().isCharging) {
                <div
                  class="absolute inset-0 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-battery-shimmer"
                ></div>
              }
            </div>
          </div>
          <div class="w-1.5 h-5 rounded-r-sm bg-[#1F1D1A]"></div>
        </div>
      </div>

      <!-- Battery Telemetry Grid -->
      <div class="grid grid-cols-3 gap-3 py-3 border-y border-[#E6DEC6]">
        <div>
          <p class="text-xs text-[#57524A]">Est. Runtime</p>
          <p
            data-testid="battery-runtime"
            class="text-sm font-semibold text-[#1F1D1A] font-mono tabular-nums mt-0.5"
          >
            {{ state.batteryRuntimeLabel() }}
          </p>
        </div>
        <div>
          <p class="text-xs text-[#57524A]">Temperature</p>
          <p class="text-sm font-semibold text-[#1F1D1A] font-mono tabular-nums mt-0.5">
            {{ state.battery().temperatureC.toFixed(1) }} °C
          </p>
        </div>
        <div>
          <p class="text-xs text-[#57524A]">Health</p>
          <p class="text-sm font-semibold text-[#1F1D1A] font-mono tabular-nums mt-0.5">
            {{ state.battery().healthPercent }}%
          </p>
        </div>
      </div>

      <!-- Quick Battery Saver Toggle -->
      <div class="mt-4 flex items-center justify-between gap-3">
        <div>
          <p class="text-sm font-medium text-[#1F1D1A]">Battery Saver Mode</p>
          <p class="text-xs text-[#57524A]">
            Lowers radio TX power to extend backup runtime
          </p>
        </div>

        <button
          type="button"
          role="switch"
          [attr.aria-checked]="state.settings().batterySaverEnabled"
          aria-label="Toggle Battery Saver Mode"
          (click)="state.toggleBatterySaver()"
          class="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-[#1F1D1A]/20 transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F1D1A]"
          [class.bg-[#FFBE91]]="state.settings().batterySaverEnabled"
          [class.bg-[#E6DEC6]]="!state.settings().batterySaverEnabled"
        >
          <span
            class="inline-block h-5 w-5 transform rounded-full bg-[#1F1D1A] transition-transform duration-200"
            [class.translate-x-6]="state.settings().batterySaverEnabled"
            [class.translate-x-1]="!state.settings().batterySaverEnabled"
          ></span>
        </button>
      </div>
    </section>
  `,
})
export class BatteryWidget {
  readonly state = inject(RouterState);

  readonly batteryFillColor = computed(() => {
    const level = this.state.battery().levelPercent;
    if (level <= 20) return '#FF9E7D';
    if (this.state.battery().isCharging) return '#CFEBFF';
    return '#FFBE91';
  });

  readonly statusDescription = computed(() => {
    const b = this.state.battery();
    if (b.isCharging) {
      return b.levelPercent >= this.state.settings().chargeLimitPercent
        ? 'Charge limit reached'
        : 'Charging via USB-C PD';
    }
    return this.state.settings().batterySaverEnabled ? 'Eco discharging' : 'Discharging';
  });
}
