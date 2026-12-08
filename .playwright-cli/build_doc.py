import base64
from pathlib import Path

ROOT = Path('.')

def b64_uri(rel_path: str) -> str:
    p = ROOT / rel_path
    ext = p.suffix.lower().lstrip('.')
    mime = 'image/png' if ext == 'png' else 'image/jpeg'
    data = base64.b64encode(p.read_bytes()).decode('ascii')
    return f'data:{mime};base64,{data}'

imgs = {
    'logo': b64_uri('public/assets/aistudio/Zeu-Fi_Router_Logo_Splash_fa1b5d57.png'),
    'scout': b64_uri('src/assets/images/zeubot_scout_1796741173168.jpg'),
    'node': b64_uri('src/assets/images/zeubot_node_1796741180868.jpg'),
    'volt': b64_uri('src/assets/images/zeubot_volt_1796741189063.jpg'),
    'overview': b64_uri('docs/dashboard-overview.png'),
    'speed': b64_uri('docs/speed-signal.png'),
    'devices': b64_uri('docs/devices-manager.png'),
    'battery': b64_uri('docs/battery-power.png'),
    'settings': b64_uri('docs/settings-bridge.png'),
}

TOTAL_PAGES = 9

html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Zeu-Fi — Complete Project Documentation &amp; Engineering Dossier</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Outfit:wght@500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page {{
      size: A4;
      margin: 8mm 10mm 8mm 10mm;
    }}

    :root {{
      --ivory: #FFFCE1;
      --sand: #FFDDB0;
      --peach: #FFBE91;
      --sky: #CFEBFF;
      --ink: #1F1D1A;
      --muted: #57524A;
      --card: #FFFDF7;
      --dot: #D9CFAF;
    }}

    * {{
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }}

    html, body {{
      margin: 0;
      padding: 0;
      font-family: 'Outfit', system-ui, -apple-system, sans-serif;
      color: var(--ink);
      background-color: var(--ivory);
      background-image: radial-gradient(var(--dot) 1.05px, transparent 1.05px);
      background-size: 16px 16px;
      font-size: 9.6pt;
      line-height: 1.42;
    }}

    code, pre, .mono {{
      font-family: 'JetBrains Mono', ui-monospace, monospace;
    }}

    .page {{
      position: relative;
      width: 100%;
      height: 277mm;
      padding: 2mm 1mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
    }}

    .page-break {{
      break-before: page;
      page-break-before: always;
    }}

    /* Neo-Brutalist Primitives */
    .nb-card {{
      background: var(--card);
      border: 2px solid var(--ink);
      border-radius: 13px;
      box-shadow: 4px 4px 0px var(--ink);
      padding: 12px 14px;
    }}

    .nb-card-sand {{
      background: var(--sand);
      border: 2px solid var(--ink);
      border-radius: 13px;
      box-shadow: 4px 4px 0px var(--ink);
      padding: 12px 14px;
    }}

    .nb-card-peach {{
      background: var(--peach);
      border: 2px solid var(--ink);
      border-radius: 13px;
      box-shadow: 4px 4px 0px var(--ink);
      padding: 12px 14px;
    }}

    .nb-card-sky {{
      background: var(--sky);
      border: 2px solid var(--ink);
      border-radius: 13px;
      box-shadow: 4px 4px 0px var(--ink);
      padding: 12px 14px;
    }}

    .nb-tile {{
      background: var(--ivory);
      border: 2px solid var(--ink);
      border-radius: 10px;
      box-shadow: 2.5px 2.5px 0px var(--ink);
      padding: 9px 11px;
    }}

    .nb-tag {{
      display: inline-block;
      font-family: 'JetBrains Mono', monospace;
      font-size: 7.2pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 2px 7px;
      border: 1.5px solid var(--ink);
      border-radius: 6px;
      background: var(--ivory);
      color: var(--ink);
      box-shadow: 2px 2px 0px var(--ink);
      white-space: nowrap;
    }}

    .nb-tag.sky {{ background: var(--sky); }}
    .nb-tag.peach {{ background: var(--peach); }}
    .nb-tag.sand {{ background: var(--sand); }}
    .nb-tag.ink {{ background: var(--ink); color: var(--ivory); }}

    .page-header {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid var(--ink);
      padding-bottom: 5px;
      margin-bottom: 10px;
    }}

    .page-header-left {{
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 8.3pt;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-transform: uppercase;
    }}

    .page-header-left img {{
      height: 20px;
      width: auto;
      mix-blend-mode: multiply;
    }}

    .page-footer {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-top: 2px solid var(--ink);
      padding-top: 5px;
      margin-top: 8px;
      font-size: 7.8pt;
      color: var(--muted);
      font-family: 'JetBrains Mono', monospace;
      shrink: 0;
    }}

    h1 {{
      font-size: 26pt;
      line-height: 1.05;
      font-weight: 800;
      margin: 0;
      letter-spacing: -0.02em;
    }}

    h2 {{
      font-size: 15.2pt;
      line-height: 1.15;
      font-weight: 800;
      margin: 0 0 6px 0;
      letter-spacing: -0.015em;
    }}

    h3 {{
      font-size: 11pt;
      line-height: 1.22;
      font-weight: 800;
      margin: 0 0 4px 0;
    }}

    p {{
      margin: 0 0 6px 0;
    }}

    p:last-child {{
      margin-bottom: 0;
    }}

    .grid-2 {{
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }}

    .grid-3 {{
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 10px;
    }}

    .grid-4 {{
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 9px;
    }}

    .swatch-box {{
      height: 22px;
      border: 2px solid var(--ink);
      border-radius: 6px;
      margin-bottom: 4px;
    }}

    .shot-frame {{
      background: var(--card);
      border: 2px solid var(--ink);
      border-radius: 12px;
      box-shadow: 4px 4px 0px var(--ink);
      overflow: hidden;
    }}

    .shot-frame img {{
      display: block;
      width: 100%;
      height: auto;
      border-bottom: 2px solid var(--ink);
    }}

    .shot-caption {{
      padding: 7px 10px;
      font-size: 8.2pt;
    }}

    table.nb-table {{
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      border: 2px solid var(--ink);
      border-radius: 10px;
      overflow: hidden;
      background: var(--card);
      font-size: 8.2pt;
    }}

    table.nb-table th {{
      background: var(--sand);
      text-align: left;
      padding: 6px 8px;
      font-weight: 800;
      border-bottom: 2px solid var(--ink);
      border-right: 1.5px solid var(--ink);
    }}

    table.nb-table th:last-child,
    table.nb-table td:last-child {{
      border-right: none;
    }}

    table.nb-table td {{
      padding: 5.5px 8px;
      border-bottom: 1.5px solid var(--ink);
      border-right: 1.5px solid var(--ink);
      vertical-align: top;
    }}

    table.nb-table tr:last-child td {{
      border-bottom: none;
    }}

    ul.nb-list {{
      margin: 3px 0 0 0;
      padding-left: 15px;
    }}

    ul.nb-list li {{
      margin-bottom: 3px;
    }}

    .timeline-row {{
      display: grid;
      grid-template-columns: 76px 1fr;
      gap: 10px;
      align-items: stretch;
      margin-bottom: 8px;
    }}

    .timeline-badge {{
      border: 2px solid var(--ink);
      border-radius: 10px;
      box-shadow: 3px 3px 0px var(--ink);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 5px;
      font-weight: 800;
      font-size: 8pt;
    }}

    .bot-avatar {{
      width: 82px;
      height: 82px;
      object-fit: contain;
      mix-blend-mode: multiply;
      display: block;
      margin: 0 auto 6px auto;
    }}

    .code-box {{
      background: var(--ink);
      color: var(--ivory);
      border: 2px solid var(--ink);
      border-radius: 8px;
      padding: 6px 9px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 7.5pt;
      line-height: 1.38;
      white-space: pre-wrap;
    }}

    .arch-node {{
      border: 2px solid var(--ink);
      border-radius: 10px;
      box-shadow: 3px 3px 0px var(--ink);
      padding: 8px 9px;
      text-align: center;
      font-size: 8.2pt;
    }}
  </style>
