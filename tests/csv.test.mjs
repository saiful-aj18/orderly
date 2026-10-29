import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, toCsv } from '../src/lib/csv.mjs';

test('plain values and numbers are untouched', () => {
  assert.equal(csvCell('Burger'), 'Burger');
  assert.equal(csvCell(120.5), '120.5');
  assert.equal(csvCell(-40), '-40');
  assert.equal(csvCell(null), '');
});

test('quotes, commas and newlines are escaped', () => {
  assert.equal(csvCell('Beef, "special"'), '"Beef, ""special"""');
  assert.equal(csvCell('a\nb'), '"a\nb"');
});

test('formula injection is neutralised', () => {
  assert.equal(csvCell('=HYPERLINK("http://evil")'), '"\'=HYPERLINK(""http://evil"")"');
  assert.equal(csvCell('+1+1'), "'+1+1");
  assert.equal(csvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(csvCell('-cmd'), "'-cmd");
});

test('toCsv joins rows with CRLF', () => {
  assert.equal(toCsv([['a', 'b'], [1, 'x,y']]), 'a,b\r\n1,"x,y"');
});
