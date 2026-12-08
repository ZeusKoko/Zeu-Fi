import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {MatIconModule} from '@angular/material/icon';
import {animate, stagger} from 'motion';
import {RouterState} from './services/router-state';
import {RouterTab} from './logic/router-engine';
import {SpeedGauge} from './components/speed-gauge';
import {ThroughputChart} from './components/throughput-chart';
import {BatteryWidget} from './components/battery-widget';
import {DevicesPanel} from './components/devices-panel';
import {SignalPanel} from './components/signal-panel';
import {BatteryPanel} from './components/battery-panel';
import {SettingsPanel} from './components/settings-panel';
import {BotCompanion} from './components/bot-companion';

interface NavItem {
  id: RouterTab;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-root',
  imports: [
    MatIconModule,
    SpeedGauge,
    ThroughputChart,
    BatteryWidget,
    DevicesPanel,
    SignalPanel,
    BatteryPanel,
    SettingsPanel,
    BotCompanion,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  readonly state = inject(RouterState);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly mainContainer = viewChild<ElementRef<HTMLElement>>('mainContainer');

  readonly mobileMenuOpen = signal(false);

  readonly navItems: NavItem[] = [
    {id: 'overview', label: 'Overview', icon: 'dashboard'},
    {id: 'devices', label: 'Devices', icon: 'devices'},
    {id: 'speed', label: 'Speed & Signal', icon: 'speed'},
    {id: 'battery', label: 'Battery', icon: 'battery_charging_full'},
    {id: 'settings', label: 'Settings', icon: 'tune'},
  ];

  readonly activeTabLabel = computed(() => {
    const found = this.navItems.find((item) => item.id === this.state.activeTab());
    return found ? found.label : 'Overview';
  });

  constructor() {
    afterNextRender(() => {
      this.animateViewItems();
    });

    effect(() => {
      // Re-trigger subtle entrance stagger whenever tab changes in browser
      this.state.activeTab();
      if (this.isBrowser) {
        queueMicrotask(() => this.animateViewItems());
      }
    });
  }

  selectTab(tab: RouterTab): void {
    this.state.setTab(tab);
    this.mobileMenuOpen.set(false);
  }

  private animateViewItems(): void {
    if (!this.isBrowser) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = this.mainContainer()?.nativeElement;
    if (!el) return;
    const targets = el.querySelectorAll('.animate-card');
    if (targets.length === 0) return;

    animate(
      targets,
      {opacity: [0, 1], y: [12, 0]},
      {delay: stagger(0.05), duration: 0.35, ease: 'easeOut'}
    );
  }
}
