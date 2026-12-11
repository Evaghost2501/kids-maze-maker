(function () {
  'use strict';
  const { SHAPES, STYLES, LEVELS, generate, drawn, wallLines, pathPoints, verify, mulberry32 } = MazeCore;
  const { FRAMES } = MazeDecor;

  const { BASIC: STORIES, MOLECULE, storiesFor, familyStories, fillFamily } = MazeStories;
  const { FACES, faceURL } = MazeFaces;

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
    { id: 'science', name: '⚛️ 분자와 원자', items: byGroup('molecule') },
    { id: 'robot', name: '🤖 로봇', items: byGroup('robot') },
  ];

  // 이야기를 고를 때 쓰도록 미로마다 어느 모티브에 속하는지 적어 둔다
  MOTIFS.forEach((g) => g.items.forEach((it) => { it.theme = g.id; }));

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
  const titleOf = (story, kid) => (story.title ? (kid ? kid.call + ' ' : '') + story.title
    : kid ? `${kid.call} ${story.goal} 도와줘!` : `${story.goal} 도와주세요!`);

  // ---------- 우리 가족 ----------
  // 구성원마다 이름과 얼굴(준비된 캐릭터 또는 올린 사진)을 둔다. 이 기기의 저장 공간에만 보관한다.
  //   face: 'f12' 같은 준비된 캐릭터 번호, 또는 올린 사진(data URL)
  const preset = window.MAZE_FAMILY_DEFAULTS || {}; // (개인용 묶음 파일에서 기본 그림을 넣어 둘 때 쓴다)
  const defaultFamily = () => ({
    on: true,
    kidFace: preset.kid || 'f1',
    members: [{ id: 1, name: '엄마', face: preset.mom || 'f20' }, { id: 2, name: '아빠', face: preset.dad || 'f31' }],
  });
  let family = defaultFamily();
  try {
    const saved = JSON.parse(localStorage.getItem('maze-family2') || 'null');
    if (saved && Array.isArray(saved.members)) family = { on: saved.on !== false, kidFace: saved.kidFace || family.kidFace, members: saved.members.filter((k) => k && k.face).map((k, i) => ({ id: i + 1, name: String(k.name || ''), face: k.face })) };
  } catch (e) { /* 무시 */ }
  const saveFamily = () => { try { localStorage.setItem('maze-family2', JSON.stringify(family)); } catch (e) { /* 용량 초과 등은 무시 */ } };
  const faceSrc = (face) => (/^f\d+$/.test(face) ? faceURL(face) : face);
  const others = () => family.members.filter((k) => k.name.trim());
  // 고른 그림 파일을 작은 정사각형(흰 바탕)으로 줄여서 보관한다
  function shrink(file, done) {
    const img = new Image();
    img.onload = () => {
      const S = 280, cv = document.createElement('canvas');
      cv.width = cv.height = S;
      const g = cv.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, S, S);
      const k = Math.min(S / img.width, S / img.height);
      g.drawImage(img, (S - img.width * k) / 2, (S - img.height * k) / 2, img.width * k, img.height * k);
      URL.revokeObjectURL(img.src);
      done(cv.toDataURL('image/jpeg', 0.86));
    };
    img.src = URL.createObjectURL(file);
  }
  // 힌트 글자(기본은 아이 이름)를 정답 길 위에 고르게 놓는다. times 번 되풀이하되,
  // 길이 짧아 다 못 놓으면 되풀이를 줄이고, 그래도 넘치면 앞 글자부터 들어가는 만큼만 놓는다.
  const HINT_AUTO = { easy: 1, normal: 1, hard: 1, expert: 2, master: 3, doctor: 4 };
  function hintCells(m, letters, times) {
    const L = m.solution.length, cap = Math.floor(L / 3) - 1; // 글자 사이가 세 칸쯤은 떨어지게
    if (!letters.length || times < 1 || cap < 1) return { list: [], shown: '', times: 0 };
    while (times > 1 && letters.length * times > cap) times--;
    const one = letters.slice(0, cap);
    const seq = Array.from({ length: times }, () => one).flat();
    return {
      shown: one.join(''), times,
      list: seq.map((ch, k) => ({ ch, cell: m.solution[Math.round(((k + 1) * (L - 1)) / (seq.length + 1))] })),
    };
  }

  const FAMILY_RATE = 0.2;
  const MAX_COUNT = 100; // 한 번에 만드는 최대 장 수
  const state = { shape: 'random', seed: (Math.random() * 1e9) | 0 };

  // ---------- 컨트롤 ----------
  LEVELS.forEach((l, i) => $('level').add(new Option(l.name, l.id, i === 1, i === 1)));
  // 여러 난이도를 한 묶음에: 앞 장은 쉽고 뒤로 갈수록 어려워진다
  const LEVEL_MIX = { 'mix-low': [0, 1, 2], 'mix-mid': [1, 2, 3], 'mix-high': [3, 4, 5], 'mix-all': [0, 1, 2, 3, 4, 5] };
  const short = (l) => l.name.split(' (')[0];
  Object.entries(LEVEL_MIX).forEach(([id, ix]) => $('level').add(new Option(`🎲 섞기: ${short(LEVELS[ix[0]])} → ${short(LEVELS[ix[ix.length - 1]])}`, id)));
  $('motif').add(new Option('🎲 전부 골고루 섞기', 'mix'));
  MOTIFS.forEach((g) => $('motif').add(new Option(g.name, g.id)));
  $('style').add(new Option('🎲 골고루 섞기', 'random'));
  STYLES.forEach((s) => $('style').add(new Option(`${s.icon} ${s.name}`, s.id)));
  $('story').add(new Option('✨ 모티브에 맞는 이야기', 'auto'));
  STORIES.forEach((s) => $('story').add(new Option(`${s.from} → ${s.to}`, s.id)));

  // 가족 목록: 얼굴(눌러서 바꾸기) + 이름(고쳐 쓰기) + 빼기
  let picking = null; // 얼굴을 고르는 중인 구성원 ('kid' 또는 구성원)
  function drawFamily() {
    const kid = kidName($('kid').value);
    $('faces').innerHTML = '';
    const row = (who, face, name, fixed) => {
      const li = document.createElement('div');
      li.className = 'member';
      const pic = document.createElement('button');
      pic.type = 'button';
      pic.className = 'pic';
      pic.title = '얼굴 바꾸기';
      pic.setAttribute('aria-label', (name || '가족') + ' 얼굴 바꾸기');
      pic.innerHTML = `<img src="${faceSrc(face)}" alt="">`;
      pic.addEventListener('click', () => { picking = who; openPicker(); });
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 8;
      input.value = name;
      input.setAttribute('aria-label', '이름');
      li.append(pic, input);
      if (fixed) { input.disabled = true; input.title = '위쪽 "아이 이름" 칸에서 바꿔요'; } else {
        input.placeholder = '예: 할머니';
        input.addEventListener('input', () => { who.name = input.value; saveFamily(); render(); });
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'del';
        del.textContent = '✕';
        del.title = '빼기';
        del.setAttribute('aria-label', (name || '가족') + ' 빼기');
        del.addEventListener('click', () => { family.members = family.members.filter((k) => k !== who); saveFamily(); drawFamily(); render(); });
        li.append(del);
      }
      $('faces').appendChild(li);
    };
    row('kid', family.kidFace, kid ? kid.nick : '우리 아이', true);
    family.members.forEach((k) => row(k, k.face, k.name, false));
    $('famAdd').hidden = family.members.length >= 8;
  }
  const setFace = (face) => {
    if (picking === 'kid') family.kidFace = face; else if (picking) picking.face = face;
    saveFamily(); drawFamily(); render();
    $('picker').close();
  };
  function openPicker() {
    if (!$('pickGrid').children.length) {
      let group = '';
      FACES.forEach((fc) => {
        if (fc.group !== group) { group = fc.group; const h = document.createElement('h3'); h.textContent = group; $('pickGrid').appendChild(h); }
        const b = document.createElement('button');
        b.type = 'button';
        b.title = fc.label;
        b.setAttribute('aria-label', fc.label);
        b.innerHTML = `<img src="${faceURL(fc.id)}" alt="">`;
        b.addEventListener('click', () => setFace(fc.id));
        $('pickGrid').appendChild(b);
      });
    }
    $('picker').showModal();
  }
  $('pickFile').addEventListener('change', () => {
    const file = $('pickFile').files[0];
    $('pickFile').value = '';
    if (file) shrink(file, setFace);
  });
  $('pickClose').addEventListener('click', () => $('picker').close());
  $('famAdd').addEventListener('click', () => {
    const used = new Set(family.members.map((k) => k.name));
    const name = ['엄마', '아빠', '할머니', '할아버지', '동생', '누나', '형', '이모'].find((n) => !used.has(n)) || '가족';
    const face = { 엄마: 'f20', 아빠: 'f31', 할머니: 'f38', 할아버지: 'f42', 동생: 'f17', 누나: 'f9', 형: 'f3', 이모: 'f22' }[name] || 'f47';
    family.members.push({ id: Date.now(), name, face });
    saveFamily(); drawFamily(); render();
  });
  drawFamily();
  $('famOn').checked = family.on;
  $('famOn').addEventListener('change', () => { family.on = $('famOn').checked; saveFamily(); render(); });
  $('famClear').addEventListener('click', () => { family = Object.assign(defaultFamily(), { on: family.on }); saveFamily(); drawFamily(); render(); });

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
  const LABEL_FONT = 'font-family="Arial, Helvetica, sans-serif" font-weight="700"';

  // IN / OUT 표시: 화살표 + 큼직한 이야기 캐릭터 + 글자
  let clipNo = 0;
  function markSVG(m, g, who, fill) {
    const E = m.markSize;
    const near = g.near, far = g.far, text = g.text, em = g.emoji;
    const [tail, head] = g.label === 'IN' ? [far, near] : [near, far];
    const dx = head[0] - tail[0], dy = head[1] - tail[1], len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const bx = head[0] - ux * 2.8, by = head[1] - uy * 2.8; // 화살촉 밑변
    // 캐릭터: 이모지, 또는 가족 그림(없으면 얼굴 이모지)
    const src = who.src;
    let face;
    if (src) {
      const id = 'face' + (++clipNo), r = E / 2 - 0.9, q = r * 0.98;
      face = `<circle cx="${f(em[0])}" cy="${f(em[1])}" r="${f(E / 2)}" fill="${fill}"/>` +
        `<clipPath id="${id}"><circle cx="${f(em[0])}" cy="${f(em[1])}" r="${f(r)}"/></clipPath>` +
        `<circle cx="${f(em[0])}" cy="${f(em[1])}" r="${f(r)}" fill="#fff"/>` +
        `<image href="${src}" x="${f(em[0] - q)}" y="${f(em[1] - q)}" width="${f(q * 2)}" height="${f(q * 2)}" clip-path="url(#${id})" preserveAspectRatio="xMidYMid meet"/>`;
    } else {
      face = `<circle cx="${f(em[0])}" cy="${f(em[1])}" r="${f(E / 2)}" fill="${fill}"/>` +
        `<text x="${f(em[0])}" y="${f(em[1])}" font-size="${f(E * 0.66)}" text-anchor="middle" dominant-baseline="central">${who}</text>`;
    }
    return `<path d="M${f(tail[0])} ${f(tail[1])}L${f(bx)} ${f(by)}" fill="none" stroke="#111" stroke-width="1.3" stroke-linecap="round"/>` +
      `<path d="M${f(head[0])} ${f(head[1])}L${f(bx - uy * 1.9)} ${f(by + ux * 1.9)}L${f(bx + uy * 1.9)} ${f(by - ux * 1.9)}Z" fill="#111"/>` +
      face +
      `<text x="${f(text[0])}" y="${f(text[1])}" font-size="4.4" ${LABEL_FONT} fill="#111" text-anchor="middle" dominant-baseline="central">${g.label}</text>`;
  }
  // 아래쪽 설명 줄에 쓰는 캐릭터 표시
  const whoLabel = (who) => (who.src ? `<img class="mini" src="${who.src}" alt=""> ${esc(who.name)}` : who);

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
      const em = g.emoji, tx = g.text;
      grow(em[0], em[1], E / 2 + 0.5);
      grow(tx[0], tx[1], 5);
    }

    // 꾸밈 그림 (미로 뒤에 깔고, 미로 자리는 흰색으로 덮는다)
    let art = '';
    if (frame) {
      const o = c * 0.9 + 1.5;
      for (const z of [...m.zones, ...(frame.extent ? [frame.extent(m.box)] : [])]) { grow(z.x0, z.y0, 0); grow(z.x1, z.y1, 0); }
      const cover = m.outline && !m.disc
        ? `<path d="${lineD(m.outline)}Z"/>`
        : m.disc
        ? `<circle cx="${f(m.disc.x)}" cy="${f(m.disc.y)}" r="${f(m.disc.r)}"/>`
        : `<path d="${m.cells.map((k) => lineD(k.poly) + 'Z').join('')}"/>`;
      art = `<g fill="#fff" stroke="#111" stroke-width="0.9" stroke-linejoin="round" stroke-linecap="round">${frame.draw(m.box, o, m)}</g>` +
        `<g fill="#fff" stroke="#fff" stroke-width="0.4">${cover}</g>`;
    }
    const w = x1 - x0, h = y1 - y0;

    // 분자 모형: 원자마다 옅은 색을 칠해서 어느 원자인지 보이게 한다
    const tint = (m.atoms || []).map((a, i) =>
      `<path d="${m.cells.filter((k) => k.atom === i).map((k) => lineD(k.poly) + 'Z').join('')}" fill="${a.tint}" stroke="${a.tint}" stroke-width="0.3"/>`).join('') +
      // 공 하나하나가 보이도록 원자의 테두리를 옅은 점선으로 그린다 (물결 길에서는 휘어서 맞지 않으므로 생략)
      (m.style === 'wave' ? '' : (m.atoms || []).map((a) =>
        `<circle cx="${f(a.x)}" cy="${f(a.y)}" r="${f(a.r)}" fill="none" stroke="#8d96a8" stroke-width="0.45" stroke-dasharray="1.6 1.6"/>`).join(''));
    const labels = (m.labels || []).map((l) =>
      `<text x="${f(l.x)}" y="${f(l.y)}" font-size="${f(l.size)}" font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="${m.atoms ? '#fff' : '#a9b1c2'}" ${m.atoms ? 'stroke="#9aa3b5" stroke-width="0.35"' : ''} text-anchor="middle" dominant-baseline="central">${l.text}</text>`).join('');
    const sol = opts && opts.solution
      ? `<path d="${lineD(pathPoints(m))}" fill="none" stroke="#e8352b" stroke-width="${f(Math.max(0.9, c * 0.2))}" stroke-linecap="round" stroke-linejoin="round"/>`
      : '';
    const letters = (it.hints ? it.hints.list : []).map(({ ch, cell }) => {
      const [x, y] = [m.cells[cell].x, m.cells[cell].y];
      const fs = Math.max(2.6, c * (m.style === 'tri' ? 0.42 : 0.5));
      return `<text x="${f(x)}" y="${f(y)}" font-size="${f(fs)}" font-weight="700" fill="#2a6df4" text-anchor="middle" dominant-baseline="central">${esc(ch)}</text>`;
    }).join('');

    // 한 장짜리는 남는 자리를 채우되(최대 1.2배) 머리글이 길어지면 그만큼 줄어든다
    const size = opts && opts.fixed ? `style="max-width:${f(w * 1.2)}mm;max-height:${f(h * 1.2)}mm"` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(h)}" role="img" aria-label="미로">` +
      art + tint + labels + sol + letters +
      markSVG(m, m.marks.in, story.from, '#d9f2d0') + markSVG(m, m.marks.out, story.to, '#ffe9a6') +
      `<path d="${lines.map(lineD).join('')}" fill="none" stroke="#111" stroke-width="${f(sw)}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  // ---------- 페이지 만들기 ----------
  function build() {
    const count = Math.max(1, Math.min(MAX_COUNT, parseInt($('count').value, 10) || 1));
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
    const styleBag = shuffled(STYLES);
    const used = new Map(); // 같은 이야기 묶음에서 차례로 꺼내 겹치지 않게
    // 가족 이야기가 나올 쪽: 다섯 장마다 한 장을 무작위로 고른다 (미로 모양에 영향을 주지 않게 따로 굴린다)
    const famRnd = mulberry32((state.seed ^ 0x5fa317) >>> 0);
    const per = Math.round(1 / FAMILY_RATE), famPages = new Set();
    for (let p0 = 0; p0 < count; p0 += per) famPages.add(p0 + ((famRnd() * per) | 0));
    const motif = $('motif').value;

    const mixed = LEVEL_MIX[$('level').value];
    const items = [];
    for (let i = 0; i < count; i++) {
      const level = mixed ? LEVELS[mixed[Math.min(mixed.length - 1, Math.floor((i * mixed.length) / count))]] : LEVELS.find((l) => l.id === $('level').value);
      let item = take(motif === 'mix' ? order[i % order.length] : motif);
      if (motif === 'basic' && state.shape !== 'random') item = shapeItem(SHAPES.find((s) => s.id === state.shape));

      // 길 모양: 고른 것이 이 모티브에 맞지 않으면 맞는 것 중에서 고른다
      const wanted = $('style').value === 'random' ? styleBag[i % styleBag.length].id : $('style').value;
      const styleId = item.styles.includes(wanted) ? wanted : item.styles[(rnd() * item.styles.length) | 0];
      const style = STYLES.find((s) => s.id === styleId);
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
      const mol = SHAPES.find((k) => k.id === item.shape).mol || null;
      const name = mol ? `${MOLECULE[mol].name} ${MOLECULE[mol].kind} ${MOLECULE[mol].formula}`
        : fr ? (fr.label ? fr.label(maze) : fr.name) : styleId === 'polar' ? '동그라미' : item.name;
      // 이야기: 모티브·공룡 종류·알파벳 글자·분자에 맞춰 고른다
      let story = STORIES.find((s) => s.id === $('story').value), partner = null;
      if (!story) {
        const letter = item.shape.startsWith('letter-') ? item.shape.slice(7) : null;
        const info = {
          letter, name: fr && fr.group === 'dino' ? fr.name : null, diet: fr ? fr.diet : null,
          molecule: mol,
        };
        // 다섯 장에 한 장꼴로 우리 가족이 주인공인 이야기가 나온다
        const fam = family.on && famPages.has(i);
        const folks = others();
        if (fam && folks.length) partner = folks[(famRnd() * folks.length) | 0];
        const pool = fam ? familyStories(item.theme, info, folks.length > 0) : storiesFor(item.theme, info);
        const key = (fam ? 'family:' : '') + (pool === STORIES ? 'basic' : item.theme + ':' + (letter || (fr ? fr.id : '')));
        if (!used.has(key)) used.set(key, (rnd() * pool.length) | 0);
        story = pool[used.get(key) % pool.length];
        used.set(key, used.get(key) + 1);
      }
      items.push({ maze, check, item, name, style, story, level, partner });
    }
    return items;
  }

  function render() {
    $('shapeField').hidden = $('motif').value !== 'basic';
    const items = build();
    const kid = kidName($('kid').value);
    try {
      localStorage.setItem('maze-kid', $('kid').value);
      localStorage.setItem('maze-hint', JSON.stringify({ text: $('hint').value, times: $('hintTimes').value }));
    } catch (e) { /* 저장 불가 환경은 무시 */ }
    // 길 힌트: 직접 쓴 글자가 없으면 아이 이름을 쓴다
    const hintText = $('hint').value.trim() || (kid ? kid.given : '');
    $('hint').placeholder = kid ? `비워 두면 "${kid.given}"` : '예: 하울이 최고';
    const hintLetters = Array.from(hintText.replace(/\s+/g, ''));
    for (const it of items) it.hints = hintCells(it.maze, hintLetters, $('hintTimes').value === 'auto' ? HINT_AUTO[it.level.id] : +$('hintTimes').value);
    // 가족 이야기: 이름을 채우고, 주인공 자리에 얼굴 그림을 놓는다
    const nick = kid ? kid.nick : '우리 아이';
    for (const it of items) if (it.story.family) {
      const st = fillFamily(it.story, nick, it.partner && it.partner.name.trim());
      const face = (x) => (!x.who ? x : x.who === 'kid' ? { src: faceSrc(family.kidFace), name: nick } : { src: faceSrc(it.partner.face), name: it.partner.name.trim() });
      it.story = Object.assign(st, { from: face(st.from), to: face(st.to) });
    }
    // (가족 이름 칸에 글을 쓰는 중일 수 있으므로 목록을 다시 만들지 않고 아이 이름만 맞춘다)
    const kidRow = $('faces').querySelector('input:disabled');
    if (kidRow) kidRow.value = nick;
    const html = items.map((it, i) => `
      <section class="page">
        <header>
          <h2>${esc(titleOf(it.story, kid))}</h2>
          <p class="tale">${esc(it.story.tale)}${
            it.hints.list.length ? ` <span class="tip">가는 길에 <b>${esc(Array.from(it.hints.shown).join(' → '))}</b> 글자를 차례로${it.hints.times > 1 ? ` ${it.hints.times}번 되풀이해서` : ''} 만나면 맞는 길이에요.</span>` : ''}</p>
          <div class="names"><div>이름 <span>${kid ? esc(kid.full) : '&nbsp;'}</span></div><div>날짜 <span>&nbsp;</span></div></div>
        </header>
        <div class="stage">${mazeSVG(it, { fixed: true }, kid)}</div>
        <footer>
          <div class="legend"><b>IN</b> ${whoLabel(it.story.from)} &nbsp;➜&nbsp; <b>OUT</b> ${whoLabel(it.story.to)}</div>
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
  try {
    const h = JSON.parse(localStorage.getItem('maze-hint') || 'null');
    if (h) { $('hint').value = h.text || ''; if ([...$('hintTimes').options].some((o) => o.value === h.times)) $('hintTimes').value = h.times; }
  } catch (e) { /* 무시 */ }
  $('kid').addEventListener('input', render);
  $('hint').addEventListener('input', render);
  $('hintTimes').addEventListener('change', render);
  window.addEventListener('resize', fit);

  render();
})();
