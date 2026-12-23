/* Run with: node tests/core.test.cjs */
'use strict';
const assert = require('node:assert/strict');
const core = require('../js/core.js');

const names = Object.keys(core.ALGORITHMS);
assert.deepEqual(names, ['bubble', 'selection', 'insertion', 'quick', 'merge']);

function expected(nums) {
  return nums.slice().sort((a, b) => a - b);
}

function checkTrace(name, input) {
  const result = core.traceSort(name, input);
  const frames = result.frames;
  assert.ok(frames.length >= 2, name + ' should produce a non-trivial trace');
  assert.deepEqual(frames[0].array, input, name + ' initial frame must match input');
  assert.deepEqual(frames[0].compare, []);
  assert.equal(frames[0].comparisons, 0);
  assert.equal(frames[0].moves, 0);
  let lastComparisons = 0;
  let lastMoves = 0;
  for (const frame of frames) {
    assert.equal(frame.array.length, input.length);
    assert.deepEqual(frame.array.slice().sort((a, b) => a - b), input.slice().sort((a, b) => a - b),
      name + ' must preserve the multiset of values');
    assert.ok(frame.comparisons >= lastComparisons);
    assert.ok(frame.moves >= lastMoves);
    assert.ok(frame.line >= 0 && frame.line < result.meta.lines.length);
    if (name !== 'quick') assert.equal(frame.pivot, null, 'only quick sort uses the pivot highlight');
    lastComparisons = frame.comparisons;
    lastMoves = frame.moves;
  }
  const last = frames[frames.length - 1];
  assert.deepEqual(last.array, expected(input), name + ' must sort ' + JSON.stringify(input));
  assert.deepEqual(last.sorted, [...Array(input.length).keys()], name + ' marks all sorted');
  assert.match(last.note, /排序完成|天然有序/);
  return result;
}

// Fixed cases, including duplicates and already sorted / reversed data.
const cases = [
  [], [5], [1, 2, 3, 4, 5], [5, 4, 3, 2, 1], [3, 3, 1, 2, 3, 1],
  [10, -2, 7, 0, 7, 15, 1], [42, 17, 99, 3, 28, 64, 8, 51, 36, 73]
];
for (const name of names) {
  for (const nums of cases) {
    if (!nums.length) {
      assert.throws(() => core.traceSort(name, nums), /不能为空/);
    } else {
      checkTrace(name, nums.slice());
    }
  }
}

// Deterministic pseudo-random differential tests.
let seed = 20261223;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
for (let round = 0; round < 80; round++) {
  const len = 2 + Math.floor(rand() * 31);
  const arr = Array.from({ length: len }, () => 1 + Math.floor(rand() * 100));
  for (const name of names) checkTrace(name, arr.slice());
}

// Useful complexity sanity checks.
const sortedInput = Array.from({ length: 20 }, (_, i) => i + 1);
const bubbleBest = core.traceSort('bubble', sortedInput);
assert.equal(bubbleBest.frames[bubbleBest.frames.length - 1].comparisons, 19, 'bubble sort exits after one pass on sorted data');
const selectionSorted = core.traceSort('selection', sortedInput);
assert.equal(selectionSorted.frames[selectionSorted.frames.length - 1].comparisons, 190, 'selection sort always compares n(n-1)/2 times');
assert.equal(selectionSorted.frames[selectionSorted.frames.length - 1].moves, 0, 'selection sort does not swap sorted input');
const quickWorst = core.traceSort('quick', [1, 2, 3, 4, 5, 6, 7, 8]);
assert.equal(quickWorst.frames[quickWorst.frames.length - 1].comparisons, 28, 'Lomuto quick sort is quadratic on sorted input');

// Unknown input / invalid input.
assert.throws(() => core.traceSort('heap', [1]), /未知/);
assert.throws(() => core.traceSort('bubble', [1, NaN]), /有限数字/);
assert.throws(() => core.traceSort('bubble', [1, '2']), /有限数字/);

// Josephus reference implementation with arrays.
function referenceJosephus(n, initialM, passwords) {
  const alive = Array.from({ length: n }, (_, i) => i + 1);
  let index = 0;
  let m = initialM;
  const order = [];
  while (alive.length) {
    index = (index + (m - 1)) % alive.length;
    const id = alive.splice(index, 1)[0];
    order.push(id);
    if (alive.length) {
      index %= alive.length;
      m = passwords[id - 1];
    }
  }
  return order;
}

function checkJosephus(n, initialM, passwords) {
  const result = core.traceJosephus(n, initialM, passwords);
  assert.deepEqual(result.order, referenceJosephus(n, initialM, passwords));
  assert.equal(result.frames[0].remaining, n);
  assert.equal(result.frames[result.frames.length - 1].remaining, 0);
  assert.equal(result.frames[result.frames.length - 1].phase, 'done');
  for (const frame of result.frames) {
    assert.equal(frame.alive.length, n);
    assert.equal(frame.remaining, frame.alive.filter(Boolean).length);
    assert.equal(frame.order.length, n - frame.remaining);
    assert.ok(frame.report >= 1);
    if (frame.current !== null) assert.ok(frame.alive[frame.current], 'current person must still be alive');
    if (frame.eliminated !== null) assert.equal(frame.alive[frame.eliminated], false);
  }
  return result;
}

const sample = checkJosephus(7, 20, [3, 1, 7, 2, 4, 8, 4]);
assert.deepEqual(sample.order, [6, 1, 4, 7, 2, 3, 5], 'classic sample must produce the expected order');
checkJosephus(1, 1, [5]);
checkJosephus(1, 999, [1]);
checkJosephus(6, 1, [1, 1, 1, 1, 1, 1]);
checkJosephus(5, 7, [3, 1, 7, 2, 4]);
checkJosephus(7, 7, [3, 1, 7, 2, 4, 8, 4]);
checkJosephus(6, Number.MAX_SAFE_INTEGER, [Number.MAX_SAFE_INTEGER, 1, 2, 3, 4, 5]);

seed = 20261224;
for (let t = 0; t < 120; t++) {
  const n = 1 + Math.floor(rand() * 25);
  const m = 1 + Math.floor(rand() * 100000);
  const passwords = Array.from({ length: n }, () => 1 + Math.floor(rand() * 100));
  checkJosephus(n, m, passwords);
}

assert.throws(() => core.traceJosephus(0, 1, []), /正整数/);
assert.throws(() => core.traceJosephus(2, 1.5, [1, 2]), /正整数/);
assert.throws(() => core.traceJosephus(2, 1, [1]), /个数/);
assert.throws(() => core.traceJosephus(2, 1, [1, 0]), /正整数/);

console.log('PASS: ' + names.length + ' sorting algorithms, fixed + 80 random differential cases');
console.log('PASS: trace invariants, complexity sanity checks and validation');
console.log('PASS: Josephus sample, edge cases + 120 random differential cases');
