const test = require('node:test');
const assert = require('node:assert');
const { SHAPES, STYLES, LEVELS, generate, drawn, wallLines, pathPoints, verify } = require('../maze.js');
const { FRAMES } = require('../decor.js');

const combos = [];
for (const style of STYLES)
  for (const shape of style.id === 'polar' ? [SHAPES[1]] : SHAPES.filter((s) => !s.styles || s.styles.includes(style.id)))
    for (const level of LEVELS) combos.push({ style, shape, level });
// 꾸밈 미로 (로봇·공룡·우주 등): 앱과 같은 방식으로 몸통 크기와 그림 자리를 넘긴다
// (로봇은 50가지나 되므로 로봇마다 난이도 둘씩만 돌려 가며 검사한다)
FRAMES.forEach((frame, fi) => {
  for (const id of frame.styles)
    for (const level of frame.group === 'robot' ? [LEVELS[fi % 6], LEVELS[(fi + 3) % 6]] : LEVELS)
      combos.push({ style: STYLES.find((s) => s.id === id), shape: SHAPES.find((s) => s.id === frame.shape), level, frame });
});
const make = (c, seed) => generate({
  shape: c.shape.id, style: c.style.id, mix: c.level.mix, seed,
  cell: c.frame ? Math.max(4.2, c.level.cell * (c.frame.cellScale || 0.72)) : c.level.cell,
  maxW: c.frame ? c.frame.maxW : undefined, maxH: c.frame ? c.frame.maxH : undefined,
  zones: c.frame ? (b) => c.frame.zones(b) : undefined,
});
const rounds = (c) => (c.shape.group === 'basic' && !c.frame ? 12 : 4);
const tag = (c, seed) => `${c.style.id}/${c.frame ? c.frame.id : c.shape.id}/${c.level.id}/${seed}`;

test('모든 길 모양 × 모양 × 난이도: 입구→출구로 풀 수 있고 길은 하나', () => {
  for (const c of combos)
    for (let s = 1; s <= rounds(c); s++) {
      const seed = s * 7919;
      const m = make(c, seed);
      const v = verify(m, drawn(m));
      assert.ok(v.ok, `${tag(c, seed)}: ${v.errors.join('; ')}`);
      assert.ok(m.cellCount >= 15, `${tag(c, seed)}: 칸이 너무 적음 (${m.cellCount})`);
      // 모양이 조각나서 일부만 남지 않았는지: 같은 모양의 네모 길 미로와 넓이가 비슷해야 한다
      if (c.frame) assert.ok(typeof c.frame.draw(m.box, 3, m) === 'string' && !/NaN|undefined/.test(c.frame.draw(m.box, 3, m)), `${tag(c, seed)}: 꾸밈 그림 오류`);
      if (s === 1 && c.style.id !== 'polar' && c.style.id !== 'contour' && !c.frame) {
        const area = (mm) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const k of mm.cells) { x0 = Math.min(x0, k.x); x1 = Math.max(x1, k.x); y0 = Math.min(y0, k.y); y1 = Math.max(y1, k.y); } return (x1 - x0) * (y1 - y0); };
        const ref = generate({ shape: c.shape.id, style: 'square', cell: c.level.cell, seed });
        assert.ok(area(m) > area(ref) * 0.6, `${tag(c, seed)}: 모양의 일부만 남음`);
      }
      assert.ok(v.steps >= 6, `${tag(c, seed)}: 길이 너무 짧음 (${v.steps})`);
    }
});

// 두 선분이 만나는가 (끝점이 살짝 닿는 것도 만난 것으로 본다)
function crosses(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(a, b, c), d2 = o(a, b, d), d3 = o(c, d, a), d4 = o(c, d, b);
  const e = 1e-7;
  return ((d1 > e && d2 < -e) || (d1 < -e && d2 > e)) && ((d3 > e && d4 < -e) || (d3 < -e && d4 > e)) ||
    [[a, c, d, d3], [b, c, d, d4], [c, a, b, d1], [d, a, b, d2]].some(([p, q, r, v]) =>
      Math.abs(v) <= e && p[0] >= Math.min(q[0], r[0]) - e && p[0] <= Math.max(q[0], r[0]) + e &&
      p[1] >= Math.min(q[1], r[1]) - e && p[1] <= Math.max(q[1], r[1]) + e);
}

