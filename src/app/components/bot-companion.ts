import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {MatIconModule} from '@angular/material/icon';
import {animate} from 'motion';
import {RouterState} from '../services/router-state';

export interface ZeuBotProfile {
  id: 'scout' | 'node' | 'volt';
  name: string;
  role: string;
  imageSrc: string;
  accentBg: string;
}

const ZEU_BOTS: ZeuBotProfile[] = [
  {
    id: 'scout',
    name: 'Scout',
    role: 'Speed & 5G',
    imageSrc: '/src/assets/images/zeubot_scout_1796741173168.jpg',
    accentBg: '#CFEBFF',
  },
  {
    id: 'node',
    name: 'Node',
    role: 'Devices',
    imageSrc: '/src/assets/images/zeubot_node_1796741180868.jpg',
    accentBg: '#FFDDB0',
  },
  {
    id: 'volt',
    name: 'Volt',
    role: 'Battery',
    imageSrc: '/src/assets/images/zeubot_volt_1796741189063.jpg',
    accentBg: '#FFBE91',
  },
];

@Component({
  selector: 'app-bot-companion',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      aria-label="Zeu-Fi Interactive Bot Runway"
      class="hidden lg:flex items-center gap-3 select-none"
    >
      @if (bubbleOpen()) {
        <div
          class="max-w-[270px] rounded-xl border-2 border-[#1F1D1A] bg-[#FFFCE1] px-3 py-1.5 shadow-[3px_3px_0px_#1F1D1A] text-xs text-[#1F1D1A]"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="font-display font-extrabold tracking-tight truncate">
              {{ activeBot().name }} · {{ activeBot().role }}
            </span>
            <button
              type="button"
              (click)="bubbleOpen.set(false)"
              aria-label="Collapse bot note"
              class="text-[#57524A] hover:text-[#1F1D1A] cursor-pointer leading-none shrink-0"
            >
              <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">close</mat-icon>
            </button>
          </div>
          <p class="font-medium text-[#57524A] truncate">
            {{ statusLine() }}
          </p>
        </div>
      }

      <div #botStage class="shrink-0">
        <button
          type="button"
          (click)="onBotTap()"
          [attr.aria-label]="'Interact with ' + activeBot().name + ' bot'"
          title="Click to switch active Zeu-Bot"
          class="relative flex items-center justify-center w-14 h-14 rounded-xl border-2 border-[#1F1D1A] shadow-[3px_3px_0px_#1F1D1A] cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F1D1A]"
          [style.background-color]="activeBot().accentBg"
        >
          <img
            [src]="activeBot().imageSrc"
            [alt]="activeBot().name + ' 3D Neo-Brutalist mini-robot'"
            referrerpolicy="no-referrer"
            class="w-12 h-12 object-contain mix-blend-multiply animate-bot-float pointer-events-none"
          />
        </button>
      </div>
    </div>
  `,
})
export class BotCompanion {
  readonly state = inject(RouterState);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly botStage = viewChild<ElementRef<HTMLElement>>('botStage');

  readonly bots = ZEU_BOTS;
  readonly manualBotIndex = signal<number | null>(null);
  readonly bubbleOpen = signal(true);

  readonly activeBot = computed<ZeuBotProfile>(() => {
    const manual = this.manualBotIndex();
    if (manual !== null) {
      return this.bots[manual % this.bots.length];
    }
    switch (this.state.activeTab()) {
      case 'devices':
        return this.bots[1]; // Node
      case 'battery':
        return this.bots[2]; // Volt
      default:
        return this.bots[0]; // Scout
    }
  });

  readonly statusLine = computed(() => {
    if (this.state.isRebooting()) {
      return 'Restarting Zeu-Fi radios...';
    }
    const phase = this.state.speedTestPhase();
    if (phase === 'ping' || phase === 'download' || phase === 'upload') {
      return `Sprinting live ${phase} check!`;
    }
    switch (this.state.activeTab()) {
      case 'overview':
        return `${this.state.displayedDownloadMbps().toFixed(1)} Mbps down · ${this.state.activeDevices().length} online`;
      case 'devices':
        return `${this.state.activeDevices().length} active clients · ${this.state.settings().wifiBandMode}`;
      case 'speed':
        return `5G ${this.state.signalQuality().label} (${this.state.signalMetrics().rsrpDbm} dBm)`;
      case 'battery':
        return this.state.battery().isCharging
          ? `Charging ${this.state.battery().levelPercent}% · Cap ${this.state.settings().chargeLimitPercent}%`
          : `On battery ${this.state.battery().levelPercent}% · ${this.state.batteryRuntimeLabel()} left`;
      case 'settings':
        return this.state.bridgeConnected()
          ? 'Live ZLT X17U bridge active'
          : 'Ready to scan or link ZLT router';
    }
  });

  constructor() {
    effect(() => {
      this.state.activeTab();
      this.manualBotIndex.set(null);
      this.bubbleOpen.set(true);
      if (this.isBrowser) {
        queueMicrotask(() => this.playTransitionGlide());
      }
    });

    effect(() => {
      const phase = this.state.speedTestPhase();
      if (this.isBrowser && (phase === 'download' || phase === 'upload')) {
        queueMicrotask(() => this.playHop());
      }
    });
  }

  onBotTap(): void {
    const currentId = this.activeBot().id;
    const currentIdx = this.bots.findIndex((b) => b.id === currentId);
    this.manualBotIndex.set((currentIdx + 1) % this.bots.length);
    this.bubbleOpen.set(true);
    this.playHop();
  }

  playHop(): void {
    if (!this.isBrowser) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = this.botStage()?.nativeElement;
    if (!el) return;
    animate(
      el,
      {
        y: [0, -14, 3, -6, 0],
        rotate: [0, -7, 5, -2, 0],
        scale: [1, 1.08, 0.96, 1.02, 1],
      },
      {duration: 0.5, ease: 'easeOut'}
    );
  }

  private playTransitionGlide(): void {
    if (!this.isBrowser) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = this.botStage()?.nativeElement;
    if (!el) return;
    animate(
      el,
      {
        x: [-240, 10, 0],
        y: [0, -14, 0],
        rotate: [-10, 5, 0],
        opacity: [0.5, 1, 1],
      },
      {duration: 0.65, ease: 'easeOut'}
    );
  }
}
