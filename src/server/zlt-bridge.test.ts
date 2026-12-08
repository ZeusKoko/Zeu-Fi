import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeZltScriptBundle,
  computeZltPasswordHash,
  extractHtmlHints,
  hashPasswordForMode,
  isHttpCgiAuthFailure,
  parseZltTelemetryPayload,
  sanitizeManualSessionId,
  validateLocalRouterUrl,
} from './zlt-bridge';

test('extractHtmlHints extracts page title and script URLs', () => {
  const hints = extractHtmlHints(
    '<html><head><title>Airtel 5G</title><script src="/js/app.js"></script></head></html>'
  );
  assert.equal(hints.title, 'Airtel 5G');
  assert.deepEqual(hints.scripts, ['/js/app.js']);
});

test('validateLocalRouterUrl allows private LAN IPs and localhost, rejects public/metadata URLs', () => {
  assert.deepEqual(validateLocalRouterUrl('192.168.1.1'), {
    ok: true,
    url: 'http://192.168.1.1',
  });
  assert.deepEqual(validateLocalRouterUrl('http://192.168.0.1/index.html'), {
    ok: true,
    url: 'http://192.168.0.1',
  });
  assert.deepEqual(validateLocalRouterUrl('http://10.0.0.1'), {
    ok: true,
    url: 'http://10.0.0.1',
  });
  assert.equal(validateLocalRouterUrl('http://169.254.169.254/latest/meta-data').ok, false);
  assert.equal(validateLocalRouterUrl('https://google.com').ok, false);
});

test('computeZltPasswordHash produces deterministic base64 sha256 output', () => {
  const hash1 = computeZltPasswordHash('abc123', 'admin');
  const hash2 = computeZltPasswordHash('abc123', 'admin');
  assert.equal(hash1, hash2);
  assert.equal(hash1.length, 44);
});

test('analyzeZltScriptBundle ignores Axios vendor boilerplate and extracts real login cmd, password field, hash mode, and sessionId', () => {
  const sampleJs = `
    // Axios vendor boilerplate near top of Vite bundle
    if(isStandardBrowserWebWorkerEnv){let l=new XMLHttpRequest;if(e.auth){const t=e.auth.username||"",r=e.auth.password||"";headers.set("Authorization","Basic "+btoa(t+":"+r))}}
    // Router app code further down
    function doLogin(u,p){return api("/cgi-bin/http.cgi",{method:"POST",cmd:101,sessionId:"",username:u,passwd:md5(p),language:"EN"})}
    function getSignal(){return api("/cgi-bin/http.cgi",{method:"GET",cmd:105,sessionId:sid,rsrp:true,sinr:true})}
    function getStations(){return api("/cgi-bin/http.cgi",{method:"GET",cmd:108,sessionId:sid,station:true})}
  `;
  const analysis = analyzeZltScriptBundle(sampleJs, '/assets/index.8746195b.js');
  assert.equal(analysis.loginCmd, 101);
  assert.equal(analysis.passwordField, 'passwd');
  assert.equal(analysis.hashMode, 'md5');
  assert.equal(analysis.includesLanguage, true);
  assert.equal(analysis.includesSessionId, true);
  assert.deepEqual(analysis.statusCmds, [105, 108]);
  assert.equal(hashPasswordForMode('test', 'md5').length, 32);
  assert.equal(hashPasswordForMode('test', 'sha256').length, 64);
});

