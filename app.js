(function () {
  'use strict';
  const { SHAPES, STYLES, LEVELS, generate, drawn, wallLines, pathPoints, cellPoint, place, shapeLine, verify, mulberry32 } = MazeCore;
  const { FRAMES } = MazeDecor;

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
    { id: 'astronaut', from: '🧑‍🚀', to: '🪐', goal: '우주 비행사가 행성에 도착하게' },
    { id: 'alien', from: '👽', to: '🛸', goal: '외계인이 우주선을 찾을 수 있게' },
    { id: 'bronto', from: '🦕', to: '🌿', goal: '목이 긴 공룡이 나뭇잎을 찾을 수 있게' },
    { id: 'scientist', from: '🧑‍🔬', to: '🧪', goal: '과학자가 실험 도구를 찾을 수 있게' },
  ];

  // 모티브: 어떤 모양/꾸밈을 고를지 묶어 놓은 것
  const ALL_STYLES = STYLES.map((s) => s.id);
  const shapeItem = (s) => ({ name: s.name, shape: s.id, frame: null, styles: s.styles || ALL_STYLES });
  const frameItem = (f) => ({ name: f.name, shape: f.shape, frame: f, styles: f.styles });
  const byGroup = (g) => [...FRAMES.filter((f) => f.group === g).map(frameItem), ...SHAPES.filter((s) => s.group === g).map(shapeItem)];
  const basicShapes = SHAPES.filter((s) => s.group === 'basic');
  const pickShapes = (...ids) => ids.map((id) => shapeItem(SHAPES.find((s) => s.id === id)));
  const MOTIFS = [
    { id: 'basic', name: '🔷 기본 모양', items: basicShapes.map(shapeItem) },
    { id: 'dino', name: '🦕 공룡', items: byGroup('dino') },
    { id: 'space', name: '🪐 우주', items: [...byGroup('space'), ...pickShapes('star', 'rocket')] },
    { id: 'alpha', name: '🔤 알파벳', items: byGroup('alpha') },
    { id: 'science', name: '⚗️ 주기율표', items: byGroup('science') },
    { id: 'robot', name: '🤖 로봇', items: byGroup('robot') },
  ];

  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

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
  $('motif').add(new Option('🎲 전부 골고루 섞기', 'mix'));
  MOTIFS.forEach((g) => $('motif').add(new Option(g.name, g.id)));
  $('style').add(new Option('🎲 골고루 섞기', 'random'));
  STYLES.forEach((s) => $('style').add(new Option(`${s.icon} ${s.name}`, s.id)));
  $('story').add(new Option('🎲 골고루 섞기', 'random'));
  STORIES.forEach((s) => $('story').add(new Option(`${s.from} → ${s.to}`, s.id)));

  [{ id: 'random', name: '골고루 섞기', icon: '🎲' }, ...basicShapes].forEach((s) => {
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
  const LABEL_FONT = 'font-family="Arial, Helvetica, sans-serif" font-weight="700"';

  // IN / OUT 표시: 화살표 + 글자 + 이야기 캐릭터
  function markSVG(m, g, emoji, fill) {
    const E = m.markSize;
    const near = place(m, g.near), far = place(m, g.far), text = place(m, g.text), em = place(m, g.emoji);
    const [tail, head] = g.label === 'IN' ? [far, near] : [near, far];
    const dx = head[0] - tail[0], dy = head[1] - tail[1], len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const bx = head[0] - ux * 2.6, by = head[1] - uy * 2.6; // 화살촉 밑변
    return `<path d="M${f(tail[0])} ${f(tail[1])}L${f(bx)} ${f(by)}" fill="none" stroke="#111" stroke-width="1.1" stroke-linecap="round"/>` +
      `<path d="M${f(head[0])} ${f(head[1])}L${f(bx - uy * 1.7)} ${f(by + ux * 1.7)}L${f(bx + uy * 1.7)} ${f(by - ux * 1.7)}Z" fill="#111"/>` +
      `<text x="${f(text[0])}" y="${f(text[1])}" font-size="3.9" ${LABEL_FONT} fill="#111" text-anchor="middle" dominant-baseline="central">${g.label}</text>` +
      `<circle cx="${f(em[0])}" cy="${f(em[1])}" r="${f(E / 2)}" fill="${fill}"/>` +
      `<text x="${f(em[0])}" y="${f(em[1])}" font-size="${f(E * 0.7)}" text-anchor="middle" dominant-baseline="central">${emoji}</text>`;
  }

  function mazeSVG(it, opts, kid) {
    const m = it.maze, story = it.story, frame = it.item.frame;
    const c = m.cell, E = m.markSize;
    const sw = Math.max(0.45, Math.min(1.3, c * 0.085));
    const lines = wallLines(m, drawn(m));

    // 그림 전체가 들어가는 범위
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const grow = (x, y, r) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
    for (const line of lines) for (const p of line) grow(p[0], p[1], sw);
    for (const g of [m.marks.in, m.marks.out]) {
      const em = place(m, g.emoji), tx = place(m, g.text);
      grow(em[0], em[1], E / 2 + 0.5);
      grow(tx[0], tx[1], 4.8);
    }

    // 꾸밈 그림 (미로 뒤에 깔고, 미로 자리는 흰색으로 덮는다)
    let art = '';
    if (frame) {
      const o = c * 0.9 + 1.5;
      for (const z of [...m.zones, ...(frame.extent ? [frame.extent(m.box)] : [])]) { grow(z.x0, z.y0, 0); grow(z.x1, z.y1, 0); }
      const cover = m.disc
        ? `<circle cx="${f(m.disc.x)}" cy="${f(m.disc.y)}" r="${f(m.disc.r)}"/>`
        : `<path d="${m.cells.map((k) => lineD(shapeLine(m, k.poly)) + 'Z').join('')}"/>`;
      art = `<g fill="#fff" stroke="#111" stroke-width="0.9" stroke-linejoin="round" stroke-linecap="round">${frame.draw(m.box, o, m)}</g>` +
        `<g fill="#fff" stroke="#fff" stroke-width="0.4">${cover}</g>`;
    }
    const w = x1 - x0, h = y1 - y0;

    const labels = (m.labels || []).map((l) =>
      `<text x="${f(l.x)}" y="${f(l.y)}" font-size="${f(l.size)}" font-family="Arial, Helvetica, sans-serif" fill="#a9b1c2" text-anchor="middle" dominant-baseline="central">${l.text}</text>`).join('');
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
      art + labels + sol + letters +
      markSVG(m, m.marks.in, story.from, '#d9f2d0') + markSVG(m, m.marks.out, story.to, '#ffe9a6') +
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
    // 모티브마다 섞어 둔 주머니에서 하나씩 꺼낸다 (같은 것이 연달아 나오지 않게)
    const bags = new Map(MOTIFS.map((g) => [g.id, { list: shuffled(g.items), at: 0 }]));
    const take = (id) => { const b = bags.get(id); return b.list[b.at++ % b.list.length]; };
    const order = shuffled(MOTIFS.map((g) => g.id));
    const storyBag = shuffled(STORIES), styleBag = shuffled(STYLES);
    const motif = $('motif').value;

    const items = [];
    for (let i = 0; i < count; i++) {
      let item = take(motif === 'mix' ? order[i % order.length] : motif);
      if (motif === 'basic' && state.shape !== 'random') item = shapeItem(SHAPES.find((s) => s.id === state.shape));

      // 길 모양: 고른 것이 이 모티브에 맞지 않으면 맞는 것 중에서 고른다
      const wanted = $('style').value === 'random' ? styleBag[i % styleBag.length].id : $('style').value;
      const styleId = item.styles.includes(wanted) ? wanted : item.styles[(rnd() * item.styles.length) | 0];
      const style = STYLES.find((s) => s.id === styleId);
      const story = $('story').value === 'random' ? storyBag[i % storyBag.length] : STORIES.find((s) => s.id === $('story').value);
      const fr = item.frame;

      // 검증에 실패하거나 IN/OUT 자리가 그림과 겹치면 다른 시드로 다시 만든다
      let maze, check, best = null, seed = (state.seed + i * 104729) >>> 0;
      for (let tries = 0; tries < 12; tries++, seed = (seed + 1) >>> 0) {
        maze = generate({
          // 꾸밈 미로는 몸통이 작으므로 길을 조금 좁혀 칸 수를 확보한다
          shape: item.shape, style: styleId, cell: fr ? Math.max(4.2, level.cell * (fr.cellScale || 0.72)) : level.cell, mix: level.mix, seed,
          maxW: fr ? fr.maxW : undefined, maxH: fr ? fr.maxH : undefined,
          zones: fr ? (b) => fr.zones(b) : undefined,
        });
        check = verify(maze);
        if (check.ok && (!best || maze.tier < best.maze.tier)) best = { maze, check };
        if (check.ok && maze.tier === 0) break;
      }
      if (best) ({ maze, check } = best);
      // 원형 길은 언제나 동그라미
      const name = fr ? (fr.label ? fr.label(maze) : fr.name) : styleId === 'polar' ? '동그라미' : item.name;
      items.push({ maze, check, item, name, style, story, level });
    }
    return items;
  }

  function render() {
    $('shapeField').hidden = $('motif').value !== 'basic';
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
        <div class="stage">${mazeSVG(it, { fixed: true }, kid)}</div>
        <footer>
          <div class="legend"><b>IN</b> ${it.story.from} &nbsp;➜&nbsp; <b>OUT</b> ${it.story.to}</div>
          <div>${kid ? esc(kid.nick) + '의 미로 ' : ''}${i + 1}번 · ${esc(it.name)} · ${it.style.short} · ${it.level.name.split(' (')[0]} · No.${it.maze.seed}</div>
        </footer>
      </section>`);

    if ($('answers').checked) {
      for (let p = 0; p < items.length; p += 4) {
        html.push(`
          <section class="page answers">
            <header><h2>${kid ? esc(kid.nick) + '의 미로 ' : ''}정답</h2></header>
            <div class="answer-grid">
              ${items.slice(p, p + 4).map((it, k) => `<figure><figcaption>${p + k + 1}번 · ${esc(it.name)} · ${it.check.steps}칸</figcaption>${mazeSVG(it, { solution: true }, kid)}</figure>`).join('')}
            </div>
          </section>`);
      }
    }
    $('pages').innerHTML = html.join('');

    const bad = items.filter((it) => !it.check.ok);
    $('status').className = 'status' + (bad.length ? ' bad' : '');
    $('status').textContent = bad.length
      ? `⚠️ ${bad.length}개 미로가 검증에 실패했어요. 새로 만들어 주세요.`
      : `✔ 미로 ${items.length}개 모두 IN에서 OUT까지 풀 수 있음을 확인했어요 (길은 하나뿐).`;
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
  ['level', 'motif', 'style', 'story', 'count', 'answers'].forEach((id) => $(id).addEventListener('change', render));
  try { $('kid').value = localStorage.getItem('maze-kid') || ''; } catch (e) { /* 무시 */ }
  $('kid').addEventListener('input', render);
  window.addEventListener('resize', fit);

  render();
})();
