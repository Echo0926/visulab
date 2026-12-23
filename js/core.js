/*
 * VisuLab core
 * Pure algorithm tracing logic shared by the browser UI and Node tests.
 * No DOM or third-party dependencies.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AlgoCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const ALGORITHMS = {
    bubble: {
      name: '冒泡排序',
      en: 'Bubble Sort',
      family: '交换排序',
      time: 'O(n²)',
      best: 'O(n)',
      worst: 'O(n²)',
      space: 'O(1)',
      stable: true,
      idea: '相邻元素两两比较，逆序就交换。每一趟都会把当前未排序部分的最大值“冒”到末尾。',
      lines: [
        'for i ← 0 to n - 2',
        '  swapped ← false',
        '  for j ← 0 to n - 2 - i',
        '    if a[j] > a[j + 1]',
        '      swap(a[j], a[j + 1])',
        '      swapped ← true',
        '  if swapped = false then break',
        'return a'
      ]
    },
    selection: {
      name: '选择排序',
      en: 'Selection Sort',
      family: '选择排序',
      time: 'O(n²)',
      best: 'O(n²)',
      worst: 'O(n²)',
      space: 'O(1)',
      stable: false,
      idea: '每一轮在未排序区间里选出最小值，放到未排序区间的第一个位置。交换次数较少，但比较次数固定。',
      lines: [
        'for i ← 0 to n - 2',
        '  minIndex ← i',
        '  for j ← i + 1 to n - 1',
        '    if a[j] < a[minIndex]',
        '      minIndex ← j',
        '  swap(a[i], a[minIndex])',
        'return a'
      ]
    },
    insertion: {
      name: '插入排序',
      en: 'Insertion Sort',
      family: '插入排序',
      time: 'O(n²)',
      best: 'O(n)',
      worst: 'O(n²)',
      space: 'O(1)',
      stable: true,
      idea: '把数组看成“已排序前缀 + 未排序后缀”，每次取后缀第一个元素，向前找到合适位置并插入。',
      lines: [
        'for i ← 1 to n - 1',
        '  j ← i',
        '  while j > 0 and a[j - 1] > a[j]',
        '    swap(a[j - 1], a[j])',
        '    j ← j - 1',
        'return a'
      ]
    },
    quick: {
      name: '快速排序',
      en: 'Quick Sort',
      family: '分治 · Lomuto 分区',
      time: 'O(n log n)',
      best: 'O(n log n)',
      worst: 'O(n²)',
      space: 'O(log n)',
      stable: false,
      idea: '选择区间末尾元素为基准，把不大于基准的元素交换到左侧；基准归位后，再递归处理左右两个子区间。',
      lines: [
        'quickSort(lo, hi)',
        '  if lo ≥ hi then return',
        '  pivot ← a[hi]; i ← lo',
        '  for j ← lo to hi - 1',
        '    if a[j] ≤ pivot then swap(a[i], a[j]); i ← i + 1',
        '  swap(a[i], a[hi])        // 基准归位',
        '  quickSort(lo, i - 1); quickSort(i + 1, hi)',
        'return a'
      ]
    },
    merge: {
      name: '归并排序',
      en: 'Merge Sort',
      family: '分治 · 二路归并',
      time: 'O(n log n)',
      best: 'O(n log n)',
      worst: 'O(n log n)',
      space: 'O(n)',
      stable: true,
      idea: '不断把区间二分，直到长度为 1；再把两个有序子区间合并成一个更大的有序区间，直到整体有序。',
      lines: [
        'mergeSort(lo, hi)',
        '  if lo ≥ hi then return',
        '  mid ← (lo + hi) / 2',
        '  mergeSort(lo, mid); mergeSort(mid + 1, hi)',
        '  merge a[lo..mid] and a[mid + 1..hi] into temp',
        '  copy temp back to a[lo..hi]',
        'return a'
      ]
    }
  };

  function traceSort(name, input) {
    if (!ALGORITHMS[name]) throw new Error('未知的排序算法：' + name);
    if (!Array.isArray(input) || input.length === 0) throw new Error('待排序数据不能为空');
    if (input.length > 128) throw new Error('演示数据规模请控制在 128 以内');
    if (!input.every((v) => typeof v === 'number' && Number.isFinite(v))) {
      throw new Error('排序数据必须全部是有限数字');
    }

    const a = input.slice();
    const n = a.length;
    const frames = [];
    const sorted = new Set();
    let comparisons = 0;
    let moves = 0;

    function emit(compare, swap, pivot, line, note) {
      frames.push({
        array: a.slice(),
        compare: compare ? compare.slice() : [],
        swap: swap ? swap.slice() : [],
        pivot: pivot === undefined ? null : pivot,
        sorted: Array.from(sorted).sort((x, y) => x - y),
        line: line,
        note: note,
        comparisons: comparisons,
        moves: moves
      });
    }

    function markAllSorted() {
      for (let i = 0; i < n; i++) sorted.add(i);
    }

    const meta = ALGORITHMS[name];
    emit([], [], null, 0, '初始数据已就绪，点击播放或单步开始演示');
    if (n === 1) {
      sorted.add(0);
      emit([], [], null, meta.lines.length - 1, '只有一个元素，天然有序');
      return { algorithm: name, meta: meta, frames: frames };
    }

    if (name === 'bubble') {
      for (let i = 0; i < n - 1; i++) {
        let swapped = false;
        for (let j = 0; j < n - 1 - i; j++) {
          comparisons++;
          emit([j, j + 1], [], null, 3, '比较 a[' + j + ']=' + a[j] + ' 与 a[' + (j + 1) + ']=' + a[j + 1]);
          if (a[j] > a[j + 1]) {
            const t = a[j];
            a[j] = a[j + 1];
            a[j + 1] = t;
            moves++;
            swapped = true;
            emit([], [j, j + 1], null, 4, '左侧元素较大，交换 a[' + j + '] 与 a[' + (j + 1) + ']');
          }
        }
        sorted.add(n - 1 - i);
        if (!swapped) {
          markAllSorted();
          emit([], [], null, 6, '本趟没有发生交换，序列已有序，提前结束');
          break;
        }
        emit([], [], null, 2, '第 ' + (i + 1) + ' 趟结束，最大值已就位');
      }
      markAllSorted();
      emit([], [], null, meta.lines.length - 1, '排序完成：所有元素均已就位');
      return { algorithm: name, meta: meta, frames: frames };
    }

    if (name === 'selection') {
      for (let i = 0; i < n - 1; i++) {
        let minIndex = i;
        emit([], [], null, 1, '开始第 ' + (i + 1) + ' 轮，假设 a[' + i + '] 是未排序区最小值');
        for (let j = i + 1; j < n; j++) {
          comparisons++;
          emit([j, minIndex], [], null, 3, '比较候选 a[' + j + ']=' + a[j] + ' 与当前最小 a[' + minIndex + ']=' + a[minIndex]);
          if (a[j] < a[minIndex]) {
            minIndex = j;
            emit([], [], null, 4, '发现更小值：暂定最小下标更新为 ' + minIndex);
          }
        }
        if (minIndex !== i) {
          const t = a[i];
          a[i] = a[minIndex];
          a[minIndex] = t;
          moves++;
          emit([], [i, minIndex], null, 5, '将未排序区最小值交换到下标 ' + i);
        } else {
          emit([], [], null, 5, 'a[' + i + '] 已经是未排序区最小值，无需交换');
        }
        sorted.add(i);
      }
      sorted.add(n - 1);
      emit([], [], null, meta.lines.length - 1, '排序完成：所有元素均已就位');
      return { algorithm: name, meta: meta, frames: frames };
    }

    if (name === 'insertion') {
      sorted.add(0);
      for (let i = 1; i < n; i++) {
        let j = i;
        emit([j], [], null, 1, '取 a[' + i + ']=' + a[i] + '，向左寻找插入位置');
        while (j > 0) {
          comparisons++;
          emit([j - 1, j], [], null, 2, '比较有序区末尾 a[' + (j - 1) + ']=' + a[j - 1] + ' 与待插入元素 a[' + j + ']=' + a[j]);
          if (a[j - 1] > a[j]) {
            const t = a[j - 1];
            a[j - 1] = a[j];
            a[j] = t;
            moves++;
            emit([], [j - 1, j], null, 3, '左侧更大，交换后继续向左检查');
            j--;
          } else {
            emit([], [], null, 2, '左侧元素不大于当前元素，插入位置已找到');
            break;
          }
        }
        for (let k = 0; k <= i; k++) sorted.add(k);
        emit([], [], null, 3, '前 ' + (i + 1) + ' 个元素构成长度为 ' + (i + 1) + ' 的有序区');
      }
      markAllSorted();
      emit([], [], null, meta.lines.length - 1, '排序完成：所有元素均已就位');
      return { algorithm: name, meta: meta, frames: frames };
    }

    if (name === 'quick') {
      emit([], [], n - 1, 2, '选择区间末尾 a[' + (n - 1) + ']=' + a[n - 1] + ' 作为基准');
      quickSort(0, n - 1);
      markAllSorted();
      emit([], [], null, meta.lines.length - 1, '排序完成：所有元素均已就位');
      return { algorithm: name, meta: meta, frames: frames };

      function quickSort(lo, hi) {
        if (lo > hi) return;
        if (lo === hi) {
          sorted.add(lo);
          emit([], [], lo, 1, '区间只剩 a[' + lo + ']，已经就位');
          return;
        }
        const pivotValue = a[hi];
        let i = lo;
        emit([], [], hi, 2, '区间 [' + lo + ', ' + hi + ']：选基准 pivot = ' + pivotValue);
        for (let j = lo; j < hi; j++) {
          comparisons++;
          emit([j, hi], [], hi, 4, '比较 a[' + j + ']=' + a[j] + ' 与基准 ' + pivotValue);
          if (a[j] <= pivotValue) {
            if (i !== j) {
              const t = a[i];
              a[i] = a[j];
              a[j] = t;
              moves++;
              emit([], [i, j], hi, 4, 'a[' + j + ']≤基准，交换到左区下标 ' + i);
            }
            i++;
          }
        }
        const t = a[i];
        a[i] = a[hi];
        a[hi] = t;
        if (i !== hi) moves++;
        sorted.add(i);
        emit([], [], i, 5, '基准 ' + pivotValue + ' 归位到下标 ' + i + '，左侧≤基准，右侧>基准');
        emit([], [], null, 6, '递归处理左区间 [' + lo + ', ' + (i - 1) + '] 与右区间 [' + (i + 1) + ', ' + hi + ']');
        quickSort(lo, i - 1);
        quickSort(i + 1, hi);
      }
    }

    if (name === 'merge') {
      emit([], [], null, 0, '开始二分，将数组拆成更小的有序区间');
      mergeSort(0, n - 1);
      markAllSorted();
      emit([], [], null, meta.lines.length - 1, '排序完成：所有元素均已就位');
      return { algorithm: name, meta: meta, frames: frames };

      function mergeSort(lo, hi) {
        if (lo >= hi) return;
        const mid = Math.floor((lo + hi) / 2);
        mergeSort(lo, mid);
        mergeSort(mid + 1, hi);
        merge(lo, mid, hi);
      }

      function merge(lo, mid, hi) {
        const temp = [];
        let i = lo;
        let j = mid + 1;
        emit([], [], null, 4, '合并有序区间 [' + lo + ', ' + mid + '] 与 [' + (mid + 1) + ', ' + hi + ']');
        while (i <= mid && j <= hi) {
          comparisons++;
          emit([i, j], [], null, 4, '比较左右两段的当前元素：a[' + i + ']=' + a[i] + ' 与 a[' + j + ']=' + a[j]);
          if (a[i] <= a[j]) {
            temp.push(a[i]);
            i++;
          } else {
            temp.push(a[j]);
            j++;
          }
        }
        while (i <= mid) temp.push(a[i++]);
        while (j <= hi) temp.push(a[j++]);
        // Copy the merged run back atomically: every displayed frame then
        // remains a permutation of the original input, even mid-merge.
        const touched = [];
        for (let t = lo; t <= hi; t++) {
          a[t] = temp[t - lo];
          touched.push(t);
          moves++;
        }
        emit([], touched, null, 5, '将合并后的 ' + touched.length + ' 个元素写回 a[' + lo + '..' + hi + ']');
        emit([], [], null, 4, '区间 [' + lo + ', ' + hi + '] 已合并为有序段');
      }
    }

    throw new Error('算法 ' + name + ' 尚未实现');
  }

  function traceJosephus(n, initialM, passwords) {
    if (!Number.isInteger(n) || n < 1) throw new Error('人数 n 必须是正整数');
    if (!Number.isSafeInteger(initialM) || initialM < 1) throw new Error('初始报数值 m 必须是正整数');
    if (!Array.isArray(passwords) || passwords.length !== n) throw new Error('密码个数必须与人数一致');
    if (!passwords.every((v) => Number.isSafeInteger(v) && v >= 1)) throw new Error('每个人的密码都必须是正整数');

    const alive = new Array(n).fill(true);
    const frames = [];
    const order = [];
    let round = 1;
    let report = initialM;
    let current = 0;
    let eliminated = null;

    function emit(phase, note, nextReport) {
      frames.push({
        alive: alive.slice(),
        current: current,
        eliminated: eliminated,
        report: report,
        nextReport: nextReport === undefined ? null : nextReport,
        round: round,
        order: order.slice(),
        remaining: alive.filter(Boolean).length,
        phase: phase,
        note: note
      });
    }

    function nextAlive(from) {
      let k = from;
      for (let t = 0; t < n; t++) {
        k = (k + 1) % n;
        if (alive[k]) return k;
      }
      return -1;
    }

    let moves = (report - 1) % n;
    emit('start', '从编号 1 开始报数。本轮 m=' + report + '，对 ' + n + ' 取模后需前进 ' + moves + ' 步。');

    while (order.length < n) {
      const len = alive.filter(Boolean).length;
      moves = (report - 1) % len;
      for (let s = 1; s <= moves; s++) {
        current = nextAlive(current);
        emit('move', '沿 next 指针前进 ' + s + ' / ' + moves + ' 步，当前是编号 ' + (current + 1) + '。');
      }

      eliminated = current;
      const id = eliminated + 1;
      const pwd = passwords[eliminated];
      alive[eliminated] = false;
      order.push(id);
      const remaining = n - order.length;
      const oldReport = report;
      current = null;
      emit('eliminate', '编号 ' + id + ' 报到 ' + oldReport + '，出列；他的密码是 ' + pwd + '。', pwd);
      if (remaining === 0) {
        current = null;
        eliminated = null;
        emit('done', '最后一人已出列，全部过程结束。', pwd);
        break;
      }
      current = nextAlive(eliminated);
      eliminated = null;
      report = pwd;
      round++;
      emit('start', '编号 ' + (current + 1) + ' 成为新的起点，报数值更新为 ' + report + '，重新从 1 开始报数。');
    }

    return { frames: frames, order: order };
  }

  return { ALGORITHMS: ALGORITHMS, traceSort: traceSort, traceJosephus: traceJosephus };
});