test('analyzeZltScriptBundle extracts Request.request_get and Request.request_post UUID login calls', () => {
  const firmwareJs = `
    const Request = {
      request_get: (cmd, data) => request.post("", {cmd, method: "GET", sessionId: sessionStorage.getItem("sessionId") || "", ...data}),
      request_post: (cmd, data) => request.post("", {cmd, method: "POST", sessionId: sessionStorage.getItem("sessionId") || "", ...data})
    };
    g = () => {
      Request.request_get("3830c61a-620d-47da-ae47-33d8401401c4").then(e => {
        (() => { const e = md5(Math.random().toString()) + md5(Math.random().toString()); sessionStorage.setItem("sessionId", e); })();
        let r = { username: u.username, passwd: sha256.exports.sha256((null == e ? void 0 : e.token) + u.password), token: e.token, sessionId: "" };
        u_isCid("BR0491") && (r.isProtectUN = "1", r.username = u.username);
        Request.request_post("9911aabb-620d-47da-ae47-33d8401401c4", r);
      });
    };
  `;
  const analysis = analyzeZltScriptBundle(firmwareJs, '/assets/index.8746195b.js');
  assert.deepEqual(analysis.preLoginTokenCall, {
    cmd: '3830c61a-620d-47da-ae47-33d8401401c4',
    method: 'GET',
    sessionId: '',
  });
  assert.equal(analysis.loginCmd, '9911aabb-620d-47da-ae47-33d8401401c4');
  assert.equal(analysis.passwordField, 'passwd');
  assert.equal(analysis.hashMode, 'sha256');
  assert.equal(analysis.snippets.length >= 2, true);
});

test('sanitizeManualSessionId ignores empty JSON payloads and extracts non-empty sessionId', () => {
  assert.equal(sanitizeManualSessionId('{routerUrl: "http://192.168.1.1", password: "x", sessionId: ""}'), '');
  assert.equal(sanitizeManualSessionId('{"sessionId": "abc123def"}'), 'abc123def');
  assert.equal(sanitizeManualSessionId('rawsessiontoken99'), 'rawsessiontoken99');
});

test('isHttpCgiAuthFailure identifies success=false, failure result, and non-zero retcodes', () => {
  assert.equal(isHttpCgiAuthFailure({success: false}), true);
  assert.equal(isHttpCgiAuthFailure({retcode: -1}), true);
  assert.equal(isHttpCgiAuthFailure({code: '1001'}), true);
  assert.equal(isHttpCgiAuthFailure({success: true, retcode: 0, sessionId: 'abc'}), false);
});

test('parseZltTelemetryPayload maps ZLT X17U proc_get and http.cgi nested data fields accurately', () => {
  const parsed = parseZltTelemetryPayload(
    {
      device_name: 'ZLT X17U',
      wa_inner_version: '4.1.25',
      realtime_rx_thrpt: '1750000', // 14.0 Mbps
      realtime_tx_thrpt: '500000', // 4.0 Mbps
      Z5g_rsrp: '-80',
      Z5g_sinr: '22',
      Z5g_rsrq: '-8',
      nr5g_action_band: 'n78',
      battery_pers: '87',
      battery_charging: '1',
      SSID1: 'Airtel_ZLT_5G',
      RadioOff: '0',
      ppp_status: 'ppp_connected',
      monthly_rx_bytes: String(100 * 1024 * 1024 * 1024),
      station_list: [
        {
          hostname: 'MacBook-Pro',
          ip_addr: '192.168.1.102',
          mac_addr: 'aa:bb:cc:dd:ee:ff',
          band: '5G',
          rx_rate: '6200',
          tx_rate: '1400',
          rssi: '-49',
        },
      ],
    },
    'http://192.168.1.1'
  );

  assert.equal(parsed.model, 'ZLT X17U');
  assert.equal(parsed.downloadMbps, 14.0);
  assert.equal(parsed.uploadMbps, 4.0);
  assert.equal(parsed.batteryPercent, 87);
  assert.equal(parsed.batteryCharging, true);
  assert.equal(parsed.devices.length, 1);
  assert.equal(parsed.devices[0].category, 'laptop');
  assert.equal(parsed.devices[0].downloadMbps, 6.2);

  // Nested http.cgi envelope test
  const cgiParsed = parseZltTelemetryPayload(
    {
      success: true,
      data: {
        deviceName: 'ZLT X17U',
        swVersion: '4.1.25',
        rsrp: -78,
        sinr: 24,
        battery: 92,
      },
    },
    'http://192.168.1.1',
    'http-cgi'
  );
  assert.equal(cgiParsed.protocol, 'http-cgi');
  assert.equal(cgiParsed.rsrpDbm, -78);
  assert.equal(cgiParsed.batteryPercent, 92);
});
