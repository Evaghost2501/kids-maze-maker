/*
 * 미로 생성 핵심 로직 (브라우저 / Node 공용)
 *
 * 정합성 보장 방식
 *  1. 모양(마스크) 안에서 서로 이어진 가장 큰 칸 덩어리만 사용한다.
 *  2. 그 칸들 위에 "신장 트리"를 만든다 → 모든 칸이 이어지고, 길은 딱 하나.
 *  3. 화면에 실제로 그려지는 벽 선분만 가지고 다시 길찾기를 해서
 *     (verify) 출발→도착이 가능하고, 바깥으로 새는 곳이 없는지 확인한다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MazeCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- 난수 (시드 고정 → 같은 번호면 같은 미로) ----------
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- 모양 도우미 (u, v 는 0~1, v 는 아래 방향) ----------
  const ell = (cx, cy, rx, ry) => (u, v) =>
    ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 <= 1;
  const rect = (x1, y1, x2, y2) => (u, v) => u >= x1 && u <= x2 && v >= y1 && v <= y2;
  const poly = (...pts) => (u, v) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > v !== yj > v && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  const any = (...fs) => (u, v) => fs.some((f) => f(u, v));

  const starPts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.53 : 0.27;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    starPts.push([0.5 + r * Math.cos(a), 0.55 + r * Math.sin(a)]);
  }

  // aspect = 가로 / 세로
  const SHAPES = [
    { id: 'rect', name: '네모', icon: '⬛', aspect: 186 / 222, test: () => true },
    { id: 'circle', name: '동그라미', icon: '⚫', aspect: 1, test: ell(0.5, 0.5, 0.5, 0.5) },
    {
      id: 'heart', name: '하트', icon: '❤️', aspect: 1.05,
      test: (u, v) => {
        const x = (u - 0.5) * 2.32;
        const y = 1.22 - v * 2.25;
        return (x * x + y * y - 1) ** 3 - x * x * y * y * y <= 0;
      },
    },
    { id: 'star', name: '별', icon: '⭐', aspect: 1, test: poly(...starPts) },
    {
      id: 'fish', name: '물고기', icon: '🐟', aspect: 1.45,
      test: any(ell(0.4, 0.5, 0.4, 0.46), poly([0.68, 0.5], [1, 0.08], [1, 0.92])),
    },
    {
      id: 'house', name: '집', icon: '🏠', aspect: 1,
      test: any(poly([0, 0.46], [0.5, 0], [1, 0.46]), rect(0.1, 0.44, 0.9, 1), rect(0.7, 0.06, 0.84, 0.4)),
    },
    {
      id: 'tree', name: '나무', icon: '🌳', aspect: 0.85,
      test: any(ell(0.5, 0.37, 0.5, 0.37), rect(0.36, 0.6, 0.64, 1)),
    },
    {
      id: 'rocket', name: '로켓', icon: '🚀', aspect: 0.7,
      test: any(
        ell(0.5, 0.45, 0.3, 0.45),
        poly([0.26, 0.55], [0, 0.98], [0.4, 0.86]),
        poly([0.74, 0.55], [1, 0.98], [0.6, 0.86]),
        rect(0.36, 0.8, 0.64, 1)
      ),
    },
    {
      id: 'cat', name: '고양이', icon: '🐱', aspect: 1.05,
      test: any(
        ell(0.5, 0.6, 0.5, 0.4),
        poly([0.03, 0.55], [0.06, 0], [0.45, 0.25]),
        poly([0.97, 0.55], [0.94, 0], [0.55, 0.25])
      ),
    },
    {
      id: 'mushroom', name: '버섯', icon: '🍄', aspect: 1,
      test: any((u, v) => v <= 0.56 && ell(0.5, 0.52, 0.5, 0.52)(u, v), rect(0.32, 0.5, 0.68, 1)),
    },
    {
      id: 'cloud', name: '구름', icon: '☁️', aspect: 1.5,
      test: any(ell(0.26, 0.62, 0.26, 0.36), ell(0.52, 0.44, 0.28, 0.44), ell(0.78, 0.64, 0.22, 0.34), rect(0.26, 0.6, 0.78, 0.98)),
    },
    {
      id: 'butterfly', name: '나비', icon: '🦋', aspect: 1.15,
      test: any(
        ell(0.26, 0.32, 0.26, 0.32), ell(0.74, 0.32, 0.26, 0.32),
        ell(0.3, 0.74, 0.22, 0.26), ell(0.7, 0.74, 0.22, 0.26),
        ell(0.5, 0.5, 0.09, 0.44)
      ),
    },
    {
      id: 'car', name: '자동차', icon: '🚗', aspect: 1.6,
      test: any(
        rect(0, 0.42, 1, 0.8),
        poly([0.16, 0.44], [0.28, 0.05], [0.7, 0.05], [0.84, 0.44]),
        ell(0.24, 0.8, 0.14, 0.2), ell(0.76, 0.8, 0.14, 0.2)
      ),
    },
    {
      id: 'apple', name: '사과', icon: '🍎', aspect: 1,
      test: any(ell(0.5, 0.6, 0.48, 0.4), rect(0.45, 0.02, 0.56, 0.3), ell(0.72, 0.13, 0.17, 0.09)),
    },
  ];

  const LEVELS = [
    { id: 'easy', name: '쉬움 (4~5세)', cell: 17 },
    { id: 'normal', name: '보통 (6~7세)', cell: 12 },
    { id: 'hard', name: '어려움 (8~9세)', cell: 8.5 },
    { id: 'expert', name: '아주 어려움 (10세+)', cell: 6.2 },
  ];

  const MAX_W = 186; // mm, A4 안쪽 영역
  const MAX_H = 222;

  // ---------- 마스크 만들기 ----------
  function buildMask(shape, cols, rows) {
    const raw = new Uint8Array(cols * rows);
    const S = 3;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        let hit = 0;
        for (let sy = 0; sy < S; sy++)
          for (let sx = 0; sx < S; sx++)
            if (shape.test((x + (sx + 0.5) / S) / cols, (y + (sy + 0.5) / S) / rows)) hit++;
        if (hit * 2 > S * S) raw[y * cols + x] = 1;
      }
    // 가장 큰 연결 덩어리만 남긴다 (떨어진 조각에는 들어갈 수 없으므로)
    const label = new Int32Array(cols * rows).fill(-1);
    let best = -1, bestSize = 0, n = 0;
    for (let i = 0; i < raw.length; i++) {
      if (!raw[i] || label[i] !== -1) continue;
      let size = 0;
      const stack = [i];
      label[i] = n;
      while (stack.length) {
        const c = stack.pop();
        size++;
        for (const nb of neighbors(c, cols, rows)) {
          if (raw[nb] && label[nb] === -1) { label[nb] = n; stack.push(nb); }
        }
      }
      if (size > bestSize) { bestSize = size; best = n; }
      n++;
    }
    const mask = new Uint8Array(cols * rows);
    for (let i = 0; i < raw.length; i++) if (label[i] === best) mask[i] = 1;
    return mask;
  }

  function neighbors(i, cols, rows) {
    const x = i % cols, y = (i / cols) | 0, out = [];
    if (x > 0) out.push(i - 1);
    if (x < cols - 1) out.push(i + 1);
    if (y > 0) out.push(i - cols);
    if (y < rows - 1) out.push(i + cols);
    return out;
  }

  // 두 이웃 칸 사이가 뚫려 있는가 (maze 자료구조 기준)
  function isOpen(m, a, b) {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    if (hi - lo === 1) return m.right[lo] === 1;
    if (hi - lo === m.cols) return m.down[lo] === 1;
    return false;
  }

  function bfs(m, from, openFn) {
    const dist = new Int32Array(m.cols * m.rows).fill(-1);
    const prev = new Int32Array(m.cols * m.rows).fill(-1);
    dist[from] = 0;
    const q = [from];
    let last = from;
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      last = c;
      for (const nb of neighbors(c, m.cols, m.rows)) {
        if (m.mask[nb] && dist[nb] === -1 && openFn(c, nb)) {
          dist[nb] = dist[c] + 1;
          prev[nb] = c;
          q.push(nb);
        }
      }
    }
    return { dist, prev, far: last, count: q.length };
  }

  // ---------- 미로 생성 ----------
  function generate(opts) {
    const shape = SHAPES.find((s) => s.id === opts.shape) || SHAPES[0];
    const cell = opts.cell || 12;
    const seed = opts.seed >>> 0;
    const rnd = mulberry32(seed);

    const W = Math.min(MAX_W, MAX_H * shape.aspect);
    const H = W / shape.aspect;
    const cols = Math.max(5, Math.floor(W / cell));
    const rows = Math.max(5, Math.floor(H / cell));

    const m = {
      shape: shape.id, seed, cell, cols, rows,
      mask: buildMask(shape, cols, rows),
      right: new Uint8Array(cols * rows), // 1 이면 (x,y)-(x+1,y) 사이가 뚫림
      down: new Uint8Array(cols * rows), //  1 이면 (x,y)-(x,y+1) 사이가 뚫림
    };

    const cells = [];
    for (let i = 0; i < m.mask.length; i++) if (m.mask[i]) cells.push(i);

    // 깊이 우선 탐색으로 신장 트리 만들기
    const seen = new Uint8Array(cols * rows);
    const first = cells[(rnd() * cells.length) | 0];
    seen[first] = 1;
    const stack = [first];
    while (stack.length) {
      const c = stack[stack.length - 1];
      const cand = neighbors(c, cols, rows).filter((nb) => m.mask[nb] && !seen[nb]);
      if (!cand.length) { stack.pop(); continue; }
      const nb = cand[(rnd() * cand.length) | 0];
      const lo = Math.min(c, nb);
      if (Math.abs(c - nb) === 1) m.right[lo] = 1;
      else m.down[lo] = 1;
      seen[nb] = 1;
      stack.push(nb);
    }

    // 출발/도착: 미로 안에서 서로 가장 먼 두 칸 (트리의 지름)
    const open = (a, b) => isOpen(m, a, b);
    const a = bfs(m, first, open).far;
    const r = bfs(m, a, open);
    let start = a, end = r.far;
    const path = [];
    for (let c = end; c !== -1; c = r.prev[c]) path.push(c);
    // 출발이 위쪽(같으면 왼쪽)에 오도록
    const key = (i) => ((i / cols) | 0) * cols + (i % cols);
    if (key(start) > key(end)) { [start, end] = [end, start]; } else path.reverse();
    m.start = start;
    m.end = end;
    m.solution = path;
    m.cellCount = cells.length;
    return m;
  }

  // ---------- 그릴 벽 선분 (격자 단위 좌표, 이어지는 선분은 합침) ----------
  function walls(m) {
    const { cols, rows, mask } = m;
    const H = new Set(), V = new Set(); // 단위 선분: "x,y" → (x,y)에서 오른쪽/아래로 1칸
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        if (!mask[i]) continue;
        if (y === 0 || !mask[i - cols]) H.add(x + ',' + y);
        if (x === 0 || !mask[i - 1]) V.add(x + ',' + y);
        if (x === cols - 1 || !mask[i + 1] || !m.right[i]) V.add(x + 1 + ',' + y);
        if (y === rows - 1 || !mask[i + cols] || !m.down[i]) H.add(x + ',' + (y + 1));
      }
    const segs = [];
    for (let y = 0; y <= rows; y++) {
      let s = -1;
      for (let x = 0; x <= cols; x++) {
        const on = x < cols && H.has(x + ',' + y);
        if (on && s < 0) s = x;
        if (!on && s >= 0) { segs.push([s, y, x, y]); s = -1; }
      }
    }
    for (let x = 0; x <= cols; x++) {
      let s = -1;
      for (let y = 0; y <= rows; y++) {
        const on = y < rows && V.has(x + ',' + y);
        if (on && s < 0) s = y;
        if (!on && s >= 0) { segs.push([x, s, x, y]); s = -1; }
      }
    }
    return segs;
  }

  // ---------- 검증: "그려지는 벽"만 보고 실제로 풀 수 있는지 확인 ----------
  function verify(m, segs) {
    segs = segs || walls(m);
    const errors = [];
    const { cols, rows, mask } = m;
    const H = new Set(), V = new Set();
    for (const [x1, y1, x2, y2] of segs) {
      if (y1 === y2) for (let x = x1; x < x2; x++) H.add(x + ',' + y1);
      else for (let y = y1; y < y2; y++) V.add(x1 + ',' + y);
    }
    // 그림에서 a → b 로 펜이 지나갈 수 있는가
    const passable = (a, b) => {
      const lo = Math.min(a, b), hi = Math.max(a, b);
      const x = hi % cols, y = (hi / cols) | 0;
      return hi - lo === 1 ? !V.has(x + ',' + y) : !H.has(x + ',' + y);
    };

    let total = 0, links = 0;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        if (!mask[i]) continue;
        total++;
        // 미로 바깥으로 새는 틈이 없어야 한다
        const leak =
          ((y === 0 || !mask[i - cols]) && !H.has(x + ',' + y)) ||
          ((y === rows - 1 || !mask[i + cols]) && !H.has(x + ',' + (y + 1))) ||
          ((x === 0 || !mask[i - 1]) && !V.has(x + ',' + y)) ||
          ((x === cols - 1 || !mask[i + 1]) && !V.has(x + 1 + ',' + y));
        if (leak) errors.push('바깥으로 뚫린 칸: ' + x + ',' + y);
        if (x < cols - 1 && mask[i + 1] && passable(i, i + 1)) links++;
        if (y < rows - 1 && mask[i + cols] && passable(i, i + cols)) links++;
      }

    if (!mask[m.start] || !mask[m.end]) errors.push('출발/도착이 미로 밖에 있음');
    if (m.start === m.end) errors.push('출발과 도착이 같은 칸');

    const r = bfs(m, m.start, passable);
    if (r.dist[m.end] < 0) errors.push('출발에서 도착까지 갈 수 없음');
    if (r.count !== total) errors.push('닿을 수 없는 칸이 있음');
    if (links !== total - 1) errors.push('길이 하나가 아님 (고리 또는 끊김)');

    // 정답 경로가 그림 위에서 실제로 이어지는가
    const s = m.solution;
    if (!s.length || s[0] !== m.start || s[s.length - 1] !== m.end) errors.push('정답 경로의 양 끝이 틀림');
    for (let k = 1; k < s.length; k++) {
      const d = Math.abs(s[k] - s[k - 1]);
      const sameRow = ((s[k] / cols) | 0) === ((s[k - 1] / cols) | 0);
      if (!((d === 1 && sameRow) || d === cols) || !passable(s[k], s[k - 1])) {
        errors.push('정답 경로가 벽을 지나감');
        break;
      }
    }
    if (r.dist[m.end] >= 0 && r.dist[m.end] !== s.length - 1) errors.push('정답 경로 길이가 맞지 않음');

    return { ok: errors.length === 0, errors, steps: s.length - 1 };
  }

  return { SHAPES, LEVELS, generate, walls, verify, mulberry32 };
});