// 그려지는 도형 기준: 정답 선이 벽 선과 한 번도 만나지 않아야 한다
function pathHitsWall(m, raw) {
  const B = 6, grid = new Map();
  const key = (x, y) => Math.floor(x / B) + ',' + Math.floor(y / B);
  for (const line of wallLines(m, drawn(m), raw))
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      for (let x = Math.floor(Math.min(a[0], b[0]) / B); x <= Math.floor(Math.max(a[0], b[0]) / B); x++)
        for (let y = Math.floor(Math.min(a[1], b[1]) / B); y <= Math.floor(Math.max(a[1], b[1]) / B); y++) {
          const k = x + ',' + y;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push([a, b]);
        }
    }
  const path = pathPoints(m, raw);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    for (let x = Math.floor(Math.min(a[0], b[0]) / B); x <= Math.floor(Math.max(a[0], b[0]) / B); x++)
      for (let y = Math.floor(Math.min(a[1], b[1]) / B); y <= Math.floor(Math.max(a[1], b[1]) / B); y++)
        for (const [c, d] of grid.get(x + ',' + y) || []) if (crosses(a, b, c, d)) return true;
  }
  return false;
}

test('그려지는 도형 기준: 정답 선(출발 그림→입구→…→출구→도착 그림)이 어떤 벽도 지나지 않는다', () => {
  // 검사 도구 자체 확인: 교차는 잡고, 떨어진 선분은 통과
  assert.ok(crosses([0, 0], [2, 2], [0, 2], [2, 0]));
  assert.ok(crosses([0, 0], [2, 0], [1, 0], [1, 5]));
  assert.ok(!crosses([0, 0], [2, 0], [0, 1], [2, 1]));
  const probe = make(combos[0], 99);
  probe.solutionWalls.forEach((w) => { probe.open[w] = 0; }); // 정답 길을 전부 벽으로 막으면 반드시 걸려야 한다
  assert.ok(pathHitsWall(probe, false));
  for (const c of combos)
    for (let s = 1; s <= (c.shape.group === 'basic' || c.frame ? 4 : 2); s++) {
      const seed = s * 104729 + 7;
      const m = make(c, seed);
      assert.ok(!pathHitsWall(m, false), `${tag(c, seed)}: 정답 선이 벽과 만남`);
      if (m.warp) assert.ok(!pathHitsWall(m, true), `${tag(c, seed)}: 변형 전 정답 선이 벽과 만남`);
    }
});

test('같은 시드는 같은 미로', () => {
  for (const style of STYLES) {
    const o = { shape: 'heart', style: style.id, cell: 8.5, mix: 0.07, seed: 42 };
    const a = generate(o), b = generate(o);
    assert.deepStrictEqual(wallLines(a, drawn(a)), wallLines(b, drawn(b)));
    assert.deepStrictEqual(a.solution, b.solution);
  }
});

test('검증기가 실제로 오류를 잡아낸다', () => {
  for (const style of STYLES) {
    const m = generate({ shape: 'rect', style: style.id, cell: 12, mix: 0.03, seed: 5 });
    const list = drawn(m);
    // 정답 경로 중간을 벽으로 막으면 실패
    assert.strictEqual(verify(m, [...list, m.solutionWalls[3]]).ok, false, style.id + ': 막힌 길');
    // 입구를 막으면 실패
    assert.strictEqual(verify(m, [...list, m.entry]).ok, false, style.id + ': 막힌 입구');
    // 안쪽 벽 하나를 없애면 (고리) 실패
    const inner = list.findIndex((w) => m.walls[w].b >= 0);
    assert.strictEqual(verify(m, list.filter((_, i) => i !== inner)).ok, false, style.id + ': 고리');
    // 바깥 벽 하나를 없애면 (세 번째 틈) 실패
    const outerIdx = list.findIndex((w) => m.walls[w].b < 0);
    assert.strictEqual(verify(m, list.filter((_, i) => i !== outerIdx)).ok, false, style.id + ': 바깥 틈');
  }
});

test('꾸밈 미로: IN/OUT 표시가 바깥 그림과 겹치지 않는 자리를 대부분 찾는다', () => {
  for (const frame of FRAMES) {
    let total = 0, clash = 0;
    for (const c of combos.filter((k) => k.frame === frame))
      for (let s = 1; s <= 6; s++) { total++; if (make(c, s * 31).tier === 2) clash++; }
    assert.ok(clash / total < 0.15, `${frame.id}: ${clash}/${total} 개가 그림과 겹침`);
  }
});

test('IN/OUT 표시끼리 겹치지 않는다', () => {
  for (const c of combos) {
    const m = make(c, 4242);
    const d = Math.hypot(m.from[0] - m.to[0], m.from[1] - m.to[1]);
    assert.ok(d >= m.markSize, `${tag(c, 4242)}: 표시 사이 거리 ${d.toFixed(1)}mm`);
  }
});

