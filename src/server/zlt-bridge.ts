import {createHash, randomBytes} from 'node:crypto';
import type {
  ConnectedDevice,
  DeviceCategory,
  NetworkMode,
  WifiBand,
} from '../app/logic/router-engine';

export type ZltProtocolVariant = 'http-cgi' | 'reqproc' | 'goform';
export type ZltHashMode = 'sha256' | 'md5' | 'base64' | 'aes' | 'rsa' | 'plain';

export interface ZltPreLoginTokenCall {
  cmd: number | string;
  method: 'GET' | 'POST';
  sessionId: string;
}

export interface ZltScriptAnalysis {
  scriptUrl: string;
  loginCmd: number | string | null;
  passwordField: 'passwd' | 'password' | 'pwd' | null;
  hashMode: ZltHashMode | null;
  includesLanguage: boolean;
  includesSessionId: boolean;
  requestGetMethod: 'GET' | 'get' | 'POST';
  preLoginTokenCall: ZltPreLoginTokenCall | null;
  postLoginTokenCmd: number | string | null;
  statusCmds: (number | string)[];
  postQueryCmds: (number | string)[];
  actionCmds: Partial<Record<string, number | string>>;
  scannedScripts: string[];
  snippets: string[];
}

export interface ZltTelemetryDiagnostics {
  cmdsQueried: (number | string)[];
  cmdsSucceeded: number;
  cmdsAuthFailed: number;
  cmdsRejected: number;
  matchedKeys: string[];
  samples: {cmd: string; ok: boolean; preview: string}[];
}

export interface ZltTelemetrySnapshot {
  source: 'zlt-live';
  protocol: ZltProtocolVariant;
  routerUrl: string;
  model: string;
  softwareVersion: string;
  downloadMbps: number;
  uploadMbps: number;
  rsrpDbm: number;
  sinrDb: number;
  rsrqDb: number;
  nrBand: string;
  frequencyMhz?: number | null;
  towerId?: string | null;
  networkMode: NetworkMode;
  batteryPercent: number | null;
  batteryCharging: boolean | null;
  ssid: string;
  wifiEnabled: boolean;
  mobileDataEnabled: boolean;
  monthlyUsedGb: number;
  devices: ConnectedDevice[];
  hasLiveTraffic: boolean;
  hasLiveSignal: boolean;
  hasLiveBattery: boolean;
  hasLiveDevices: boolean;
  diagnostics?: ZltTelemetryDiagnostics;
}

export interface ProbeEndpointResult {
  path: string;
  method: 'GET' | 'POST';
  status: number;
  ok: boolean;
  note: string;
}

export interface RouterProbeReport {
  routerUrl: string;
  reachable: boolean;
  detectedVariant: ZltProtocolVariant | null;
  pageTitle: string | null;
  scriptHints: string[];
  endpoints: ProbeEndpointResult[];
  httpCgiSample?: string | null;
  scriptAnalysis?: ZltScriptAnalysis | null;
}

export function validateLocalRouterUrl(rawUrl: string): {ok: true; url: string} | {ok: false; error: string} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {ok: false, error: 'Router URL is required (e.g. http://192.168.1.1).'};
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `http://${trimmed}`);
  } catch {
    return {ok: false, error: 'Invalid router URL format.'};
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {ok: false, error: 'Only HTTP/HTTPS router URLs are supported.'};
  }

  const host = parsed.hostname.toLowerCase();
  const isLocalHost = host === 'localhost' || host === '127.0.0.1';
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);

  let isPrivateLan = false;
  if (ipv4Match) {
    const [a, b, c, d] = ipv4Match.slice(1).map(Number);
    const validOctets = [a, b, c, d].every((n) => n >= 0 && n <= 255);
    if (validOctets) {
      if (a === 192 && b === 168) isPrivateLan = true;
      else if (a === 10) isPrivateLan = true;
      else if (a === 172 && b >= 16 && b <= 31) isPrivateLan = true;
    }
  }

  if (!isLocalHost && !isPrivateLan) {
    return {
      ok: false,
      error: 'For security, only private LAN router IPs (192.168.x.x, 10.x.x.x, 172.16-31.x.x) are allowed.',
    };
  }

  return {ok: true, url: `${parsed.protocol}//${parsed.host}`};
}

export function computeZltPasswordHash(nonce: string, password: string): string {
  const digest = createHash('sha256').update(`${nonce}${password}`).digest();
  return digest.toString('base64');
}

export function hashPasswordForMode(password: string, mode: ZltHashMode | null): string {
  if (mode === 'md5') {
    return createHash('md5').update(password).digest('hex');
  }
  if (mode === 'sha256') {
    return createHash('sha256').update(password).digest('hex');
  }
  if (mode === 'base64') {
    return Buffer.from(password, 'utf8').toString('base64');
  }
  return password;
}

export function extractHtmlHints(html: string): {title: string | null; scripts: string[]} {
  const titleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(html);
  const title = titleMatch ? titleMatch[1].trim() : null;
  const scripts: string[] = [];
  const scriptRegex = /<script[^>]+src=["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(html)) !== null && scripts.length < 8) {
    scripts.push(match[1]);
  }
  return {title, scripts};
}

function isVendorBoilerplate(windowText: string): boolean {
  if (/http\.cgi|sessionId/i.test(windowText)) return false;
  return /XMLHttpRequest|isStandardBrowserWebWorkerEnv|AxiosError|FormData|Basic\s*\+/i.test(
    windowText
  );
}

