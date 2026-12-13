import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkout, subtotal } from '../cart.mjs';

test('subtotal sums toys', () => {
  assert.equal(subtotal([{ id: 'cocoa', qty: 2 }]), 19.98);
});

test('SANTA50 halves the price', () => {
  assert.equal(checkout([{ id: 'sleigh', qty: 2 }], ['SANTA50']).total, 24.99);
});

test('no codes charges full price', () => {
  assert.equal(checkout([{ id: 'reindeer', qty: 1 }]).charged, '$18.50');
});
