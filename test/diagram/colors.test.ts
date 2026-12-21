import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_COLOR, prefixColor } from '../../webview/diagram/colors.ts';

test('tables sharing a prefix share a colour', () => {
  assert.equal(prefixColor('shop_orders'), prefixColor('shop_items'));
  assert.notEqual(prefixColor('shop_orders'), DEFAULT_COLOR);
});

test('a name without a prefix gets the default colour', () => {
  assert.equal(prefixColor('users'), DEFAULT_COLOR);
  assert.equal(prefixColor('_hidden'), DEFAULT_COLOR);
});

test('different prefixes can get different colours', () => {
  const colours = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map((p) => prefixColor(`${p}_t`)));
  assert.ok(colours.size > 1);
});
