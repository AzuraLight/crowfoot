import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitText, KEY_GAP, KEY_W, NAME_GAP, PAD_X, tableSize } from '../../webview/diagram/metrics.ts';

/** One pixel per character, whatever the size. */
const chars = (text: string) => text.length;

test('fitText: text that fits is kept whole, up to exactly the limit', () => {
  assert.equal(fitText('INT', 10, 11, chars), 'INT');
  assert.equal(fitText('abcde', 5, 11, chars), 'abcde');
});

test('fitText: longer text is cut to the limit, ending in …', () => {
  assert.equal(fitText('abcdefghij', 5, 11, chars), 'abcd…');
  assert.equal(fitText('abcdefghij', 9, 11, chars), 'abcdefgh…');
});

test('fitText: with no room at all, only … is left', () => {
  assert.equal(fitText('abc', 0, 11, chars), '…');
});

test('a type too long for the widest box is cut so it ends before the column name', () => {
  const type = `SET(${"'Behind the Scenes',".repeat(30)})`;
  const column = { name: 'special_features', type, pk: true, fk: false, nullable: true };
  const { w } = tableSize({ name: 'film', columns: [column] }, chars);
  assert.equal(w, 360);
  const room = w - PAD_X * 2 - chars(column.name) - NAME_GAP - KEY_W - KEY_GAP;
  const shown = fitText(type, room, 11, chars);
  assert.ok(shown.endsWith('…'));
  assert.ok(PAD_X + chars(column.name) + NAME_GAP + KEY_W + KEY_GAP + chars(shown) <= w - PAD_X);
});

test('a box under the widest fits name, gap and type, plus padding on both sides', () => {
  const column = { name: 'n'.repeat(100), type: 't'.repeat(50), pk: false, fk: false, nullable: false };
  // 100 + NAME_GAP 16 + 50, then PAD_X 10 on each side
  assert.equal(tableSize({ name: 'film', columns: [column] }, chars).w, 186);
});
