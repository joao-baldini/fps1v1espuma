// AIM.DUELO — Bonecos v3: operadores e times estilizados (proporções heroicas, formas limpas e arredondadas, cores vivas
// e filetes luminosos). Tudo é geometria do próprio jogo, feita aqui: nada de modelos externos.
// Peças do rig (mesmos pivôs de antes): quadril, pernas inteiras, coxa/canela/pé do passo articulado, tronco com os
// braços segurando a arma, cabeça (pivô no pescoço, 1,64 m) e capacete. O boneco olha para -z; +x é a direita dele.
(() => {
  'use strict';
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // Cores: roupa principal (cloth), segunda cor (cloth2), calça, colete/peitoral (vest), equipamento (gear), bota, sola
  // colorida (sole), pele, cabelo, cor de destaque (accent, filetes) e capacete/viseira.
  const TEAM_STYLES = {
    coalition: { name: 'Coalition', cloth: 0x2f6fd6, cloth2: 0xeef2f7, pants: 0x26324a, vest: 0x1d2a44, gear: 0x151b27, boot: 0x1b2130, sole: 0x46d7ff,
      skin: 0xd9a67f, hair: 0x2a221d, accent: 0x46d7ff, helmet: 0x2a5cb8, visor: 0x9fe8ff, mask: 0x1d2a44 },
    syndicate: { name: 'Syndicate', cloth: 0xd8383c, cloth2: 0x1b1d22, pants: 0x2a2c33, vest: 0x1b1d22, gear: 0x121317, boot: 0x1a1b20, sole: 0xff8a3d,
      skin: 0xc48f6a, hair: 0x1d1a18, accent: 0xff8a3d, helmet: 0x26282f, visor: 0xff6b4a, mask: 0x1b1d22 },
  };
  const OP_STYLES = {
    finder: { cloth: 0x1f8f9a, cloth2: 0x123c48, pants: 0x1b2b36, vest: 0x0f2530, gear: 0x0c161c, boot: 0x14202a, sole: 0x3ff6e0, skin: 0xdfb08a, hair: 0x1b2a33,
      accent: 0x3ff6e0, helmet: 0x173944, visor: 0x3ff6e0 },
    doctor: { cloth: 0xf1f4f2, cloth2: 0x2fae6b, pants: 0x24443a, vest: 0x2fae6b, gear: 0x1d2d27, boot: 0x1c2622, sole: 0x7dff9e, skin: 0xa8714e, hair: 0x1f1a17,
      accent: 0x7dff9e, helmet: 0x2b4a3f, visor: 0x7dff9e },
    ghost: { cloth: 0x2b2440, cloth2: 0x7a4dff, pants: 0x1e1a2c, vest: 0x17141f, gear: 0x0f0d15, boot: 0x16131f, sole: 0xb18cff, skin: 0xe2c4ad, hair: 0x15121c,
      accent: 0xb18cff, helmet: 0x221d33, visor: 0xb18cff },
    brutus: { cloth: 0x3f4a2e, cloth2: 0xf2c230, pants: 0x2d3424, vest: 0x272d22, gear: 0x181c15, boot: 0x1b1f18, sole: 0xffd43b, skin: 0xb5805a, hair: 0x2e2219,
      accent: 0xffd43b, helmet: 0x343c2a, visor: 0xffd43b },
    detector: { cloth: 0xe8692c, cloth2: 0x2a2f36, pants: 0x30353c, vest: 0x22262c, gear: 0x15181c, boot: 0x1b1e22, sole: 0xffb347, skin: 0xe0b38c, hair: 0x4a2f1f,
      accent: 0xffb347, helmet: 0x2c3138, visor: 0x7fd6ff },
  };

  // ---------- geometria (faces planas, cor por triângulo) ----------
  function hexRGB(hex) { return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]; }
  function pushTri(out, a, b, c, hex, want) {
    let n = norm(cross(sub(b, a), sub(c, a)));
    if (want && dot(n, want) < 0) { const t = b; b = c; c = t; n = n.map(v => -v); }
    const [r, g, bl] = hexRGB(hex);
    out.p.push(...a, ...b, ...c); for (let k = 0; k < 3; k++) { out.n.push(...n); out.c.push(r, g, bl); }
  }
  // Tubo de seções elípticas ao longo de uma linha (rings: {pos, rx, rz, hex?}); as faces apontam para fora.
  function loft(out, rings, hex, segs = 10, caps = true) {
    const R = rings.map((cur, i) => {
      const prev = rings[Math.max(0, i - 1)].pos, next = rings[Math.min(rings.length - 1, i + 1)].pos;
      let t = cur.dir || sub(next, prev); if (Math.hypot(...t) < 1e-6) t = [0, 1, 0]; t = norm(t);
      const ref = Math.abs(t[2]) > .9 ? [1, 0, 0] : [0, 0, 1], u = norm(cross(t, ref)), v = norm(cross(u, t));
      const pts = []; for (let s = 0; s < segs; s++) { const a = (s + .5) / segs * Math.PI * 2, x = Math.cos(a) * cur.rx, z = Math.sin(a) * cur.rz; pts.push([cur.pos[0] + u[0] * x + v[0] * z, cur.pos[1] + u[1] * x + v[1] * z, cur.pos[2] + u[2] * x + v[2] * z]); }
      return pts;
    });
    for (let i = 0; i < R.length - 1; i++) {
      const col = rings[i + 1].hex ?? hex, c0 = rings[i].pos, c1 = rings[i + 1].pos;
      for (let s = 0; s < segs; s++) {
        const s2 = (s + 1) % segs, a = R[i][s], b = R[i][s2], c = R[i + 1][s2], d = R[i + 1][s];
        const mid = lerp(c0, c1, .5), want = sub(lerp(lerp(a, b, .5), lerp(c, d, .5), .5), mid);
        pushTri(out, a, b, c, col, want); pushTri(out, a, c, d, col, want);
      }
    }
    if (caps) {
      const f = R[0], l = R[R.length - 1], c0 = rings[0].pos, c1 = rings[rings.length - 1].pos, ax = norm(sub(c1, c0));
      for (let s = 0; s < segs; s++) { const s2 = (s + 1) % segs; pushTri(out, c0, f[s], f[s2], rings[0].hex ?? hex, ax.map(v => -v)); pushTri(out, c1, l[s], l[s2], rings[rings.length - 1].hex ?? hex, ax); }
    }
  }
  // Elipsoide (meia, se half) em faixas
  function blob(out, c, rx, ry, rz, hex, segW = 10, segH = 7, half = false) {
    const rows = [];
    for (let i = half ? Math.floor(segH / 2) : 0; i <= segH; i++) {
      const ph = i / segH * Math.PI, y = -Math.cos(ph), r = Math.sin(ph), row = [];
      for (let j = 0; j < segW; j++) { const t = j / segW * Math.PI * 2; row.push([c[0] + Math.cos(t) * r * rx, c[1] + y * ry, c[2] + Math.sin(t) * r * rz]); }
      rows.push(row);
    }
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < segW; j++) {
      const j2 = (j + 1) % segW, a = rows[i][j], b = rows[i][j2], cc = rows[i + 1][j2], d = rows[i + 1][j], m = lerp(lerp(a, cc, .5), lerp(b, d, .5), .5);
      const want = [(m[0] - c[0]) / rx, (m[1] - c[1]) / ry, (m[2] - c[2]) / rz];
      pushTri(out, a, b, cc, hex, want); pushTri(out, a, cc, d, hex, want);
    }
    if (half) { const base = rows[0]; for (let j = 0; j < segW; j++) pushTri(out, c, base[j], base[(j + 1) % segW], hex, [0, -1, 0]); }
  }
  // Caixa chanfrada orientada (centro, eixos direita/cima/frente, meias medidas)
  function obox(out, c, rt, up, fw, hx, hy, hz, hex, k = .006) {
    k = Math.min(k, hx * .4, hz * .4);
    const ring = [[-hx + k, -hz], [hx - k, -hz], [hx, -hz + k], [hx, hz - k], [hx - k, hz], [-hx + k, hz], [-hx, hz - k], [-hx, -hz + k]];
    const at = (x, y, z) => [c[0] + rt[0] * x + up[0] * y + fw[0] * z, c[1] + rt[1] * x + up[1] * y + fw[1] * z, c[2] + rt[2] * x + up[2] * y + fw[2] * z];
    const bot = ring.map(([x, z]) => at(x, -hy, z)), top = ring.map(([x, z]) => at(x, hy, z)), mid = at(0, 0, 0);
    const out_ = (a, b, d) => pushTri(out, a, b, d, hex, sub(lerp(lerp(a, b, .5), d, .5), mid));
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; out_(bot[i], top[j], bot[j]); out_(bot[i], top[i], top[j]); }
    for (let i = 1; i < 7; i++) { out_(bot[0], bot[i], bot[i + 1]); out_(top[0], top[i + 1], top[i]); }
  }
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const bx = (out, c, w, h, d, hex, k) => obox(out, c, X, Y, Z, w / 2, h / 2, d / 2, hex, k);
  function frame(f, u = [0, 1, 0]) { const fw = norm(f); let rt = cross(u, fw); if (Math.hypot(...rt) < 1e-4) rt = cross([0, 0, 1], fw); rt = norm(rt); return { rt, up: norm(cross(fw, rt)), fw }; }
  function toGeometry(THREE, out) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(out.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(out.c, 3));
    g.computeBoundingSphere(); return g;
  }
  const O = () => ({ p: [], n: [], c: [] });

  // ---------- pernas ----------
  function addBoot(out, s, x = 0, sc = 1) {
    loft(out, [{ pos: [x, .2, .005], rx: .062 * sc, rz: .068 }, { pos: [x, .12, -.005], rx: .066 * sc, rz: .08 }, { pos: [x, .05, -.03], rx: .068 * sc, rz: .12 }], s.boot, 10);
    bx(out, [x, .028, -.035], .14 * sc, .03, .26, s.boot, .012);
    bx(out, [x, .009, -.035], .146 * sc, .018, .27, s.sole, .008);
    bx(out, [x, .085, -.13], .1 * sc, .03, .045, s.gear, .01);
  }
  function legGeo(THREE, s, side) {
    const out = O();
    loft(out, [{ pos: [0, .83, 0], rx: .092, rz: .1 }, { pos: [0, .66, -.004], rx: .088, rz: .094 }, { pos: [0, .5, -.008], rx: .072, rz: .078 },
      { pos: [0, .43, -.006], rx: .066, rz: .074 }, { pos: [0, .32, .004], rx: .07, rz: .078 }, { pos: [0, .2, 0], rx: .058, rz: .064 }], s.pants, 10);
    obox(out, [0, .44, -.074], X, Y, Z, .05, .055, .016, s.gear, .012);
    obox(out, [0, .44, -.088], X, Y, Z, .036, .012, .004, s.accent, .002);
    if (side > 0) { bx(out, [.088, .62, -.005], .03, .13, .1, s.gear, .01); bx(out, [.104, .62, -.005], .004, .1, .07, s.accent, .002); }
    else bx(out, [-.084, .64, 0], .024, .06, .13, s.vest, .006);
    addBoot(out, s);
    return toGeometry(THREE, out);
  }
  function buildLegParts(THREE, s) {
    const thigh = O(); loft(thigh, [{ pos: [0, 0, 0], rx: .07, rz: .078 }, { pos: [0, .42, 0], rx: .088, rz: .096 }, { pos: [0, .81, 0], rx: .096, rz: .104 }], s.pants, 10);
    obox(thigh, [0, .08, -.072], X, Y, Z, .05, .08, .016, s.gear, .012);
    const shin = O(); loft(shin, [{ pos: [0, 0, 0], rx: .06 / .86, rz: .066 / .86 }, { pos: [0, .45, .01], rx: .074 / .86, rz: .082 / .86 }, { pos: [0, .81, 0], rx: .07 / .86, rz: .078 / .86 }], s.pants, 10);
    const boot = O(); // pé: o jogo o desenha com 0,11 m de altura (escala .11/.81) e desloca 3,5 cm para a frente
    const fb = O(); addBoot(fb, s, 0, 1);
    for (let i = 0; i < fb.p.length; i += 3) { boot.p.push(fb.p[i] / 1.05, Math.min(fb.p[i + 1], .21) / .21 * .81, (fb.p[i + 2] + .035) / 1.3); }
    boot.n = fb.n; boot.c = fb.c;
    return { legL: legGeo(THREE, s, -1), legR: legGeo(THREE, s, 1), segThigh: toGeometry(THREE, thigh), segShin: toGeometry(THREE, shin), segBoot: toGeometry(THREE, boot) };
  }
  function buildHip(THREE, s) {
    const out = O();
    loft(out, [{ pos: [0, .74, 0], rx: .17, rz: .12 }, { pos: [0, .86, 0], rx: .175, rz: .125 }], s.pants, 12);
    bx(out, [0, .85, 0], .37, .05, .27, s.gear, .014);
    bx(out, [0, .85, -.137], .07, .042, .014, s.accent, .004);
    bx(out, [.15, .81, .04], .05, .08, .09, s.vest, .01); bx(out, [-.15, .81, .04], .05, .08, .09, s.vest, .01);
    return toGeometry(THREE, out);
  }

  // ---------- braços e mãos (segurando a arma) ----------
  function addFist(out, wrist, dir, s, side) {
    const { rt, up, fw } = frame(dir), inward = side > 0 ? -1 : 1, palm = lerp(wrist, [wrist[0] + fw[0], wrist[1] + fw[1], wrist[2] + fw[2]], .045);
    loft(out, [{ pos: lerp(wrist, palm, -.6), rx: .045, rz: .045 }, { pos: wrist, rx: .046, rz: .046 }], s.gear, 8);
    obox(out, palm, rt, up, fw, .042, .024, .045, s.gear, .01);
    const fc = [palm[0] + fw[0] * .05 - up[0] * .02, palm[1] + fw[1] * .05 - up[1] * .02, palm[2] + fw[2] * .05 - up[2] * .02];
    const curl = frame([fw[0] - up[0] * .9, fw[1] - up[1] * .9, fw[2] - up[2] * .9], up);
    obox(out, fc, curl.rt, curl.up, curl.fw, .04, .019, .03, s.gear, .01);
    obox(out, [palm[0] + fw[0] * .028 + up[0] * .02, palm[1] + fw[1] * .028 + up[1] * .02, palm[2] + fw[2] * .028 + up[2] * .02], rt, up, fw, .04, .007, .016, s.accent, .003);
    const th = [palm[0] + rt[0] * inward * .036 + fw[0] * .03 + up[0] * .008, palm[1] + rt[1] * inward * .036 + fw[1] * .03 + up[1] * .008, palm[2] + rt[2] * inward * .036 + fw[2] * .03 + up[2] * .008];
    const tf = frame([fw[0] + rt[0] * inward * .35, fw[1] + rt[1] * inward * .35, fw[2] + rt[2] * inward * .35], up);
    obox(out, th, tf.rt, tf.up, tf.fw, .014, .014, .03, s.gear, .005);
  }
  function addArm(out, shoulder, elbow, hand, s, side) {
    blob(out, shoulder, .088, .078, .09, s.cloth, 10, 7);                            // ombro arredondado
    obox(out, [shoulder[0] + side * .03, shoulder[1] + .02, shoulder[2]], X, Y, Z, .05, .035, .075, s.vest, .012); // ombreira
    loft(out, [{ pos: shoulder, rx: .075, rz: .08 }, { pos: lerp(shoulder, elbow, .55), rx: .07, rz: .074 }, { pos: elbow, rx: .062, rz: .066 }], s.cloth, 10);
    blob(out, elbow, .064, .062, .066, s.cloth2, 8, 6);
    const dir = norm(sub(hand, elbow)), wrist = [hand[0] - dir[0] * .05, hand[1] - dir[1] * .05, hand[2] - dir[2] * .05];
    loft(out, [{ pos: elbow, rx: .062, rz: .066 }, { pos: lerp(elbow, wrist, .55), rx: .058, rz: .06 }, { pos: lerp(elbow, wrist, .7), rx: .056, rz: .058, hex: s.gear },
      { pos: lerp(elbow, wrist, .78), rx: .056, rz: .058, hex: s.accent }, { pos: lerp(elbow, wrist, .84), rx: .055, rz: .057, hex: s.gear }, { pos: wrist, rx: .05, rz: .052, hex: s.gear }], s.cloth2, 10);
    addFist(out, wrist, dir, s, side);
  }

  // ---------- tronco ----------
  function buildBody(THREE, s, opId = null) {
    const out = O();
    // tronco em V: cintura fina, peito e ombros largos
    loft(out, [{ pos: [0, .85, 0], rx: .17, rz: .12 }, { pos: [0, 1.02, 0], rx: .176, rz: .128 }, { pos: [0, 1.22, -.004], rx: .22, rz: .15 },
      { pos: [0, 1.36, 0], rx: .245, rz: .152 }, { pos: [0, 1.45, .004], rx: .2, rz: .13 }, { pos: [0, 1.5, .006], rx: .11, rz: .1 }], s.cloth, 12);
    loft(out, [{ pos: [0, 1.46, .004], rx: .075, rz: .075 }, { pos: [0, 1.58, -.004], rx: .066, rz: .068 }], s.skin, 10, false);
    // gola alta da jaqueta, aberta na frente
    loft(out, [{ pos: [0, 1.45, .01], rx: .13, rz: .12 }, { pos: [0, 1.53, .02], rx: .115, rz: .105, hex: s.cloth2 }], s.cloth2, 12);
    // zíper/faixa central e filetes
    bx(out, [0, 1.15, -.153], .05, .5, .012, s.cloth2, .004);
    bx(out, [0, 1.15, -.161], .008, .46, .004, s.accent, .002);
    for (const sd of [-1, 1]) { bx(out, [sd * .16, 1.3, -.135], .07, .012, .02, s.accent, .003); bx(out, [sd * .2, 1.05, 0], .03, .22, .21, s.vest, .008); }
    // peitoral leve e cinto de utilidades na cintura
    obox(out, [0, 1.25, -.148], X, Y, Z, .14, .13, .02, s.vest, .02);
    for (const mx of [-.075, .075]) bx(out, [mx, 1.0, -.13], .06, .08, .04, s.vest, .01);
    // costas: mochila tática pequena
    obox(out, [0, 1.22, .155], X, Y, Z, .12, .15, .045, s.vest, .02);
    bx(out, [0, 1.3, .2], .14, .012, .02, s.accent, .003);
    if (opId === 'finder') {   // antena de radar e drone acoplado nas costas
      loft(out, [{ pos: [.1, 1.36, .19], rx: .008, rz: .008 }, { pos: [.1, 1.7, .19], rx: .005, rz: .005 }], s.gear, 6);
      blob(out, [.1, 1.71, .19], .018, .018, .018, s.accent, 8, 6);
      obox(out, [-.05, 1.16, .22], X, Y, Z, .08, .03, .05, s.cloth, .01); bx(out, [-.05, 1.16, .272], .1, .008, .01, s.accent, .002);
    } else if (opId === 'doctor') {   // maleta médica branca com cruz verde e faixa de braço
      obox(out, [0, 1.2, .2], X, Y, Z, .15, .16, .06, 0xf4f6f5, .02);
      bx(out, [0, 1.2, .262], .03, .14, .01, s.cloth2, .002); bx(out, [0, 1.2, .262], .14, .03, .01, s.cloth2, .002);
      bx(out, [0, 1.3, -.165], .025, .08, .008, s.cloth2, .002); bx(out, [0, 1.3, -.165], .08, .025, .008, s.cloth2, .002);
    } else if (opId === 'ghost') {   // capa curta e capuz caído nos ombros, faixas violeta
      loft(out, [{ pos: [0, 1.48, .03], rx: .23, rz: .17 }, { pos: [0, 1.3, .06], rx: .27, rz: .2 }, { pos: [0, 1.0, .09], rx: .25, rz: .18 }], s.cloth, 12, false);
      blob(out, [0, 1.5, .1], .14, .07, .1, s.cloth, 10, 6);
      for (const sd of [-1, 1]) bx(out, [sd * .14, 1.1, -.15], .012, .3, .01, s.accent, .002);
    } else if (opId === 'brutus') {   // ombreiras pesadas amarelas e placa grossa no peito
      for (const sd of [-1, 1]) { blob(out, [sd * .27, 1.44, 0], .1, .07, .12, s.cloth2, 10, 6); bx(out, [sd * .27, 1.36, 0], .1, .05, .2, s.vest, .015); }
      obox(out, [0, 1.25, -.165], X, Y, Z, .17, .15, .025, s.cloth2, .02); bx(out, [0, 1.25, -.193], .1, .04, .01, s.vest, .004);
    } else if (opId === 'detector') {   // mochila de sensor com sinalizador laranja
      obox(out, [0, 1.2, .21], X, Y, Z, .14, .17, .07, s.cloth2, .02); blob(out, [.09, 1.42, .21], .03, .03, .03, s.accent, 8, 6);
      loft(out, [{ pos: [.09, 1.38, .21], rx: .01, rz: .01 }, { pos: [.09, 1.41, .21], rx: .01, rz: .01 }], s.gear, 6);
    }
    // braços nos mesmos pontos de antes: ombro, cotovelo e mão no cabo da arma em terceira pessoa
    addArm(out, [.25, 1.39, 0], [.315, 1.15, -.025], [.165, 1.215, -.115], s, 1);
    addArm(out, [-.25, 1.39, 0], [-.275, 1.16, -.19], [.105, 1.25, -.405], s, -1);
    return toGeometry(THREE, out);
  }

  // ---------- cabeça ----------
  function buildHead(THREE, s, opId = null) {
    const out = O(), HC = [0, 1.675, 0];
    // crânio arredondado, queixo e mandíbula definidos, nariz e orelhas
    blob(out, [0, 1.685, .006], .108, .118, .118, s.skin, 12, 9);
    loft(out, [{ pos: [0, 1.6, -.01], rx: .092, rz: .1 }, { pos: [0, 1.57, -.028], rx: .07, rz: .078 }, { pos: [0, 1.555, -.05], rx: .04, rz: .04 }], s.skin, 10);
    obox(out, [0, 1.655, -.118], X, norm([0, 1, .3]), norm([0, -.3, 1]), .012, .022, .014, s.skin, .005);
    for (const sd of [-1, 1]) obox(out, [sd * .108, 1.66, .01], X, Y, Z, .014, .026, .022, s.skin, .006);
    // olhos e sobrancelhas (traços escuros), boca
    for (const sd of [-1, 1]) { bx(out, [sd * .042, 1.687, -.111], .03, .011, .006, 0x1a1c22, .002); bx(out, [sd * .042, 1.705, -.11], .036, .007, .006, s.hair, .002); }
    bx(out, [0, 1.6, -.106], .036, .006, .006, 0x5a2f2a, .002);
    if (opId === 'finder') {   // cabelo curto arrepiado e viseira ciano de um olho
      blob(out, [0, 1.74, .01], .114, .07, .12, s.hair, 12, 8, true);
      for (const [x, z] of [[-.05, -.06], [0, -.07], [.05, -.055], [.03, .02], [-.04, .03]]) obox(out, [x, 1.79, z], X, norm([x, 1, z]), Z, .02, .02, .02, s.hair, .005);
      obox(out, [.04, 1.69, -.122], X, Y, Z, .06, .018, .008, s.accent, .003); for (const sd of [-1, 1]) blob(out, [sd * .118, 1.67, .01], .022, .04, .036, s.gear, 8, 6);
    } else if (opId === 'doctor') {   // cabelo preso em coque, faixa verde na testa
      blob(out, [0, 1.72, .012], .116, .085, .124, s.hair, 12, 8, true); blob(out, [0, 1.76, .12], .05, .05, .05, s.hair, 10, 7);
      loft(out, [{ pos: [0, 1.735, .01], rx: .118, rz: .124 }, { pos: [0, 1.75, .01], rx: .117, rz: .123 }], s.cloth2, 12, false);
    } else if (opId === 'ghost') {   // capuz e máscara de respiração com faixa violeta nos olhos
      blob(out, [0, 1.69, .012], .13, .14, .136, s.cloth, 12, 9);
      obox(out, [0, 1.6, -.106], X, Y, Z, .085, .04, .03, s.gear, .015); obox(out, [0, 1.688, -.118], X, Y, Z, .092, .014, .01, s.accent, .004);
    } else if (opId === 'brutus') {   // cabeça raspada, barba cheia e faixa amarela
      blob(out, [0, 1.585, -.04], .09, .055, .085, s.hair, 10, 7);
      loft(out, [{ pos: [0, 1.74, .006], rx: .114, rz: .122 }, { pos: [0, 1.765, .006], rx: .11, rz: .118 }], s.cloth2, 12, false);
    } else if (opId === 'detector') {   // gorro laranja e óculos de sensor na testa
      blob(out, [0, 1.735, .01], .118, .08, .126, s.cloth, 12, 8, true); bx(out, [0, 1.74, .01], .24, .025, .25, s.cloth2, .01);
      for (const sd of [-1, 1]) { blob(out, [sd * .045, 1.74, -.118], .03, .022, .02, s.gear, 8, 6); blob(out, [sd * .045, 1.74, -.132], .021, .015, .008, s.visor, 8, 6); }
    } else {   // times: máscara balaclava e óculos com lente colorida
      loft(out, [{ pos: [0, 1.555, -.02], rx: .1, rz: .11 }, { pos: [0, 1.64, -.012], rx: .114, rz: .124 }], s.mask, 12, false);
      blob(out, [0, 1.72, .01], .116, .085, .124, s.mask, 12, 8, true);
      obox(out, [0, 1.685, -.118], X, Y, Z, .1, .022, .014, s.gear, .006); obox(out, [0, 1.685, -.128], X, Y, Z, .09, .015, .006, s.visor, .003);
    }
    void HC;
    return toGeometry(THREE, out);
  }
  function buildHelmet(THREE, s) {
    const out = O();
    blob(out, [0, 1.71, .01], .136, .118, .146, s.helmet, 12, 8, true);
    loft(out, [{ pos: [0, 1.665, .012], rx: .14, rz: .148 }, { pos: [0, 1.71, .01], rx: .136, rz: .146 }], s.helmet, 12, false);
    for (const sd of [-1, 1]) { obox(out, [sd * .138, 1.69, .01], X, Y, Z, .012, .02, .07, s.gear, .004); bx(out, [sd * .147, 1.69, .01], .004, .01, .1, s.accent, .002); }
    obox(out, [0, 1.745, -.138], X, Y, Z, .04, .025, .012, s.gear, .006);
    obox(out, [0, 1.676, -.142], X, Y, Z, .12, .022, .012, s.visor, .006);
    bx(out, [0, 1.826, .02], .05, .012, .08, s.accent, .003);
    return toGeometry(THREE, out);
  }

  const rigCache = new Map();
  function getRigGeometries(THREE, key, isOperator = false) {
    const cacheKey = (isOperator ? 'op:' : 'team:') + key;
    if (rigCache.has(cacheKey)) return rigCache.get(cacheKey);
    const s = isOperator ? (OP_STYLES[key] || OP_STYLES.finder) : (TEAM_STYLES[key] || TEAM_STYLES.coalition);
    const legs = buildLegParts(THREE, s);
    const bundle = { hip: buildHip(THREE, s), legL: legs.legL, legR: legs.legR, segThigh: legs.segThigh, segShin: legs.segShin, segBoot: legs.segBoot,
      body: buildBody(THREE, s, isOperator ? key : null), head: buildHead(THREE, s, isOperator ? key : null), helmet: buildHelmet(THREE, s) };
    rigCache.set(cacheKey, bundle); return bundle;
  }

  // Material dos bonecos: cor por vértice (convertida para linear no shader) com o tecido do jogo.
  function createCharacterMaterial(THREE, mats, tintHex = null) {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, color: tintHex != null ? tintHex : 0xffffff, roughness: 0.68, metalness: 0.06, envMapIntensity: 0.45,
      normalMap: mats?.fabricMaps?.normalMap || null, normalScale: new THREE.Vector2(0.3, 0.3), roughnessMap: mats?.fabricMaps?.roughnessMap || null,
    });
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
#ifdef USE_COLOR
  diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(2.2));
#endif`);
    };
    mat.customProgramCacheKey = () => 'v2-char-pbr';
    return mat;
  }

  globalThis.V2Operators = { TEAM_STYLES, OP_STYLES, getRigGeometries, createCharacterMaterial };
})();