</head>
<body>

  <!-- ==================== PAGE 1: COVER & EXECUTIVE BRIEF ==================== -->
  <section class="page">
    <div>
      <div class="nb-card-sand" style="padding: 14px 18px; margin-bottom: 10px;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:14px;">
          <div style="flex:1;">
            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
              <span class="nb-tag ink">PROJECT DOSSIER · DRAFT 1.0</span>
              <span class="nb-tag sky">ZLT X17U · FW 4.1.25</span>
              <span class="nb-tag peach">NEO-BRUTALIST EDITION</span>
            </div>
            <h1 style="font-size:28pt; margin-bottom:5px;">Zeu-Fi</h1>
            <p style="font-size:11.5pt; font-weight:700; color:var(--ink); margin-bottom:5px;">
              Airtel 5G Router Command Console &amp; Live Hardware Telemetry Bridge
            </p>
            <p style="font-size:8.9pt; color:var(--muted);">
              Complete documentation covering product vision, full chronological journey from initial concept to present build, technical architecture, hardware debugging post-mortem, and real-world applications.
            </p>
          </div>
          <div style="width:128px; text-align:center; shrink:0;">
            <img src="{imgs['logo']}" alt="Zeu-Fi Router Logo" style="width:118px; height:auto; mix-blend-mode:multiply; display:block; margin:0 auto;" />
            <div class="mono" style="font-size:7.2pt; font-weight:700; margin-top:4px;">15 MBPS UNLIMITED PLAN</div>
          </div>
        </div>
      </div>

      <div class="grid-4" style="margin-bottom:10px;">
        <div class="nb-card-sky" style="padding:9px 11px;">
          <div class="mono" style="font-size:7pt; font-weight:700;">PLAN CEILING</div>
          <div style="font-size:15pt; font-weight:800;">15.0 Mbps</div>
          <div style="font-size:7.6pt; color:var(--muted);">Unlimited 5G calibrated gauge</div>
        </div>
        <div class="nb-card-sand" style="padding:9px 11px;">
          <div class="mono" style="font-size:7pt; font-weight:700;">HARDWARE TARGET</div>
          <div style="font-size:15pt; font-weight:800;">ZLT X17U</div>
          <div style="font-size:7.6pt; color:var(--muted);">Firmware 4.1.25 + legacy APIs</div>
        </div>
        <div class="nb-card-peach" style="padding:9px 11px;">
          <div class="mono" style="font-size:7pt; font-weight:700;">STACK CORE</div>
          <div style="font-size:15pt; font-weight:800;">NG 21 + Ex 5</div>
          <div style="font-size:7.6pt; color:var(--muted);">Zoneless Signals &amp; SSR Proxy</div>
        </div>
        <div class="nb-card" style="padding:9px 11px;">
          <div class="mono" style="font-size:7pt; font-weight:700;">VERIFIED TESTS</div>
          <div style="font-size:15pt; font-weight:800;">30 / 30 Pass</div>
          <div style="font-size:7.6pt; color:var(--muted);">Node test suite, lint &amp; UI check</div>
        </div>
      </div>

      <div class="nb-card" style="margin-bottom:10px; padding:11px 14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
          <h2 style="margin:0; font-size:14pt;">What Is This Project?</h2>
          <span class="nb-tag sand">PLAIN-LANGUAGE OVERVIEW</span>
        </div>
        <p style="font-size:8.9pt;">
          <strong>Zeu-Fi</strong> is a purpose-built command console and local gateway bridge for managing an <strong>Airtel 5G wireless router (ZLT X17U)</strong> running on a <strong>15 Mbps unlimited monthly plan</strong>. Stock telecom admin portals are typically slow on phones, overloaded with raw hexadecimal fields, and blind to real monthly bandwidth caps.
        </p>
        <p style="font-size:8.9pt;">
          Instead of forcing users to decipher cryptic tables inside <span class="mono">192.168.1.1</span>, Zeu-Fi turns router management into a crisp, warm <strong>Neo-Brutalist control room</strong> featuring plan-aware throughput curves, live HTTP speed tests, 5G NR radio diagnostics (<span class="mono">n78 / 3500 MHz</span>), per-device band &amp; QoS control, UPS battery telemetry, and three interactive 3D mini-robot companions (<strong>Scout</strong>, <strong>Node</strong>, and <strong>Volt</strong>) — plus a zero-setup Demo Mode when used offline or remotely.
        </p>
      </div>

      <div class="shot-frame">
        <div style="background:#FFFDF7; padding:6px; border-bottom:2px solid var(--ink); text-align:center;">
          <img src="{imgs['overview']}" alt="Zeu-Fi Overview Dashboard" style="width:auto; max-width:100%; height:93mm; margin:0 auto; border:1.5px solid var(--ink); border-radius:6px;" />
        </div>
        <div class="shot-caption" style="display:flex; justify-content:space-between; align-items:center; background:var(--ivory);">
          <span><strong>Figure 1.1:</strong> Live Neo-Brutalist Overview Dashboard — Speedometer arc, SVG traffic monitor, battery backup, client list, and Scout companion.</span>
          <span class="nb-tag sky">DESKTOP 1440×900</span>
        </div>
      </div>
    </div>

    <div class="page-footer">
      <span>ZEU-FI PROJECT DOCUMENTATION</span>
      <span>DATE: DEC 08, 2026</span>
      <span>PAGE 1 OF {TOTAL_PAGES}</span>
    </div>
  </section>

  <!-- ==================== PAGE 2: WHAT IT DOES & HOW IT CAN BE APPLIED ==================== -->
  <section class="page page-break">
    <div>
      <div class="page-header">
        <div class="page-header-left">
          <img src="{imgs['logo']}" alt="Zeu-Fi" />
          <span>Zeu-Fi · Capabilities &amp; Applications</span>
        </div>
        <span class="nb-tag sky">SECTION 01 · FUNCTIONALITY</span>
      </div>

      <h2>What Zeu-Fi Does (For Everyday Users &amp; Engineers)</h2>
      <p style="margin-bottom:9px; font-size:9.1pt;">
        Everything in Zeu-Fi focuses on turning capped-bandwidth 5G hardware telemetry into fast, human-friendly answers: who is saturating the 15 Mbps pipe, how healthy the cellular tower link is, and how long the router lasts on battery backup.
      </p>

      <div class="grid-2" style="margin-bottom:10px;">
        <div class="nb-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <h3>1. Plan-Aware Speed &amp; Traffic</h3>
            <span class="nb-tag sky">OVERVIEW</span>
          </div>
          <ul class="nb-list" style="font-size:8.6pt;">
            <li><strong>0–15 Mbps Gauge:</strong> Custom SVG speedometer calibrated directly to the 15 Mbps unlimited ceiling (instead of misleading 1 Gbps charts).</li>
            <li><strong>1.5s Live Traffic Chart:</strong> Interactive dual-curve SVG timeline (Download in Sky Mist, Upload in Warm Peach) with hover scrubbing, Peak/Avg stats, and Pause/Resume.</li>
            <li><strong>Real HTTP Speed Tests:</strong> Built-in Express endpoints stream random uncompressible binary chunks to measure live ping, jitter, download, and upload Mbps.</li>
          </ul>
        </div>

        <div class="nb-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <h3>2. Connected Devices &amp; QoS</h3>
            <span class="nb-tag sand">CLIENTS</span>
          </div>
          <ul class="nb-list" style="font-size:8.6pt;">
            <li><strong>Dual-Band Awareness:</strong> Filter connected clients across <strong>5 GHz</strong>, <strong>2.4 GHz</strong>, Active, or Blocked states in one click.</li>
            <li><strong>Inline Client Controls:</strong> Rename cryptic MAC hostnames inline, search by name/IP/MAC, assign <em>High Priority</em>, <em>Auto</em>, or <em>Cap at 3 Mbps</em>, and block/unblock instantly.</li>
            <li><strong>Plan Share Bars:</strong> Visual breakdown showing exactly which laptop, TV, phone, or console is using the 15 Mbps ceiling.</li>
          </ul>
        </div>

        <div class="nb-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <h3>3. 5G NR Signal &amp; Tower Telemetry</h3>
            <span class="nb-tag peach">RF DIAGNOSTICS</span>
          </div>
          <ul class="nb-list" style="font-size:8.6pt;">
            <li><strong>Sub-6 n78 Metrics:</strong> Live <span class="mono">RSRP (dBm)</span>, <span class="mono">SINR (dB)</span>, <span class="mono">RSRQ (dB)</span>, carrier frequency (<span class="mono">3500 MHz</span>), and serving cell <span class="mono">CELL_ID</span>.</li>
            <li><strong>Instant Health Grading:</strong> Automatic RF quality scoring (<em>Excellent</em>, <em>Good</em>, <em>Fair</em>, <em>Weak</em>) so users can position the router for best reception.</li>
            <li><strong>Benchmark History Log:</strong> Timestamped speed test runs persisted across browser reloads.</li>
          </ul>
        </div>

        <div class="nb-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <h3>4. Power Backup &amp; ZLT X17U Bridge</h3>
            <span class="nb-tag ink">HARDWARE</span>
          </div>
          <ul class="nb-list" style="font-size:8.6pt;">
            <li><strong>5000 mAh Backup Analytics:</strong> Live charge %, AC/Battery simulation toggle, °C thermals, health cycles, subsystem mA draw, and charge caps (80% / 90% / 100%).</li>
            <li><strong>Live Gateway Bridge:</strong> Express server proxy talks to <span class="mono">192.168.1.1</span> with automatic firmware scanner, salted SHA-256 auth, and session reuse.</li>
            <li><strong>Zero-Setup Demo Mode:</strong> Works seamlessly in cloud demos or offline development using realistic telemetry simulation.</li>
          </ul>
        </div>
      </div>

      <div class="nb-card-sand" style="padding:12px 14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <h2 style="margin:0;">How This Project Can Be Applied</h2>
          <span class="nb-tag">REAL-WORLD USE CASES</span>
        </div>
        <div class="grid-2" style="gap:9px;">
          <div class="nb-tile">
            <h3>Home &amp; Remote-Work 5G Hub</h3>
            <p style="font-size:8.5pt;">Households on capped 15–30 Mbps Fixed Wireless plans can spot background smart-TV or console downloads instantly, cap secondary devices at 3 Mbps during video calls, and monitor battery runtime during power outages.</p>
          </div>
          <div class="nb-tile">
            <h3>CPE Router UI Replacement Layer</h3>
            <p style="font-size:8.5pt;">Because <span class="mono">zlt-bridge.ts</span> normalizes multiple router dialects (<span class="mono">http.cgi</span>, <span class="mono">reqproc</span>, <span class="mono">goform</span>), Zeu-Fi acts as an extensible modern skin for ZLT, Tozed, and ZTE-based cellular gateways.</p>
          </div>
          <div class="nb-tile">
            <h3>RF Placement &amp; Support Diagnostic Tool</h3>
            <p style="font-size:8.5pt;">Installers or homeowners can walk the router room-to-room watching live RSRP/SINR grades and triggering local HTTP speed tests to lock in optimal window placement without external speed sites.</p>
          </div>
          <div class="nb-tile">
            <h3>Reference Architecture for Angular + IoT</h3>
            <p style="font-size:8.5pt;">Demonstrates production engineering patterns: SSR-safe Angular 21 Signals, Express 5 private-LAN SSRF protection, zero-CORS local device proxying, pure unit-tested domain logic, and Neo-Brutalist UI craft.</p>
          </div>
        </div>
      </div>
    </div>

    <div class="page-footer">
      <span>ZEU-FI PROJECT DOCUMENTATION</span>
      <span>CAPABILITIES &amp; APPLICATIONS</span>
      <span>PAGE 2 OF {TOTAL_PAGES}</span>
    </div>
  </section>

  <!-- ==================== PAGE 3: FULL CHRONOLOGICAL STORY (IDEA -> NOW) ==================== -->
  <section class="page page-break">
    <div>
      <div class="page-header">
        <div class="page-header-left">
          <img src="{imgs['logo']}" alt="Zeu-Fi" />
          <span>Zeu-Fi · Evolution Timeline</span>
        </div>
        <span class="nb-tag peach">SECTION 02 · FULL CHRONICLE</span>
      </div>

      <h2>From First Idea to Present Build: The Complete Journey</h2>
      <p style="margin-bottom:9px; font-size:9pt;">
        Zeu-Fi evolved iteratively across five distinct engineering and design chapters — starting as a focused dashboard concept for a capped 15 Mbps Airtel 5G router, moving into deep firmware reverse-engineering on real physical hardware, and culminating in a custom Neo-Brutalist brand and animated bot crew.
      </p>

      <div class="timeline-row">
        <div class="timeline-badge" style="background:var(--sky);">
          <span class="mono" style="font-size:6.8pt;">PHASE 01</span>
          <span>CONCEPT &amp; CORE</span>
        </div>
        <div class="nb-card" style="padding:9px 12px;">
          <h3>Genesis: Taming the 15 Mbps Unlimited 5G Plan</h3>
          <p style="font-size:8.4pt;">
            Started with a practical goal: replace the clunky stock web interface of the Airtel 5G router with a fast, calm dashboard built specifically around a <strong>15 Mbps unlimited monthly ceiling</strong>. We decoupled all math into a pure engine (<span class="mono">router-engine.ts</span>), built a Signal-driven reactive store (<span class="mono">router-state.ts</span>) with <span class="mono">localStorage</span> persistence, and crafted custom SVG speed gauges, traffic curves, device controls, battery estimator, and settings panels.
          </p>
        </div>
      </div>

      <div class="timeline-row">
        <div class="timeline-badge" style="background:var(--sand);">
          <span class="mono" style="font-size:6.8pt;">PHASE 02</span>
          <span>REAL SPEED &amp; BRIDGE</span>
        </div>
        <div class="nb-card" style="padding:9px 12px;">
          <h3>Live HTTP Speed Tests &amp; Server-Side Router Proxy</h3>
          <p style="font-size:8.4pt;">
            Added real Express 5 API endpoints (<span class="mono">/api/speedtest/ping</span>, <span class="mono">download</span>, <span class="mono">upload</span>) backed by pre-generated incompressible <span class="mono">crypto.randomBytes</span> so users can benchmark actual connection performance without third-party trackers. Simultaneously, we built <span class="mono">zlt-bridge.ts</span> to let local deployments authenticate with <span class="mono">http://192.168.1.1</span> safely without browser CORS rejections.
          </p>
        </div>
      </div>

      <div class="timeline-row">
        <div class="timeline-badge" style="background:var(--peach);">
          <span class="mono" style="font-size:6.8pt;">PHASE 03</span>
          <span>HARDWARE FIXES</span>
        </div>
        <div class="nb-card" style="padding:9px 12px;">
          <h3>Reverse-Engineering ZLT X17U Firmware 4.1.25</h3>
          <p style="font-size:8.4pt;">
            Real hardware testing uncovered critical surprises: the unit used <strong>JSON UUID commands over <span class="mono">/cgi-bin/http.cgi</span></strong> rather than ZTE <span class="mono">/reqproc/*</span>, initially returning <span class="mono">NO_AUTH</span>, reporting <strong>459 phantom devices</strong>, mislabeling 2.4 GHz phones as 5 GHz, and omitting live traffic/battery keys. We engineered an automated firmware JS chunk analyzer, live diagnostics log, strict device-array validators, multi-signal band detection, and honest capability flags.
          </p>
        </div>
      </div>

      <div class="timeline-row">
        <div class="timeline-badge" style="background:var(--ivory);">
          <span class="mono" style="font-size:6.8pt;">PHASE 04</span>
          <span>DOCS &amp; TESTING</span>
        </div>
        <div class="nb-card" style="padding:9px 12px;">
          <h3>Automated Testing &amp; Visual Documentation</h3>
          <p style="font-size:8.4pt;">
            Hardened reliability with <strong>30 unit tests</strong> covering throughput math, battery runtime, URL SSRF guards, band detection, and HTTP CGI parsing edge cases (<span class="mono">router-engine.test.ts</span> &amp; <span class="mono">zlt-bridge.test.ts</span>). Captured full-resolution headless Chromium screenshots and authored the first <span class="mono">README.md</span> guide for connecting physical routers locally.
          </p>
        </div>
      </div>

      <div class="timeline-row" style="margin-bottom:9px;">
        <div class="timeline-badge" style="background:var(--ink); color:var(--ivory);">
          <span class="mono" style="font-size:6.8pt;">PHASE 05</span>
          <span>ZEU-FI REDESIGN</span>
        </div>
        <div class="nb-card" style="padding:9px 12px;">
          <h3>Rebranding to Zeu-Fi, Neo-Brutalism &amp; 3D Zeu-Bots</h3>
          <p style="font-size:8.4pt;">
            Rebranded from generic <em>Airtel 5G</em> to <strong>Zeu-Fi</strong> with a custom router-lightning splash mark. Restyled the entire interface into bold <strong>Neo-Brutalism</strong> (strictly preserving the warm pastel palette with 2px <span class="mono">#1F1D1A</span> ink borders and offset shadows), generated three 3D cel-shaded mini-robots (<strong>Scout</strong>, <strong>Node</strong>, <strong>Volt</strong>) animated via <span class="mono">motion</span> inside a zero-overlap header runway, and refined the sidebar logo into a compact transparent mark via <span class="mono">mix-blend-multiply</span>.
          </p>
        </div>
      </div>

      <div class="nb-card-sky" style="padding:9px 12px;">
        <h3 style="margin-bottom:6px;">Visual Identity: The Strict 5-Token Neo-Brutalist Palette</h3>
        <div style="display:grid; grid-template-columns: repeat(5, 1fr); gap:7px;">
          <div class="nb-tile" style="padding:6px;">
            <div class="swatch-box" style="background:#FFFCE1;"></div>
            <div style="font-weight:800; font-size:8.2pt;">Warm Ivory</div>
            <div class="mono" style="font-size:7.2pt;">#FFFCE1</div>
            <div style="font-size:7pt; color:var(--muted);">Dot-grid canvas</div>
          </div>
          <div class="nb-tile" style="padding:6px;">
            <div class="swatch-box" style="background:#FFDDB0;"></div>
            <div style="font-weight:800; font-size:8.2pt;">Soft Sand</div>
            <div class="mono" style="font-size:7.2pt;">#FFDDB0</div>
            <div style="font-size:7pt; color:var(--muted);">Sidebar &amp; KPIs</div>
          </div>
          <div class="nb-tile" style="padding:6px;">
            <div class="swatch-box" style="background:#FFBE91;"></div>
            <div style="font-weight:800; font-size:8.2pt;">Warm Peach</div>
            <div class="mono" style="font-size:7.2pt;">#FFBE91</div>
            <div style="font-size:7pt; color:var(--muted);">CTAs &amp; Upload</div>
          </div>
          <div class="nb-tile" style="padding:6px;">
            <div class="swatch-box" style="background:#CFEBFF;"></div>
            <div style="font-weight:800; font-size:8.2pt;">Sky Mist</div>
            <div class="mono" style="font-size:7.2pt;">#CFEBFF</div>
            <div style="font-size:7pt; color:var(--muted);">5G &amp; Download</div>
          </div>
          <div class="nb-tile" style="padding:6px;">
            <div class="swatch-box" style="background:#1F1D1A;"></div>
            <div style="font-weight:800; font-size:8.2pt;">Charcoal Ink</div>
            <div class="mono" style="font-size:7.2pt;">#1F1D1A</div>
            <div style="font-size:7pt; color:var(--muted);">2px borders/type</div>
          </div>
        </div>
      </div>
    </div>

    <div class="page-footer">
      <span>ZEU-FI PROJECT DOCUMENTATION</span>
      <span>EVOLUTION CHRONICLE (IDEA TO PRESENT)</span>
      <span>PAGE 3 OF {TOTAL_PAGES}</span>
    </div>
  </section>

  <!-- ==================== PAGE 4: WHAT WAS BUILT (VISUAL TOUR) ==================== -->
  <section class="page page-break">
    <div>
      <div class="page-header">
        <div class="page-header-left">
          <img src="{imgs['logo']}" alt="Zeu-Fi" />
          <span>Zeu-Fi · Implemented Modules</span>
        </div>
        <span class="nb-tag sand">SECTION 03 · VISUAL TOUR</span>
      </div>

      <h2>What Was Built: Complete Application Views</h2>
      <p style="margin-bottom:9px; font-size:9pt;">
        Every core router workflow lives in its own dedicated, standalone Angular view with <span class="mono">OnPush</span> change detection, full keyboard accessibility, responsive mobile drawer/stacking, and synchronized live signals.
      </p>

      <div class="grid-2" style="gap:10px;">
        <div class="shot-frame">
          <img src="{imgs['speed']}" alt="Speed and 5G Signal Diagnostics" />
          <div class="shot-caption">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:2px;">
              <strong>Speed &amp; 5G Signal Diagnostics</strong>
              <span class="nb-tag sky">SCOUT</span>
            </div>
            <span style="color:var(--muted);">Includes <span class="mono">SpeedGauge</span>, <span class="mono">ThroughputChart</span>, live <span class="mono">n78</span> RSRP/SINR/RSRQ strip, hardware model badge, and per-client capacity share bars.</span>
          </div>
        </div>

        <div class="shot-frame">
          <img src="{imgs['devices']}" alt="Connected Devices Manager" />
          <div class="shot-caption">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:2px;">
              <strong>Connected Devices Manager</strong>
              <span class="nb-tag sand">NODE</span>
            </div>
            <span style="color:var(--muted);">Instant search, <strong>5 GHz / 2.4 GHz</strong> band filters, active/blocked pills, inline hostname editing, QoS priority dropdown, and Block toggle.</span>
          </div>
        </div>

        <div class="shot-frame">
          <img src="{imgs['battery']}" alt="Battery and Power Diagnostics" />
          <div class="shot-caption">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:2px;">
              <strong>Battery &amp; Power Backup</strong>
              <span class="nb-tag peach">VOLT</span>
            </div>
            <span style="color:var(--muted);">5000 mAh Li-Po bar, AC vs. battery runtime estimator, subsystem mA load distribution (5G modem, Wi-Fi, SoC, clients), and 80/90/100% longevity caps.</span>
          </div>
        </div>

        <div class="shot-frame">
          <img src="{imgs['settings']}" alt="Router Settings and Live Bridge" />
          <div class="shot-caption">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:2px;">
              <strong>Settings &amp; Live ZLT X17U Bridge</strong>
              <span class="nb-tag ink">BRIDGE</span>
            </div>
            <span style="color:var(--muted);">Reactive forms with validation for Primary Wi-Fi, 5G/LTE mode, 10 Mbps limiter, Guest Wi-Fi, Admin PIN, API Scanner, Session ID input, and Diagnostics console.</span>
          </div>
        </div>
      </div>

      <div class="nb-card" style="margin-top:10px; padding:10px 13px;">
        <h3 style="margin-bottom:4px;">Implemented Component &amp; Service Inventory</h3>
        <div class="grid-3" style="font-size:8.1pt; gap:8px;">
          <div>
            <strong>UI Widgets (<span class="mono">components/</span>)</strong>
            <ul class="nb-list">
              <li><span class="mono">speed-gauge.ts</span> — 0–15 Mbps arc &amp; runner</li>
              <li><span class="mono">throughput-chart.ts</span> — 1.5s SVG traffic curve</li>
              <li><span class="mono">bot-companion.ts</span> — Animated 3D Zeu-Bots</li>
            </ul>
          </div>
          <div>
            <strong>Domain Panels</strong>
            <ul class="nb-list">
              <li><span class="mono">devices-panel.ts</span> — Band, search, QoS, block</li>
              <li><span class="mono">signal-panel.ts</span> — RF card &amp; test log</li>
              <li><span class="mono">battery-widget.ts</span> / <span class="mono">battery-panel.ts</span></li>
            </ul>
          </div>
          <div>
            <strong>Engine &amp; Backend</strong>
            <ul class="nb-list">
              <li><span class="mono">settings-panel.ts</span> — Bridge + Reactive forms</li>
              <li><span class="mono">router-engine.ts</span> &amp; <span class="mono">router-state.ts</span></li>
              <li><span class="mono">server.ts</span> &amp; <span class="mono">server/zlt-bridge.ts</span></li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    <div class="page-footer">
      <span>ZEU-FI PROJECT DOCUMENTATION</span>
      <span>IMPLEMENTED APPLICATION VIEWS</span>
      <span>PAGE 4 OF {TOTAL_PAGES}</span>
    </div>
  </section>

  <!-- ==================== PAGE 5: ZEU-BOTS CREW & DESIGN SYSTEM ==================== -->
  <section class="page page-break">
    <div>
      <div class="page-header">
        <div class="page-header-left">
          <img src="{imgs['logo']}" alt="Zeu-Fi" />
          <span>Zeu-Fi · Interactive Design &amp; Zeu-Bots</span>
        </div>
        <span class="nb-tag peach">SECTION 04 · UX &amp; CHARACTERS</span>
      </div>

      <h2>Neo-Brutalist Craft &amp; The 3D Zeu-Bots Crew</h2>
      <p style="margin-bottom:10px; font-size:9pt;">
        To make network diagnostics inviting rather than clinical, Zeu-Fi pairs strict Neo-Brutalist geometry (2px <span class="mono">#1F1D1A</span> borders, hard offset drop shadows, zero soft gradients, tabular <span class="mono">JetBrains Mono</span> telemetry) with three custom-generated 3D cel-shaded vinyl robot companions that move purposefully through the interface.
      </p>

      <div class="grid-3" style="margin-bottom:12px;">
        <div class="nb-card-sky" style="text-align:center;">
          <img src="{imgs['scout']}" alt="Scout 3D Bot" class="bot-avatar" />
          <span class="nb-tag" style="margin-bottom:5px;">SPEED &amp; 5G SPECIALIST</span>
          <h3>Scout</h3>
          <p style="font-size:8.4pt; text-align:left;">
            Guards <strong>Overview</strong>, <strong>Speed &amp; Signal</strong>, and <strong>Settings</strong>. Displays live download Mbps, active 5G RSRP grades, or hardware bridge state — and hops playfully whenever an active HTTP speed test runs.
          </p>
        </div>

        <div class="nb-card-sand" style="text-align:center;">
          <img src="{imgs['node']}" alt="Node 3D Bot" class="bot-avatar" />
          <span class="nb-tag" style="margin-bottom:5px;">CLIENT MESH WATCHER</span>
          <h3>Node</h3>
          <p style="font-size:8.4pt; text-align:left;">
            Takes charge on the <strong>Devices</strong> tab, summarizing active online stations and dual-band radio mode while gliding smoothly into the desktop header runway on arrival.
          </p>
        </div>

        <div class="nb-card-peach" style="text-align:center;">
          <img src="{imgs['volt']}" alt="Volt 3D Bot" class="bot-avatar" />
          <span class="nb-tag" style="margin-bottom:5px;">POWER &amp; UPS KEEPER</span>
          <h3>Volt</h3>
          <p style="font-size:8.4pt; text-align:left;">
            Activates on the <strong>Battery</strong> console, tracking Li-Po charge percentages, USB-C PD charging thresholds, and estimated backup runtime during grid outages.
          </p>
        </div>
      </div>

      <div class="nb-card" style="margin-bottom:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <h3 style="margin:0;">How the Animations &amp; UX Mechanics Work</h3>
          <span class="nb-tag sky">BOTCOMPANION.TS</span>
        </div>
        <div class="grid-2" style="gap:10px; font-size:8.5pt;">
          <div class="nb-tile">
            <strong>1. Zero-Overlap Header Runway</strong>
            <p style="margin-top:3px;">Instead of floating over cards or blocking action buttons, <span class="mono">BotCompanion</span> sits cleanly inside the sticky desktop <span class="mono">&lt;header&gt;</span> next to a collapsible live speech bubble.</p>
          </div>
          <div class="nb-tile">
            <strong>2. Motion + GPU CSS Keyframes</strong>
            <p style="margin-top:3px;">Uses GPU-only CSS <span class="mono">@keyframes botFloat</span> for subtle idle breathing and <span class="mono">motion</span> (<span class="mono">animate()</span>) for springy horizontal tab-switch glides and interactive tap hops.</p>
          </div>
          <div class="nb-tile">
            <strong>3. Sidebar Crew Dock</strong>
            <p style="margin-top:3px;">A dedicated 3-bot switcher in the sticky <span class="mono">&lt;aside&gt;</span> highlights the active specialist and acts as one-click navigation straight to Speed, Devices, or Battery.</p>
          </div>
          <div class="nb-tile">
            <strong>4. Accessibility &amp; Blend Polish</strong>
            <p style="margin-top:3px;">Every animation respects <span class="mono">prefers-reduced-motion: reduce</span>, and <span class="mono">mix-blend-multiply</span> dissolves pure-white image backgrounds into pastel Neo-Brutalist cards seamlessly.</p>
          </div>
        </div>
      </div>

      <div class="nb-card-sand" style="padding:11px 14px;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:14px;">
          <div style="flex:1;">
            <h3 style="margin-bottom:4px;">Transparent Sidebar Brand Integration</h3>
            <p style="font-size:8.5pt;">
              After importing the custom <strong>Zeu-Fi</strong> router-lightning emblem, iterative visual critique refined the sidebar brand block from a heavy framed card into a compact <span class="mono">h-14</span> frameless transparent mark (<span class="mono">mix-blend-multiply</span>) directly over Soft Sand (<span class="mono">#FFDDB0</span>) — preserving visual punch while freeing vertical navigation space.
            </p>
          </div>
          <div style="background:var(--sand); border:2px solid var(--ink); border-radius:10px; padding:8px 16px; shrink:0;">
            <img src="{imgs['logo']}" alt="Compact Zeu-Fi Logo" style="height:48px; width:auto; mix-blend-mode:multiply; display:block;" />
          </div>
        </div>
      </div>
    </div>

    <div class="page-footer">
      <span>ZEU-FI PROJECT DOCUMENTATION</span>
      <span>NEO-BRUTALIST UX &amp; ZEU-BOTS CREW</span>
      <span>PAGE 5 OF {TOTAL_PAGES}</span>
    </div>
  </section>

  <!-- ==================== PAGE 6: TECHNOLOGIES & ARCHITECTURE ==================== -->
  <section class="page page-break">
    <div>
      <div class="page-header">
        <div class="page-header-left">
          <img src="{imgs['logo']}" alt="Zeu-Fi" />
          <span>Zeu-Fi · Stack &amp; Architecture</span>
        </div>
        <span class="nb-tag sky">SECTION 05 · TECHNOLOGY</span>
      </div>

      <h2>Technologies Used &amp; System Architecture</h2>

      <!-- Architecture Diagram -->
      <div class="nb-card" style="margin-bottom:10px; padding:10px 13px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <h3 style="margin:0;">End-to-End Request &amp; Telemetry Data Flow</h3>
          <span class="nb-tag sky">ZERO-CORS PROXY PATTERN</span>
        </div>
        <div style="display:grid; grid-template-columns: 1fr 28px 1fr 28px 1fr; align-items:center; gap:4px;">
          <div class="arch-node" style="background:var(--sky);">
            <div style="font-weight:800;">Angular 21 Client</div>
            <div class="mono" style="font-size:7.1pt; margin:2px 0;">Zoneless Signals + OnPush</div>
            <div style="font-size:7.5pt; color:var(--muted);">SVG Gauges, Reactive Forms, Motion Zeu-Bots &amp; <span class="mono">localStorage</span></div>
          </div>
          <div style="text-align:center; font-weight:800; font-size:12pt;">⇄</div>
          <div class="arch-node" style="background:var(--sand);">
            <div style="font-weight:800;">Express 5 SSR &amp; API</div>
            <div class="mono" style="font-size:7.1pt; margin:2px 0;">/api/zlt/* &amp; /api/speedtest/*</div>
            <div style="font-size:7.5pt; color:var(--muted);">SSRF Private-IP Guard, Chunk Scanner, SHA-256 Auth &amp; Normalizer</div>
          </div>
          <div style="text-align:center; font-weight:800; font-size:12pt;">⇄</div>
          <div class="arch-node" style="background:var(--peach);">
            <div style="font-weight:800;">ZLT X17U Gateway</div>
            <div class="mono" style="font-size:7.1pt; margin:2px 0;">http://192.168.1.1</div>
            <div style="font-size:7.5pt; color:var(--muted);"><span class="mono">/cgi-bin/http.cgi</span> (FW 4.1.25), <span class="mono">/reqproc/proc_get</span>, <span class="mono">/goform/*</span></div>
          </div>
        </div>
        <div style="margin-top:7px; padding-top:6px; border-top:1.5px dashed var(--ink); font-size:7.8pt; color:var(--muted); display:flex; justify-content:space-between;">
          <span><strong>Fallback Path:</strong> When router hardware is unreachable (e.g., cloud preview), <span class="mono">RouterState</span> runs deterministic 1.5s simulation seamlessly.</span>
          <span class="mono" style="font-weight:700; color:var(--ink);">PORT 3000 / 4000</span>
        </div>
      </div>

      <table class="nb-table" style="margin-bottom:10px;">
        <thead>
          <tr>
            <th style="width:23%;">Technology</th>
            <th style="width:15%;">Version</th>
            <th>How Zeu-Fi Uses It</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Angular (Zoneless)</strong></td>
            <td class="mono">21.0+</td>
            <td>Standalone components with <span class="mono">ChangeDetectionStrategy.OnPush</span>, Signals (<span class="mono">signal</span>, <span class="mono">computed</span>, <span class="mono">effect</span>), native <span class="mono">@if/@for/@switch</span> control flow, and <span class="mono">ReactiveFormsModule</span>. Zero <span class="mono">zone.js</span> overhead.</td>
          </tr>
          <tr>
            <td><strong>Express &amp; Angular SSR</strong></td>
            <td class="mono">5.1 / 21 SSR</td>
            <td>Hybrid SSR rendering plus REST APIs on a single Node.js origin, eliminating cross-origin browser failures when talking to local private-LAN routers.</td>
          </tr>
          <tr>
            <td><strong>Tailwind CSS + Google Fonts</strong></td>
            <td class="mono">v4.1</td>
            <td>CSS-first <span class="mono">@import "tailwindcss"</span> utility styling layered with Neo-Brutalist surface utilities (<span class="mono">.nb-card</span>, <span class="mono">.nb-btn</span>), <strong>Outfit</strong> display typography, and <strong>JetBrains Mono</strong> metrics.</td>
          </tr>
          <tr>
            <td><strong>Motion (Vanilla JS)</strong></td>
            <td class="mono">12.23</td>
            <td>Drives tab-transition glides, hover hops, and speed-test reaction animations for the 3D <strong>Zeu-Bots</strong> while honoring <span class="mono">prefers-reduced-motion</span>.</td>
          </tr>
          <tr>
            <td><strong>TypeScript &amp; Node Crypto</strong></td>
            <td class="mono">5.9 / Node 20+</td>
            <td>Strict type safety across shared models plus native <span class="mono">createHash('sha256'|'md5')</span> and <span class="mono">randomBytes</span> for router auth and uncompressible speed-test payloads.</td>
          </tr>
          <tr>
            <td><strong>Node Test, ESLint &amp; Playwright</strong></td>
            <td class="mono">tsx / ESLint 9</td>
            <td>Zero-mock pure logic testing via <span class="mono">node:test</span>, template/AOT lint checks, and automated headless Chromium visual + DOM verification.</td>
          </tr>
        </tbody>
      </table>

      <div class="nb-card-sand" style="padding:10px 12px;">
        <h3 style="margin-bottom:5px;">Backend API Surface (<span class="mono">src/server.ts</span>)</h3>
        <table class="nb-table" style="font-size:7.8pt;">
          <thead>
            <tr>
              <th style="width:34%;">Endpoint</th>
              <th>Responsibility</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="mono">GET /api/speedtest/ping<br/>GET /api/speedtest/download?kb=1536<br/>POST /api/speedtest/upload</td>
              <td>Real HTTP round-trip ping/jitter probe, uncompressible 128–2048 KB octet-stream download test, and up-to-4 MB binary upload throughput check.</td>
            </tr>
            <tr>
              <td class="mono">POST /api/zlt/probe · connect · disconnect</td>
              <td>Auto-scans <span class="mono">192.168.x.x</span> router protocol, crawls Vite/Vue firmware bundles for RPC UUIDs, executes salted login or attaches browser <span class="mono">sessionId</span>, and clears session state.</td>
            </tr>
            <tr>
              <td class="mono">GET /api/zlt/status · telemetry<br/>POST /api/zlt/command</td>
              <td>Returns active bridge status, polls &amp; normalizes multi-CMD payloads into <span class="mono">ZltTelemetrySnapshot</span>, and dispatches whitelisted write commands (<span class="mono">REBOOT_DEVICE</span>, <span class="mono">SET_WIFI_INFO</span>, etc.).</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="page-footer">
      <span>ZEU-FI PROJECT DOCUMENTATION</span>
      <span>TECHNOLOGY STACK &amp; ARCHITECTURE</span>
      <span>PAGE 6 OF {TOTAL_PAGES}</span>
    </div>
  </section>

  <!-- ==================== PAGE 7: CHALLENGES & SOLUTIONS PART 1 ==================== -->
  <section class="page page-break">
    <div>
      <div class="page-header">
        <div class="page-header-left">
          <img src="{imgs['logo']}" alt="Zeu-Fi" />
          <span>Zeu-Fi · Engineering Post-Mortem (1/2)</span>
        </div>
        <span class="nb-tag peach">SECTION 06 · PROBLEMS SOLVED</span>
      </div>

      <h2>Challenges We Faced &amp; How We Solved Them (Part 1)</h2>
      <p style="margin-bottom:8px; font-size:8.9pt;">
        Integrating with consumer telecom CPE firmware (<span class="mono">ZLT X17U Software 4.1.25</span>) exposed real-world quirks absent from public documentation. Below is the exact log of hardware blockers encountered and how each was solved.
      </p>

      <div class="nb-card" style="margin-bottom:9px; padding:10px 13px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
          <h3>Problem #1: Browser Private-Network &amp; CORS Rejection</h3>
          <span class="nb-tag sky">RESOLVED · SERVER PROXY</span>
        </div>
        <p style="font-size:8.4pt;">
          <strong>Symptom:</strong> Calling <span class="mono">http://192.168.1.1</span> directly from client-side browser code fails immediately due to missing CORS headers on router firmware and Chrome's Private Network Access restrictions — while an open server proxy introduces SSRF risk.
        </p>
        <p style="font-size:8.4pt;">
          <strong>Solution:</strong> Built an Express 5 proxy (<span class="mono">/api/zlt/*</span>) gated by <span class="mono">validateLocalRouterUrl()</span>, strictly allowing only private LAN IPs (<span class="mono">192.168.x.x</span>, <span class="mono">10.x.x.x</span>, <span class="mono">172.16–31.x.x</span>, <span class="mono">localhost</span>), plus an explicit 6-command <span class="mono">ALLOWED_ZLT_GOFORMS</span> allowlist.
        </p>
      </div>

      <div class="nb-card" style="margin-bottom:9px; padding:10px 13px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
          <h3>Problem #2: ZLT X17U 4.1.25 Uses UUID RPC Hashes, Not Legacy Paths</h3>
          <span class="nb-tag peach">RESOLVED · FIRMWARE SCANNER</span>
        </div>
        <p style="font-size:8.4pt;">
          <strong>Symptom:</strong> Initial live scans against the user's router returned <span class="mono">404</span> on <span class="mono">/reqproc/proc_get</span> and <span class="mono">/goform/*</span>. Only <span class="mono">/cgi-bin/http.cgi</span> returned <span class="mono">200</span>, replying <span class="mono">{{"success":false,"cmd":0,"message":"NO_AUTH"}}</span> — and firmware 4.1.25 obfuscated RPC command IDs into UUID strings inside bundled Vite chunks.
        </p>
        <div class="code-box" style="margin:5px 0;">[Probe Log] Detected /assets/index.8746195b.js · Matched http-cgi
statusCmds = [d2d55713-f251-4e60-b6a8-382e4da375a7, 7c6906a3-f7de-4795-a17e-ef032ffaccde,
              7b69a628-4d58-4922-b2ab-9227a06c9107, a56fefa1-8eaf-4986-914c-dbd6f64f57b5, ...]</div>
        <p style="font-size:8.4pt;">
          <strong>Solution:</strong> Built <span class="mono">extractViteChunkUrls()</span> and <span class="mono">analyzeZltScriptBundle()</span> to crawl served HTML, prioritize high-signal chunks (<span class="mono">connectedDevice.*.js</span>, <span class="mono">networkMode.*.js</span>), extract <span class="mono">sha256(token + password)</span> auth &amp; active command UUIDs automatically, plus support manual <span class="mono">sessionId</span> attachment and a live <strong>Poll Diagnostics</strong> log.
        </p>
      </div>

      <div class="nb-card" style="margin-bottom:9px; padding:10px 13px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
          <h3>Problem #3: Silent Session Expiry &amp; Partial Permission Errors</h3>
          <span class="nb-tag sand">RESOLVED · AUTO-REAUTH</span>
        </div>
        <p style="font-size:8.4pt;">
          <strong>Symptom:</strong> Authenticated sessions sometimes received <span class="mono">LIMITED_ACCESS</span> or <span class="mono">Parameters of the CMD can't identify</span> on restricted sub-commands while valid commands succeeded, or timed out silently after idle periods.
        </p>
        <p style="font-size:8.4pt;">
          <strong>Solution:</strong> Separated per-command privilege errors from true session expiry via <span class="mono">isHttpCgiSessionExpired()</span> and <span class="mono">shouldTreatHttpCgiAsExpired(okCount, authFailCount)</span>, triggering silent salted re-authentication automatically.
        </p>
      </div>

      <div class="nb-card-sky" style="padding:10px 13px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
          <h3>Problem #4: The "459 Devices Connected" Phantom Client Bug</h3>
          <span class="nb-tag ink">RESOLVED · STRICT FILTER</span>
        </div>
        <p style="font-size:8.4pt;">
          <strong>What Happened:</strong> During live testing, Zeu-Fi suddenly reported <strong>459 devices connected</strong> when only 3 physical clients were online. Inspection showed firmware configuration tables emitted UI dropdown arrays (<span class="mono">{{"wifiWorkMode":[{{"name":"11b only","value":"0"}}, ...]}}</span>) and empty <span class="mono">[{{}}]</span> rows that generic array parsers treated as clients.
        </p>
        <p style="font-size:8.4pt;">
          <strong>Fix:</strong> Enforced <span class="mono">isLikelyDeviceArray()</span> requiring real MAC/IP signatures, rejected option dictionaries and empty <span class="mono">[{{}}]</span> placeholders in <span class="mono">mergeHttpCgiChunk()</span>, and locked the behavior down with unit tests.
        </p>
      </div>
    </div>

    <div class="page-footer">
      <span>ZEU-FI PROJECT DOCUMENTATION</span>
      <span>ENGINEERING CHALLENGES &amp; SOLUTIONS (1/2)</span>
      <span>PAGE 7 OF {TOTAL_PAGES}</span>
    </div>
  </section>

  <!-- ==================== PAGE 8: CHALLENGES & SOLUTIONS PART 2 ==================== -->
  <section class="page page-break">
    <div>
      <div class="page-header">
        <div class="page-header-left">
          <img src="{imgs['logo']}" alt="Zeu-Fi" />
          <span>Zeu-Fi · Engineering Post-Mortem (2/2)</span>
        </div>
        <span class="nb-tag peach">SECTION 06 · PROBLEMS SOLVED</span>
      </div>

      <h2>Challenges We Faced &amp; How We Solved Them (Part 2)</h2>

      <div class="nb-card" style="margin-bottom:10px; padding:11px 14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
          <h3>Problem #5: Stale "5 GHz" Reporting When Moving Clients to 2.4 GHz</h3>
          <span class="nb-tag sand">RESOLVED · MULTI-SIGNAL PARSER</span>
        </div>
        <p style="font-size:8.6pt;">
          <strong>Symptom:</strong> With 3 live clients correctly detected, switching a phone from the router's 5 GHz band to 2.4 GHz still showed it under <strong>5 GHz</strong> in Zeu-Fi.
        </p>
        <p style="font-size:8.6pt;">
          <strong>Solution:</strong> Router firmware populates heterogeneous keys across builds. Upgraded <span class="mono">detectDeviceWifiBand()</span> to inspect 21 candidate property names plus interface strings (<span class="mono">ra0</span>, <span class="mono">wl0</span>, <span class="mono">wlan2</span>, <span class="mono">11b/g/n</span>), radio frequencies (<span class="mono">2400–2500 MHz</span> vs <span class="mono">5000–5950 MHz</span>), Wi-Fi channels (<span class="mono">1–14</span> vs <span class="mono">36–177</span>), and SSID suffixes.
        </p>
      </div>

      <div class="nb-card" style="margin-bottom:10px; padding:11px 14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
          <h3>Problem #6: Missing Speed, Signal &amp; Battery Keys on Firmware 4.1.25</h3>
          <span class="nb-tag sky">RESOLVED · CAPABILITY FLAGS</span>
        </div>
        <p style="font-size:8.6pt;">
          <strong>Symptom:</strong> On physical ZLT X17U testing, connected devices and <span class="mono">RSRP/SINR/CELL_ID/FREQ</span> responded on numeric/UUID commands, whereas live WAN byte-rate counters and battery registers were absent or returned <span class="mono">LIMITED_ACCESS</span> — risking frozen gauges.
        </p>
        <p style="font-size:8.6pt;">
          <strong>Solution:</strong> Introduced explicit per-domain live flags (<span class="mono">hasLiveTraffic</span>, <span class="mono">hasLiveSignal</span>, <span class="mono">hasLiveBattery</span>, <span class="mono">hasLiveDevices</span>) on <span class="mono">ZltTelemetrySnapshot</span>, mapped 50+ vendor field aliases, surfaced clear diagnostic notices in Settings when specific router endpoints require higher privileges, and kept active server-backed HTTP speed tests (<span class="mono">/api/speedtest/*</span>) independent.
        </p>
      </div>

      <div class="nb-card" style="margin-bottom:10px; padding:11px 14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
          <h3>Problem #7: Layout Occlusion, Mobile Truncation &amp; Asset Transparency</h3>
          <span class="nb-tag peach">RESOLVED · VISUAL POLISH</span>
        </div>
        <ul class="nb-list" style="font-size:8.5pt;">
          <li><strong>Bot Companion Occlusion:</strong> An initial floating bottom-right bot widget overlapped the <em>Manage All Devices</em>, <em>Block</em>, and <em>Reboot Router</em> buttons. Moved <span class="mono">BotCompanion</span> into a dedicated desktop header runway where it glides on navigation without covering any controls.</li>
          <li><strong>Mobile Header Overflow:</strong> At <span class="mono">390px</span> width, the <em>Reboot Router</em> CTA compressed the page heading to <em>"Over..."</em>. Shortened the mobile button label to <em>Reboot</em> and tuned responsive padding so every mobile viewport renders with zero horizontal overflow.</li>
          <li><strong>Asset Mapping, Corrupt Renders &amp; Transparency:</strong> Configured <span class="mono">angular.json</span> to serve <span class="mono">src/assets</span> cleanly, replaced two interrupted 0-byte AI character generations, and applied <span class="mono">mix-blend-multiply</span> with a compact <span class="mono">h-14</span> frameless container so the Zeu-Fi logo and 3D Zeu-Bots blend transparently onto pastel surfaces.</li>
        </ul>
      </div>

      <div class="nb-card-sand" style="padding:10px 13px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <h3 style="margin:0;">Key Engineering Takeaways for Future Maintainers</h3>
          <span class="nb-tag">FIELD NOTES</span>
        </div>
        <div class="grid-2" style="gap:9px; font-size:8.3pt;">
          <div class="nb-tile">
            <strong>Never Assume Consumer CPE Schemas</strong>
            <p style="margin-top:3px;">Hardware revisions (<span class="mono">4.1.25</span>) change RPC paths, UUID hashes, and array structures silently. Preserving real payload fixtures as unit tests prevents regressions.</p>
          </div>
          <div class="nb-tile">
            <strong>Visual Checks Catch Real UX Bugs</strong>
            <p style="margin-top:3px;">Automated Chromium inspection at <span class="mono">1440×900</span> and <span class="mono">390×844</span> exposed widget overlap and mobile truncation that builds and unit tests alone never catch.</p>
          </div>
        </div>
      </div>
    </div>

    <div class="page-footer">
      <span>ZEU-FI PROJECT DOCUMENTATION</span>
      <span>ENGINEERING CHALLENGES &amp; SOLUTIONS (2/2)</span>
      <span>PAGE 8 OF {TOTAL_PAGES}</span>
    </div>
  </section>

  <!-- ==================== PAGE 9: VERIFICATION, CURRENT STATE & ROADMAP ==================== -->
  <section class="page page-break">
    <div>
      <div class="page-header">
        <div class="page-header-left">
          <img src="{imgs['logo']}" alt="Zeu-Fi" />
          <span>Zeu-Fi · Status &amp; Roadmap</span>
        </div>
        <span class="nb-tag ink">SECTION 07 · WRAP-UP</span>
      </div>

      <h2>Verification Record, Current State &amp; Future Roadmap</h2>
      <p style="margin-bottom:9px; font-size:9pt;">
        At this handoff milestone, Zeu-Fi compiles cleanly for both browser and Express SSR targets, passes all lint and unit test suites, and renders cleanly across desktop and mobile viewports.
      </p>

      <table class="nb-table" style="margin-bottom:11px;">
        <thead>
          <tr>
            <th style="width:28%;">Check / Suite</th>
            <th style="width:16%;">Status</th>
            <th>Verified Coverage &amp; Outcome</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Production &amp; SSR Build</strong><br/><span class="mono" style="font-size:7.3pt;">npm run build</span></td>
            <td><span class="nb-tag sky">PASSED</span></td>
            <td>Client and Express 5 SSR server bundles compile cleanly with Angular 21 AOT and externalized dependencies.</td>
          </tr>
          <tr>
            <td><strong>Lint &amp; Template Integrity</strong><br/><span class="mono" style="font-size:7.3pt;">npm run lint</span></td>
            <td><span class="nb-tag sky">PASSED</span></td>
            <td>All TypeScript modules and Angular templates pass ESLint checks with zero warnings or errors.</td>
          </tr>
          <tr>
            <td><strong>Node Unit Test Suite</strong><br/><span class="mono" style="font-size:7.3pt;">tsx --test ...</span></td>
            <td><span class="nb-tag sky">30 / 30 PASS</span></td>
            <td>Verifies throughput math, QoS limits, battery runtime, SSRF IP guards, firmware chunk scanning, 459-device filtering, and 2.4/5 GHz detection.</td>
          </tr>
          <tr>
            <td><strong>Browser &amp; Responsive Audit</strong><br/><span class="mono" style="font-size:7.3pt;">playwright-cli</span></td>
            <td><span class="nb-tag sky">0 ERRORS</span></td>
            <td>Verified <span class="mono">1440×900</span> desktop &amp; <span class="mono">390×844</span> mobile across Overview, Devices, Speed &amp; Signal, Battery, Settings, and compact transparent logo.</td>
          </tr>
        </tbody>
      </table>

      <div class="grid-2" style="margin-bottom:11px;">
        <div class="nb-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <h3>Known Current Boundaries</h3>
            <span class="nb-tag sand">HONEST NOTES</span>
          </div>
          <ul class="nb-list" style="font-size:8.4pt;">
            <li><strong>Cloud Hosting vs. Local LAN:</strong> Remote preview URLs cannot reach <span class="mono">192.168.1.1</span>; local execution on Airtel Wi-Fi/LAN is required for live hardware bridging.</li>
            <li><strong>Firmware 4.1.25 Restricted Commands:</strong> Some traffic/battery RPC commands on stock firmware return <span class="mono">LIMITED_ACCESS</span> without authenticated router UI cookie parity.</li>
            <li><strong>Logo Asset Resolution:</strong> The splash PNG renders at crisp <span class="mono">56px</span> sidebar height (triggers benign dev-mode Angular <span class="mono">NG0913</span> resize hint).</li>
          </ul>
        </div>

        <div class="nb-card-peach">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <h3>Recommended Next Phase</h3>
            <span class="nb-tag">FUTURE ROADMAP</span>
          </div>
          <ul class="nb-list" style="font-size:8.4pt;">
            <li><strong>Live WAN Flow Capture:</strong> Map the exact authenticated HTTP/WebSocket flow UUID on <span class="mono">4.1.25</span> for live per-second byte deltas and UPS battery register keys.</li>
            <li><strong>Router-Side QoS &amp; MAC Sync:</strong> Bind Zeu-Fi's client block/throttle actions directly to ZLT <span class="mono">SET_MAC_FILTER</span> and bandwidth limiter RPC endpoints.</li>
            <li><strong>Long-Term Telemetry DB:</strong> Persist daily GB usage, outage logs, and 5G RSRP history into SQLite or Firebase for multi-month trend reports.</li>
            <li><strong>Asset Downsampling:</strong> Export an optimized <span class="mono">256px</span> WebP/PNG logo sprite to eliminate the Angular <span class="mono">NG0913</span> dev notice.</li>
          </ul>
        </div>
      </div>

      <div class="nb-card-sand" style="padding:12px 14px;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:14px;">
          <div style="flex:1;">
            <span class="nb-tag ink" style="margin-bottom:5px;">PROJECT CHECKPOINT · READY FOR HANDOFF</span>
            <h3 style="font-size:12pt; margin-bottom:4px;">Running Zeu-Fi Locally with Your Physical Router</h3>
            <div class="code-box">npm install
npm run build &amp;&amp; PORT=3000 npm run serve:ssr:app
# Open http://localhost:3000 → Settings → Live Router Bridge → Scan API &amp; Connect</div>
          </div>
          <div style="display:flex; gap:6px; shrink:0;">
            <img src="{imgs['scout']}" alt="Scout" style="width:46px; height:46px; object-fit:contain; mix-blend-mode:multiply;" />
            <img src="{imgs['node']}" alt="Node" style="width:46px; height:46px; object-fit:contain; mix-blend-mode:multiply;" />
            <img src="{imgs['volt']}" alt="Volt" style="width:46px; height:46px; object-fit:contain; mix-blend-mode:multiply;" />
          </div>
        </div>
      </div>
    </div>

    <div class="page-footer">
      <span>ZEU-FI PROJECT DOCUMENTATION</span>
      <span>STATUS, VERIFICATION &amp; ROADMAP</span>
      <span>PAGE 9 OF {TOTAL_PAGES}</span>
    </div>
  </section>

</body>
</html>
"""

out_html = Path('.playwright-cli/zeu-fi-doc.html')
out_html.parent.mkdir(parents=True, exist_ok=True)
out_html.write_text(html, encoding='utf-8')
print(f"Wrote {out_html} ({len(html)} bytes)")
