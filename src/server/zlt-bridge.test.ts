import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeZltScriptBundle,
  computeZltPasswordHash,
  extractHtmlHints,
  extractViteChunkUrls,
  hashPasswordForMode,
  isHttpCgiAuthFailure,
  mergeHttpCgiChunk,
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

test('analyzeZltScriptBundle discovers UUID statusCmds across statement/brace boundaries and maps actionCmds', () => {
  const realStyleBundle = `
    g = () => {
      Request.request_get("3830c61a-620d-47da-ae47-33d8401401c4").then(e => {
        let r = { username: u.username, passwd: sha256.exports.sha256((null == e ? void 0 : e.token) + u.password), token: e.token, sessionId: "" };
        Request.request_post("d2aa9843-494b-4947-9621-a46ec652ecd9", r).then(e => {
          sessionStorage.setItem("sessionId", e.sessionId),
          await Promise.all([
            Request.request_get("aaaa1111-0000-4000-8000-000000000001"),
            Request.request_get("bbbb2222-0000-4000-8000-000000000002")
          ]);
        });
      });
    };
    const fetchSignal = async () => {
      const res = await Request.request_get("cccc3333-0000-4000-8000-000000000003");
      if (res.success) { state.rsrp = res.data.nr_rsrp; state.sinr = res.data.nr_sinr; }
    };
    const fetchClients = async () => {
      const res = await Request.request_get("dddd4444-0000-4000-8000-000000000004");
      if (res.success) { state.dhcpList = res.data; }
    };
    const fetchBattery = async () => {
      const res = await Request.request_get("eeee5555-0000-4000-8000-000000000005");
      if (res.success) { state.battery = res.data.batteryPercent; }
    };
    const rebootDevice = () => Request.request_post("ffff6666-0000-4000-8000-000000000006", {});
    const saveWifiConfig = (cfg) => Request.request_post("77778888-0000-4000-8000-000000000007", { ssid: cfg.ssid });
  `;

  const analysis = analyzeZltScriptBundle(realStyleBundle, '/assets/index.8746195b.js');
  assert.equal(analysis.statusCmds.includes('aaaa1111-0000-4000-8000-000000000001'), true);
  assert.equal(analysis.statusCmds.includes('bbbb2222-0000-4000-8000-000000000002'), true);
  assert.equal(analysis.statusCmds.includes('cccc3333-0000-4000-8000-000000000003'), true);
  assert.equal(analysis.statusCmds.includes('dddd4444-0000-4000-8000-000000000004'), true);
  assert.equal(analysis.statusCmds.includes('eeee5555-0000-4000-8000-000000000005'), true);
  assert.equal(analysis.statusCmds.includes('d2aa9843-494b-4947-9621-a46ec652ecd9'), false);
  assert.equal(analysis.actionCmds['REBOOT_DEVICE'], 'ffff6666-0000-4000-8000-000000000006');
  assert.equal(analysis.actionCmds['SET_WIFI_INFO'], '77778888-0000-4000-8000-000000000007');
});

test('mergeHttpCgiChunk merges array device responses and nested sub-objects for parseZltTelemetryPayload', () => {
  const merged: Record<string, unknown> = {};
  mergeHttpCgiChunk(merged, {
    success: true,
    data: {
      nrInfo: {nrRsrp: -75, nrSinr: 26, nrBand: 'n78'},
      wanInfo: {dlMbps: 14.5, ulMbps: 5.2},
      batteryInfo: {batteryPercent: 95, isCharging: false},
    },
  });
  mergeHttpCgiChunk(merged, {
    success: true,
    data: [
      {hostName: 'Pixel-9', ipAddr: '192.168.1.120', macAddr: '11:22:33:44:55:66', wifiBand: '5G'},
    ],
  });

  const snapshot = parseZltTelemetryPayload(merged, 'http://192.168.1.1', 'http-cgi');
  assert.equal(snapshot.rsrpDbm, -75);
  assert.equal(snapshot.sinrDb, 26);
  assert.equal(snapshot.downloadMbps, 14.5);
  assert.equal(snapshot.uploadMbps, 5.2);
  assert.equal(snapshot.batteryPercent, 95);
  assert.equal(snapshot.batteryCharging, false);
  assert.equal(snapshot.devices.length, 1);
  assert.equal(snapshot.devices[0].name, 'Pixel-9');
  assert.equal(snapshot.devices[0].macAddress, '11:22:33:44:55:66');
});

test('extractViteChunkUrls filters vendor chunks and prioritizes telemetry/status chunks', () => {
  const sampleJs = `
    const deps = ["assets/vue-vendor.a1b2c3d4.js", "assets/echarts.11223344.js", "assets/HomeStatus.99aabbcc.js", "./WifiSettings-deadbeef.js", "assets/About.12345678.js"];
  `;
  const urls = extractViteChunkUrls(sampleJs, '/assets/index.8746195b.js', 'http://192.168.1.1');
  assert.equal(urls.some((u) => u.includes('vue-vendor')), false);
  assert.equal(urls.some((u) => u.includes('echarts')), false);
  assert.equal(urls.includes('http://192.168.1.1/assets/HomeStatus.99aabbcc.js'), true);
  assert.equal(urls.includes('http://192.168.1.1/assets/WifiSettings-deadbeef.js'), true);
});

test('analyzeZltScriptBundle resolves variable-bound UUIDs and postQueryCmds', () => {
  const js = `
    const CMD_SIGNAL = "11112222-3333-4444-5555-666677778888";
    const getSignal = () => Request.request_get(CMD_SIGNAL).then(r => r.data.rsrp);
    const getStaList = () => Request.request_post("99998888-7777-6666-5555-444433332222", { page: 1 });
  `;
  const analysis = analyzeZltScriptBundle(js, '/assets/index.js');
  assert.equal(analysis.statusCmds.includes('11112222-3333-4444-5555-666677778888'), true);
  assert.equal(analysis.postQueryCmds.includes('99998888-7777-6666-5555-444433332222'), true);
});

test('parseZltTelemetryPayload reports hasLive* flags accurately and parses unit strings and multi-band arrays', () => {
  const emptyParsed = parseZltTelemetryPayload({success: true, data: {}}, 'http://192.168.1.1', 'http-cgi');
  assert.equal(emptyParsed.hasLiveTraffic, false);
  assert.equal(emptyParsed.hasLiveSignal, false);
  assert.equal(emptyParsed.hasLiveDevices, false);
  assert.equal(emptyParsed.hasLiveBattery, false);

  const unitParsed = parseZltTelemetryPayload(
    {
      success: true,
      data: {
        dlSpeed: '12.4 Mbps',
        ulSpeed: '3200 Kbps',
        nr5g: {rsrp: '-77 dBm', sinr: '25 dB'},
        wifi2g: [{hostName: 'SmartPlug', macAddr: 'AA:11:22:33:44:55', ipAddr: '192.168.1.50', band: '2.4G'}],
        wifi5g: [{hostName: 'MacBook', macAddr: 'BB:11:22:33:44:55', ipAddr: '192.168.1.51', band: '5G'}],
      },
    },
    'http://192.168.1.1',
    'http-cgi'
  );
  assert.equal(unitParsed.hasLiveTraffic, true);
  assert.equal(unitParsed.downloadMbps, 12.4);
  assert.equal(unitParsed.uploadMbps, 3.2);
  assert.equal(unitParsed.hasLiveSignal, true);
  assert.equal(unitParsed.rsrpDbm, -77);
  assert.equal(unitParsed.sinrDb, 25);
  assert.equal(unitParsed.hasLiveDevices, true);
  assert.equal(unitParsed.devices.length, 2);
});


