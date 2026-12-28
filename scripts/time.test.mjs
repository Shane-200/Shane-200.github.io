import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTimestamp, parseDateTime, formatFromMs, formatTimestamps } from '../assets/time.js';

test('秒时间戳解析与清零边界', () => {
  for (const [input, ms] of [['1700000000', 1700000000000], ['0', 0], ['-1', -1000]]) {
    const r = parseTimestamp(input, 'seconds');
    assert.equal(r.ok, true, input);
    assert.equal(r.ms, ms);
    assert.equal(r.value, BigInt(input));
    assert.equal(r.unit, 'seconds');
  }
});

test('毫秒时间戳解析', () => {
  for (const [input, ms] of [['1700000000123', 1700000000123], ['-1', -1]]) {
    const r = parseTimestamp(input, 'milliseconds');
    assert.equal(r.ok, true, input);
    assert.equal(r.ms, ms);
    assert.equal(r.value, BigInt(input));
    assert.equal(r.unit, 'milliseconds');
  }
});

test('拒绝非整数时间戳', () => {
  for (const bad of ['1.5', 'abc', '', '1e5', ' 12 3', '+', '--1']) {
    assert.equal(parseTimestamp(bad, 'seconds').ok, false, bad);
  }
});

test('拒绝越界年份的时间戳', () => {
  assert.equal(parseTimestamp('-3000000000', 'seconds').ok, false);
  assert.equal(parseTimestamp('33000000000', 'seconds').ok, false);
});

test('UTC 与北京时间格式化', () => {
  const r = formatFromMs(1700000000000);
  assert.equal(r.ok, true);
  assert.match(r.utcText, /^2023-11-14 22:13:20\.000 UTC$/);
  assert.match(r.beijingText, /^2023-11-15 06:13:20\.000 UTC\+08:00$/);
});

test('负数非整秒按向下取整给出秒值', () => {
  const r = formatTimestamps(-1500);
  assert.equal(r.ok, true);
  assert.equal(r.seconds, -2);
  assert.equal(r.milliseconds, -1500);
  assert.equal(formatFromMs(-1500).utcText, '1969-12-31 23:59:58.500 UTC');
});

test('闰年与非法日期校验', () => {
  assert.equal(parseDateTime({ date: '2024-02-29', time: '00:00:00', millis: '', zone: 'utc' }).ok, true);
  assert.equal(parseDateTime({ date: '2023-02-29', time: '00:00:00', millis: '', zone: 'utc' }).ok, false);
  assert.equal(parseDateTime({ date: '2024-02-30', time: '00:00:00', millis: '', zone: 'utc' }).ok, false);
  assert.equal(parseDateTime({ date: '2024-13-01', time: '00:00:00', millis: '', zone: 'utc' }).ok, false);
});

test('时间与时区精度校验', () => {
  assert.equal(parseDateTime({ date: '2024-01-01', time: '24:00:00', millis: '', zone: 'utc' }).ok, false);
  assert.equal(parseDateTime({ date: '2024-01-01', time: '00:60:00', millis: '', zone: 'utc' }).ok, false);
  assert.equal(parseDateTime({ date: '2024-01-01', time: '00:00:00', millis: '1000', zone: 'utc' }).ok, false);
  const r = parseDateTime({ date: '2023-11-15', time: '06:13:20', millis: '000', zone: 'beijing' });
  assert.equal(r.ok, true);
  assert.equal(r.ms, 1700000000000);
  assert.equal(r.unit, 'milliseconds');
});

test('反向给出秒和毫秒两种精度', () => {
  const r = parseDateTime({ date: '1969-12-31', time: '23:59:59', millis: '500', zone: 'utc' });
  assert.equal(r.ok, true);
  assert.equal(r.unit, 'milliseconds');
  assert.equal(r.ms, -500);
  assert.equal(formatTimestamps(r.ms).seconds, -1);
  assert.equal(formatTimestamps(r.ms).milliseconds, -500);
});

test('错误信息为非空中文提示', () => {
  const r = parseTimestamp('abc', 'seconds');
  assert.equal(r.ok, false);
  assert.equal(typeof r.error, 'string');
  assert.ok(r.error.length > 0);
});