test('이야기: 모든 원소·알파벳·공룡·모티브에 빈 곳 없는 이야기가 있다', () => {
  const S = require('../stories.js');
  const ok = (list, tag) => {
    assert.ok(list.length > 0, tag + ': 이야기 없음');
    for (const s of list) assert.ok(s.from && s.to && s.goal && s.tale && !/undefined|NaN/.test(s.goal + s.tale), tag + ': 이야기에 빈 곳이 있음');
  };
  const mols = SHAPES.filter((k) => k.group === 'molecule');
  assert.ok(mols.length >= 12);
  for (const k of mols) {
    const info = S.MOLECULE[k.mol];
    assert.ok(info && info.name && info.formula && info.fact, k.id + ': 분자 설명 없음');
    ok(S.storiesFor('science', { molecule: k.mol }), k.id);
    // 설명에 나오는 원소 기호가 모형의 원자와 맞아야 한다
    for (const a of k.atoms) assert.ok(info.fact.includes(`(${a.sym})`), `${k.id}: 설명에 ${a.sym} 가 없음`);
  }
  for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') ok(S.storiesFor('alpha', { letter: ch }), ch);
  for (const f of FRAMES.filter((k) => k.group === 'dino')) {
    const list = S.storiesFor('dino', { name: f.name, diet: f.diet });
    ok(list, f.id);
    assert.ok(list.every((s) => s.goal.includes(f.name.replace(/\s*\(.*\)$/, ''))), f.id + ': 제목에 공룡 이름이 없음');
  }
  for (const theme of ['basic', 'space', 'robot']) ok(S.storiesFor(theme, {}), theme);
  // 받침에 따른 조사
  assert.strictEqual(S.josa('이구아노돈', '이', '가'), '이구아노돈이');
  assert.strictEqual(S.josa('티라노사우루스', '이', '가'), '티라노사우루스가');
  assert.strictEqual(S.josa('프테라노돈 (익룡)', '은', '는'), '프테라노돈은');
});

