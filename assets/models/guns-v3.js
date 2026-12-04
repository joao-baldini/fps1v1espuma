// AIM.DUELO — Armas v3: modelos próprios, estilizados (silhuetas grossas, perfis chanfrados, painéis em dois tons e
// filetes de cor viva por família). Nada é copiado de outro jogo: cada arma é uma versão estilizada da arma real.
// Convenção (igual à do jogo): a arma aponta para -z, y para cima, x para a direita; metros. Cada peça é
// [mínimo, máximo, cor, malha {vertices, indices}, marca], com marca 'mag' (pente), 'bolt' (ferrolho/alavanca),
// 'pump' (telha) ou 'slide' (ferrolho da Deagle) para as animações de recarga.
// As pegadas (cabo de pistola e guarda-mão) ficam nos pontos que o jogo usa para fechar as mãos (GRIP_FIT).
(() => {
  'use strict';
  // Papéis de cor (as skins exclusivas trocam por papel)
  const R = {
    body: 0x2c323b, body2: 0x3a424d, poly: 0x1f242b, dark: 0x14171b, metal: 0x7f8a96, light: 0xc3ccd6,
    wood: 0x9a5a32, wood2: 0x7c4626,
  };
  // Sem detalhes coloridos: os "filetes" e anéis usam um grafite um pouco mais claro que o corpo (as skins ainda os trocam).
  const NEUTRAL = 0x4b535d;
  const ACC = { rifle: NEUTRAL, galil: NEUTRAL, m4a4: NEUTRAL, m4a1s: NEUTRAL, famas: NEUTRAL, ump: NEUTRAL, bucky: NEUTRAL,
    sniper: NEUTRAL, ssg: NEUTRAL, usps: NEUTRAL, glock: NEUTRAL, pistol: NEUTRAL };

  // ---------- geometria ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  function finish(V, T, hex, tag) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], vertices = [], indices = [];
    for (const v of V) { vertices.push(v[0], v[1], v[2]); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } }
    for (const t of T) indices.push(t[0], t[1], t[2]);
    const p = [lo, hi, hex, { vertices, indices }]; if (tag) p.push(tag); return p;
  }
  // triângulo com a face virada para `want`
  function tri(T, V, a, b, c, want) {
    const n = cross(sub(V[b], V[a]), sub(V[c], V[a]));
    if (dot(n, want) < 0) T.push([a, c, b]); else T.push([a, b, c]);
  }
  // corte em orelhas de um polígono (z, y) já no sentido anti-horário
  function earcut(P) {
    const n = P.length, left = P.map((_, i) => i), out = [], cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    for (let guard = 0; left.length > 3 && guard < 500; guard++) {
      let cut = false;
      for (let i = 0; i < left.length && !cut; i++) {
        const ia = left[(i + left.length - 1) % left.length], ib = left[i], ic = left[(i + 1) % left.length], a = P[ia], b = P[ib], c = P[ic];
        if (cr(a, b, c) <= 1e-12) continue;
        if (left.some(j => j !== ia && j !== ib && j !== ic && cr(a, b, P[j]) >= 0 && cr(b, c, P[j]) >= 0 && cr(c, a, P[j]) >= 0)) continue;
        out.push([ia, ib, ic]); left.splice(i, 1); cut = true;
      }
      if (!cut) break;
    }
    if (left.length === 3) out.push(left.slice());
    return out;
  }
  // Perfil lateral (z, y) extrudado em x, de x0 - w a x0 + w, com chanfro em volta das duas faces.
  function prof(outline, w, hex, o = {}) {
    let P = outline.map(p => [p[0], p[1]]);
    const area = P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    if (area < 0) P.reverse();
    const n = P.length, x0 = o.x0 || 0, b = Math.min(o.bevel ?? .0035, w * .45);
    // vértices recuados para o chanfro (pela bissetriz das normais de fora)
    const out2 = (i) => { const a = P[i], c = P[(i + 1) % n], dz = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dz, dy) || 1; return [dy / l, -dz / l]; };
    const Q = P.map((p, i) => { const n1 = out2((i + n - 1) % n), n2 = out2(i); let m = [n1[0] + n2[0], n1[1] + n2[1]]; const l = Math.hypot(m[0], m[1]) || 1; m = [m[0] / l, m[1] / l];
      const k = b / Math.max(.4, m[0] * n2[0] + m[1] * n2[1]); return [p[0] - m[0] * k, p[1] - m[1] * k]; });
    const V = [], T = [];
    const layers = [[Q, x0 + w], [P, x0 + w - b], [P, x0 - w + b], [Q, x0 - w]];
    for (const [L, x] of layers) for (const [z, y] of L) V.push([x, y, z]);
    const caps = earcut(P);
    for (const t of caps) { tri(T, V, t[0], t[1], t[2], [1, 0, 0]); tri(T, V, 3 * n + t[0], 3 * n + t[1], 3 * n + t[2], [-1, 0, 0]); }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, e = out2(i), side = [0, e[1], e[0]];
      for (let L = 0; L < 3; L++) {
        const a = L * n + i, bb = L * n + j, c = (L + 1) * n + j, d = (L + 1) * n + i;
        const want = L === 0 ? nrm([.7, side[1], side[2]]) : L === 2 ? nrm([-.7, side[1], side[2]]) : side;
        tri(T, V, a, bb, c, want); tri(T, V, a, c, d, want);
      }
    }
    return finish(V, T, hex, o.tag);
  }
  // Tubo facetado de a até b (raios r0, r1), com tampas.
  function tube(a, b, r0, r1, hex, seg = 10, tag, phase = Math.PI / seg) {
    const ax = nrm(sub(b, a)), u = nrm(cross(Math.abs(ax[1]) > .9 ? [1, 0, 0] : [0, 1, 0], ax)), v = cross(ax, u), V = [], T = [];
    for (const [c, r] of [[a, r0], [b, r1]]) for (let i = 0; i < seg; i++) { const t = i / seg * Math.PI * 2 + phase, cs = Math.cos(t) * r, sn = Math.sin(t) * r; V.push([c[0] + u[0] * cs + v[0] * sn, c[1] + u[1] * cs + v[1] * sn, c[2] + u[2] * cs + v[2] * sn]); }
    V.push(a.slice(), b.slice());
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg, mid = [(V[i][0] + V[seg + j][0]) / 2 - (a[0] + b[0]) / 2, (V[i][1] + V[seg + j][1]) / 2 - (a[1] + b[1]) / 2, (V[i][2] + V[seg + j][2]) / 2 - (a[2] + b[2]) / 2];
      tri(T, V, i, j, seg + j, mid); tri(T, V, i, seg + j, seg + i, mid);
      tri(T, V, 2 * seg, j, i, ax.map(x => -x)); tri(T, V, 2 * seg + 1, seg + i, seg + j, ax);
    }
    return finish(V, T, hex, tag);
  }
  const box = (lo, hi, hex, tag) => { const p = [lo, hi, hex]; if (tag) { p.push(null, tag); } return p; };
  // caixa dos dois lados (x positivo e negativo)
  const sides = (lo, hi, hex, tag) => [box(lo, hi, hex, tag), box([-hi[0], lo[1], lo[2]], [-lo[0], hi[1], hi[2]], hex, tag)];
  // filete de cor nas duas laterais, de z0 a z1 na altura y (altura h), saindo da largura w
  const stripe = () => [];   // filetes de cor removidos
  // Cabo de pistola inclinado (slope = quanto o cabo vai para trás por metro de descida), centrado em (gz, gy).
  function grip(gz, gy, d, w, hex, o = {}) {
    const s = o.slope ?? .3, top = gy + (o.up ?? .055), bot = gy - (o.down ?? .06), zf = y => gz - d + s * (gy - y), zb = y => gz + d + s * (gy - y);
    const pts = [[zf(top), top], [zb(top), top], [zb(bot) + .004, bot + .008], [zb(bot) - .006, bot], [zf(bot) + .006, bot], [zf(bot) - .002, bot + .01],
      [zf(gy - .03) - .004, gy - .03], [zf(gy) - .002, gy], [zf(gy + .03) - .004, gy + .03]];
    const parts = [prof(pts, w, hex, { bevel: .004 })];
    if (o.acc) parts.push(...stripe(zf(gy + .03) + .006, zb(gy + .03) - .01, gy + .03, .005, w - .0005, o.acc));
    return parts;
  }
  // guarda-mato e gatilho na frente do cabo
  function guard(zf, zb, yTop, yBot, hex, trig = R.metal) {
    return [prof([[zf, yTop], [zf - .006, yTop], [zf - .006, yBot - .004], [zb + .004, yBot - .004], [zb + .004, yBot + .002], [zf, yBot + .002]], .0045, hex, { bevel: .0015 }),
      prof([[zf + .028, yTop], [zf + .02, yTop - .02], [zf + .026, yTop - .028], [zf + .034, yTop - .008]], .0032, trig, { bevel: .001 })];
  }
  const ring = (z, y, r, len, hex) => tube([0, y, z], [0, y, z - len], r, r, hex, 10);

  // ---------- armas ----------
  const G = {};
  // AK-47: caixa robusta com tampa arredondada, guarda-mão em madeira estilizada com filetes laranja, carregador curvo.
  G.rifle = () => { const A = ACC.rifle; return { muzzle: [0, .01, -.69], parts: [
    prof([[.065, .03], [-.30, .03], [-.30, -.036], [-.17, -.036], [-.15, -.03], [.04, -.03], [.065, -.012]], .027, R.body),
    prof([[.058, .03], [-.27, .03], [-.27, .041], [-.25, .052], [.03, .052], [.058, .042]], .023, R.body2),
    prof([[-.30, .03], [-.258, .03], [-.258, .048], [-.27, .056], [-.30, .056]], .016, R.dark),
    ...stripe(-.28, .03, .0, .012, .027, A),
    prof([[-.31, .006], [-.505, .006], [-.512, -.012], [-.50, -.04], [-.48, -.047], [-.33, -.047], [-.31, -.036]], .029, R.wood),
    ...stripe(-.49, -.335, -.022, .01, .029, A),
    prof([[-.30, .006], [-.492, .006], [-.497, .02], [-.483, .033], [-.31, .033]], .021, R.wood2),
    box([-.016, -.012, -.522], [.016, .036, -.492], R.dark),
    tube([0, .012, -.49], [0, .012, -.655], .0095, .0095, R.dark),
    tube([0, -.008, -.62], [0, -.008, -.505], .003, .003, R.metal, 6),
    prof([[-.585, .0], [-.627, .0], [-.627, .026], [-.613, .062], [-.598, .062], [-.585, .026]], .011, R.body),
    tube([0, .012, -.655], [0, .012, -.69], .0135, .0125, R.dark), ring(-.664, .012, .0142, .006, A),
    prof([[-.27, -.032], [-.175, -.032], [-.18, -.09], [-.195, -.142], [-.222, -.186], [-.252, -.216], [-.335, -.19], [-.306, -.16], [-.286, -.116], [-.272, -.07]], .018, R.poly, { tag: 'mag', bevel: .004 }),
    prof([[-.252, -.208], [-.255, -.222], [-.342, -.196], [-.336, -.184]], .02, A, { tag: 'mag', bevel: .002 }),
    ...grip(.011, -.0847, .0215, .0165, R.poly, { acc: A }),
    ...guard(-.09, -.02, -.03, -.07, R.dark),
    prof([[.06, .03], [.29, .012], [.30, -.098], [.28, -.104], [.16, -.07], [.06, -.03]], .023, R.wood),
    prof([[.288, .014], [.304, .012], [.306, -.1], [.292, -.106]], .025, R.dark),
    ...stripe(.09, .27, -.02, .01, .023, A),
    box([.026, .006, -.245], [.042, .02, -.226], R.metal, 'bolt'), tube([.042, .013, -.236], [.056, .013, -.236], .006, .006, A, 8, 'bolt'),
    box([.0268, -.012, -.12], [.03, .008, -.04], R.dark),
  ] }; };
  // Galil: corpo largo com alça de transporte, carregador quase reto e coronha esqueleto dobrável; filetes amarelos.
  G.galil = () => { const A = ACC.galil; return { muzzle: [0, .007, -.69], parts: [
    prof([[.065, .032], [-.305, .032], [-.305, -.034], [-.16, -.034], [-.14, -.03], [.04, -.03], [.065, -.01]], .028, R.body2),
    prof([[.03, .032], [-.24, .032], [-.24, .07], [-.21, .078], [-.02, .078], [.03, .06]], .012, R.body),
    box([-.013, .032, -.2], [.013, .06, -.06], R.dark),
    ...stripe(-.29, .04, .008, .014, .028, A),
    prof([[-.305, .01], [-.51, .01], [-.52, -.008], [-.505, -.045], [-.33, -.045], [-.305, -.03]], .03, R.poly),
    ...[-.36, -.40, -.44, -.48].map(z => box([-.0305, -.03, z - .018], [.0305, -.005, z], R.dark)),
    ...stripe(-.5, -.32, .0, .008, .03, A),
    tube([0, .01, -.51], [0, .01, -.665], .0095, .0095, R.dark), box([-.014, -.005, -.6], [.014, .05, -.585], R.body),
    tube([0, .01, -.665], [0, .01, -.692], .0135, .012, R.dark), ring(-.672, .01, .0143, .006, A),
    prof([[-.27, -.03], [-.18, -.03], [-.182, -.12], [-.195, -.19], [-.268, -.198], [-.262, -.12]], .018, R.poly, { tag: 'mag' }),
    box([-.02, -.206, -.272], [.02, -.192, -.19], A, 'mag'),
    ...grip(.011, -.0847, .0215, .0165, R.poly, { acc: A }), ...guard(-.09, -.02, -.03, -.07, R.dark),
    prof([[.06, .028], [.29, .016], [.30, -.09], [.27, -.096], [.27, -.03], [.12, -.01], [.12, -.06], [.06, -.03]], .016, R.body),
    prof([[.285, .02], [.302, .018], [.304, -.094], [.288, -.1]], .02, R.dark), ...stripe(.13, .26, .01, .008, .016, A),
    box([.027, .004, -.265], [.044, .018, -.245], R.metal, 'bolt'), tube([.044, .011, -.255], [.058, .019, -.255], .006, .006, A, 8, 'bolt'),
  ] }; };
  // M4A4: receptor superior com trilho, guarda-mão de trilhos vazado, carregador reto, coronha retrátil; filetes turquesa.
  function m4Body(A) { return [
    prof([[.07, .036], [-.225, .036], [-.225, -.004], [.07, -.004]], .025, R.body),
    box([-.012, .036, -.225], [.012, .042, .065], R.dark), ...Array.from({ length: 13 }, (_, i) => box([-.0135, .042, -.22 + i * .022], [.0135, .048, -.209 + i * .022], R.dark)),
    prof([[.07, -.004], [-.155, -.004], [-.165, -.03], [-.10, -.05], [-.035, -.05], [-.008, -.034], [.07, -.034]], .024, R.body2),
    ...stripe(-.2, .06, .016, .012, .025, A),
    prof([[-.25, -.03], [-.168, -.03], [-.172, -.14], [-.182, -.205], [-.258, -.2], [-.252, -.14]], .016, R.poly, { tag: 'mag' }),
    box([-.018, -.214, -.262], [.018, -.2, -.178], A, 'mag'),
    ...grip(.0311, -.0787, .021, .0165, R.poly, { acc: A, up: .045 }), ...guard(-.075, -.0, -.034, -.07, R.dark),
    tube([0, .016, .07], [0, .016, .2], .014, .014, R.dark),
    prof([[.14, .036], [.29, .036], [.30, -.09], [.245, -.09], [.2, -.03], [.14, -.014]], .022, R.poly),
    prof([[.288, .038], [.304, .036], [.306, -.088], [.29, -.092]], .024, R.dark), ...stripe(.16, .28, .005, .01, .022, A),
    box([-.005, .036, .055], [.005, .05, .075], R.metal),
  ]; }
  G.m4a4 = () => { const A = ACC.m4a4; return { muzzle: [0, .006, -.795], parts: [...m4Body(A),
    prof([[-.225, .033], [-.545, .033], [-.552, .02], [-.552, -.034], [-.545, -.045], [-.225, -.045]], .034, R.body),
    ...[-.28, -.33, -.38, -.43, -.48].map(z => box([-.0345, -.025, z - .026], [.0345, .008, z], R.dark)),
    box([-.012, .033, -.545], [.012, .039, -.225], R.dark), ...stripe(-.54, -.24, .02, .006, .034, A),
    tube([0, .006, -.552], [0, .006, -.765], .009, .009, R.dark), tube([0, .006, -.765], [0, .006, -.795], .012, .012, R.dark, 8), ring(-.77, .006, .0128, .005, A),
    prof([[-.53, .039], [-.552, .039], [-.552, .065], [-.538, .065]], .008, R.body),
  ] }; };
  // M4A1-S: mesmo corpo, guarda-mão fino e silenciador longo com anéis azuis.
  G.m4a1s = () => { const A = ACC.m4a1s; return { muzzle: [0, .006, -.955], parts: [...m4Body(A),
    prof([[-.225, .025], [-.535, .025], [-.54, .015], [-.54, -.022], [-.535, -.027], [-.225, -.027]], .025, R.body),
    ...stripe(-.52, -.24, -.002, .008, .025, A), ...[-.29, -.36, -.43, -.50].map(z => box([-.0255, .006, z - .02], [.0255, .016, z], R.dark)),
    tube([0, .006, -.54], [0, .006, -.6], .009, .009, R.dark),
    tube([0, .006, -.6], [0, .006, -.955], .02, .019, R.poly, 12), ring(-.62, .006, .0208, .012, A), ring(-.93, .006, .0198, .01, A), ring(-.775, .006, .0205, .004, R.metal),
  ] }; };
  // FAMAS: bullpup com alça longa por cima, carregador atrás do cabo e bipé dobrado; filetes azuis.
  G.famas = () => { const A = ACC.famas; return { muzzle: [0, .005, -.6], parts: [
    prof([[.24, .04], [-.42, .04], [-.43, .02], [-.42, -.07], [-.26, -.075], [-.17, -.05], [.0, -.05], [.03, -.045], [.24, -.04]], .03, R.body),
    prof([[.05, .04], [.05, .1], [.03, .112], [-.32, .112], [-.34, .1], [-.34, .04], [-.31, .04], [-.31, .09], [.02, .09], [.02, .04]], .011, R.body2),
    ...stripe(-.4, .22, .0, .014, .03, A), box([-.0305, -.06, -.40], [.0305, -.03, -.28], R.dark),
    tube([0, .005, -.43], [0, .005, -.575], .0095, .0095, R.dark), tube([0, .005, -.575], [0, .005, -.6], .013, .012, R.dark), ring(-.58, .005, .0138, .005, A),
    prof([[.0, -.045], [.075, -.045], [.078, -.16], [.002, -.155]], .017, R.poly, { tag: 'mag' }), box([-.019, -.17, -.002], [.019, -.156, .08], A, 'mag'),
    ...grip(-.1329, -.0959, .021, .0165, R.poly, { acc: A, up: .05 }), ...guard(-.22, -.15, -.05, -.085, R.dark),
    prof([[.21, .04], [.25, .038], [.255, -.04], [.215, -.045]], .032, R.dark),
    ...sides([.03, -.05, -.42], [.036, -.04, -.3], R.metal),
  ] }; };
  // UMP-45: caixa quadrada de polímero, carregador reto, alavanca à esquerda e coronha rebatível; filetes verde-menta.
  G.ump = () => { const A = ACC.ump; return { muzzle: [0, .005, -.485], parts: [
    prof([[.06, .036], [-.355, .036], [-.36, .02], [-.36, -.075], [-.34, -.08], [-.2, -.08], [-.18, -.04], [.06, -.04]], .03, R.poly),
    box([-.011, .036, -.33], [.011, .044, .04], R.dark), ...stripe(-.34, .04, .012, .012, .03, A),
    ...[-.3, -.26, -.22].map(z => box([-.0305, -.07, z - .02], [.0305, -.05, z], R.dark)),
    tube([0, .005, -.36], [0, .005, -.47], .0095, .0095, R.dark), tube([0, .005, -.47], [0, .005, -.485], .012, .012, R.dark), ring(-.474, .005, .0128, .004, A),
    prof([[-.24, -.04], [-.165, -.04], [-.168, -.2], [-.242, -.2]], .017, R.body, { tag: 'mag' }), box([-.019, -.212, -.246], [.019, -.198, -.162], A, 'mag'),
    box([-.046, .008, -.265], [-.03, .022, -.24], R.metal, 'bolt'), tube([-.046, .015, -.252], [-.06, .015, -.252], .006, .006, A, 8, 'bolt'),
    ...grip(.0112, -.0861, .022, .0165, R.body, { acc: A }), ...guard(-.07, -.0, -.04, -.072, R.dark),
    prof([[.06, .03], [.08, .03], [.28, .02], [.29, -.09], [.27, -.095], [.255, -.02], [.08, -.01], [.06, -.03]], .015, R.body),
    prof([[.275, .024], [.295, .022], [.297, -.092], [.28, -.098]], .02, R.dark),
  ] }; };
  // Bucky: espingarda de bomba com receptor curto, tubo de cartuchos, telha com nervuras e coronha cheia; filetes vermelhos.
  G.bucky = () => { const A = ACC.bucky; return { muzzle: [0, .014, -.755], parts: [
    prof([[.085, .036], [-.19, .036], [-.2, .02], [-.2, -.034], [.06, -.034], [.085, -.015]], .026, R.body),
    ...stripe(-.18, .07, .012, .012, .026, A), box([-.008, .036, -.18], [.008, .044, .06], R.dark),
    tube([0, .014, -.2], [0, .014, -.74], .0115, .0115, R.dark), tube([0, .014, -.74], [0, .014, -.755], .0135, .0135, R.metal),
    tube([0, -.016, -.2], [0, -.016, -.64], .011, .011, R.body2), tube([0, -.016, -.64], [0, -.016, -.65], .0125, .0125, A),
    box([-.006, .025, -.72], [.006, .04, -.708], A),
    prof([[-.38, .008], [-.56, .008], [-.565, -.006], [-.556, -.046], [-.385, -.046], [-.376, -.006]], .029, R.poly, { tag: 'pump' }),
    ...[-.4, -.43, -.46, -.49, -.52, -.545].map(z => box([-.0305, -.04, z - .008], [.0305, .002, z], R.dark, 'pump')), ...stripe(-.555, -.39, -.02, .006, .029, A, 'pump'),
    ...grip(.0532, -.0795, .021, .0165, R.poly, { acc: A, up: .045 }), ...guard(-.03, .03, -.034, -.07, R.dark),
    prof([[.085, .036], [.33, .016], [.34, -.1], [.315, -.108], [.17, -.07], [.085, -.034]], .024, R.body2),
    prof([[.325, .018], [.343, .016], [.346, -.104], [.33, -.11]], .026, R.dark), ...stripe(.11, .3, -.02, .012, .024, A),
  ] }; };
  // AWP: chassi longo em grafite com painéis roxos, coronha com vazado, luneta de objetiva grande e freio de boca.
  G.sniper = () => { const A = ACC.sniper; return { muzzle: [0, .025, -.95], parts: [
    prof([[.065, .02], [-.5, .02], [-.51, .005], [-.5, -.048], [-.2, -.055], [-.16, -.05], [.065, -.05]], .025, R.body),
    ...stripe(-.5, -.2, -.03, .014, .032, A), ...[-.47, -.41, -.35, -.29].map(z => box([-.0255, -.04, z - .03], [.0255, -.03, z], R.dark)),
    box([-.018, .02, -.17], [.018, .045, .06], R.body2),
    tube([0, .035, -.17], [0, .035, -.92], .0095, .008, R.dark), tube([0, .035, -.92], [0, .035, -.95], .0125, .0125, R.poly), ring(-.925, .035, .0168, .006, A),
    tube([0, .035, .06], [0, .035, .095], .0105, .0105, R.metal, 10, 'bolt'),
    box([.022, .022, .028], [.048, .03, .045], R.metal, 'bolt'), tube([.048, .026, .036], [.062, .012, .04], .0085, .0085, A, 8, 'bolt'),
    tube([0, .062, -.17], [0, .062, .02], .0105, .0105, R.poly, 12), tube([0, .062, -.21], [0, .062, -.17], .0155, .0105, R.poly, 12), ring(-.208, .062, .016, .006, A),
    tube([0, .062, .02], [0, .062, .048], .0105, .0135, R.poly, 12), box([-.007, .045, -.14], [.007, .054, -.125], R.dark), box([-.007, .045, -.02], [.007, .054, -.005], R.dark),
    box([-.004, .072, -.08], [.004, .078, -.068], R.dark), box([.0105, .058, -.08], [.016, .066, -.068], R.dark),
    prof([[-.22, -.05], [-.13, -.05], [-.132, -.115], [-.218, -.115]], .015, R.poly, { tag: 'mag' }), box([-.017, -.124, -.222], [.017, -.113, -.128], A, 'mag'),
    ...grip(-.0116, -.0945, .018, .018, R.body, { acc: A, up: .04, down: .07, slope: .45 }), ...guard(-.1, -.035, -.062, -.095, R.dark),
    prof([[.03, -.05], [.065, -.02], [.065, .02], [.33, .0], [.34, -.18], [.3, -.19], [.1, -.2], [.07, -.15], [.03, -.05]], .023, R.body),
    box([-.0235, -.16, .11], [.0235, -.09, .2], R.dark), prof([[.13, .02], [.29, .008], [.29, .036], [.145, .043]], .018, R.body2),
    prof([[.33, .004], [.35, .002], [.352, -.185], [.336, -.19]], .025, R.dark), ...stripe(.21, .32, -.06, .012, .028, A),
  ] }; };
  // Scout (SSG 08): fina e leve, coronha vazada, luneta compacta, carregador curto; filetes verde-limão.
  G.ssg = () => { const A = ACC.ssg; return { muzzle: [0, .012, -.905], parts: [
    prof([[.06, .02], [-.52, .012], [-.53, .0], [-.52, -.05], [-.24, -.055], [-.16, -.05], [.06, -.05]], .0165, R.poly),
    ...stripe(-.5, -.18, -.02, .01, .0165, A), box([-.017, .02, -.15], [.017, .04, .05], R.body),
    tube([0, .015, -.15], [0, .015, -.88], .009, .0075, R.dark), tube([0, .015, -.88], [0, .015, -.905], .012, .012, R.dark), ring(-.886, .015, .0128, .005, A),
    tube([0, .015, .05], [0, .015, .07], .009, .009, R.metal, 10, 'bolt'),
    box([.017, .016, -.02], [.04, .024, .0], R.metal, 'bolt'), tube([.04, .02, -.01], [.052, .008, -.006], .0075, .0075, A, 8, 'bolt'),
    tube([0, .064, -.17], [0, .064, .04], .015, .015, R.body, 10), tube([0, .064, -.22], [0, .064, -.17], .022, .015, R.body, 10), ring(-.218, .064, .0225, .008, A),
    box([-.008, .04, -.13], [.008, .05, -.11], R.dark), box([-.008, .04, .0], [.008, .05, .02], R.dark),
    prof([[-.175, -.05], [-.105, -.05], [-.107, -.1], [-.173, -.1]], .013, R.body, { tag: 'mag' }), box([-.015, -.108, -.177], [.015, -.098, -.103], A, 'mag'),
    ...grip(.0028, -.0902, .019, .011, R.poly, { acc: A, up: .04, down: .07, slope: .45 }), ...guard(-.08, -.02, -.05, -.085, R.dark),
    prof([[.04, -.05], [.06, .02], [.32, .0], [.33, -.17], [.29, -.18], [.13, -.12], [.13, -.07], [.24, -.08], [.24, -.03], [.07, -.035], [.04, -.05]], .0165, R.poly),
    prof([[.318, .004], [.336, .002], [.338, -.172], [.322, -.178]], .019, R.dark),
  ] }; };
  // Pistolas: ferrolho com serrilhas e filete, armação, cabo e o pente (escondido no cabo, sai na recarga).
  function pistolBase(o) { const A = o.acc; return [
    prof([[o.zr, o.yb], [o.zf, o.yb], [o.zf, o.yt - .006], [o.zf + .006, o.yt], [o.zr - .006, o.yt], [o.zr, o.yt - .008]], o.w, R.body2, { bevel: .003 }),
    ...[0, 1, 2, 3, 4].map(i => box([-o.w - .0006, o.yb + .006, o.zr - .006 - i * .007 - .003], [o.w + .0006, o.yt - .006, o.zr - .006 - i * .007], R.dark)),
    ...stripe(o.zf + .02, o.zr - .05, (o.yb + o.yt) / 2, .006, o.w, A),
    box([-.004, o.yt, o.zf + .006], [.004, o.yt + .008, o.zf + .016], R.dark), box([-.009, o.yt, o.zr - .016], [.009, o.yt + .008, o.zr - .006], R.dark),
    prof([[o.zr + .004, o.yb + .002], [o.zf + .02, o.yb + .002], [o.zf + .02, o.yb - .02], [o.zf + .06, o.yb - .026], [o.zr - .01, o.yb - .028], [o.zr + .01, o.yb - .015]], o.w * .92, R.poly, { bevel: .003 }),
    ...grip(o.gz, o.gy, o.gd, o.gw, R.poly, { acc: A, slope: .25, up: .05, down: .055 }),
    ...guard(o.gz - .07, o.gz - .02, o.yb - .022, o.yb - .05, R.dark),
    box([-o.gw * .82, o.gy - .06, o.gz - o.gd * .7], [o.gw * .82, o.gy + .04, o.gz + o.gd * .7], R.dark, 'mag'),
    box([-o.gw - .001, o.gy - .074, o.gz - o.gd + .004 + .25 * .06], [o.gw + .001, o.gy - .061, o.gz + o.gd + .25 * .06], A, 'mag'),
  ]; }
  G.usps = () => ({ muzzle: [0, .015, -.455], parts: [
    ...pistolBase({ acc: ACC.usps, zf: -.19, zr: .05, yb: -.004, yt: .036, w: .0145, gz: .021, gy: -.09, gd: .033, gw: .0115 }),
    tube([0, .015, -.19], [0, .015, -.455], .0165, .0155, R.poly, 12), ring(-.205, .015, .017, .01, ACC.usps), ring(-.44, .015, .0162, .008, ACC.usps),
  ] });
  G.glock = () => ({ muzzle: [0, .008, -.23], parts: [
    ...pistolBase({ acc: ACC.glock, zf: -.218, zr: .045, yb: -.006, yt: .033, w: .0142, gz: .0151, gy: -.0912, gd: .035, gw: .011 }),
    tube([0, .008, -.218], [0, .008, -.23], .0065, .0065, R.dark, 8),
  ] });
  // Desert Eagle: armação com trilho, cano fixo com cobertura longa e ferrolho separado (DEAGLE_SLIDE) que recua no tiro.
  G.pistol = () => { const A = ACC.pistol; return { muzzle: [0, .043, -.358], parts: [
    prof([[-.29, -.021], [-.29, .012], [.045, .012], [.056, -.018], [.026, -.039], [-.075, -.039], [-.09, -.021]], .0175, R.body),
    prof([[-.355, .014], [-.355, .062], [-.345, .074], [-.162, .074], [-.139, .06], [-.139, .014]], .0175, R.body2),
    box([-.006, .074, -.34], [.006, .08, -.17], R.dark), ...[-.32, -.29, -.26, -.23, -.2].map(z => box([-.0066, .0762, z], [.0066, .081, z + .012], R.metal)),
    ...stripe(-.345, -.15, .04, .008, .033, A), ...stripe(-.28, -.1, -.012, .007, .033, A),
    tube([0, .043, -.355], [0, .043, -.358], .012, .012, R.dark), box([-.009, .074, -.33], [.009, .088, -.315], R.dark),
    ...grip(.023, -.09, .037, .0155, R.poly, { acc: A, slope: .3, up: .06, down: .07 }),
    ...guard(-.06, -.01, -.024, -.056, R.dark),
    box([-.011, -.15, -.01], [.011, -.05, .06], R.dark, 'mag'),
  ], slide: [
    prof([[-.164, .015], [-.164, .058], [-.148, .076], [.04, .076], [.054, .06], [.054, .015]], .0185, R.light, { bevel: .003 }),
    ...[0, .009, .018, .027].map(z => box([-.0195, .03, z], [.0195, .062, z + .004], R.metal)),
    ...stripe(-.15, -.02, .046, .008, .037, A), box([-.014, .076, .021], [-.005, .088, .043], R.dark), box([.005, .076, .021], [.014, .088, .043], R.dark),
    box([-.006, .076, -.15], [.006, .08, -.02], R.metal),
  ] }; };

  const GUNS_V3 = {};
  for (const [k, fn] of Object.entries(G)) { const g = fn(); g.parts.v3 = true; GUNS_V3[k] = g; }
  globalThis.GUNS_V3 = GUNS_V3; globalThis.GUN_ROLES_V3 = { R, ACC };
})();
