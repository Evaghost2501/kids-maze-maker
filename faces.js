/*
 * 준비된 캐릭터 얼굴: 머리 모양·눈·입·안경·수염 등을 조합해 선 그림(SVG)으로 그린다.
 * 사진을 올리지 않아도 가족 구성원마다 하나씩 골라 쓸 수 있다.
 *   FACES    : [{ id, label, group, svg }]  (svg 는 100×100 크기의 완성된 SVG 문자열)
 *   faceURL  : id → <img> 나 SVG <image> 에 바로 쓸 수 있는 주소(data URL)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MazeFaces = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const INK = '#222';
  const HAIR = { k: '#2b2b2b', g: '#9a9a9a', w: '#ffffff', b: '#6b6b6b' }; // 검정 / 회색 / 흰색 / 짙은 회색
  const P = (d, fill) => `<path d="${d}" fill="${fill || 'none'}"/>`;
  const C = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill || 'none'}"/>`;
  const E = (x, y, rx, ry, fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill || 'none'}"/>`;
  const DOT = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" stroke="none"/>`;

  // ---------- 머리카락: back 은 얼굴 뒤, front 는 얼굴 앞 ----------
  const HAIRS = {
    short: (c) => ({ front: P('M22 52Q18 17 50 17Q82 17 78 52Q75 36 50 33Q25 36 22 52Z', c) }),
    bowl: (c) => ({ front: P('M21 54Q17 15 50 15Q83 15 79 54L76 42L69 46L62 41L55 46L48 41L41 46L34 41L27 46L24 42Z', c) }),
    part: (c) => ({ front: P('M22 52Q17 16 52 16Q84 18 78 52Q77 38 62 30Q42 44 25 38Q22 44 22 52Z', c) }),
    spiky: (c) => ({ front: P('M22 50L19 34L27 38L26 22L35 30L39 13L47 27L55 11L60 27L70 15L70 31L80 25L76 40L82 44L78 52Q74 36 50 34Q26 36 22 50Z', c) }),
    long: (c) => ({ back: P('M17 96Q10 14 50 13Q90 14 83 96Z', c), front: P('M23 50Q22 22 50 21Q78 22 77 50Q66 30 50 36Q34 30 23 50Z', c) }),
    longpart: (c) => ({ back: P('M16 94Q10 14 50 13Q90 14 84 94Q70 98 66 90L34 90Q30 98 16 94Z', c), front: P('M23 52Q20 20 54 20Q80 22 77 52Q74 34 58 28Q40 42 23 52Z', c) }),
    bob: (c) => ({ back: P('M16 74Q10 14 50 13Q90 14 84 74Q78 80 70 74L30 74Q22 80 16 74Z', c), front: P('M23 50Q22 22 50 21Q78 22 77 50L72 40L64 44L57 39L50 44L43 39L36 44L28 40Z', c) }),
    pony: (c) => ({ back: P('M74 26Q96 22 92 50Q90 66 80 70Q86 52 76 40Z', c), front: P('M22 52Q18 17 50 17Q82 17 78 52Q75 36 50 33Q25 36 22 52Z', c) + C(76, 28, 3.2, '#fff') }),
    pigtails: (c) => ({ back: E(13, 60, 9, 15, c) + E(87, 60, 9, 15, c), front: P('M22 52Q18 17 50 17Q82 17 78 52L73 41L64 45L57 39L50 45L43 39L36 45L27 41Z', c) + C(19, 46, 3, '#fff') + C(81, 46, 3, '#fff') }),
    bun: (c) => ({ back: C(50, 13, 11, c), front: P('M22 52Q18 19 50 19Q82 19 78 52Q75 38 50 35Q25 38 22 52Z', c) }),
    buns: (c) => ({ back: C(24, 20, 10, c) + C(76, 20, 10, c), front: P('M22 52Q18 19 50 19Q82 19 78 52Q72 34 50 38Q28 34 22 52Z', c) }),
    curly: (c) => ({ back: [[22, 46], [20, 34], [26, 23], [36, 16], [50, 13], [64, 16], [74, 23], [80, 34], [78, 46]].map(([x, y]) => C(x, y, 9.5, c)).join(''), front: [[32, 30], [44, 26], [56, 26], [68, 30]].map(([x, y]) => C(x, y, 8, c)).join('') }),
    perm: (c) => ({ back: [[18, 58], [17, 44], [21, 31], [30, 21], [42, 15], [58, 15], [70, 21], [79, 31], [83, 44], [82, 58]].map(([x, y]) => C(x, y, 10, c)).join(''), front: [[30, 33], [40, 28], [50, 26], [60, 28], [70, 33]].map(([x, y]) => C(x, y, 7, c)).join('') }),
    bald: () => ({}),
    sides: (c) => ({ back: E(20, 52, 7, 11, c) + E(80, 52, 7, 11, c) }),
    thin: (c) => ({ back: E(20, 50, 6, 10, c) + E(80, 50, 6, 10, c), front: P('M38 24Q44 17 50 23M48 23Q54 16 62 23') }),
    baby: () => ({ front: P('M50 20Q44 10 52 9Q59 10 54 16') }),
    tuft: (c) => ({ front: P('M36 24Q40 12 50 20Q54 10 64 24Q50 28 36 24Z', c) }),
    cap: (c) => ({ front: P('M21 46Q20 16 50 16Q80 16 79 46Z', c) + P('M21 46H92Q94 40 79 40', '#fff') + C(50, 16, 2.6, '#fff') }),
    hat: (c) => ({ front: P('M24 40Q26 12 50 12Q74 12 76 40Z', c) + P('M12 40H88Q90 46 50 46Q10 46 12 40Z', '#fff') }),
  };

  // ---------- 얼굴 하나 그리기 ----------
  // s: { kind:'kid'|'adult'|'old'|'baby', hair, hc(색), eyes, mouth, glasses, beard, brows, blush, extra }
  function person(s) {
    const kid = s.kind === 'kid' || s.kind === 'baby';
    const rx = kid ? 29 : 27, ry = kid ? 28 : 31, cy = kid ? 56 : 55, ey = kid ? 58 : 55;
    const hair = (HAIRS[s.hair] || HAIRS.short)(HAIR[s.hc || 'k']);
    let o = '';
    o += hair.back || '';
    // 어깨와 목
    o += P(kid ? 'M24 104Q26 84 50 84Q74 84 76 104Z' : 'M16 104Q18 84 50 84Q82 84 84 104Z', '#fff');
    o += P(s.collar === 'v' ? 'M41 85L50 96L59 85' : s.collar === 'round' ? 'M40 85Q50 94 60 85' : 'M42 86L50 92L58 86');
    // 귀, 얼굴
    o += C(50 - rx, cy + 2, 5.5, '#fff') + C(50 + rx, cy + 2, 5.5, '#fff');
    o += E(50, cy, rx, ry, '#fff');
    o += hair.front || '';
    // 눈썹
    if (s.brows !== 0) o += s.kind === 'old' ? P(`M34 ${ey - 9}q6 -4 11 0M55 ${ey - 9}q5 -4 11 0`) : s.brows === 'thick' ? P(`M33 ${ey - 9}h11M56 ${ey - 9}h11`).replace('fill=', 'stroke-width="3.6" fill=') : P(`M34 ${ey - 8}q5 -3 10 0M56 ${ey - 8}q5 -3 10 0`);
    // 눈
    const L = 39, R = 61;
    o += {
      dot: DOT(L, ey, 2.7) + DOT(R, ey, 2.7),
      big: C(L, ey, 4.6, '#fff') + C(R, ey, 4.6, '#fff') + DOT(L + 0.8, ey + 0.4, 2.6) + DOT(R + 0.8, ey + 0.4, 2.6),
      smile: P(`M${L - 5} ${ey + 1}q5 -6 10 0M${R - 5} ${ey + 1}q5 -6 10 0`),
      lash: DOT(L, ey, 2.7) + DOT(R, ey, 2.7) + P(`M${L - 5} ${ey - 2}l-3 -2M${R + 5} ${ey - 2}l3 -2`),
      wink: DOT(L, ey, 2.7) + P(`M${R - 5} ${ey}q5 -5 10 0`),
      sleepy: P(`M${L - 5} ${ey - 1}q5 5 10 0M${R - 5} ${ey - 1}q5 5 10 0`),
    }[s.eyes || 'dot'];
    // 볼, 코, 입
    if (s.blush || kid) o += P(`M${L - 9} ${ey + 9}l3 -2M${L - 5} ${ey + 10}l3 -2M${R + 5} ${ey + 8}l3 2M${R + 9} ${ey + 7}l3 2`).replace('fill=', 'stroke-width="1.3" fill=');
    o += kid ? P(`M48 ${ey + 7}q2 2 4 0`) : P(`M50 ${ey + 3}q-4 8 2 9`);
    const my = kid ? ey + 14 : ey + 17;
    o += {
      smile: P(`M41 ${my}q9 8 18 0`),
      open: P(`M40 ${my - 1}H60Q58 ${my + 10} 50 ${my + 10}Q42 ${my + 10} 40 ${my - 1}Z`, '#fff') + P(`M44 ${my + 6}q6 -3 12 0`),
      small: P(`M45 ${my + 1}q5 4 10 0`),
      flat: P(`M43 ${my + 2}h14`),
      o: E(50, my + 2, 3.6, 4.2, '#fff'),
      teeth: P(`M40 ${my - 1}H60Q58 ${my + 9} 50 ${my + 9}Q42 ${my + 9} 40 ${my - 1}Z`, '#fff') + P(`M41 ${my + 2.5}H59`),
    }[s.mouth || 'smile'];
    // 주름, 수염, 안경, 꾸밈
    if (s.kind === 'old') o += P(`M29 ${ey + 12}q3 4 2 9M71 ${ey + 12}q-3 4 -2 9M40 ${ey - 16}h20`).replace('fill=', 'stroke-width="1.4" fill=');
    if (s.beard === 'full') o += P(`M24 ${ey + 6}Q24 ${cy + ry + 8} 50 ${cy + ry + 8}Q76 ${cy + ry + 8} 76 ${ey + 6}Q70 ${ey + 14} 62 ${ey + 12}Q50 ${ey + 8} 38 ${ey + 12}Q30 ${ey + 14} 24 ${ey + 6}Z`, HAIR[s.hc || 'k']) + P(`M42 ${my + 3}q8 6 16 0`, '#fff');
    if (s.beard === 'stubble') o += P([28, 33, 38, 43, 48, 53, 58, 63, 68].map((x, i) => `M${x} ${my + 9 - Math.abs(i - 4) * 2.4}v4`).join('')).replace('fill=', 'stroke-width="1.5" fill=');
    if (s.beard === 'mustache') o += P(`M38 ${my - 3}Q44 ${my - 8} 50 ${my - 4}Q56 ${my - 8} 62 ${my - 3}Q56 ${my + 1} 50 ${my - 2}Q44 ${my + 1} 38 ${my - 3}Z`, HAIR[s.hc || 'k']);
    if (s.beard === 'goatee') o += P(`M43 ${my + 9}Q50 ${my + 22} 57 ${my + 9}Q50 ${my + 13} 43 ${my + 9}Z`, HAIR[s.hc || 'k']);
    if (s.glasses === 'round') o += C(L, ey, 8.5) + C(R, ey, 8.5) + P(`M${L + 8.5} ${ey}h5M${L - 8.5} ${ey}H${50 - rx}M${R + 8.5} ${ey}H${50 + rx}`);
    if (s.glasses === 'square') o += `<rect x="${L - 9}" y="${ey - 7}" width="18" height="14" rx="3" fill="none"/><rect x="${R - 9}" y="${ey - 7}" width="18" height="14" rx="3" fill="none"/>` + P(`M${L + 9} ${ey}h4M${L - 9} ${ey}H${50 - rx}M${R + 9} ${ey}H${50 + rx}`);
    if (s.extra === 'bow') o += P('M50 17L38 9V25ZM50 17L62 9V25Z', '#fff') + C(50, 17, 3.2, '#fff');
    if (s.extra === 'sidebow') o += P('M72 26L62 20V32ZM72 26L82 20V32Z', '#fff') + C(72, 26, 2.8, '#fff');
    if (s.extra === 'band') o += P('M22 40Q50 18 78 40', 'none').replace('fill=', 'stroke-width="4.5" stroke="#fff" fill=') + P('M21 43Q50 21 79 43M23 37Q50 15 77 37');
    if (s.extra === 'pacifier') o += C(50, my + 3, 5.5, '#fff') + C(50, my + 3, 2);
    if (s.extra === 'earrings') o += C(50 - rx, cy + 10, 2.2, '#fff') + C(50 + rx, cy + 10, 2.2, '#fff');
    return o;
  }

  // ---------- 동물 친구 ----------
  function animal(kind) {
    const eyes = DOT(40, 54, 3) + DOT(60, 54, 3);
    const muzzle = (y) => E(50, y + 4, 12, 9, '#fff') + P(`M46 ${y - 1}h8l-4 4Z`, INK) + P(`M50 ${y + 3}v4M44 ${y + 9}q3 3 6 -2q3 5 6 2`);
    const body = P('M22 104Q24 86 50 86Q76 86 78 104Z', '#fff');
    if (kind === 'dog') return body + E(22, 52, 10, 22, HAIR.b) + E(78, 52, 10, 22, HAIR.b) + E(50, 54, 28, 29, '#fff') + P('M56 28Q74 30 72 52Q62 50 56 28Z', HAIR.g) + eyes + muzzle(62) + P('M47 76q3 8 6 0', '#fff');
    if (kind === 'puppy') return body + P('M24 34L18 12L42 26Z', '#fff') + P('M76 34L82 12L58 26Z', HAIR.b) + E(50, 54, 28, 28, '#fff') + eyes + muzzle(62) + P('M33 46q6 -5 12 0M55 46q6 -5 12 0');
    if (kind === 'cat') return body + P('M24 40L20 10L44 28Z', '#fff') + P('M76 40L80 10L56 28Z', '#fff') + E(50, 55, 29, 26, '#fff') + P('M34 54q6 -7 12 0M54 54q6 -7 12 0') + P('M47 62h6l-3 3Z', INK) + P('M50 65v3M44 70q3 3 6 -2q3 5 6 2M14 58l16 4M14 68l16 -2M86 58l-16 4M86 68l-16 -2');
    if (kind === 'blackcat') return body + P('M24 40L20 10L44 28Z', HAIR.k) + P('M76 40L80 10L56 28Z', HAIR.k) + E(50, 55, 29, 26, HAIR.k) + C(40, 53, 5, '#fff') + C(60, 53, 5, '#fff') + DOT(40, 53, 2.2) + DOT(60, 53, 2.2) + P('M47 63h6l-3 3Z', '#fff').replace(/<path /, '<path stroke="#fff" ') + P('M14 58l14 4M14 68l14 -2M86 58l-14 4M86 68l-14 -2');
    if (kind === 'rabbit') return body + E(38, 22, 8, 22, '#fff') + E(62, 22, 8, 22, '#fff') + P('M38 12v20M62 12v20') + E(50, 58, 27, 25, '#fff') + eyes.replace(/54/g, '56') + P('M47 64h6l-3 3Z', INK) + P('M50 67v3M44 72q3 3 6 -2q3 5 6 2') + P('M47 74v6h6v-6', '#fff');
    if (kind === 'bear') return body + C(26, 30, 11, HAIR.b) + C(74, 30, 11, HAIR.b) + C(26, 30, 5, '#fff') + C(74, 30, 5, '#fff') + E(50, 54, 29, 28, '#fff') + eyes + muzzle(62);
    if (kind === 'hamster') return body + C(27, 32, 9, '#fff') + C(73, 32, 9, '#fff') + E(50, 56, 31, 26, '#fff') + P('M30 40Q50 26 70 40Q60 34 50 44Q40 34 30 40Z', HAIR.g) + eyes.replace(/54/g, '55') + P('M47 62h6l-3 3Z', INK) + P('M44 68q3 3 6 -2q3 5 6 2') + P('M26 66l3 -2M30 68l3 -2M70 66l3 2M67 68l3 2').replace('fill=', 'stroke-width="1.3" fill=');
    return body + E(50, 54, 28, 28, '#fff') + eyes;
  }

  const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#fff"/><g fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;

  // ---------- 준비된 캐릭터 목록 ----------
  const K = (label, s) => ['아이', label, Object.assign({ kind: 'kid' }, s)];
  const W = (label, s) => ['어른', label, Object.assign({ kind: 'adult' }, s)];
  const O = (label, s) => ['할머니·할아버지', label, Object.assign({ kind: 'old' }, s)];
  const LIST = [
    K('짧은 머리 아이', { hair: 'bowl', eyes: 'dot', mouth: 'open' }),
    K('옆가르마 아이', { hair: 'part', eyes: 'big', mouth: 'smile' }),
    K('삐죽 머리 아이', { hair: 'spiky', eyes: 'dot', mouth: 'teeth' }),
    K('스포츠머리 아이', { hair: 'short', eyes: 'smile', mouth: 'open' }),
    K('안경 쓴 아이', { hair: 'bowl', eyes: 'dot', mouth: 'smile', glasses: 'round' }),
    K('모자 쓴 아이', { hair: 'cap', hc: 'g', eyes: 'big', mouth: 'smile' }),
    K('곱슬머리 아이', { hair: 'curly', eyes: 'dot', mouth: 'open' }),
    K('양갈래 머리 아이', { hair: 'pigtails', eyes: 'lash', mouth: 'open' }),
    K('단발머리 아이', { hair: 'bob', eyes: 'big', mouth: 'smile' }),
    K('긴 머리 아이', { hair: 'long', eyes: 'lash', mouth: 'small', extra: 'sidebow' }),
    K('묶은 머리 아이', { hair: 'pony', eyes: 'smile', mouth: 'open' }),
    K('당고머리 아이', { hair: 'buns', eyes: 'big', mouth: 'teeth' }),
    K('리본 단 아이', { hair: 'bob', eyes: 'wink', mouth: 'open', extra: 'bow' }),
    K('머리띠 한 아이', { hair: 'long', hc: 'b', eyes: 'dot', mouth: 'smile', extra: 'band' }),
    K('안경 쓴 단발 아이', { hair: 'bob', eyes: 'dot', mouth: 'smile', glasses: 'round' }),
    K('밝은 머리 아이', { hair: 'part', hc: 'g', eyes: 'smile', mouth: 'teeth' }),
    ['아기', '아기', { kind: 'baby', hair: 'baby', eyes: 'big', mouth: 'small', brows: 0 }],
    ['아기', '쪽쪽이 문 아기', { kind: 'baby', hair: 'tuft', eyes: 'dot', mouth: 'small', extra: 'pacifier', brows: 0 }],
    ['아기', '리본 단 아기', { kind: 'baby', hair: 'tuft', eyes: 'lash', mouth: 'open', extra: 'bow', brows: 0 }],
    W('긴 머리 어른', { hair: 'longpart', eyes: 'lash', mouth: 'smile' }),
    W('단발머리 어른', { hair: 'bob', eyes: 'dot', mouth: 'smile', extra: 'earrings' }),
    W('묶은 머리 어른', { hair: 'pony', eyes: 'lash', mouth: 'open' }),
    W('올림머리 어른', { hair: 'bun', eyes: 'smile', mouth: 'smile', extra: 'earrings' }),
    W('안경 쓴 긴 머리 어른', { hair: 'long', eyes: 'dot', mouth: 'small', glasses: 'round' }),
    W('곱슬머리 어른', { hair: 'curly', eyes: 'lash', mouth: 'teeth' }),
    W('밝은 긴 머리 어른', { hair: 'longpart', hc: 'g', eyes: 'smile', mouth: 'smile' }),
    W('짧은 머리 어른', { hair: 'part', eyes: 'lash', mouth: 'smile', extra: 'earrings' }),
    W('옆가르마 어른', { hair: 'part', eyes: 'dot', mouth: 'smile', brows: 'thick', collar: 'v' }),
    W('짧은 머리 어른', { hair: 'short', eyes: 'dot', mouth: 'teeth', brows: 'thick', collar: 'v' }),
    W('안경 쓴 어른', { hair: 'part', eyes: 'dot', mouth: 'smile', glasses: 'square', brows: 'thick', collar: 'v' }),
    W('안경에 수염 난 어른', { hair: 'part', eyes: 'smile', mouth: 'open', glasses: 'square', beard: 'stubble', brows: 'thick', collar: 'v' }),
    W('수염 난 어른', { hair: 'short', eyes: 'dot', mouth: 'smile', beard: 'full', brows: 'thick', collar: 'v' }),
    W('콧수염 어른', { hair: 'part', eyes: 'dot', mouth: 'small', beard: 'mustache', brows: 'thick', collar: 'v' }),
    W('삐죽 머리 어른', { hair: 'spiky', eyes: 'dot', mouth: 'teeth', beard: 'goatee', collar: 'v' }),
    W('곱슬머리 안경 어른', { hair: 'curly', eyes: 'dot', mouth: 'smile', glasses: 'round', brows: 'thick', collar: 'v' }),
    W('민머리 어른', { hair: 'bald', eyes: 'smile', mouth: 'teeth', brows: 'thick', beard: 'stubble', collar: 'v' }),
    W('모자 쓴 어른', { hair: 'cap', hc: 'b', eyes: 'dot', mouth: 'smile', brows: 'thick', collar: 'v' }),
    O('파마머리 할머니', { hair: 'perm', hc: 'g', eyes: 'smile', mouth: 'smile' }),
    O('안경 쓴 할머니', { hair: 'perm', hc: 'w', eyes: 'dot', mouth: 'smile', glasses: 'round' }),
    O('올림머리 할머니', { hair: 'bun', hc: 'g', eyes: 'smile', mouth: 'small', extra: 'earrings' }),
    O('단발 할머니', { hair: 'bob', hc: 'g', eyes: 'dot', mouth: 'teeth', glasses: 'square' }),
    O('할아버지', { hair: 'sides', hc: 'g', eyes: 'smile', mouth: 'smile', collar: 'v' }),
    O('안경 쓴 할아버지', { hair: 'thin', hc: 'g', eyes: 'dot', mouth: 'smile', glasses: 'square', collar: 'v' }),
    O('콧수염 할아버지', { hair: 'short', hc: 'g', eyes: 'smile', mouth: 'small', beard: 'mustache', collar: 'v' }),
    O('흰 수염 할아버지', { hair: 'sides', hc: 'w', eyes: 'dot', mouth: 'smile', beard: 'full', collar: 'v' }),
    O('모자 쓴 할아버지', { hair: 'hat', hc: 'g', eyes: 'smile', mouth: 'teeth', glasses: 'round', collar: 'v' }),
    ['동물 친구', '강아지', 'dog'], ['동물 친구', '귀 쫑긋 강아지', 'puppy'], ['동물 친구', '고양이', 'cat'], ['동물 친구', '까만 고양이', 'blackcat'],
    ['동물 친구', '토끼', 'rabbit'], ['동물 친구', '곰', 'bear'], ['동물 친구', '햄스터', 'hamster'],
  ];
  const FACES = LIST.map(([group, label, s], i) => ({ id: 'f' + (i + 1), group, label, svg: wrap(typeof s === 'string' ? animal(s) : person(s)) }));
  const byId = new Map(FACES.map((f) => [f.id, f]));
  const cache = new Map();
  function faceURL(id) {
    const f = byId.get(id) || FACES[0];
    if (!cache.has(f.id)) cache.set(f.id, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(f.svg));
    return cache.get(f.id);
  }

  return { FACES, faceURL };
});
