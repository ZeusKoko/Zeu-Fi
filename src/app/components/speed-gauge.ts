import {ChangeDetectionStrategy, Component, computed, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterState} from '../services/router-state';
import {clamp} from '../logic/router-engine';

@Component({
  selector: 'app-speed-gauge',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      aria-label="Current Speed and Plan Throughput"
      class="nb-card p-6 flex flex-col justify-between h-full"
    >
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="text-xs font-semibold text-[#57524A] whitespace-nowrap">
            Unlimited 5G · 15 Mbps Plan
          </p>
          <h2 class="text-xl font-extrabold tracking-tight text-[#1F1D1A] mt-1">
            Current Speed
          </h2>
        </div>

        <button
          type="button"
          (click)="state.runSpeedTest()"
          [disabled]="isTesting()"
          class="nb-btn inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F1D1A] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          [class.bg-[#FFBE91]]="!isTesting()"
          [class.text-[#1F1D1A]]="true"
          [class.bg-[#FFDDB0]]="isTesting()"
        >
          <mat-icon class="!text-[18px] !w-[18px] !h-[18px] leading-none">
            {{ isTesting() ? 'sync' : 'speed' }}
          </mat-icon>
          <span>{{ testButtonLabel() }}</span>
        </button>
      </div>

      <!-- Animated SVG Semi-Circular Neo-Brutalist Gauge -->
      <div class="relative flex flex-col items-center justify-center my-4">
        <svg
          viewBox="0 0 280 165"
          class="w-full max-w-[300px] overflow-visible"
          role="img"
          [attr.aria-label]="'Download speed ' + state.displayedDownloadMbps() + ' Mbps out of ' + state.throughput().capMbps + ' Mbps plan limit'"
        >
          <defs>
            <linearGradient id="speedArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#CFEBFF" />
              <stop offset="52%" stop-color="#FFDDB0" />
              <stop offset="100%" stop-color="#FFBE91" />
            </linearGradient>
          </defs>

          <!-- Outer Bold Charcoal Frame -->
          <path
            d="M 30 140 A 110 110 0 0 1 250 140"
            fill="none"
            stroke="#1F1D1A"
            stroke-width="24"
            stroke-linecap="round"
          />

          <!-- Background Track Arc -->
          <path
            d="M 30 140 A 110 110 0 0 1 250 140"
            fill="none"
            stroke="#FFFCE1"
            stroke-width="18"
            stroke-linecap="round"
          />

          <!-- Active Progress Arc -->
          <path
            d="M 30 140 A 110 110 0 0 1 250 140"
            fill="none"
            stroke="url(#speedArcGrad)"
            stroke-width="18"
            stroke-linecap="round"
            [attr.stroke-dasharray]="arcCircumference"
            [attr.stroke-dashoffset]="arcOffset()"
            class="transition-[stroke-dashoffset] duration-500 ease-out"
          />

          <!-- Scale Labels (0, 5, 10, 15 Mbps) -->
          <text x="24" y="160" class="fill-[#1F1D1A] text-[11px] font-mono font-bold" text-anchor="middle">0</text>
          <text x="64" y="60" class="fill-[#1F1D1A] text-[11px] font-mono font-bold" text-anchor="middle">5</text>
          <text x="216" y="60" class="fill-[#1F1D1A] text-[11px] font-mono font-bold" text-anchor="middle">10</text>
          <text x="256" y="160" class="fill-[#1F1D1A] text-[11px] font-mono font-bold" text-anchor="middle">15</text>

          <!-- Needle Indicator -->
          <g
            [style.transform]="'rotate(' + needleAngleDeg() + 'deg)'"
            style="transform-origin: 140px 140px"
            class="transition-transform duration-500 ease-out"
          >
            <line
              x1="140"
              y1="140"
              x2="140"
              y2="52"
              stroke="#1F1D1A"
              stroke-width="3.5"
              stroke-linecap="round"
            />
            <circle cx="140" cy="140" r="8" fill="#1F1D1A" />
            <circle cx="140" cy="140" r="3" fill="#FFBE91" />
          </g>
        </svg>

        <div class="text-center -mt-3">
          <div class="flex items-baseline justify-center gap-1.5">
            <span
              data-testid="live-download-mbps"
              class="text-4xl font-extrabold tracking-tight text-[#1F1D1A] font-mono tabular-nums"
            >
              {{ state.displayedDownloadMbps().toFixed(1) }}
            </span>
            <span class="text-sm font-bold text-[#57524A]">Mbps</span>
          </div>
          <p class="text-xs font-semibold text-[#57524A] mt-1 tabular-nums">
            {{ utilizationPercent() }}% of {{ state.throughput().capMbps.toFixed(0) }} Mbps plan ceiling
            @if (state.settings().dataSaverEnabled) {
              <span>· Data Saver Cap</span>
            }
          </p>
        </div>
      </div>

      <!-- Speed Test Progress Bar (active during test) -->
      @if (state.speedTestPhase() !== 'idle') {
        <div class="mb-4 px-3.5 py-2.5 rounded-xl bg-[#CFEBFF] border-2 border-[#1F1D1A]">
          <div class="flex items-center justify-between text-xs font-bold text-[#1F1D1A] mb-1.5">
            <span>{{ phaseDescription() }}</span>
            <span class="font-mono tabular-nums">{{ state.speedTestProgress() }}%</span>
          </div>
          <div class="w-full h-2.5 bg-[#FFFCE1] border-2 border-[#1F1D1A] rounded-md overflow-hidden">
            <div
              class="h-full bg-[#FFBE91] transition-all duration-200"
              [style.width.%]="state.speedTestProgress()"
            ></div>
          </div>
        </div>
      }

      <!-- Bottom Telemetry Row -->
      <div class="grid grid-cols-3 gap-3 pt-4 border-t-2 border-[#1F1D1A]">
        <div>
          <p class="text-xs font-semibold text-[#57524A]">Upload</p>
          <p class="text-base font-extrabold text-[#1F1D1A] font-mono tabular-nums mt-0.5">
            {{ state.displayedUploadMbps().toFixed(1) }} <span class="text-xs font-semibold text-[#57524A]">Mbps</span>
          </p>
        </div>
        <div>
          <p class="text-xs font-semibold text-[#57524A]">Ping</p>
          <p class="text-base font-extrabold text-[#1F1D1A] font-mono tabular-nums mt-0.5">
            {{ activePing() }} <span class="text-xs font-semibold text-[#57524A]">ms</span>
          </p>
        </div>
        <div>
          <p class="text-xs font-semibold text-[#57524A]">Plan Limit</p>
          <p class="text-base font-extrabold text-[#1F1D1A] font-mono tabular-nums mt-0.5">
            15.0 <span class="text-xs font-semibold text-[#57524A]">Mbps</span>
          </p>
        </div>
      </div>
    </section>
  `,
})
export class SpeedGauge {
  readonly state = inject(RouterState);

  // Semicircle radius 110 -> arc length = pi * 110 ≈ 345.58
  readonly arcCircumference = 345.58;

  readonly isTesting = computed(() => {
    const p = this.state.speedTestPhase();
    return p === 'ping' || p === 'download' || p === 'upload';
  });

  readonly utilizationPercent = computed(() => {
    const cap = Math.max(1, this.state.throughput().capMbps);
    return Math.round(clamp((this.state.displayedDownloadMbps() / cap) * 100, 0, 100));
  });

  readonly arcOffset = computed(() => {
    const ratio = clamp(this.state.displayedDownloadMbps() / 15.0, 0, 1);
    return Math.round((this.arcCircumference * (1 - ratio)) * 100) / 100;
  });

  readonly needleAngleDeg = computed(() => {
    const ratio = clamp(this.state.displayedDownloadMbps() / 15.0, 0, 1);
    return Math.round((-90 + ratio * 180) * 10) / 10;
  });

  readonly activePing = computed(() => {
    const p = this.state.speedTestPhase();
    if (p === 'ping' || p === 'download' || p === 'upload') {
      return this.state.speedTestLivePing();
    }
    return this.state.currentPingMs();
  });

  readonly testButtonLabel = computed(() => {
    const p = this.state.speedTestPhase();
    if (p === 'ping') return 'Measuring Ping...';
    if (p === 'download') return 'Testing Download...';
    if (p === 'upload') return 'Testing Upload...';
    return 'Run Speed Test';
  });

  readonly phaseDescription = computed(() => {
    const p = this.state.speedTestPhase();
    if (p === 'ping') return 'Measuring live HTTP latency & jitter';
    if (p === 'download') return 'Streaming live download throughput test';
    if (p === 'upload') return 'Measuring live upload throughput test';
    if (p === 'complete') {
      return `Last HTTP test: ${this.state.speedTestLiveDownload().toFixed(1)} Mbps down · ${this.state.speedTestLiveUpload().toFixed(1)} Mbps up`;
    }
    return '';
  });
}
