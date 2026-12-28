const MIN_DATE = Date.UTC(1900, 0, 1, 0, 0, 0, 0);
const MAX_DATE = Date.UTC(2999, 11, 31, 23, 59, 59, 999);
const BEIJING_OFFSET_MS = 8 * 3600 * 1000;

export const LIMITS = Object.freeze({ minUTC: MIN_DATE, maxUTC: MAX_DATE, beijingOffsetMs: BEIJING_OFFSET_MS });
export const UNIT = Object.freeze({ seconds: 'seconds', milliseconds: 'milliseconds' });
export const ZONE = Object.freeze({ utc: 'utc', beijing: 'beijing' });

const INT_RE = /^-?\d+$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/;
const RANGE_TEXT = '时间戳超出支持范围（1900-01-01 00:00:00 UTC 至 2999-12-31 23:59:59.999 UTC）';

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year, month) {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

function fail(message) {
  return { ok: false, error: message };
}

function pad(n, len = 2) {
  return String(n).padStart(len, '0');
}

function assertMs(ms) {
  return Number.isFinite(ms) && ms >= MIN_DATE && ms <= MAX_DATE;
}

/** 解析整数秒或毫秒时间戳（可为 0、负数），返回 UTC 毫秒值。 */
export function parseTimestamp(raw, unit) {
  const text = String(raw ?? '').trim();
  if (text === '') return fail('请输入时间戳');
  if (!INT_RE.test(text)) return fail('时间戳必须是整数，可为 0 或负数，不支持小数');
  if (unit !== UNIT.seconds && unit !== UNIT.milliseconds) return fail('请选择整数秒或毫秒');
  let value;
  try {
    value = BigInt(text);
  } catch {
    return fail('时间戳必须是整数');
  }
  const ms = unit === UNIT.seconds ? value * 1000n : value;
  if (ms < BigInt(MIN_DATE) || ms > BigInt(MAX_DATE)) return fail(RANGE_TEXT);
  return { ok: true, value, unit, ms: Number(ms) };
}

function formatUtc(ms) {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${pad(d.getUTCMilliseconds(), 3)}`;
}

function formatOffset(ms, offsetMs) {
  const d = new Date(ms + offsetMs);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${pad(d.getUTCMilliseconds(), 3)}`;
}

/** UTC 毫秒 → UTC 与固定北京时间（UTC+08:00）文本，不使用本机时区。 */
export function formatFromMs(ms) {
  if (!assertMs(ms)) return fail(RANGE_TEXT);
  const utc = formatUtc(ms);
  const beijing = formatOffset(ms, BEIJING_OFFSET_MS);
  return { ok: true, utc, beijing, utcText: `${utc} UTC`, beijingText: `${beijing} UTC+08:00` };
}

/** 秒向下取整，毫秒保留原始时间戳。 */
export function toTimestampParts(ms) {
  const seconds = Math.floor(ms / 1000);
  return { seconds, milliseconds: ms };
}

export function formatTimestamps(ms) {
  if (!assertMs(ms)) return fail(RANGE_TEXT);
  const p = toTimestampParts(ms);
  return { ok: true, seconds: p.seconds, milliseconds: p.milliseconds, exact: p.milliseconds % 1000 === 0 };
}

/** 反向：日期时间 + 可选毫秒，按 UTC 或固定 UTC+08:00 解释。 */
export function parseDateTime(parts) {
  const { date, time, millis, zone } = parts ?? {};
  const dm = DATE_RE.exec(String(date ?? '').trim());
  if (!dm) return fail('日期格式应为 YYYY-MM-DD');
  const tm = TIME_RE.exec(String(time ?? '').trim());
  if (!tm) return fail('时间格式应为 HH:MM 或 HH:MM:SS，可带 .mmm');
  const year = Number(dm[1]);
  const month = Number(dm[2]);
  const day = Number(dm[3]);
  const hour = Number(tm[1]);
  const minute = Number(tm[2]);
  const second = tm[3] === undefined ? 0 : Number(tm[3]);
  let msPart = tm[4] === undefined ? 0 : Number(tm[4].padEnd(3, '0'));
  const millisText = millis === undefined || millis === null ? '' : String(millis).trim();
  if (millisText !== '') {
    if (!/^\d{1,3}$/.test(millisText)) return fail('毫秒应为 0~999 的整数');
    msPart = Number(millisText);
    if (msPart > 999) return fail('毫秒应为 0~999 的整数');
  }
  if (year < 1900 || year > 2999) return fail('年份支持范围：1900~2999');
  if (month < 1 || month > 12) return fail('月份应为 01~12');
  if (day < 1 || day > daysInMonth(year, month)) return fail(`${year} 年 ${month} 月没有 ${day} 日`);
  if (hour > 23 || minute > 59 || second > 59) return fail('时间应为 00:00:00 ~ 23:59:59');
  if (zone !== ZONE.utc && zone !== ZONE.beijing) return fail('请选择 UTC 或北京时间 UTC+08:00');
  const offset = zone === ZONE.beijing ? BEIJING_OFFSET_MS : 0;
  const ms = Date.UTC(year, month - 1, day, hour, minute, second, msPart) - offset;
  if (!assertMs(ms)) return fail(RANGE_TEXT);
  return { ok: true, ms, unit: UNIT.milliseconds };
}

function el(id) {
  return typeof document === 'undefined' ? null : document.getElementById(id);
}

function setText(node, text, cls) {
  if (!node) return;
  node.textContent = text;
  node.classList.remove('is-ok', 'is-error');
  if (cls) node.classList.add(cls);
}

function clearResult(resultNode, errorNode) {
  setText(resultNode, '', null);
  setText(errorNode, '', null);
}

function init() {
  const f = {
    input: el('ts-input'),
    unit: el('ts-unit'),
    convert: el('ts-convert'),
    err: el('ts-error'),
    out: el('ts-result'),
    now: el('ts-now'),
    clear: el('ts-clear'),
  };
  const r = {
    date: el('dt-date'),
    time: el('dt-time'),
    millis: el('dt-millis'),
    zone: el('dt-zone'),
    convert: el('dt-convert'),
    err: el('dt-error'),
    out: el('dt-result'),
    clear: el('dt-clear'),
  };
  const copy = el('time-copy');

  const runForward = () => {
    clearResult(f.out, f.err);
    const res = parseTimestamp(f.input?.value, f.unit?.value);
    if (!res.ok) return setText(f.err, res.error, 'is-error');
    const fmt = formatFromMs(res.ms);
    const tp = formatTimestamps(res.ms);
    if (!fmt.ok || !tp.ok) return setText(f.err, RANGE_TEXT, 'is-error');
    setText(f.out,
      `UTC：${fmt.utcText}\n北京时间：${fmt.beijingText}\n整数秒：${tp.seconds}${tp.exact ? '' : '（向负无穷取整）'}\n毫秒：${tp.milliseconds}`,
      'is-ok');
  };

  const runReverse = () => {
    clearResult(r.out, r.err);
    const res = parseDateTime({ date: r.date?.value, time: r.time?.value, millis: r.millis?.value, zone: r.zone?.value });
    if (!res.ok) return setText(r.err, res.error, 'is-error');
    const fmt = formatFromMs(res.ms);
    const tp = formatTimestamps(res.ms);
    if (!fmt.ok || !tp.ok) return setText(r.err, RANGE_TEXT, 'is-error');
    setText(r.out,
      `整数秒：${tp.seconds}\n毫秒：${tp.milliseconds}\nUTC：${fmt.utcText}\n北京时间：${fmt.beijingText}`,
      'is-ok');
  };

  for (const [fields, group] of [[[f.input, f.unit], f], [[r.date, r.time, r.millis, r.zone], r]]) {
    for (const field of fields) field.addEventListener('input', () => {
      setText(group.out, '', null);
      setText(group.err, '', null);
    });
  }
  f.convert?.addEventListener('click', runForward);
  r.convert?.addEventListener('click', runReverse);
  f.clear?.addEventListener('click', () => {
    if (f.input) f.input.value = '';
    setText(f.err, '', null);
    setText(f.out, '', null);
  });
  r.clear?.addEventListener('click', () => {
    for (const k of ['date', 'time', 'millis']) {
      if (r[k]) r[k].value = '';
    }
    setText(r.err, '', null);
    setText(r.out, '', null);
  });
  f.now?.addEventListener('click', () => {
    const ms = Date.now();
    const unit = f.unit?.value === UNIT.milliseconds ? 'milliseconds' : 'seconds';
    if (f.input) f.input.value = unit === 'milliseconds' ? String(ms) : String(Math.floor(ms / 1000));
    runForward();
  });
  copy?.addEventListener('click', async () => {
    const text = [f.out?.textContent, r.out?.textContent].map((t) => (t ?? '').trim()).filter(Boolean).join('\n');
    if (!text) return setText(f.err, '没有可复制的结果', 'is-error');
    if (!navigator.clipboard?.writeText) return setText(f.err, '当前浏览器不支持剪贴板，请手动选择文本', 'is-error');
    try {
      await navigator.clipboard.writeText(text);
      setText(f.err, '已复制结果', 'is-ok');
    } catch {
      setText(f.err, '复制失败，请手动选择文本', 'is-error');
    }
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
