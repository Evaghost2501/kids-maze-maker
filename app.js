(function () {
  'use strict';
  const { SHAPES, STYLES, LEVELS, generate, drawn, wallLines, pathPoints, cellPoint, place, verify, mulberry32 } = MazeCore;

  const STORIES = [
    { id: 'rabbit', from: '🐰', to: '🥕', goal: '토끼가 당근을 찾을 수 있게' },
    { id: 'mouse', from: '🐭', to: '🧀', goal: '생쥐가 치즈를 찾을 수 있게' },
    { id: 'bee', from: '🐝', to: '🌻', goal: '꿀벌이 꽃을 찾아갈 수 있게' },
    { id: 'rocket', from: '🚀', to: '🌙', goal: '로켓이 달나라에 도착하게' },
    { id: 'dog', from: '🐶', to: '🦴', goal: '강아지가 뼈다귀를 찾을 수 있게' },
    { id: 'monkey', from: '🐵', to: '🍌', goal: '원숭이가 바나나를 찾을 수 있게' },
    { id: 'ship', from: '⛵', to: '🏝️', goal: '배가 보물섬에 도착하게' },
    { id: 'penguin', from: '🐧', to: '🐟', goal: '펭귄이 물고기를 찾을 수 있게' },
    { id: 'dino', from: '🦖', to: '🥚', goal: '공룡이 알을 찾을 수 있게' },
    { id: 'car', from: '🚗', to: '🏠', goal: '자동차가 집에 돌아가게' },
    { id: 'princess', from: '👸', to: '🏰', goal: '공주님이 성에 돌아가게' },
    { id: 'squirrel', from: '🐿️', to: '🌰', goal: '다람쥐가 도토리를 찾을 수 있게' },
  ];

  const $ = (id) => document.getElementById(id);
  const esc = (t) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  // ---------- 아이 이름 ----------
  // "서하울" → 부를 때는 "하울아", 가리킬 때는 "하울이" (받침 유무에 따라 조사 선택)
  function kidName(raw) {
    const full = raw.trim().replace(/\s+/g, ' ').slice(0, 12);
    if (!full) return null;
    const hangul = /^[가-힣]+$/.test(full);
    const given = hangul && full.length >= 3 ? full.slice(1) : full;
    if (!hangul) return { full, given, call: given + ',', nick: given, letters: [] };
    const batchim = (given.charCodeAt(given.length - 1) - 0xac00) % 28 !== 0;
    return {
      full, given,
      call: given + (batchim ? '아,' : '야,'),
      nick: given + (batchim ? '이' : ''),
      letters: Array.from(given),
    };
  }
  const titleOf = (story, kid) => (kid ? `${kid.call} ${story.goal} 도와줘!` : `${story.goal} 도와주세요!`);
  // 정답 길 위에 이름 글자를 순서대로 놓을 칸 (출발·도착과 겹치지 않게 고르게 배치)
  function letterCells(m, kid) {
    const n = kid ? kid.letters.length : 0;
    if (!n || m.solution.length < (n + 1) * 3) return [];
    return kid.letters.map((ch, k) => ({ ch, cell: m.solution[Math.round(((k + 1) * (m.solution.length - 1)) / (n + 1))] }));
  }
  const state = { shape: 'random', seed: (Math.random() * 1e9) | 0 };

  // ---------- 컨트롤 ----------
  LEVELS.forEach((l, i) => $('level').add(new Option(l.name, l.id, i === 1, i === 1)));
  $('style').add(new Option('🎲 골고루 섞기', 'random'));
  STYLES.forEach((s) => $('style').add(new Option(`${s.icon} ${s.name}`, s.id)));
  $('story').add(new Option('🎲 골고루 섞기', 'random'));
  STORIES.forEach((s) => $('story').add(new Option(`${s.from} → ${s.to}`, s.id)));

  const chipData = [{ id: 'random', name: '골고루 섞기', icon: '🎲' }, ...SHAPES];
  chipData.forEach((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = s.icon;
    b.title = s.name;
    b.setAttribute('aria-label', s.name);
    b.setAttribute('aria-pressed', String(s.id === state.shape));
    b.addEventListener('click', () => {
      state.shape = s.id;
      [...$('shapes').children].forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      render();
    });
    $('shapes').appendChild(b);
  });

  // ---------- SVG 그리기 ----------
  const f = (n) => +n.toFixed(2);
  const lineD = (pts) => 'M' + pts.map((p) => f(p[0]) + ' ' + f(p[1])).join('L');
  const STAGE_W = 186, STAGE_H = 220; // mm, 한 장에서 미로가 쓸 수 있는 자리

  function mazeSVG(m, story, opts, kid) {
    const c = m.cell, E = m.markSize;
    const sw = Math.max(0.45, Math.min(1.3, c * 0.085));
    const lines = wallLines(m, drawn(m));
    const from = place(m, m.from), to = place(m, m.to);

    // 그림 전체가 들어가는 범위
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const grow = (x, y, r) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
    for (const line of lines) for (const p of line) grow(p[0], p[1], sw);
    grow(from[0], from[1], E / 2 + 0.5);
    grow(to[0], to[1], E / 2 + 0.5);
    const w = x1 - x0, h = y1 - y0;

    const mark = (p, emoji, fill) =>
      `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(E / 2)}" fill="${fill}"/>` +
      `<text x="${f(p[0])}" y="${f(p[1])}" font-size="${f(E * 0.7)}" text-anchor="middle" dominant-baseline="central">${emoji}</text>`;
    const sol = opts && opts.solution
      ? `<path d="${lineD(pathPoints(m))}" fill="none" stroke="#e8352b" stroke-width="${f(Math.max(0.9, c * 0.2))}" stroke-linecap="round" stroke-linejoin="round"/>`
      : '';
    const letters = letterCells(m, kid).map(({ ch, cell }) => {
      const [x, y] = cellPoint(m, cell);
      const fs = Math.max(2.6, c * (m.style === 'tri' ? 0.42 : 0.5));
      return `<text x="${f(x)}" y="${f(y)}" font-size="${f(fs)}" font-weight="700" fill="#2a6df4" text-anchor="middle" dominant-baseline="central">${esc(ch)}</text>`;
    }).join('');

    const k = Math.min(1, STAGE_W / w, STAGE_H / h);
    const size = opts && opts.fixed ? `width="${f(w * k)}mm" height="${f(h * k)}mm"` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(h)}" role="img" aria-label="미로">` +
      sol + letters + mark(from, story.from, '#d9f2d0') + mark(to, story.to, '#ffe9a6') +
      `<path d="${lines.map(lineD).join('')}" fill="none" stroke="#111" stroke-width="${f(sw)}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  // ---------- 페이지 만들기 ----------
  function build() {
    const level = LEVELS.find((l) => l.id === $('level').value);
    const count = Math.max(1, Math.min(20, parseInt($('count').value, 10) || 1));
    const rnd = mulberry32(state.seed);
    const shuffled = (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = (rnd() * (i + 1)) | 0;
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const shapeBag = shuffled(SHAPES), storyBag = shuffled(STORIES), styleBag = shuffled(STYLES);
    const items = [];
    for (let i = 0; i < count; i++) {
      const style = $('style').value === 'random' ? styleBag[i % styleBag.length] : STYLES.find((s) => s.id === $('style').value);
      // 원형 길은 언제나 동그라미 모양
      const shape = style.id === 'polar' ? SHAPES.find((s) => s.id === 'circle')
        : state.shape === 'random' ? shapeBag[i % shapeBag.length] : SHAPES.find((s) => s.id === state.shape);
      const story = $('story').value === 'random' ? storyBag[i % storyBag.length] : STORIES.find((s) => s.id === $('story').value);
      // 검증에 실패하면 (이론상 없지만) 다른 시드로 다시 만든다
      let maze, check, seed = (state.seed + i * 104729) >>> 0;
      for (let tries = 0; tries < 20; tries++, seed = (seed + 1) >>> 0) {
        maze = generate({ shape: shape.id, style: style.id, cell: level.cell, mix: level.mix, seed });
        check = verify(maze);
        if (check.ok) break;
      }
      items.push({ maze, check, shape, style, story, level });
    }
    return items;
  }

  function render() {
    const items = build();
    const kid = kidName($('kid').value);
    try { localStorage.setItem('maze-kid', $('kid').value); } catch (e) { /* 저장 불가 환경은 무시 */ }
    const html = items.map((it, i) => `
      <section class="page">
        <header>
          <h2>${esc(titleOf(it.story, kid))}</h2>
          <div class="names"><div class="tip">${
            letterCells(it.maze, kid).length ? `가는 길에 ${kid.letters.map((ch) => `<b>${esc(ch)}</b>`).join(' → ')} 글자를 차례로 만나면 맞는 길!` : ''}</div><div>이름 <span>${kid ? esc(kid.full) : '&nbsp;'}</span></div><div>날짜 <span>&nbsp;</span></div></div>
        </header>
        <div class="stage">${mazeSVG(it.maze, it.story, { fixed: true }, kid)}</div>
        <footer>
          <div class="legend">입구 ${it.story.from} &nbsp;➜&nbsp; 출구 ${it.story.to}</div>
          <div>${kid ? esc(kid.nick) + '의 미로 ' : ''}${i + 1}번 · ${it.shape.name} · ${it.style.short} · ${it.level.name.split(' (')[0]} · No.${it.maze.seed}</div>
        </footer>
      </section>`);

    if ($('answers').checked) {
      for (let p = 0; p < items.length; p += 4) {
        html.push(`
          <section class="page answers">
            <header><h2>${kid ? esc(kid.nick) + '의 미로 ' : ''}정답</h2></header>
            <div class="answer-grid">
              ${items.slice(p, p + 4).map((it, k) => `<figure><figcaption>${p + k + 1}번 · ${it.check.steps}칸</figcaption>${mazeSVG(it.maze, it.story, { solution: true }, kid)}</figure>`).join('')}
            </div>
          </section>`);
      }
    }
    $('pages').innerHTML = html.join('');

    const bad = items.filter((it) => !it.check.ok);
    $('status').className = 'status' + (bad.length ? ' bad' : '');
    $('status').textContent = bad.length
      ? `⚠️ ${bad.length}개 미로가 검증에 실패했어요. 새로 만들어 주세요.`
      : `✔ 미로 ${items.length}개 모두 입구에서 출구까지 풀 수 있음을 확인했어요 (길은 하나뿐).`;
    fit();
  }

  // 화면 미리보기를 창 너비에 맞춘다 (인쇄에는 영향 없음)
  function fit() {
    const avail = $('pages').clientWidth - 48;
    const pagePx = (210 / 25.4) * 96;
    $('pages').style.setProperty('--zoom', Math.min(1, Math.max(0.3, avail / pagePx)).toFixed(3));
  }

  $('regen').addEventListener('click', () => { state.seed = (Math.random() * 1e9) | 0; render(); });
  $('print').addEventListener('click', () => window.print());
  ['level', 'style', 'story', 'count', 'answers'].forEach((id) => $(id).addEventListener('change', render));
  try { $('kid').value = localStorage.getItem('maze-kid') || ''; } catch (e) { /* 무시 */ }
  $('kid').addEventListener('input', render);
  window.addEventListener('resize', fit);

  render();
})();
