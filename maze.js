/*
 * 미로 생성 핵심 로직 (브라우저 / Node 공용)
 *
 * 미로는 "칸(cell)"과 칸 사이의 "벽(wall)"으로 이루어진 그래프다.
 * 네모·벌집·세모·물결·원형 모두 같은 자료구조를 쓴다.
 *
 * 정합성 보장 방식
 *  1. 모양 안에서 서로 이어진 가장 큰 칸 덩어리만 사용한다.
 *  2. 그 칸들 위에 "신장 트리"를 만든다 → 모든 칸이 이어지고, 길은 딱 하나.
 *  3. 바깥 벽 두 곳만 뚫어 입구와 출구를 만든다.
 *  4. 화면에 실제로 그려지는 벽 목록만 가지고 다시 길찾기를 해서 (verify)
 *     입구→출구가 가능하고, 다른 틈이 없는지 확인한다.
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

  const MAX_W = 166; // mm, A4 안쪽 영역 (IN/OUT 화살표와 그림 자리를 남긴다)
  const MAX_H = 198;

  // aspect = 가로 / 세로
  const SHAPES = [
    { id: 'rect', name: '네모', icon: '⬛', aspect: MAX_W / MAX_H, test: () => true },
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

  SHAPES.forEach((s) => { s.group = 'basic'; });

  // 선분까지의 거리 (굵은 획 글자를 만들 때 사용)
  function segDist(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
  }
  // 알파벳: 가로 4 × 세로 6 눈금 위의 획(꺾은선)으로 정의하고 굵게 칠한다
  const O = [[1.2, 0], [2.8, 0], [4, 1.3], [4, 4.7], [2.8, 6], [1.2, 6], [0, 4.7], [0, 1.3], [1.2, 0]];
  const Pp = [[0, 6], [0, 0], [2.7, 0], [4, 1], [4, 2.4], [2.7, 3.4], [0, 3.4]];
  const LETTERS = {
    A: [[[0, 6], [2, 0], [4, 6]], [[1, 3.9], [3, 3.9]]],
    B: [[[0, 0], [0, 6]], [[0, 0], [2.6, 0], [3.7, 0.8], [3.7, 2.1], [2.6, 2.9], [0, 2.9]], [[2.6, 2.9], [4, 3.8], [4, 5.1], [2.8, 6], [0, 6]]],
    C: [[[4, 1.2], [3, 0], [1.2, 0], [0, 1.3], [0, 4.7], [1.2, 6], [3, 6], [4, 4.8]]],
    D: [[[0, 0], [0, 6]], [[0, 0], [2.2, 0], [4, 1.6], [4, 4.4], [2.2, 6], [0, 6]]],
    E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]],
    F: [[[4, 0], [0, 0], [0, 6]], [[0, 3], [3, 3]]],
    G: [[[4, 1.2], [3, 0], [1.2, 0], [0, 1.3], [0, 4.7], [1.2, 6], [3, 6], [4, 4.8], [4, 3.2], [2.2, 3.2]]],
    H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
    I: [[[0.6, 0], [3.4, 0]], [[2, 0], [2, 6]], [[0.6, 6], [3.4, 6]]],
    J: [[[1.6, 0], [4, 0]], [[3.2, 0], [3.2, 4.6], [2.2, 6], [1, 6], [0, 4.6]]],
    K: [[[0, 0], [0, 6]], [[4, 0], [0, 3.4]], [[1.4, 2.3], [4, 6]]],
    L: [[[0, 0], [0, 6], [4, 6]]],
    M: [[[0, 6], [0, 0], [2, 3.4], [4, 0], [4, 6]]],
    N: [[[0, 6], [0, 0], [4, 6], [4, 0]]],
    O: [O],
    P: [Pp],
    Q: [O, [[2.4, 4], [4.2, 6.2]]],
    R: [Pp, [[2, 3.4], [4, 6]]],
    S: [[[4, 1.1], [3, 0], [1.1, 0], [0, 1], [0, 2], [1, 2.9], [3, 3.1], [4, 4], [4, 5], [2.9, 6], [1, 6], [0, 4.9]]],
    T: [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
    U: [[[0, 0], [0, 4.6], [1.2, 6], [2.8, 6], [4, 4.6], [4, 0]]],
    V: [[[0, 0], [2, 6], [4, 0]]],
    W: [[[0, 0], [1, 6], [2, 2.4], [3, 6], [4, 0]]],
    X: [[[0, 0], [4, 6]], [[4, 0], [0, 6]]],
    Y: [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
    Z: [[[0, 0], [4, 0], [0, 6], [4, 6]]],
  };
  const LT = 1.35; // 획 굵기 (눈금 단위)
  const NO_POLAR = ['square', 'hex', 'tri', 'wave'];
  Object.keys(LETTERS).forEach((ch) => {
    const strokes = LETTERS[ch];
    SHAPES.push({
      id: 'letter-' + ch, name: '알파벳 ' + ch, icon: ch, group: 'alpha', aspect: (4 + LT) / (6 + LT), styles: NO_POLAR,
      test: (u, v) => {
        const x = u * (4 + LT) - LT / 2, y = v * (6 + LT) - LT / 2;
        for (const st of strokes) for (let i = 1; i < st.length; i++) if (segDist(x, y, st[i - 1], st[i]) <= LT / 2) return true;
        return false;
      },
    });
  });

  // 주기율표 (18족 × 7주기). 원소 하나가 n×n 칸이 된다.
  const PTABLE = [
    'H,,,,,,,,,,,,,,,,,He', 'Li,Be,,,,,,,,,,,B,C,N,O,F,Ne', 'Na,Mg,,,,,,,,,,,Al,Si,P,S,Cl,Ar',
    'K,Ca,Sc,Ti,V,Cr,Mn,Fe,Co,Ni,Cu,Zn,Ga,Ge,As,Se,Br,Kr', 'Rb,Sr,Y,Zr,Nb,Mo,Tc,Ru,Rh,Pd,Ag,Cd,In,Sn,Sb,Te,I,Xe',
    'Cs,Ba,La,Hf,Ta,W,Re,Os,Ir,Pt,Au,Hg,Tl,Pb,Bi,Po,At,Rn', 'Fr,Ra,Ac,Rf,Db,Sg,Bh,Hs,Mt,Ds,Rg,Cn,Nh,Fl,Mc,Lv,Ts,Og',
  ].map((r) => r.split(','));
  SHAPES.push(
    {
      id: 'ptable', name: '주기율표', icon: '⚗️', group: 'science', aspect: 18 / 7, styles: ['square'], snap: 18,
      test: (u, v) => !!PTABLE[Math.min(6, Math.floor(v * 7))][Math.min(17, Math.floor(u * 18))],
    },
    {
      id: 'moon', name: '초승달', icon: '🌙', group: 'space', aspect: 0.9, styles: NO_POLAR,
      test: (u, v) => ell(0.5, 0.5, 0.5, 0.5)(u, v) && !ell(0.78, 0.42, 0.44, 0.42)(u, v),
    },
    // 꾸밈 미로의 몸통으로 쓰는 단순한 모양들
    { id: 'box', name: '네모', group: 'part', aspect: 1, test: () => true },
    { id: 'tall', name: '네모', group: 'part', aspect: 0.64, test: () => true },
    { id: 'ellipse', name: '타원', group: 'part', aspect: 1.5, test: ell(0.5, 0.5, 0.5, 0.5) },
    // 공룡 몸통: 모서리가 둥근 통통한 모양 (타원보다 넓어서 미로가 커진다)
    { id: 'dinobody', name: '공룡', group: 'part', aspect: 1.15, test: (u, v) => Math.abs(2 * u - 1) ** 2.6 + Math.abs(2 * v - 1) ** 2.6 <= 1 },
    { id: 'disc', name: '원반', group: 'part', aspect: 1.7, test: ell(0.5, 0.5, 0.5, 0.5) },
    { id: 'robobody', name: '로봇', group: 'part', aspect: 0.95, test: () => true },
    { id: 'card', name: '카드', group: 'part', aspect: 0.94, test: () => true },
    { id: 'rocketbody', name: '로켓', group: 'part', aspect: 0.78, test: () => true }
  );

  // 길 모양 (칸의 생김새)
  const STYLES = [
    { id: 'square', name: '네모 길', short: '네모 길', icon: '▦' },
    { id: 'hex', name: '벌집 길', short: '벌집 길', icon: '⬡' },
    { id: 'tri', name: '세모 길', short: '세모 길', icon: '△' },
    { id: 'wave', name: '꼬불꼬불 곡선 길', short: '곡선 길', icon: '〰️' },
    { id: 'polar', name: '동글동글 원형 길', short: '원형 길', icon: '◎' },
  ];

  // cell = 길 너비(mm), mix = 갈림길을 얼마나 많이 섞을지 (클수록 헷갈리는 긴 샛길이 늘어남)
  const LEVELS = [
    { id: 'easy', name: '쉬움 (4~5세)', cell: 17, mix: 0 },
    { id: 'normal', name: '보통 (6~7세)', cell: 12, mix: 0.03 },
    { id: 'hard', name: '어려움 (8~9세)', cell: 8.5, mix: 0.07 },
    { id: 'expert', name: '아주 어려움 (10세+)', cell: 6.2, mix: 0.1 },
    { id: 'master', name: '최고 난이도 (도전!)', cell: 5, mix: 0.14 },
    { id: 'doctor', name: '미로 박사 (어른도 어려워요)', cell: 4.2, mix: 0.18 },
  ];

  // ---------- 격자 만들기 ----------
  // 다각형 칸들을 만든다 (네모 / 벌집 / 세모)
  // 꼭짓점은 정수 격자 좌표(ix, iy)로 만들고 key 에 그대로 써서, 이웃한 칸의 변이 오차 없이 정확히 맞물리게 한다.
  function polygons(style, W, H, c) {
    const out = [];
    let sx, sy;
    if (style === 'hex') {
      const s = c * 0.635, w = Math.sqrt(3) * s;
      sx = w / 2; sy = s / 2;
      const cols = Math.max(3, Math.floor((W - w / 2) / w));
      const rows = Math.max(3, Math.floor((H - 2 * s) / (1.5 * s)) + 1);
      for (let r = 0; r < rows; r++)
        for (let q = 0; q < cols; q++) {
          const x = 1 + 2 * q + (r & 1), y = 2 + 3 * r;
          out.push([[x + 1, y + 1], [x, y + 2], [x - 1, y + 1], [x - 1, y - 1], [x, y - 2], [x + 1, y - 1]]);
        }
    } else if (style === 'tri') {
      const t = Math.max(c * 1.3, 7.5);
      sx = t / 2; sy = (t * Math.sqrt(3)) / 2;
      const rows = Math.max(3, Math.floor(H / sy));
      const n = Math.max(5, Math.floor((W - t / 2) / (t / 2)));
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < n; i++) {
          if ((i + j) % 2 === 0) out.push([[i, j + 1], [i + 2, j + 1], [i + 1, j]]);
          else out.push([[i, j], [i + 2, j], [i + 1, j + 1]]);
        }
    } else {
      sx = sy = c;
      const cols = Math.max(4, Math.floor(W / c + 1e-6)), rows = Math.max(4, Math.floor(H / c + 1e-6));
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) out.push([[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]);
    }
    return out.map((p) => p.map(([ix, iy]) => {
      const v = [ix * sx, iy * sy];
      v.ix = ix; v.iy = iy;
      return v;
    }));
  }

  // 다각형 격자 + 모양 마스크 → { cells, walls }
  function polyGrid(style, shape, c, maxW, maxH) {
    const pad = style === 'wave' ? 10 : 0; // 물결로 휘면 조금 넓어지므로 미리 줄인다
    const W = Math.min(maxW - pad, (maxH - pad) * shape.aspect);
    const H = W / shape.aspect;
    if (shape.snap) c = W / (shape.snap * Math.max(1, Math.round(W / shape.snap / c))); // 칸이 원소 경계에 딱 맞도록
    const polys = polygons(style, W, H, c);

    let gw = 0, gh = 0;
    for (const p of polys) for (const [x, y] of p) { if (x > gw) gw = x; if (y > gh) gh = y; }

    const info = polys.map((p) => {
      let x = 0, y = 0;
      for (const v of p) { x += v[0]; y += v[1]; }
      x /= p.length; y /= p.length;
      let rad = 0, hit = shape.test(x / gw, y / gh) ? 1 : 0;
      for (const v of p) {
        rad = Math.max(rad, Math.hypot(v[0] - x, v[1] - y));
        if (shape.test((x + v[0]) / 2 / gw, (y + v[1]) / 2 / gh)) hit++;
      }
      return { x, y, rad, inside: hit * 2 > p.length + 1 };
    });

    // 같은 변을 나눠 쓰는 칸끼리 이웃
    const edges = new Map();
    polys.forEach((p, i) => {
      for (let k = 0; k < p.length; k++) {
        const a = p[k], b = p[(k + 1) % p.length];
        const key = a.ix + b.ix + ',' + (a.iy + b.iy); // 변의 가운데점 (정수라서 정확히 일치)
        let e = edges.get(key);
        if (!e) edges.set(key, (e = { pts: [[a[0], a[1]], [b[0], b[1]]], cells: [] }));
        e.cells.push(i);
      }
    });
    const nbr = polys.map(() => []);
    for (const e of edges.values())
      if (e.cells.length === 2 && info[e.cells[0]].inside && info[e.cells[1]].inside) {
        nbr[e.cells[0]].push(e.cells[1]);
        nbr[e.cells[1]].push(e.cells[0]);
      }

    // 가장 큰 연결 덩어리만 남긴다 (떨어진 조각에는 들어갈 수 없으므로)
    const label = new Int32Array(polys.length).fill(-1);
    let best = -1, bestSize = 0, n = 0;
    for (let i = 0; i < polys.length; i++) {
      if (!info[i].inside || label[i] !== -1) continue;
      let size = 0;
      const stack = [i];
      label[i] = n;
      while (stack.length) {
        const cur = stack.pop();
        size++;
        for (const nb of nbr[cur]) if (label[nb] === -1) { label[nb] = n; stack.push(nb); }
      }
      if (size > bestSize) { bestSize = size; best = n; }
      n++;
    }

    const index = new Int32Array(polys.length).fill(-1);
    const cells = [];
    for (let i = 0; i < polys.length; i++)
      if (label[i] === best) { index[i] = cells.length; cells.push({ x: info[i].x, y: info[i].y, rad: info[i].rad, poly: polys[i].map((v) => [v[0], v[1]]) }); }

    const walls = [];
    for (const e of edges.values()) {
      const ins = e.cells.map((i) => index[i]).filter((i) => i >= 0);
      if (!ins.length) continue;
      const [p, q] = e.pts;
      walls.push({ a: ins[0], b: ins.length === 2 ? ins[1] : -1, pts: [p, q], mid: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] });
    }
    let labels = null;
    if (shape.id === 'ptable') {
      const bw = gw / 18, bh = gh / 7;
      labels = [];
      PTABLE.forEach((row, r) => row.forEach((sym, q) => {
        if (sym) labels.push({ x: (q + 0.5) * bw, y: (r + 0.5) * bh, text: sym, size: Math.min(3.6, bw * 0.36) });
      }));
    }
    return { cells, walls, cell: c, labels };
  }

  // 원형(동심원) 격자 → { cells, walls }
  function polarGrid(c, R) {
    const K = Math.max(3, Math.floor(R / c));
    const w = R / K;
    const P = (r, a) => [R + r * Math.cos(a), R + r * Math.sin(a)];
    const arc = (r, a0, a1) => {
      const steps = Math.max(2, Math.ceil((a1 - a0) / (Math.PI / 60)));
      const pts = [];
      for (let s = 0; s <= steps; s++) pts.push(P(r, a0 + ((a1 - a0) * s) / steps));
      return pts;
    };

    const cells = [{ x: R, y: R, rad: w }];
    const walls = [];
    const count = [1, 6], base = [0, 1];
    for (let k = 2; k < K; k++) {
      let n = count[k - 1];
      if ((2 * Math.PI * k * w) / n > 1.7 * w) n *= 2;
      count.push(n);
      base.push(base[k - 1] + count[k - 1]);
    }
    for (let k = 1; k < K; k++) {
      const n = count[k], step = (2 * Math.PI) / n;
      for (let j = 0; j < n; j++) {
        const a0 = j * step, a1 = (j + 1) * step, id = base[k] + j;
        const [x, y] = P((k + 0.5) * w, (a0 + a1) / 2);
        cells.push({ x, y, rad: w * 0.8 });
        // 안쪽 고리와의 사이 (둥근 벽)
        const inner = k === 1 ? 0 : base[k - 1] + Math.floor((j * count[k - 1]) / n);
        walls.push({ a: id, b: inner, pts: arc(k * w, a0, a1), mid: P(k * w, (a0 + a1) / 2) });
        // 같은 고리의 옆 칸과의 사이 (곧은 벽)
        walls.push({ a: id, b: base[k] + ((j + 1) % n), pts: [P(k * w, a1), P((k + 1) * w, a1)], mid: P((k + 0.5) * w, a1) });
        // 맨 바깥 테두리
        if (k === K - 1) walls.push({ a: id, b: -1, pts: arc(R, a0, a1), mid: P(R, (a0 + a1) / 2) });
      }
    }
    return { cells, walls, cell: c, disc: { x: R, y: R, r: R } };
  }

  // ---------- 길찾기 ----------
  // passable(wallIndex) 가 참인 벽만 지나서 from 에서 퍼져 나간다
  function bfs(m, from, passable) {
    const n = m.cells.length;
    const dist = new Int32Array(n).fill(-1);
    const prev = new Int32Array(n).fill(-1);
    const via = new Int32Array(n).fill(-1);
    dist[from] = 0;
    const q = [from];
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      for (const { w, to } of m.adj[c]) {
        if (dist[to] === -1 && passable(w)) {
          dist[to] = dist[c] + 1;
          prev[to] = c;
          via[to] = w;
          q.push(to);
        }
      }
    }
    return { dist, prev, via, count: q.length };
  }

  // ---------- 미로 생성 ----------
  function generate(opts) {
    const shape = SHAPES.find((s) => s.id === opts.shape) || SHAPES[0];
    const style = (STYLES.find((s) => s.id === opts.style) || STYLES[0]).id;
    let cell = opts.cell || 12;
    const maxW = opts.maxW || MAX_W, maxH = opts.maxH || MAX_H;
    const mix = opts.mix || 0;
    const seed = opts.seed >>> 0;
    const rnd = mulberry32(seed);

    const g = style === 'polar' ? polarGrid(cell, Math.min(maxW, maxH) / 2) : polyGrid(style, shape, cell, maxW, maxH);
    cell = g.cell;
    const m = {
      labels: g.labels || null, disc: g.disc || null,
      style, shape: style === 'polar' ? 'circle' : shape.id, seed, cell,
      cells: g.cells, walls: g.walls,
      open: new Uint8Array(g.walls.length), // 1 이면 뚫린 곳 (그리지 않는 벽)
      adj: g.cells.map(() => []),
      warp: null,
    };
    const N = m.cells.length;
    const outer = []; // 바깥 테두리 벽 번호
    m.walls.forEach((wl, w) => {
      if (wl.b < 0) outer.push(w);
      else { m.adj[wl.a].push({ w, to: wl.b }); m.adj[wl.b].push({ w, to: wl.a }); }
    });

    // 물결 변형: x 는 y 에 따라, y 는 x 에 따라 살짝 밀린다 (기울기 < 1 이라 겹치지 않음)
    if (style === 'wave') {
      const wv = () => {
        const L1 = 55 + rnd() * 30, L2 = 24 + rnd() * 10;
        const p1 = rnd() * 6.283, p2 = rnd() * 6.283;
        const A1 = L1 * 0.07, A2 = L2 * 0.035;
        return (t) => A1 * Math.sin((6.283 * t) / L1 + p1) + A2 * Math.sin((6.283 * t) / L2 + p2);
      };
      const fx = wv(), fy = wv();
      m.warp = (p) => [p[0] + fx(p[1]), p[1] + fy(p[0])];
    }

    // 신장 트리 만들기 (growing tree: 대부분 가장 최근 칸에서, 가끔 아무 칸에서 뻗는다)
    const seen = new Uint8Array(N);
    const first = (rnd() * N) | 0;
    seen[first] = 1;
    const active = [first];
    while (active.length) {
      const idx = rnd() < mix ? (rnd() * active.length) | 0 : active.length - 1;
      const cand = m.adj[active[idx]].filter((e) => !seen[e.to]);
      if (!cand.length) { active.splice(idx, 1); continue; }
      const e = cand[(rnd() * cand.length) | 0];
      m.open[e.w] = 1;
      seen[e.to] = 1;
      active.push(e.to);
    }

    // 미로가 차지하는 범위
    const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const wl of m.walls) for (const p of wl.pts) {
      box.x0 = Math.min(box.x0, p[0]); box.x1 = Math.max(box.x1, p[0]);
      box.y0 = Math.min(box.y0, p[1]); box.y1 = Math.max(box.y1, p[1]);
    }
    box.w = box.x1 - box.x0; box.h = box.y1 - box.y0;
    box.cx = (box.x0 + box.x1) / 2; box.cy = (box.y0 + box.y1) / 2;
    m.box = box;
    // 미로 바깥 그림(꾸밈)이 차지하는 자리 → 입구·출구 표시는 여기를 피한다
    const zones = opts.zones ? opts.zones(box, cell) : [];
    m.zones = zones;

    // 입구·출구 표시: 벽에서 바깥쪽으로  화살표 → 큼직한 캐릭터 그림  순서로 놓고, IN/OUT 글자는 그림 위(또는 아래)에 붙인다
    const E = 19; // 캐릭터 그림 지름(mm). 이야기를 알아보기 쉽게 크게
    m.markSize = E;
    const geo = (w, label) => {
      const wl = m.walls[w], c = m.cells[wl.a];
      const p = wl.pts[0], q = wl.pts[wl.pts.length - 1];
      let nx = -(q[1] - p[1]), ny = q[0] - p[0];
      const len = Math.hypot(nx, ny) || 1;
      nx /= len; ny /= len;
      if ((wl.mid[0] - c.x) * nx + (wl.mid[1] - c.y) * ny < 0) { nx = -nx; ny = -ny; }
      const at = (d) => [wl.mid[0] + nx * d, wl.mid[1] + ny * d];
      const emoji = at(6.3 + 0.8 + E / 2);
      // 글자는 미로에서 먼 쪽에: 표시가 미로 아래에 있으면 그림 아래, 아니면 그림 위
      const text = [emoji[0], emoji[1] + (ny > 0.5 ? 1 : -1) * (E / 2 + 2.7)];
      return { label, n: [nx, ny], near: at(1.3), far: at(6.3), text, textR: 4.2, emoji };
    };
    const geos = new Map(outer.map((w) => [w, geo(w, 'OUT')]));
    const inZone = (p, r) => zones.some((z) => p[0] > z.x0 - r && p[0] < z.x1 + r && p[1] > z.y0 - r && p[1] < z.y1 + r);
    const free = (w) => {
      const g2 = geos.get(w);
      return !inZone(g2.emoji, E / 2) && !inZone(g2.text, g2.textR) && !inZone(g2.far, 1.5);
    };
    // 표시가 미로의 다른 부분을 얼마나 침범하는가 (0 이면 전혀 겹치지 않음)
    const overlap = (w) => {
      const g2 = geos.get(w);
      let worst = 0;
      for (const c of m.cells) {
        worst = Math.max(worst, E / 2 + c.rad * 0.75 - Math.hypot(c.x - g2.emoji[0], c.y - g2.emoji[1]));
        worst = Math.max(worst, g2.textR + c.rad * 0.75 - Math.hypot(c.x - g2.text[0], c.y - g2.text[1]));
      }
      return worst;
    };
    const enough = (list) => new Set(list.map((w) => m.walls[w].a)).size >= 2;
    const freeList = outer.filter(free);
    const pool = enough(freeList) ? freeList : outer;
    const scored = pool.map((w) => ({ w, o: overlap(w) })).sort((p1, p2) => p1.o - p2.o);
    let cand = scored.filter((k) => k.o <= 0).map((k) => k.w);
    m.tier = pool === freeList ? 0 : 2; // 0: 겹침 없음, 1: 미로와 조금 겹침, 2: 꾸밈 그림을 피하지 못함
    if (!enough(cand)) {
      // 완전히 빈 자리가 모자라면 가장 덜 겹치는 자리들 중에서 고른다
      if (m.tier === 0) m.tier = 1;
      let take = Math.max(6, Math.ceil(scored.length * 0.15));
      do { cand = scored.slice(0, take).map((k) => k.w); take += 4; } while (!enough(cand) && take < scored.length + 4);
    }
    const candCell = new Uint8Array(N);
    for (const w of cand) candCell[m.walls[w].a] = 1;

    // 서로 가장 먼 두 테두리 칸을 입구/출구로
    const isOpen = (w) => m.open[w] === 1;
    // (길이 멀수록 좋지만, 종이 위에서도 서로 떨어져 있도록 거리를 함께 본다)
    let span = 1;
    for (const c of m.cells) span = Math.max(span, Math.hypot(c.x - m.cells[0].x, c.y - m.cells[0].y));
    const farthest = (r, not) => {
      let bestC = -1, bestScore = -1;
      for (let i = 0; i < N; i++) {
        if (!candCell[i] || i === not) continue;
        const apart = not < 0 ? 1 : Math.min(1, Math.hypot(m.cells[i].x - m.cells[not].x, m.cells[i].y - m.cells[not].y) / (0.6 * span));
        const score = r.dist[i] * (0.35 + 0.65 * apart);
        if (score > bestScore) { bestScore = score; bestC = i; }
      }
      return bestC;
    };
    const A = farthest(bfs(m, m.walls[cand[0]].a, isOpen), -1);
    const B = farthest(bfs(m, A, isOpen), A);
    const pick = (cellIdx, avoid) => {
      const mine = cand.filter((w) => m.walls[w].a === cellIdx);
      const far = avoid ? mine.filter((w) => {
        const p = geos.get(w).emoji;
        return Math.hypot(p[0] - avoid[0], p[1] - avoid[1]) >= E + 8;
      }) : mine;
      const list = far.length ? far : mine;
      return list[(rnd() * list.length) | 0];
    };
    let entry = pick(A, null);
    let exit = pick(B, geos.get(entry).emoji);
    // 출발이 위쪽(같으면 왼쪽)에 오도록
    const pe = geos.get(entry).emoji, px = geos.get(exit).emoji;
    if (pe[1] > px[1] + 0.01 || (Math.abs(pe[1] - px[1]) <= 0.01 && pe[0] > px[0])) [entry, exit] = [exit, entry];

    m.open[entry] = 1;
    m.open[exit] = 1;
    m.entry = entry;
    m.exit = exit;
    m.start = m.walls[entry].a;
    m.end = m.walls[exit].a;
    m.marks = { in: geo(entry, 'IN'), out: geo(exit, 'OUT') };
    m.from = m.marks.in.emoji;
    m.to = m.marks.out.emoji;

    const r = bfs(m, m.start, isOpen);
    const path = [], pathWalls = [];
    for (let c = m.end; c !== -1; c = r.prev[c]) { path.push(c); if (r.via[c] >= 0) pathWalls.push(r.via[c]); }
    m.solution = path.reverse();
    m.solutionWalls = pathWalls.reverse();
    m.cellCount = N;
    return m;
  }

  // ---------- 그리기용 도형 ----------
  // 그려야 하는 벽 번호 목록 (뚫리지 않은 벽 전부)
  function drawn(m) {
    const out = [];
    for (let w = 0; w < m.walls.length; w++) if (!m.open[w]) out.push(w);
    return out;
  }

  function shapeLine(m, pts, raw) {
    if (!m.warp || raw) return pts;
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) {
        const a = pts[i - 1], b = pts[i];
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5));
        for (let s = 1; s < n; s++) out.push(m.warp([a[0] + ((b[0] - a[0]) * s) / n, a[1] + ((b[1] - a[1]) * s) / n]));
      }
      out.push(m.warp(pts[i]));
    }
    return out;
  }

  // 벽 번호 목록 → 실제로 그릴 꺾은선들 (raw=true 면 물결 변형 전)
  function wallLines(m, list, raw) {
    return list.map((w) => shapeLine(m, m.walls[w].pts, raw));
  }

  // 정답 선: IN 화살표 → 입구 → 칸 중심들 → 출구 → OUT 화살표
  function pathPoints(m, raw) {
    const pts = [m.marks.in.far, m.walls[m.entry].mid];
    m.solution.forEach((c, k) => {
      if (k > 0) pts.push(m.walls[m.solutionWalls[k - 1]].mid);
      pts.push([m.cells[c].x, m.cells[c].y]);
    });
    pts.push(m.walls[m.exit].mid, m.marks.out.far);
    return shapeLine(m, pts, raw);
  }

  const place = (m, p) => (m.warp ? m.warp(p) : p);
  const cellPoint = (m, i) => place(m, [m.cells[i].x, m.cells[i].y]);

  // ---------- 검증: "그려지는 벽 목록"만 보고 실제로 풀 수 있는지 확인 ----------
  function verify(m, list) {
    list = list || drawn(m);
    const errors = [];
    const N = m.cells.length;
    const isDrawn = new Uint8Array(m.walls.length);
    for (const w of list) isDrawn[w] = 1;
    const passable = (w) => !isDrawn[w];

    // 바깥 테두리에서 뚫린 곳은 입구와 출구, 딱 두 곳이어야 한다
    const gaps = [];
    let links = 0;
    m.walls.forEach((wl, w) => {
      if (isDrawn[w]) return;
      if (wl.b < 0) gaps.push(w); else links++;
    });
    if (gaps.length !== 2) errors.push('바깥으로 뚫린 곳이 ' + gaps.length + '개 (입구·출구 2개여야 함)');
    if (!gaps.includes(m.entry) || !gaps.includes(m.exit) || m.entry === m.exit) errors.push('입구 또는 출구가 막혀 있음');
    if (m.walls[m.entry].a !== m.start || m.walls[m.exit].a !== m.end) errors.push('입구/출구 위치가 출발/도착 칸과 다름');
    if (m.start === m.end) errors.push('출발과 도착이 같은 칸');

    const r = bfs(m, m.start, passable);
    if (r.dist[m.end] < 0) errors.push('입구에서 출구까지 갈 수 없음');
    if (r.count !== N) errors.push('닿을 수 없는 칸이 있음');
    if (links !== N - 1) errors.push('길이 하나가 아님 (고리 또는 끊김)');

    // 정답 경로가 그림 위에서 실제로 이어지는가
    const s = m.solution, sw = m.solutionWalls;
    if (!s.length || s[0] !== m.start || s[s.length - 1] !== m.end || sw.length !== s.length - 1) errors.push('정답 경로의 양 끝이 틀림');
    for (let k = 1; k < s.length; k++) {
      const wl = m.walls[sw[k - 1]];
      const joins = wl && ((wl.a === s[k] && wl.b === s[k - 1]) || (wl.b === s[k] && wl.a === s[k - 1]));
      if (!joins || !passable(sw[k - 1])) { errors.push('정답 경로가 벽을 지나감'); break; }
    }
    if (r.dist[m.end] >= 0 && r.dist[m.end] !== s.length - 1) errors.push('정답 경로 길이가 맞지 않음');

    return { ok: errors.length === 0, errors, steps: s.length - 1 };
  }

  return { SHAPES, STYLES, LEVELS, generate, drawn, wallLines, pathPoints, cellPoint, place, shapeLine, verify, mulberry32 };
});
