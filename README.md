<div align="center">

# zeu-fi

**Interactive command console for your Airtel 5G router (`ZLT X17U`) on a 15 Mbps unlimited monthly plan.**

Monitor live throughput, run real HTTP speed tests, manage `5 GHz` / `2.4 GHz` clients, track battery backup health, and bridge directly to your local ZLT X17U gateway.

[![Angular](https://img.shields.io/badge/Angular-21-1F1D1A?style=flat-square&logo=angular&logoColor=FFBE91)](https://angular.dev)
[![Express](https://img.shields.io/badge/Express-5-1F1D1A?style=flat-square&logo=express&logoColor=CFEBFF)](https://expressjs.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-1F1D1A?style=flat-square&logo=tailwindcss&logoColor=FFDDB0)](https://tailwindcss.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-1F1D1A?style=flat-square&logo=typescript&logoColor=FFFCE1)](https://www.typescriptlang.org)

[Features](#features) · [Screenshots](#screenshots) · [Quick Start](#quick-start) · [Live ZLT X17U Bridge](#connecting-to-your-real-zlt-x17u-router) · [API Reference](#api-reference) · [Project Structure](#project-structure)

<br />

<img src="docs/dashboard-overview.png" alt="zeu-fi Airtel 5G Overview Dashboard" width="100%" />

</div>

---

## Features

| Area | What It Does |
| :--- | :--- |
| **Overview & Speed Gauge** | Animated `0–15 Mbps` speedometer arc, live `1.5s` SVG dual-curve traffic chart with hover inspection, peak/average stats, and plan-ceiling indicator. |
| **Real HTTP Speed Test** | Built-in `/api/speedtest/*` Express endpoints measure round-trip ping, jitter, streaming download Mbps, and upload throughput on your active network. |
| **5G NR Signal Diagnostics** | Sub-6 `n78` (`3500 MHz`) `RSRP`, `SINR`, and `RSRQ` quality scoring, tower/frequency telemetry, per-client plan share bars, and historical test log. |
| **Connected Devices** | Search by hostname, IP, or MAC; filter by `5 GHz` / `2.4 GHz` or active/blocked status; rename clients inline; assign QoS priority (`Auto`, `High Priority`, `Cap at 3 Mbps`); and block/unblock devices. |
| **Battery & Power Backup** | Animated `5000 mAh` charge gauge, AC vs. battery runtime estimator, temperature & health telemetry, subsystem mA breakdown, charge cap (`80%` / `90%` / `100%`), and Battery Saver mode. |
| **ZLT X17U Live Router Bridge** | Server-side `/api/zlt/*` bridge supporting **ZLT X17U Software `4.1.25`** (`/cgi-bin/http.cgi` JSON/UUID RPC with firmware script auto-discovery, SHA-256 salted login & auto-reauth) as well as `/reqproc/*` and `/goform/*` routers, with Demo Mode fallback when offline or cloud-hosted. |
| **Router Settings** | Reactive forms with validation for Primary Wi-Fi SSID/password, security protocol (`WPA2/WPA3`, `WPA3-Personal`, `WPA2-Personal`), radio band, 5G/LTE mode, `10 Mbps` limiter, Guest Wi-Fi, Admin PIN, factory reset, and router reboot. |

---

## Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Speed &amp; 5G Signal Diagnostics</strong><br /><br />
      <img src="docs/speed-signal.png" alt="Speed and 5G Signal Diagnostics view" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Connected Devices Manager</strong><br /><br />
      <img src="docs/devices-manager.png" alt="Connected Devices Manager view" width="100%" />
    </td>
  </tr>
</table>

---

## Color Palette

Designed around a warm, high-contrast pastel palette for effortless readability across desktop and mobile viewports:

| Swatch | Hex | Role |
| :--- | :--- | :--- |
| **Warm Ivory** | `#FFFCE1` | Dominant workspace canvas |
| **Soft Sand** | `#FFDDB0` | Active navigation & quick-control surfaces |
| **Warm Peach** | `#FFBE91` | Upload curve, battery accents & warning states |
| **Sky Mist** | `#CFEBFF` | 5G signal telemetry, download area & bridge status |
| **Charcoal Ink** | `#1F1D1A` | Primary typography, active toggles & action buttons |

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
*(Or run `npm start` for Angular CLI's default port at [http://localhost:4200](http://localhost:4200).)*

### 3. Production build & SSR server

```bash
npm run build
npm run serve:ssr:app
```

By default the production Express SSR server listens on `http://localhost:4000` (set `PORT=3000` to override).

---

## Connecting to Your Real ZLT X17U Router

Browsers cannot directly query private LAN gateways (`192.168.1.1`) from a remotely hosted website due to private-network and CORS restrictions. To link **zeu-fi** to your physical **Airtel 5G ZLT X17U**:

1. **Run locally** on a computer connected to your Airtel 5G Wi-Fi or Ethernet LAN (`npm install && npm run dev` or `npm run build && npm run serve:ssr:app`).
2. *(Optional)* Copy `.env.example` to `.env` and pre-fill your gateway & admin password:

   ```env
   ZLT_ROUTER_URL="http://192.168.1.1"
   ZLT_ROUTER_PASSWORD="your-router-admin-password"
   ```

3. Open **Settings → Live Router Bridge** in the dashboard.
4. Enter your gateway IP/URL (for example `http://192.168.1.1`) and router admin password (`admin` account).
5. Click **Scan API** to auto-detect your router firmware protocol (`/cgi-bin/http.cgi`, `/reqproc/proc_get`, or `/goform/goform_get_cmd_process`) and discover active Web UI RPC commands, then click **Connect Live Router**.
   - **Session ID Fallback:** If you are already logged into `http://192.168.1.1` in another browser tab, you can also paste your active router `sessionId` into the bridge panel.
   - **Live Poll Diagnostics:** Expand the diagnostics console inside **Settings → Live Router Bridge** to inspect which firmware command UUIDs succeeded, returned `NO_AUTH`, or exposed live signal/traffic/battery/station keys.

> **Security Note:** `/api/zlt/*` enforces private-LAN URL validation (`192.168.x.x`, `10.x.x.x`, `172.16.x.x–172.31.x.x`, `localhost`) to prevent SSRF, keeps router credentials on the local Express server, and whitelists supported control commands.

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
| `npx --yes tsx --test src/app/logic/router-engine.test.ts src/server/zlt-bridge.test.ts` | Run Node unit tests for throughput math, battery calculations, ZLT protocol parsing & security validation |

---

## Project Structure

```text
├── docs/                              # Documentation screenshots referenced in README.md
│   ├── dashboard-overview.png
│   ├── speed-signal.png
│   └── devices-manager.png
└── src/
    ├── app/
    │   ├── components/
    │   │   ├── battery-panel.ts       # Subsystem power breakdown & charge threshold controls
    │   │   ├── battery-widget.ts      # Animated battery meter & Battery Saver toggle
    │   │   ├── devices-panel.ts       # Client search, band filters, rename, throttle & block
    │   │   ├── settings-panel.ts      # Wi-Fi, 5G, Guest Wi-Fi, PIN & Live Router Bridge UI
    │   │   ├── signal-panel.ts        # 5G NR RSRP/SINR/RSRQ diagnostics & speed test log
    │   │   ├── speed-gauge.ts         # 0–15 Mbps animated SVG speedometer & speed test runner
    │   │   └── throughput-chart.ts    # Real-time SVG traffic chart with hover inspection
    │   ├── logic/
    │   │   ├── router-engine.ts       # Pure throughput, battery, validation & SVG curve math
    │   │   └── router-engine.test.ts  # Node unit tests for core dashboard logic
    │   └── services/
    │       └── router-state.ts        # Signal-based state store, live polling & localStorage sync
    ├── server/
    │   ├── zlt-bridge.ts              # ZLT X17U http.cgi/reqproc/goform client, scanner & parser
    │   └── zlt-bridge.test.ts         # Node unit tests for ZLT protocol, bands & URL validation
    └── server.ts                      # Express 5 SSR host, HTTP speed test & ZLT bridge APIs
```
