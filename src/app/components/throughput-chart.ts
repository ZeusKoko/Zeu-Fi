import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterState} from '../services/router-state';
import {generateSvgChartPaths} from '../logic/router-engine';

@Component({
  selector: 'app-throughput-chart',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      aria-label="Real-time Bandwidth History"
      class="bg-[#FFFDF5] border border-[#E6DEC6] rounded-2xl p-6 flex flex-col justify-between h-full"
    >
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p class="text-xs font-medium text-[#57524A]">
            Bandwidth Timeline · 15 Mbps Plan Ceiling
          </p>
          <h2 class="text-xl font-semibold text-[#1F1D1A] mt-1">
            Live Traffic Monitor
          </h2>
        </div>

        <div class="flex items-center gap-3">
          <div class="flex items-center gap-4 text-xs text-[#57524A]">
            <span class="inline-flex items-center gap-1.5">
              <span class="w-3 h-1 rounded-full bg-[#1F1D1A]"></span>
              Download
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="w-3 h-1 rounded-full bg-[#FFBE91]"></span>
              Upload
            </span>
          </div>

          <button
            type="button"
            (click)="state.toggleTelemetryPause()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E6DEC6] bg-[#FFFCE1] hover:bg-[#FFDDB0]/50 text-xs font-medium text-[#1F1D1A] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px] leading-none">
              {{ state.telemetryPaused() ? 'play_arrow' : 'pause' }}
            </mat-icon>
            <span>{{ state.telemetryPaused() ? 'Resume' : 'Pause' }}</span>
          </button>
        </div>
      </div>

      <!-- Hover Readout Strip -->
      <div class="mt-4 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#CFEBFF]/35 border border-[#C5E2F8] text-xs">
        @if (hoveredSample(); as sample) {
          <span class="font-medium text-[#0C3B5E]">Sample #{{ sample.label }}</span>
          <div class="flex items-center gap-4 font-mono tabular-nums text-[#1F1D1A]">
            <span>Down: <strong>{{ sample.downloadMbps.toFixed(1) }} Mbps</strong></span>
            <span>Up: <strong>{{ sample.uploadMbps.toFixed(1) }} Mbps</strong></span>
            <span>Ping: <strong>{{ sample.pingMs }} ms</strong></span>
          </div>
        } @else {
          <span class="font-medium text-[#0C3B5E]">
            {{ state.telemetryPaused() ? 'Telemetry paused' : 'Streaming 1.5s samples' }}
          </span>
          <div class="flex items-center gap-4 font-mono tabular-nums text-[#1F1D1A]">
            <span>Peak: <strong>{{ peakDownload().toFixed(1) }} Mbps</strong></span>
            <span>Avg: <strong>{{ avgDownload().toFixed(1) }} Mbps</strong></span>
          </div>
        }
      </div>

      <!-- SVG Chart -->
      <div class="mt-4 relative w-full">
        <svg
          viewBox="0 0 560 200"
          class="w-full h-[200px] overflow-visible"
          role="img"
          aria-label="Live download and upload speed chart capped at 15 Mbps"
        >
          <defs>
            <linearGradient id="dlAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#CFEBFF" stop-opacity="0.75" />
              <stop offset="100%" stop-color="#CFEBFF" stop-opacity="0.05" />
            </linearGradient>
            <linearGradient id="ulAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#FFBE91" stop-opacity="0.45" />
              <stop offset="100%" stop-color="#FFBE91" stop-opacity="0.04" />
            </linearGradient>
          </defs>

          <!-- Horizontal Grid Lines (0, 5, 10, 15 Mbps) -->
          @for (tick of gridLines; track tick.mbps) {
            <line
              x1="34"
              [attr.y1]="tick.y"
              x2="552"
              [attr.y2]="tick.y"
              [attr.stroke]="tick.mbps === 15 ? '#D48A5A' : '#E6DEC6'"
              [attr.stroke-dasharray]="tick.mbps === 15 ? '5 4' : 'none'"
              stroke-width="1"
            />
            <text
              x="28"
              [attr.y]="tick.y + 3"
              text-anchor="end"
              class="fill-[#766F64] text-[10px] font-mono"
            >
              {{ tick.mbps }}
            </text>
          }

          <!-- Plan Cap Label -->
          <text
            x="550"
            y="12"
            text-anchor="end"
            class="fill-[#8F4A1E] text-[10px] font-medium"
          >
            15 Mbps Plan Cap
          </text>

          <!-- Download Area & Line -->
          <path [attr.d]="downloadPaths().areaPath" fill="url(#dlAreaGrad)" />
          <path
            [attr.d]="downloadPaths().linePath"
            fill="none"
            stroke="#1F1D1A"
            stroke-width="2.25"
            stroke-linecap="round"
          />

          <!-- Upload Area & Line -->
          <path [attr.d]="uploadPaths().areaPath" fill="url(#ulAreaGrad)" />
          <path
            [attr.d]="uploadPaths().linePath"
            fill="none"
            stroke="#E28447"
            stroke-width="2"
            stroke-linecap="round"
          />

          <!-- Interactive Sample Hit Targets -->
          @for (pt of downloadPaths().points; track $index) {
            <circle
              [attr.cx]="pt.x"
              [attr.cy]="pt.y"
              [attr.r]="hoveredIndex() === $index ? 5 : 3"
              [attr.fill]="hoveredIndex() === $index ? '#FFBE91' : '#1F1D1A'"
              stroke="#FFFDF5"
              stroke-width="1.5"
              class="transition-all duration-150 cursor-pointer"
              (mouseenter)="hoveredIndex.set($index)"
              (mouseleave)="hoveredIndex.set(null)"
            />
          }
        </svg>
      </div>

      <!-- Plan Allocation Strip -->
      <div class="mt-3 pt-4 border-t border-[#E6DEC6] flex flex-wrap items-center justify-between gap-4 text-xs text-[#57524A]">
        <span>
          Monthly Usage:
          <strong class="text-[#1F1D1A] font-mono tabular-nums">{{ state.signalMetrics().monthlyUsedGb.toFixed(1) }} GB</strong>
          · Unlimited Quota
        </span>
        <span>
          Billing Reset in
          <strong class="text-[#1F1D1A] font-mono tabular-nums">{{ state.signalMetrics().billingCycleDaysLeft }} days</strong>
        </span>
      </div>
    </section>
  `,
})
export class ThroughputChart {
  readonly state = inject(RouterState);
  readonly hoveredIndex = signal<number | null>(null);

  // Y positions inside 200px height with top padY=22, bottom padY=14 -> usableH=164
  readonly gridLines = [
    {mbps: 15, y: 22},
    {mbps: 10, y: 76.7},
    {mbps: 5, y: 131.3},
    {mbps: 0, y: 186},
  ];

  readonly downloadPaths = computed(() => {
    const vals = this.state.speedSamples().map((s) => s.downloadMbps);
    return generateSvgChartPaths(vals, 560, 200, 15, 38, 22);
  });

  readonly uploadPaths = computed(() => {
    const vals = this.state.speedSamples().map((s) => s.uploadMbps);
    return generateSvgChartPaths(vals, 560, 200, 15, 38, 22);
  });

  readonly hoveredSample = computed(() => {
    const idx = this.hoveredIndex();
    const samples = this.state.speedSamples();
    if (idx === null || idx < 0 || idx >= samples.length) return null;
    return samples[idx];
  });

  readonly peakDownload = computed(() => {
    const samples = this.state.speedSamples();
    if (samples.length === 0) return 0;
    return Math.max(...samples.map((s) => s.downloadMbps));
  });

  readonly avgDownload = computed(() => {
    const samples = this.state.speedSamples();
    if (samples.length === 0) return 0;
    const total = samples.reduce((acc, s) => acc + s.downloadMbps, 0);
    return total / samples.length;
  });
}
