import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {RouterState} from '../services/router-state';
import {
  ConnectedDevice,
  DeviceCategory,
  DevicePriority,
  WifiBand,
  filterDevices,
} from '../logic/router-engine';

@Component({
  selector: 'app-devices-panel',
  imports: [MatIconModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      aria-label="Connected Devices"
      class="nb-card p-6"
    >
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p class="text-xs font-semibold text-[#57524A]">
            {{ state.activeDevices().length }} active · {{ state.blockedDevicesCount() }} blocked · {{ state.settings().wifiBandMode }}
          </p>
          <h2 class="text-xl font-extrabold tracking-tight text-[#1F1D1A] mt-1">
            Connected Devices
          </h2>
        </div>

        @if (compact()) {
          <button
            type="button"
            (click)="state.setTab('devices')"
            class="nb-btn-sm inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFDDB0] hover:bg-[#FFBE91] text-xs font-bold text-[#1F1D1A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Manage All Devices</span>
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px] leading-none">arrow_forward</mat-icon>
          </button>
        }
      </div>

      <!-- Search & Filter Controls -->
      @if (!compact()) {
        <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div class="relative flex-1 min-w-[220px] max-w-md">
            <label for="device-search" class="sr-only">Search connected devices</label>
            <mat-icon
              class="absolute left-3 top-1/2 -translate-y-1/2 !text-[18px] !w-[18px] !h-[18px] text-[#1F1D1A] pointer-events-none"
            >
              search
            </mat-icon>
            <input
              id="device-search"
              type="text"
              [formControl]="searchControl"
              (input)="onSearchInput()"
              placeholder="Search name, IP, or MAC..."
              class="nb-input w-full pl-9 pr-4 py-2 rounded-xl text-sm font-medium text-[#1F1D1A] placeholder:text-[#57524A]"
            />
          </div>

          <div class="flex flex-wrap items-center gap-2.5">
            <div class="flex items-center gap-1 p-1 rounded-xl bg-[#FFFCE1] border-2 border-[#1F1D1A]">
              @for (band of bandOptions; track band) {
                <button
                  type="button"
                  (click)="bandFilter.set(band)"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  [class.bg-[#1F1D1A]]="bandFilter() === band"
                  [class.text-[#FFFCE1]]="bandFilter() === band"
                  [class.text-[#1F1D1A]]="bandFilter() !== band"
                  [class.hover:bg-[#FFDDB0]]="bandFilter() !== band"
                >
                  {{ band === 'all' ? 'All Bands' : band }}
                </button>
              }
            </div>

            <div class="flex items-center gap-1 p-1 rounded-xl bg-[#FFFCE1] border-2 border-[#1F1D1A]">
              @for (status of statusOptions; track status.value) {
                <button
                  type="button"
                  (click)="statusFilter.set(status.value)"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  [class.bg-[#FFBE91]]="statusFilter() === status.value"
                  [class.text-[#1F1D1A]]="true"
                  [class.border]="statusFilter() === status.value"
                  [class.border-[#1F1D1A]]="statusFilter() === status.value"
                  [class.hover:bg-[#FFDDB0]]="statusFilter() !== status.value"
                >
                  {{ status.label }}
                </button>
              }
            </div>
          </div>
        </div>
      }

      <!-- Device Rows -->
      <div class="mt-5 divide-y-2 divide-[#1F1D1A]/15">
        @if (displayedDevices().length === 0) {
          <div class="py-10 text-center">
            <mat-icon class="!text-[32px] !w-[32px] !h-[32px] text-[#1F1D1A]">devices_other</mat-icon>
            <p class="text-sm font-bold text-[#1F1D1A] mt-2">No devices match your filters</p>
            <p class="text-xs font-medium text-[#57524A] mt-1">
              Clear your search or band filter to view all connected clients.
            </p>
            <button
              type="button"
              (click)="clearFilters()"
              class="nb-btn mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFBE91] text-[#1F1D1A] text-xs font-bold cursor-pointer"
            >
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">refresh</mat-icon>
              <span>Clear Filters</span>
            </button>
          </div>
        } @else {
          @for (device of displayedDevices(); track device.id) {
            <div
              data-testid="device-row"
              class="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-opacity"
              [class.opacity-65]="device.blocked"
            >
              <!-- Device Info -->
              <div class="flex items-start sm:items-center gap-3.5 min-w-0">
                <div
                  class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border-2 border-[#1F1D1A]"
                  [class.bg-[#CFEBFF]]="!device.blocked && device.band === '5 GHz'"
                  [class.bg-[#FFDDB0]]="!device.blocked && device.band === '2.4 GHz'"
                  [class.bg-[#FFFCE1]]="device.blocked"
                >
                  <mat-icon class="!text-[20px] !w-[20px] !h-[20px] text-[#1F1D1A]">
                    {{ categoryIcon(device.category) }}
                  </mat-icon>
                </div>

                <div class="min-w-0 flex-1">
                  @if (editingDeviceId() === device.id) {
                    <div class="flex items-center gap-2">
                      <label [for]="'rename-' + device.id" class="sr-only">New device name</label>
                      <input
                        [id]="'rename-' + device.id"
                        type="text"
                        [formControl]="renameControl"
                        (keydown.enter)="commitRename(device.id)"
                        class="nb-input px-2.5 py-1 rounded-lg text-sm font-semibold text-[#1F1D1A] w-48"
                      />
                      <button
                        type="button"
                        (click)="commitRename(device.id)"
                        class="nb-btn-sm px-2.5 py-1 rounded-lg bg-[#1F1D1A] text-[#FFFCE1] text-xs font-bold cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        (click)="editingDeviceId.set(null)"
                        class="nb-btn-sm px-2 py-1 rounded-lg bg-[#FFFCE1] text-xs font-bold text-[#1F1D1A] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  } @else {
                    <div class="flex items-center gap-2 min-w-0">
                      <p class="text-sm font-bold text-[#1F1D1A] truncate">
                        {{ device.name }}
                      </p>
                      @if (!compact()) {
                        <button
                          type="button"
                          (click)="startRename(device)"
                          [attr.aria-label]="'Rename ' + device.name"
                          class="p-1 rounded-md text-[#57524A] hover:text-[#1F1D1A] hover:bg-[#FFDDB0] transition-colors cursor-pointer"
                        >
                          <mat-icon class="!text-[14px] !w-[14px] !h-[14px] leading-none">edit</mat-icon>
                        </button>
                      }
                    </div>
                  }

                  <p class="text-xs text-[#57524A] mt-0.5 font-mono tabular-nums truncate">
                    {{ device.ipAddress }} · {{ device.band }} · {{ device.signalStrengthDbm }} dBm
                    @if (!compact()) {
                      <span> · MAC {{ device.macAddress }}</span>
                    }
                    @if (device.blocked) {
                      <span class="text-[#8F2D14] font-sans font-bold"> · Blocked</span>
                    }
                  </p>
                </div>
              </div>

              <!-- Bandwidth & Actions -->
              <div class="flex flex-wrap items-center justify-between lg:justify-end gap-4 shrink-0">
                <div class="text-left lg:text-right font-mono tabular-nums min-w-[116px]">
                  @if (device.blocked || !state.settings().wifiEnabled || !state.settings().mobileDataEnabled) {
                    <p class="text-sm font-bold text-[#57524A]">0.0 Mbps</p>
                    <p class="text-[11px] font-semibold text-[#57524A]">Offline</p>
                  } @else {
                    <p class="text-sm font-extrabold text-[#1F1D1A]">
                      {{ effectiveDown(device).toFixed(1) }} <span class="text-xs font-semibold text-[#57524A]">Mbps</span>
                    </p>
                    <p class="text-[11px] font-medium text-[#57524A]">
                      Up {{ device.uploadMbps.toFixed(1) }} · {{ formatMb(device.sessionDataMb) }}
                    </p>
                  }
                </div>

                @if (!compact()) {
                  <div>
                    <label [for]="'priority-' + device.id" class="sr-only">
                      Bandwidth rule for {{ device.name }}
                    </label>
                    <select
                      [id]="'priority-' + device.id"
                      [value]="device.priority"
                      (change)="onPriorityChange(device.id, $event)"
                      [disabled]="device.blocked"
                      class="nb-input px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#1F1D1A] disabled:opacity-50 cursor-pointer"
                    >
                      <option value="auto">Auto Bandwidth</option>
                      <option value="high">High Priority</option>
                      <option value="limit3">Cap at 3 Mbps</option>
                    </select>
                  </div>
                }

                <button
                  type="button"
                  (click)="state.setDeviceBlocked(device.id, !device.blocked)"
                  [attr.aria-label]="(device.blocked ? 'Unblock ' : 'Block ') + device.name"
                  class="nb-btn-sm inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F1D1A]"
                  [class.bg-[#FFBE91]]="!device.blocked"
                  [class.hover:bg-[#FFDDB0]]="!device.blocked"
                  [class.text-[#1F1D1A]]="true"
                  [class.bg-[#CFEBFF]]="device.blocked"
                  [class.hover:bg-[#FFFCE1]]="device.blocked"
                >
                  <mat-icon class="!text-[15px] !w-[15px] !h-[15px] leading-none">
                    {{ device.blocked ? 'check_circle' : 'block' }}
                  </mat-icon>
                  <span>{{ device.blocked ? 'Unblock' : 'Block' }}</span>
                </button>
              </div>
            </div>
          }
        }
      </div>
    </section>
  `,
})
export class DevicesPanel {
  readonly state = inject(RouterState);
  readonly compact = input<boolean>(false);

  readonly searchControl = new FormControl('', {nonNullable: true});
  readonly renameControl = new FormControl('', {nonNullable: true});

  readonly searchQuery = signal<string>('');
  readonly bandFilter = signal<'all' | WifiBand>('all');
  readonly statusFilter = signal<'all' | 'active' | 'blocked'>('all');
  readonly editingDeviceId = signal<string | null>(null);

  readonly bandOptions: ('all' | WifiBand)[] = ['all', '5 GHz', '2.4 GHz'];
  readonly statusOptions: {value: 'all' | 'active' | 'blocked'; label: string}[] = [
    {value: 'all', label: 'All'},
    {value: 'active', label: 'Active'},
    {value: 'blocked', label: 'Blocked'},
  ];

  readonly displayedDevices = computed(() => {
    if (this.compact()) {
      return this.state.devices().slice(0, 4);
    }
    return filterDevices(
      this.state.devices(),
      this.searchQuery(),
      this.bandFilter(),
      this.statusFilter()
    );
  });

  onSearchInput(): void {
    this.searchQuery.set(this.searchControl.value);
  }

  clearFilters(): void {
    this.searchControl.setValue('');
    this.searchQuery.set('');
    this.bandFilter.set('all');
    this.statusFilter.set('all');
  }

  startRename(device: ConnectedDevice): void {
    this.editingDeviceId.set(device.id);
    this.renameControl.setValue(device.name);
  }

  commitRename(deviceId: string): void {
    this.state.renameDevice(deviceId, this.renameControl.value);
    this.editingDeviceId.set(null);
  }

  onPriorityChange(deviceId: string, event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.state.setDevicePriority(deviceId, select.value as DevicePriority);
  }

  effectiveDown(device: ConnectedDevice): number {
    return device.priority === 'limit3'
      ? Math.min(device.downloadMbps, 3.0)
      : device.downloadMbps;
  }

  formatMb(mb: number): string {
    if (mb >= 1024) {
      return `${(mb / 1024).toFixed(1)} GB`;
    }
    return `${mb} MB`;
  }

  categoryIcon(category: DeviceCategory): string {
    switch (category) {
      case 'laptop':
        return 'laptop_mac';
      case 'phone':
        return 'smartphone';
      case 'tv':
        return 'tv';
      case 'console':
        return 'sports_esports';
      case 'tablet':
        return 'tablet_mac';
      case 'iot':
        return 'sensors';
    }
  }
}
