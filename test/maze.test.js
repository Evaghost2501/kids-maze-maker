const test = require('node:test');
const assert = require('node:assert');
const { SHAPES, LEVELS, generate, walls, verify } = require('../maze.js');

test('모든 모양 × 난이도 × 시드 50개: 그려진 벽 기준으로 풀 수 있고 길은 하나', () => {
  let n = 0;
  for (const shape of SHAPES)
    for (const level of LEVELS)
      for (let seed = 1; seed <= 50; seed++) {
        const m = generate({ shape: shape.id, cell: level.cell, seed: seed * 7919 });
        const v = verify(m, walls(m));
        assert.ok(v.ok, `${shape.id}/${level.id}/${seed}: ${v.errors.join('; ')}`);
        assert.ok(m.cellCount >= 20, `${shape.id}/${level.id}: 칸이 너무 적음 (${m.cellCount})`);
        assert.ok(v.steps >= 8, `${shape.id}/${level.id}/${seed}: 길이 너무 짧음 (${v.steps})`);
        n++;
      }
  assert.strictEqual(n, SHAPES.length * LEVELS.length * 50);
});

test('같은 시드는 같은 미로', () => {
  const a = generate({ shape: 'heart', cell: 12, seed: 42 });
  const b = generate({ shape: 'heart', cell: 12, seed: 42 });
  assert.deepStrictEqual(walls(a), walls(b));
  assert.deepStrictEqual(a.solution, b.solution);
});

test('검증기가 실제로 오류를 잡아낸다', () => {
  const m = generate({ shape: 'rect', cell: 12, seed: 5 });
  const segs = walls(m);
  // 정답 경로 중간을 벽으로 막으면 실패해야 한다
  const a = m.solution[3], b = m.solution[4];
  const hi = Math.max(a, b), x = hi % m.cols, y = (hi / m.cols) | 0;
  const block = Math.abs(a - b) === 1 ? [x, y, x, y + 1] : [x, y, x + 1, y];
  assert.strictEqual(verify(m, [...segs, block]).ok, false);
  // 벽 하나를 없애면 (고리 또는 바깥 틈) 실패해야 한다
  assert.strictEqual(verify(m, segs.slice(1)).ok, false);
});
