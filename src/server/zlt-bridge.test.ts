import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeZltPasswordHash,
  extractHtmlHints,
  parseZltTelemetryPayload,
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

test('parseZltTelemetryPayload maps ZLT X17U proc_get fields accurately', () => {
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
});
