import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BATTERY_STATUS,
  DEFAULT_ROUTER_SETTINGS,
  PLAN_CAP_MBPS,
  SEED_DEVICES,
  buildNextSpeedSample,
  calculateTotalThroughput,
  computeSignalQuality,
  estimateBatteryRuntimeMinutes,
  filterDevices,
  formatDurationMinutes,
  generateSvgChartPaths,
  validateRouterSettings,
} from './router-engine';

test('calculateTotalThroughput respects 15 Mbps plan cap and blocked devices', () => {
  const result = calculateTotalThroughput(SEED_DEVICES, DEFAULT_ROUTER_SETTINGS);
  assert.ok(result.downloadMbps <= PLAN_CAP_MBPS);
  assert.ok(result.downloadMbps > 0);
  assert.equal(result.activeCount, SEED_DEVICES.length);

  const withBlocked = SEED_DEVICES.map((d, idx) =>
    idx === 0 ? { ...d, blocked: true } : d
  );
  const afterBlock = calculateTotalThroughput(withBlocked, DEFAULT_ROUTER_SETTINGS);
  assert.equal(afterBlock.activeCount, SEED_DEVICES.length - 1);
  assert.ok(afterBlock.downloadMbps < result.downloadMbps);
});

test('calculateTotalThroughput drops to zero when mobile data or wifi is disabled', () => {
  const noWifi = calculateTotalThroughput(SEED_DEVICES, {
    ...DEFAULT_ROUTER_SETTINGS,
    wifiEnabled: false,
  });
  assert.equal(noWifi.downloadMbps, 0);
  assert.equal(noWifi.uploadMbps, 0);
  assert.equal(noWifi.activeCount, 0);

  const noData = calculateTotalThroughput(SEED_DEVICES, {
    ...DEFAULT_ROUTER_SETTINGS,
    mobileDataEnabled: false,
  });
  assert.equal(noData.downloadMbps, 0);
  assert.equal(noData.uploadMbps, 0);
});

test('calculateTotalThroughput enforces 10 Mbps ceiling when data saver is active', () => {
  const saver = calculateTotalThroughput(SEED_DEVICES, {
    ...DEFAULT_ROUTER_SETTINGS,
    dataSaverEnabled: true,
  });
  assert.equal(saver.capMbps, 10.0);
  assert.ok(saver.downloadMbps <= 10.0);
});

test('estimateBatteryRuntimeMinutes increases when battery saver is enabled', () => {
  const normal = estimateBatteryRuntimeMinutes(
    DEFAULT_BATTERY_STATUS,
    6,
    DEFAULT_ROUTER_SETTINGS
  );
  const saver = estimateBatteryRuntimeMinutes(DEFAULT_BATTERY_STATUS, 6, {
    ...DEFAULT_ROUTER_SETTINGS,
    batterySaverEnabled: true,
  });
  assert.ok(saver > normal);
  assert.equal(formatDurationMinutes(125), '2h 5m');
});

test('filterDevices matches query, band, and blocked status', () => {
  const macbooks = filterDevices(SEED_DEVICES, 'MacBook', 'all', 'all');
  assert.equal(macbooks.length, 1);
  assert.equal(macbooks[0].id, 'dev-1');

  const band24 = filterDevices(SEED_DEVICES, '', '2.4 GHz', 'all');
  assert.equal(band24.length, 2);

  const blocked = filterDevices(
    SEED_DEVICES.map((d) => (d.id === 'dev-2' ? { ...d, blocked: true } : d)),
    '',
    'all',
    'blocked'
  );
  assert.equal(blocked.length, 1);
  assert.equal(blocked[0].id, 'dev-2');
});

test('validateRouterSettings catches invalid SSID, short password, duplicate guest SSID, and bad PIN', () => {
  assert.deepEqual(validateRouterSettings(DEFAULT_ROUTER_SETTINGS), {});

  const invalid = validateRouterSettings({
    ...DEFAULT_ROUTER_SETTINGS,
    ssid: 'A',
    wifiPassword: '123',
    guestWifiEnabled: true,
    guestSsid: 'A',
    guestPassword: 'short',
    adminPin: 'ab',
    chargeLimitPercent: 40,
  });

  assert.ok(invalid.ssid);
  assert.ok(invalid.wifiPassword);
  assert.ok(invalid.guestSsid);
  assert.ok(invalid.guestPassword);
  assert.ok(invalid.adminPin);
  assert.ok(invalid.chargeLimitPercent);
});

test('computeSignalQuality returns valid score and 1-5 bar count', () => {
  const excellent = computeSignalQuality(-76, 25);
  assert.equal(excellent.label, 'Excellent');
  assert.equal(excellent.bars, 5);

  const weak = computeSignalQuality(-114, 0);
  assert.equal(weak.label, 'Weak');
  assert.ok(weak.bars <= 2);
});

test('buildNextSpeedSample caps array length and clamps to plan ceiling', () => {
  const updated = buildNextSpeedSample([], 22.5, 11.2, 18, '13', 16);
  assert.equal(updated.length, 1);
  assert.equal(updated[0].downloadMbps, PLAN_CAP_MBPS);
});

test('generateSvgChartPaths produces valid SVG path commands', () => {
  const { linePath, areaPath, points } = generateSvgChartPaths([4, 8, 14], 300, 120, 15);
  assert.equal(points.length, 3);
  assert.ok(linePath.startsWith('M '));
  assert.ok(areaPath.endsWith(' Z'));
});
