(function () {
  'use strict';
  const { SHAPES, LEVELS, generate, walls, verify, mulberry32 } = MazeCore;

  const STORIES = [
    { id: 'rabbit', from: '🐰', to: '🥕', text: '토끼가 당근을 찾을 수 있게 도와주세요!' },
    { id: 'mouse', from: '🐭', to: '🧀', text: '생쥐가 치즈를 찾을 수 있게 도와주세요!' },
    { id: 'bee', from: '🐝', to: '🌻', text: '꿀벌이 꽃을 찾아갈 수 있게 도와주세요!' },
    { id: 'rocket', from: '🚀', to: '🌙', text: '로켓이 달나라에 도착하게 도와주세요!' },
    { id: 'dog', from: '🐶', to: '🦴', text: '강아지가 뼈다귀를 찾을 수 있게 도와주세요!' },
    { id: 'monkey', from: '🐵', to: '🍌', text: '원숭이가 바나나를 찾을 수 있게 도와주세요!' },
    { id: 'ship', from: '⛵', to: '🏝️', text: '배가 보물섬에 도착하게 도와주세요!' },
    { id: 'penguin', from: '🐧', to: '🐟', text: '펭귄이 물고기를 찾을 수 있게 도와주세요!' },
    { id: 'dino', from: '🦖', to: '🥚', text: '공룡이 알을 찾을 수 있게 도와주세요!' },
    { id: 'car', from: '🚗', to: '🏠', text: '자동차가 집에 돌아가게 도와주세요!' },
    { id: 'princess', from: '👸', to: '🏰', text: '공주님이 성에 돌아가게 도와주세요!' },
    { id: 'squirrel', from: '🐿️', to: '🌰', text: '다람쥐가 도토리를 찾을 수 있게 도와주세요!' },
  ];

  const $ = (id) => document.getElementById(id);
  const state = { shape: 'random', seed: (Math.random() * 1e9) | 0 };

  // ---------- 컨트롤 ----------
  LEVELS.forEach((l, i) => $('level').add(new Option(l.name, l.id, i === 1, i === 1)));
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

  function mazeSVG(m, story, opts) {
    const c = m.cell;
    const sw = Math.max(0.7, Math.min(1.3, c * 0.085));
    const pad = sw;
    const w = m.cols * c, h = m.rows * c;
    const d = walls(m).map(([x1, y1, x2, y2]) => `M${f(x1 * c)} ${f(y1 * c)}L${f(x2 * c)} ${f(y2 * c)}`).join('');
    const center = (i) => [f(((i % m.cols) + 0.5) * c), f((((i / m.cols) | 0) + 0.5) * c)];
    const mark = (i, emoji, fill) => {
      const [x, y] = center(i);
      return `<circle cx="${x}" cy="${y}" r="${f(c * 0.42)}" fill="${fill}"/>` +
        `<text x="${x}" y="${y}" font-size="${f(c * 0.62)}" text-anchor="middle" dominant-baseline="central">${emoji}</text>`;
    };
    let sol = '';
    if (opts && opts.solution) {
      const pts = m.solution.map((i) => center(i).join(' ')).join('L');
      sol = `<path d="M${pts}" fill="none" stroke="#e8352b" stroke-width="${f(c * 0.22)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    const size = opts && opts.fixed ? `width="${f(w + pad * 2)}mm" height="${f(h + pad * 2)}mm"` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="${f(-pad)} ${f(-pad)} ${f(w + pad * 2)} ${f(h + pad * 2)}" role="img" aria-label="미로">` +
      sol + mark(m.start, story.from, '#d9f2d0') + mark(m.end, story.to, '#ffe9a6') +
      `<path d="${d}" fill="none" stroke="#111" stroke-width="${f(sw)}" stroke-linecap="round"/></svg>`;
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
    const shapeBag = shuffled(SHAPES), storyBag = shuffled(STORIES);
    const items = [];
    for (let i = 0; i < count; i++) {
      const shape = state.shape === 'random' ? shapeBag[i % shapeBag.length] : SHAPES.find((s) => s.id === state.shape);
      const story = $('story').value === 'random' ? storyBag[i % storyBag.length] : STORIES.find((s) => s.id === $('story').value);
      // 검증에 실패하면 (이론상 없지만) 다른 시드로 다시 만든다
      let maze, check, seed = (state.seed + i * 104729) >>> 0;
      for (let tries = 0; tries < 20; tries++, seed = (seed + 1) >>> 0) {
        maze = generate({ shape: shape.id, cell: level.cell, seed });
        check = verify(maze);
        if (check.ok) break;
      }
      items.push({ maze, check, shape, story, level });
    }
    return items;
  }

  function render() {
    const items = build();
    const html = items.map((it, i) => `
      <section class="page">
        <header>
          <h2>${it.story.text}</h2>
          <div class="names"><div>이름 <span>&nbsp;</span></div><div>날짜 <span>&nbsp;</span></div></div>
        </header>
        <div class="stage">${mazeSVG(it.maze, it.story, { fixed: true })}</div>
        <footer>
          <div class="legend">출발 ${it.story.from} &nbsp;➜&nbsp; 도착 ${it.story.to}</div>
          <div>${i + 1}번 · ${it.shape.name} · ${it.level.name.split(' ')[0]} · No.${it.maze.seed}</div>
        </footer>
      </section>`);

    if ($('answers').checked) {
      for (let p = 0; p < items.length; p += 4) {
        html.push(`
          <section class="page answers">
            <header><h2>정답</h2></header>
            <div class="answer-grid">
              ${items.slice(p, p + 4).map((it, k) => `<figure><figcaption>${p + k + 1}번 · ${it.check.steps}칸</figcaption>${mazeSVG(it.maze, it.story, { solution: true })}</figure>`).join('')}
            </div>
          </section>`);
      }
    }
    $('pages').innerHTML = html.join('');

    const bad = items.filter((it) => !it.check.ok);
    $('status').className = 'status' + (bad.length ? ' bad' : '');
    $('status').textContent = bad.length
      ? `⚠️ ${bad.length}개 미로가 검증에 실패했어요. 새로 만들어 주세요.`
      : `✔ 미로 ${items.length}개 모두 풀 수 있음을 확인했어요 (길은 하나뿐).`;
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
  ['level', 'story', 'count', 'answers'].forEach((id) => $(id).addEventListener('change', render));
  window.addEventListener('resize', fit);

  render();
})();
