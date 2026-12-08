import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {RouterState} from '../services/router-state';
import {
  NetworkMode,
  RouterSettings,
  SettingsValidationErrors,
  WifiBandMode,
  validateRouterSettings,
} from '../logic/router-engine';

@Component({
  selector: 'app-settings-panel',
  imports: [MatIconModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="onSave()" class="space-y-6">
      <!-- Top Action Bar -->
      <div class="bg-[#FFFDF5] border border-[#E6DEC6] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p class="text-xs font-medium text-[#57524A]">
            Configuration · Changes persist locally across sessions
          </p>
          <h2 class="text-xl font-semibold text-[#1F1D1A] mt-1">
            Router Settings
          </h2>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <button
            type="button"
            (click)="confirmReset.set(true)"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] hover:bg-[#FFDDB0]/60 text-xs font-semibold text-[#1F1D1A] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">restart_alt</mat-icon>
            <span>Reset Defaults</span>
          </button>

          <button
            type="submit"
            class="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#1F1D1A] hover:bg-[#35312C] text-xs font-semibold text-[#FFFCE1] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">save</mat-icon>
            <span>Save Settings</span>
          </button>
        </div>
      </div>

      <!-- Inline Confirmation Banner for Reset or Reboot -->
      @if (confirmReset()) {
        <div
          role="alertdialog"
          aria-label="Confirm Factory Reset"
          class="bg-[#FFDDB0]/70 border border-[#E2A56B] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
        >
          <div>
            <p class="text-sm font-semibold text-[#1F1D1A]">Restore factory router defaults?</p>
            <p class="text-xs text-[#57524A] mt-0.5">
              This resets Wi-Fi name, password, guest network, and device blocks back to initial defaults.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="confirmReset.set(false)"
              class="px-3.5 py-1.5 rounded-lg border border-[#1F1D1A]/20 bg-[#FFFCE1] text-xs font-medium text-[#1F1D1A] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              (click)="executeReset()"
              class="px-3.5 py-1.5 rounded-lg bg-[#1F1D1A] text-[#FFFCE1] text-xs font-semibold cursor-pointer"
            >
              Confirm Reset
            </button>
          </div>
        </div>
      }

      @if (confirmReboot()) {
        <div
          role="alertdialog"
          aria-label="Confirm Router Reboot"
          class="bg-[#CFEBFF]/65 border border-[#96C7EE] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
        >
          <div>
            <p class="text-sm font-semibold text-[#0C3B5E]">Reboot Airtel 5G Router now?</p>
            <p class="text-xs text-[#2B5170] mt-0.5">
              Connected devices will briefly disconnect for about 3 seconds while radios restart.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="confirmReboot.set(false)"
              class="px-3.5 py-1.5 rounded-lg border border-[#0C3B5E]/20 bg-white text-xs font-medium text-[#0C3B5E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              (click)="executeReboot()"
              class="px-3.5 py-1.5 rounded-lg bg-[#0C3B5E] text-white text-xs font-semibold cursor-pointer"
            >
              Reboot Now
            </button>
          </div>
        </div>
      }

      <!-- Live ZLT X17U Local Router Bridge -->
      <section
        aria-label="ZLT X17U Hardware Bridge"
        class="bg-[#FFFDF5] border border-[#E6DEC6] rounded-2xl p-6"
      >
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p class="text-xs font-medium text-[#57524A]">
              Hardware Integration · ZLT X17U (Software {{ state.signalMetrics().softwareVersion }})
            </p>
            <h3 class="text-lg font-semibold text-[#1F1D1A] mt-0.5">
              Live Router Bridge
            </h3>
            <p class="text-xs text-[#57524A] mt-1 max-w-2xl">
              Connect directly to your ZLT X17U admin API when running this app locally on your Airtel Wi-Fi (<code class="font-mono text-[#1F1D1A]">npm install && npm run build && npm start</code>).
            </p>
          </div>

          <span
            class="text-xs font-semibold px-3 py-1.5 rounded-lg"
            [class.bg-[#CFEBFF]]="state.bridgeConnected()"
            [class.text-[#0C3B5E]]="state.bridgeConnected()"
            [class.bg-[#FFDDB0]/65]="!state.bridgeConnected()"
            [class.text-[#1F1D1A]]="!state.bridgeConnected()"
          >
            {{ state.bridgeConnected() ? 'Live ZLT X17U Connected' : 'Demo Simulation Mode' }}
          </span>
        </div>

        <div class="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
          <div class="sm:col-span-4">
            <label for="zlt-url-input" class="block text-xs font-medium text-[#57524A] mb-1.5">
              Router Gateway IP / URL
            </label>
            <input
              id="zlt-url-input"
              type="text"
              [formControl]="bridgeUrlControl"
              placeholder="http://192.168.1.1"
              class="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] text-sm font-mono text-[#1F1D1A] focus:outline-none focus:border-[#1F1D1A]"
            />
          </div>

          <div class="sm:col-span-4">
            <label for="zlt-pass-input" class="block text-xs font-medium text-[#57524A] mb-1.5">
              Router Admin Password
            </label>
            <input
              id="zlt-pass-input"
              type="password"
              [formControl]="bridgePasswordControl"
              placeholder="Enter ZLT admin password"
              class="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] text-sm font-mono text-[#1F1D1A] focus:outline-none focus:border-[#1F1D1A]"
            />
          </div>

          <div class="sm:col-span-4 flex items-center gap-2">
            <button
              type="button"
              (click)="probeZlt()"
              [disabled]="state.bridgeProbing() || state.bridgeConnecting()"
              class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] hover:bg-[#FFDDB0]/60 text-xs font-semibold text-[#1F1D1A] whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-50"
            >
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">radar</mat-icon>
              <span>{{ state.bridgeProbing() ? 'Scanning...' : 'Scan API' }}</span>
            </button>

            @if (state.bridgeConnected()) {
              <button
                type="button"
                (click)="state.disconnectZltBridge()"
                class="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFDDB0] hover:bg-[#FFBE91] text-xs font-semibold text-[#1F1D1A] whitespace-nowrap cursor-pointer transition-colors"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">link_off</mat-icon>
                <span>Disconnect</span>
              </button>
            } @else {
              <button
                type="button"
                (click)="connectZlt()"
                [disabled]="state.bridgeConnecting() || state.bridgeProbing()"
                class="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1F1D1A] hover:bg-[#35312C] text-xs font-semibold text-[#FFFCE1] whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">link</mat-icon>
                <span>{{ state.bridgeConnecting() ? 'Connecting...' : 'Connect Live Router' }}</span>
              </button>
            }
          </div>
        </div>

        <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            (click)="showSessionField.set(!showSessionField())"
            class="inline-flex items-center gap-1 text-xs font-medium text-[#57524A] hover:text-[#1F1D1A] cursor-pointer"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">
              {{ showSessionField() ? 'expand_less' : 'key' }}
            </mat-icon>
            <span>{{ showSessionField() ? 'Hide Session ID input' : 'Have an active 192.168.1.1 Session ID? Paste it here' }}</span>
          </button>
        </div>

        @if (showSessionField()) {
          <div class="mt-2.5">
            <label for="zlt-session-input" class="block text-xs font-medium text-[#57524A] mb-1">
              Browser Session ID (optional — bypasses password hash differences)
            </label>
            <input
              id="zlt-session-input"
              type="text"
              [formControl]="bridgeSessionControl"
              placeholder="Paste sessionId from 192.168.1.1 → DevTools → Network → http.cgi"
              class="w-full px-3.5 py-2 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] text-xs font-mono text-[#1F1D1A] focus:outline-none focus:border-[#1F1D1A]"
            />
          </div>
        }

        @if (state.bridgeError(); as err) {
          <p class="mt-3 text-xs text-[#9E2A1C] break-words">
            {{ err }}
          </p>
        }

        @if (state.bridgeWarning(); as warn) {
          <p class="mt-3 text-xs text-[#8A4B08] break-words">
            {{ warn }}
          </p>
        }

        @if (state.bridgeDiagnostics(); as diag) {
          <div class="mt-3 p-3 rounded-xl bg-[#FFFCE1] border border-[#E6DEC6] text-[11px] font-mono text-[#57524A] space-y-1">
            <p class="font-semibold text-[#1F1D1A]">
              Live Poll Diagnostics: {{ diag.cmdsSucceeded }}/{{ diag.cmdsQueried.length }} endpoints OK
              @if (diag.cmdsAuthFailed > 0) {
                <span class="text-[#9E2A1C]"> · {{ diag.cmdsAuthFailed }} NO_AUTH</span>
              }
              @if (diag.cmdsRejected > 0) {
                <span class="text-[#8A4B08]"> · {{ diag.cmdsRejected }} param/access rejected</span>
              }
            </p>
            @if (diag.matchedKeys.length > 0) {
              <p class="break-all">Fields: {{ diag.matchedKeys.join(', ') }}</p>
            }
            @for (sample of diag.samples; track sample.cmd) {
              <p class="break-all text-[#766F64]">
                [{{ sample.ok ? 'OK' : 'ERR' }}] {{ sample.cmd }} → {{ sample.preview }}
              </p>
            }
          </div>
        }

        @if (state.bridgeProbeReport(); as report) {
          <div class="mt-4 pt-4 border-t border-[#E6DEC6] text-xs space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-semibold text-[#1F1D1A]">
                Router Scan: {{ report.routerUrl }}
                @if (report.pageTitle) {
                  <span class="font-normal text-[#57524A]"> · "{{ report.pageTitle }}"</span>
                }
              </span>
              <span class="font-mono text-[#57524A]">
                {{ report.detectedVariant ? 'Matched: ' + report.detectedVariant : 'No standard ZLT endpoint matched' }}
              </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              @for (ep of report.endpoints; track ep.path) {
                <div class="px-3 py-2 rounded-lg bg-[#FFFCE1] border border-[#E6DEC6] flex items-center justify-between gap-2 font-mono">
                  <span class="truncate text-[#1F1D1A]">{{ ep.path }}</span>
                  <span
                    class="shrink-0 font-semibold"
                    [class.text-[#0C3B5E]]="ep.ok"
                    [class.text-[#766F64]]="!ep.ok"
                  >
                    {{ ep.status || 'ERR' }}
                  </span>
                </div>
              }
            </div>

            @if (report.scriptHints.length > 0) {
              <p class="text-[#57524A] font-mono truncate">
                Web UI scripts: {{ report.scriptHints.join(', ') }}
              </p>
            }

            @if (report.httpCgiSample) {
              <p class="text-[#57524A] font-mono break-all">
                http.cgi probe reply: {{ report.httpCgiSample }}
              </p>
            }

            @if (report.scriptAnalysis; as sa) {
              <p class="text-[#57524A] font-mono break-all">
                Detected auth schema: cmd={{ sa.loginCmd ?? 'unknown' }}, field={{ sa.passwordField ?? 'unknown' }}, hash={{ sa.hashMode ?? 'plain' }}, getMethod={{ sa.requestGetMethod }}
                @if (sa.statusCmds.length > 0) {
                  <span> · statusCmds=[{{ sa.statusCmds.join(', ') }}]</span>
                }
                @if (sa.postQueryCmds.length > 0) {
                  <span> · postQueryCmds=[{{ sa.postQueryCmds.join(', ') }}]</span>
                }
              </p>
              @if (sa.scannedScripts.length > 1) {
                <p class="text-[#766F64] font-mono break-all text-[11px]">
                  Scanned chunks ({{ sa.scannedScripts.length }}): {{ sa.scannedScripts.join(', ') }}
                </p>
              }
              @for (snip of sa.snippets; track $index) {
                <p class="text-[#766F64] font-mono break-all text-[11px]">
                  Script hint {{ $index + 1 }}: {{ snip }}
                </p>
              }
            }
          </div>
        }
      </section>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Wi-Fi Configuration -->
        <section aria-label="Wi-Fi Network Settings" class="bg-[#FFFDF5] border border-[#E6DEC6] rounded-2xl p-6 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-[#57524A]">Wireless LAN</p>
              <h3 class="text-lg font-semibold text-[#1F1D1A] mt-0.5">Primary Wi-Fi</h3>
            </div>
            <label class="inline-flex items-center gap-2 text-xs font-medium text-[#1F1D1A] cursor-pointer">
              <input
                type="checkbox"
                formControlName="wifiEnabled"
                class="w-4 h-4 accent-[#1F1D1A] cursor-pointer"
              />
              <span>Wi-Fi Enabled</span>
            </label>
          </div>

          <div>
            <label for="ssid-input" class="block text-xs font-medium text-[#57524A] mb-1.5">
              Network Name (SSID)
            </label>
            <input
              id="ssid-input"
              type="text"
              formControlName="ssid"
              class="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#1F1D1A]"
            />
            @if (errors().ssid) {
              <p class="text-xs text-[#9E2A1C] mt-1">{{ errors().ssid }}</p>
            }
          </div>

          <div>
            <label for="wifi-pass-input" class="block text-xs font-medium text-[#57524A] mb-1.5">
              Wi-Fi Password
            </label>
            <div class="relative">
              <input
                id="wifi-pass-input"
                [type]="showWifiPassword() ? 'text' : 'password'"
                formControlName="wifiPassword"
                class="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] text-sm font-mono text-[#1F1D1A] focus:outline-none focus:border-[#1F1D1A]"
              />
              <button
                type="button"
                (click)="showWifiPassword.set(!showWifiPassword())"
                [attr.aria-label]="showWifiPassword() ? 'Hide Wi-Fi password' : 'Show Wi-Fi password'"
                class="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#57524A] hover:text-[#1F1D1A] cursor-pointer"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">
                  {{ showWifiPassword() ? 'visibility_off' : 'visibility' }}
                </mat-icon>
              </button>
            </div>
            @if (errors().wifiPassword) {
              <p class="text-xs text-[#9E2A1C] mt-1">{{ errors().wifiPassword }}</p>
            }
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="security-mode" class="block text-xs font-medium text-[#57524A] mb-1.5">
                Security Protocol
              </label>
              <select
                id="security-mode"
                formControlName="securityMode"
                class="w-full px-3 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#1F1D1A]"
              >
                <option value="WPA2/WPA3">WPA2 / WPA3 Mixed</option>
                <option value="WPA3-Personal">WPA3-Personal</option>
                <option value="WPA2-Personal">WPA2-Personal</option>
              </select>
            </div>

            <div>
              <label for="wifi-band-mode" class="block text-xs font-medium text-[#57524A] mb-1.5">
                Radio Band
              </label>
              <select
                id="wifi-band-mode"
                formControlName="wifiBandMode"
                class="w-full px-3 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#1F1D1A]"
              >
                @for (band of bandModes; track band) {
                  <option [value]="band">{{ band }}</option>
                }
              </select>
            </div>
          </div>
        </section>

        <!-- 5G Cellular & Plan Controls -->
        <section aria-label="5G Network and Plan Controls" class="bg-[#FFFDF5] border border-[#E6DEC6] rounded-2xl p-6 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-[#57524A]">Airtel SIM & Cellular</p>
              <h3 class="text-lg font-semibold text-[#1F1D1A] mt-0.5">5G & Plan Preferences</h3>
            </div>
            <label class="inline-flex items-center gap-2 text-xs font-medium text-[#1F1D1A] cursor-pointer">
              <input
                type="checkbox"
                formControlName="mobileDataEnabled"
                class="w-4 h-4 accent-[#1F1D1A] cursor-pointer"
              />
              <span>5G Data Active</span>
            </label>
          </div>

          <div>
            <label for="network-mode" class="block text-xs font-medium text-[#57524A] mb-1.5">
              Preferred Cellular Mode
            </label>
            <select
              id="network-mode"
              formControlName="networkMode"
              class="w-full px-3 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#1F1D1A]"
            >
              @for (mode of networkModes; track mode) {
                <option [value]="mode">{{ mode }}</option>
              }
            </select>
            <p class="text-xs text-[#57524A] mt-1.5">
              5G Auto switches seamlessly between n78 5G and 4G LTE to preserve signal stability.
            </p>
          </div>

          <div class="pt-3 border-t border-[#E6DEC6] flex items-center justify-between gap-4">
            <div>
              <p class="text-sm font-medium text-[#1F1D1A]">Bandwidth Cap Limiter (10 Mbps)</p>
              <p class="text-xs text-[#57524A] mt-0.5">
                Throttle total throughput below your 15 Mbps plan ceiling to keep latency low for calls.
              </p>
            </div>
            <input
              type="checkbox"
              aria-label="Enable Bandwidth Cap Limiter"
              formControlName="dataSaverEnabled"
              class="w-4 h-4 accent-[#1F1D1A] shrink-0 cursor-pointer"
            />
          </div>

          <div class="pt-2 border-t border-[#E6DEC6] flex items-center justify-between gap-4">
            <div>
              <p class="text-sm font-medium text-[#1F1D1A]">Hardware Maintenance</p>
              <p class="text-xs text-[#57524A]">Restart modem and Wi-Fi radios cleanly</p>
            </div>
            <button
              type="button"
              (click)="confirmReboot.set(true)"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6DEC6] bg-[#FFDDB0]/65 hover:bg-[#FFDDB0] text-xs font-semibold text-[#1F1D1A] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">power_settings_new</mat-icon>
              <span>Reboot Router</span>
            </button>
          </div>
        </section>

        <!-- Guest Wi-Fi -->
        <section aria-label="Guest Wi-Fi Settings" class="bg-[#FFFDF5] border border-[#E6DEC6] rounded-2xl p-6 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-[#57524A]">Isolated Visitor Access</p>
              <h3 class="text-lg font-semibold text-[#1F1D1A] mt-0.5">Guest Wi-Fi</h3>
            </div>
            <label class="inline-flex items-center gap-2 text-xs font-medium text-[#1F1D1A] cursor-pointer">
              <input
                type="checkbox"
                formControlName="guestWifiEnabled"
                class="w-4 h-4 accent-[#1F1D1A] cursor-pointer"
              />
              <span>Enable Guest Network</span>
            </label>
          </div>

          <div>
            <label for="guest-ssid-input" class="block text-xs font-medium text-[#57524A] mb-1.5">
              Guest Network Name
            </label>
            <input
              id="guest-ssid-input"
              type="text"
              formControlName="guestSsid"
              class="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#1F1D1A]"
            />
            @if (errors().guestSsid) {
              <p class="text-xs text-[#9E2A1C] mt-1">{{ errors().guestSsid }}</p>
            }
          </div>

          <div>
            <label for="guest-pass-input" class="block text-xs font-medium text-[#57524A] mb-1.5">
              Guest Password
            </label>
            <input
              id="guest-pass-input"
              type="text"
              formControlName="guestPassword"
              class="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] text-sm font-mono text-[#1F1D1A] focus:outline-none focus:border-[#1F1D1A]"
            />
            @if (errors().guestPassword) {
              <p class="text-xs text-[#9E2A1C] mt-1">{{ errors().guestPassword }}</p>
            }
          </div>
        </section>

        <!-- Power & Admin Security -->
        <section aria-label="Power and Admin Security" class="bg-[#FFFDF5] border border-[#E6DEC6] rounded-2xl p-6 space-y-4">
          <div>
            <p class="text-xs font-medium text-[#57524A]">Power & Console Protection</p>
            <h3 class="text-lg font-semibold text-[#1F1D1A] mt-0.5">Battery & Admin PIN</h3>
          </div>

          <div class="py-3 border-y border-[#E6DEC6] flex items-center justify-between gap-4">
            <div>
              <p class="text-sm font-medium text-[#1F1D1A]">Battery Saver Mode</p>
              <p class="text-xs text-[#57524A] mt-0.5">
                Reduces radio transmit power when running on internal battery.
              </p>
            </div>
            <input
              type="checkbox"
              aria-label="Enable Battery Saver Mode"
              formControlName="batterySaverEnabled"
              class="w-4 h-4 accent-[#1F1D1A] shrink-0 cursor-pointer"
            />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="charge-limit-input" class="block text-xs font-medium text-[#57524A] mb-1.5">
                Charge Limit (%)
              </label>
              <input
                id="charge-limit-input"
                type="number"
                min="60"
                max="100"
                formControlName="chargeLimitPercent"
                class="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] text-sm font-mono tabular-nums text-[#1F1D1A] focus:outline-none focus:border-[#1F1D1A]"
              />
              @if (errors().chargeLimitPercent) {
                <p class="text-xs text-[#9E2A1C] mt-1">{{ errors().chargeLimitPercent }}</p>
              }
            </div>

            <div>
              <label for="admin-pin-input" class="block text-xs font-medium text-[#57524A] mb-1.5">
                Router Admin PIN
              </label>
              <input
                id="admin-pin-input"
                type="password"
                maxlength="6"
                formControlName="adminPin"
                class="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DEC6] bg-[#FFFCE1] text-sm font-mono tabular-nums text-[#1F1D1A] focus:outline-none focus:border-[#1F1D1A]"
              />
              @if (errors().adminPin) {
                <p class="text-xs text-[#9E2A1C] mt-1">{{ errors().adminPin }}</p>
              }
            </div>
          </div>
        </section>
      </div>
    </form>
  `,
})
export class SettingsPanel {
  readonly state = inject(RouterState);

  readonly showWifiPassword = signal(false);
  readonly showSessionField = signal(false);
  readonly confirmReset = signal(false);
  readonly confirmReboot = signal(false);
  readonly errors = signal<SettingsValidationErrors>({});

  readonly bridgeUrlControl = new FormControl('http://192.168.1.1', {nonNullable: true});
  readonly bridgePasswordControl = new FormControl('', {nonNullable: true});
  readonly bridgeSessionControl = new FormControl('', {nonNullable: true});

  readonly bandModes: WifiBandMode[] = ['Dual-Band', '5 GHz Only', '2.4 GHz Only'];
  readonly networkModes: NetworkMode[] = ['5G Auto', '5G Only', '4G LTE'];

  readonly form = new FormGroup({
    ssid: new FormControl('', {nonNullable: true}),
    wifiPassword: new FormControl('', {nonNullable: true}),
    securityMode: new FormControl<'WPA3-Personal' | 'WPA2/WPA3' | 'WPA2-Personal'>('WPA2/WPA3', {
      nonNullable: true,
    }),
    wifiEnabled: new FormControl(true, {nonNullable: true}),
    wifiBandMode: new FormControl<WifiBandMode>('Dual-Band', {nonNullable: true}),
    networkMode: new FormControl<NetworkMode>('5G Auto', {nonNullable: true}),
    mobileDataEnabled: new FormControl(true, {nonNullable: true}),
    dataSaverEnabled: new FormControl(false, {nonNullable: true}),
    guestWifiEnabled: new FormControl(false, {nonNullable: true}),
    guestSsid: new FormControl('', {nonNullable: true}),
    guestPassword: new FormControl('', {nonNullable: true}),
    batterySaverEnabled: new FormControl(false, {nonNullable: true}),
    chargeLimitPercent: new FormControl(90, {nonNullable: true}),
    adminPin: new FormControl('', {nonNullable: true}),
  });

  constructor() {
    effect(() => {
      const s = this.state.settings();
      this.form.patchValue(s, {emitEvent: false});
    });
    effect(() => {
      const url = this.state.bridgeRouterUrl();
      if (url && !this.bridgeUrlControl.dirty) {
        this.bridgeUrlControl.setValue(url, {emitEvent: false});
      }
    });
  }

  connectZlt(): void {
    void this.state.connectZltBridge(
      this.bridgeUrlControl.value,
      this.bridgePasswordControl.value,
      this.bridgeSessionControl.value
    );
  }

  probeZlt(): void {
    void this.state.probeZltRouter(this.bridgeUrlControl.value);
  }

  onSave(): void {
    const raw = this.form.getRawValue() as RouterSettings;
    const validationErrors = validateRouterSettings(raw);
    this.errors.set(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      this.state.showToast('Please fix the highlighted settings fields');
      return;
    }
    this.state.saveSettings({
      ...raw,
      ssid: raw.ssid.trim(),
      guestSsid: raw.guestSsid.trim(),
      chargeLimitPercent: Number(raw.chargeLimitPercent),
    });
  }

  executeReset(): void {
    this.confirmReset.set(false);
    this.errors.set({});
    this.state.resetFactoryDefaults();
  }

  executeReboot(): void {
    this.confirmReboot.set(false);
    this.state.rebootRouter();
  }
}
