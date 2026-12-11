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

  // ---------- 공룡: 큰 몸통(미로)에 작은 부품을 붙여 조립한다 ----------
  // 미로가 주인공이 되도록 머리·꼬리·다리는 작게, 몸통은 종이 폭을 거의 다 쓴다.
  const POLY = ['square', 'hex', 'tri'];
  const BP = 2.6; // 몸통 곡선의 지수 (maze.js 의 dinobody 와 같아야 한다)
  // 몸통 테두리 위의 점. deg: 0=오른쪽(머리 쪽), 90=아래, 180=왼쪽(꼬리 쪽), 270=위. inset 만큼 안쪽으로
  function bodyPoint(b, deg, inset) {
    const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), e = 2 / BP;
    const k = 1 - ((inset || 0) * 2) / Math.min(b.w, b.h);
    return [b.cx + (b.w / 2) * Math.sign(c) * Math.abs(c) ** e * k, b.cy + (b.h / 2) * Math.sign(s) * Math.abs(s) ** e * k];
  }
  function bodyNormal(b, deg) {
    const [x, y] = bodyPoint(b, deg);
    const ux = (x - b.cx) / (b.w / 2), uy = (y - b.cy) / (b.h / 2);
    const nx = (Math.sign(ux) * Math.abs(ux) ** (BP - 1)) / b.w, ny = (Math.sign(uy) * Math.abs(uy) ** (BP - 1)) / b.h;
    const l = Math.hypot(nx, ny) || 1;
    return [nx / l, ny / l];
  }

  // 머리 모양. (hx, hy)=머리 중심, s=크기. ext=[x0,y0,x1,y1] 는 머리가 차지하는 범위(s 단위)
  const eye = (x, y, r) => circle(x, y, r, INK);
  const teeth = (x, y, count, s) => path(T`M${x} ${y}` + 'l1.8 3l1.8 -3'.repeat(count).replace(/([\d.]+)/g, (v) => n(v * s)), NONE);
  const HEADS = {
    round: (hx, hy, s) => ({
      ext: [-13, -9, 13, 9],
      svg: ellipse(hx, hy, 13 * s, 9 * s) + eye(hx + 4 * s, hy - 3 * s, 1.5 * s) + path(T`M${hx + 4 * s} ${hy + 3.5 * s}q${4 * s} ${1.5 * s} ${7 * s} ${-2 * s}`, NONE),
    }),
    box: (hx, hy, s) => ({
      ext: [-17, -11, 19, 11],
      svg: box(hx - 17 * s, hy - 11 * s, 36 * s, 22 * s, 8 * s) + path(T`M${hx - 3 * s} ${hy + 3 * s}H${hx + 19 * s}`, NONE) +
        teeth(hx - 1 * s, hy + 3 * s, 5, s) + eye(hx - 4 * s, hy - 4 * s, 1.9 * s) + eye(hx + 14 * s, hy - 6 * s, 0.9 * s),
    }),
    long: (hx, hy, s) => ({
      ext: [-12, -7, 28, 7],
      svg: box(hx - 12 * s, hy - 7 * s, 40 * s, 14 * s, 6 * s) + path(T`M${hx} ${hy + 2 * s}H${hx + 28 * s}`, NONE) +
        teeth(hx + 2 * s, hy + 2 * s, 6, s * 0.9) + eye(hx - 4 * s, hy - 2.5 * s, 1.6 * s) + eye(hx + 24 * s, hy - 3.5 * s, 0.8 * s),
    }),
    bill: (hx, hy, s) => ({
      ext: [-12, -9, 21, 9],
      svg: box(hx + 5 * s, hy - 1.5 * s, 16 * s, 7.5 * s, 3.7 * s) + ellipse(hx, hy, 12 * s, 9 * s) + eye(hx + 3 * s, hy - 3 * s, 1.5 * s),
    }),
    beak: (hx, hy, s) => ({
      ext: [-13, -10, 20, 10],
      svg: path(T`M${hx + 8 * s} ${hy - 6 * s}Q${hx + 22 * s} ${hy - 1 * s} ${hx + 16 * s} ${hy + 9 * s}L${hx + 6 * s} ${hy + 7 * s}Z`) +
        ellipse(hx, hy, 13 * s, 10 * s) + eye(hx + 4 * s, hy - 3 * s, 1.6 * s),
    }),
  };
  // 머리 장식. back=머리 뒤에, front=머리 앞에 그린다
  const DECOS = {
    frill: (hx, hy, s) => ({ ext: [-23, -18, 7, 12], back: circle(hx - 8 * s, hy - 3 * s, 15 * s) }),
    horns3: (hx, hy, s) => ({
      ext: [-23, -25, 18, 12],
      back: circle(hx - 8 * s, hy - 3 * s, 15 * s),
      front: path(T`M${hx} ${hy - 7 * s}L${hx + 12 * s} ${hy - 25 * s}L${hx + 7 * s} ${hy - 6 * s}Z`) +
        path(T`M${hx + 12 * s} ${hy - 5 * s}L${hx + 18 * s} ${hy - 14 * s}L${hx + 17 * s} ${hy - 2 * s}Z`),
    }),
    spikefrill: (hx, hy, s) => {
      let back = '';
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (1.02 + i * 0.13), fx = hx - 8 * s, fy = hy - 3 * s;
        const q = (r, da) => n(fx + r * s * Math.cos(a + da)) + ' ' + n(fy + r * s * Math.sin(a + da));
        back += path(`M${q(13, -0.16)}L${q(27, 0)}L${q(13, 0.16)}Z`);
      }
      return {
        ext: [-36, -31, 19, 12],
        back: back + circle(hx - 8 * s, hy - 3 * s, 15 * s),
        front: path(T`M${hx + 9 * s} ${hy - 6 * s}L${hx + 17 * s} ${hy - 26 * s}L${hx + 16 * s} ${hy - 3 * s}Z`),
      };
    },
    horns2: (hx, hy, s) => ({
      ext: [-12, -20, 4, 0],
      back: path(T`M${hx - 10 * s} ${hy - 9 * s}L${hx - 8 * s} ${hy - 20 * s}L${hx - 3 * s} ${hy - 9 * s}Z`) + path(T`M${hx - 4 * s} ${hy - 9 * s}L${hx - 1 * s} ${hy - 19 * s}L${hx + 3 * s} ${hy - 9 * s}Z`),
    }),
    brow: (hx, hy, s) => ({ ext: [-10, -16, 6, 0], back: path(T`M${hx - 9 * s} ${hy - 9 * s}Q${hx - 5 * s} ${hy - 18 * s} ${hx - 1 * s} ${hy - 9 * s}Z`) + path(T`M${hx - 2 * s} ${hy - 9 * s}Q${hx + 1 * s} ${hy - 15 * s} ${hx + 5 * s} ${hy - 9 * s}Z`) }),
    twincrest: (hx, hy, s) => ({
      ext: [-12, -19, 18, 0],
      back: path(T`M${hx - 11 * s} ${hy - 5 * s}Q${hx - 2 * s} ${hy - 24 * s} ${hx + 12 * s} ${hy - 5 * s}Z`) + path(T`M${hx - 5 * s} ${hy - 5 * s}Q${hx + 5 * s} ${hy - 21 * s} ${hx + 17 * s} ${hy - 5 * s}Z`),
    }),
    tube: (hx, hy, s) => ({ ext: [-32, -22, 0, 0], back: path(T`M${hx - 2 * s} ${hy - 7 * s}Q${hx - 14 * s} ${hy - 17 * s} ${hx - 31 * s} ${hy - 21 * s}L${hx - 32 * s} ${hy - 15 * s}Q${hx - 16 * s} ${hy - 10 * s} ${hx - 9 * s} ${hy - 1 * s}Z`) }),
    helmet: (hx, hy, s) => ({ ext: [-12, -19, 10, 0], back: path(T`M${hx - 11 * s} ${hy - 3 * s}A${11 * s} ${13 * s} 0 0 1 ${hx + 9 * s} ${hy - 5 * s}Z`) }),
    dome: (hx, hy, s) => ({
      ext: [-16, -18, 10, 4],
      back: path(T`M${hx - 11 * s} ${hy - 4 * s}Q${hx - 3 * s} ${hy - 24 * s} ${hx + 9 * s} ${hy - 5 * s}Z`),
      front: circle(hx - 13 * s, hy - 3 * s, 1.6 * s) + circle(hx - 13.5 * s, hy + 1.5 * s, 1.6 * s) + circle(hx - 11 * s, hy - 7 * s, 1.6 * s),
    }),
    topknot: (hx, hy, s) => ({ ext: [-6, -20, 12, 0], back: path(T`M${hx - 5 * s} ${hy - 7 * s}Q${hx + 3 * s} ${hy - 25 * s} ${hx + 11 * s} ${hy - 6 * s}Z`) }),
    earhorns: (hx, hy, s) => ({ ext: [-18, -14, 0, 8], back: path(T`M${hx - 9 * s} ${hy - 6 * s}L${hx - 18 * s} ${hy - 13 * s}L${hx - 12 * s} ${hy - 2 * s}Z`) + path(T`M${hx - 11 * s} ${hy + 3 * s}L${hx - 18 * s} ${hy + 7 * s}L${hx - 9 * s} ${hy + 7 * s}Z`) }),
    backcrest: (hx, hy, s) => ({ ext: [-34, -16, 0, 0], back: path(T`M${hx - 4 * s} ${hy - 6 * s}L${hx - 34 * s} ${hy - 15 * s}L${hx - 10 * s} ${hy}Z`) }),
  };

  const LEG = 12;
  function buildDino(b, sp) {
    const { x0, y0, x1, y1, w, h, cx } = b;
    const zones = [];
    let svg = '';
    const add = (part, zx0, zy0, zx1, zy1) => { svg += part; if (zx0 !== undefined) zones.push(zone(zx0 - 1.5, zy0 - 1.5, zx1 + 1.5, zy1 + 1.5)); };
    const HEAD_MAX = x1 + 32, TAIL_MIN = x0 - 19; // 종이 폭을 넘지 않도록

    // 꼬리
    const tl = sp.tail || {};
    const ta = bodyPoint(b, tl.at || 172, 9), tw = tl.w || 12;
    const extra = tl.deco === 'club' ? 7 : tl.deco === 'spikes' ? 4 : 0;
    const tx = Math.max(TAIL_MIN + extra, x0 + (tl.dx || -18)), ty = ta[1] + (tl.dy || 0);
    const mx = (ta[0] + tx) / 2 - 2;
    add(path(T`M${ta[0]} ${ta[1] - tw}Q${mx} ${(ta[1] - tw + ty) / 2 - 3} ${tx} ${ty}Q${mx} ${(ta[1] + tw + ty) / 2 + 3} ${ta[0]} ${ta[1] + tw}Z`),
      tx, Math.min(ta[1] - tw, ty), x0 + 3, Math.max(ta[1] + tw, ty));
    if (tl.deco === 'spikes') add(path(T`M${tx + 3} ${ty - 2}l-6 -9l8 5ZM${tx + 10} ${ty - 4}l-5 -10l8 6ZM${tx + 4} ${ty + 2}l-7 7l9 -3Z`), tx - 4, ty - 14, tx + 14, ty + 10);
    if (tl.deco === 'club') add(circle(tx, ty, 6.5) + circle(tx - 2, ty - 1.5, 1.2) + circle(tx + 2, ty + 2, 1.2), tx - 6.5, ty - 6.5, tx + 6.5, ty + 6.5);
    if (tl.deco === 'fan') add(path(T`M${tx + 5} ${ty - 2}l-9 -7M${tx + 3} ${ty}l-9 -2M${tx + 4} ${ty + 2}l-8 5M${tx + 9} ${ty - 3}l-7 -8`, NONE), tx - 6, ty - 11, tx + 9, ty + 8);

    // 다리
    const toes = (lx, by) => path(T`M${lx - 3} ${by}v-3.5M${lx + 3} ${by}v-3.5`, NONE);
    if (sp.legs === 'flippers') {
      for (const [lx, rot] of [[cx - 0.24 * w, 28], [cx + 0.2 * w, -24]]) {
        add(T`<ellipse cx="${lx}" cy="${y1 + 3}" rx="8" ry="17" transform="rotate(${rot} ${lx} ${y1 - 6})"/>`, lx - 13, y1 - 2, lx + 13, y1 + 20);
      }
    } else {
      const two = sp.legs === 'two' || sp.legs === 'wings';
      const lw = (two ? 0.13 : 0.12) * w, len = sp.legs === 'wings' ? 8 : two ? 14 : LEG;
      for (const lx of two ? [cx - 0.2 * w, cx + 0.02 * w] : [cx - 0.26 * w, cx + 0.23 * w]) {
        if (two) add(box(lx - lw / 2, y1 + len - 6, lw + 7, 6, 3), lx - lw / 2, y1, lx + lw / 2 + 7, y1 + len);
        add(box(lx - lw / 2, y1 - 0.2 * h, lw, 0.2 * h + len, 4) + toes(two ? lx + lw / 2 + 2 : lx, y1 + len), lx - lw / 2, y1 - 1, lx + lw / 2, y1 + len);
      }
    }
    if (sp.legs === 'wings') {
      const wa = bodyPoint(b, 215, 8), wb = bodyPoint(b, 300, 8), tipx = cx - 0.12 * w, tipy = y0 - 44;
      add(path(T`M${wa[0]} ${wa[1]}Q${wa[0] - 4} ${tipy + 8} ${tipx} ${tipy}Q${wb[0] + 2} ${y0 - 16} ${wb[0]} ${wb[1]}Z`) +
        path(T`M${tipx} ${tipy}L${(wa[0] + wb[0]) / 2} ${y0 + 2}`, NONE), wa[0] - 4, tipy, wb[0] + 2, y0 + 2);
    }

    // 등 장식
    const bk = sp.back;
    if (bk && bk.type === 'sail') {
      const p1 = bodyPoint(b, 214, 7), p2 = bodyPoint(b, 326, 7), top = y0 - bk.h;
      const cy2 = 2 * top - (p1[1] + p2[1]) / 2, cx2 = (p1[0] + p2[0]) / 2;
      let ribs = '';
      for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) {
        const qx = (1 - t) * (1 - t) * p1[0] + 2 * t * (1 - t) * cx2 + t * t * p2[0];
        const qy = (1 - t) * (1 - t) * p1[1] + 2 * t * (1 - t) * cy2 + t * t * p2[1];
        ribs += T`M${qx} ${qy}V${y0 + 3}`;
      }
      add(path(T`M${p1[0]} ${p1[1]}Q${cx2} ${cy2} ${p2[0]} ${p2[1]}Z`) + path(ribs, NONE), p1[0], top, p2[0], y0 + 2);
    } else if (bk) {
      const box2 = [Infinity, Infinity, -Infinity, -Infinity];
      let s2 = '';
      for (let i = 0; i < bk.n; i++) {
        const deg = bk.from + ((bk.to - bk.from) * i) / (bk.n - 1);
        const [px, py] = bodyPoint(b, deg), [nx, ny] = bodyNormal(b, deg);
        const grow = (x, y) => { box2[0] = Math.min(box2[0], x); box2[1] = Math.min(box2[1], y); box2[2] = Math.max(box2[2], x); box2[3] = Math.max(box2[3], y); };
        if (bk.type === 'knobs') { s2 += circle(px, py, 3.8); grow(px - 3.8, py - 3.8); grow(px + 3.8, py + 3.8); continue; }
        // 'mix' 는 앞쪽(머리 쪽) 절반은 골판, 뒤쪽 절반은 가시
        const spike = bk.type === 'spikes' || (bk.type === 'mix' && i < bk.n / 2);
        const tall = spike ? bk.h : bk.h * (0.65 + 0.35 * Math.sin((Math.PI * (i + 0.5)) / bk.n)), half = spike ? 3.2 : bk.half || 7;
        const q = (dn, dt) => { const x = px + nx * dn - ny * dt, y = py + ny * dn + nx * dt; if (dn > 0) grow(x, y); return n(x) + ' ' + n(y); };
        s2 += path(`M${q(-8, -half)}L${q(1.5, -half)}L${q(tall, 0)}L${q(1.5, half)}L${q(-8, half)}Z`);
      }
      add(s2, box2[0], box2[1], box2[2], box2[3] + 2);
    }

    // 목과 머리
    const hd = sp.head, s = hd.s || 1;
    const head0 = HEADS[hd.type](0, 0, s);
    const deco0 = hd.deco ? DECOS[hd.deco](0, 0, s) : null;
    const anchor = bodyPoint(b, hd.at);
    let hx = anchor[0] + (hd.dx || 0), hy = anchor[1] + (hd.dy || 0);
    hx = Math.max(hx, anchor[0] - head0.ext[0] * s * 0.75); // 머리가 몸통(미로)에 가려지지 않게 바깥으로
    hx = Math.min(hx, HEAD_MAX - head0.ext[2] * s);
    if (sp.neck) {
      const a = bodyPoint(b, hd.at, 10);
      const dx = hx - a[0], dy = hy - a[1], l = Math.hypot(dx, dy) || 1, px = -dy / l, py = dx / l;
      const wa = sp.neck.wa, wh = sp.neck.wh;
      add(path(T`M${a[0] + px * wa} ${a[1] + py * wa}L${hx + px * wh} ${hy + py * wh}L${hx - px * wh} ${hy - py * wh}L${a[0] - px * wa} ${a[1] - py * wa}Z`),
        Math.min(anchor[0], hx) - wh, Math.min(anchor[1], hy) - wh, Math.max(anchor[0], hx) + wh, Math.max(anchor[1], hy) + wh);
    }
    const head = HEADS[hd.type](hx, hy, s), deco = hd.deco ? DECOS[hd.deco](hx, hy, s) : null;
    const ext = deco0 ? [Math.min(head0.ext[0], deco0.ext[0]), Math.min(head0.ext[1], deco0.ext[1]), Math.max(head0.ext[2], deco0.ext[2]), Math.max(head0.ext[3], deco0.ext[3])] : head0.ext;
    add((deco && deco.back ? deco.back : '') + head.svg + (deco && deco.front ? deco.front : ''),
      Math.max(hx + ext[0] * s, x1 - 0.2 * w), hy + ext[1] * s, hx + ext[2] * s, hy + ext[3] * s);

    // 앞발
    if (sp.arm) {
      const [ax, ay] = bodyPoint(b, sp.arm.at || 28, 3);
      const thick = 'fill="none" stroke-width="2.4"';
      if (sp.arm.type === 'claws') add(path(T`M${ax} ${ay}l9 6M${ax + 9} ${ay + 6}q10 -2 13 8M${ax + 9} ${ay + 6}q7 2 8 12M${ax + 9} ${ay + 6}q3 5 1 13`, thick), ax, ay - 2, ax + 23, ay + 20);
      else if (sp.arm.type === 'thumb') add(path(T`M${ax} ${ay}l11 5l5 -1M${ax + 11} ${ay + 5}l3 5M${ax + 8} ${ay + 3.5}l1 -8`, thick), ax, ay - 6, ax + 17, ay + 11);
      else add(path(T`M${ax} ${ay}l10 4l4 -2M${ax + 10} ${ay + 4}l2 4`, thick), ax, ay - 2, ax + 15, ay + 9);
    }
    return { svg, zones };
  }

  // 공룡 20종 + 함께 살던 익룡·수장룡 2종
  const tail = (dx, dy, w, deco) => ({ dx, dy, w, deco });
  const SPECIES = [
    ['brachio', '브라키오사우루스', { head: { type: 'round', at: 318, dx: 14, dy: -42, s: 0.85 }, neck: { wa: 13, wh: 5 }, tail: tail(-18, 16, 13), legs: 'four' }],
    ['diplo', '디플로도쿠스', { head: { type: 'round', at: 335, dx: 20, dy: -20, s: 0.72 }, neck: { wa: 10, wh: 4 }, tail: tail(-19, 34, 9), legs: 'four' }],
    ['apato', '아파토사우루스', { head: { type: 'round', at: 325, dx: 13, dy: -30, s: 0.9 }, neck: { wa: 15, wh: 6 }, tail: tail(-19, 24, 14), legs: 'four' }],
    ['stego', '스테고사우루스', { head: { type: 'round', at: 18, dx: 9, dy: 5, s: 0.8 }, back: { type: 'plates', from: 218, to: 322, n: 5, h: 17, half: 8 }, tail: tail(-15, -4, 11, 'spikes'), legs: 'four' }],
    ['kentro', '켄트로사우루스', { head: { type: 'round', at: 18, dx: 9, dy: 5, s: 0.75 }, back: { type: 'mix', from: 216, to: 324, n: 6, h: 15, half: 6 }, tail: tail(-15, -2, 10, 'spikes'), legs: 'four' }],
    ['ankylo', '안킬로사우루스', { head: { type: 'round', at: 14, dx: 9, dy: 4, s: 0.82, deco: 'earhorns' }, back: { type: 'knobs', from: 205, to: 335, n: 8 }, tail: tail(-17, 0, 9, 'club'), legs: 'four' }],
    ['tricera', '트리케라톱스', { head: { type: 'beak', at: 4, dx: 8, dy: 0, s: 0.9, deco: 'horns3' }, tail: tail(-16, 8, 12), legs: 'four' }],
    ['styraco', '스티라코사우루스', { head: { type: 'beak', at: 6, dx: 9, dy: 2, s: 0.82, deco: 'spikefrill' }, tail: tail(-16, 8, 12), legs: 'four' }],
    ['trex', '티라노사우루스', { head: { type: 'box', at: 338, dx: 10, dy: -8, s: 1 }, tail: tail(-19, -6, 16), legs: 'two', arm: { type: 'tiny' } }],
    ['allo', '알로사우루스', { head: { type: 'box', at: 338, dx: 11, dy: -8, s: 0.85, deco: 'brow' }, tail: tail(-19, -4, 14), legs: 'two', arm: { type: 'tiny' } }],
    ['carno', '카르노타우루스', { head: { type: 'box', at: 340, dx: 11, dy: -7, s: 0.8, deco: 'horns2' }, tail: tail(-19, -5, 14), legs: 'two', arm: { type: 'tiny' } }],
    ['dilopho', '딜로포사우루스', { head: { type: 'long', at: 338, dx: 6, dy: -10, s: 0.72, deco: 'twincrest' }, tail: tail(-19, -2, 11), legs: 'two', arm: { type: 'tiny' } }],
    ['veloci', '벨로키랍토르', { head: { type: 'long', at: 340, dx: 6, dy: -9, s: 0.68 }, tail: tail(-16, -8, 8, 'fan'), legs: 'two', arm: { type: 'tiny' } }],
    ['spino', '스피노사우루스', { head: { type: 'long', at: 350, dx: 4, dy: -4, s: 0.8 }, back: { type: 'sail', h: 24 }, tail: tail(-19, 2, 13), legs: 'two', arm: { type: 'tiny' } }],
    ['theri', '테리지노사우루스', { head: { type: 'round', at: 325, dx: 12, dy: -24, s: 0.72 }, neck: { wa: 9, wh: 4 }, tail: tail(-17, 4, 12), legs: 'two', arm: { type: 'claws' } }],
    ['ovi', '오비랍토르', { head: { type: 'beak', at: 330, dx: 10, dy: -16, s: 0.72, deco: 'topknot' }, neck: { wa: 8, wh: 5 }, tail: tail(-16, -4, 10, 'fan'), legs: 'two', arm: { type: 'tiny' } }],
    ['parasaur', '파라사우롤로푸스', { head: { type: 'bill', at: 340, dx: 10, dy: -10, s: 0.9, deco: 'tube' }, neck: { wa: 11, wh: 7 }, tail: tail(-19, 6, 13), legs: 'four' }],
    ['corytho', '코리토사우루스', { head: { type: 'bill', at: 340, dx: 10, dy: -10, s: 0.9, deco: 'helmet' }, neck: { wa: 11, wh: 7 }, tail: tail(-19, 6, 13), legs: 'four' }],
    ['iguano', '이구아노돈', { head: { type: 'bill', at: 345, dx: 9, dy: -6, s: 1 }, tail: tail(-19, 4, 14), legs: 'two', arm: { type: 'thumb' } }],
    ['pachy', '파키케팔로사우루스', { head: { type: 'round', at: 338, dx: 10, dy: -10, s: 0.9, deco: 'dome' }, neck: { wa: 9, wh: 6 }, tail: tail(-19, 2, 12), legs: 'two', arm: { type: 'tiny' } }],
    ['ptera', '프테라노돈 (익룡)', { head: { type: 'long', at: 345, dx: 6, dy: -6, s: 0.7, deco: 'backcrest' }, tail: tail(-10, 2, 6), legs: 'wings' }],
    ['plesio', '플레시오사우루스 (수장룡)', { head: { type: 'round', at: 325, dx: 16, dy: -34, s: 0.7 }, neck: { wa: 10, wh: 4 }, tail: tail(-14, 4, 9), legs: 'flippers' }],
  ];
  const DIET = {'trex': 'carn', 'allo': 'carn', 'carno': 'carn', 'dilopho': 'carn', 'veloci': 'carn', 'spino': 'carn', 'ptera': 'sky', 'plesio': 'sea'}; // 나머지는 초식
  const DINOS = SPECIES.map(([id, name, sp]) => ({
    id, name, group: 'dino', diet: DIET[id] || 'herb', shape: 'dinobody', maxW: 134, maxH: 118, styles: [...POLY, 'contour'], cellScale: 0.85,
    zones: (b) => buildDino(b, sp).zones,
    draw: (b) => buildDino(b, sp).svg,
  }));


  // ---------- 로봇: 머리·눈·입·귀·안테나·팔·다리를 바꿔 끼워 50가지를 만든다 ----------
  // 몸통(미로)이 종이 폭을 거의 다 쓰도록 머리·팔·다리는 작게 붙인다
  const line = (d) => path(d, NONE);
  function buildRobot(b, o, sp) {
    const { x0, y0, x1, y1, w, h, cx } = b;
    const hw = w * 0.25, hy1 = y0 - 6, hy0 = hy1 - 30, ay = y0 + h * 0.16, ey = hy0 + 13, my = hy0 + 24;
    const zones = [zone(cx - hw - 7, y0 - 48, cx + hw + 7, y0 + 2)];
    let s = box(cx - 6, hy1 - 1, 12, 7 + o, 0); // 목

    // 귀 (머리 뒤에 깔린다)
    s += [
      () => box(cx - hw - 5, hy0 + 8, 8, 13, 3) + box(cx + hw - 3, hy0 + 8, 8, 13, 3),
      () => circle(cx - hw - 1, hy0 + 15, 5.5) + circle(cx + hw + 1, hy0 + 15, 5.5),
      () => box(cx - hw - 6, hy0 + 12, 8, 6, 1) + box(cx + hw - 2, hy0 + 12, 8, 6, 1) + line(T`M${cx - hw - 6} ${hy0 + 15}h-0.1M${cx + hw + 6} ${hy0 + 15}h0.1`),
      () => '',
      () => path(T`M${cx - hw + 2} ${hy0 + 7}L${cx - hw - 6} ${hy0 + 15}L${cx - hw + 2} ${hy0 + 23}Z`) + path(T`M${cx + hw - 2} ${hy0 + 7}L${cx + hw + 6} ${hy0 + 15}L${cx + hw - 2} ${hy0 + 23}Z`),
    ][sp.ears]();

    // 안테나
    s += [
      () => line(T`M${cx} ${hy0}V${hy0 - 7}`) + circle(cx, hy0 - 10, 3),
      () => line(T`M${cx - 8} ${hy0}L${cx - 12} ${hy0 - 7}M${cx + 8} ${hy0}L${cx + 12} ${hy0 - 7}`) + circle(cx - 13, hy0 - 9.5, 2.6) + circle(cx + 13, hy0 - 9.5, 2.6),
      () => line(T`M${cx} ${hy0}l-4 -2l8 -2l-8 -2l4 -1.5`) + circle(cx, hy0 - 10, 2.8),
      () => line(T`M${cx} ${hy0}V${hy0 - 6}`) + path(T`M${cx - 7} ${hy0 - 10}a7 5 0 0 0 14 0Z`),
      () => box(cx - 3, hy0 - 3, 6, 3 + 1, 1) + circle(cx, hy0 - 7.5, 4.8) + line(T`M${cx - 1.8} ${hy0 - 6.5}l1.8 -2.4l1.8 2.4`),
      () => box(cx - 11, hy0 - 4, 22, 5, 2) + box(cx - 4.5, hy0 - 8.5, 9, 4.5, 1.5),
      () => path(T`M${cx - 10} ${hy0}l3 -8l3 8M${cx - 3} ${hy0}l3 -11l3 11M${cx + 4} ${hy0}l3 -8l3 8`),
    ][sp.antenna]();

    // 머리
    s += [
      () => box(cx - hw, hy0, 2 * hw, 30, 6),
      () => box(cx - hw, hy0, 2 * hw, 30, 14),
      () => path(T`M${cx - hw} ${hy1}V${hy0 + 15}a${hw} 15 0 0 1 ${2 * hw} 0V${hy1}Z`),
      () => path(T`M${cx - hw} ${hy0}H${cx + hw}L${cx + hw - 8} ${hy1}H${cx - hw + 8}Z`),
      () => path(T`M${cx - hw + 8} ${hy0}H${cx + hw - 8}L${cx + hw} ${hy1}H${cx - hw}Z`),
      () => path(T`M${cx - hw + 8} ${hy0}H${cx + hw - 8}l8 8V${hy1 - 8}l-8 8H${cx - hw + 8}l-8 -8V${hy0 + 8}Z`),
    ][sp.head]();

    // 눈
    const exs = [cx - hw * 0.42, cx + hw * 0.42];
    s += [
      () => exs.map((ex) => circle(ex, ey, 8) + circle(ex, ey, 4.5) + circle(ex + 1.2, ey - 1.2, 1.9, INK)).join(''),
      () => exs.map((ex) => box(ex - 7, ey - 6, 14, 12, 2) + box(ex - 2.2, ey - 2.2, 4.4, 4.4, 0.6, INK)).join(''),
      () => box(cx - hw * 0.72, ey - 5.5, hw * 1.44, 11, 5.5) + exs.map((ex) => circle(ex * 0.75 + cx * 0.25, ey, 2.4, INK)).join(''),
      () => circle(cx, ey - 1, 8.5) + circle(cx, ey - 1, 4.8) + circle(cx + 1.3, ey - 2.3, 2, INK),
      () => exs.map((ex) => path(T`M${ex - 7} ${ey - 2}a7 7 0 0 0 14 0Z`) + circle(ex, ey + 1, 1.9, INK)).join(''),
      () => circle(exs[0], ey, 8.5) + circle(exs[0], ey, 3, INK) + circle(exs[1], ey, 5) + circle(exs[1], ey, 1.8, INK),
    ][sp.eyes]();

    // 입
    s += [
      () => line(T`M${cx - 5} ${my - 0.5}Q${cx} ${my + 4} ${cx + 5} ${my - 0.5}`),
      () => box(cx - 9, my - 2.5, 18, 5.5, 1) + line(T`M${cx - 4.5} ${my - 2.5}v5.5M${cx} ${my - 2.5}v5.5M${cx + 4.5} ${my - 2.5}v5.5`),
      () => line(T`M${cx - 7} ${my + 0.5}h14`),
      () => line(T`M${cx - 8} ${my - 0.5}l3.2 3l3.2 -3l3.2 3l3.2 -3l3.2 3`),
      () => ellipse(cx, my + 0.3, 4.2, 2.7),
    ][sp.mouth]();

    // 팔: 자세(down / up / out) 와 손(공 / 집게)
    const arm = (side, pose, claw) => {
      const ex = side < 0 ? x0 : x1, hx = ex + side * 13;
      let t = side < 0 ? box(x0 - 12, ay, 12 + o, 8, 2) : box(x1 - o, ay, 12 + o, 8, 2);
      let hand, dx = 0, dy = 0;
      if (pose === 'down') { t += box(hx - 3.75, ay + 4, 7.5, 26, 2) + circle(hx, ay + 4, 5.5); hand = [hx, ay + 33]; dy = 1; zones.push(zone(Math.min(ex, ex + side * 20) - 2 * (side > 0), ay - 2, Math.max(ex, ex + side * 20) + 2 * (side < 0), ay + 40)); }
      else if (pose === 'up') { t += box(hx - 3.75, ay - 22, 7.5, 26, 2) + circle(hx, ay + 4, 5.5); hand = [hx, ay - 25]; dy = -1; zones.push(zone(Math.min(ex, ex + side * 20) - 2 * (side > 0), ay - 34, Math.max(ex, ex + side * 20) + 2 * (side < 0), ay + 11)); }
      else { hand = [ex + side * 15, ay + 4]; dx = side; zones.push(zone(Math.min(ex, ex + side * 21) - 2 * (side > 0), ay - 5, Math.max(ex, ex + side * 21) + 2 * (side < 0), ay + 13)); }
      if (!claw) return t + circle(hand[0], hand[1], pose === 'out' ? 5 : 5.5);
      // 집게손: 받침 + 두 갈래
      const [px, py] = [-dy, dx];
      const bx = hand[0] - dx * 1.5, by = hand[1] - dy * 1.5;
      return t + box(bx - (dx ? 1.5 : 5.5), by - (dy ? 1.5 : 5.5), dx ? 3 : 11, dy ? 3 : 11, 1) +
        line(T`M${bx + px * 4 + dx * 1.5} ${by + py * 4 + dy * 1.5}l${dx * 5} ${dy * 5}M${bx - px * 4 + dx * 1.5} ${by - py * 4 + dy * 1.5}l${dx * 5} ${dy * 5}`);
    };
    const [lp, rp, claw] = [['down', 'up', 0], ['up', 'up', 0], ['down', 'down', 0], ['out', 'out', 1], ['up', 'down', 0], ['down', 'down', 1], ['out', 'up', 0], ['up', 'out', 1]][sp.arms];
    s += arm(-1, lp, claw) + arm(1, rp, claw);

    // 다리
    const lxs = [cx - w * 0.22, cx + w * 0.22];
    const two = () => lxs.forEach((lx) => zones.push(zone(lx - 12, y1 - 2, lx + 12, y1 + 21)));
    s += [
      () => { two(); return lxs.map((lx) => box(lx - 6, y1 - o, 12, 13 + o, 2) + line(T`M${lx - 6} ${y1 + 6}h12`) + path(T`M${lx - 11} ${y1 + 20}a11 7.5 0 0 1 22 0Z`)).join(''); },
      () => { two(); return lxs.map((lx) => box(lx - 4, y1 - o, 8, 8 + o, 1) + circle(lx, y1 + 12.5, 8) + circle(lx, y1 + 12.5, 3)).join(''); },
      () => {
        const tw = w * 0.3;
        zones.push(zone(cx - tw - 2, y1 - 2, cx + tw + 2, y1 + 21));
        return lxs.map((lx) => box(lx - 4, y1 - o, 8, 8 + o, 1)).join('') + box(cx - tw, y1 + 6, 2 * tw, 14, 7) +
          [-0.75, -0.25, 0.25, 0.75].map((k) => circle(cx + tw * k, y1 + 13, 4)).join('');
      },
      () => { two(); return lxs.map((lx) => line(T`M${lx} ${y1}l-5 2.2l10 2.2l-10 2.2l10 2.2l-10 2.2l5 2`) + box(lx - 9, y1 + 13, 18, 7, 2)).join(''); },
      () => { zones.push(zone(cx - 23, y1 - 2, cx + 23, y1 + 21)); return box(cx - 7, y1 - o, 14, 11 + o, 0) + path(T`M${cx - 21} ${y1 + 20}L${cx - 13} ${y1 + 10}H${cx + 13}L${cx + 21} ${y1 + 20}Z`); },
      () => { two(); return lxs.map((lx) => box(lx - 8, y1 - o, 16, 20 + o, 2) + line(T`M${lx - 8} ${y1 + 13}h16`)).join(''); },
    ][sp.legs]();

    return { svg: s, zones };
  }
  const ROBOTS = Array.from({ length: 50 }, (_, i) => {
    const q = (d) => (i / d) | 0;
    const sp = {
      head: i % 6, eyes: (i + q(6)) % 6, mouth: (i * 2 + q(5)) % 5, ears: (i * 3 + q(10)) % 5,
      antenna: (i * 3 + 1) % 7, arms: (i * 5 + q(8)) % 8, legs: (i + q(3)) % 6,
    };
    return {
      id: 'robot' + (i + 1), name: `로봇 ${i + 1}호`, group: 'robot', parts: sp, shape: ['robobody', 'robowide', 'robotall'][(i + q(7)) % 3], maxW: 138, maxH: 146, styles: POLY, cellScale: 0.9,
      zones: (b) => buildRobot(b, 0, sp).zones,
      draw: (b, o) => buildRobot(b, o, sp).svg,
    };
  });

  const FRAMES = [
    // ---------- 로봇 ----------
    ...ROBOTS,

    // ---------- 공룡 ----------
    ...DINOS,

    // ---------- 우주 ----------
    {
      id: 'saturn', name: '토성', group: 'space', shape: 'circle', maxW: 132, maxH: 132, styles: ['polar'], cellScale: 0.9,
      zones(b) {
        const R = b.w / 2;
        return [zone(b.x0 - 0.42 * R, b.cy - 0.2 * R, b.x0 + 0.06 * R, b.cy + 0.7 * R), zone(b.x1 - 0.06 * R, b.cy - 0.7 * R, b.x1 + 0.42 * R, b.cy + 0.2 * R)];
      },
      draw(b, o, m) {
        const R = b.w / 2;
        let s = T`<g transform="rotate(-18 ${b.cx} ${b.cy})">` + ellipse(b.cx, b.cy, 1.4 * R, 0.4 * R) + ellipse(b.cx, b.cy, 1.22 * R, 0.28 * R) + '</g>';
        for (const [dx, dy, sz] of [[-1.2, -0.95, 5], [1.2, 0.95, 5], [1.05, -1.1, 3.5], [-1.05, 1.1, 3.5], [-0.4, -1.2, 2.5]]) {
          const x = b.cx + dx * R, y = b.cy + dy * R;
          if (!nearMark(m, x, y, 14)) s += star(x, y, sz);
        }
        return s;
      },
    },
    {
      id: 'sun', name: '태양', group: 'space', shape: 'circle', maxW: 146, maxH: 146, styles: ['polar'], cellScale: 0.9,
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
          if (nearMark(m, ...P(R + 8, a), 17)) continue;
          s += path(T`M${p1[0]} ${p1[1]}L${p2[0]} ${p2[1]}L${p3[0]} ${p3[1]}Z`);
        }
        return s;
      },
    },
    {
      id: 'planet', name: '행성과 달', group: 'space', shape: 'circle', maxW: 136, maxH: 136, styles: ['polar'], cellScale: 0.9,
      moon(b) {
        const R = b.w / 2, t = -0.6, rot = 0.26;
        const ex = 1.34 * R * Math.cos(t), ey = 0.5 * R * Math.sin(t);
        return [b.cx + ex * Math.cos(rot) - ey * Math.sin(rot), b.cy + ex * Math.sin(rot) + ey * Math.cos(rot), 0.15 * R];
      },
      zones(b) {
        const [mx, my, mr] = this.moon(b);
        return [zone(mx - mr - 3, my - mr - 3, mx + mr + 3, my + mr + 3)];
      },
      extent: (b) => zone(b.x0 - 0.36 * b.w / 2, b.y0, b.x1 + 0.36 * b.w / 2, b.y1),
      draw(b, o, m) {
        const R = b.w / 2, [mx, my, mr] = this.moon(b);
        let s = T`<g transform="rotate(15 ${b.cx} ${b.cy})">` + ellipse(b.cx, b.cy, 1.34 * R, 0.5 * R, 'fill="none" stroke-dasharray="1.5 2.5"') + '</g>';
        s += circle(mx, my, mr) + circle(mx - mr * 0.3, my - mr * 0.25, mr * 0.26) + circle(mx + mr * 0.35, my + mr * 0.2, mr * 0.18) + circle(mx - mr * 0.1, my + mr * 0.5, mr * 0.13);
        for (const [dx, dy, sz] of [[-1.2, -0.9, 5], [1.15, 1.0, 4.5], [-1.1, 0.95, 3], [0.5, -1.2, 2.5]]) {
          const x = b.cx + dx * R, y = b.cy + dy * R;
          if (!nearMark(m, x, y, 14)) s += star(x, y, sz);
        }
        return s;
      },
    },
    {
      id: 'ufo', name: 'UFO', group: 'space', shape: 'disc', maxW: 170, maxH: 100, styles: [...POLY, 'contour'], cellScale: 0.9,
      zones(b) {
        const r = 0.2 * b.w;
        return [zone(b.cx - r - 4, b.y0 - 26, b.cx + r + 4, b.y0 + 0.2 * b.h),
          ...[-1, 0, 1].map((k) => zone(b.cx + k * 0.33 * b.w - 9, b.y1 - 0.2 * b.h, b.cx + k * 0.33 * b.w + 9, b.y1 + 20))];
      },
      draw(b) {
        const { y0, y1, w, h, cx } = b;
        const r = 0.2 * w, dy = y0 + 0.12 * w, top = dy - r;
        let s = '';
        // 착륙 다리
        for (const k of [-1, 0, 1]) {
          const ax = cx + k * 0.27 * w, ay = y1 - (k ? 0.2 * h : 2), fx = cx + k * 0.33 * w, fy = y1 + 14;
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
      id: 'rocketship', name: '우주 로켓', group: 'space', shape: 'rocketbody', maxW: 112, maxH: 142, styles: POLY, cellScale: 0.9,
      zones: (b) => [
        zone(b.x0 - 2, b.y0 - 42, b.x1 + 2, b.y0 + 2),
        zone(b.x0 - 25, b.y1 - 46, b.x0 + 2, b.y1 + 14), zone(b.x1 - 2, b.y1 - 46, b.x1 + 25, b.y1 + 14),
        zone(b.cx - 0.3 * b.w, b.y1 - 2, b.cx + 0.3 * b.w, b.y1 + 31),
      ],
      draw({ x0, y0, x1, y1, w, cx }, o) {
        let s = path(T`M${cx - 0.26 * w} ${y1 - o}Q${cx - 0.24 * w} ${y1 + 16} ${cx - 0.13 * w} ${y1 + 10}Q${cx - 0.08 * w} ${y1 + 25} ${cx} ${y1 + 29}Q${cx + 0.08 * w} ${y1 + 25} ${cx + 0.13 * w} ${y1 + 10}Q${cx + 0.24 * w} ${y1 + 16} ${cx + 0.26 * w} ${y1 - o}Z`);
        s += path(T`M${cx - 0.1 * w} ${y1 - o}Q${cx - 0.07 * w} ${y1 + 11} ${cx} ${y1 + 15}Q${cx + 0.07 * w} ${y1 + 11} ${cx + 0.1 * w} ${y1 - o}`, NONE);
        s += path(T`M${x0 + o} ${y1 - 43}Q${x0 - 23} ${y1 - 18} ${x0 - 20} ${y1 + 11}L${x0 + o} ${y1 - 6}Z`);
        s += path(T`M${x1 - o} ${y1 - 43}Q${x1 + 23} ${y1 - 18} ${x1 + 20} ${y1 + 11}L${x1 - o} ${y1 - 6}Z`);
        s += path(T`M${x0} ${y0 + o}Q${x0 + 3} ${y0 - 24} ${cx} ${y0 - 39}Q${x1 - 3} ${y0 - 24} ${x1} ${y0 + o}Z`);
        s += circle(cx, y0 - 13, 6) + circle(cx, y0 - 13, 3.5);
        return s;
      },
    },
  ];

  return { FRAMES };
});
