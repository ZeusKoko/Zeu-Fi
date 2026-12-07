<div align="center">

# zeu-fi

**Interactive command console for your Airtel 5G router (`ZLT X17U`) on a 15 Mbps unlimited monthly plan.**

Monitor live throughput, run real HTTP speed tests, manage connected devices, track battery backup health, and bridge directly to your local ZLT X17U gateway.

[![Angular](https://img.shields.io/badge/Angular-21-1F1D1A?style=flat-square&logo=angular&logoColor=FFBE91)](https://angular.dev)
[![Express](https://img.shields.io/badge/Express-5-1F1D1A?style=flat-square&logo=express&logoColor=CFEBFF)](https://expressjs.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-1F1D1A?style=flat-square&logo=tailwindcss&logoColor=FFDDB0)](https://tailwindcss.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-1F1D1A?style=flat-square&logo=typescript&logoColor=FFFCE1)](https://www.typescriptlang.org)

</div>

---

## Color Palette

Designed around a warm, high-contrast pastel system for effortless all-day readability:

| Swatch | Hex | Role |
| :--- | :--- | :--- |
| Warm Ivory | `#FFFCE1` | Dominant workspace canvas |
| Soft Sand | `#FFDDB0` | Active navigation & quick-control surfaces |
| Warm Peach | `#FFBE91` | Upload curve, battery accents & warning states |
| Sky Mist | `#CFEBFF` | 5G signal telemetry, download area & bridge status |

---

## Features

- **Live Speed Gauge & Traffic Monitor** — Animated 0–15 Mbps speedometer arc and real-time SVG dual-curve chart with hover sample inspection, pause/resume controls, and 15 Mbps plan-cap visualization.
- **Real HTTP Speed Test** — Built-in `/api/speedtest/*` Express endpoints measure actual round-trip ping, jitter, streaming download Mbps, and upload Mbps over your active connection.
- **Connected Devices Manager** — Search by device name, IP, or MAC address, filter by `5 GHz` / `2.4 GHz` or active/blocked status, rename clients inline, assign per-device bandwidth priority (`Auto`, `High Priority`, `Cap at 3 Mbps`), and block or unblock devices.
- **Battery & Power Telemetry** — Animated charge meter with charging shimmer, AC vs. battery simulation toggle, estimated backup runtime calculator, subsystem mA power breakdown, charge threshold (`80%` / `90%` / `100%`), and Battery Saver mode.
- **5G NR Diagnostics** — Sub-6 `n78` (`3500 MHz`) RSRP, SINR, and RSRQ quality scoring, per-client plan capacity share bars, and historical speed test log.
- **ZLT X17U Local Router Bridge** — Server-side `/api/zlt/*` Express bridge supporting Tozed/ZLT nonce + SHA-256 challenge authentication (`/reqproc/proc_get`, `/reqproc/proc_post`) with private-LAN SSRF protection and seamless fallback to Demo Simulation mode when hosted remotely.
- **Persistent Router Settings** — Reactive forms with validation for Primary Wi-Fi SSID/password, security mode (`WPA2/WPA3`, `WPA3-Personal`, `WPA2-Personal`), radio band (`Dual-Band`, `5 GHz Only`, `2.4 GHz Only`), 5G/LTE mode, 10 Mbps bandwidth limiter, Guest Wi-Fi, Admin PIN, factory reset, and router reboot.

---

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Run in development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 3. Production build & SSR server

```bash
npm run build
npm run serve:ssr:app
```

---

## Connecting to Your Real ZLT X17U Router

Browsers cannot directly query private LAN hardware (`192.168.1.1`) from a cloud-hosted page due to private network and CORS restrictions. To connect **zeu-fi** to your physical **Airtel 5G ZLT X17U**:

1. Run **zeu-fi** on a computer or Raspberry Pi connected to your Airtel 5G Wi-Fi or LAN.
2. Open **Settings → Live Router Bridge** in the dashboard.
3. Enter your router gateway URL (e.g., `http://192.168.1.1` or `http://192.168.0.1`) and ZLT admin password, or pre-configure optional environment variables:

```env
ZLT_ROUTER_URL="http://192.168.1.1"
ZLT_ROUTER_PASSWORD="your-router-admin-password"
```

4. Click **Connect Live Router** to switch telemetry polling and Wi-Fi/reboot/device-block commands to your live hardware.

---

## Scripts & Testing

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Angular SSR dev server with Express API routes on port `3000` |
| `npm run build` | Build production client and server bundles into `dist/` |
| `npm run serve:ssr:app` | Serve production SSR app and API routes via Node |
| `npm run lint` | Run Angular ESLint and template accessibility checks |
| `npx tsx --test src/app/logic/router-engine.test.ts src/server/zlt-bridge.test.ts` | Run unit tests for throughput math, battery runtime, validation, and ZLT bridge parsing |

---

## Project Structure

```text
src/
├── app/
│   ├── components/
│   │   ├── battery-panel.ts       # Subsystem power breakdown & charge threshold controls
│   │   ├── battery-widget.ts      # Animated battery meter & Battery Saver switch
│   │   ├── devices-panel.ts       # Client search, band filters, rename, throttle & block
│   │   ├── settings-panel.ts      # Wi-Fi, 5G, Guest Wi-Fi, PIN & ZLT Bridge settings
│   │   ├── signal-panel.ts        # 5G NR RSRP/SINR diagnostics & speed test history
│   │   ├── speed-gauge.ts         # 0–15 Mbps animated SVG speedometer & test runner
│   │   └── throughput-chart.ts    # Real-time SVG traffic chart with hover inspection
│   ├── logic/
│   │   ├── router-engine.ts       # Pure throughput, battery, validation & SVG path math
│   │   └── router-engine.test.ts  # Node unit tests for core dashboard logic
│   └── services/
│       └── router-state.ts        # Signal-based state, live polling & localStorage sync
├── server/
│   ├── zlt-bridge.ts              # ZLT X17U nonce SHA-256 auth, LAN guard & parser
│   └── zlt-bridge.test.ts         # Node unit tests for ZLT protocol & URL validation
└── server.ts                      # Express 5 SSR host, speed test & ZLT bridge APIs
```