test('우리 가족 이야기: 모든 모티브에 있고, 가족이 꼭 등장하며, 이름이 바뀌어도 조사가 맞는다', () => {
  const { familyStories, fillFamily } = require('../stories.js');
  const cases = [['basic', {}], ['space', {}], ['robot', {}], ...SHAPES.filter((k) => k.mol).map((k) => ['science', { molecule: k.mol }]),
    ...FRAMES.filter((f) => f.group === 'dino').map((f) => ['dino', { name: f.name, diet: f.diet }]),
    ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => ['alpha', { letter }])];
  for (const [theme, info] of cases) {
    const list = familyStories(theme, info, true);
    assert.ok(list.length >= 2, `${theme}: 이야기가 모자람`);
    // 아이 혼자뿐이어도 고를 이야기가 있어야 하고, 그 이야기에는 다른 가족이 나오지 않는다
    const solo = familyStories(theme, info, false);
    assert.ok(solo.length >= 1, `${theme}: 아이 혼자 나오는 이야기가 없음`);
    for (const s of solo) assert.ok(s.from.who !== 'other' && s.to.who !== 'other' && !/\{P/.test(s.title + s.tale), `${theme}: 혼자 이야기에 다른 가족이 나옴`);
    for (const raw of list) {
      for (const [nick, partner] of [['하울이', '엄마'], [null, '할머니'], ['지우', '삼촌'], ['하울이', '동생']]) {
        const s = fillFamily(raw, nick, partner);
        assert.ok(s.family && s.title && s.tale.length > 30, `${theme}: 내용 없음`);
        assert.ok(!/\{|\}|undefined|null/.test(s.title + s.tale), `${theme}: 빈칸이 남음 → ${s.title} ${s.tale}`);
        // 받침 있는 이름 뒤에 '가/는/를', 받침 없는 이름 뒤에 '이/은/을' 이 오면 안 된다
        const bad = /[이은을]( |$)/.test('') || new RegExp(partner + (/[가-힣]$/.test(partner) && (partner.charCodeAt(partner.length - 1) - 0xac00) % 28 ? '(가|는|를|랑) ' : '(이|은|을|이랑) ')).test(s.title + ' ' + s.tale);
        assert.ok(!bad, `${theme}: 조사가 맞지 않음 → ${s.title} ${s.tale}`);
      }
      const who = [raw.from, raw.to].filter((x) => x.who);
      assert.ok(who.length >= 1 && who.every((x) => x.who === 'kid' || x.who === 'other'), `${theme}: 가족이 등장하지 않음`);
      assert.ok(raw.from.who !== raw.to.who || !raw.from.who, `${theme}: 출발과 도착이 같은 사람`);
      if (who.some((x) => x.who === 'other')) assert.ok(/\{P/.test(raw.title + raw.tale), `${theme}: 그림은 있는데 글에 이름이 없음`);
    }
  }
});

test('준비된 캐릭터: 수십 가지가 서로 다르게 그려진다', () => {
  const { FACES, faceURL } = require('../faces.js');
  assert.ok(FACES.length >= 40);
  assert.strictEqual(new Set(FACES.map((f) => f.svg)).size, FACES.length);
  assert.strictEqual(new Set(FACES.map((f) => f.id)).size, FACES.length);
  for (const f of FACES) {
    assert.ok(f.label && f.group && f.svg.startsWith('<svg') && !/NaN|undefined/.test(f.svg), f.id);
    assert.ok(faceURL(f.id).startsWith('data:image/svg+xml'));
  }
});

test('둘레 길: 어울리는 모양에만 쓰이고, 길 너비가 펜으로 그릴 만큼 남는다', () => {
  const ok = SHAPES.filter((s) => s.styles.includes('contour')).map((s) => s.id);
  for (const id of ['circle', 'heart', 'star', 'dinobody', 'disc']) assert.ok(ok.includes(id), id + ' 에서 둘레 길을 쓸 수 없음');
  for (const id of ['letter-A', 'moon', 'mol-h2o', 'fish']) assert.ok(!ok.includes(id), id + ' 는 둘레 길에 맞지 않음');
  for (const id of ok) for (const level of LEVELS) {
    const m = generate({ shape: id, style: 'contour', cell: level.cell, mix: level.mix, seed: 77 });
    // 고리 하나의 두께(= 길 너비)는 방향마다 다르다: 변형 전 두께 × 그 방향으로 늘어난 비율
    let min = Infinity;
    const c0 = m.cells[0];
    for (const c of m.cells.slice(1))
      min = Math.min(min, m.cell * Math.hypot(c.x - c0.x, c.y - c0.y) / Math.hypot(c.raw[0] - c0.raw[0], c.raw[1] - c0.raw[1]));
    assert.ok(min > 2.6, `${id}/${level.id}: 길이 너무 좁음 (${min.toFixed(2)}mm)`);
  }
});

test('분자 모형: 모든 원자가 미로 안에 들어 있고 기호가 붙는다', () => {
  for (const k of SHAPES.filter((s) => s.mol)) for (const style of k.styles) for (const level of LEVELS) {
    const m = generate({ shape: k.id, style, cell: level.cell, mix: level.mix, seed: 31 });
    assert.strictEqual(m.labels.length, k.atoms.length);
    m.atoms.forEach((a, i) => {
      const n = m.cells.filter((c) => c.atom === i).length;
      assert.ok(n >= 4, `${k.id}/${style}/${level.id}: ${a.sym} 원자에 칸이 ${n}개뿐`);
      assert.ok(/^#[0-9a-f]{6}$/.test(a.tint), `${k.id}: ${a.sym} 색 없음`);
    });
  }
});

test('로봇: 50가지가 모두 서로 다르게 생겼다', () => {
  const robots = FRAMES.filter((f) => f.group === 'robot');
  assert.strictEqual(robots.length, 50);
  const b = { x0: 0, y0: 0, x1: 130, y1: 136, w: 130, h: 136, cx: 65, cy: 68 };
  assert.strictEqual(new Set(robots.map((r) => r.draw(b, 3))).size, 50);
  assert.strictEqual(new Set(robots.map((r) => r.name)).size, 50);
  // 이웃한 번호끼리는 부품이 넷 이상 달라서 한눈에 구별된다
  for (let i = 1; i < robots.length; i++) {
    const a = robots[i - 1].parts, c = robots[i].parts;
    assert.ok(Object.keys(a).filter((k) => a[k] !== c[k]).length >= 4, `${robots[i].name}: 앞 번호와 너무 비슷함`);
  }
  // 그림은 정해 둔 자리(zones) 밖으로 나가지 않는다
  for (const r of robots) for (const z of r.zones(b)) {
    assert.ok(z.x0 >= b.x0 - 22 && z.x1 <= b.x1 + 22 && z.y0 >= b.y0 - 48 && z.y1 <= b.y1 + 21, r.id + ': 그림 자리가 너무 큼');
    assert.ok(!/NaN|undefined/.test(r.draw(b, 3)), r.id);
  }
});
