// The footballers: one sculpted, skinned body shape shared by everyone, built from distance fields and coloured per player.
(function (G) {
  const T3 = THREE, hyp = Math.hypot, cl = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, sst = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
  const cone = (px, py, pz, ax, ay, az, bx, by, bz, r1, r2) => { const x = px - ax, y = py - ay, z = pz - az, dx = bx - ax, dy = by - ay, dz = bz - az, h = cl((x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return hyp(x - dx * h, y - dy * h, z - dz * h) - mix(r1, r2, h); };
  const ell = (px, py, pz, cx, cy, cz, a, b, c) => { const x = px - cx, y = py - cy, z = pz - cz, k0 = hyp(x / a, y / b, z / c), k1 = hyp(x / a / a, y / b / b, z / c / c); return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
  const curve = (ks) => y => { let i = 0; while (i < ks.length - 2 && y > ks[i + 1][0]) i++; const a = ks[i], b = ks[i + 1], u = cl((y - a[0]) / (b[0] - a[0]), 0, 1), s = u * u * (3 - 2 * u); return mix(a[1], b[1], s); };
  // measurements of a 1.80 m player, standing with the arms held out a little
  const SH = [.178, 1.448, -.012], AD = [.616, -.788], UA = .285, FA = .25, HIPX = .092, KN = [.1, .5, .008], AN = [.105, .088, -.018];
  const rx = curve([[.86, .176], [.96, .168], [1.1, .151], [1.3, .166], [1.4, .16], [1.46, .105], [1.52, .064]]), rz = curve([[.86, .128], [.96, .124], [1.1, .108], [1.28, .124], [1.38, .118], [1.46, .082], [1.52, .06]]), cz = curve([[.86, -.012], [1.08, .002], [1.3, .002], [1.46, -.018], [1.52, -.012]]);
  function sdBody(X, y, z) {
    const x = Math.abs(X), s = X < 0 ? -1 : 1; let d = 9;
    const ox = x - SH[0], oy = y - SH[1], t = ox * AD[0] + oy * AD[1];
    if (y > .8) { // shirt, neck and arms
      const a = rx(y), b = rz(y), c = cz(y); let q = (hyp(x / a, (z - c) / b) - 1) * Math.min(a, b) * 1.06; q -= .006 * Math.exp(-((y - .92) ** 2) / .004) * Math.sin(Math.atan2(z, x) * 7 + s); // cloth gathers above the hem
      q -= .012 * Math.exp(-((x - .075) ** 2) / .0035 - ((y - 1.33) ** 2) / .005) * (z > 0 ? 1 : .5); d = smax(q, y - 1.5, .03); d = smax(d, .872 - y, .012);
      d = smin(d, cone(x, y, z, .06, 1.455, -.022, SH[0] - .02, SH[1] - .022, SH[2], .046, .054), .05);
      let sl = cone(x, y, z, SH[0], SH[1], SH[2], SH[0] + AD[0] * .23, SH[1] + AD[1] * .23, SH[2], .056, .068); sl -= .004 * Math.sin(t * 55 + z * 20); d = smin(d, smax(sl, t - .205, .008), .035);
      d = Math.min(d, cone(x, y, z, 0, 1.44, -.02, 0, 1.6, .004, .059, .055));
      const ex = SH[0] + AD[0] * UA, ey = SH[1] + AD[1] * UA, wx = ex + AD[0] * FA * .97, wy = ey + AD[1] * FA, wz = .035;
      let ar = cone(x, y, z, SH[0], SH[1], SH[2], ex, ey, -.004, .05, .039); ar = smin(ar, ell(x, y, z, SH[0] + AD[0] * .17, SH[1] + AD[1] * .17, .012, .044, .07, .042), .03); let fo = cone(x, y, z, ex, ey, -.004, wx, wy, wz, .038, .025); fo = smin(fo, ell(x, y, z, ex + AD[0] * .07, ey + AD[1] * .07, .006, .042, .062, .04), .03); ar = smin(ar, fo, .025);
      // hand
      const hx = wx + AD[0] * .055, hy = wy + AD[1] * .055; let ha = cone(x, y, z, wx, wy, wz, hx, hy, wz + .008, .024, .031); ha = smin(ha, cone(x, y, z, hx, hy, wz + .022, hx + AD[0] * .062 - .012, hy + AD[1] * .062, wz + .03, .016, .012), .014); ha = smin(ha, cone(x, y, z, hx, hy, wz - .006, hx + AD[0] * .066 - .014, hy + AD[1] * .066, wz + .004, .017, .012), .014); ha = smin(ha, cone(x, y, z, wx + .008, wy - .012, wz + .024, hx + .004, hy - .012, wz + .052, .013, .01), .012); d = Math.min(d, smin(ar, ha, .02));
    }
    if (y < 1.04) { // shorts
      let q = (hyp(x / .163, (z + .012) / .122) - 1) * .125; q = smax(q, .8 - y, .06); const lx = x - mix(.1, .098, (y - .6) / .3), fl = mix(.121, .1, cl((y - .57) / .3, 0, 1)); let l = (hyp(lx / fl, (z + .002) / (fl * 1.02)) - 1) * fl; l -= .006 * Math.sin(Math.atan2(z, lx) * 5 + s * 1.3 + y * 6) * sst(.86, .6, y); l = smax(l, y - .9, .08); q = smin(q, l, .05); q = smax(q, y - .99, .02); d = Math.min(d, smax(q, .575 - y, .01));
    }
    if (y < .72) { // legs
      let l = cone(x, y, z, HIPX, .86, 0, KN[0], KN[1] + .02, KN[2], .085, .054); l = smin(l, ell(x, y, z, .1, .66, .028, .056, .13, .05), .04); let c = cone(x, y, z, KN[0], KN[1] - .02, KN[2] - .004, AN[0], AN[1] + .02, AN[2], .049, .034); c = smin(c, ell(x, y, z, .101, .365, -.028, .049, .105, .043), .035); l = smin(l, c, .03); l = smin(l, ell(x, y, z, .1, .497, .036, .03, .036, .024), .025); if (y < .44) l -= .0035; if (y > .415 && y < .438) l -= .003; // knee, then sock and its turnover
      let f = cone(x, y, z, .104, .042, -.05, .108, .04, .07, .037, .042); f = smin(f, cone(x, y, z, .108, .036, .07, .101, .03, .152, .04, .026), .03); f = smin(f, cone(x, y, z, .105, .1, -.02, .106, .06, .04, .038, .034), .035); f = smax(f, .008 - y, .008); d = Math.min(d, smin(l, f, .018));
    }
    return d;
  }
  const EYE = [.0315, 1.684, .0672];
  function sdHead(X, y, z) {
    const x = Math.abs(X); let d = ell(x, y, z, 0, 1.714, -.012, .0755, .088, .094); d = smin(d, ell(x, y, z, 0, 1.692, .034, .063, .062, .054), .04); // skull and forehead
    d = smin(d, ell(x, y, z, 0, 1.632, .022, .05, .052, .058), .045); d = smin(d, cone(x, y, z, .056, 1.636, -.008, .02, 1.584, .06, .0145, .0135), .024); d = smin(d, ell(x, y, z, 0, 1.5835, .069, .02, .0165, .017), .022); // jaw and chin
    d = smin(d, ell(x, y, z, .048, 1.662, .049, .018, .012, .018), .026); // cheekbone
    d = smin(d, cone(x, y, z, .012, 1.7035, .0885, .046, 1.7045, .066, .0085, .007), .013); // brow
    d = smax(d, -ell(x, y, z, .0325, 1.6855, .0965, .0195, .0115, .019), .012); d = Math.min(d, hyp(x - EYE[0], y - EYE[1], z - EYE[2]) - .0136);
    d = smin(d, cone(x, y, z, .0195, 1.6885, .0795, .045, 1.6895, .0705, .0036, .0036), .0045); d = smin(d, cone(x, y, z, .021, 1.6785, .079, .044, 1.6795, .0705, .0028, .003), .005); // lids
    d = smin(d, cone(x, y, z, 0, 1.6985, .0855, 0, 1.6575, .1045, .0055, .0088), .011); d = smin(d, ell(x, y, z, .0115, 1.6535, .092, .0078, .0068, .0098), .007); d = smax(d, -ell(x, y, z, .0062, 1.6478, .1, .0034, .0022, .0045), .003); // nose
    d = smin(d, ell(x, y, z, 0, 1.6215, .073, .027, .02, .0175), .016); let m = smin(ell(x, y, z, .006, 1.6245, .0885, .0165, .0044, .0062), ell(x, y, z, 0, 1.614, .0885, .0165, .0056, .0068), .002); d = smin(d, m, .006); d = smax(d, -cone(x, y, z, 0, 1.6192, .0975, .0235, 1.618, .083, .0013, .0009), .0025); // mouth
    let e = ell(x - (y - 1.68) * .14, y, z + (x - .079) * .5, .0785, 1.6795, -.012, .0075, .0305, .0185); e = smax(e, -ell(x, y, z, .0885, 1.683, -.007, .0065, .02, .0105), .005); e = smin(e, ell(x, y, z, .0815, 1.679, -.001, .0035, .006, .0035), .004); d = smin(d, e, .007);
    d = smin(d, cone(x, y, z, 0, 1.5, -.016, 0, 1.612, -.006, .055, .051), .026); d = smin(d, cone(x, y, z, .02, 1.505, .032, .052, 1.625, -.018, .0085, .0095), .018); return smin(d, ell(x, y, z, 0, 1.553, .047, .0085, .012, .009), .014); // neck, its muscles, the throat
  }
  const nz = (x, y, z) => Math.sin(x * 97 + Math.sin(y * 61) * 2) * Math.sin(y * 83 + z * 40) * Math.sin(z * 91 + Math.sin(x * 70) * 2);
  const line = z => mix(1.6, 1.742, sst(-.07, .062, z)); // hairline: low at the nape, high on the forehead
  const skull = (x, y, z, g) => ell(x, y, z, 0, 1.71, -.01, .0765 + g, .094 + g, .096 + g);
  const HAIR = [null,
    (X, y, z) => { const x = Math.abs(X), d = skull(x, y, z, .007 + sst(1.72, 1.8, y) * .007) - nz(X, y, z) * .0016; return smax(d, (line(z) + sst(.05, .075, x) * -.03 * sst(-.02, .05, z) - y) * .8, .008); },
    (X, y, z) => { const x = Math.abs(X), d = ell(x, y, z, 0, 1.742, -.02, .122, .112, .128) - nz(X * 1.3, y * 1.3, z * 1.3) * .006; return smax(d, (line(z) + .004 - y) * .8, .02); },
    (X, y, z) => { const x = Math.abs(X), d = smin(skull(x, y, z, .005), ell(x, y, z, 0, 1.79, .012, .052, .034, .078), .02) - nz(X, y * .4, z) * .003; return smax(d, (line(z) + sst(.05, .075, x) * -.03 * sst(-.02, .05, z) - y) * .8, .007); },
    (X, y, z) => { const x = Math.abs(X); let d = skull(x, y, z, .013) - nz(X * 1.4, y * .2, z) * .003; d = smin(smax(d, (line(z) - y) * .8, .008), ell(x, y, z, 0, 1.62, -.062, .074, .1, .04) - nz(X * 1.4, y * .2, z) * .004, .03); d = smin(d, ell(x, y, z, .07, 1.66, -.02, .018, .06, .03), .02); return smax(d, z - .07 - sst(1.7, 1.76, y) * .06, .01); },
    // short sides with a brushed top; twists; short sides with curls; tied back
    (X, y, z) => { const x = Math.abs(X); let d = skull(x, y, z, .003); const top = ell(x, y, z, 0, 1.782, .008, .06, .034, .088) - Math.sin(z * 150 + Math.sin(X * 90) * .8) * .0022 - nz(X, y, z) * .002; d = smin(d, top, .012); return smax(d, (line(z) + sst(.05, .075, x) * -.02 * sst(-.02, .05, z) - y) * .8, .006); },
    (X, y, z) => { const x = Math.abs(X); let d = skull(x, y, z, .006) ; const a = Math.atan2(X, z + .02), v = Math.max(Math.abs(Math.sin(a * 7)), 0), w = Math.abs(Math.sin(y * 95 + Math.round(a * 7 / 3.14159) * 1.3)); d -= .013 * Math.pow(v, .6) * (.55 + .45 * w); return smax(d, (line(z) - .012 * v - y) * .8, .006); },
    (X, y, z) => { const x = Math.abs(X); let d = skull(x, y, z, .003); d = smin(d, ell(x, y, z, 0, 1.783, -.004, .069, .042, .083) - nz(X * 1.15, y * 1.15, z * 1.15) * .0065, .01); return smax(d, (line(z) + sst(.05, .075, x) * -.02 * sst(-.02, .05, z) - y) * .8, .007); },
    (X, y, z) => { const x = Math.abs(X); let d = skull(x, y, z, .0065) - Math.abs(Math.sin(X * 210)) * .0014; d = smax(d, (line(z) + sst(.05, .075, x) * -.03 * sst(-.02, .05, z) - y) * .8, .007); return smin(d, ell(x, y, z, 0, 1.757, -.112, .026, .028, .026) - nz(X, y, z) * .002, .012); }];

  // surface nets: one vertex per crossed cell, then pulled onto the true surface
  function net(f, a, b, h) {
    const n = [0, 1, 2].map(i => Math.ceil((b[i] - a[i]) / h) + 1), [nx, ny, nz2] = n, F = new Float32Array(nx * ny * nz2).fill(1), S = 4, id = (i, j, k) => i + nx * (j + ny * k);
    for (let k = 0; k < nz2; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) { const c = f(a[0] + (i + 1.5) * h, a[1] + (j + 1.5) * h, a[2] + (k + 1.5) * h); const far = Math.abs(c) > h * 5.5; for (let w = k; w < Math.min(k + S, nz2); w++) for (let v = j; v < Math.min(j + S, ny); v++) for (let u = i; u < Math.min(i + S, nx); u++) F[id(u, v, w)] = far ? c : f(a[0] + u * h, a[1] + v * h, a[2] + w * h); }
    const V = new Int32Array(F.length).fill(-1), P = [], I = [], C = []; for (let c = 0; c < 8; c++) C.push([c & 1, c >> 1 & 1, c >> 2]);
    for (let k = 0; k < nz2 - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let m = 0; const g = []; for (let c = 0; c < 8; c++) { g[c] = F[id(i + C[c][0], j + C[c][1], k + C[c][2])]; if (g[c] < 0) m |= 1 << c; } if (m === 0 || m === 255) continue; let x = 0, y = 0, z = 0, q = 0; for (let c = 0; c < 8; c++) for (const e of [1, 2, 4]) { if (c & e) continue; const o = c | e; if ((g[c] < 0) === (g[o] < 0)) continue; const t = g[c] / (g[c] - g[o]); x += C[c][0] + (e === 1 ? t : 0); y += C[c][1] + (e === 2 ? t : 0); z += C[c][2] + (e === 4 ? t : 0); q++; } V[id(i, j, k)] = P.length / 3; P.push(a[0] + (i + x / q) * h, a[1] + (j + y / q) * h, a[2] + (k + z / q) * h); }
    const quad = (p, q, r, s, fl) => { if (p < 0 || q < 0 || r < 0 || s < 0) return; fl ? I.push(p, q, r, p, r, s) : I.push(p, r, q, p, s, r); };
    for (let k = 1; k < nz2 - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = F[id(i, j, k)] < 0; if (s !== F[id(i + 1, j, k)] < 0) quad(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], s); if (s !== F[id(i, j + 1, k)] < 0) quad(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], s); if (s !== F[id(i, j, k + 1)] < 0) quad(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], s); }
    const N = new Float32Array(P.length), A = new Float32Array(P.length / 3), e = Math.min(.004, h * .4); for (let i = 0; i < P.length; i += 3) { let x = P[i], y = P[i + 1], z = P[i + 2], gx, gy, gz, l; for (let it = 0; it < 2; it++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); l = hyp(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; const d = cl(f(x, y, z), -h * .5, h * .5) * (it ? .5 : .8); if (it < 1) { x -= gx * d; y -= gy * d; z -= gz * d; } } P[i] = x; P[i + 1] = y; P[i + 2] = z; N[i] = gx; N[i + 1] = gy; N[i + 2] = gz; let o = 0, w = 1; for (const s of [.012, .03, .06, .1]) { o += Math.max(0, s - f(x + gx * s, y + gy * s, z + gz * s)) * w; w *= .6; } A[i / 3] = cl(1 - o * (f === sdHead ? 5.5 : 9), f === sdHead ? .42 : .18, 1); }
    return { P, N, A, I };
  }

  // bones: pelvis, spine, chest, neck, head, then right (x-) and left (x+) thigh, shin, foot, upper arm, forearm, hand
  const NB = 17, bone = (q, k) => 5 + q * 6 + k;
  function weights(x, y, z, head) {
    const w = new Array(NB).fill(0), q = x > 0 ? 1 : 0, ax = Math.abs(x); if (head) { const h = sst(1.535, 1.59, y - z * .25); w[4] = h; w[3] = 1 - h; return w; }
    const t = (ax - SH[0]) * AD[0] + (y - SH[1]) * AD[1], s = (ax - SH[0]) * AD[1] * -1 + (y - SH[1]) * AD[0]; let arm = Math.abs(s) < .12 && ax > .12 && y > .8 ? sst(-.05, .085, t + (s < 0 ? s * .9 : s * .15)) : 0; if (y > .8 && t > .16 && s > -.12) arm = 1;
    if (arm > 0) { const e = sst(UA - .05, UA + .05, t), h = sst(UA + FA - .03, UA + FA + .02, t); w[bone(q, 3)] = arm * (1 - e); w[bone(q, 4)] = arm * e * (1 - h); w[bone(q, 5)] = arm * e * h; }
    const r = 1 - arm; if (r > 0) { if (y > .8 && (y >= .872 || ax > .185)) { const a = sst(.97, 1.12, y), b = sst(1.12, 1.3, y), c = sst(1.485, 1.54, y); w[0] += r * (1 - a); w[1] += r * a * (1 - b); w[2] += r * b * (1 - c); w[3] += r * c; const lg = .35 * sst(.97, .87, y) * sst(.03, .1, ax); w[bone(q, 0)] += w[0] * lg; w[0] *= 1 - lg; } else { const a = sst(1, .76, y) * sst(-.005, .055, ax + sst(.8, .7, y) * .1), k = sst(.55, .45, y), f = sst(.125, .07, y + z * .15); w[0] += r * (1 - a); w[bone(q, 0)] += r * a * (1 - k); w[bone(q, 1)] += r * a * k * (1 - f); w[bone(q, 2)] += r * a * k * f; } }
    return w;
  }
  function geo(m, mode) { // mode 0 body, 1 head, 2 hair
    const g = new T3.InstancedBufferGeometry(), n = m.P.length / 3, bi = new Uint8Array(n * 4), bw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const w = mode === 2 ? [0, 0, 0, 0, 1] : weights(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2], mode), o = w.map((v, j) => [v, j]).sort((a, b) => b[0] - a[0]).slice(0, 4), s = o.reduce((a, b) => a + b[0], 0); o.forEach((v, j) => { bi[i * 4 + j] = v[1]; bw[i * 4 + j] = v[0] / s; }); }
    g.setAttribute('position', new T3.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new T3.BufferAttribute(m.N, 3)); g.setAttribute('ao', new T3.BufferAttribute(m.A, 1)); g.setAttribute('bi', new T3.BufferAttribute(bi, 4)); g.setAttribute('bw', new T3.BufferAttribute(bw, 4)); g.setIndex(m.I); return g;
  }
  const BB = [[-.7, -.03, -.2], [.7, 1.6, .24]], HB = [[-.11, 1.5, -.13], [.11, 1.83, .13]], AB = [[-.15, 1.48, -.17], [.15, 1.88, .13]];
  // three levels: 0 far away, 1 near in live play, 2 filmed close up. Hair shapes 5 to 8 belong to 1, 2, 3 and 4
  const shape = l => ({ body: geo(net(sdBody, BB[0], BB[1], [.026, .0175, .0125][l]), 0), head: geo(net(sdHead, HB[0], HB[1], [.0125, .0085, .0046][l]), 1), hair: HAIR.map(f => f && geo(net(f, AB[0], AB[1], [.0145, .0105, .0066][l]), 2)) });
  G.Body = { shape, NB, SH, UA, FA, HIPX, KN, AN, ARM: Math.atan2(AD[0], -AD[1]), sst, mix, cl };
})(typeof window !== 'undefined' ? window : globalThis);
