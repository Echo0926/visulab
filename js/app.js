/*
 * VisuLab UI controller
 * Handles rendering, playback state machines and user interaction.
 */
(function () {
  'use strict';

  const { ALGORITHMS, traceSort, traceJosephus } = window.AlgoCore;
  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  const ICONS = {
    play: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M5.4 3.5v13l10.4-6.5L5.4 3.5Z"/></svg>',
    pause: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><rect x="4.3" y="3.3" width="4.2" height="13.4" rx="1.2"/><rect x="11.5" y="3.3" width="4.2" height="13.4" rx="1.2"/></svg>'
  };
  const SORT_DELAYS = [680, 520, 400, 300, 225, 165, 118, 84, 56, 34];
  const JOSEPHUS_DELAYS = [760, 590, 450, 335, 250, 185, 135, 96, 66, 40];
  const SPEED_WORDS = ['很慢', '慢速', '较慢', '偏慢', '适中', '标准', '稍快', '快速', '很快', '极速'];
  const PASSWORD_PATTERN = [3, 1, 7, 2, 4, 8, 4, 5, 2, 6, 1, 9, 3, 8, 5, 2];

  const state = {
    sort: {
      algorithm: 'bubble',
      size: 24,
      speed: 6,
      array: [],
      trace: null,
      cursor: 0,
      playing: false,
      timer: null
    },
    josephus: {
      n: 7,
      m: 20,
      passwords: [3, 1, 7, 2, 4, 8, 4],
      speed: 6,
      trace: null,
      cursor: 0,
      playing: false,
      timer: null
    }
  };

  /* ============================ Shared helpers ============================ */

  function updateRangeFill(input) {
    const min = Number(input.min) || 0;
    const max = Number(input.max) || 100;
    const value = Number(input.value);
    const percent = ((value - min) / (max - min)) * 100;
    input.style.setProperty('--fill', percent + '%');
  }

  function randomArray(size) {
    return Array.from({ length: size }, () => 12 + Math.floor(Math.random() * 89));
  }

  /* ============================ Sorting module ============================ */

  const sortEls = {
    algoList: $('#algo-list'),
    bars: $('#bars'),
    pseudocode: $('#pseudocode'),
    name: $('#sort-name'),
    en: $('#sort-en'),
    family: $('#sort-family'),
    time: $('#sort-time'),
    idea: $('#sort-idea'),
    best: $('#cx-best'),
    worst: $('#cx-worst'),
    space: $('#cx-space'),
    stable: $('#cx-stable'),
    comparisons: $('#metric-comparisons'),
    moves: $('#metric-moves'),
    step: $('#metric-step'),
    note: $('#sort-note-text'),
    size: $('#sort-size'),
    sizeValue: $('#sort-size-value'),
    speed: $('#sort-speed'),
    speedValue: $('#sort-speed-value'),
    random: $('#sort-random'),
    stepBtn: $('#sort-step'),
    play: $('#sort-play'),
    playIcon: $('#sort-play-icon'),
    playLabel: $('#sort-play-label'),
    reset: $('#sort-reset')
  };

  function buildAlgorithmList() {
    sortEls.algoList.innerHTML = Object.keys(ALGORITHMS).map((key, i) => {
      const item = ALGORITHMS[key];
      return '<button class="algo-btn" type="button" role="option" aria-selected="false" data-alg="' + key + '">' +
        '<span class="algo-index">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span class="algo-copy"><strong>' + item.name + '</strong><small>' + item.en + ' · ' + item.time + '</small></span>' +
        '<span class="algo-mark"></span></button>';
    }).join('');
    $$('.algo-btn', sortEls.algoList).forEach((button) => {
      button.addEventListener('click', () => selectAlgorithm(button.dataset.alg));
    });
  }

  function updateAlgorithmSelection() {
    $$('.algo-btn', sortEls.algoList).forEach((button) => {
      const selected = button.dataset.alg === state.sort.algorithm;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-selected', selected ? 'true' : 'false');
    });
  }

  function renderAlgorithmMeta() {
    const meta = ALGORITHMS[state.sort.algorithm];
    sortEls.name.textContent = meta.name;
    sortEls.en.textContent = meta.en;
    sortEls.family.textContent = meta.family;
    sortEls.time.textContent = '平均 ' + meta.time;
    sortEls.idea.textContent = meta.idea;
    sortEls.best.textContent = meta.best;
    sortEls.worst.textContent = meta.worst;
    sortEls.space.textContent = meta.space;
    sortEls.stable.textContent = meta.stable ? '稳定' : '不稳定';
    sortEls.stable.classList.toggle('good', meta.stable);
    sortEls.stable.classList.toggle('warn', !meta.stable);

    sortEls.pseudocode.replaceChildren();
    meta.lines.forEach((line, i) => {
      const row = document.createElement('div');
      row.className = 'code-line';
      row.dataset.line = String(i);
      const number = document.createElement('span');
      number.className = 'ln';
      number.textContent = String(i + 1).padStart(2, '0');
      const code = document.createElement('code');
      code.textContent = line;
      row.append(number, code);
      sortEls.pseudocode.appendChild(row);
    });
  }

  function buildSortBars() {
    const n = state.sort.array.length;
    sortEls.bars.replaceChildren();
    sortEls.bars.classList.toggle('is-compact', n > 24);
    sortEls.bars.classList.toggle('is-sparse', n <= 12);
    sortEls.bars.style.gap = n > 34 ? '2px' : n > 26 ? '3px' : n <= 12 ? '10px' : n <= 18 ? '7px' : '5px';
    for (let i = 0; i < n; i++) {
      const bar = document.createElement('div');
      bar.className = 'bar';
      const label = document.createElement('span');
      label.className = 'bar-label';
      bar.appendChild(label);
      sortEls.bars.appendChild(bar);
    }
  }

  function updateSortPlayButton() {
    const s = state.sort;
    const last = s.trace.frames.length - 1;
    sortEls.play.classList.toggle('is-playing', s.playing);
    sortEls.playIcon.innerHTML = s.playing ? ICONS.pause : ICONS.play;
    sortEls.playLabel.textContent = s.playing ? '暂停' : (s.cursor >= last ? '重新播放' : '自动播放');
    sortEls.play.setAttribute('aria-label', s.playing ? '暂停排序演示' : '自动播放排序演示');
  }

  function renderSort() {
    const s = state.sort;
    const frame = s.trace.frames[s.cursor];
    const max = Math.max.apply(null, s.trace.frames[0].array);
    const compare = new Set(frame.compare);
    const swap = new Set(frame.swap);
    const sorted = new Set(frame.sorted);
    const bars = sortEls.bars.children;

    for (let i = 0; i < bars.length; i++) {
      const bar = bars[i];
      const value = frame.array[i];
      bar.style.height = Math.max(7, (value / max) * 100) + '%';
      const label = bar.firstElementChild;
      label.textContent = String(value);
      let cls = 'bar';
      if (sorted.has(i)) cls += ' is-sorted';
      if (compare.has(i)) cls += ' is-compare';
      if (swap.has(i)) cls += ' is-swap';
      if (frame.pivot === i) cls += ' is-pivot';
      bar.className = cls;
    }

    sortEls.comparisons.textContent = String(frame.comparisons);
    sortEls.moves.textContent = String(frame.moves);
    sortEls.step.innerHTML = s.cursor + '<small>/' + (s.trace.frames.length - 1) + '</small>';
    sortEls.note.textContent = frame.note;
    $$('.code-line', sortEls.pseudocode).forEach((row) => {
      row.classList.toggle('is-active', Number(row.dataset.line) === frame.line);
    });
    updateSortPlayButton();
  }

  function pauseSort() {
    const s = state.sort;
    if (s.timer) window.clearTimeout(s.timer);
    s.timer = null;
    s.playing = false;
  }

  function resetSortTrace() {
    const s = state.sort;
    s.trace = traceSort(s.algorithm, s.array);
    s.cursor = 0;
    buildSortBars();
    renderSort();
  }

  function selectAlgorithm(name) {
    if (!ALGORITHMS[name] || name === state.sort.algorithm) return;
    pauseSort();
    state.sort.algorithm = name;
    updateAlgorithmSelection();
    renderAlgorithmMeta();
    resetSortTrace();
  }

  function newSortData() {
    pauseSort();
    state.sort.array = randomArray(state.sort.size);
    resetSortTrace();
  }

  function resetSort() {
    pauseSort();
    resetSortTrace();
  }

  function stepSort() {
    const s = state.sort;
    pauseSort();
    if (s.cursor < s.trace.frames.length - 1) s.cursor++;
    renderSort();
  }

  function tickSort() {
    const s = state.sort;
    if (!s.playing) return;
    if (s.cursor >= s.trace.frames.length - 1) {
      pauseSort();
      renderSort();
      return;
    }
    s.cursor++;
    renderSort();
    if (s.cursor >= s.trace.frames.length - 1) {
      pauseSort();
      updateSortPlayButton();
      return;
    }
    s.timer = window.setTimeout(tickSort, SORT_DELAYS[s.speed - 1]);
  }

  function toggleSortPlay() {
    const s = state.sort;
    if (s.playing) {
      pauseSort();
      updateSortPlayButton();
      return;
    }
    if (s.cursor >= s.trace.frames.length - 1) {
      s.cursor = 0;
      renderSort();
    }
    s.playing = true;
    updateSortPlayButton();
    s.timer = window.setTimeout(tickSort, SORT_DELAYS[s.speed - 1]);
  }

  function initSort() {
    buildAlgorithmList();
    updateAlgorithmSelection();
    renderAlgorithmMeta();
    state.sort.array = randomArray(state.sort.size);
    updateRangeFill(sortEls.speed);
    updateRangeFill(sortEls.size);
    resetSortTrace();

    sortEls.play.addEventListener('click', toggleSortPlay);
    sortEls.stepBtn.addEventListener('click', stepSort);
    sortEls.reset.addEventListener('click', resetSort);
    sortEls.random.addEventListener('click', newSortData);

    sortEls.size.addEventListener('input', () => {
      state.sort.size = Number(sortEls.size.value);
      sortEls.sizeValue.textContent = String(state.sort.size);
      updateRangeFill(sortEls.size);
      newSortData();
    });
    sortEls.speed.addEventListener('input', () => {
      state.sort.speed = Number(sortEls.speed.value);
      sortEls.speedValue.textContent = SPEED_WORDS[state.sort.speed - 1];
      updateRangeFill(sortEls.speed);
    });
  }

  /* ============================ Josephus module =========================== */

  const jEls = {
    n: $('#j-n'),
    nValue: $('#j-n-value'),
    m: $('#j-m'),
    passwords: $('#j-passwords'),
    apply: $('#j-apply'),
    random: $('#j-random'),
    svg: $('#ring-svg'),
    status: $('.ring-status'),
    statusText: $('#j-status-text'),
    order: $('#j-order'),
    orderProgress: $('#j-order-progress'),
    note: $('#j-note'),
    round: $('#j-round'),
    report: $('#j-report'),
    remaining: $('#j-remaining'),
    count: $('#j-count'),
    log: $('#j-log'),
    step: $('#j-step'),
    play: $('#j-play'),
    playIcon: $('#j-play-icon'),
    playLabel: $('#j-play-label'),
    reset: $('#j-reset'),
    speed: $('#j-speed'),
    speedValue: $('#j-speed-value')
  };

  function parsePasswordList(text) {
    const trimmed = String(text).trim();
    if (!trimmed) return [];
    const tokens = trimmed.split(/[\s,，、;；]+/).filter(Boolean);
    if (tokens.some((token) => !/^\d+$/.test(token))) return null;
    return tokens.map((token) => Number(token));
  }

  function resizePasswords(list, n) {
    const source = Array.isArray(list) ? list : [];
    const result = [];
    for (let i = 0; i < n; i++) {
      const candidate = source[i];
      if (Number.isInteger(candidate) && candidate >= 1 && candidate <= 999) {
        result.push(candidate);
      } else {
        result.push(PASSWORD_PATTERN[i] || ((i * 5) % 9) + 1);
      }
    }
    return result;
  }

  function clearJosephusErrors() {
    jEls.m.classList.remove('is-invalid');
    jEls.passwords.classList.remove('is-invalid');
    jEls.m.removeAttribute('aria-invalid');
    jEls.passwords.removeAttribute('aria-invalid');
  }

  function updateJPlayButton() {
    const j = state.josephus;
    const last = j.trace.frames.length - 1;
    jEls.play.classList.toggle('is-playing', j.playing);
    jEls.playIcon.innerHTML = j.playing ? ICONS.pause : ICONS.play;
    jEls.playLabel.textContent = j.playing ? '暂停' : (j.cursor >= last ? '重新播放' : '自动播放');
    jEls.play.setAttribute('aria-label', j.playing ? '暂停约瑟夫环演示' : '自动播放约瑟夫环演示');
  }

  function renderRing(frame) {
    const n = state.josephus.n;
    const cx = 320;
    const cy = 238;
    const orbit = 172;
    const radius = n <= 9 ? 31 : n <= 12 ? 28 : 25;
    const nodes = [];
    for (let i = 0; i < n; i++) {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      const x = cx + orbit * Math.cos(angle);
      const y = cy + orbit * Math.sin(angle);
      let cls = 'ring-node';
      if (!frame.alive[i]) cls += ' is-out';
      if (frame.current === i) cls += ' is-current';
      if (frame.eliminated === i) cls += ' is-eliminating';
      const idY = radius >= 28 ? -1 : -1;
      const pwdY = radius >= 31 ? 15 : radius >= 28 ? 14 : 12;
      nodes.push(
        '<g class="' + cls + '" transform="translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')">' +
          '<circle class="node-halo" r="' + (radius + 3) + '"></circle>' +
          '<circle class="node-circle" r="' + radius + '"></circle>' +
          '<text class="node-id" y="' + idY + '" style="font-size:' + (radius >= 28 ? 19 : 17) + 'px">' + (i + 1) + '</text>' +
          '<text class="node-pwd" y="' + pwdY + '">密码 ' + state.josephus.passwords[i] + '</text>' +
        '</g>'
      );
    }

    let beacon = '';
    if (frame.current !== null) {
      const angle = -Math.PI / 2 + (frame.current * 2 * Math.PI) / n;
      const reach = orbit + radius + 14;
      beacon = '<circle class="node-beacon" cx="' + (cx + reach * Math.cos(angle)).toFixed(2) + '" cy="' + (cy + reach * Math.sin(angle)).toFixed(2) + '" r="3.4"></circle>';
    }

    let kicker = '';
    let main = '';
    let sub = '';
    let mainClass = 'ring-center-main';
    if (frame.phase === 'start') {
      kicker = 'ROUND ' + String(frame.round).padStart(2, '0');
      main = 'm = ' + frame.report;
      mainClass += ' is-mono';
      sub = '从编号 ' + (frame.current + 1) + ' 开始';
    } else if (frame.phase === 'move') {
      kicker = 'COUNTING / 前进中';
      main = '编号 ' + (frame.current + 1);
      mainClass += ' is-amber';
      sub = '沿 next 指针移动 · 本轮 m = ' + frame.report;
    } else if (frame.phase === 'eliminate') {
      kicker = 'ELIMINATED / 出列';
      main = '编号 ' + (frame.eliminated + 1);
      mainClass += ' is-rose';
      sub = '密码 ' + frame.nextReport + ' 成为新 m';
    } else {
      kicker = 'COMPLETED';
      main = '全部出列';
      mainClass += ' is-green';
      sub = '共 ' + frame.order.length + ' 人 · 过程结束';
    }

    jEls.svg.innerHTML =
      '<circle class="ring-orbit" cx="320" cy="238" r="172"></circle>' +
      '<circle class="ring-orbit orbit-spin" cx="320" cy="238" r="215"></circle>' +
      '<circle class="ring-orbit-inner" cx="320" cy="238" r="128"></circle>' +
      nodes.join('') +
      beacon +
      '<text class="ring-center-kicker" x="320" y="208">' + kicker + '</text>' +
      '<text class="' + mainClass + '" x="320" y="243">' + main + '</text>' +
      '<text class="ring-center-sub" x="320" y="266">' + sub + '</text>';
    jEls.svg.setAttribute('aria-label', '约瑟夫环，当前第 ' + frame.round + ' 轮，报数值 ' + frame.report + '，剩余 ' + frame.remaining + ' 人');
  }

  function renderJosephus() {
    const j = state.josephus;
    const frames = j.trace.frames;
    const frame = frames[j.cursor];
    renderRing(frame);

    jEls.note.textContent = frame.note;
    jEls.round.textContent = String(frame.round);
    jEls.report.textContent = String(frame.report);
    jEls.remaining.textContent = String(frame.remaining);
    jEls.count.textContent = String(frame.order.length);

    const orderHtml = [];
    for (let i = 0; i < state.josephus.n; i++) {
      const filled = i < frame.order.length;
      const latest = filled && frame.phase === 'eliminate' && i === frame.order.length - 1;
      orderHtml.push('<span class="order-chip' + (filled ? ' is-filled' : '') + (latest ? ' is-latest' : '') + '">' + (filled ? frame.order[i] : '·') + '</span>');
    }
    jEls.order.innerHTML = orderHtml.join('');
    jEls.orderProgress.textContent = frame.order.length + ' / ' + state.josephus.n + ' 已出列';

    const entries = frames.slice(0, j.cursor + 1).filter((item) => item.phase === 'eliminate');
    if (!entries.length) {
      jEls.log.innerHTML = '<div class="log-empty">播放或单步后，这里会记录每一轮出列信息。</div>';
    } else {
      jEls.log.innerHTML = entries.map((item) =>
        '<div class="log-item">' +
          '<span class="log-round">#' + String(item.round).padStart(2, '0') + '</span>' +
          '<span class="log-person"><b>编号 ' + (item.eliminated + 1) + '</b> 出列</span>' +
          '<span class="log-new"><small>密码 ' + item.nextReport + ' → 新 m</small> ' + item.nextReport + '</span>' +
        '</div>'
      ).join('');
      jEls.log.scrollTop = jEls.log.scrollHeight;
    }

    jEls.status.classList.remove('is-busy', 'is-done');
    if (frame.phase === 'done') {
      jEls.status.classList.add('is-done');
      jEls.statusText.textContent = '模拟完成';
    } else if (frame.phase === 'eliminate') {
      jEls.status.classList.add('is-busy');
      jEls.statusText.textContent = '编号 ' + (frame.eliminated + 1) + ' 出列';
    } else if (frame.phase === 'move') {
      jEls.status.classList.add('is-busy');
      jEls.statusText.textContent = '沿 next 指针前进';
    } else if (j.cursor === 0) {
      jEls.statusText.textContent = '准备就绪';
    } else {
      jEls.statusText.textContent = '开始新一轮';
    }
    updateJPlayButton();
  }

  function pauseJosephus() {
    const j = state.josephus;
    if (j.timer) window.clearTimeout(j.timer);
    j.timer = null;
    j.playing = false;
  }

  function rebuildJosephus() {
    pauseJosephus();
    const j = state.josephus;
    j.trace = traceJosephus(j.n, j.m, j.passwords);
    j.cursor = 0;
    renderJosephus();
  }

  function applyJosephusParams() {
    const n = Number(jEls.n.value);
    const m = Number(jEls.m.value);
    const passwords = parsePasswordList(jEls.passwords.value);
    const validM = Number.isInteger(m) && m >= 1 && m <= 999;
    const validPwd = passwords !== null && passwords.length === n && passwords.every((v) => Number.isInteger(v) && v >= 1 && v <= 999);
    jEls.m.classList.toggle('is-invalid', !validM);
    jEls.passwords.classList.toggle('is-invalid', !validPwd);
    jEls.m.toggleAttribute('aria-invalid', !validM);
    jEls.passwords.toggleAttribute('aria-invalid', !validPwd);
    if (!validM || !validPwd) {
      jEls.note.textContent = !validM
        ? '初始报数值 m 需为 1～999 的整数，请修正后重新应用。'
        : '密码需为 ' + n + ' 个 1～999 的整数，并与人数一一对应。';
      pauseJosephus();
      updateJPlayButton();
      return;
    }
    const j = state.josephus;
    j.n = n;
    j.m = m;
    j.passwords = passwords;
    jEls.passwords.value = passwords.join(', ');
    jEls.nValue.textContent = String(n);
    rebuildJosephus();
  }

  function handleNChange() {
    const j = state.josephus;
    const n = Number(jEls.n.value);
    jEls.nValue.textContent = String(n);
    updateRangeFill(jEls.n);
    const parsed = parsePasswordList(jEls.passwords.value);
    let base;
    if (parsed && parsed.length === j.n) {
      base = parsed;
    } else {
      base = j.passwords;
    }
    const nextPasswords = resizePasswords(base, n);
    jEls.passwords.value = nextPasswords.join(', ');
    const m = Number(jEls.m.value);
    if (Number.isInteger(m) && m >= 1 && m <= 999) j.m = m;
    j.n = n;
    j.passwords = nextPasswords;
    clearJosephusErrors();
    rebuildJosephus();
  }

  function randomJosephus() {
    pauseJosephus();
    const n = 5 + Math.floor(Math.random() * 8);
    const m = 5 + Math.floor(Math.random() * 26);
    const passwords = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 9));
    jEls.n.value = String(n);
    jEls.nValue.textContent = String(n);
    jEls.m.value = String(m);
    jEls.passwords.value = passwords.join(', ');
    updateRangeFill(jEls.n);
    clearJosephusErrors();
    const j = state.josephus;
    j.n = n;
    j.m = m;
    j.passwords = passwords;
    rebuildJosephus();
  }

  function stepJosephus() {
    const j = state.josephus;
    pauseJosephus();
    if (j.cursor < j.trace.frames.length - 1) j.cursor++;
    renderJosephus();
  }

  function tickJosephus() {
    const j = state.josephus;
    if (!j.playing) return;
    if (j.cursor >= j.trace.frames.length - 1) {
      pauseJosephus();
      updateJPlayButton();
      return;
    }
    j.cursor++;
    renderJosephus();
    if (j.cursor >= j.trace.frames.length - 1) {
      pauseJosephus();
      updateJPlayButton();
      return;
    }
    j.timer = window.setTimeout(tickJosephus, JOSEPHUS_DELAYS[j.speed - 1]);
  }

  function toggleJosephusPlay() {
    const j = state.josephus;
    if (j.playing) {
      pauseJosephus();
      updateJPlayButton();
      return;
    }
    if (j.cursor >= j.trace.frames.length - 1) {
      j.cursor = 0;
      renderJosephus();
    }
    j.playing = true;
    updateJPlayButton();
    j.timer = window.setTimeout(tickJosephus, JOSEPHUS_DELAYS[j.speed - 1]);
  }

  function resetJosephus() {
    rebuildJosephus();
  }

  function initJosephus() {
    updateRangeFill(jEls.n);
    updateRangeFill(jEls.speed);
    rebuildJosephus();

    jEls.n.addEventListener('input', handleNChange);
    jEls.apply.addEventListener('click', applyJosephusParams);
    jEls.random.addEventListener('click', randomJosephus);
    jEls.step.addEventListener('click', stepJosephus);
    jEls.play.addEventListener('click', toggleJosephusPlay);
    jEls.reset.addEventListener('click', resetJosephus);
    jEls.m.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') applyJosephusParams();
    });
    jEls.m.addEventListener('change', () => {
      const m = Number(jEls.m.value);
      if (Number.isInteger(m) && m >= 1 && m <= 999 && m !== state.josephus.m) applyJosephusParams();
    });
    jEls.passwords.addEventListener('change', () => {
      const parsed = parsePasswordList(jEls.passwords.value);
      if (parsed && parsed.length === state.josephus.n) applyJosephusParams();
    });
    jEls.speed.addEventListener('input', () => {
      state.josephus.speed = Number(jEls.speed.value);
      jEls.speedValue.textContent = SPEED_WORDS[state.josephus.speed - 1];
      updateRangeFill(jEls.speed);
    });
  }

  /* ================================ Tabs ================================== */

  function switchView(view) {
    const target = view === 'josephus' ? 'josephus' : 'sorting';
    if (target !== 'josephus') pauseJosephus();
    if (target !== 'sorting') pauseSort();
    $$('.mode-tab').forEach((tab) => {
      const active = tab.dataset.view === target;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    $('#sorting-view').classList.toggle('is-active', target === 'sorting');
    $('#sorting-view').hidden = target !== 'sorting';
    $('#josephus-view').classList.toggle('is-active', target === 'josephus');
    $('#josephus-view').hidden = target !== 'josephus';
    if (target === 'sorting') updateSortPlayButton();
    if (target === 'josephus') updateJPlayButton();
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', target === 'josephus' ? '#josephus' : '#sorting');
    }
  }

  function initTabs() {
    $$('.mode-tab').forEach((tab) => tab.addEventListener('click', () => switchView(tab.dataset.view)));
    $$('.brand').forEach((brand) => brand.addEventListener('click', (event) => {
      event.preventDefault();
      switchView('sorting');
    }));
    if (window.location.hash === '#josephus') switchView('josephus');
  }

  /* ================================ Boot ================================== */

  initSort();
  initJosephus();
  initTabs();
})();
