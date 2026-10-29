/**
 * Date range for reports, in Bangladesh time (UTC+6, no daylight saving).
 * "from" and "to" are inclusive calendar days (YYYY-MM-DD).
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
export const MAX_REPORT_DAYS = 366;

function isRealDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function dhakaToday(now = new Date()) {
  return new Date(now.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

function addDays(dateString, days) {
  return new Date(new Date(`${dateString}T00:00:00Z`).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** Returns { ok, from, to, fromStr, toStr, days } where `to` is EXCLUSIVE (start of the next day). */
export function parseReportRange({ from, to } = {}, now = new Date()) {
  const today = dhakaToday(now);
  const toStr = to ? String(to) : today;
  const fromStr = from ? String(from) : addDays(toStr, -29);

  if (!isRealDate(fromStr) || !isRealDate(toStr)) {
    return { ok: false, message: 'Dates must look like 2026-10-29.' };
  }
  if (fromStr > toStr) {
    return { ok: false, message: 'The start date must be before the end date.' };
  }

  const days = Math.round((new Date(`${toStr}T00:00:00Z`) - new Date(`${fromStr}T00:00:00Z`)) / DAY_MS) + 1;
  if (days > MAX_REPORT_DAYS) {
    return { ok: false, message: `Choose a range of at most ${MAX_REPORT_DAYS} days.` };
  }

  return {
    ok: true,
    fromStr,
    toStr,
    days,
    from: new Date(`${fromStr}T00:00:00+06:00`),
    to: new Date(`${addDays(toStr, 1)}T00:00:00+06:00`),
  };
}
