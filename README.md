<div align="center">

<img src="public/assets/aistudio/Zeu-Fi_Router_Logo_Splash_fa1b5d57.png" alt="Zeu-Fi Router Logo" width="180" />

# Zeu-Fi

**Neo-Brutalist command console & live hardware telemetry bridge for an Airtel 5G router (`ZLT X17U`) on a 15 Mbps unlimited monthly plan.**

Monitor live throughput against your plan ceiling, run server-backed HTTP speed tests, manage `5 GHz` / `2.4 GHz` connected clients, inspect 5G NR radio diagnostics, track `5000 mAh` battery backup health, and bridge directly to your physical `ZLT X17U` gateway — guided by the animated 3D **Zeu-Bots Crew**.

[![Angular](https://img.shields.io/badge/Angular-21-1F1D1A?style=flat-square&logo=angular&logoColor=FFBE91)](https://angular.dev)
[![Express](https://img.shields.io/badge/Express-5-1F1D1A?style=flat-square&logo=express&logoColor=CFEBFF)](https://expressjs.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-1F1D1A?style=flat-square&logo=tailwindcss&logoColor=FFDDB0)](https://tailwindcss.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-1F1D1A?style=flat-square&logo=typescript&logoColor=FFFCE1)](https://www.typescriptlang.org)
[![PDF Dossier](https://img.shields.io/badge/Docs-9--Page_Project_PDF-1F1D1A?style=flat-square&color=FFBE91)](docs/Zeu-Fi-Project-Documentation.pdf)

[Project PDF Dossier](docs/Zeu-Fi-Project-Documentation.pdf) · [Features](#features) · [Screenshots](#screenshots) · [Quick Start](#quick-start) · [Live ZLT X17U Bridge](#connecting-to-your-real-zlt-x17u-router) · [Problems Solved](#engineering-highlights--problems-solved) · [API Reference](#api-reference)

<br />

<img src="docs/dashboard-overview.png" alt="Zeu-Fi Neo-Brutalist Overview Dashboard" width="100%" />

</div>

---

## Complete Project Documentation (PDF)

Looking for the full story from initial concept to the current release? Read the 9-page Neo-Brutalist project dossier:

> **[Zeu-Fi Complete Project Documentation (PDF)](docs/Zeu-Fi-Project-Documentation.pdf)**  
> Covers what Zeu-Fi is, real-world applications, a 5-phase chronological build timeline, system architecture, technologies used, hardware reverse-engineering post-mortem (`ZLT X17U` `4.1.25`), and the future roadmap.

---

## Features

| Area | What It Does |
| :--- | :--- |
| **Overview & 15 Mbps Gauge** | Animated `0–15 Mbps` speedometer arc calibrated to the unlimited plan ceiling, live `1.5s` SVG dual-curve traffic monitor with hover scrubbing, peak/average readouts, and instant quick controls. |
| **Real HTTP Speed Test** | Express `/api/speedtest/*` endpoints measure round-trip ping, jitter, incompressible random-byte download Mbps, and raw binary upload speed on your active network. |
| **5G NR Signal Diagnostics** | Sub-6 `n78` (`3500 MHz`) `RSRP`, `SINR`, and `RSRQ` quality grading, tower `CELL_ID` / frequency telemetry, per-client plan capacity share bars, and historical benchmark log. |
| **Connected Devices & QoS** | Search by hostname, IP, or MAC; filter across `5 GHz`, `2.4 GHz`, Active, and Blocked states; rename clients inline; assign QoS priority (`Auto`, `High Priority`, `Cap at 3 Mbps`); and block/unblock devices. |
| **Battery & Power Backup** | Animated `5000 mAh` Li-Po charge gauge, AC vs. battery runtime estimator, thermal/cycle telemetry, subsystem `mA` breakdown, charge cap (`80%` / `90%` / `100%`), and Battery Saver mode. |
| **ZLT X17U Live Router Bridge** | Server-side `/api/zlt/*` proxy supporting **ZLT X17U Software `4.1.25`** (`/cgi-bin/http.cgi` JSON/UUID RPC with Vite chunk scanning, salted SHA-256 login & auto-reauth) as well as `/reqproc/*` and `/goform/*` routers, with seamless Demo Mode fallback offline. |
| **3D Zeu-Bots Crew** | Three custom Neo-Brutalist 3D mini-robot companions (**Scout** for Speed & 5G, **Node** for Devices, **Volt** for Battery) animated with `motion` in a zero-overlap header runway and sidebar crew dock. |
| **Router Settings** | Reactive forms with validation for Primary Wi-Fi SSID/password, security protocol (`WPA2/WPA3`, `WPA3-Personal`, `WPA2-Personal`), radio band, 5G/LTE mode, `10 Mbps` limiter, Guest Wi-Fi, Admin PIN, and router reboot. |

---

## Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Speed &amp; 5G Signal Diagnostics</strong><br /><br />
      <img src="docs/speed-signal.png" alt="Zeu-Fi Speed and 5G Signal Diagnostics view" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Connected Devices Manager</strong><br /><br />
      <img src="docs/devices-manager.png" alt="Zeu-Fi Connected Devices Manager view" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Battery &amp; Power Diagnostics</strong><br /><br />
      <img src="docs/battery-power.png" alt="Zeu-Fi Battery and Power Diagnostics view" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Settings &amp; Live ZLT X17U Bridge</strong><br /><br />
      <img src="docs/settings-bridge.png" alt="Zeu-Fi Settings and Live Router Bridge view" width="100%" />
    </td>
  </tr>
</table>

---

## Color Palette & Visual Direction

**Zeu-Fi** uses a high-contrast **Neo-Brutalist** visual language (`2px` `#1F1D1A` borders, crisp hard offset shadows, `Outfit` display headings, `JetBrains Mono` telemetry figures) built on a warm pastel palette:

| Swatch | Hex | Role |
| :--- | :--- | :--- |
| **Warm Ivory** | `#FFFCE1` | Dominant dot-grid canvas |
| **Soft Sand** | `#FFDDB0` | Sticky sidebar, quick tiles & metric accents |
| **Warm Peach** | `#FFBE91` | Primary CTAs, active navigation, upload curve & Volt highlights |
| **Sky Mist** | `#CFEBFF` | 5G RF telemetry, download curve, readout strips & Scout highlights |
| **Charcoal Ink** | `#1F1D1A` | `2px` borders, hard shadows, primary typography & toggles |

---

## Real-World Applications

- **Home & Remote-Work 5G Hub:** Identify which device is saturating a 15 Mbps unlimited connection and cap secondary streams at 3 Mbps during calls or meetings.
- **Router Placement Diagnostics:** Walk the hardware room-to-room using live `RSRP` / `SINR` grades paired with local HTTP speed checks.
- **Extensible CPE Front-End:** Normalized parser architecture (`http.cgi`, `reqproc`, `goform`) acts as a clean companion skin for ZLT / Tozed / ZTE cellular gateways.

---

## Quick Start

### Prerequisites

- **Node.js 20+** and **npm**

### 1. Install dependencies

```bash
npm install
```

### 2. Run in development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.  
*(Or run `npm start` for Angular CLI's standalone dev server on [http://localhost:4200](http://localhost:4200).)*

### 3. Production build & SSR server

```bash
npm run build
npm run serve:ssr:app
```

By default the production Express SSR server listens on `http://localhost:4000` (set `PORT=3000` to serve on port 3000).

---

## Connecting to Your Real ZLT X17U Router

Browsers cannot query private LAN gateways (`192.168.1.1`) directly from a remotely hosted preview due to private-network and CORS restrictions. To link **Zeu-Fi** to your physical **Airtel 5G ZLT X17U**:

1. **Run locally** on a device connected to your Airtel Wi-Fi or Ethernet LAN (`npm install && npm run build && PORT=3000 npm run serve:ssr:app`).
2. *(Optional)* Copy `.env.example` to `.env` and pre-fill your gateway & admin password:

   ```env
   ZLT_ROUTER_URL="http://192.168.1.1"
   ZLT_ROUTER_PASSWORD="your-router-admin-password"
   ```

3. Open **Settings → Live Router Bridge** in the dashboard.
4. Enter your gateway IP/URL (`http://192.168.1.1`) and router admin password.
5. Click **Scan API** to auto-detect your router firmware protocol (`/cgi-bin/http.cgi`, `/reqproc/proc_get`, or `/goform/goform_get_cmd_process`) and discover active Web UI RPC commands, then click **Connect Live Router**.
   - **Session ID Fallback:** Already logged into `http://192.168.1.1` in another tab? Paste your active router `sessionId` directly into the bridge panel.
   - **Live Poll Diagnostics:** Expand the diagnostics console inside **Settings → Live Router Bridge** to inspect which firmware RPC UUIDs succeeded, returned `NO_AUTH`, or exposed live signal/traffic/battery/station keys.

> **Security Note:** `/api/zlt/*` enforces private-LAN IP validation (`192.168.x.x`, `10.x.x.x`, `172.16.x.x–172.31.x.x`, `localhost`) to block SSRF, keeps router credentials on the local Express server, and restricts write commands to a strict allowlist.

---

## Engineering Highlights & Problems Solved

During live testing against **ZLT X17U (`Software 4.1.25`)**, several undocumented hardware behaviors were uncovered and fixed (full write-up in [`docs/Zeu-Fi-Project-Documentation.pdf`](docs/Zeu-Fi-Project-Documentation.pdf)):

- **UUID RPC Auto-Discovery (`NO_AUTH` Fix):** Firmware `4.1.25` serves hashed UUID RPC commands inside Vite JS chunks over `/cgi-bin/http.cgi` rather than `/reqproc/*`. Built `extractViteChunkUrls()` and `analyzeZltScriptBundle()` to automatically locate `connectedDevice` / `networkMode` chunks, `sha256(token + password)` login logic, and active telemetry commands.
- **Eliminating the "459 Devices Connected" Bug:** Firmware configuration dropdown tables (`wifiWorkMode`) and empty `[{}]` rows previously parsed as fake stations; strict `isLikelyDeviceArray()` MAC/IP validation eliminated false clients.
- **Accurate `5 GHz` vs. `2.4 GHz` Band Tracking:** Expanded `detectDeviceWifiBand()` across 21 candidate firmware keys, radio interface names (`ra0`, `wl0`, `wlan2`), channels (`1–14` vs. `36–177`), and frequency bands (`2400` vs. `5000 MHz`).
- **Granular Live Capability Flags:** Added `hasLiveTraffic`, `hasLiveSignal`, `hasLiveBattery`, and `hasLiveDevices` so partial firmware responses degrade cleanly while local HTTP speed tests always measure live performance.
- **Zero-Overlap Companion Placement & Transparent Brand Integration:** Placed `BotCompanion` inside the desktop header runway (preventing card/CTA occlusion) and refined the sidebar splash logo using `mix-blend-multiply` for clean transparent blending.

---

## API Reference

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/speedtest/ping` | Lightweight latency / jitter check (`no-store`) |
| `GET /api/speedtest/download?kb=1536` | Streams incompressible random bytes (`128–2048 KB`) for accurate Mbps measurement |
| `POST /api/speedtest/upload` | Accepts raw binary payload (`<= 4 MB`) and reports received byte count |
| `GET /api/zlt/status` | Returns current live bridge connection status, protocol variant, and router URL |
| `POST /api/zlt/probe` | Probes router endpoints and scans firmware web chunks for login/status RPC commands |
| `POST /api/zlt/connect` | Authenticates with the local router (or attaches a `sessionId`) and captures initial telemetry |
| `GET /api/zlt/telemetry` | Polls normalized traffic, 5G signal, battery, Wi-Fi state, and connected device list |
| `POST /api/zlt/command` | Sends whitelisted commands (`REBOOT_DEVICE`, `SET_WIFI_INFO`, `SET_BEARER_PREFERENCE`, `SET_MAC_FILTER`, `SET_RADIO_SWITCH`, `SET_MOBILE_DATA_SWITCH`) |
| `POST /api/zlt/disconnect` | Clears the active router bridge session and returns to Demo Mode |

---

## Scripts & Testing

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Angular SSR dev server + Express APIs on port `3000` |
| `npm start` | Start Angular CLI dev server on port `4200` |
| `npm run build` | Compile production client and server bundles into `dist/` |
| `npm run serve:ssr:app` | Serve production SSR bundle via Node (`PORT=4000` by default) |
| `npm run lint` | Run Angular ESLint and HTML template checks |
| `npx --yes tsx --test src/app/logic/router-engine.test.ts src/server/zlt-bridge.test.ts` | Run `30` Node unit tests for throughput math, battery calculations, ZLT protocol parsing & security validation |

---

## Project Structure

```text
├── docs/
│   ├── Zeu-Fi-Project-Documentation.pdf  # 9-page Neo-Brutalist project dossier & chronicle
│   ├── dashboard-overview.png            # Updated Overview screenshot
│   ├── speed-signal.png                  # Updated Speed & 5G Signal screenshot
│   ├── devices-manager.png               # Updated Connected Devices screenshot
│   ├── battery-power.png                 # Updated Battery & Power Diagnostics screenshot
│   └── settings-bridge.png               # Updated Settings & Live Bridge screenshot
├── public/assets/aistudio/
│   └── Zeu-Fi_Router_Logo_Splash_fa1b5d57.png
└── src/
    ├── assets/images/                    # 3D Neo-Brutalist Zeu-Bots (Scout, Node, Volt)
    ├── app/
    │   ├── components/
    │   │   ├── battery-panel.ts          # Subsystem power breakdown & charge thresholds
    │   │   ├── battery-widget.ts         # Animated battery meter & Battery Saver toggle
    │   │   ├── bot-companion.ts          # Interactive 3D Zeu-Bots header runway & animations
    │   │   ├── devices-panel.ts          # Client search, band filters, rename, QoS & block
    │   │   ├── settings-panel.ts         # Wi-Fi, 5G, Guest Wi-Fi, PIN & Live Router Bridge UI
    │   │   ├── signal-panel.ts           # 5G NR RSRP/SINR/RSRQ diagnostics & speed test log
    │   │   ├── speed-gauge.ts            # 0–15 Mbps animated SVG speedometer & speed test runner
    │   │   └── throughput-chart.ts       # Real-time SVG traffic chart with hover inspection
    │   ├── logic/
    │   │   ├── router-engine.ts          # Pure throughput, battery, validation & SVG curve math
    │   │   └── router-engine.test.ts     # Node unit tests for core dashboard logic
    │   └── services/
    │       └── router-state.ts           # Signal-based state store, live polling & localStorage sync
    ├── server/
    │   ├── zlt-bridge.ts                 # ZLT X17U http.cgi/reqproc/goform client, scanner & parser
    │   └── zlt-bridge.test.ts            # Node unit tests for ZLT protocol, bands & URL validation
    └── server.ts                         # Express 5 SSR host, HTTP speed test & ZLT bridge APIs
```
