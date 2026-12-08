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
  preLoginTokenCall: ZltPreLoginTokenCall | null;
  statusCmds: (number | string)[];
  actionCmds: Partial<Record<string, number | string>>;
  snippets: string[];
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
  networkMode: NetworkMode;
  batteryPercent: number | null;
  batteryCharging: boolean | null;
  ssid: string;
  wifiEnabled: boolean;
  mobileDataEnabled: boolean;
  monthlyUsedGb: number;
  devices: ConnectedDevice[];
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
  const chunkRegex = /["'](\.?\/?(?:assets\/)?[A-Za-z0-9_.-]{2,48}\.[0-9a-f]{6,16}\.js)["']/gi;
  const vendorRegex = /(?:vue|pinia|axios|echarts|lodash|element|vant|antd|polyfill|vendor|crypto|sha256|md5|i18n)/i;
  const priorityRegex = /(?:home|overview|status|main|device|wifi|wlan|signal|battery|internet|net|wan|lan|dashboard|store|api|sim|mobile)/i;

  const seen = new Set<string>();
  const scored: {url: string; score: number}[] = [];
  let match: RegExpExecArray | null;
  let scriptBase: URL;
  try {
    scriptBase = new URL(scriptUrl, `${baseUrl}/`);
  } catch {
    return [];
  }

  while ((match = chunkRegex.exec(js)) !== null && scored.length < 40) {
    const rawPath = match[1];
    if (vendorRegex.test(rawPath)) continue;
    try {
      const resolveAgainst =
        rawPath.startsWith('assets/') || rawPath.startsWith('/') ? `${baseUrl}/` : scriptBase;
      const resolved = new URL(rawPath, resolveAgainst);
      if (resolved.origin !== baseUrl) continue;
      const full = resolved.toString();
      if (seen.has(full) || full === scriptBase.toString()) continue;
      seen.add(full);
      const score = priorityRegex.test(rawPath) ? 10 : 1;
      scored.push({url: full, score});
    } catch {
      // Ignore malformed relative path
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 6).map((s) => s.url);
}

export function analyzeZltScriptBundle(js: string, scriptUrl = ''): ZltScriptAnalysis {
  const result: ZltScriptAnalysis = {
    scriptUrl,
    loginCmd: null,
    passwordField: null,
    hashMode: null,
    includesLanguage: false,
    includesSessionId: false,
    preLoginTokenCall: null,
    statusCmds: [],
    actionCmds: {},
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

    result.snippets.push(fullLoginWindow.replace(/\s+/g, ' ').trim().slice(0, 620));
  }

  // 2. Capture `Request.request_get` / `request_post` implementation + axios wrapper
  const reqDefIdx = js.search(/request_get\s*[:=]/i);
  if (reqDefIdx !== -1) {
    const reqDefWin = js
      .slice(Math.max(0, reqDefIdx - 80), Math.min(js.length, reqDefIdx + 540))
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 560);
    if (reqDefWin) result.snippets.push(reqDefWin);
  } else {
    const cgiIdx = js.search(/["'][^"']*http\.cgi["']/i);
    if (cgiIdx !== -1) {
      const cgiWin = js
        .slice(Math.max(0, cgiIdx - 80), Math.min(js.length, cgiIdx + 560))
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 560);
      if (cgiWin) result.snippets.push(cgiWin);
    }
  }

  // 3. Capture axios interceptor / sessionStorage.getItem("sessionId") block
  const getSidIdx = js.search(/sessionStorage\.getItem\(\s*["']sessionId["']\s*\)/i);
  if (getSidIdx !== -1) {
    const sidWin = js
      .slice(Math.max(0, getSidIdx - 120), Math.min(js.length, getSidIdx + 340))
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 440);
    if (sidWin) result.snippets.push(sidWin);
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

  // 5. Extract telemetry/status cmd IDs (numbers or UUIDs) without stopping on `;` or `{` boundaries
  const bootstrapIdx = js.search(/sessionStorage\.setItem\(\s*["']sessionId["']/i);
  const bootstrapWindow =
    bootstrapIdx !== -1
      ? js.slice(bootstrapIdx, Math.min(js.length, bootstrapIdx + 900))
      : '';
  const bootstrapCmds = new Set<string>();
  if (bootstrapWindow) {
    const bootCallRegex = /request_get\(\s*["']([^"']{4,64})["']/gi;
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
      regex: /(?:thrpt|throughput|rx_?rate|tx_?rate|dl_?speed|ul_?speed|rxSpeed|txSpeed|downSpeed|upSpeed|monthly|traffic|wan_?link|wanLink|\bflow\b)/i,
      weight: 5,
    },
    {
      name: 'devices',
      regex: /(?:station|sta_?list|client|dhcp|online_?dev|mac_?addr|macAddr|ipAddr|device_?list|deviceList|host_?name|hostname|hostName|lan_?host)/i,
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
      regex: /(?:device_?name|deviceName|hardware_?version|wa_inner_version|sw_?version|swVersion|\bmodel\b|firmware|sys_?info|sysInfo|devInfo|overview|dashboard)/i,
      weight: 4,
    },
  ];
  const lowPriorityRegex =
    /(?:\bsms\b|\bussd\b|\binbox\b|\boutbox\b|pin_?code|\bpuk\b|tr069|cwmp|firewall|port_?forward|\bdmz\b|\bupnp\b|\bddns\b|\bvpn\b|fota|upgrade|backup|restore|traceroute)/i;

  interface CmdCandidate {
    cmd: number | string;
    score: number;
    category: string;
    isRequestGet: boolean;
  }

  const candidateMap = new Map<string, CmdCandidate>();
  const recordCandidate = (
    val: number | string,
    idx: number,
    isRequestGet: boolean
  ) => {
    if (
      val === 0 ||
      val === '0' ||
      val === result.loginCmd ||
      val === result.preLoginTokenCall?.cmd
    ) {
      return;
    }
    const key = String(val);
    const before = js.slice(Math.max(0, idx - 260), idx);
    const after = js.slice(idx, Math.min(js.length, idx + 420));
    if (isVendorBoilerplate(before + after)) return;

    const ctx = `${before} ${after}`;
    let score = bootstrapCmds.has(key) ? 8 : 0;
    let matchedCategory = bootstrapCmds.has(key) ? 'bootstrap' : 'general';

    for (const cat of telemetryCategories) {
      if (cat.regex.test(ctx)) {
        score += cat.weight;
        if (matchedCategory === 'general') matchedCategory = cat.name;
      }
    }
    if (lowPriorityRegex.test(ctx)) {
      score -= 8;
    }

    const existing = candidateMap.get(key);
    if (!existing || score > existing.score) {
      candidateMap.set(key, {
        cmd: val,
        score,
        category: matchedCategory,
        isRequestGet,
      });
    }
  };

  // Scan all `request_get("uuid")` calls
  const reqGetCallRegex = /request_get\(\s*["']([^"']{4,64})["']/gi;
  let rgM: RegExpExecArray | null;
  while ((rgM = reqGetCallRegex.exec(js)) !== null) {
    recordCandidate(rgM[1], rgM.index, true);
  }

  // Scan numeric `cmd: 105` calls near telemetry objects
  const numericCmdRegex = /\bcmd\s*:\s*(\d{1,4})\b/gi;
  let ncM: RegExpExecArray | null;
  while ((ncM = numericCmdRegex.exec(js)) !== null) {
    recordCandidate(Number(ncM[1]), ncM.index, false);
  }

  // Fallback: UUID string literals in command tables if fewer than 4 candidates were found
  if (candidateMap.size < 4) {
    const uuidLiteralRegex =
      /["']([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})["']/gi;
    let ulM: RegExpExecArray | null;
    while ((ulM = uuidLiteralRegex.exec(js)) !== null) {
      recordCandidate(ulM[1], ulM.index, false);
    }
  }

  const allCandidates = Array.from(candidateMap.values()).sort((a, b) => b.score - a.score);
  const selected: (number | string)[] = [];
  const selectedKeys = new Set<string>();

  for (const c of allCandidates) {
    if (selected.length >= 12) break;
    if (c.score > 0 || (c.isRequestGet && c.score >= 0 && selected.length < 6)) {
      const k = String(c.cmd);
      if (!selectedKeys.has(k)) {
        selectedKeys.add(k);
        selected.push(c.cmd);
      }
    }
  }
  result.statusCmds = selected;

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
    if (cmdVal === result.loginCmd || cmdVal === result.preLoginTokenCall?.cmd) continue;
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
      const mac = String(
        item['mac_addr'] ??
          item['mac'] ??
          item['Mac'] ??
          item['macAddr'] ??
          item['macAddress'] ??
          `00:00:00:00:00:0${idx}`
      );
      const ip = String(
        item['ip_addr'] ??
          item['ip'] ??
          item['Ip'] ??
          item['ipAddr'] ??
          item['ipAddress'] ??
          `192.168.1.${100 + idx}`
      );
      const hostname = String(
        item['hostname'] ??
          item['hostName'] ??
          item['dev_name'] ??
          item['devName'] ??
          item['deviceName'] ??
          item['HostName'] ??
          item['name'] ??
          item['alias'] ??
          `Client ${idx + 1}`
      );
      const bandRaw = String(
        item['wifi_mode'] ??
          item['band'] ??
          item['wifiBand'] ??
          item['Interface'] ??
          item['connectType'] ??
          item['type'] ??
          '5G'
      );
      const band: WifiBand = bandRaw.includes('2.4') ? '2.4 GHz' : '5 GHz';

      const rxKbps = toNumber(
        item['rx_rate'] ??
          item['dl_rate'] ??
          item['DownSpeed'] ??
          item['downSpeed'] ??
          item['dlSpeed'] ??
          item['rxSpeed'] ??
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
          item['rssi'] ?? item['Signal'] ?? item['signal'] ?? item['signalStrength'],
          -58
        ),
        connectedSince: String(
          item['connect_time'] ?? item['onlineTime'] ?? item['connectTime'] ?? 'Active'
        ),
        sessionDataMb: Math.round(
          toNumber(item['rx_bytes'] ?? item['rxBytes'] ?? item['downBytes'], 0) / (1024 * 1024)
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

function isLikelyDeviceArray(arr: unknown[]): boolean {
  if (arr.length === 0) return false;
  const first = arr[0];
  if (!first || typeof first !== 'object') return false;
  const keys = Object.keys(first as Record<string, unknown>).join(',').toLowerCase();
  return /(?:mac|ip|host|dev|name|sta|client)/.test(keys);
}

export function mergeHttpCgiChunk(
  merged: Record<string, unknown>,
  chunk: Record<string, unknown>
): void {
  const dataVal = chunk['data'];
  if (Array.isArray(dataVal)) {
    if (isLikelyDeviceArray(dataVal) || !merged['station_list']) {
      merged['station_list'] = dataVal;
    }
    return;
  }

  for (const [k, v] of Object.entries(chunk)) {
    if (k === 'data' || k === 'success' || k === 'message' || k === 'cmd') continue;
    if (v !== undefined && v !== null) {
      merged[k] = v;
    }
  }

  if (dataVal && typeof dataVal === 'object') {
    const nested = dataVal as Record<string, unknown>;
    for (const [k, v] of Object.entries(nested)) {
      if (v === undefined || v === null) continue;
      if (Array.isArray(v)) {
        merged[k] = v;
        if (!merged['station_list'] && isLikelyDeviceArray(v)) {
          merged['station_list'] = v;
        }
      } else if (typeof v === 'object') {
        for (const [subK, subV] of Object.entries(v as Record<string, unknown>)) {
          if (subV !== undefined && subV !== null && merged[subK] === undefined) {
            merged[subK] = subV;
          }
        }
      } else {
        merged[k] = v;
      }
    }
  }
}

export function parseZltTelemetryPayload(
  rawInput: Record<string, unknown>,
  routerUrl: string,
  protocol: ZltProtocolVariant = 'reqproc'
): ZltTelemetrySnapshot {
  const raw: Record<string, unknown> = {};
  mergeHttpCgiChunk(raw, rawInput);

  const directDlMbps = raw['downloadMbps'] ?? raw['dlMbps'] ?? raw['downMbps'];
  const directUlMbps = raw['uploadMbps'] ?? raw['ulMbps'] ?? raw['upMbps'];

  const rxBytesPerSec = toNumber(
    raw['realtime_rx_thrpt'] ??
      raw['rx_thrpt'] ??
      raw['dl_speed'] ??
      raw['rx_speed'] ??
      raw['downSpeed'] ??
      raw['dlSpeed'] ??
      raw['rxRate'] ??
      raw['curDlRate'] ??
      raw['wanRxSpeed'],
    0
  );
  const txBytesPerSec = toNumber(
    raw['realtime_tx_thrpt'] ??
      raw['tx_thrpt'] ??
      raw['ul_speed'] ??
      raw['tx_speed'] ??
      raw['upSpeed'] ??
      raw['ulSpeed'] ??
      raw['txRate'] ??
      raw['curUlRate'] ??
      raw['wanTxSpeed'],
    0
  );
  const downloadMbps =
    directDlMbps !== undefined && directDlMbps !== ''
      ? round1(Math.max(0, toNumber(directDlMbps, 0)))
      : round1((rxBytesPerSec * 8) / 1_000_000);
  const uploadMbps =
    directUlMbps !== undefined && directUlMbps !== ''
      ? round1(Math.max(0, toNumber(directUlMbps, 0)))
      : round1((txBytesPerSec * 8) / 1_000_000);

  const rsrpDbm = toNumber(
    raw['Z5g_rsrp'] ??
      raw['nr_rsrp'] ??
      raw['nrRsrp'] ??
      raw['rsrp5g'] ??
      raw['nr5gRsrp'] ??
      raw['rsrp'] ??
      raw['lte_rsrp'] ??
      raw['lteRsrp'],
    -82
  );
  const sinrDb = toNumber(
    raw['Z5g_sinr'] ??
      raw['nr_sinr'] ??
      raw['nrSinr'] ??
      raw['sinr5g'] ??
      raw['sinr'] ??
      raw['lte_sinr'] ??
      raw['lteSinr'],
    20
  );
  const rsrqDb = toNumber(
    raw['Z5g_rsrq'] ??
      raw['nr_rsrq'] ??
      raw['nrRsrq'] ??
      raw['rsrq'] ??
      raw['lte_rsrq'] ??
      raw['lteRsrq'],
    -9
  );

  const netType = String(
    raw['network_type'] ?? raw['netType'] ?? raw['networkType'] ?? raw['sysMode'] ?? 'NR5G'
  );
  const nrBand = String(
    raw['nr5g_action_band'] ??
      raw['nrBand'] ??
      raw['band5g'] ??
      raw['nr5gBand'] ??
      raw['band'] ??
      raw['freqBand'] ??
      'n78 (Sub-6 NR)'
  );
  const modeRaw = String(
    raw['net_select'] ?? raw['networkMode'] ?? raw['netMode'] ?? raw['preferMode'] ?? '5G_AUTO'
  );
  const networkMode: NetworkMode =
    modeRaw.includes('4G') || netType === 'LTE'
      ? '4G LTE'
      : modeRaw.includes('ONLY')
      ? '5G Only'
      : '5G Auto';

  const batteryRaw =
    raw['battery_pers'] ??
    raw['battery_level'] ??
    raw['battery'] ??
    raw['batteryPercent'] ??
    raw['batteryLevel'] ??
    raw['powerPercent'] ??
    raw['soc'];
  const batteryPercent =
    batteryRaw !== undefined && batteryRaw !== '' && batteryRaw !== null
      ? Math.min(100, Math.max(0, Math.round(toNumber(batteryRaw, 0))))
      : null;

  const chargingRaw =
    raw['battery_charging'] ??
    raw['charging'] ??
    raw['isCharging'] ??
    raw['chargeStatus'] ??
    raw['acConnected'];
  const batteryCharging =
    chargingRaw !== undefined && chargingRaw !== '' && chargingRaw !== null
      ? chargingRaw === '1' ||
        chargingRaw === 1 ||
        chargingRaw === true ||
        String(chargingRaw).toLowerCase() === 'charging'
      : null;

  const monthlyBytes =
    toNumber(raw['monthly_rx_bytes'] ?? raw['monthRxBytes'] ?? raw['monthDlBytes'], 0) +
    toNumber(raw['monthly_tx_bytes'] ?? raw['monthTxBytes'] ?? raw['monthUlBytes'], 0);
  const monthlyUsedGb = round1(monthlyBytes / (1024 * 1024 * 1024));

  const devices = parseZltStationList(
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
      raw['list']
  );

  return {
    source: 'zlt-live',
    protocol,
    routerUrl,
    model: String(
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
      raw['wlanEnable'] !== false,
    mobileDataEnabled:
      String(raw['ppp_status'] ?? 'ppp_connected') !== 'ppp_disconnected' &&
      raw['mobileDataEnabled'] !== false &&
      raw['dataSwitch'] !== '0',
    monthlyUsedGb,
    devices,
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
  private protocol: ZltProtocolVariant | null = null;
  private statusCmds: (number | string)[] = [1, 101, 102, 105];
  private actionCmds: Partial<Record<string, number | string>> = {};
  private includesLanguage = false;
  private connected = false;
  private lastError: string | null = null;

  getStatus(): {
    connected: boolean;
    routerUrl: string | null;
    protocol: ZltProtocolVariant | null;
    lastError: string | null;
  } {
    return {
      connected: this.connected,
      routerUrl: this.routerUrl,
      protocol: this.protocol,
      lastError: this.lastError,
    };
  }

  disconnect(): void {
    this.connected = false;
    this.sessionCookie = '';
    this.sessionId = '';
    this.protocol = null;
    this.actionCmds = {};
    this.includesLanguage = false;
    this.lastError = null;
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

    // Read-only script inspection for `http-cgi` to discover login, telemetry, and action UUIDs without burning login retries
    if (report.detectedVariant === 'http-cgi' && report.scriptHints.length > 0) {
      const primaryScript = report.scriptHints[0];
      try {
        const resolved = new URL(primaryScript, `${baseUrl}/`);
        if (resolved.origin === baseUrl) {
          const jsRes = await fetch(resolved.toString(), {signal: AbortSignal.timeout(4500)});
          if (jsRes.ok) {
            const jsText = await jsRes.text();
            const slicedMain = jsText.slice(0, 2_500_000);
            const mainAnalysis = analyzeZltScriptBundle(slicedMain, primaryScript);

            if (mainAnalysis.statusCmds.length < 2) {
              const chunkUrls = extractViteChunkUrls(slicedMain, primaryScript, baseUrl);
              if (chunkUrls.length > 0) {
                const chunkResults = await Promise.allSettled(
                  chunkUrls.map(async (u) => {
                    const r = await fetch(u, {signal: AbortSignal.timeout(2500)});
                    return r.ok ? r.text() : '';
                  })
                );
                const extraJs = chunkResults
                  .map((r) => (r.status === 'fulfilled' ? r.value : ''))
                  .filter(Boolean)
                  .join('\n');
                if (extraJs) {
                  const combinedAnalysis = analyzeZltScriptBundle(
                    `${slicedMain}\n${extraJs.slice(0, 1_500_000)}`,
                    primaryScript
                  );
                  if (combinedAnalysis.statusCmds.length > mainAnalysis.statusCmds.length) {
                    mainAnalysis.statusCmds = combinedAnalysis.statusCmds;
                  }
                  mainAnalysis.actionCmds = {
                    ...combinedAnalysis.actionCmds,
                    ...mainAnalysis.actionCmds,
                  };
                }
              }
            }
            report.scriptAnalysis = mainAnalysis;
          }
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
    this.actionCmds = report.scriptAnalysis?.actionCmds ?? {};
    this.includesLanguage = Boolean(report.scriptAnalysis?.includesLanguage);

    try {
      if (variant === 'http-cgi') {
        const trimmedSession = sanitizeManualSessionId(manualSessionId);
        if (trimmedSession) {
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
          return {ok: true, report};
        }

        const analysis = report.scriptAnalysis;
        if (analysis?.hashMode === 'rsa' || analysis?.hashMode === 'aes') {
          this.connected = false;
          this.lastError =
            `Firmware 4.1.25 encrypts admin passwords with ${analysis.hashMode.toUpperCase()} inside ${analysis.scriptUrl}. Paste your browser sessionId below (from 192.168.1.1 → DevTools → Network → http.cgi) to connect cleanly without lockout.`;
          return {ok: false, error: this.lastError, report};
        }

        // Step 1: Fetch pre-login salt token if router JS defines a preLoginTokenCall (UUID sessionId)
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

        // Step 2: Generate client 64-char hex sessionId (matches md5(rand)+md5(rand)) & compute salted SHA-256
        const clientSessionId = randomBytes(32).toString('hex');
        const loginCmd = analysis?.loginCmd ?? 100;
        const passField = analysis?.passwordField ?? 'passwd';
        const passwordInput = preLoginToken ? `${preLoginToken}${password}` : password;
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
          this.connected = false;
          this.lastError = `Unexpected non-JSON response from /cgi-bin/http.cgi (HTTP ${loginRes.status}): ${formatHttpCgiResponseNote(rawText)}`;
          return {ok: false, error: this.lastError, report};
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
          this.connected = false;
          const prefix = preLoginNote ? `${preLoginNote} · ` : '';
          this.lastError = `${prefix}Router rejected login via /cgi-bin/http.cgi (cmd ${loginCmd}, field "${passField}", hash ${analysis?.hashMode ?? 'plain'}): ${formatHttpCgiResponseNote(rawText)}`;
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

  async fetchTelemetry(): Promise<{ok: true; data: ZltTelemetrySnapshot} | {ok: false; error: string}> {
    if (!this.connected || !this.routerUrl || !this.protocol) {
      return {ok: false, error: 'ZLT X17U bridge is not connected.'};
    }

    try {
      if (this.protocol === 'http-cgi') {
        const merged: Record<string, unknown> = {};
        const cmdsToQuery = this.statusCmds.slice(0, 10);
        let okCount = 0;
        let authFailCount = 0;

        const responses = await Promise.allSettled(
          cmdsToQuery.map(async (cmd) => {
            const res = await fetch(`${this.routerUrl}/cgi-bin/http.cgi`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Referer: `${this.routerUrl}/index.html`,
                ...(this.sessionCookie ? {Cookie: this.sessionCookie} : {}),
              },
              body: JSON.stringify({
                method: 'GET',
                cmd,
                ...(this.sessionId ? {sessionId: this.sessionId} : {}),
                ...(this.includesLanguage ? {language: 'EN'} : {}),
              }),
              signal: AbortSignal.timeout(3500),
            });
            if (!res.ok) return null;
            return (await res.json()) as Record<string, unknown>;
          })
        );

        for (const r of responses) {
          if (r.status !== 'fulfilled' || !r.value) continue;
          const chunk = r.value;
          if (isHttpCgiAuthFailure(chunk)) {
            authFailCount++;
            continue;
          }
          okCount++;
          mergeHttpCgiChunk(merged, chunk);
        }

        if (okCount === 0 && authFailCount > 0) {
          this.connected = false;
          this.sessionId = '';
          this.lastError = 'Router session expired (NO_AUTH). Reconnect to resume live telemetry.';
          return {ok: false, error: this.lastError};
        }

        return {ok: true, data: parseZltTelemetryPayload(merged, this.routerUrl, 'http-cgi')};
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
