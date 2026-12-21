import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prefixColor } from '../../webview/diagram/colors.ts';

test('tables sharing a prefix share a colour', () => {
  assert.equal(prefixColor('shop_orders'), prefixColor('shop_items'));
  assert.notEqual(prefixColor('shop_orders'), undefined);
});

test('a name without a prefix gets no colour', () => {
  assert.equal(prefixColor('users'), undefined);
  assert.equal(prefixColor('_hidden'), undefined);
});

test('different prefixes can get different colours', () => {
  const colours = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map((p) => prefixColor(`${p}_t`)));
  assert.ok(colours.size > 1);
});

test('colour numbers stay within the six chart colours, for Latin and non-Latin prefixes', () => {
  for (const p of ['a', 'b', 'c', 'd', 'e', 'f', 'shop', 'user', 'order', 'product', '사용자']) {
    const c = prefixColor(`${p}_t`);
    assert.ok(c !== undefined && c >= 0 && c < 6);
  }
});

test('prefix edge cases: empty prefix, trailing underscore, non-Latin names', () => {
  assert.equal(prefixColor('__x'), undefined);
  assert.notEqual(prefixColor('a_'), undefined);
  assert.equal(prefixColor('a_'), prefixColor('a_b'));
  // the range of a non-Latin prefix is checked with the others above
  assert.equal(prefixColor('사용자_로그'), prefixColor('사용자_권한'));
});