export function extractViteChunkUrls(js: string, scriptUrl: string, baseUrl: string): string[] {
  if (!js || !scriptUrl) return [];
  const chunkRegex = /["'](\.?\/?(?:assets\/)?[A-Za-z0-9_.-]{2,64}\.js)["']/gi;
  const vendorRegex = /(?:vue|pinia|axios|echarts|lodash|element|vant|antd|polyfill|vendor|crypto|sha256|md5|i18n|dayjs|moment|tailwind)/i;
  const skipSubpageRegex = /(?:adguard|openvpn|vxlan|vlan|firewall|tr069|cwmp|ddns|upnp|dmz|sms|ussd|diagnos|ping|upgrade|fota|about|help|vpn|ipsec|pptp|l2tp|gre|multipleDhcp|portForward|urlFilter|staticRout|filteringRule|cellLock|internetTime|mobileDM|oneNet|simLock|simUnlock|simStatus|simSwitch|esim|sliceConfig|ueCapability|otherConfig|bypassRouter|wifiToRestart|wifiGeolocation|mainApn|multipleApn|apnSetting|syslog|snmp|igmp)/i;
  const i18nLangRegex = /(?:^|\/)[a-z]{2}(?:[_-][a-zA-Z]{2,4})?\.[0-9a-f]{6,16}\.js$/i;
  const highPriorityRegex = /(?:connectedDevice|home|overview|dashboard|traffic|flow|throughput|battery|power|charge|ups|wanInfo|staList|mainPage|firstPage|sysStatus|deviceMgmt)/i;
  const priorityRegex = /(?:status|device|wifi|wlan|signal|networkMode|networkConfig|mainDhcp|dhcp|lan|lte|5g|loop|config|index|store|statistics|speedtest|internet|mobile|router|terminal|client)/i;

  const seen = new Set<string>();
  const scored: {url: string; score: number}[] = [];
  let match: RegExpExecArray | null;
  let scriptBase: URL;
  try {
    scriptBase = new URL(scriptUrl, `${baseUrl}/`);
  } catch {
    return [];
  }

  while ((match = chunkRegex.exec(js)) !== null) {
    const rawPath = match[1];
    if (vendorRegex.test(rawPath) || skipSubpageRegex.test(rawPath) || i18nLangRegex.test(rawPath)) {
      continue;
    }
    try {
      const resolveAgainst =
        rawPath.startsWith('assets/') || rawPath.startsWith('/') ? `${baseUrl}/` : scriptBase;
      const resolved = new URL(rawPath, resolveAgainst);
      if (resolved.origin !== baseUrl) continue;
      const full = resolved.toString();
      if (seen.has(full) || full === scriptBase.toString()) continue;
      seen.add(full);
      let score = 1;
      if (highPriorityRegex.test(rawPath)) score += 30;
      else if (priorityRegex.test(rawPath)) score += 12;
      scored.push({url: full, score});
    } catch {
      // Ignore malformed relative path
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 20).map((s) => s.url);
}

export function analyzeZltScriptBundle(js: string, scriptUrl = ''): ZltScriptAnalysis {
  const result: ZltScriptAnalysis = {
    scriptUrl,
    loginCmd: null,
    passwordField: null,
    hashMode: null,
    includesLanguage: false,
    includesSessionId: false,
    requestGetMethod: 'GET',
    preLoginTokenCall: null,
    postLoginTokenCmd: null,
    statusCmds: [],
    postQueryCmds: [],
    actionCmds: {},
    scannedScripts: scriptUrl ? [scriptUrl] : [],
    snippets: [],
  };

  if (!js) return result;

  // 1. Precision search for the router's `passwd:` / `e.token + u.password` login routine
  const loginPattern =
    /(?:passwd|password)\s*:\s*(?:[a-zA-Z0-9_$.]+\.)?sha256\b[^;]{0,180}|(?:username|userName)\s*:[^}]{0,120}(?:passwd|password)\s*:[^}]{0,220}sessionId/gi;
  let loginMatch: RegExpExecArray | null;
  let bestLoginIdx = -1;

  while ((loginMatch = loginPattern.exec(js)) !== null) {
    const windowCheck = js.slice(Math.max(0, loginMatch.index - 80), loginMatch.index + 240);
    if (!isVendorBoilerplate(windowCheck)) {
      bestLoginIdx = loginMatch.index;
      break;
    }
  }

  if (bestLoginIdx !== -1) {
    const preWindow = js.slice(Math.max(0, bestLoginIdx - 340), bestLoginIdx + 40);
    const postWindow = js.slice(bestLoginIdx, Math.min(js.length, bestLoginIdx + 760));
    const fullLoginWindow = js.slice(
      Math.max(0, bestLoginIdx - 220),
      Math.min(js.length, bestLoginIdx + 640)
    );

    // Format A: `Request.request_get("<uuid>") .then(`
    const reqGetMatch =
      /request_(get|post)\(\s*["']([^"']{4,64})["']\s*(?:,\s*[^)]*)?\)\s*\.then/i.exec(preWindow);
    // Format B: `{cmd:..., sessionId:"<uuid>"}).then(`
    const preObjMatch =
      /\{([^{}]{10,220}sessionId\s*:\s*["']([0-9a-f-]{16,64})["'][^{}]{0,120})\}\s*\)\s*\.then/i.exec(
        preWindow
      );

    if (reqGetMatch) {
      result.preLoginTokenCall = {
        cmd: reqGetMatch[2],
        method: reqGetMatch[1].toUpperCase() === 'POST' ? 'POST' : 'GET',
        sessionId: '',
      };
    } else if (preObjMatch) {
      const objBody = preObjMatch[1];
      const uuidSid = preObjMatch[2];
      const cmdM = /cmd\s*:\s*(?:(\d{1,5})|["']([^"']+)["'])/i.exec(objBody);
      const methodM = /method\s*:\s*["'](GET|POST)["']/i.exec(objBody);
      result.preLoginTokenCall = {
        cmd: cmdM ? (cmdM[1] !== undefined ? Number(cmdM[1]) : cmdM[2]) : 0,
        method: methodM && methodM[1].toUpperCase() === 'POST' ? 'POST' : 'GET',
        sessionId: uuidSid,
      };
    }

    // Extract loginCmd from postWindow (`Request.request_post("uuid", r)` OR `cmd: <num|uuid>`)
    const reqPostM = /request_post\(\s*["']([^"']{4,64})["']/i.exec(postWindow);
    const loginCmdM = /cmd\s*:\s*(?:(\d{1,4})|["']([^"']+)["'])/i.exec(postWindow);
    if (reqPostM) {
      result.loginCmd = reqPostM[1];
    } else if (loginCmdM) {
      result.loginCmd = loginCmdM[1] !== undefined ? Number(loginCmdM[1]) : loginCmdM[2];
    }

    if (/\bpasswd\b/i.test(postWindow)) result.passwordField = 'passwd';
    else if (/\bpassword\b/i.test(postWindow)) result.passwordField = 'password';
    else if (/\bpwd\b/i.test(postWindow)) result.passwordField = 'pwd';

    if (/JSEncrypt|RSA|publicKey/i.test(fullLoginWindow)) result.hashMode = 'rsa';
    else if (/CryptoJS\.AES|AES\.encrypt/i.test(fullLoginWindow)) result.hashMode = 'aes';
    else if (/sha256/i.test(fullLoginWindow)) result.hashMode = 'sha256';
    else if (/\bmd5\b/i.test(fullLoginWindow)) result.hashMode = 'md5';
    else if (/\bbtoa\b|base64/i.test(fullLoginWindow)) result.hashMode = 'base64';

    result.includesLanguage = /language\s*:/i.test(fullLoginWindow);
    result.includesSessionId = /sessionId/i.test(fullLoginWindow);

    result.snippets.push(fullLoginWindow.replace(/\s+/g, ' ').trim().slice(0, 720));
  }

  // 2. Capture `Request.request_get` / `request_post` implementation + axios wrapper
  const reqDefIdx = js.search(/request_get\s*[:=]/i);
  if (reqDefIdx !== -1) {
    const reqDefRaw = js.slice(Math.max(0, reqDefIdx - 80), Math.min(js.length, reqDefIdx + 900));
    if (/method\s*:\s*["']get["']/.test(reqDefRaw)) {
      result.requestGetMethod = 'get';
    } else if (/method\s*:\s*["']POST["']/i.test(reqDefRaw) && !/method\s*:\s*["']GET["']/i.test(reqDefRaw)) {
      result.requestGetMethod = 'POST';
    }
    const reqDefWin = reqDefRaw.replace(/\s+/g, ' ').trim().slice(0, 860);
    if (reqDefWin) result.snippets.push(reqDefWin);
  } else {
    const cgiIdx = js.search(/["'][^"']*http\.cgi["']/i);
    if (cgiIdx !== -1) {
      const cgiWin = js
        .slice(Math.max(0, cgiIdx - 80), Math.min(js.length, cgiIdx + 700))
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 660);
      if (cgiWin) result.snippets.push(cgiWin);
    }
  }

  // 3. Capture post-login `sessionStorage.setItem("sessionId", ...)` bootstrap / `Promise.all`
  const setSidIdx = js.search(/sessionStorage\.setItem\(\s*["']sessionId["']\s*,\s*[a-zA-Z0-9_$.]+\.sessionId/i);
  if (setSidIdx !== -1) {
    const setSidWin = js
      .slice(Math.max(0, setSidIdx - 40), Math.min(js.length, setSidIdx + 620))
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 600);
    if (setSidWin) result.snippets.push(setSidWin);
  } else {
    const getSidIdx = js.search(/sessionStorage\.getItem\(\s*["']sessionId["']\s*\)/i);
    if (getSidIdx !== -1) {
      const sidWin = js
        .slice(Math.max(0, getSidIdx - 120), Math.min(js.length, getSidIdx + 420))
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 500);
      if (sidWin) result.snippets.push(sidWin);
    }
  }

  // 4. Fallback scan if precision login match wasn't hit
  if (bestLoginIdx === -1) {
    const candidateWindows: {text: string; score: number}[] = [];
    const seenCompact = new Set<string>();
    const pushWindow = (centerIdx: number, matchLen: number, baseScore: number) => {
      const windowText = js.slice(
        Math.max(0, centerIdx - 140),
        Math.min(js.length, centerIdx + matchLen + 200)
      );
      if (isVendorBoilerplate(windowText)) return;
      const compact = windowText.replace(/\s+/g, ' ').trim();
      if (!compact || seenCompact.has(compact.slice(0, 100))) return;
      seenCompact.add(compact.slice(0, 100));
      let score = baseScore;
      if (/http\.cgi/i.test(windowText)) score += 5;
      if (/sessionId/i.test(windowText)) score += 4;
      if (/cmd\s*:\s*\d{1,4}/i.test(windowText)) score += 4;
      if (/\b(?:passwd|password|pwd)\b/i.test(windowText)) score += 4;
      candidateWindows.push({text: windowText, score});
    };

    const fallbackRegex =
      /cmd\s*:\s*\d{1,4}[^;{}]{0,240}(?:passwd|password|pwd|login|username)|(?:passwd|password|pwd|login|username)[^;{}]{0,240}cmd\s*:\s*\d{1,4}/gi;
    let m: RegExpExecArray | null;
    let count = 0;
    while ((m = fallbackRegex.exec(js)) !== null && count < 20) {
      pushWindow(m.index, m[0].length, 4);
      count++;
    }
    candidateWindows.sort((a, b) => b.score - a.score);
    for (const w of candidateWindows) {
      if (result.loginCmd === null) {
        const cmdM = /cmd\s*:\s*(\d{1,4})/i.exec(w.text);
        if (cmdM) result.loginCmd = Number(cmdM[1]);
      }
      if (!result.passwordField) {
        if (/\bpasswd\b/i.test(w.text)) result.passwordField = 'passwd';
        else if (/\bpassword\b/i.test(w.text)) result.passwordField = 'password';
        else if (/\bpwd\b/i.test(w.text)) result.passwordField = 'pwd';
      }
      if (!result.hashMode) {
        if (/JSEncrypt|RSA|publicKey/i.test(w.text)) result.hashMode = 'rsa';
        else if (/CryptoJS\.AES|AES\.encrypt/i.test(w.text)) result.hashMode = 'aes';
        else if (/sha256/i.test(w.text)) result.hashMode = 'sha256';
        else if (/\bmd5\b/i.test(w.text)) result.hashMode = 'md5';
      }
      if (/language\s*:/i.test(w.text)) result.includesLanguage = true;
      if (/sessionId/i.test(w.text)) result.includesSessionId = true;
      if (result.snippets.length < 3) {
        result.snippets.push(w.text.replace(/\s+/g, ' ').trim().slice(0, 320));
      }
    }
  }

  // 5. Capture post-login `sessionStorage.token` refresh UUID (e.g. `f3b70f2f-...`) so we don't treat it as telemetry
  const postTokenMatch =
    /request_get\(\s*["']([^"']{4,64})["']\s*\)\s*;?\s*sessionStorage\.token\s*=/i.exec(js);
  if (postTokenMatch) {
    result.postLoginTokenCmd = postTokenMatch[1];
  }

  // Build variable/property -> UUID lookup table so `request_get(CMD_INFO)` resolves too
  const uuidVarMap = new Map<string, string>();
  const uuidAssignRegex =
    /([A-Za-z_$][A-Za-z0-9_$]{0,40})\s*[:=]\s*["']([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})["']/gi;
  let uaM: RegExpExecArray | null;
  while ((uaM = uuidAssignRegex.exec(js)) !== null) {
    if (!uuidVarMap.has(uaM[1])) {
      uuidVarMap.set(uaM[1], uaM[2]);
    }
  }

  // Locate core Pinia/store dashboard data loaders (`getLoopData`, `getConfigData`, `getInitData`, `getHomeInfo`, etc.)
  const coreDashboardCmds = new Set<string>();
  const storeLoaderRegex =
    /\b(?:getLoopData|getConfigData|getInitData|getHomeData|getHomeInfo|getStatusData|getDeviceList|getClientList|getBatteryInfo|getTrafficData|getFlowData)\b\s*(?:[:=]\s*(?:async\s*)?(?:\([^)]{0,32}\)\s*=>|(?:async\s+)?function\s*\(|[A-Za-z_$]\w*\s*=>)|\([^)]{0,32}\)\s*(?:\{|=>))/gi;
  let slM: RegExpExecArray | null;
  while ((slM = storeLoaderRegex.exec(js)) !== null) {
    const bodyWin = js.slice(slM.index, Math.min(js.length, slM.index + 2400));
    const directCalls = /request_(?:get|post)\(\s*["']([^"']{4,64})["']/gi;
    let dcM: RegExpExecArray | null;
    while ((dcM = directCalls.exec(bodyWin)) !== null) {
      coreDashboardCmds.add(dcM[1]);
    }
    const identCalls =
      /request_(?:get|post)\(\s*(?:[A-Za-z_$][A-Za-z0-9_$]*\.)?([A-Za-z_$][A-Za-z0-9_$]{1,40})\s*[,)]/gi;
    let icM: RegExpExecArray | null;
    while ((icM = identCalls.exec(bodyWin)) !== null) {
      const resolved = uuidVarMap.get(icM[1]);
      if (resolved) coreDashboardCmds.add(resolved);
    }
    if (result.snippets.length < 8) {
      result.snippets.push(bodyWin.replace(/\s+/g, ' ').trim().slice(0, 500));
    }
  }

  // Extract telemetry/status cmd IDs (numbers or UUIDs) without stopping on `;` or `{` boundaries
  const bootstrapIdx = js.search(/sessionStorage\.setItem\(\s*["']sessionId["']\s*,\s*[a-zA-Z0-9_$.]+\.sessionId/i);
  const bootstrapWindow =
    bootstrapIdx !== -1
      ? js.slice(bootstrapIdx, Math.min(js.length, bootstrapIdx + 950))
      : '';
  const bootstrapCmds = new Set<string>();
  if (bootstrapWindow) {
    const bootCallRegex = /request_(?:get|post)\(\s*["']([^"']{4,64})["']/gi;
    let bootM: RegExpExecArray | null;
    while ((bootM = bootCallRegex.exec(bootstrapWindow)) !== null) {
      bootstrapCmds.add(bootM[1]);
    }
  }

  const telemetryCategories: {name: string; regex: RegExp; weight: number}[] = [
    {
      name: 'signal',
      regex: /(?:rsrp|sinr|rsrq|nr5g|nr_?band|\b5g\b|\blte\b|rssi|cell_?id|signal|network_?type|net_?select|modem|\bsim\b|imei|imsi|iccid)/i,
      weight: 5,
    },
    {
      name: 'traffic',
      regex: /(?:thrpt|throughput|rx_?rate|tx_?rate|dl_?speed|ul_?speed|rxSpeed|txSpeed|downSpeed|upSpeed|monthly|traffic|wan_?link|wanLink|\bflow\b|getLoopData)/i,
      weight: 5,
    },
    {
      name: 'devices',
      regex: /(?:station|sta_?list|client|dhcp|online_?dev|mac_?addr|macAddr|ipAddr|device_?list|deviceList|host_?name|hostname|hostName|lan_?host|terminal)/i,
      weight: 5,
    },
    {
      name: 'battery',
      regex: /(?:battery|charging|isCharging|\bsoc\b|bat_?pers|power_?mode|powerPercent)/i,
      weight: 5,
    },
    {
      name: 'wifi',
      regex: /(?:ssid|wifi|wlan|radio|\bband\b|channel|security|passphrase)/i,
      weight: 4,
    },
    {
      name: 'info',
      regex: /(?:device_?name|deviceName|hardware_?version|wa_inner_version|sw_?version|swVersion|\bmodel\b|firmware|sys_?info|sysInfo|devInfo|overview|dashboard|getConfigData|getInitData)/i,
      weight: 4,
    },
  ];
  const lowPriorityRegex =
    /(?:\bsms\b|\bussd\b|\binbox\b|\boutbox\b|pin_?code|\bpuk\b|tr069|cwmp|firewall|port_?forward|\bdmz\b|\bupnp\b|\bddns\b|\bvpn\b|fota|upgrade|backup|restore|traceroute|adguard|openvpn|vxlan|vlan|multipleDhcp|wifiWorkMode|staticRout|cellLock)/i;
  const postQueryKeywordRegex =
    /(?:getSta|getDevice|getClient|getSignal|getBattery|getWifi|getFlow|getInfo|getStatus|getHome|getWan|getLan|getTerminal|dhcpList|station|sta_list|rsrp|sinr|online|mac|ipAddr|hostName|connected|traffic|speed|rate|bytes|battery|percent|power|rx_|tx_)/i;

  interface CmdCandidate {
    cmd: number | string;
    score: number;
    isRequestGet: boolean;
    isPostQuery: boolean;
  }

  const candidateMap = new Map<string, CmdCandidate>();
  const recordCandidate = (
    val: number | string,
    idx: number,
    isRequestGet: boolean,
    isPostQuery = false
  ) => {
    if (
      val === 0 ||
      val === '0' ||
      val === result.loginCmd ||
      val === result.preLoginTokenCall?.cmd ||
      val === result.postLoginTokenCmd
    ) {
      return;
    }
    const key = String(val);
    const before = js.slice(Math.max(0, idx - 260), idx);
    const after = js.slice(idx, Math.min(js.length, idx + 420));
    if (isVendorBoilerplate(before + after)) return;

    const ctx = `${before} ${after}`;
    let score = bootstrapCmds.has(key) ? 8 : 0;
    if (coreDashboardCmds.has(key)) {
      score += 20;
    }

    // Parameterless `request_get("uuid")` gets a bonus vs parameterized `request_get("uuid", {...})`
    const callTail = js.slice(idx, Math.min(js.length, idx + 64));
    if (isRequestGet) {
      if (/request_get\(\s*["'][^"']+["']\s*\)/.test(callTail)) {
        score += 6;
      } else if (/request_get\(\s*["'][^"']+["']\s*,/.test(callTail)) {
        score -= 5;
      }
    }

    for (const cat of telemetryCategories) {
      if (cat.regex.test(ctx)) {
        score += cat.weight;
      }
    }
    if (lowPriorityRegex.test(ctx)) {
      score -= 15;
    }

    const existing = candidateMap.get(key);
    if (!existing || score > existing.score) {
      candidateMap.set(key, {
        cmd: val,
        score,
        isRequestGet: isRequestGet || Boolean(existing?.isRequestGet),
        isPostQuery: isPostQuery && !isRequestGet && !existing?.isRequestGet,
      });
    }
  };

  // Scan all `request_get("uuid")` calls
  const reqGetCallRegex = /request_get\(\s*["']([^"']{4,64})["']/gi;
  let rgM: RegExpExecArray | null;
  while ((rgM = reqGetCallRegex.exec(js)) !== null) {
    recordCandidate(rgM[1], rgM.index, true, false);
  }

  // Scan `request_get(ident)` / `request_get(obj.ident)` resolved via uuidVarMap
  const reqGetIdentRegex = /request_get\(\s*(?:[A-Za-z_$][A-Za-z0-9_$]*\.)?([A-Za-z_$][A-Za-z0-9_$]{1,40})\s*[,)]/gi;
  let rgiM: RegExpExecArray | null;
  while ((rgiM = reqGetIdentRegex.exec(js)) !== null) {
    const resolved = uuidVarMap.get(rgiM[1]);
    if (resolved) {
      recordCandidate(resolved, rgiM.index, true, false);
    }
  }

  // Scan numeric `cmd: 105` calls near telemetry objects
  const numericCmdRegex = /\bcmd\s*:\s*(\d{1,4})\b/gi;
  let ncM: RegExpExecArray | null;
  while ((ncM = numericCmdRegex.exec(js)) !== null) {
    recordCandidate(Number(ncM[1]), ncM.index, false, false);
  }

  // Scan `request_post("uuid")` that are actually read/query endpoints (common for paginated device/station tables)
  const reqPostQueryRegex = /request_post\(\s*["']([^"']{4,64})["']/gi;
  let rpqM: RegExpExecArray | null;
  while ((rpqM = reqPostQueryRegex.exec(js)) !== null) {
    const ctx = js.slice(Math.max(0, rpqM.index - 180), Math.min(js.length, rpqM.index + 260));
    if (postQueryKeywordRegex.test(ctx) || coreDashboardCmds.has(rpqM[1])) {
      recordCandidate(rpqM[1], rpqM.index, false, true);
    }
  }

  // Always scan UUID string literals in command tables when fewer than 8 high-confidence telemetry hits exist
  const highScoreCount = Array.from(candidateMap.values()).filter((c) => c.score >= 8).length;
  if (highScoreCount < 8) {
    const uuidLiteralRegex =
      /["']([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})["']/gi;
    let ulM: RegExpExecArray | null;
    while ((ulM = uuidLiteralRegex.exec(js)) !== null) {
      recordCandidate(ulM[1], ulM.index, false, false);
    }
  }

  const allCandidates = Array.from(candidateMap.values()).sort((a, b) => b.score - a.score);
  const selectedGet: (number | string)[] = [];
  const selectedPostQuery: (number | string)[] = [];
  const selectedKeys = new Set<string>();

  for (const c of allCandidates) {
    if (selectedGet.length + selectedPostQuery.length >= 22) break;
    if (c.score > 0 || (c.isRequestGet && c.score >= 0 && selectedGet.length < 10)) {
      const k = String(c.cmd);
      if (!selectedKeys.has(k)) {
        selectedKeys.add(k);
        if (c.isPostQuery) {
          selectedPostQuery.push(c.cmd);
        } else {
          selectedGet.push(c.cmd);
        }
      }
    }
  }
  result.statusCmds = selectedGet;
  result.postQueryCmds = selectedPostQuery;

  // 6. Extract action POST command UUIDs for controls (reboot, Wi-Fi, radio, cellular, MAC filter)
  const actionMatchers: {goformId: string; regex: RegExp}[] = [
    {goformId: 'REBOOT_DEVICE', regex: /(?:reboot|restartDevice|restartSystem|systemReboot)/i},
    {goformId: 'SET_RADIO_SWITCH', regex: /(?:radioOff|wifiSwitch|wlanSwitch|wifiEnable|wlanEnable)/i},
    {goformId: 'SET_MOBILE_DATA_SWITCH', regex: /(?:mobile_?data|dataSwitch|cellularSwitch|wanSwitch|mobileData)/i},
    {goformId: 'SET_WIFI_INFO', regex: /(?:setWifi|saveWifi|ssid|passphrase|wpa|wifiConfig)/i},
    {goformId: 'SET_MAC_FILTER', regex: /(?:mac_?filter|macFilter|blacklist|aclRule)/i},
    {goformId: 'SET_BEARER_PREFERENCE', regex: /(?:net_?select|networkMode|preferredMode|nr5gMode|bandLock)/i},
  ];
  const actionBestScore: Record<string, number> = {};
  const reqPostRegex = /request_post\(\s*["']([^"']{4,64})["']/gi;
  let rpM: RegExpExecArray | null;
  while ((rpM = reqPostRegex.exec(js)) !== null) {
    const cmdVal = rpM[1];
    if (
      cmdVal === result.loginCmd ||
      cmdVal === result.preLoginTokenCall?.cmd ||
      cmdVal === result.postLoginTokenCmd
    ) {
      continue;
    }
    const beforeStart = Math.max(0, rpM.index - 110);
    const beforeCtx = js.slice(beforeStart, rpM.index);
    const afterCtx = js.slice(rpM.index, Math.min(js.length, rpM.index + 140));
    const fullCtx = beforeCtx + afterCtx;
    const callOffsetInCtx = rpM.index - beforeStart;

    for (const matcher of actionMatchers) {
      const m = matcher.regex.exec(fullCtx);
      if (!m) continue;
      // Closer keyword to request_post(...) wins cleanly even in dense minified JS
      const dist = Math.abs(m.index - callOffsetInCtx);
      const score = 300 - dist + (m.index < callOffsetInCtx ? 30 : 0);
      if (score > (actionBestScore[matcher.goformId] ?? -1)) {
        actionBestScore[matcher.goformId] = score;
        result.actionCmds[matcher.goformId] = cmdVal;
      }
    }
  }

  return result;
}

export function sanitizeManualSessionId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('{') || trimmed.includes('routerUrl') || trimmed.includes('password')) {
    const sidMatch = /sessionId["']?\s*:\s*["']([^"']+)["']/i.exec(trimmed);
    return sidMatch ? sidMatch[1].trim() : '';
  }
  return trimmed;
}

export function formatHttpCgiResponseNote(rawBody: string, maxLen = 220): string {
  const compact = rawBody.replace(/\s+/g, ' ').trim();
  if (!compact) return '(empty response)';
  return compact.length > maxLen ? `${compact.slice(0, maxLen)}…` : compact;
}

export function isHttpCgiAuthFailure(json: Record<string, unknown>): boolean {
  if (json['success'] === false) return true;
  if (json['result'] === 'failure' || json['result'] === 'fail') return true;
  const retcode = json['retcode'] ?? json['code'] ?? json['errCode'] ?? json['errorCode'];
  if (typeof retcode === 'number' && retcode !== 0 && retcode !== 200) return true;
  if (typeof retcode === 'string' && retcode !== '0' && retcode !== '200' && retcode !== '') {
    return true;
  }
  return false;
}

export function isHttpCgiSessionExpired(json: Record<string, unknown>): boolean {
  if (!isHttpCgiAuthFailure(json)) return false;
  const msg = String(json['message'] ?? json['msg'] ?? json['error'] ?? '');
  return /\b(?:NO_AUTH|UNAUTH|UNAUTHORIZED|SESSION_EXPIRED|NOT_LOGIN|NEED_LOGIN)\b/i.test(msg);
}

export function shouldTreatHttpCgiAsExpired(okCount: number, authFailCount: number): boolean {
  if (authFailCount <= 0) return false;
  return okCount === 0 || authFailCount >= okCount;
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value.replace(/[^\d.-]/g, ''));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function inferCategory(hostname: string): DeviceCategory {
  const lower = hostname.toLowerCase();
  if (lower.includes('macbook') || lower.includes('laptop') || lower.includes('pc') || lower.includes('thinkpad')) {
    return 'laptop';
  }
  if (lower.includes('iphone') || lower.includes('pixel') || lower.includes('galaxy') || lower.includes('phone')) {
    return 'phone';
  }
  if (lower.includes('tv') || lower.includes('bravia') || lower.includes('roku') || lower.includes('fire')) {
    return 'tv';
  }
  if (lower.includes('ps5') || lower.includes('playstation') || lower.includes('xbox') || lower.includes('nintendo')) {
    return 'console';
  }
  if (lower.includes('ipad') || lower.includes('tab')) {
    return 'tablet';
  }
  return 'iot';
}

export function parseZltStationList(rawStations: unknown): ConnectedDevice[] {
  if (!Array.isArray(rawStations)) return [];
  return rawStations
    .map((entry, idx): ConnectedDevice | null => {
      if (!entry || typeof entry !== 'object') return null;
      const item = entry as Record<string, unknown>;
      const rawMac =
        item['mac_addr'] ??
        item['mac'] ??
        item['Mac'] ??
        item['macAddr'] ??
        item['macAddress'] ??
        item['staMac'] ??
        item['clientMac'];
      const rawIp =
        item['ip_addr'] ??
        item['ip'] ??
        item['Ip'] ??
        item['ipAddr'] ??
        item['ipAddress'] ??
        item['ipv4'] ??
        item['clientIp'];
      const rawHostname =
        item['hostname'] ??
        item['hostName'] ??
        item['dev_name'] ??
        item['devName'] ??
        item['deviceName'] ??
        item['HostName'] ??
        item['name'] ??
        item['alias'];

      const hasMac = rawMac !== undefined && rawMac !== null && String(rawMac).trim() !== '';
      const hasIp = rawIp !== undefined && rawIp !== null && String(rawIp).trim() !== '';
      // Never convert UI option entries ({ name: "11b only", value: "0" }) or config lists into connected clients
      if (!hasMac && !hasIp) return null;

      const mac = String(hasMac ? rawMac : `00:00:00:00:00:0${idx}`);
      const ip = String(hasIp ? rawIp : `192.168.1.${100 + idx}`);
      const hostname = String(
        rawHostname && String(rawHostname).trim() ? rawHostname : `Client ${idx + 1}`
      );
      const band = detectDeviceWifiBand(item);

      const rxKbps = toNumber(
        item['rx_rate'] ??
          item['dl_rate'] ??
          item['DownSpeed'] ??
          item['downSpeed'] ??
          item['dlSpeed'] ??
          item['rxSpeed'] ??
          item['curRxRate'] ??
          item['rxRate'] ??
          item['dl_speed'] ??
          item['downloadRate'],
        0
      );
      const txKbps = toNumber(
        item['tx_rate'] ??
          item['ul_rate'] ??
          item['UpSpeed'] ??
          item['upSpeed'] ??
          item['ulSpeed'] ??
          item['txSpeed'] ??
          item['curTxRate'] ??
          item['txRate'] ??
          item['ul_speed'] ??
          item['uploadRate'],
        0
      );

      return {
        id: `zlt-${mac.toLowerCase().replace(/[^a-z0-9]/g, '') || idx}`,
        name: hostname,
        category: inferCategory(hostname),
        ipAddress: ip,
        macAddress: mac.toUpperCase(),
        band,
        downloadMbps: round1(Math.max(0, rxKbps / 1000)),
        uploadMbps: round1(Math.max(0, txKbps / 1000)),
        signalStrengthDbm: toNumber(
          item['rssi'] ?? item['Signal'] ?? item['signal'] ?? item['signalStrength'] ?? item['wifiRssi'],
          -58
        ),
        connectedSince: String(
          item['connect_time'] ??
            item['onlineTime'] ??
            item['online_time'] ??
            item['connectTime'] ??
            item['upTime'] ??
            'Active'
        ),
        sessionDataMb: Math.round(
          toNumber(item['rx_bytes'] ?? item['rxBytes'] ?? item['downBytes'] ?? item['totalBytes'], 0) /
            (1024 * 1024)
        ),
        priority: 'auto',
        blocked: Boolean(
          item['blocked'] === '1' ||
            item['blocked'] === true ||
            item['isBlocked'] === true ||
            item['blackFlag'] === '1'
        ),
      };
    })
    .filter((d): d is ConnectedDevice => d !== null);
}

export function detectDeviceWifiBand(item: Record<string, unknown>): WifiBand {
  const candidates = [
    item['band'],
    item['wifiBand'],
    item['wifi_mode'],
    item['wifiMode'],
    item['wifiType'],
    item['bandType'],
    item['radio'],
    item['radioType'],
    item['connectType'],
    item['connect_type'],
    item['connType'],
    item['linkType'],
    item['netType'],
    item['interface'],
    item['Interface'],
    item['iface'],
    item['wlan'],
    item['ap'],
    item['apName'],
    item['deviceType'],
    item['type'],
  ];

  for (const raw of candidates) {
    if (raw === undefined || raw === null) continue;
    const lower = String(raw).trim().toLowerCase();
    if (!lower) continue;
    if (
      lower.includes('2.4') ||
      lower.includes('24g') ||
      lower.includes('2g') ||
      lower.includes('2_4') ||
      lower.includes('wlan2') ||
      lower.includes('wifi2') ||
      lower.includes('wifi_24') ||
      lower.includes('ra0') ||
      lower.includes('wl0') ||
      lower.includes('ath0') ||
      lower.includes('11b') ||
      lower.includes('11g') ||
      (lower.includes('11n') && !lower.includes('5g') && !lower.includes('ac'))
    ) {
      return '2.4 GHz';
    }
    if (
      lower.includes('5g') ||
      lower.includes('5.8') ||
      lower.includes('5ghz') ||
      lower.includes('wlan5') ||
      lower.includes('wifi5') ||
      lower.includes('11a') ||
      lower.includes('11ac')
    ) {
      return '5 GHz';
    }
  }

  const freqVal = toNumber(item['freq'] ?? item['frequency'], 0);
  if (freqVal >= 2400 && freqVal <= 2500) return '2.4 GHz';
  if (freqVal >= 5000 && freqVal <= 5950) return '5 GHz';

  const chVal = toNumber(item['channel'] ?? item['wifiChannel'], 0);
  if (chVal >= 1 && chVal <= 14) return '2.4 GHz';
  if (chVal >= 36 && chVal <= 177) return '5 GHz';

  const ssidVal = String(item['ssid'] ?? item['ssidName'] ?? '').toLowerCase();
  if (ssidVal.includes('2.4') || ssidVal.includes('24g') || ssidVal.includes('_2g')) {
    return '2.4 GHz';
  }

  return '5 GHz';
}

function isLikelyDeviceArray(arr: unknown[]): boolean {
  return arr.some((entry) => {
    if (!entry || typeof entry !== 'object') return false;
    const rec = entry as Record<string, unknown>;
    const keys = Object.keys(rec);
    if (keys.length === 0) return false;
    // Reject UI dropdown/option dictionaries ({ name, value }, { wifiWorkMode }, etc.)
    if (rec['wifiWorkMode'] !== undefined) return false;
    if (rec['value'] !== undefined && rec['mac'] === undefined && rec['macAddr'] === undefined && rec['mac_addr'] === undefined && rec['ip'] === undefined && rec['ipAddr'] === undefined && rec['ip_addr'] === undefined) {
      return false;
    }
    return keys.some((k) =>
      /^(?:mac|mac_?addr|macaddress|sta_?mac|client_?mac|ip|ip_?addr|ipaddress|ipv4|client_?ip|host_?ip)$/i.test(
        k
      )
    );
  });
}

function appendStationEntries(merged: Record<string, unknown>, list: unknown[]): void {
  if (!Array.isArray(list) || list.length === 0) return;
  const existing = Array.isArray(merged['station_list']) ? (merged['station_list'] as unknown[]) : [];
  if (existing.length === 0) {
    merged['station_list'] = list;
    return;
  }
  const seen = new Set(
    existing.map((e) => {
      if (!e || typeof e !== 'object') return '';
      const rec = e as Record<string, unknown>;
      return String(rec['mac_addr'] ?? rec['mac'] ?? rec['macAddr'] ?? rec['ip_addr'] ?? rec['ip'] ?? '').toLowerCase();
    })
  );
  const combined = [...existing];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const key = String(rec['mac_addr'] ?? rec['mac'] ?? rec['macAddr'] ?? rec['ip_addr'] ?? rec['ip'] ?? '').toLowerCase();
    if (!key || !seen.has(key)) {
      if (key) seen.add(key);
      combined.push(item);
    }
  }
  merged['station_list'] = combined;
}

function flattenObjectLevels(
  merged: Record<string, unknown>,
  obj: Record<string, unknown>,
  prefix = '',
  depth = 0
): void {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) {
      merged[k] = v;
      if (isLikelyDeviceArray(v)) {
        appendStationEntries(merged, v);
      }
    } else if (typeof v === 'object') {
      if (depth < 2) {
        flattenObjectLevels(merged, v as Record<string, unknown>, `${k}_`, depth + 1);
      }
    } else {
      if (prefix) {
        merged[`${prefix}${k}`] = v;
      }
      if (merged[k] === undefined || prefix.toLowerCase().includes('nr')) {
        merged[k] = v;
      }
    }
  }
}

export function mergeHttpCgiChunk(
  merged: Record<string, unknown>,
  chunk: Record<string, unknown>
): void {
  const dataVal = chunk['data'];
  const datasVal = chunk['datas'];

  const handleArrayPayload = (arr: unknown[], treatEmptyAsDevices: boolean): void => {
    if (arr.length === 0) {
      if (treatEmptyAsDevices) {
        merged['__has_empty_station_list'] = true;
      }
      return;
    }
    const nonEmpty = arr.filter(
      (entry): entry is Record<string, unknown> =>
        Boolean(entry) && typeof entry === 'object' && Object.keys(entry as Record<string, unknown>).length > 0
    );
    if (nonEmpty.length === 0) {
      // Ignore `[{}]` placeholder rows emitted by empty firmware config tables (e.g. cmd 115)
      return;
    }
    if (isLikelyDeviceArray(nonEmpty)) {
      appendStationEntries(merged, nonEmpty);
    } else if (nonEmpty.length === 1) {
      flattenObjectLevels(merged, nonEmpty[0]);
    }
  };

  if (Array.isArray(dataVal)) {
    handleArrayPayload(dataVal, true);
    return;
  }

  for (const [k, v] of Object.entries(chunk)) {
    if (
      k === 'data' ||
      k === 'datas' ||
      k === 'success' ||
      k === 'message' ||
      k === 'cmd' ||
      k === 'retcode' ||
      k === 'code'
    ) {
      continue;
    }
    if (v !== undefined && v !== null) {
      if (Array.isArray(v) && isLikelyDeviceArray(v)) {
        appendStationEntries(merged, v);
      } else {
        merged[k] = v;
      }
    }
  }

  if (Array.isArray(datasVal)) {
    handleArrayPayload(datasVal, false);
  } else if (datasVal && typeof datasVal === 'object') {
    flattenObjectLevels(merged, datasVal as Record<string, unknown>);
  }

  if (dataVal && typeof dataVal === 'object') {
    flattenObjectLevels(merged, dataVal as Record<string, unknown>);
  }
}

function parseThroughputMbps(rawVal: unknown, keyName: string): number {
  if (typeof rawVal === 'string') {
    const lower = rawVal.toLowerCase().trim();
    const num = toNumber(rawVal, 0);
    if (lower.includes('gbps') || lower.includes('gb/s')) return round1(num * 1000);
    if (lower.includes('mbps')) return round1(num);
    if (lower.includes('mb/s')) return round1(num * 8);
    if (lower.includes('kbps')) return round1(num / 1000);
    if (lower.includes('kb/s')) return round1((num * 8) / 1000);
    if (lower.includes('bps')) return round1(num / 1_000_000);
    if (lower.includes('b/s')) return round1((num * 8) / 1_000_000);
  }
  const num = toNumber(rawVal, 0);
  const k = keyName.toLowerCase();
  if (k.includes('mbps')) return round1(Math.max(0, num));
  if (k.includes('kbps')) return round1(Math.max(0, num / 1000));
  if (k.endsWith('_bps') || k.endsWith('bps')) return round1(Math.max(0, num / 1_000_000));
  return round1(Math.max(0, (num * 8) / 1_000_000));
}

function pickFirstKey(raw: Record<string, unknown>, keys: string[]): {key: string; value: unknown} | null {
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(raw)) {
    if (v !== undefined && v !== null && v !== '') {
      const lk = k.toLowerCase();
      if (!lowerMap.has(lk)) {
        lowerMap.set(lk, v);
      }
    }
  }
  for (const k of keys) {
    const exact = raw[k];
    if (exact !== undefined && exact !== null && exact !== '') {
      return {key: k, value: exact};
    }
    const lowerVal = lowerMap.get(k.toLowerCase());
    if (lowerVal !== undefined) {
      return {key: k, value: lowerVal};
    }
  }
  return null;
}

export function parseZltTelemetryPayload(
  rawInput: Record<string, unknown>,
  routerUrl: string,
  protocol: ZltProtocolVariant = 'reqproc'
): ZltTelemetrySnapshot {
  const raw: Record<string, unknown> = {};
  mergeHttpCgiChunk(raw, rawInput);

  const dlEntry = pickFirstKey(raw, [
    'downloadMbps',
    'dlMbps',
    'downMbps',
    'realtime_rx_thrpt',
    'rx_thrpt',
    'dl_speed',
    'rx_speed',
    'down_speed',
    'download_speed',
    'downloadSpeed',
    'cur_dl_speed',
    'curDlSpeed',
    'realtime_dl_speed',
    'realtimeDlSpeed',
    'downSpeed',
    'dlSpeed',
    'downRate',
    'dlRate',
    'dl_rate',
    'rx_rate',
    'rxRate',
    'curDlRate',
    'wanRxSpeed',
    'wan_rx_rate',
    'wanRxRate',
    'rx_kbps',
    'dlKbps',
    'rxSpeedKbps',
    'rx_bps',
    'dl_bps',
    'rxBytesPerSec',
    'downlinkRate',
    'rxSpeed',
  ]);
  const ulEntry = pickFirstKey(raw, [
    'uploadMbps',
    'ulMbps',
    'upMbps',
    'realtime_tx_thrpt',
    'tx_thrpt',
    'ul_speed',
    'tx_speed',
    'up_speed',
    'upload_speed',
    'uploadSpeed',
    'cur_ul_speed',
    'curUlSpeed',
    'realtime_ul_speed',
    'realtimeUlSpeed',
    'upSpeed',
    'ulSpeed',
    'upRate',
    'ulRate',
    'ul_rate',
    'tx_rate',
    'txRate',
    'curUlRate',
    'wanTxSpeed',
    'wan_tx_rate',
    'wanTxRate',
    'tx_kbps',
    'ulKbps',
    'txSpeedKbps',
    'tx_bps',
    'ul_bps',
    'txBytesPerSec',
    'uplinkRate',
    'txSpeed',
  ]);

  const hasLiveTraffic = dlEntry !== null || ulEntry !== null;
  const downloadMbps = dlEntry ? parseThroughputMbps(dlEntry.value, dlEntry.key) : 0;
  const uploadMbps = ulEntry ? parseThroughputMbps(ulEntry.value, ulEntry.key) : 0;

  const rsrpEntry = pickFirstKey(raw, [
    'Z5g_rsrp',
    'RSRP_5G',
    'nr_rsrp',
    'nrRsrp',
    'nr5g_rsrp',
    'nr5gRsrp',
    'rsrp5g',
    'ss_rsrp',
    'ssRsrp',
    'RSRP',
    'rsrp',
    'lte_rsrp',
    'lteRsrp',
  ]);
  const sinrEntry = pickFirstKey(raw, [
    'Z5g_sinr',
    'SINR_5G',
    'nr_sinr',
    'nrSinr',
    'nr5g_sinr',
    'nr5gSinr',
    'sinr5g',
    'ss_sinr',
    'ssSinr',
    'SINR',
    'sinr',
    'lte_sinr',
    'lteSinr',
  ]);
  const rsrqEntry = pickFirstKey(raw, [
    'Z5g_rsrq',
    'RSRQ_5G',
    'nr_rsrq',
    'nrRsrq',
    'nr5g_rsrq',
    'nr5gRsrq',
    'ss_rsrq',
    'ssRsrq',
    'RSRQ',
    'rsrq',
    'lte_rsrq',
    'lteRsrq',
  ]);

  const hasLiveSignal = rsrpEntry !== null || sinrEntry !== null || rsrqEntry !== null;
  const rsrpDbm = rsrpEntry ? toNumber(rsrpEntry.value, -82) : -82;
  const sinrDb = sinrEntry ? toNumber(sinrEntry.value, 20) : 20;
  const rsrqDb = rsrqEntry ? toNumber(rsrqEntry.value, -9) : -9;

  const netTypeEntry = pickFirstKey(raw, [
    'network_type_str',
    'network_type',
    'netType',
    'networkType',
    'sysMode',
    'rat',
  ]);
  const netType = netTypeEntry ? String(netTypeEntry.value) : 'NR5G';

  const bandEntry = pickFirstKey(raw, [
    'nr5g_action_band',
    'currentband_5g',
    'nrBand',
    'band5g',
    'nr5gBand',
    'currentband',
    'lteBand',
    'band',
    'freqBand',
    'workBand',
  ]);
  const nrBand = bandEntry ? String(bandEntry.value) : 'n78 (Sub-6 NR)';

  const modeRaw = String(
    raw['net_select'] ?? raw['networkMode'] ?? raw['netMode'] ?? raw['preferMode'] ?? '5G_AUTO'
  );
  const networkMode: NetworkMode =
    modeRaw.includes('4G') || (netType.includes('LTE') && !netType.includes('5G')) || netType === '4G'
      ? '4G LTE'
      : modeRaw.includes('ONLY')
      ? '5G Only'
      : '5G Auto';

  const batteryEntry = pickFirstKey(raw, [
    'battery_pers',
    'battery_level',
    'battery_capacity',
    'batteryCapacity',
    'battery_percent',
    'battery',
    'batteryPercent',
    'batteryLevel',
    'bat_percent',
    'bat_level',
    'bat_cap',
    'batPercent',
    'batLevel',
    'powerPercent',
    'power_percent',
    'electric_quantity',
    'electricQuantity',
    'batPers',
    'soc',
  ]);
  const batteryPercent = batteryEntry
    ? Math.min(100, Math.max(0, Math.round(toNumber(batteryEntry.value, 0))))
    : null;
  const hasLiveBattery = batteryPercent !== null;

  const chargingEntry = pickFirstKey(raw, [
    'battery_charging',
    'charging',
    'isCharging',
    'charging_flag',
    'chargingFlag',
    'charge_flag',
    'chargeFlag',
    'chargeStatus',
    'charge_status',
    'chargerStatus',
    'battery_status',
    'batteryStatus',
    'charge_state',
    'chargeState',
    'acConnected',
  ]);
  const batteryCharging = chargingEntry
    ? chargingEntry.value === '1' ||
      chargingEntry.value === 1 ||
      chargingEntry.value === true ||
      String(chargingEntry.value).toLowerCase().includes('charg')
    : null;

  const towerEntry = pickFirstKey(raw, ['CELL_ID_5G', 'CELL_ID', 'cell_id', 'cellId', 'towerId']);
  const towerId = towerEntry ? String(towerEntry.value) : null;
  const freqEntry = pickFirstKey(raw, ['FREQ_5G', 'FREQ', 'frequencyMhz', 'freqMhz']);
  const parsedFreq = freqEntry ? Math.round(toNumber(freqEntry.value, 0)) : 0;
  const frequencyMhz = parsedFreq > 0 ? parsedFreq : null;

  const monthlyBytes =
    toNumber(raw['monthly_rx_bytes'] ?? raw['monthRxBytes'] ?? raw['monthDlBytes'], 0) +
    toNumber(raw['monthly_tx_bytes'] ?? raw['monthTxBytes'] ?? raw['monthUlBytes'], 0);
  const monthlyUsedGb = round1(monthlyBytes / (1024 * 1024 * 1024));

  const explicitDeviceListSource =
    raw['station_list'] ??
    raw['sta_list'] ??
    raw['clients'] ??
    raw['clientList'] ??
    raw['dhcp_list'] ??
    raw['dhcpList'] ??
    raw['wifi_sta'] ??
    raw['wifiSta'] ??
    raw['device_list'] ??
    raw['deviceList'] ??
    raw['onlineList'] ??
    raw['lanHosts'] ??
    raw['lanHostList'] ??
    raw['terminalList'] ??
    raw['terminals'] ??
    raw['connectedDevices'];
  const stationSource =
    explicitDeviceListSource ??
    raw['rows'] ??
    raw['records'] ??
    raw['list'];
  const devices = parseZltStationList(stationSource);
  const hasLiveDevices =
    devices.length > 0 ||
    (Array.isArray(explicitDeviceListSource) && explicitDeviceListSource.length === 0) ||
    raw['__has_empty_station_list'] === true;

  const wlan2g = raw['wLan2g_switch'] ?? raw['wifiOpen_24'];
  const wlan5g = raw['wLan5g_switch'] ?? raw['wifiOpen_5'];
  const hasWlanSwitch = wlan2g !== undefined || wlan5g !== undefined;
  const wlanSwitchOn = String(wlan2g ?? '0') === '1' || String(wlan5g ?? '0') === '1';

  return {
    source: 'zlt-live',
    protocol,
    routerUrl,
    model: String(
      raw['realDevice5g'] ??
        raw['hardware_version'] ??
        raw['device_name'] ??
        raw['model'] ??
        raw['deviceName'] ??
        raw['productModel'] ??
        'ZLT X17U'
    ),
    softwareVersion: String(
      raw['wa_inner_version'] ??
        raw['cr_version'] ??
        raw['sw_version'] ??
        raw['swVersion'] ??
        raw['softwareVersion'] ??
        raw['fwVersion'] ??
        '4.1.25'
    ),
    downloadMbps,
    uploadMbps,
    rsrpDbm,
    sinrDb,
    rsrqDb,
    nrBand,
    frequencyMhz,
    towerId,
    networkMode,
    batteryPercent,
    batteryCharging,
    ssid: String(
      raw['SSID1'] ??
        raw['ssid'] ??
        raw['ssid2g'] ??
        raw['ssid5g'] ??
        raw['wifiSsid'] ??
        raw['wlanSsid'] ??
        'Airtel_5G_Home'
    ),
    wifiEnabled:
      String(raw['RadioOff'] ?? '0') !== '1' &&
      raw['wifiEnabled'] !== false &&
      raw['wifiSwitch'] !== '0' &&
      raw['wlanEnable'] !== false &&
      (!hasWlanSwitch || wlanSwitchOn),
    mobileDataEnabled:
      String(raw['ppp_status'] ?? 'ppp_connected') !== 'ppp_disconnected' &&
      raw['mobileDataEnabled'] !== false &&
      raw['dataSwitch'] !== '0',
    monthlyUsedGb,
    devices,
    hasLiveTraffic,
    hasLiveSignal,
    hasLiveBattery,
    hasLiveDevices,
  };
}

export class ZltBridgeClient {
  private routerUrl: string | null = (() => {
    const raw = process.env['ZLT_ROUTER_URL'];
    if (!raw) return null;
    const check = validateLocalRouterUrl(raw);
    return check.ok ? check.url : null;
  })();
  private password: string = process.env['ZLT_ROUTER_PASSWORD'] ?? '';
  private sessionCookie = '';
  private sessionId = '';
  private postToken = '';
  private protocol: ZltProtocolVariant | null = null;
  private statusCmds: (number | string)[] = [1, 101, 102, 105];
  private postQueryCmds: (number | string)[] = [];
  private requestGetMethod: 'GET' | 'get' | 'POST' = 'GET';
  private actionCmds: Partial<Record<string, number | string>> = {};
  private includesLanguage = false;
  private lastAnalysis: ZltScriptAnalysis | null = null;
  private usedManualSession = false;
  private connected = false;
  private lastError: string | null = null;
  private lastDiagnostics: ZltTelemetryDiagnostics | null = null;

  getStatus(): {
    connected: boolean;
    routerUrl: string | null;
    protocol: ZltProtocolVariant | null;
    lastError: string | null;
    diagnostics: ZltTelemetryDiagnostics | null;
  } {
    return {
      connected: this.connected,
      routerUrl: this.routerUrl,
      protocol: this.protocol,
      lastError: this.lastError,
      diagnostics: this.lastDiagnostics,
    };
  }

  disconnect(): void {
    this.connected = false;
    this.sessionCookie = '';
    this.sessionId = '';
    this.postToken = '';
    this.protocol = null;
    this.postQueryCmds = [];
    this.requestGetMethod = 'GET';
    this.actionCmds = {};
    this.includesLanguage = false;
    this.lastAnalysis = null;
    this.usedManualSession = false;
    this.lastError = null;
    this.lastDiagnostics = null;
  }

  async probe(routerUrl: string): Promise<{ok: boolean; report?: RouterProbeReport; error?: string}> {
    const validated = validateLocalRouterUrl(routerUrl);
    if (!validated.ok) {
      return {ok: false, error: validated.error};
    }
    const baseUrl = validated.url;

    const report: RouterProbeReport = {
      routerUrl: baseUrl,
      reachable: false,
      detectedVariant: null,
      pageTitle: null,
      scriptHints: [],
      endpoints: [],
      httpCgiSample: null,
      scriptAnalysis: null,
    };

    try {
      const rootRes = await fetch(`${baseUrl}/`, {
        signal: AbortSignal.timeout(3500),
      });
      report.reachable = true;
      const html = await rootRes.text();
      const hints = extractHtmlHints(html);
      report.pageTitle = hints.title;
      report.scriptHints = hints.scripts;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Host unreachable';
      return {
        ok: false,
        error: `Cannot reach ${baseUrl} (${msg}). Ensure this server is running on the same Wi-Fi/LAN as your router.`,
      };
    }

    const candidates: {
      path: string;
      method: 'GET' | 'POST';
      variant?: ZltProtocolVariant;
      body?: string;
      headers?: Record<string, string>;
    }[] = [
      {
        path: '/cgi-bin/http.cgi',
        method: 'POST',
        variant: 'http-cgi',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({method: 'GET', cmd: 0, sessionId: ''}),
      },
      {
        path: '/reqproc/proc_get?isTest=false&cmd=loginfo',
        method: 'GET',
        variant: 'reqproc',
      },
      {
        path: '/goform/goform_get_cmd_process?isTest=false&cmd=modem_main_state',
        method: 'GET',
        variant: 'goform',
      },
      {path: '/cgi-bin/lua.cgi', method: 'GET'},
      {path: '/ubus', method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'},
      {path: '/api/system/deviceinfo', method: 'GET'},
    ];

    for (const c of candidates) {
      try {
        const res = await fetch(`${baseUrl}${c.path}`, {
          method: c.method,
          headers: {
            Referer: `${baseUrl}/index.html`,
            ...(c.headers ?? {}),
          },
          body: c.body,
          signal: AbortSignal.timeout(2500),
        });
        const isAvailable = res.status !== 404;
        if (c.variant === 'http-cgi' && isAvailable) {
          const text = await res.text();
          report.httpCgiSample = formatHttpCgiResponseNote(text);
        }
        report.endpoints.push({
          path: c.path.split('?')[0],
          method: c.method,
          status: res.status,
          ok: isAvailable,
          note:
            res.status === 200
              ? 'Endpoint active (200 OK)'
              : res.status === 401 || res.status === 403
              ? 'Requires auth session'
              : `HTTP ${res.status}`,
        });
        if (isAvailable && c.variant && !report.detectedVariant) {
          report.detectedVariant = c.variant;
        }
      } catch {
        report.endpoints.push({
          path: c.path.split('?')[0],
          method: c.method,
          status: 0,
          ok: false,
          note: 'No response / timeout',
        });
      }
    }

    // Read-only script inspection for `http-cgi` to discover login, telemetry, and action UUIDs across main + lazy Vite chunks
    if (report.detectedVariant === 'http-cgi' && report.scriptHints.length > 0) {
      try {
        const primaryScript = report.scriptHints[0];
        const fetchedTexts: string[] = [];
        const scannedUrls: string[] = [];

        for (const hint of report.scriptHints.slice(0, 4)) {
          try {
            const resolved = new URL(hint, `${baseUrl}/`);
            if (resolved.origin !== baseUrl) continue;
            const jsRes = await fetch(resolved.toString(), {signal: AbortSignal.timeout(4000)});
            if (jsRes.ok) {
              fetchedTexts.push((await jsRes.text()).slice(0, 2_500_000));
              scannedUrls.push(hint);
            }
          } catch {
            // Skip individual script failure
          }
        }

        if (fetchedTexts.length > 0) {
          const chunkUrls = extractViteChunkUrls(fetchedTexts[0], primaryScript, baseUrl);
          if (chunkUrls.length > 0) {
            const chunkResults = await Promise.allSettled(
              chunkUrls.map(async (u) => {
                const r = await fetch(u, {signal: AbortSignal.timeout(2500)});
                return r.ok ? {url: u, text: (await r.text()).slice(0, 600_000)} : null;
              })
            );
            for (const cr of chunkResults) {
              if (cr.status === 'fulfilled' && cr.value && cr.value.text) {
                fetchedTexts.push(cr.value.text);
                scannedUrls.push(cr.value.url.replace(baseUrl, ''));
              }
            }
          }

          const combinedAnalysis = analyzeZltScriptBundle(
            fetchedTexts.join('\n').slice(0, 4_500_000),
            primaryScript
          );
          combinedAnalysis.scannedScripts = scannedUrls;
          report.scriptAnalysis = combinedAnalysis;
        }
      } catch {
        // Script inspection is best-effort
      }
    }

    return {ok: true, report};
  }

  async connect(
    routerUrl: string,
    password: string,
    manualSessionId = ''
  ): Promise<{ok: boolean; error?: string; report?: RouterProbeReport}> {
    const validated = validateLocalRouterUrl(routerUrl);
    if (!validated.ok) {
      this.lastError = validated.error;
      this.connected = false;
      return {ok: false, error: validated.error};
    }

    this.routerUrl = validated.url;
    this.password = password;

    const probeResult = await this.probe(this.routerUrl);
    if (!probeResult.ok || !probeResult.report) {
      this.connected = false;
      this.lastError = probeResult.error ?? 'Unable to reach router.';
      return {ok: false, error: this.lastError};
    }

    const report = probeResult.report;
    const variant = report.detectedVariant;

    if (!variant) {
      this.connected = false;
      this.lastError = `Reached ${this.routerUrl} ("${report.pageTitle ?? 'Router Admin'}"), but no supported ZLT API endpoint responded.`;
      return {ok: false, error: this.lastError, report};
    }

    this.protocol = variant;
    if (report.scriptAnalysis?.statusCmds && report.scriptAnalysis.statusCmds.length > 0) {
      this.statusCmds = report.scriptAnalysis.statusCmds;
    }
    this.postQueryCmds = report.scriptAnalysis?.postQueryCmds ?? [];
    this.requestGetMethod = report.scriptAnalysis?.requestGetMethod ?? 'GET';
    this.actionCmds = report.scriptAnalysis?.actionCmds ?? {};
    this.includesLanguage = Boolean(report.scriptAnalysis?.includesLanguage);
    this.lastAnalysis = report.scriptAnalysis ?? null;

    try {
      if (variant === 'http-cgi') {
        const trimmedSession = sanitizeManualSessionId(manualSessionId);
        if (trimmedSession) {
          this.usedManualSession = true;
          this.sessionId = trimmedSession;
          const checkCmd = this.statusCmds[0] ?? 1;
          const checkRes = await fetch(`${this.routerUrl}/cgi-bin/http.cgi`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Referer: `${this.routerUrl}/index.html`,
            },
            body: JSON.stringify({
              method: 'GET',
              cmd: checkCmd,
              sessionId: this.sessionId,
            }),
            signal: AbortSignal.timeout(4000),
          });
          const rawText = await checkRes.text();
          let parsed: Record<string, unknown> = {};
          try {
            parsed = JSON.parse(rawText) as Record<string, unknown>;
          } catch {
            // Non-JSON response
          }
          if (!checkRes.ok || isHttpCgiAuthFailure(parsed)) {
            this.connected = false;
            this.sessionId = '';
            this.lastError = `Router rejected Session ID via /cgi-bin/http.cgi (cmd ${checkCmd}): ${formatHttpCgiResponseNote(rawText)}`;
            return {ok: false, error: this.lastError, report};
          }
          this.connected = true;
          this.lastError = null;
          if (report.scriptAnalysis?.postLoginTokenCmd) {
            await this.fetchPostLoginToken(report.scriptAnalysis.postLoginTokenCmd);
          }
          return {ok: true, report};
        }

        this.usedManualSession = false;
        const analysis = report.scriptAnalysis ?? null;
        if (analysis?.hashMode === 'rsa' || analysis?.hashMode === 'aes') {
          this.connected = false;
          this.lastError =
            `Firmware 4.1.25 encrypts admin passwords with ${analysis.hashMode.toUpperCase()} inside ${analysis.scriptUrl}. Paste your browser sessionId below (from 192.168.1.1 → DevTools → Network → http.cgi) to connect cleanly without lockout.`;
          return {ok: false, error: this.lastError, report};
        }

        const authResult = await this.authenticateHttpCgi(analysis);
        if (!authResult.ok) {
          this.connected = false;
          this.lastError = authResult.error ?? 'Router rejected login via /cgi-bin/http.cgi.';
          return {ok: false, error: this.lastError, report};
        }

        this.connected = true;
        this.lastError = null;
        return {ok: true, report};
      }

      // 'reqproc' or 'goform'
      const getPath =
        variant === 'goform' ? '/goform/goform_get_cmd_process' : '/reqproc/proc_get';
      const postPath =
        variant === 'goform' ? '/goform/goform_set_cmd_process' : '/reqproc/proc_post';

      const nonceRes = await fetch(
        `${this.routerUrl}${getPath}?isTest=false&cmd=loginfo,random_login`,
        {
          headers: {Referer: `${this.routerUrl}/index.html`},
          signal: AbortSignal.timeout(4000),
        }
      );
      const nonceData = (await nonceRes.json()) as Record<string, unknown>;
      const nonce = String(nonceData['random_login'] ?? '');
      const hashedPassword = nonce
        ? computeZltPasswordHash(nonce, password)
        : Buffer.from(password).toString('base64');

      const body = new URLSearchParams({
        isTest: 'false',
        goformId: 'LOGIN',
        password: hashedPassword,
      });

      const loginRes = await fetch(`${this.routerUrl}${postPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Referer: `${this.routerUrl}/index.html`,
        },
        body: body.toString(),
        signal: AbortSignal.timeout(4000),
      });

      const setCookie = loginRes.headers.get('set-cookie');
      if (setCookie) {
        this.sessionCookie = setCookie.split(';')[0];
      }

      const loginJson = (await loginRes.json()) as Record<string, unknown>;
      const result = String(loginJson['result'] ?? '');
      if (result === 'failure' || result === '3' || result === '2') {
        this.connected = false;
        this.lastError = 'Router rejected admin password.';
        return {ok: false, error: this.lastError, report};
      }

      this.connected = true;
      this.lastError = null;
      return {ok: true, report};
    } catch (err) {
      this.connected = false;
      const msg = err instanceof Error ? err.message : 'Login handshake failed';
      this.lastError = `Detected ${variant} at ${this.routerUrl}, but login failed (${msg}).`;
      return {ok: false, error: this.lastError, report};
    }
  }

  private async fetchPostLoginToken(postLoginTokenCmd: number | string): Promise<void> {
    if (!this.routerUrl) return;
    try {
      const postTokRes = await fetch(`${this.routerUrl}/cgi-bin/http.cgi`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Referer: `${this.routerUrl}/index.html`,
          ...(this.sessionCookie ? {Cookie: this.sessionCookie} : {}),
        },
        body: JSON.stringify({
          method: this.requestGetMethod,
          cmd: postLoginTokenCmd,
          sessionId: this.sessionId,
        }),
        signal: AbortSignal.timeout(3000),
      });
      if (postTokRes.ok) {
        const tokJson = (await postTokRes.json()) as Record<string, unknown>;
        if (tokJson['token']) {
          this.postToken = String(tokJson['token']);
        }
      }
    } catch {
      // Optional post-token step
    }
  }

  private async authenticateHttpCgi(
    analysis: ZltScriptAnalysis | null
  ): Promise<{ok: boolean; error?: string}> {
    if (!this.routerUrl) return {ok: false, error: 'Router URL is missing.'};

    let preLoginToken = '';
    let preLoginNote = '';
    if (analysis?.preLoginTokenCall) {
      const pre = analysis.preLoginTokenCall;
      const tokenRes = await fetch(`${this.routerUrl}/cgi-bin/http.cgi`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Referer: `${this.routerUrl}/index.html`,
        },
        body: JSON.stringify({
          method: pre.method,
          cmd: pre.cmd,
          sessionId: pre.sessionId,
        }),
        signal: AbortSignal.timeout(4000),
      });
      const tokenRaw = await tokenRes.text();
      preLoginNote = `token(cmd ${String(pre.cmd)}): ${formatHttpCgiResponseNote(tokenRaw, 120)}`;
      try {
        const tokenJson = JSON.parse(tokenRaw) as Record<string, unknown>;
        if (tokenJson['token']) {
          preLoginToken = String(tokenJson['token']);
        } else if (
          tokenJson['data'] &&
          typeof tokenJson['data'] === 'object' &&
          (tokenJson['data'] as Record<string, unknown>)['token']
        ) {
          preLoginToken = String((tokenJson['data'] as Record<string, unknown>)['token']);
        }
      } catch {
        // Non-JSON token response
      }
    }

    const clientSessionId = randomBytes(32).toString('hex');
    const loginCmd = analysis?.loginCmd ?? 100;
    const passField = analysis?.passwordField ?? 'passwd';
    const passwordInput = preLoginToken ? `${preLoginToken}${this.password}` : this.password;
    const encodedPass = hashPasswordForMode(passwordInput, analysis?.hashMode ?? null);

    const loginPayload: Record<string, unknown> = {
      method: 'POST',
      cmd: loginCmd,
      sessionId: clientSessionId,
      username: 'admin',
      [passField]: encodedPass,
      ...(preLoginToken ? {token: preLoginToken} : {}),
      ...(analysis?.includesLanguage ? {language: 'EN'} : {}),
    };

    const loginRes = await fetch(`${this.routerUrl}/cgi-bin/http.cgi`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Referer: `${this.routerUrl}/index.html`,
      },
      body: JSON.stringify(loginPayload),
      signal: AbortSignal.timeout(4000),
    });
    const setCookie = loginRes.headers.get('set-cookie');
    if (setCookie) this.sessionCookie = setCookie.split(';')[0];

    const rawText = await loginRes.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      return {
        ok: false,
        error: `Unexpected non-JSON response from /cgi-bin/http.cgi (HTTP ${loginRes.status}): ${formatHttpCgiResponseNote(rawText)}`,
      };
    }

    if (json['sessionId']) {
      this.sessionId = String(json['sessionId']);
    } else if (
      json['data'] &&
      typeof json['data'] === 'object' &&
      (json['data'] as Record<string, unknown>)['sessionId']
    ) {
      this.sessionId = String((json['data'] as Record<string, unknown>)['sessionId']);
    } else {
      this.sessionId = clientSessionId;
    }

    if (!loginRes.ok || isHttpCgiAuthFailure(json)) {
      const prefix = preLoginNote ? `${preLoginNote} · ` : '';
      return {
        ok: false,
        error: `${prefix}Router rejected login via /cgi-bin/http.cgi (cmd ${loginCmd}, field "${passField}", hash ${analysis?.hashMode ?? 'plain'}): ${formatHttpCgiResponseNote(rawText)}`,
      };
    }

    if (analysis?.postLoginTokenCmd) {
      await this.fetchPostLoginToken(analysis.postLoginTokenCmd);
    }

    return {ok: true};
  }

  async fetchTelemetry(
    isRetry = false
  ): Promise<{ok: true; data: ZltTelemetrySnapshot} | {ok: false; error: string}> {
    if (!this.connected || !this.routerUrl || !this.protocol) {
      return {ok: false, error: 'ZLT X17U bridge is not connected.'};
    }

    try {
      if (this.protocol === 'http-cgi') {
        const merged: Record<string, unknown> = {};
        const queries: {cmd: number | string; method: 'GET' | 'get' | 'POST'}[] = [
          ...this.statusCmds.slice(0, 20).map((cmd) => ({cmd, method: this.requestGetMethod})),
          ...this.postQueryCmds.slice(0, 6).map((cmd) => ({cmd, method: 'POST' as const})),
        ];
        let okCount = 0;
        let authFailCount = 0;
        let rejectedCount = 0;
        const samples: {cmd: string; ok: boolean; preview: string}[] = [];

        const responses = await Promise.allSettled(
          queries.map(async (q) => {
            const res = await fetch(`${this.routerUrl}/cgi-bin/http.cgi`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Referer: `${this.routerUrl}/index.html`,
                ...(this.sessionCookie ? {Cookie: this.sessionCookie} : {}),
              },
              body: JSON.stringify({
                method: q.method,
                cmd: q.cmd,
                ...(this.sessionId ? {sessionId: this.sessionId} : {}),
                ...(q.method === 'POST' && this.postToken ? {token: this.postToken} : {}),
                ...(this.includesLanguage ? {language: 'EN'} : {}),
              }),
              signal: AbortSignal.timeout(3500),
            });
            const rawText = await res.text();
            if (!res.ok) {
              return {cmd: String(q.cmd), ok: false, rawText, chunk: null};
            }
            try {
              const chunk = JSON.parse(rawText) as Record<string, unknown>;
              return {cmd: String(q.cmd), ok: true, rawText, chunk};
            } catch {
              return {cmd: String(q.cmd), ok: false, rawText, chunk: null};
            }
          })
        );

        for (const r of responses) {
          if (r.status !== 'fulfilled') continue;
          const item = r.value;
          if (!item.chunk) {
            rejectedCount++;
            if (samples.length < 20) {
              samples.push({
                cmd: item.cmd,
                ok: false,
                preview: formatHttpCgiResponseNote(item.rawText, 120),
              });
            }
            continue;
          }
          if (isHttpCgiAuthFailure(item.chunk)) {
            if (isHttpCgiSessionExpired(item.chunk)) {
              authFailCount++;
            } else {
              rejectedCount++;
            }
            if (samples.length < 20) {
              samples.push({
                cmd: item.cmd,
                ok: false,
                preview: formatHttpCgiResponseNote(item.rawText, 120),
              });
            }
            continue;
          }
          okCount++;
          mergeHttpCgiChunk(merged, item.chunk);
          if (samples.length < 20) {
            samples.push({
              cmd: item.cmd,
              ok: true,
              preview: formatHttpCgiResponseNote(item.rawText, 260),
            });
          }
        }

        const diagnostics: ZltTelemetryDiagnostics = {
          cmdsQueried: queries.map((q) => q.cmd),
          cmdsSucceeded: okCount,
          cmdsAuthFailed: authFailCount,
          cmdsRejected: rejectedCount,
          matchedKeys: Object.keys(merged).filter((k) => !k.startsWith('__')).slice(0, 120),
          samples,
        };
        this.lastDiagnostics = diagnostics;

        if (shouldTreatHttpCgiAsExpired(okCount, authFailCount)) {
          if (!isRetry && !this.usedManualSession && this.password) {
            const relogin = await this.authenticateHttpCgi(this.lastAnalysis);
            if (relogin.ok) {
              return this.fetchTelemetry(true);
            }
          }
          this.connected = false;
          this.sessionId = '';
          this.lastError = 'Router session expired (NO_AUTH). Reconnect to resume live telemetry.';
          return {ok: false, error: this.lastError};
        }

        const parsed = parseZltTelemetryPayload(merged, this.routerUrl, 'http-cgi');
        parsed.diagnostics = diagnostics;
        return {ok: true, data: parsed};
      }

      const getPath =
        this.protocol === 'goform' ? '/goform/goform_get_cmd_process' : '/reqproc/proc_get';
      const cmds = [
        'device_name',
        'wa_inner_version',
        'realtime_rx_thrpt',
        'realtime_tx_thrpt',
        'Z5g_rsrp',
        'Z5g_sinr',
        'Z5g_rsrq',
        'lte_rsrp',
        'nr5g_action_band',
        'network_type',
        'net_select',
        'battery_pers',
        'battery_charging',
        'SSID1',
        'RadioOff',
        'ppp_status',
        'monthly_rx_bytes',
        'monthly_tx_bytes',
        'station_list',
      ].join(',');

      const res = await fetch(
        `${this.routerUrl}${getPath}?isTest=false&cmd=${encodeURIComponent(cmds)}&multi_data=1`,
        {
          headers: {
            Referer: `${this.routerUrl}/index.html`,
            ...(this.sessionCookie ? {Cookie: this.sessionCookie} : {}),
          },
          signal: AbortSignal.timeout(4000),
        }
      );

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const raw = (await res.json()) as Record<string, unknown>;
      return {ok: true, data: parseZltTelemetryPayload(raw, this.routerUrl, this.protocol)};
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Telemetry poll failed';
      this.lastError = msg;
      return {ok: false, error: msg};
    }
  }

  async sendCommand(
    goformId: string,
    params: Record<string, string>
  ): Promise<{ok: boolean; error?: string}> {
    if (!this.connected || !this.routerUrl || !this.protocol) {
      return {ok: false, error: 'ZLT X17U bridge is not connected.'};
    }

    try {
      if (this.protocol === 'http-cgi') {
        const mappedCmd = this.actionCmds[goformId];
        if (!mappedCmd) {
          return {
            ok: false,
            error: `Live http.cgi command UUID for ${goformId} was not detected in router firmware.`,
          };
        }

        const res = await fetch(`${this.routerUrl}/cgi-bin/http.cgi`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Referer: `${this.routerUrl}/index.html`,
            ...(this.sessionCookie ? {Cookie: this.sessionCookie} : {}),
          },
          body: JSON.stringify({
            method: 'POST',
            cmd: mappedCmd,
            ...params,
            ...(this.sessionId ? {sessionId: this.sessionId} : {}),
            ...(this.postToken ? {token: this.postToken} : {}),
            ...(this.includesLanguage ? {language: 'EN'} : {}),
          }),
          signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (isHttpCgiAuthFailure(json)) {
          throw new Error(String(json['message'] ?? 'Router rejected command'));
        }
        return {ok: true};
      }

      const postPath =
        this.protocol === 'goform' ? '/goform/goform_set_cmd_process' : '/reqproc/proc_post';
      const body = new URLSearchParams({
        isTest: 'false',
        goformId,
        ...params,
      });

      const res = await fetch(`${this.routerUrl}${postPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Referer: `${this.routerUrl}/index.html`,
          ...(this.sessionCookie ? {Cookie: this.sessionCookie} : {}),
        },
        body: body.toString(),
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        throw new Error(`Router command returned HTTP ${res.status}`);
      }
      return {ok: true};
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Command failed';
      return {ok: false, error: msg};
    }
  }
}
