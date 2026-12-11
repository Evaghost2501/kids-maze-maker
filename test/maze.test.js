const test = require('node:test');
const assert = require('node:assert');
const { SHAPES, STYLES, LEVELS, generate, drawn, wallLines, pathPoints, verify } = require('../maze.js');

const combos = [];
for (const style of STYLES)
  for (const shape of style.id === 'polar' ? [SHAPES[1]] : SHAPES)
    for (const level of LEVELS) combos.push({ style, shape, level });
const make = (c, seed) => generate({ shape: c.shape.id, style: c.style.id, cell: c.level.cell, mix: c.level.mix, seed });
const tag = (c, seed) => `${c.style.id}/${c.shape.id}/${c.level.id}/${seed}`;

test('모든 길 모양 × 모양 × 난이도: 입구→출구로 풀 수 있고 길은 하나', () => {
  for (const c of combos)
    for (let s = 1; s <= 12; s++) {
      const seed = s * 7919;
      const m = make(c, seed);
      const v = verify(m, drawn(m));
      assert.ok(v.ok, `${tag(c, seed)}: ${v.errors.join('; ')}`);
      assert.ok(m.cellCount >= 15, `${tag(c, seed)}: 칸이 너무 적음 (${m.cellCount})`);
      // 모양이 조각나서 일부만 남지 않았는지: 같은 모양의 네모 길 미로와 넓이가 비슷해야 한다
      if (s === 1 && c.style.id !== 'polar') {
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
    for (let s = 1; s <= 4; s++) {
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
