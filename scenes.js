// Short filmed moments: the walk-out, line-up, handshakes and reactions. Each shot gives a frame of player positions and a camera.
(function (G) {
  const P = 12, N = 23, PI = Math.PI, HL = 52.5, HW = 34;
  const none = () => { const f = new Float32Array(4 + N * P); for (let i = 0; i < N; i++) f[4 + i * P + 9] = 1; f[1] = -300; return f; };
  const put = (f, i, x, y, a, v = 0, st = 0, ph = 0) => f.set([x, y, a, v, st, 1, 0, 0, ph, 0, 1], 4 + i * P);
  const step = (t, v) => t * 2 * PI * v / (.85 + .36 * v);
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), ease = k => k * k * (3 - 2 * k);
  // two files of players behind the referee, along the front of the main stand
  const files = (m, x0, v, t) => { const f = none(); put(f, 22, x0 + v * t, -34.6, 0, v, 0, step(t, v)); for (let j = 0; j < 11; j++) for (const s of [0, 1]) { const i = s * 11 + j; if (m.ps[i].out) continue; put(f, i, x0 + v * t - 1.5 - j * 1.25 - s * .3, -35.3 + s * 1.35, Math.sin(i * 2.3) * .08, v, 0, step(t, v) + i * 1.9); } return f; };
  function intro(m, live, card) { const LX = i => i < 11 ? -1.7 - i * .98 : 1.7 + (i - 11) * .98, PO = [8, 0, 12, 0, 8, 12, 0, 5, 0, 12, 8]; return [
    { d: 3.6, f: t => files(m, -7, 1.35, t), cam: t => ({ p: [2.6, 1.5, -31.6], l: [-5.5 + t * .9, 1.15, -34.8], f: 34 }) },
    { d: 2.8, f: t => files(m, 0, 1.5, t), cam: t => ({ p: [-7 + t * 1.9, 1.55, -24.5], l: [-7 + t * 1.9, 1.3, -35], f: 30, near: 0 }) },
    { d: 4.6, f: () => { const f = none(); put(f, 22, 0, -8, PI / 2, 0, 12); for (let i = 0; i < 22; i++) if (!m.ps[i].out) put(f, i, LX(i), -8 + Math.sin(i * 5) * .06, PI / 2, 0, PO[i % 11]); return f; }, cam: t => { const x = -8.2 + ease(t / 4.6) * 16.4; return { p: [x, 1.55, 3.4], l: [x, 1.28, -8], f: 30 }; } },
    { d: 2.8, f: live, cam: t => ({ p: [-54 + t * .5, 17, 0], l: [4, 0, 0], f: 48, near: 1 }), html: () => card(0) },
    { d: 2.8, f: live, cam: t => ({ p: [-52.6 + t * .5, 17, 0], l: [4, 0, 0], f: 48, near: 1 }), html: () => card(1) },
    { d: 1.8, f: live, cam: t => ({ p: [5.6 - t * .5, 1.7, 6.2], l: [0, .85, -.6], f: 32 }) }]; }
  // two people meeting: a handshake, or the referee having a word
  const pair = (m, i, j, cap, o = {}) => ({ d: o.d || 3, cap, f: t => { const f = none(), x = o.x || 0, y = o.y || -6; put(f, i, x - .52, y, 0, 0, o.a ?? 10); put(f, j, x + .52, y + .05, PI, 0, o.b ?? 10); for (let k = 0; k < 5; k++) { const q = (k * 5 + 3) % 22; if (q === i || q === j || m.ps[q].out) continue; put(f, q, x - 7 + k * 3.4, y - 5 - k % 3 * 2.4, k * 1.7, 1.2, 0, step(t, 1.2) + k); } return f; }, cam: t => ({ p: [(o.x || 0) + 1.5 - t * .25, 1.5, (o.y || -6) + 4.6], l: [o.x || 0, 1.2, o.y || -6], f: 30 }) });
  // one player alone with his thoughts, or lapping it up
  const solo = (m, i, cap, o = {}) => { const p = m.ps[i], x = Math.max(-44, Math.min(44, p.x)), y = Math.max(-24, Math.min(24, p.y)), v = o.v ?? 1.1; return { d: o.d || 2.3, cap, f: t => { const f = none(); put(f, i, x, y + v * t * .6, PI / 2 + .25, v, o.st || 0, step(t, v)); for (let k = 1; k < 5; k++) { const q = (i + k * 5) % 22; if (m.ps[q].out) continue; put(f, q, x - 6 + k * 2.6, y - 5 - k % 2 * 3, PI / 2 + k, 0, q < 11 === i < 11 ? o.st2 || 0 : 0); } return f; }, cam: t => ({ p: [x + 1.6 - t * .2, 1.55, y + 5.4], l: [x + .1, 1.25, y + v * t * .5], f: 28 }) }; };
  // a change: the board goes up, the two players meet on the touchline, and the new man runs on. a: slot of the man going off, b: slot lent to the man coming on
  const subs = (a, b, x, off, on, caps, last) => { const Y = -34.3, bd = [x - 1.25, Y - .28, 2.33, off, on], L = [
    { d: 2, cap: caps[0], f: t => { const f = none(); put(f, 22, x - 1.25, Y - .6, PI / 2, 0, 23); put(f, b, x - .15, Y - .45, PI / 2 + .1, 0, 0, t); return f; }, cam: t => ({ p: [x + .9 - t * .15, 1.75, Y + 6.2 - t * .25], l: [x - .8, 1.6, Y - .5], f: 27, near: 0, board: bd }) },
    { d: 4.1, cap: caps[1], f: t => { const f = none(), v = 2.5, m = 1.8, h = 2.75; put(f, 22, x - 1.9, Y - .6, PI / 2, 0, 0); if (t < m) { put(f, a, x, Y + 1.04 + (m - t) * v, -PI / 2, v, 0, step(t, v)); put(f, b, x, Y, PI / 2, 0, 0, t); } else if (t < h) { put(f, a, x, Y + 1.04, -PI / 2, 0, 10); put(f, b, x, Y, PI / 2, 0, 10); } else { const u = t - h, d = u < .7 ? 3 * u * u : 1.47 + (u - .7) * 4.2, w = Math.min(4.2, 6 * u), k = Math.min(1, u / .4); put(f, a, x - .5 * k, Y + 1.04 - u * 1.2, -PI / 2 - .25, 1.2, 0, step(u, 1.2)); put(f, b, x + .5 * k, Y + d, PI / 2 - .1, w, 0, step(u, w)); } return f; }, cam: t => ({ p: [x + 5.6, 1.65, Y + 3.6 - t * .12], l: [x, 1.1, Y + .9 + Math.max(0, t - 2.9) * 1.3], f: 32, near: 0 }) }];
    if (last) L.push({ d: 1.5, cap: caps[1], f: t => { const f = none(), v = 4.6; put(f, b, x + .5, Y + 3 + t * v, PI / 2, v, 0, step(t, v)); put(f, 22, x - 1.9, Y - .6, PI / 2, 0, 0); return f; }, cam: t => ({ p: [x + 1.9, 1.5, Y + 9.2 + t * 4], l: [x + .5, 1.2, Y + 3 + t * v0], f: 28, near: 0 }) }); return L; }, v0 = 4.6;
  G.Scene = { intro, pair, solo, subs };
})(window);
