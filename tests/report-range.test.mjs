import test from 'node:test';
import assert from 'node:assert/strict';
import { dhakaToday, parseReportRange } from '../src/lib/report-range.mjs';

test('Dhaka "today" rolls over at 18:00 UTC', () => {
  assert.equal(dhakaToday(new Date('2026-10-29T17:59:00Z')), '2026-10-29');
  assert.equal(dhakaToday(new Date('2026-10-29T18:01:00Z')), '2026-10-30');
});

test('explicit range is inclusive, end is exclusive, in +06:00', () => {
  const r = parseReportRange({ from: '2026-10-01', to: '2026-10-07' });
  assert.equal(r.ok, true);
  assert.equal(r.days, 7);
  assert.equal(r.from.toISOString(), '2026-09-30T18:00:00.000Z');
  assert.equal(r.to.toISOString(), '2026-10-07T18:00:00.000Z');
});

test('default range is the last 30 days ending today', () => {
  const r = parseReportRange({}, new Date('2026-10-29T05:00:00Z'));
  assert.equal(r.ok, true);
  assert.equal(r.toStr, '2026-10-29');
  assert.equal(r.fromStr, '2026-09-30');
  assert.equal(r.days, 30);
});

test('rejects bad input', () => {
  assert.equal(parseReportRange({ from: '2026-13-01', to: '2026-10-01' }).ok, false);
  assert.equal(parseReportRange({ from: '2026-02-30', to: '2026-03-01' }).ok, false);
  assert.equal(parseReportRange({ from: 'yesterday', to: '2026-10-01' }).ok, false);
  assert.equal(parseReportRange({ from: '2026-10-10', to: '2026-10-01' }).ok, false);
  assert.equal(parseReportRange({ from: '2024-01-01', to: '2026-10-01' }).ok, false);
});

test('a single day works', () => {
  const r = parseReportRange({ from: '2026-10-29', to: '2026-10-29' });
  assert.equal(r.ok, true);
  assert.equal(r.days, 1);
});
