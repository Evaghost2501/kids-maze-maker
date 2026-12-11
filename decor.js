/*
 * 꾸밈 미로: 미로를 몸통으로 삼고 바깥에 선 그림(색칠할 수 있는 그림)을 붙인다.
 *
 * 각 꾸밈은
 *   shape / maxW / maxH : 몸통이 되는 미로의 모양과 크기(mm)
 *   styles              : 쓸 수 있는 길 모양
 *   zones(b)            : 그림이 차지하는 자리 → 입구·출구 표시가 이곳을 피한다
 *   draw(b, o, m)       : 미로 뒤에 깔리는 SVG 조각. 몸통 안쪽으로 o 만큼 겹쳐 그리면
 *                         미로의 흰 바탕이 가려 주므로 이음새가 깔끔하다.
 * b 는 미로의 범위 { x0, y0, x1, y1, w, h, cx, cy }.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MazeDecor = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const n = (v) => +v.toFixed(2);
  // 템플릿 안의 숫자를 모두 소수 둘째 자리로 정리
  const T = (strings, ...vals) => strings.reduce((acc, s, i) => acc + s + (i < vals.length ? (typeof vals[i] === 'number' ? n(vals[i]) : vals[i]) : ''), '');
  const NONE = 'fill="none"', INK = 'fill="#111" stroke="none"';
  const circle = (x, y, r, extra) => T`<circle cx="${x}" cy="${y}" r="${r}" ${extra || ''}/>`;
  const ellipse = (x, y, rx, ry, extra) => T`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${extra || ''}/>`;
  const box = (x, y, w, h, r, extra) => T`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r || 0}" ${extra || ''}/>`;
  const path = (d, extra) => `<path d="${d}" ${extra || ''}/>`;
  const zone = (x0, y0, x1, y1) => ({ x0, y0, x1, y1 });
  const star = (x, y, s) => path(T`M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`);
  // 입구·출구 표시와 너무 가까운가 (그림을 그 자리만 비워 둘 때 사용)
  const nearMark = (m, x, y, d) => !!m && [m.marks.in, m.marks.out].some((g) =>
    [g.near, g.far, g.text, g.emoji].some((p) => Math.hypot(p[0] - x, p[1] - y) < d));

  // 한국어 이름과 함께 쓰는 원소들 (원소 카드 미로)
  const ELEMENTS = [
    [1, 'H', '수소'], [2, 'He', '헬륨'], [3, 'Li', '리튬'], [4, 'Be', '베릴륨'], [5, 'B', '붕소'], [6, 'C', '탄소'],
    [7, 'N', '질소'], [8, 'O', '산소'], [9, 'F', '플루오린'], [10, 'Ne', '네온'], [11, 'Na', '나트륨'], [12, 'Mg', '마그네슘'],
    [13, 'Al', '알루미늄'], [14, 'Si', '규소'], [15, 'P', '인'], [16, 'S', '황'], [17, 'Cl', '염소'], [18, 'Ar', '아르곤'],
    [19, 'K', '칼륨'], [20, 'Ca', '칼슘'], [22, 'Ti', '타이타늄'], [26, 'Fe', '철'], [28, 'Ni', '니켈'], [29, 'Cu', '구리'],
    [30, 'Zn', '아연'], [47, 'Ag', '은'], [50, 'Sn', '주석'], [53, 'I', '아이오딘'], [78, 'Pt', '백금'], [79, 'Au', '금'],
    [80, 'Hg', '수은'], [82, 'Pb', '납'], [92, 'U', '우라늄'],
  ];

  // ---------- 공룡 공통 부품 (몸통은 타원 미로, 머리는 오른쪽) ----------
  const POLY = ['square', 'hex', 'tri'];
  const LEG = 18;
  function dinoTail(b, len) {
    const { x0, cy, w, h } = b;
    return path(T`M${x0 + 0.3 * w} ${cy - 0.32 * h}Q${x0 - 0.05 * w} ${cy - 0.25 * h} ${x0 - len} ${cy + 0.3 * h}Q${x0 + 0.05 * w} ${cy + 0.44 * h} ${x0 + 0.3 * w} ${cy + 0.4 * h}Z`);
  }
  function dinoLegs(b) {
    const { cx, cy, y1, w, h } = b;
    return [cx - 0.24 * w, cx + 0.2 * w].map((lx) =>
      box(lx - 0.08 * w, cy + 0.2 * h, 0.16 * w, 0.3 * h + LEG, 5) +
      path(T`M${lx - 0.03 * w} ${y1 + LEG}v-4M${lx + 0.03 * w} ${y1 + LEG}v-4`, NONE)).join('');
  }
  const dinoZones = (b, tail) => [
    zone(b.x0 - tail - 3, b.cy - 0.36 * b.h, b.x0 + 0.12 * b.w, b.cy + 0.46 * b.h),
    zone(b.cx - 0.35 * b.w, b.y1 - 0.14 * b.h, b.cx - 0.13 * b.w, b.y1 + LEG + 3),
    zone(b.cx + 0.09 * b.w, b.y1 - 0.14 * b.h, b.cx + 0.31 * b.w, b.y1 + LEG + 3),
  ];
  const dino = (id, name, tail, headZone, head) => ({
    id, name, group: 'dino', shape: 'ellipse', maxW: 104, maxH: 70, styles: POLY, cellScale: 0.6,
    zones: (b) => [...dinoZones(b, tail), headZone(b), ...(id === 'stego' ? [zone(b.cx - 0.36 * b.w, b.y0 - 26, b.cx + 0.42 * b.w, b.cy - 0.2 * b.h)] : [])],
    draw: (b) => dinoTail(b, tail) + dinoLegs(b) + head(b),
  });

  const FRAMES = [
    // ---------- 로봇 ----------
    {
      id: 'robot', name: '로봇', group: 'robot', shape: 'box', maxW: 108, maxH: 108, styles: POLY,
      zones(b) {
        const hw = b.w * 0.36, ay = b.y0 + b.h * 0.18;
        return [
          zone(b.cx - hw - 9, b.y0 - 64, b.cx + hw + 9, b.y0 + 2),
          zone(b.x0 - 34, ay - 6, b.x0 + 2, ay + 48),
          zone(b.x1 - 2, ay - 40, b.x1 + 34, ay + 16),
          zone(b.cx - b.w * 0.25 - 18, b.y1 - 2, b.cx + b.w * 0.25 + 18, b.y1 + 32),
        ];
      },
      draw(b, o) {
        const { x0, y0, x1, y1, w, h, cx } = b;
        const hw = w * 0.36, hy1 = y0 - 7, hy0 = hy1 - 38, ay = y0 + h * 0.18;
        let s = box(cx - 7, hy1 - 1, 14, 8 + o, 0);
        s += box(cx - hw - 6, hy0 + 11, 10, 16, 3) + box(cx + hw - 4, hy0 + 11, 10, 16, 3);
        s += path(T`M${cx} ${hy0}V${hy0 - 9}`, NONE) + circle(cx, hy0 - 12.5, 3.5);
        s += box(cx - hw, hy0, 2 * hw, 38, 7);
        for (const ex of [cx - hw * 0.45, cx + hw * 0.45]) s += circle(ex, hy0 + 16, 10) + circle(ex, hy0 + 16, 5.5) + circle(ex + 1.5, hy0 + 14.5, 2.2, INK);
        s += path(T`M${cx - 6} ${hy0 + 30}Q${cx} ${hy0 + 35.5} ${cx + 6} ${hy0 + 30}`, NONE);
        // 왼팔(내림), 오른팔(올림)
        s += box(x0 - 20, ay, 20 + o, 9, 2) + box(x0 - 24.5, ay + 4, 9, 30, 2) + circle(x0 - 20, ay + 4.5, 6.5) + circle(x0 - 20, ay + 38, 6.5);
        s += box(x1 - o, ay, 20 + o, 9, 2) + box(x1 + 15.5, ay - 25, 9, 30, 2) + circle(x1 + 20, ay + 4.5, 6.5) + circle(x1 + 20, ay - 29, 6.5);
        for (const lx of [cx - w * 0.25, cx + w * 0.25]) {
          s += box(lx - 7, y1 - o, 14, 20 + o, 2) + path(T`M${lx - 7} ${y1 + 7}h14M${lx - 7} ${y1 + 13}h14`, NONE);
          s += path(T`M${lx - 13} ${y1 + 29}a13 9.5 0 0 1 26 0Z`);
        }
        return s;
      },
    },

    // ---------- 공룡 ----------
    dino('brachio', '브라키오사우루스', 40,
      (b) => zone(b.cx + 0.05 * b.w, b.y0 - 72, b.x1 + 40, b.cy + 0.02 * b.h),
      ({ x1, y0, cx, cy, w, h }) =>
        path(T`M${cx + 0.12 * w} ${cy - 0.3 * h}L${x1 - 0.02 * w} ${y0 - 50}Q${x1 + 6} ${y0 - 68} ${x1 + 24} ${y0 - 64}Q${x1 + 37} ${y0 - 60} ${x1 + 35} ${y0 - 51}Q${x1 + 31} ${y0 - 42} ${x1 + 14} ${y0 - 44}L${x1 - 0.02 * w} ${cy - 0.02 * h}Z`) +
        circle(x1 + 21, y0 - 56, 1.7, INK) + path(T`M${x1 + 24} ${y0 - 49}q5 0 8 -3`, NONE)),

    dino('stego', '스테고사우루스', 40,
      (b) => zone(b.x1 - 0.1 * b.w, b.cy - 0.14 * b.h, b.x1 + 40, b.cy + 0.46 * b.h),
      (b) => {
        const { x0, x1, cx, cy, w, h } = b;
        const a = w / 2, bb = h / 2;
        let s = '';
        for (let i = 0; i < 5; i++) {
          const th = Math.PI * (1.3 + i * 0.115);
          const px = cx + a * Math.cos(th), py = cy + bb * Math.sin(th);
          let nx = Math.cos(th) / a, ny = Math.sin(th) / bb;
          const len = Math.hypot(nx, ny);
          nx /= len; ny /= len;
          const tall = 13 + 9 * Math.sin((Math.PI * (i + 0.5)) / 5), half = 8;
          const q = (dn, dt) => n(px + nx * dn - ny * dt) + ' ' + n(py + ny * dn + nx * dt);
          s += path(`M${q(-8, -half)}L${q(2, -half)}L${q(tall, 0)}L${q(2, half)}L${q(-8, half)}Z`);
        }
        // 꼬리 끝 가시
        s += path(T`M${x0 - 30} ${cy + 0.17 * h}l-7 -11l9 6ZM${x0 - 22} ${cy + 0.1 * h}l-5 -12l9 7Z`);
        s += ellipse(x1 + 13, cy + 0.2 * h, 22, 11.5) + circle(x1 + 21, cy + 0.2 * h - 3.5, 1.6, INK) + path(T`M${x1 + 22} ${cy + 0.2 * h + 5}q6 0 9 -3`, NONE);
        return s;
      }),

    dino('tricera', '트리케라톱스', 28,
      (b) => zone(b.x1 - 0.12 * b.w, b.y0 - 12, b.x1 + 52, b.cy + 0.46 * b.h),
      ({ x1, cx, cy, w, h }) => {
        const fy = cy - 0.06 * h;
        let s = circle(x1 - 0.02 * w, fy, 0.4 * h);
        s += ellipse(x1 + 20, cy + 0.12 * h, 25, 14);
        s += path(T`M${x1 + 6} ${cy + 0.02 * h}L${x1 + 30} ${cy - 0.5 * h}L${x1 + 20} ${cy + 0.0 * h}Z`);
        s += path(T`M${x1 + 36} ${cy + 0.02 * h}L${x1 + 48} ${cy - 0.14 * h}L${x1 + 44} ${cy + 0.08 * h}Z`);
        s += circle(x1 + 22, cy + 0.1 * h, 1.7, INK) + path(T`M${x1 + 30} ${cy + 0.25 * h}q8 0 12 -4`, NONE);
        return s;
      }),

    dino('trex', '티라노사우루스', 42,
      (b) => zone(b.cx + 0.08 * b.w, b.y0 - 28, b.x1 + 46, b.cy + 0.34 * b.h),
      ({ x1, y0, cx, cy, w, h }) => {
        const hx = x1 - 0.12 * w, hy = y0 - 22; // 머리 왼쪽 위
        let s = path(T`M${hx - 2} ${hy + 14}L${hx + 26} ${hy + 26}L${x1 - 0.04 * w} ${cy - 0.02 * h}L${x1 - 0.36 * w} ${cy - 0.3 * h}Z`);
        s += box(hx, hy, 52, 28, 10);
        s += path(T`M${hx + 20} ${hy + 19}H${hx + 52}`, NONE) + path(T`M${hx + 24} ${hy + 19}l2 3.4l2 -3.4l2 3.4l2 -3.4l2 3.4l2 -3.4l2 3.4l2 -3.4l2 3.4l2 -3.4l2 3.4l2 -3.4`, NONE);
        s += circle(hx + 20, hy + 9, 2, INK) + circle(hx + 46, hy + 7, 0.9, INK);
        // 작은 앞발
        s += path(T`M${x1 - 0.1 * w} ${cy + 0.05 * h}l16 5l5 -2m-5 2l3 5`, 'fill="none" stroke-width="2.4"');
        return s;
      }),

    // ---------- 우주 ----------
    {
      id: 'saturn', name: '토성', group: 'space', shape: 'circle', maxW: 112, maxH: 112, styles: ['polar'],
      zones(b) {
        const R = b.w / 2;
        return [zone(b.x0 - 0.62 * R, b.cy - 0.25 * R, b.x0 + 0.06 * R, b.cy + 0.8 * R), zone(b.x1 - 0.06 * R, b.cy - 0.8 * R, b.x1 + 0.62 * R, b.cy + 0.25 * R)];
      },
      draw(b, o, m) {
        const R = b.w / 2;
        let s = T`<g transform="rotate(-18 ${b.cx} ${b.cy})">` + ellipse(b.cx, b.cy, 1.58 * R, 0.44 * R) + ellipse(b.cx, b.cy, 1.32 * R, 0.3 * R) + '</g>';
        for (const [dx, dy, sz] of [[-1.35, -0.95, 5], [1.3, 0.95, 5], [1.1, -1.15, 3.5], [-1.15, 1.1, 3.5], [-0.4, -1.3, 2.5]]) {
          const x = b.cx + dx * R, y = b.cy + dy * R;
          if (!nearMark(m, x, y, 14)) s += star(x, y, sz);
        }
        return s;
      },
    },
    {
      id: 'sun', name: '태양', group: 'space', shape: 'circle', maxW: 128, maxH: 128, styles: ['polar'],
      zones: () => [],
      extent: (b) => zone(b.x0 - 19, b.y0 - 19, b.x1 + 19, b.y1 + 19),
      draw(b, o, m) {
        const R = b.w / 2, N = 20;
        let s = '';
        for (let i = 0; i < N; i++) {
          const a = (i / N) * 2 * Math.PI, da = (Math.PI / N) * 0.62, len = i % 2 ? 10 : 17;
          const P = (r, t) => [b.cx + r * Math.cos(t), b.cy + r * Math.sin(t)];
          const p1 = P(R + 2.5, a - da), p2 = P(R + 2.5 + len, a), p3 = P(R + 2.5, a + da);
          // 입구·출구 앞은 햇살을 비워 둔다
          if (nearMark(m, ...P(R + 8, a), 15)) continue;
          s += path(T`M${p1[0]} ${p1[1]}L${p2[0]} ${p2[1]}L${p3[0]} ${p3[1]}Z`);
        }
        return s;
      },
    },
    {
      id: 'planet', name: '행성과 달', group: 'space', shape: 'circle', maxW: 116, maxH: 116, styles: ['polar'],
      moon(b) {
        const R = b.w / 2, t = -0.6, rot = 0.26;
        const ex = 1.45 * R * Math.cos(t), ey = 0.5 * R * Math.sin(t);
        return [b.cx + ex * Math.cos(rot) - ey * Math.sin(rot), b.cy + ex * Math.sin(rot) + ey * Math.cos(rot), 0.19 * R];
      },
      zones(b) {
        const [mx, my, mr] = this.moon(b);
        return [zone(mx - mr - 3, my - mr - 3, mx + mr + 3, my + mr + 3)];
      },
      extent: (b) => zone(b.x0 - 0.5 * b.w / 2, b.y0, b.x1 + 0.5 * b.w / 2, b.y1),
      draw(b, o, m) {
        const R = b.w / 2, [mx, my, mr] = this.moon(b);
        let s = T`<g transform="rotate(15 ${b.cx} ${b.cy})">` + ellipse(b.cx, b.cy, 1.45 * R, 0.5 * R, 'fill="none" stroke-dasharray="1.5 2.5"') + '</g>';
        s += circle(mx, my, mr) + circle(mx - mr * 0.3, my - mr * 0.25, mr * 0.26) + circle(mx + mr * 0.35, my + mr * 0.2, mr * 0.18) + circle(mx - mr * 0.1, my + mr * 0.5, mr * 0.13);
        for (const [dx, dy, sz] of [[-1.3, -0.9, 5], [1.25, 1.0, 4.5], [-1.2, 0.95, 3], [0.5, -1.25, 2.5]]) {
          const x = b.cx + dx * R, y = b.cy + dy * R;
          if (!nearMark(m, x, y, 14)) s += star(x, y, sz);
        }
        return s;
      },
    },
    {
      id: 'ufo', name: 'UFO', group: 'space', shape: 'disc', maxW: 166, maxH: 73, styles: POLY,
      zones(b) {
        const r = 0.24 * b.w;
        return [zone(b.cx - r - 4, b.y0 - 28, b.cx + r + 4, b.y0 + 0.34 * b.h), zone(b.cx - 0.44 * b.w, b.y1 - 0.32 * b.h, b.cx + 0.44 * b.w, b.y1 + 24)];
      },
      draw(b) {
        const { y0, y1, w, h, cx } = b;
        const r = 0.24 * w, dy = y0 + 0.3 * h, top = dy - r;
        let s = '';
        // 착륙 다리
        for (const k of [-1, 0, 1]) {
          const ax = cx + k * 0.27 * w, ay = y1 - (k ? 0.22 * h : 2), fx = cx + k * 0.37 * w, fy = y1 + 17;
          s += path(T`M${ax - 2.5} ${ay}L${fx - 2.5} ${fy}h5L${ax + 2.5} ${ay}Z`) + ellipse(fx, fy + 1.5, 6, 2.6);
        }
        s += path(T`M${cx - r} ${dy}A${r} ${r} 0 0 1 ${cx + r} ${dy}Z`);
        // 조종석의 외계인
        const ay = top + (y0 - top) * 0.62;
        s += ellipse(cx, ay, 8, 6.5) + ellipse(cx - 3, ay - 0.5, 1.5, 2.2, INK) + ellipse(cx + 3, ay - 0.5, 1.5, 2.2, INK);
        s += path(T`M${cx - 4} ${ay - 5.5}l-3 -4M${cx + 4} ${ay - 5.5}l3 -4`, NONE) + circle(cx - 7.4, ay - 10, 1.1) + circle(cx + 7.4, ay - 10, 1.1);
        return s;
      },
    },
    {
      id: 'rocketship', name: '우주 로켓', group: 'space', shape: 'tall', maxW: 88, maxH: 134, styles: POLY,
      zones: (b) => [
        zone(b.x0 - 2, b.y0 - 50, b.x1 + 2, b.y0 + 2),
        zone(b.x0 - 33, b.y1 - 54, b.x0 + 2, b.y1 + 17), zone(b.x1 - 2, b.y1 - 54, b.x1 + 33, b.y1 + 17),
        zone(b.cx - 0.38 * b.w, b.y1 - 2, b.cx + 0.38 * b.w, b.y1 + 38),
      ],
      draw({ x0, y0, x1, y1, w, cx }, o) {
        let s = path(T`M${cx - 0.32 * w} ${y1 - o}Q${cx - 0.3 * w} ${y1 + 20} ${cx - 0.16 * w} ${y1 + 12}Q${cx - 0.1 * w} ${y1 + 31} ${cx} ${y1 + 35}Q${cx + 0.1 * w} ${y1 + 31} ${cx + 0.16 * w} ${y1 + 12}Q${cx + 0.3 * w} ${y1 + 20} ${cx + 0.32 * w} ${y1 - o}Z`);
        s += path(T`M${cx - 0.12 * w} ${y1 - o}Q${cx - 0.08 * w} ${y1 + 14} ${cx} ${y1 + 19}Q${cx + 0.08 * w} ${y1 + 14} ${cx + 0.12 * w} ${y1 - o}`, NONE);
        s += path(T`M${x0 + o} ${y1 - 50}Q${x0 - 31} ${y1 - 20} ${x0 - 27} ${y1 + 13}L${x0 + o} ${y1 - 6}Z`);
        s += path(T`M${x1 - o} ${y1 - 50}Q${x1 + 31} ${y1 - 20} ${x1 + 27} ${y1 + 13}L${x1 - o} ${y1 - 6}Z`);
        s += path(T`M${x0} ${y0 + o}Q${x0 + 2} ${y0 - 30} ${cx} ${y0 - 46}Q${x1 - 2} ${y0 - 30} ${x1} ${y0 + o}Z`);
        s += circle(cx, y0 - 16, 6.5) + circle(cx, y0 - 16, 3.8);
        return s;
      },
    },

    // ---------- 주기율표 ----------
    {
      id: 'element', name: '원소 카드', group: 'science', shape: 'box', maxW: 138, maxH: 138, styles: POLY,
      zones: (b) => [zone(b.x0 - 2, b.y0 - 42, b.x1 + 2, b.y0 + 2)],
      label: (m) => ELEMENTS[m.seed % ELEMENTS.length][2] + ' 원소 카드',
      draw(b, o, m) {
        const [num, sym, name] = ELEMENTS[(m ? m.seed : 0) % ELEMENTS.length];
        const font = 'font-family="Arial, Helvetica, sans-serif" stroke="none" fill="#111"';
        return box(b.x0, b.y0 - 38, b.w, 38 + o, 5) +
          T`<text x="${b.x0 + 6}" y="${b.y0 - 26}" font-size="8" font-weight="700" ${font}>${num}</text>` +
          T`<text x="${b.cx}" y="${b.y0 - 10}" font-size="25" font-weight="700" text-anchor="middle" ${font}>${sym}</text>` +
          T`<text x="${b.x1 - 6}" y="${b.y0 - 26}" font-size="7" text-anchor="end" stroke="none" fill="#111">${name}</text>`;
      },
    },
  ];

  return { FRAMES, ELEMENTS };
});
