(function () {
  'use strict';
  const { SHAPES, STYLES, LEVELS, generate, drawn, wallLines, pathPoints, cellPoint, place, shapeLine, verify, mulberry32 } = MazeCore;
  const { FRAMES } = MazeDecor;

  const STORIES = [
    { id: 'rabbit', from: '🐰', to: '🥕', goal: '토끼가 당근을 찾을 수 있게',
      tale: '배고픈 토끼가 밭에서 제일 크고 달콤한 당근을 발견했어요. 그런데 밭으로 가는 길이 꼬불꼬불 미로예요! 토끼가 길을 잃지 않게 데려다주세요.' },
    { id: 'mouse', from: '🐭', to: '🧀', goal: '생쥐가 치즈를 찾을 수 있게',
      tale: '꼬마 생쥐가 고소한 치즈 냄새를 맡았어요. 킁킁, 냄새는 미로 건너편에서 나요. 고양이가 깨기 전에 치즈까지 가는 길을 찾아 주세요.' },
    { id: 'bee', from: '🐝', to: '🌻', goal: '꿀벌이 꽃을 찾아갈 수 있게',
      tale: '꿀벌이 꿀을 모으러 나왔어요. 저 멀리 활짝 핀 해바라기가 보이는데, 가는 길이 복잡해요. 꿀벌이 꽃에 닿을 수 있게 길을 그려 주세요.' },
    { id: 'rocket', from: '🚀', to: '🌙', goal: '로켓이 달나라에 도착하게',
      tale: '로켓이 달나라로 출발해요. 3, 2, 1, 발사! 우주에는 길이 여러 갈래라서 헷갈려요. 달까지 가는 단 하나의 길을 찾아 주세요.' },
    { id: 'dog', from: '🐶', to: '🦴', goal: '강아지가 뼈다귀를 찾을 수 있게',
      tale: '강아지가 마당에 묻어 둔 뼈다귀를 찾고 있어요. 어디에 묻었는지 깜빡했대요! 미로를 지나 뼈다귀가 있는 곳까지 데려다주세요.' },
    { id: 'monkey', from: '🐵', to: '🍌', goal: '원숭이가 바나나를 찾을 수 있게',
      tale: '장난꾸러기 원숭이가 바나나를 먹고 싶어 해요. 바나나는 정글 미로 끝에 있어요. 원숭이가 헤매지 않도록 길을 알려 주세요.' },
    { id: 'ship', from: '⛵', to: '🏝️', goal: '배가 보물섬에 도착하게',
      tale: '돛단배가 보물섬을 향해 바다로 나갔어요. 파도 사이로 난 뱃길은 하나뿐이에요. 배가 보물섬에 무사히 닿도록 길을 찾아 주세요.' },
    { id: 'penguin', from: '🐧', to: '🐟', goal: '펭귄이 물고기를 찾을 수 있게',
      tale: '펭귄이 얼음 나라에서 물고기를 잡으러 가요. 얼음 길은 미끌미끌하고 갈림길도 많아요. 펭귄이 물고기를 만날 수 있게 도와주세요.' },
    { id: 'dino', from: '🦖', to: '🥚', goal: '공룡이 알을 찾을 수 있게',
      tale: '엄마 공룡이 소중한 알을 찾고 있어요. 알은 미로 건너편 둥지에 있어요. 알이 깨어나기 전에 엄마 공룡을 둥지까지 데려다주세요.' },
    { id: 'car', from: '🚗', to: '🏠', goal: '자동차가 집에 돌아가게',
      tale: '하루 종일 달린 자동차가 이제 집에 가고 싶어요. 그런데 골목길이 미로처럼 얽혀 있어요. 자동차가 집에 도착하도록 길을 찾아 주세요.' },
    { id: 'princess', from: '👸', to: '🏰', goal: '공주님이 성에 돌아가게',
      tale: '공주님이 숲으로 산책을 나왔다가 길을 잃었어요. 해가 지기 전에 성으로 돌아가야 해요. 성까지 가는 길을 찾아 주세요.' },
    { id: 'squirrel', from: '🐿️', to: '🌰', goal: '다람쥐가 도토리를 찾을 수 있게',
      tale: '다람쥐가 겨울에 먹을 도토리를 숲속에 숨겨 두었어요. 그런데 어디에 두었는지 깜빡했대요! 도토리가 있는 곳까지 데려다주세요.' },
    { id: 'astronaut', from: '🧑‍🚀', to: '🪐', goal: '우주 비행사가 행성에 도착하게',
      tale: '우주 비행사가 새로운 행성을 탐험하러 떠나요. 별들 사이로 난 길은 하나뿐이에요. 우주 비행사가 행성에 착륙하도록 도와주세요.' },
    { id: 'alien', from: '👽', to: '🛸', goal: '외계인이 우주선을 찾을 수 있게',
      tale: '꼬마 외계인이 지구 구경을 하다가 우주선을 잃어버렸어요. 집에 돌아가려면 우주선을 찾아야 해요. 우주선까지 가는 길을 알려 주세요.' },
    { id: 'bronto', from: '🦕', to: '🌿', goal: '목이 긴 공룡이 나뭇잎을 찾을 수 있게',
      tale: '목이 긴 공룡이 맛있는 나뭇잎을 먹고 싶어 해요. 나뭇잎이 가득한 숲은 미로 건너편에 있어요. 공룡이 숲에 닿게 길을 찾아 주세요.' },
    { id: 'scientist', from: '🧑‍🔬', to: '🧪', goal: '과학자가 실험 도구를 찾을 수 있게',
      tale: '과학자가 중요한 실험을 하려는데 실험 도구가 보이지 않아요. 도구는 실험실 미로 끝에 있대요. 과학자를 도구가 있는 곳으로 데려다주세요.' },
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
  const STAGE_W = 190, STAGE_H = 222; // mm, 한 장에서 미로가 쓸 수 있는 자리
  const LABEL_FONT = 'font-family="Arial, Helvetica, sans-serif" font-weight="700"';

  // IN / OUT 표시: 화살표 + 큼직한 이야기 캐릭터 + 글자
  function markSVG(m, g, emoji, fill) {
    const E = m.markSize;
    const near = place(m, g.near), far = place(m, g.far), text = place(m, g.text), em = place(m, g.emoji);
    const [tail, head] = g.label === 'IN' ? [far, near] : [near, far];
    const dx = head[0] - tail[0], dy = head[1] - tail[1], len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const bx = head[0] - ux * 2.8, by = head[1] - uy * 2.8; // 화살촉 밑변
    return `<path d="M${f(tail[0])} ${f(tail[1])}L${f(bx)} ${f(by)}" fill="none" stroke="#111" stroke-width="1.3" stroke-linecap="round"/>` +
      `<path d="M${f(head[0])} ${f(head[1])}L${f(bx - uy * 1.9)} ${f(by + ux * 1.9)}L${f(bx + uy * 1.9)} ${f(by - ux * 1.9)}Z" fill="#111"/>` +
      `<circle cx="${f(em[0])}" cy="${f(em[1])}" r="${f(E / 2)}" fill="${fill}"/>` +
      `<text x="${f(em[0])}" y="${f(em[1])}" font-size="${f(E * 0.66)}" text-anchor="middle" dominant-baseline="central">${emoji}</text>` +
      `<text x="${f(text[0])}" y="${f(text[1])}" font-size="4.4" ${LABEL_FONT} fill="#111" text-anchor="middle" dominant-baseline="central">${g.label}</text>`;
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
      grow(tx[0], tx[1], 5);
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
          <p class="tale">${esc(it.story.tale)}${
            letterCells(it.maze, kid).length ? ` <span class="tip">가는 길에 ${kid.letters.map((ch) => `<b>${esc(ch)}</b>`).join(' → ')} 글자를 차례로 만나면 맞는 길이에요.</span>` : ''}</p>
          <div class="names"><div>이름 <span>${kid ? esc(kid.full) : '&nbsp;'}</span></div><div>날짜 <span>&nbsp;</span></div></div>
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
