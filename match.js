// The match itself: ball physics, players, computer decisions, rules and set pieces.
// Metres and seconds. x runs goal to goal, y runs across (y > 0 is nearest the camera), z is height.
(function (G) {
  const D = G.D, { clamp } = D, H = Math.hypot, PI = Math.PI, g = 9.81, HL = 52.5, HW = 34, GW = 3.66, GH = 2.44, DT = 1 / 60;
  const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
  const DIFF = [ // ai speed, think time, shot error, tackle, pass error
    { sp: .86, th: .6, er: 1.7, tk: .5, pe: 2, hd: 1 }, { sp: .925, th: .46, er: 1.35, tk: .7, pe: 1.5, hd: .85 }, { sp: .98, th: .32, er: 1.05, tk: .98, pe: 1.1, hd: .68 }, { sp: 1.03, th: .21, er: .82, tk: 1.25, pe: .8, hd: .52 }];

  class Match {
    // o: {teams:[{n,s,kit,ps,subs,f,r}], human: 0|1|-1, mins, diff, ko, mode, cap}
    constructor(o) {
      this.o = o; this.human = o.human; this.diff = DIFF[o.diff ?? 1]; this.mins = o.mins || 6; this.mode = o.mode || 'match'; this.t = 0; this.clock = 0; this.half = 1; this.score = [0, 0]; this.ev = []; this.dir = [1, -1];
      this.st = [0, 1].map(() => ({ shots: 0, on: 0, pos: 0, fouls: 0, corners: 0, off: 0, pass: 0, done: 0, yc: 0, rc: 0, tackles: 0, saves: 0 })); this.goals = []; this.cards = []; this.longest = 0; this.wood = 0; this.assists = [];
      this.teams = [0, 1].map(t => { const T = o.teams[t], sl = D.F[T.f]; return { ...T, t, sl, subsLeft: 3, style: 0, ps: T.ps.map((d, i) => this.mk(t, i, d)) }; }); this.ps = this.teams[0].ps.concat(this.teams[1].ps);
      this.b = { x: 0, y: 0, z: .11, vx: 0, vy: 0, vz: 0, cu: 0, own: null, last: null, lastT: 0, prev: null, target: null, off: null, shot: null, rot: 0 }; this.pred = []; this.phase = 'dead'; this.ptm = 0; this.set = null; this.ctl = this.human >= 0 ? this.teams[this.human].ps[9] : null; this.ch = null; this.buf = null; this.shoot = null;
      if (this.mode === 'match') this.restart('kickoff', 0, 0, 0, .1); else this.training();
    }
    mk(t, i, d) { return { t, i, d, x: 0, y: 0, vx: 0, vy: 0, f: 0, st: 'run', tm: 0, en: 1, cd: 0, nt: 0, kick: 0, gk: i === 0, yc: 0, out: false, think: Math.random() * .3, run: 0, dx: 0, dy: 0, ph: Math.random() * 6, dz: 0, it: 9, ix: 0, iy: 0, sk: 0, gl: 0, played: true }; }
    act(t) { return this.teams[t].ps.filter(p => !p.out); }
    say(k, o) { this.ev.push(Object.assign({ k }, o)); }
    vmax(p, ball) { const a = p.t !== this.human ? this.diff.sp : 1; return (5.5 + p.d.spe * .034) * (.84 + .16 * p.en) * (ball ? .95 : 1) * a; }
    gx(t) { return this.dir[t] * HL; } // the goal team t attacks

    // ---------- main step
    step(inp) {
      const b = this.b; this.t += DT; this.inp = inp || { x: 0, y: 0 };
      if (this.phase === 'over') return;
      for (const p of this.ps) { p.nt -= DT; p.cd -= DT; p.kick -= DT; p.sk -= DT; if (p.tm > 0) { p.tm -= DT; if (p.tm <= 0 && p.st !== 'run') { p.st = 'run'; p.dz = 0; } } }
      if (this.phase === 'dead') { this.ptm -= DT; this.ballStep(); this.coast(); if (this.ptm <= 0) this.place(); return; }
      if (this.phase === 'goal') { this.ptm -= DT; this.ballStep(); this.celebrate(); if (this.ptm <= 0) { this.say('replayEnd'); this.restart('kickoff', 1 - this.gt, 0, 0, .05); } return; }
      if (this.phase === 'wait' || this.phase === 'end') return;
      if (this.phase === 'break') { this.coast(); return; } // the screen calls resume()
      if (this.phase === 'set') { this.setStep(); return; }
      // open play
      const rate = 45 * 60 / (this.mins * 30); if (this.mode === 'match') this.clock += DT * rate;
      const o = b.own; if (o) this.st[o.t].pos += DT; else if (b.last) this.st[b.last.t].pos += DT * .5;
      if ((this.tick = (this.tick | 0) + 1) % 4 === 0 || !this.pred.length) this.predict();
      if (this.human >= 0) this.control(); this.rise();
      for (const T of this.teams) this.teamThink(T);
      for (const p of this.ps) if (!p.out) { const j = p.hj; if (j && j.t > this.t && p.st === 'run' && !(p === this.ctl && p.t === this.human && j.t - this.t > .38 && H(this.inp.x, this.inp.y) > .25)) { const c = Math.cos(p.f) * .16, s = Math.sin(p.f) * .16, L = Math.max(j.t - this.t, .05); p.dx = p.x + clamp(j.x - c - p.x, -2.5, 2.5) * 3; p.dy = p.y + clamp(j.y - s - p.y, -2.5, 2.5) * 3; p.man = 1; p.sp = clamp(H(j.x - c - p.x, j.y - s - p.y) / L / this.vmax(p), .02, 1); } this.move(p); }
      this.separate(); this.ballStep(); this.contact(); if (this.phase === 'play') this.bounds();
      if (this.phase === 'play' && this.mode === 'match') { const end = this.half <= 2 ? this.half * 45 : 90 + (this.half - 2) * 15, m = this.clock / 60, hot = Math.abs(b.x) > 30; if (m > end + 1 && (!hot || m > end + 3)) this.whistle(); }
    }
    whistle() { this.say('half', { h: this.half }); const lvl = this.score[0] === this.score[1]; this.b.own = null;
      if (this.half === 1 || this.half === 3 || (this.half === 2 && lvl && this.o.ko)) { this.phase = 'break'; return; }
      if (this.half === 4 && lvl) { this.phase = 'break'; this.pens = true; return; } this.finish(); }
    finish() { this.phase = 'over'; this.say('full'); }
    resume() { if (this.phase !== 'break') return; if (this.pens) { this.startPens(); return; } this.half++; this.clock = (this.half <= 2 ? (this.half - 1) * 45 : 90 + (this.half - 3) * 15) * 60; this.dir = this.dir.map(d => -d); this.ps.forEach(p => p.en = Math.min(1, p.en + .2)); this.aiSubs(); this.restart('kickoff', this.half % 2 ? 0 : 1, 0, 0, .05); }
    aiSubs() { for (const T of this.teams) if (T.t !== this.human && this.half >= 2) { const c = T.ps.filter(p => !p.out && !p.gk).sort((a, b) => a.en - b.en); for (const p of c.slice(0, 1)) { const s = T.subs.findIndex(s => D.LINE[s.pos] === D.LINE[p.d.pos]); if (s >= 0 && T.subsLeft) this.sub(T.t, p.i, s); } } }
    sub(t, i, s) { const T = this.teams[t], p = T.ps[i]; if (!T.subsLeft || p.out) return false; const old = p.d; p.d = T.subs.splice(s, 1)[0]; p.en = 1; p.yc = 0; T.subsLeft--; (T.used = T.used || []).push(old.id); this.say('sub', { t, off: old, on: p.d }); return true; }
    swap(t, i, j) { const a = this.teams[t].ps, d = a[i], e = a[j];[d.d, e.d, d.en, e.en, d.yc, e.yc] = [e.d, d.d, e.en, d.en, e.yc, d.yc]; }
    form(t, f) { this.teams[t].f = f; this.teams[t].sl = D.F[f]; }

    // ---------- ball
    ballStep() {
      const b = this.b; if (b.own) { const p = b.own; if (p.hold && p.rel) { const [fw, sd, z] = this.inHand(p.rel), c = Math.cos(p.f), s = Math.sin(p.f); b.x = p.x + c * fw - s * sd; b.y = p.y + s * fw + c * sd; b.z = z; b.vx = b.vy = b.vz = 0; b.dr = null; return; } const ct = this.t - (p.chest ?? -9); if (!p.hold && ct < .42) { const d = .3 + ct * .5; b.x = p.x + Math.cos(p.f) * d; b.y = p.y + Math.sin(p.f) * d; b.z = Math.max(.11, 1.28 * p.d.h + ct * .9 - 9 * ct * ct); b.vx = p.vx; b.vy = p.vy; b.vz = 0; b.dr = null; return; } if (p.hold) { b.x = p.x + Math.cos(p.f) * .35; b.y = p.y + Math.sin(p.f) * .35; b.dr = null; } else this.dribble(p); b.z += ((p.hold ? 1.15 : .11) - b.z) * .4; b.vx = p.vx; b.vy = p.vy; b.vz = 0; return; }
      b.dr = null;
      const px = b.x, py = b.y, pz = b.z; this.fly(b); this.posts(b, px, py, pz); this.net(b, px);
    }
    // where the ball is while the keeper lets it go: forward, to his right, height
    inHand(r) { const u = 1 - r.t / r.T, a = r.how === 'punt' ? 0 : Match.arm(r.how, u);
      if (r.how === 'punt') { const e = clamp((u - .62) / .38, 0, 1); return [.42 + .34 * e, .1, 1.12 - .66 * e * e]; }
      return r.how === 'roll' ? [.38 + Math.sin(a) * .66, .2, Math.max(.12, .92 - Math.cos(a) * .7)] : [.08 + Math.sin(a) * .66, .22, 1.46 - Math.cos(a) * .66]; }
    static arm(how, u) { const k = u < .5 ? u / .5 : (u - .5) / .5, e = k * k * (3 - 2 * k); return how === 'roll' ? (u < .5 ? .5 - 1.5 * e : -1 + 1.5 * k * k) : (u < .5 ? .9 + 2.9 * e : 3.8 - 1.7 * k * k); } // swing of the throwing arm: 0 down, pi up
    // Headers. While a high ball is dropping, the nearest player on each side works out where it will be at head height,
    // gets under it and times the jump so that forehead and ball meet at the top
    rise() {
      const b = this.b; this.drop = null; if (!b.own && !b.net && this.pred.length > 2) for (let i = this.pred.length - 1; i > 0; i--) if (this.pred[i][2] < 1.95 && this.pred[i - 1][2] >= 1.95) { const a = this.pred[i - 1], c = this.pred[i], k = (a[2] - 1.95) / (a[2] - c[2]); this.drop = { x: a[0] + (c[0] - a[0]) * k, y: a[1] + (c[1] - a[1]) * k, t: this.t + a[3] + (c[3] - a[3]) * k }; } // where, and when, a high ball comes down to head height (first bounce wins)
      if (b.own || b.net) { for (const p of this.ps) if (p.hj && p.hj.t > this.t) p.hj = null; return; } if (b.z < 1.1 && b.vz <= 0) return;
      for (const T of this.teams) { let best = null, bs = 9; for (const p of T.ps) { if (p.out || p.gk || p.st !== 'run' || p.nt > 0) continue; if (p.hj && p.hj.t > this.t && p.hj.t < this.t + .1) { best = null; break; } // committed
          const d0 = H(b.x - p.x, b.y - p.y); if (d0 > 24) continue; for (let t = .06; t <= .82; t += .04) { const k = 1 - .0105 * H(b.vx, b.vy, b.vz) * t * .5, x = b.x + b.vx * t * k, y = b.y + b.vy * t * k, z = b.z + b.vz * t * k - .5 * g * t * t, head = 1.7 * p.d.h, up = z - head; if (up < -.16 || up > .62) continue; const d = H(x - p.x, y - p.y); if (d > (p.hj && p.hj.t > this.t ? 1.05 : .3) + this.vmax(p) * .75 * t) continue; const v = t + d * .3 + (p === b.target ? -.3 : 0) - (p.t === this.human && p === this.ctl ? .5 : 0); if (v < bs) { bs = v; best = { p, t: this.t + t, x, y, z, J: clamp(up, .06, .62) }; } break; } }
        if (best) { for (const q of T.ps) if (q !== best.p && q.hj && q.hj.t > this.t) q.hj = null; const { p, ...j } = best; p.hj = j; } } }
    // Close control. The ball only changes pace when a foot meets it, and each touch is timed to the stride:
    // it runs ahead of the player, then the next foot catches it up. A sharp turn is a cut with the inside of the far foot.
    dribble(p) {
      const b = this.b, sp = H(p.vx, p.vy), run = clamp((sp - 1.5) / 4.5, 0, 1), rate = (p.dph || 0) / (2 * PI), dx = b.x - p.x, dy = b.y - p.y, d = H(dx, dy), at = Math.atan2(dy, dx), off = wrap(p.f - at);
      const hit = (D, ft, cut) => { D.a0 = at; D.r0 = clamp(d, .3, 1.2); D.ft = ft; D.age = 0; D.s = 0; D.cut = cut; D.rest = 0; if (cut) { D.T = .13 + .1 * Math.abs(off) / PI; D.nx = ft; D.pk = 0; return; } // which foot next: every step at a jog, every other step flat out
        D.T = 0; const want = .5 + run * .5; let bs = 9; for (const q of [0, 1]) for (const n of [0, 1]) { const c = ((.9 - p.ph / (2 * PI) - q * .5) % 1 + 1) % 1 + n; if (c > .28 && Math.abs(c - want) < bs) { bs = Math.abs(c - want); D.nx = q; D.cyc = c; } } D.pk = p.sk > .3 ? .05 : (.06 + .4 * run * run) * (1.2 - p.d.con * .004); this.say('dab', { v: sp, p }); };
      let D = b.dr; if (!D || D.p !== p) { D = b.dr = { p }; hit(D, off > 0 ? 1 : 0, 1); D.T = .2; }
      D.age += DT; const turn = Math.abs(off); if (!D.cut && turn > .7 && D.age > .12) hit(D, off > 0 ? 1 : 0, 1); else if (D.rest && sp > .7) hit(D, D.nx, 0);
      if (!D.rest) { const was = D.s; D.s += D.T ? DT / D.T : Math.max(rate / D.cyc, sp < .7 ? DT / .4 : 0); D.left = D.s > was ? (1 - D.s) / (D.s - was) * DT : 9; }
      const s = Math.min(1, D.s), e = D.cut ? s * s * (3 - 2 * s) : s, r1 = p.sk > .34 ? .48 : .47 + .2 * run, a1 = p.f + (D.nx ? -1 : 1) * .08 / r1, da = wrap(a1 - D.a0), bump = 4 * s * (1 - s), r = Math.max(.33, D.r0 + (r1 - D.r0) * e + D.pk * bump - (D.cut ? .2 * Math.abs(da) / PI * bump : 0)), a = D.a0 + da * e;
      b.x = p.x + Math.cos(a) * r; b.y = p.y + Math.sin(a) * r;
      if (D.s >= 1 && !D.rest) { if (sp < .7) { D.rest = 1; D.left = 9; } else { const ox = b.x - p.x, oy = b.y - p.y; hit(D, D.nx, 0); D.a0 = Math.atan2(oy, ox); D.r0 = H(ox, oy); } }
    }
    // how close a foot is to its touch, for the drawing: + right foot, - left foot, 0 to 1
    touching() { const D = this.b.dr; if (!D || this.b.own !== D.p) return 0; const a = clamp(1 - D.age / (D.cut ? .17 : .1), 0, 1), z = D.cut ? 0 : clamp(1 - (D.left ?? 9) / .14, 0, 1); return a >= z ? (D.ft ? -a : a) : D.nx ? -z : z; }
    fly(b) {
      const v = H(b.vx, b.vy, b.vz), air = b.z > .13 || b.vz > .2;
      if (air) { const k = .0105 * v * DT; b.vx -= b.vx * k; b.vy -= b.vy * k; b.vz -= b.vz * k + g * DT; if (b.cu) { const a = b.cu * DT, x = b.vx; b.vx -= b.vy * a; b.vy += x * a; b.cu *= .992; } }
      else { const s = H(b.vx, b.vy), d = (1.5 + .16 * s) * DT; if (s <= d) b.vx = b.vy = 0; else { b.vx -= b.vx / s * d; b.vy -= b.vy / s * d; } }
      b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
      if (b.z < .11) { b.z = .11; if (b.vz < -1.1) { b.vz *= -.56; b.vx *= .82; b.vy *= .82; if (b === this.b && b.vz > 1) this.say('bounce', { v: b.vz }); } else b.vz = 0; }
    }
    posts(b, px, py, pz) { for (const s of [-1, 1]) { const X = s * HL; if ((px - X) * (b.x - X) > 0 && Math.abs(b.x - X) > .17) continue; const near = Math.abs(b.x - X) < .6; if (!near) continue;
      for (const w of [-1, 1]) { const dx = b.x - X, dy = b.y - w * (GW + .06), d = H(dx, dy); if (b.z < GH + .1 && d < .18 && !b.net) { const nx = dx / (d || 1), ny = dy / (d || 1), vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.65 * vn * nx; b.vy -= 1.65 * vn * ny; b.x = X + nx * .19; b.y = w * (GW + .06) + ny * .19; this.hitWood(b); } } }
      if (Math.abs(b.y) < GW && !b.net) { const dx = b.x - X, dz = b.z - GH - .06, d = H(dx, dz); if (d < .18) { const nx = dx / (d || 1), nz = dz / (d || 1), vn = b.vx * nx + b.vz * nz; if (vn < 0) { b.vx -= 1.65 * vn * nx; b.vz -= 1.65 * vn * nz; b.x = X + nx * .19; b.z = GH + .06 + nz * .19; this.hitWood(b); } } } } }
    hitWood(b) { this.say('post'); b.hit = b.last; b.shot = b.shot && { ...b.shot, wood: 1 }; }
    // the net gives, holds the ball and lets it drop; from outside it is a soft wall
    net(b, px) {
      const s = b.net || Math.sign(b.x), x = (b.x - s * HL) * s, deep = 2.05 - .5 * clamp(b.z / GH, 0, 1); if (!b.net) { if (x > .15 && x < deep && b.z < GH + .1 && Math.abs(b.y) < GW + .16) { if (b.z > GH - .25 && b.vz < 0) { b.z = GH + .1; b.vz *= -.15; b.vx *= .8; b.vy *= .8; } else if (Math.abs(b.y) > GW - .3) { b.y = Math.sign(b.y) * (GW + .16); b.vy *= -.12; b.vx *= .5; } } return; }
      const give = (q, v) => { v -= 900 * q * DT; return v < 0 ? Math.max(v, -.9) : v; }; let hit = 0, q = x + .13 - deep; if (q > 0) { b.vx = give(q, b.vx * s) * s; hit = 1; } q = Math.abs(b.y) + .13 - GW; if (q > 0) { const k = Math.sign(b.y); b.vy = give(q, b.vy * k) * k; hit = 1; } q = b.z + .13 - GH; if (q > 0) { b.vz = give(q, b.vz); hit = 1; } if (hit) { b.vx *= .94; b.vy *= .92; b.vz *= .95; b.cu = 0; }
      if (x < .2 && b.vx * s < 0) { b.vx = 0; } }
    predict() { const q = { ...this.b, own: null }; const o = this.pred; o.length = 0; if (this.b.own) { for (let i = 0; i < 3; i++) o.push([this.b.x + this.b.vx * i * .1, this.b.y + this.b.vy * i * .1, .11, i * .1]); } else for (let i = 0; i <= 216; i++) { if (i % 6 === 0) o.push([q.x, q.y, q.z, i * DT]); this.fly(q); }
      for (const p of this.ps) { if (p.out) continue; const v = this.vmax(p); let bt = 9, bx = o[o.length - 1][0], by = o[o.length - 1][1]; for (const s of o) { if (s[2] > (p.gk ? 2.3 : 1.9) || Math.abs(s[0]) > HL + 1 || Math.abs(s[1]) > HW + 1) continue; const d = Math.max(0, H(s[0] - p.x, s[1] - p.y) - .6), t = d / v + (p.st === 'run' ? .12 : .9); if (t <= s[3] + .05) { bt = s[3]; bx = s[0]; by = s[1]; break; } } if (bt === 9) bt = H(bx - p.x, by - p.y) / v + 1; p.it = bt; p.ix = bx; p.iy = by; } }

    // ---------- kicking
    kick(p, vx, vy, vz, kind, cu) { const b = this.b, i = this.set && this.set.type;
      if (p.gk && p.hold && b.own === p) { const v = H(vx, vy, vz); // from the hands: roll it, throw it, or drop it on to the boot. The ball goes when the arm or the foot gets there
        if (!p.rel) { const how = kind === 'pass' ? 'roll' : v < 15.5 ? 'throw' : 'punt', T = how === 'punt' ? .62 : .46; p.rel = { how, T, t: T, a: Math.atan2(vy, vx), v: [vx, vy, vz, kind, cu] }; } return; }
      b.own = null; p.hold = 0; b.vx = vx; b.vy = vy; b.vz = vz; b.z = Math.max(b.z, .13); b.cu = cu || 0; b.prev = b.last && b.last.t === p.t && b.last !== p ? b.last : b.prev; b.last = p; b.lastT = this.t; b.off = null; b.shot = null; b.net = 0; p.nt = .45; p.kick = .32; p.kk = kind; p.f = Math.atan2(vy, vx); this.pred.length = 0; this.say('kick', { v: H(vx, vy, vz), kind });
      if (kind !== 'shot' && kind !== 'clear') this.st[p.t].pass++; if (this.phase === 'play' && this.mode !== 'free' && kind !== 'touch') this.flagOff(p); }
    flagOff(p) { const s = this.dir[p.t], b = this.b, op = this.act(1 - p.t).map(q => q.x * s).sort((a, c) => c - a), line = Math.max(op[1] ?? HL, b.x * s, 0); b.off = this.act(p.t).filter(q => q !== p && q.x * s > line + .35); if (!b.off.length) b.off = null; }
    ground(p, tx, ty, arrive, er) { const b = this.b, dx = tx - b.x, dy = ty - b.y, d = H(dx, dy), v = clamp(Math.sqrt(arrive * arrive + 2 * (1.5 + .16 * (arrive + 4)) * d), 7, 25), a = Math.atan2(dy, dx) + er; this.kick(p, Math.cos(a) * v, Math.sin(a) * v, .3, 'pass'); }
    loft(p, tx, ty, ang, er, kind, cu) { const b = this.b, dx = tx - b.x, dy = ty - b.y, d = Math.max(4, H(dx, dy)), a = Math.atan2(dy, dx) + er, v = Math.min(33, Math.sqrt(g * d / Math.sin(2 * ang)) * (1 + d * .0042)); this.kick(p, Math.cos(a) * Math.cos(ang) * v, Math.sin(a) * Math.cos(ang) * v, Math.sin(ang) * v, kind || 'lob', cu); }
    shot(p, ty, tz, sp, cu, er) { const b = this.b, X = this.gx(p.t), s = p.d.sho / 100, d = H(X - b.x, ty - b.y), press = this.near(p, 1 - p.t) < 1.6 ? 1.35 : 1, e = (er ?? 1) * press * (1.15 - s * .85) * (p.t === this.human ? .8 : this.diff.er);
      ty += (Math.random() + Math.random() - 1) * e * (1.1 + d * .17); tz = Math.max(.12, tz + (Math.random() + Math.random() - .85) * e * (.4 + d * .05)); const dx = X - b.x, dy = ty - b.y, dd = H(dx, dy), T = dd / sp * (1 + dd * .0052), a = Math.atan2(dy, dx) - (cu || 0) * T * .5;
      this.kick(p, Math.cos(a) * sp, Math.sin(a) * sp, (tz - b.z + .5 * g * T * T) / T, 'shot', cu); const on = Math.abs(ty) < GW && tz < GH; b.shot = { p, t: this.t, d, on, y: ty, z: tz, cnt: 0 }; this.st[p.t].shots++; this.say('shot', { p, on, d }); }
    near(p, t) { let m = 99; for (const q of this.teams[t].ps) if (!q.out && q !== p) m = Math.min(m, H(q.x - p.x, q.y - p.y)); return m; }
    openTo(p, tx, ty) { const b = this.b, dx = tx - b.x, dy = ty - b.y, L = H(dx, dy) || 1; let m = 9; for (const q of this.teams[1 - p.t].ps) { if (q.out) continue; const u = clamp(((q.x - b.x) * dx + (q.y - b.y) * dy) / L / L, 0, 1), d = H(q.x - b.x - dx * u, q.y - b.y - dy * u) - u * L * .13; if (u > .04) m = Math.min(m, d); } return m; }

    // ---------- the player's controls: A pass / press, B shoot / slide, C lob / switch
    control() {
      const b = this.b, I = this.inp, I0 = I, T = this.teams[this.human]; let c = this.ctl; if (c.out) c = this.ctl = this.act(this.human).find(p => !p.gk);
      if (b.own && b.own.t === this.human) { if (this.ctl !== b.own) { this.ctl = b.own; } }
      else if (!b.own && b.last && b.last.t === this.human && b.target && !b.target.out) this.ctl = b.target;
      else if (!this.gkM && this.t > (this.swT || 0)) { const best = this.act(this.human).filter(p => !p.gk && p.st === 'run').sort((a, z) => this.swv(a) - this.swv(z))[0]; if (best && best !== c && this.swv(best) < this.swv(c) - (this.o.auto === 0 ? 1.6 : H(I0.x, I0.y) > .3 ? .7 : .45)) { this.ctl = best; this.swT = this.t + .8; } }
      const dn = I.dn || {}, up = I.up || {}, gk = T.ps[0], ours = b.own ? b.own.t === this.human : b.last && b.last.t === this.human && b.target;
      // hold C while defending to take over the keeper; C again, or winning the ball, hands him back
      if (this.gkM && (ours || dn.C || gk.out || Math.abs(b.x - gk.x) > 62)) { this.gkM = 0; this.say('keeper', { on: 0 }); if (!ours) { this.ctl = this.act(this.human).filter(p => !p.gk).sort((a, z) => this.swv(a) - this.swv(z))[0]; this.swT = this.t + .8; } if (dn.C && !ours) return; }
      if (dn.C) this.cT = ours ? null : 0; else if (!(I.hold || {}).C || ours) this.cT = null; else if (this.cT != null && (this.cT += DT) > .28 && !gk.out && this.mode === 'match') { this.cT = null; this.gkM = 1; this.ctl = gk; this.ch = this.buf = null; this.say('keeper', { on: 1 }); }
      if (this.gkM) { this.ctl = gk; if (dn.B && gk.st === 'run') this.dive(gk); return; }
      c = this.ctl; const has = b.own === c;
      if (dn.C && !has && ours && !b.own && this.drop && this.drop.t > this.t + .25) { const D = this.drop, o = this.act(this.human).filter(p => !p.gk && p !== c && p !== b.last && !(b.off && b.off.includes(p))).sort((a, z) => H(a.x - D.x, a.y - D.y) - H(z.x - D.x, z.y - D.y))[0]; if (o) { b.target = this.ctl = o; o.goT = 0; } return; } // C while your cross is in the air: go for it with somebody else
      if (dn.C && !has && !(b.last && b.last.t === this.human && !b.own)) { const o = this.act(this.human).filter(p => !p.gk && p !== c).sort((a, z) => this.swv(a) - this.swv(z))[0]; if (o) { this.ctl = o; this.swT = this.t + 1.6; } return; }
      const opp = b.own && b.own.t !== this.human; if (opp) { this.ch = null; this.buf = null; if (dn.B && c.st === 'run' && c.cd <= 0) this.slide(c); return; } // without the ball: B slides at once, holding A closes down
      for (const k of 'ABC') if (dn[k]) { this.ch = { k, t: 0 }; this.buf = null; }
      if (this.ch) { this.ch.t += DT; if (up[this.ch.k] || !(I.hold || {})[this.ch.k]) { this.buf = { k: this.ch.k, h: this.power(this.ch.t), t: this.t }; this.ch = null; } }
      if (dn.S && has && c.sk <= 0) this.skill(c);
      const q = this.buf; if (!q) return; if (this.t - q.t > (b.target === c && !b.own ? 1.5 : .6)) { this.buf = null; return; }
      if (has && c.nt <= 0) { this.buf = null; this.humanKick(c, q.k, q.h); }
    }
    power(t) { return clamp((t - .07) / .85, .05, 1); } // a tap is the softest kick, .9 s is full power
    swv(p) { const b = this.b, s = this.dir[p.t]; return p.it + ((p.x - b.x) * s > 1 ? .5 : 0) + (p.st !== 'run' ? 2 : 0); }
    aimDir(p) { const I = this.inp, m = H(I.x, I.y); return m > .2 ? Math.atan2(I.y, I.x) : p.f; }
    humanKick(p, k, h) {
      const b = this.b, I = this.inp, a = this.aimDir(p), s = this.dir[p.t], X = this.gx(p.t), pe = (Math.random() + Math.random() - 1) * (1.12 - p.d.pas / 100) * .24;
      if (k === 'B') { const d = H(X - p.x, p.y), toGoal = Math.cos(a) * s; if (d < 42 && toGoal > -.35 && !p.gk) { let ty; if (H(I.x, I.y) > .3 && Math.abs(I.y) > .25) ty = clamp(I.y * 4.1, -3.35, 3.35); else { const gk = this.teams[1 - p.t].ps[0]; ty = gk.y > p.y * .05 ? -2.6 : 2.6; } const over = h > .9 ? (h - .9) * 13 : 0; this.shot(p, ty, .25 + h * h * 1.75 + over, 17.5 + h * 12.5, clamp(-I.y * .1, -.1, .1) * (h > .3 ? 1 : 0)); }
        else this.loft(p, p.x + Math.cos(a) * (22 + h * 36), p.y + Math.sin(a) * (22 + h * 36), .62, pe, 'clear'); return; }
      const lob = k === 'C', wide = Math.abs(p.y) > 15 && p.x * s > 22; let best = null, bs = -9; const want = lob ? 12 + h * 34 : 6 + h * 26;
      for (const q of this.act(p.t)) { if (q === p || q.gk && h > .3) continue; const dx = q.x - p.x, dy = q.y - p.y, d = H(dx, dy); if (d < 3) continue; const da = Math.abs(wrap(Math.atan2(dy, dx) - a)); if (da > 1.05) continue; const v = 1.4 - da * 1.9 - Math.abs(d - want) * (h < .12 ? .012 : .03) + Math.min(this.openTo(p, q.x, q.y), 3) * .1 + (h < .12 ? -d * .012 : 0); if (v > bs) { bs = v; best = q; } }
      if (lob && wide && Math.cos(a) * s > -.7) { const sd = Math.sign(p.y); const tx = X - s * (7 + (1 - h) * 6), ty = -sd * (h * 9 - 4) + I.y * 2, m = this.act(p.t).filter(q => q !== p && !q.gk).sort((u, v) => H(u.x - tx, u.y - ty) - H(v.x - tx, v.y - ty))[0]; this.loft(p, tx, ty, .52, pe, 'cross', -sd * s * .12); b.target = m; m.goX = tx; m.goY = ty; m.goT = this.t + 2; return; }
      if (!best) { const D2 = lob ? 14 + h * 34 : 8 + h * 22; lob ? this.loft(p, p.x + Math.cos(a) * D2, p.y + Math.sin(a) * D2, .7, pe) : this.ground(p, p.x + Math.cos(a) * D2, p.y + Math.sin(a) * D2, 3, pe); b.target = null; return; }
      const d = H(best.x - p.x, best.y - p.y); this.passTo(p, best, lob, lob ? clamp((want - d) * .6, 0, 9) : h > .42 ? 7 + h * 5 : 0, pe, h);
    }
    passTo(p, q, lob, lead, er, h = 0) { const b = this.b, d = H(q.x - p.x, q.y - p.y), T = lob ? .9 + d * .035 : d / 14, s = this.dir[p.t]; // a ball into space goes only as far ahead as the runner will win it
      if (lead && !lob) { const L0 = lead; lead = 0; for (const f of [1, .7, .45, .25]) { const x = q.x + q.vx * T * .8 + s * L0 * f, y = q.y + q.vy * T * .8, mine = H(x - q.x, y - q.y) / this.vmax(q); let op = 9; for (const o of this.teams[1 - p.t].ps) if (!o.out) op = Math.min(op, (H(x - o.x - o.vx * .3, y - o.y - o.vy * .3) - .8) / this.vmax(o)); if (Math.abs(x) < HL - 3 && op > mine + .1 && this.openTo(p, x, y) > 1.3) { lead = L0 * f; break; } } }
      let tx = q.x + q.vx * T * .8 + s * lead, ty = q.y + q.vy * T * .8; tx = clamp(tx, -HL + 2, HL - 2); ty = clamp(ty, -HW + 1.5, HW - 1.5); lob ? this.loft(p, tx, ty, d > 26 ? .62 : .8, er) : this.ground(p, tx, ty, (lead ? 4.5 : 7.5) + h * 4, er); b.target = q; if (lead) { q.goX = tx; q.goY = ty; q.goT = this.t + 1.6; } }
    skill(p) { p.sk = .9; p.skT = this.t; p.st = 'run'; const a = this.aimDir(p), D = wrap(a - p.f); p.skK = Math.abs(D) > 1.9 ? 1 : 0; p.skD = p.skK ? D - 2 * PI * Math.sign(D) : D; p.f = a; // back on yourself: a spin over the ball; otherwise step-overs
      const v = this.vmax(p) * 1.12; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; this.say('skill'); for (const q of this.teams[1 - p.t].ps) if (!q.out && H(q.x - p.x, q.y - p.y) < 2.6 && Math.random() < .35 + (p.d.con - q.d.tac) / 110) { q.cd = 1; q.vx *= .2; q.vy *= .2; q.beat = this.t + .7; } }
    dive(p) { // your own dive: the way the stick points, or at the ball
      const b = this.b, I = this.inp, s = this.dir[p.t], t = clamp((p.x - b.x) / (b.vx || 1e-9), 0, .5), far = !b.own && t > 0 && t < .5 ? t : .15, side = Math.abs(I.y) > .25 ? Math.sign(I.y) : Math.sign(b.y + b.vy * far - p.y) || 1; p.st = 'dive'; p.tm = .95; p.hitT = 0; p.mine = 1; p.dvT = .4; p.vx = I.x * 3.2; p.vy = side * (3 + p.d.gk * .034); p.dz = b.own || b.z < .4 ? .35 : clamp(b.z + b.vz * far - 4.9 * far * far, .3, 2.1); p.f = s > 0 ? 0 : PI; this.say('dive'); }
    slide(p) { const b = this.b, a = Math.atan2(b.y + b.vy * .22 - p.y, b.x + b.vx * .22 - p.x); p.st = 'slide'; p.tm = .95; p.f = a; const v = this.vmax(p) * 1.2; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.cd = 1.7; p.hitT = 0; this.say('slide'); }

    // ---------- team decisions
    teamThink(T) {
      const b = this.b, t = T.t, s = this.dir[t], own = b.own, att = own ? own.t === t : b.last && b.last.t === t, A = this.act(t), op = this.act(1 - t); let line = Math.max(0, b.x * s, ...[op.map(q => q.x * s).sort((x, y) => y - x)[1] ?? 0]);
      const chase = A.filter(p => !p.gk && p.st === 'run').sort((x, y) => x.it - y.it), first = chase[0], second = chase[1], press = T.style > 0 || (t === this.human && (this.inp.hold || {}).A && !att), bx = b.x * s;
      for (const p of A) {
        if (p.st !== 'run') continue; const human = p === this.ctl && t === this.human; p.dx = p.x; p.dy = p.y; p.sp = 1;
        if (p.gk) { this.keeper(p, T, att); continue; } const inS = human && H(this.inp.x, this.inp.y) > .15;
        if (own === p) { if (human) { if (inS) { this.go(p, this.inp.x, this.inp.y); } else p.sp = 0; } else this.onBall(p, T); continue; }
        const come = human && !own && b.target === p && b.last && b.last.t === t && this.t - b.lastT < 2.5 && !(b.off && b.off.includes(p)); // a pass is on its way: run on to it, the stick only nudges
        if (come && inS && this.drop && this.drop.t - this.t > .38) { this.go(p, this.inp.x, this.inp.y); continue; } // a high ball: you run him to where it is dropping, and he only takes over for the jump
        if (come) { const far = p.goT > this.t && H(p.x - b.x, p.y - b.y) > 6; p.dx = far ? p.goX : p.ix; p.dy = far ? p.goY : p.iy; if (inS) { p.dx += this.inp.x * .7; p.dy += this.inp.y * .7; } continue; }
        if (inS) { let ux = this.inp.x, uy = this.inp.y; const tx = own ? b.x + own.vx * .15 : p.ix, ty = own ? b.y + own.vy * .15 : p.iy, dd = H(tx - p.x, ty - p.y); if (!(own && own.t === t) && dd > .2 && dd < (own ? 3 : 9)) { const m = H(ux, uy), k = (ux * (tx - p.x) + uy * (ty - p.y)) / m / dd; if (k > .55) { const w = own ? .25 : .6; ux = ux * (1 - w) + (tx - p.x) / dd * m * w; uy = uy * (1 - w) + (ty - p.y) / dd * m * w; const n = m / (H(ux, uy) || 1); ux *= n; uy *= n; } } this.go(p, ux, uy); if ((this.inp.hold || {}).A && own && own.t !== t) { this.jockey(p, own, s); } continue; }
        const f = T.sl[p.i], L = D.LINE[f[0]], dep = T.style;
        if (!own && (p === first || b.target === p || p === second && first === this.ctl && t === this.human)) { if (!(b.off && b.off.includes(p) && first !== p)) { p.dx = p.ix; p.dy = p.iy; if (p.goT > this.t && b.target === p) { p.dx = p.goX; p.dy = p.goY; if (H(p.x - b.x, p.y - b.y) < 6) { p.dx = p.ix; p.dy = p.iy; } } continue; } }
        if (own && own.t !== t && (p === first || (press && p === second))) { this.jockey(p, own, s); continue; }
        // shape
        let ax = f[1] * 34 + clamp(bx, -46, 46) * .52 + (att ? 13 : -4) + dep * 4, ay = f[2] * (att ? 29 : 21) + b.y * (att ? .18 : .4);
        if (!att) { if (L === 'DEF') ax = clamp(ax, -44, Math.min(bx - 6, 8)); else ax = Math.min(ax, 26);
          const go = [-HL * s, 0]; let m = null, md = 11; for (const q of op) { if (q.gk || q === own) continue; const d = H(q.x * s - ax, q.y - ay); if (d < md && !(q.mk && q.mk !== p && q.mkT > this.t)) { md = d; m = q; } } if (m) { m.mk = p; m.mkT = this.t + .2; const k = L === 'DEF' ? .16 : .26; const w = bx < -32 ? .7 : L === 'DEF' ? .42 : .3; ax = ax * (1 - w) + (m.x + (go[0] - m.x) * k) * s * w; ay = ay * (1 - w) + (m.y + (go[1] - m.y) * k) * w; if (L === 'DEF' && bx > -20) ax = Math.max(ax, Math.min(bx - 16, -8)); } }
        else { if (L === 'ATT' || f[0] === 'AM' || (L === 'MID' && bx > 22)) { p.think -= DT; if (p.think < 0) { p.think = 1.4 + Math.random() * 2; p.run = Math.random() < .5 ? 1 : 0; p.ry = (Math.random() - .5) * 14; } if (p.run) { ax += 18; ay += p.ry - ay * .25; } if (bx > 26) { ax = Math.max(ax, L === 'ATT' ? 39 + (p.i % 3) * 3 : 27); if (Math.abs(b.y) > 14) ay = L === 'ATT' ? (p.i % 3 - 1) * 5.5 - Math.sign(b.y) * 1.5 : ay * .6; } } ax = Math.min(ax, line - .4); if (own && H(p.x - own.x, p.y - own.y) < 7) { ay += Math.sign(p.y - own.y || 1) * 5; } }
        p.dx = clamp(ax, -50, 50) * s; p.dy = clamp(ay, -32, 32); const far = H(p.dx - p.x, p.dy - p.y); p.sp = far > 9 ? 1 : far > 3 ? .72 : .42;
      }
    }
    go(p, x, y) { const m = Math.min(1, H(x, y)); p.dx = p.x + x / m * 6; p.dy = p.y + y / m * 6; p.sp = m > .82 ? 1 : .35 + m * .55; p.man = 1; }
    jockey(p, o, s) { const d = H(o.x - p.x, o.y - p.y), gx = -HL * s, k = d > 5 ? .22 : .08, lead = clamp(d * .09, 0, .6); if (p.t !== this.human && d < 4 && this.t % 1.6 < .35) { p.dx = p.x; p.dy = p.y; p.sp = .3; return; } p.dx = o.x + o.vx * lead + (gx - o.x) * k * .3; p.dy = o.y + o.vy * lead + (0 - o.y) * k * .3; if (d < 2.2) { p.dx = this.b.x + o.vx * .1; p.dy = this.b.y + o.vy * .1; } p.sp = 1; if (p.t !== this.human && d < 3 && d > 1.4 && p.cd <= 0 && Math.random() < .0022 * this.diff.tk && H(o.vx, o.vy) > 4) this.slide(p); }

    onBall(p, T) { // computer player with the ball
      const s = this.dir[p.t], b = this.b, X = this.gx(p.t), d = H(X - p.x, p.y); p.think -= DT; if (p.dribA === undefined) p.dribA = s > 0 ? 0 : PI;
      if (p.think <= 0 && p.nt <= 0) {
        p.think = (p.t === this.human ? .3 : this.diff.th) * (.7 + Math.random() * .6); const nr = this.near(p, 1 - p.t), prog = p.x * s, ang = Math.abs(Math.atan2(p.y, X - p.x * 1)), wide = Math.abs(p.y) > 16;
        const clear = this.openTo(p, X, clamp(p.y * .2, -2, 2)); let ps = d < 10 ? .85 : d < 15 ? .7 : d < 20 ? .5 : d < 26 ? .3 : d < 31 ? .09 : 0; if (Math.abs(p.y) > 9 && prog > 44) ps *= .2; if (clear < .5) ps *= .45; const er = p.t === this.human ? 1.1 : 1;
        if (Math.random() < ps) { const gk = this.teams[1 - p.t].ps[0], sd = gk.y > p.y * .1 ? -1 : 1; this.shot(p, sd * (1.5 + Math.random() * 1.8), .2 + Math.random() * 1.7, 19 + Math.random() * 7 + p.d.sho * .03, (Math.random() - .5) * .1, er); return; }
        const pe = (Math.random() + Math.random() - 1) * (1.12 - p.d.pas / 100) * .34 * (p.t === this.human ? 1 : this.diff.pe);
        if (wide && prog > 29 && Math.random() < .55) { const m = this.act(p.t).filter(q => q !== p && !q.gk && q.x * s > 30 && Math.abs(q.y) < 14); if (m.length) { const q = m[Math.floor(Math.random() * m.length)], tx = clamp(q.x + s * 2, -48, 48); this.loft(p, tx, q.y * .8, .5, pe, 'cross', -Math.sign(p.y) * s * .1); b.target = q; q.goX = tx; q.goY = q.y * .8; q.goT = this.t + 2; return; } }
        let best = null, bs = 0; for (const q of this.act(p.t)) { if (q === p) continue; const D2 = H(q.x - p.x, q.y - p.y); if (D2 < 5 || D2 > 38) continue; const gain = (q.x - p.x) * s, op = this.openTo(p, q.x, q.y), nq = this.near(q, 1 - p.t); if (op < 1.5 && D2 < 24) continue; let v = gain * (prog > -15 ? .034 : .02) + Math.min(op, 4) * .16 + Math.min(nq, 6) * .07 - Math.abs(D2 - 15) * .012 - (q.gk ? .8 : 0) + Math.random() * .25; if (q.x * s > 30 && Math.abs(q.y) < 15) v += .5; if (prog > 8 && gain < -6) v -= .35; if (v > bs) { bs = v; best = q; } }
        const need = nr < 2 ? .3 : nr < 3.5 ? .75 : 1.25; if (best && bs > need) { const D2 = H(best.x - p.x, best.y - p.y), lob = this.openTo(p, best.x, best.y) < 1.4 || D2 > 30; this.passTo(p, best, lob, best.run && !lob && best.x * s > p.x * s + 3 && Math.random() < .75 ? 8 : 0, pe); return; }
        if (prog < -36 && nr < 2.2) { this.loft(p, p.x + s * 40, p.y * 1.1, .7, pe * 3, 'clear'); b.target = null; return; }
        let ba = 0, bv = -99; for (let i = -4; i <= 4; i++) { const a = Math.atan2(-p.y * (prog > 25 ? .9 : .15), (X - p.x)) + i * .42, tx = p.x + Math.cos(a) * 5, ty = p.y + Math.sin(a) * 5; let m = 9; for (const q of this.teams[1 - p.t].ps) if (!q.out) m = Math.min(m, H(q.x + q.vx * .3 - tx, q.y + q.vy * .3 - ty)); let v = Math.min(m, 6) * .5 - Math.abs(i) * .28 - Math.abs(wrap(a - p.f)) * .25; if (Math.abs(ty) > 32.5 || Math.abs(tx) > 51) v -= 6; if (v > bv) { bv = v; ba = a; } } p.dribA = ba; if (nr < 2 && Math.random() < .06 && p.d.con > 65) { p.f = ba; this.skillAI(p, ba); }
      }
      p.dx = p.x + Math.cos(p.dribA) * 6; p.dy = p.y + Math.sin(p.dribA) * 6; p.sp = this.near(p, 1 - p.t) > 7 && p.x * s < 0 ? .72 : 1;
    }
    skillAI(p, a) { const I = this.inp; this.inp = { x: Math.cos(a), y: Math.sin(a) }; this.skill(p); this.inp = I; }

    keeper(p, T, att) {
      const b = this.b, s = this.dir[p.t], gx = -HL * s, own = b.own; p.sp = 1;
      if (own !== p) p.rel = null; else if (p.rel) { const r = p.rel; p.hold = 1; p.man = 1; p.dx = p.x + Math.cos(r.a) * 5; p.dy = p.y + Math.sin(r.a) * 5; p.sp = r.how === 'punt' ? .42 : .16; if ((Math.abs(p.x) < HL - 15.6 && Math.cos(r.a) * s > 0) || Math.abs(p.y) > 19.4) p.sp = .01;
        if ((r.t -= DT) <= 0) { const t = b.target, V = r.v; p.rel = null; p.hold = 0; p.hT = 0; b.z = r.how === 'punt' ? .5 : r.how === 'roll' ? .2 : 1.9; if (r.how === 'throw') V[2] -= 1.4; this.kick(p, ...V); b.target = t; if (r.how !== 'punt') { p.kick = 0; p.thr = this.t; p.thH = r.how; } } return; }
      if (own === p) { p.hold = p.hold || 1; p.hT = (p.hT || 0) + DT; p.dx = p.x; p.dy = p.y; p.sp = 0; if (p.t === this.human && p.hT < 6) { if (H(this.inp.x, this.inp.y) > .2) { this.go(p, this.inp.x, this.inp.y); p.sp *= .55; p.dx = clamp(p.dx, Math.min(-s * 51.6, -s * 36.8), Math.max(-s * 51.6, -s * 36.8)); p.dy = clamp(p.dy, -19.2, 19.2); } return; } p.f = s > 0 ? 0 : PI; // walk him about his box with the ball in his hands
      if (p.hT > 1.3) { p.hT = 0; const m = this.act(p.t).filter(q => q !== p && this.near(q, 1 - p.t) > 5 && H(q.x - p.x, q.y - p.y) < 34 && this.openTo(p, q.x, q.y) > 1.5); if (m.length && Math.random() < .7) this.passTo(p, D.pick(Math.random, m), false, 0, 0); else { this.loft(p, p.x + s * 52, (Math.random() - .5) * 34, .72, 0, 'clear'); b.target = null; } } return; } p.hT = 0;
      const mine = this.gkM && p.t === this.human && H(this.inp.x, this.inp.y) > .2, steer = () => { this.go(p, this.inp.x, this.inp.y); p.dx = clamp(p.dx, -52, 52); };
      // shot on its way?
      const vg = b.vx * -s; if (!own && vg > 6 && (!b.last || b.last !== p)) { const t = (p.x - b.x) / b.vx; if (t > 0 && t < 1.3) { const yc = b.y + b.vy * t * .96, zc = b.z + b.vz * t - .5 * g * t * t, tg = (gx - b.x) / b.vx, yg = b.y + b.vy * tg * .95; if (Math.abs(yg) < GW + 1.1) { const el = this.t - b.lastT, react = .43 - p.d.gk * .0025 + (b.shot && b.shot.pen ? .2 : 0); if (el < react) { p.sp = 0; if (mine) steer(); return; } const dy = yc - p.y; if (Math.abs(dy) > .75 && t < .75) { const need = (Math.abs(dy) - .35) / Math.max(t, .05), mx = 2.1 + p.d.gk * .034; let q = 1; if (b.shot && !b.shot.pen && b.shot.p.t !== p.t) { const S = b.shot; if (S.beat === undefined) S.beat = Math.random() < clamp(.62 - p.d.gk * .0062 + (S.p.d.sho - 60) * .004 + (Math.abs(yg) - 2) * .09 + (el < .5 ? .05 : 0), .03, .7); if (S.beat) q = .42; } // beaten: the better the shooter and the worse the keeper, the more often the dive falls short
          p.st = 'dive'; p.mine = 0; p.tm = Math.max(.75, t + .55); p.vx = 0; p.vy = Math.sign(dy) * Math.min(need, mx) * q; p.dz = clamp(zc + (q < 1 ? (zc > 1 ? -.9 : .9) : 0), .3, 2.1); p.dvT = t; p.f = s > 0 ? 0 : PI; this.say('dive'); return; } p.dx = p.x; p.dy = yc; p.sp = .2 + p.d.gk * .002; if (mine) steer(); return; } } }
      if (mine) return steer();
      const d = H(b.x - gx, b.y), inBox = Math.abs(b.x) > 36.5 && b.x * -s > 0 && Math.abs(b.y) < 19;
      if (!own && inBox && b.last !== p) { let m = 9; for (const q of this.teams[1 - p.t].ps) if (!q.out) m = Math.min(m, q.it); if (p.it < m - .05 || H(b.x - p.x, b.y - p.y) < 2.5) { p.dx = p.ix; p.dy = p.iy; return; } }
      if (own && own.t !== p.t && d < 17 && Math.abs(b.y) < 14) { let cover = 9; for (const q of this.teams[p.t].ps) if (!q.out && !q.gk && (q.x - own.x) * s < 0) cover = Math.min(cover, H(q.x - own.x, q.y - own.y)); if (cover > 3.2) { p.dx = b.x; p.dy = b.y; p.sp = .95; return; } }
      const out = own && own.t === p.t && d > 50 ? 12 : clamp(d * .15, .7, 5.5), a = Math.atan2(b.y, b.x - gx); p.dx = gx + Math.cos(a) * out; p.dy = clamp(Math.sin(a) * out, -3.2, 3.2); p.sp = H(p.dx - p.x, p.dy - p.y) > 2 ? 1 : .6;
    }

    // ---------- movement
    move(p) {
      if (p.st === 'slide') { p.vx *= .972; p.vy *= .972; } else if (p.st === 'dive') { p.vy *= p.tm < .5 ? .9 : .995; } else if (p.st !== 'run') { p.vx *= .9; p.vy *= .9; }
      else { const dx = p.dx - p.x, dy = p.dy - p.y, d = H(dx, dy), has = this.b.own === p; let v = p.sp ? this.vmax(p, has) * p.sp : 0; if (p.beat > this.t) v *= .3; if (!p.man) v = Math.min(v, d * 3.2); p.man = 0; const tx = d > .05 ? dx / d * v : 0, ty = d > .05 ? dy / d * v : 0, man = p === this.ctl && p.t === this.human, ac = (11 + p.d.acc * .13) * DT * (man ? (has ? 1.4 : 1.25) : 1), ex = tx - p.vx, ey = ty - p.vy, e = H(ex, ey), k = e > ac ? ac / e : 1; p.vx += ex * k; p.vy += ey * k; const sp = H(p.vx, p.vy); let want = sp > .8 ? Math.atan2(p.vy, p.vx) : Math.atan2(this.b.y - p.y, this.b.x - p.x); if (has && p.sp && d > .3) want = Math.atan2(dy, dx); else if (has && sp <= .8) want = p.f; if (!has && sp < 2.4 && !(this.ctl === p)) want = Math.atan2(this.b.y - p.y, this.b.x - p.x); p.f = wrap(p.f + clamp(wrap(want - p.f), man ? -15 * DT : -11 * DT, man ? 15 * DT : 11 * DT)); p.en = clamp(p.en - (sp > 5.5 ? .0105 : sp > 3 ? .003 : -.002) * DT * (1.5 - p.d.sta / 100) * (6 / this.mins), .15, 1); }
      p.x = clamp(p.x + p.vx * DT, -HL - 3, HL + 3); p.y = clamp(p.y + p.vy * DT, -HW - 2.5, HW + 2.5); const v = H(p.vx, p.vy); p.dph = v > .15 ? 2 * PI * v / (.85 + .36 * v) * DT : 0; p.ph += p.dph; p.pt = this.t;
    }
    separate() { const a = this.ps; for (let i = 0; i < a.length; i++) { const p = a[i]; if (p.out) continue; for (let j = i + 1; j < a.length; j++) { const q = a[j]; if (q.out) continue; const dx = q.x - p.x, dy = q.y - p.y, d = H(dx, dy); if (d < .62 && d > .001 && p.st === 'run' && q.st === 'run') { const k = (.62 - d) / d * .5, sp = p.d.str / (p.d.str + q.d.str); p.x -= dx * k * 2 * (1 - sp); p.y -= dy * k * 2 * (1 - sp); q.x += dx * k * 2 * sp; q.y += dy * k * 2 * sp; } } } }
    celebrate() { const b = this.b, c = this.gp; for (const p of this.ps) { if (p.out) continue; if (p === c) { const cx = this.gx(p.t) * .92, cy = 30 * (p.y >= 0 ? 1 : -1); p.dx = cx; p.dy = cy; p.sp = .85; p.cel = 1; } else if (p.t === this.gt && !p.gk) { p.dx = c.x - (p.i % 4 - 1.5); p.dy = c.y - (p.i % 3 - 1); p.sp = .8; } else { p.dx = p.x; p.dy = p.y; p.sp = 0; } this.move(p); } this.separate(); }
    coast() { for (const p of this.ps) { if (p.out) continue; p.dx = p.x; p.dy = p.y; p.sp = 0; this.move(p); } }

    // ---------- touching the ball
    contact() {
      const b = this.b, o = b.own;
      for (const p of this.ps) { // slides
        if (p.out || p.st !== 'slide' || p.hitT || p.tm < .35) continue; const db = H(b.x - p.x - Math.cos(p.f) * .6, b.y - p.y - Math.sin(p.f) * .6);
        if (db < 1 && b.z < .7 && !(o && o.hold)) { p.hitT = 1; const beh = o && Math.cos(wrap(p.f - o.f)) > .72; if (!o || o.t !== p.t) { if (o && beh && Math.random() < .5) { this.foul(p, o, .55); return; } this.st[p.t].tackles++; const a = p.f + (Math.random() - .5) * 1.4, v = 5 + Math.random() * 5; if (o) { o.nt = .7; if (Math.random() < .5) { o.st = 'fall'; o.tm = .9; } } b.own = null; b.last = p; b.lastT = this.t; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.vz = Math.random() * 2; b.target = null; b.off = null; b.shot = null; b.prev = null; this.pred.length = 0; this.say('tackle'); return; } }
        else for (const q of this.teams[1 - p.t].ps) if (!q.out && H(q.x - p.x - Math.cos(p.f) * .4, q.y - p.y - Math.sin(p.f) * .4) < .7 && q.st === 'run') { p.hitT = 1; if (q === o || Math.random() < .5) { this.foul(p, q, Math.cos(wrap(p.f - q.f)) > .6 ? .6 : .3); return; } }
      }
      if (b.own) { const o = b.own; if (o.hold) return; // standing tackles
        { const q = this.teams[1 - o.t].ps[0]; if (q.st === 'dive' && q.mine && !q.hitT && !q.out && Math.abs(q.x) > HL - 17 && Math.abs(q.y) < 20 && H(b.x - q.x, b.y - q.y) < 1.25) { q.hitT = 1; if (Math.random() < .72 + (q.d.gk - o.d.con) / 160) { this.take(q); q.hold = 1; this.st[q.t].saves++; this.say('save', { big: 1 }); return; } if (Math.random() < .3) { this.foul(q, o, .25); return; } } }
        for (const q of this.teams[1 - o.t].ps) { if (q.out || q.st !== 'run' || q.cd > 0) continue; const d = H(b.x - q.x, b.y - q.y); if (q.gk && d < 1.1 && Math.abs(q.x) > 36) { if (Math.random() < .5 + (q.d.gk - o.d.con) / 150) { this.take(q); this.st[q.t].saves++; this.say('save'); return; } q.cd = .7; continue; }
          if (d > .95) continue; const hum = q === this.ctl && q.t === this.human, lazy = q.t === this.human && !hum ? .75 : 1; q.cd = .42; let c = .19 + (q.d.tac - o.d.con) / 130 + (q.d.str - o.d.str) / 320; if (Math.abs(wrap(Math.atan2(q.y - o.y, q.x - o.x) - o.f)) > 2) c *= .4; c *= hum ? ((this.inp.hold || {}).A ? 1.15 : .75) * this.diff.hd : lazy * (q.t !== this.human ? this.diff.tk : 1); if (o.sk > .3) c *= .3; const r = Math.random();
          if (r < c) { this.st[q.t].tackles++; o.nt = .75; o.vx *= .4; o.vy *= .4; if (Math.random() < .62) this.take(q); else { b.own = null; b.last = q; b.lastT = this.t; b.vx = q.vx * .6 + (Math.random() - .5) * 6; b.vy = q.vy * .6 + (Math.random() - .5) * 6; b.vz = 0; b.target = null; b.off = null; this.pred.length = 0; } this.say('tackle'); return; }
          if (r > .985) { this.foul(q, o, .12); return; } }
        return; }
      let best = null, bd = 9; const sp = H(b.vx, b.vy, b.vz);
      for (const p of this.ps) { if (p.out || p.nt > 0 || p.st === 'slide' || p.st === 'fall') continue; if (p.wallT > this.t - 1.2 && b.z > 1.8) continue; if (b.z > 1.3 && (p.hj && p.hj.t > this.t + .02 || !p.gk && !(p.hj && p.hj.t > this.t - .1) && this.teams[p.t].ps.some(q => q !== p && !q.out && q.hj && q.hj.t > this.t - .06 && q.hj.t < this.t + .5))) continue; const d = H(b.x - p.x, b.y - p.y);
        if (p.gk && Math.abs(p.x) > HL - 17 && Math.abs(p.y) < 20) { let r = .85, zok = b.z < 2.65; if (p.st === 'dive') { const ry = p.y + Math.sign(p.vy) * .75; if (Math.abs(b.x - p.x) < .9 + sp * DT && Math.min(Math.abs(b.y - ry), Math.abs(b.y - p.y)) < .56 && Math.abs(b.z - p.dz) < 1.05) { this.saveIt(p, sp); return; } continue; } if (d < r + (sp > 14 ? .15 : 0) && zok) { if (b.shot && b.shot.p.t !== p.t) { this.saveIt(p, sp); return; } if (b.last && b.last.t === p.t && b.last !== p && b.z < 1 && sp < 16) { this.take(p); p.hold = 0; p.hold = 1; return; } this.take(p); p.hold = 1; return; } continue; }
        const reach = b.z < .9 ? .95 : b.z < (p.hj && Math.abs(p.hj.t - this.t) < .08 ? 2.5 : 2.05) + (p.d.h - 1) * 2 ? .85 : 0; if (d < reach && d < bd) { bd = d; best = p; } }
      if (!best) return; const p = best;
      if (b.off && p.t === b.last.t) { if (b.off.includes(p)) { this.st[p.t].off++; this.say('offside', { p }); this.restart('fk', 1 - p.t, p.x, p.y, 1.2, { ind: 1 }); return; } }
      const X = this.gx(p.t), s = this.dir[p.t], dg = H(X - p.x, p.y), hum = p.t === this.human && p === this.ctl;
      if (b.shot && b.shot.p.t !== p.t && sp > 15 && Math.random() < .8) { b.vx *= -.12; b.vy = b.vy * .4 + (Math.random() - .5) * 8; b.vz = Math.random() * 4; b.shot = null; b.last = p; b.lastT = this.t; b.off = null; b.target = null; p.nt = .5; this.pred.length = 0; this.say('block'); return; }
      if (b.z > .9) { // in the air
        const q = this.buf, inr = dg < 17 && p.x * s > 32; const back = hum && H(this.inp.x, this.inp.y) > .3 && this.inp.x * s < -.35 * H(this.inp.x, this.inp.y), want = hum ? q ? q.k : inr && !back ? 'B' : 'A' : inr && Math.random() < .8 ? 'B' : 'A'; // near goal, a header goes for goal unless you ask for something else
        if (b.z < 1.38 * p.d.h && !(p.hj && Math.abs(p.hj.t - this.t) < .3)) { if (hum) this.buf = null; if (want === 'B' && dg < 24) { b.own = p; this.shot(p, (Math.random() < .5 ? -1 : 1) * (1 + Math.random() * 2.2), .3 + Math.random() * 1.6, 19 + p.d.sho * .05, 0, 1.5); return; } this.take(p); p.chest = this.t; return; } // waist to chest: volley it, or bring it down
        const rv = this.act(1 - p.t).filter(q => H(q.x - p.x, q.y - p.y) < 1.4 && !q.gk && q.nt <= 0).sort((a, z) => Math.abs((a.hj ? a.hj.t : 0) - this.t) - Math.abs((z.hj ? z.hj.t : 0) - this.t))[0]; const me = rv && rv === this.ctl && rv.t === this.human; if (rv && Math.random() < .5 + (rv.d.str * rv.d.h - p.d.str * p.d.h) / 90 + (q ? me ? .22 : hum ? -.22 : 0 : 0)) { rv.nt = 0; p.nt = .5; if (me) this.buf = null; return this.header(rv, me && H(this.gx(rv.t) - rv.x, rv.y) < 24 && (q ? q.k === 'B' : H(this.gx(rv.t) - rv.x, rv.y) < 17), q); } if (hum) this.buf = null; return this.header(p, want === 'B' && dg < 24, hum ? q : null); } // going for it with a button wins more of the duels
      if (hum && this.buf && this.buf.k === 'B' && dg < 28 && sp > 3) { const q = this.buf; this.buf = null; b.own = p; this.humanKick(p, 'B', q.h); return; } // first-time shot
      if (!hum && b.last && b.last.t === p.t && dg < 13 && Math.abs(p.y) < 10 && Math.random() < .45) { b.own = p; this.shot(p, (Math.random() < .5 ? -1 : 1) * (1.2 + Math.random() * 2), .2 + Math.random() * 1.3, 20 + Math.random() * 5, 0, 1.25); return; }
      const rel = H(b.vx - p.vx, b.vy - p.vy), ok = 1.12 - Math.max(0, rel - 9) * (.07 - p.d.con * .0005) - (b.z > .4 ? .08 : 0); if (b.target === p ? Math.random() > Math.max(0, rel - 5) * (1.02 - p.d.con / 100) * .022 : Math.random() < ok) this.take(p); else { b.vx = b.vx * .25 + p.vx * .6; b.vy = b.vy * .25 + p.vy * .6; b.vz = 1; b.last = p; b.lastT = this.t; b.target = null; b.shot = null; p.nt = .25; b.off = null; this.pred.length = 0; }
    }
    take(p) { const b = this.b; this.gkM = p.t === this.human ? 0 : this.gkM; if (b.last && b.last.t === p.t && b.last !== p) { this.st[p.t].done++; b.prev = b.last; } else if (!b.last || b.last.t !== p.t) b.prev = null; b.own = p; b.last = p; b.lastT = this.t; b.target = null; b.off = null; b.shot = null; b.cu = 0; b.net = 0; p.hold = 0; p.rel = null; p.think = (b.shot0 ? .1 : .3) + Math.random() * .45; if (p.t === this.human) this.ctl = p; this.say('trap'); }
    header(p, shot, q) { const b = this.b, s = this.dir[p.t], I = this.inp, hum = p.t === this.human && p === this.ctl, im = H(I.x, I.y); if (!p.hj || Math.abs(p.hj.t - this.t) > .15) p.hj = { t: this.t, J: clamp(b.z - 1.7 * p.d.h, .06, .5), x: p.x, y: p.y, z: b.z }; if (shot) { const k = hum && im > .3 ? clamp(I.y * 4, -3.1, 3.1) : hum ? (this.teams[1 - p.t].ps[0].y > 0 ? -1 : 1) * 2.3 : (Math.random() < .5 ? -1 : 1) * (1 + Math.random() * 2.2); this.shot(p, k, hum && q ? .2 + q.h * 1.9 : .2 + Math.random() * 1.5, 13 + p.d.str * .05 + (hum && q ? q.h * 2.5 : 0), 0, hum ? 1.1 : 1.35); p.kick = 0; this.say('head'); return; }
      if (hum && im > .3) { const a = Math.atan2(I.y, I.x); let to = null, bs = .62; for (const o of this.act(p.t)) { const d = H(o.x - p.x, o.y - p.y); if (o === p || d < 2.5 || d > 24) continue; const w = Math.abs(wrap(Math.atan2(o.y - p.y, o.x - p.x) - a)) + d * .006; if (w < bs) { bs = w; to = o; } } // headed the way the stick points, to a team-mate if there is one there
        const tx = to ? to.x + to.vx * .5 : p.x + I.x / im * 13, ty = to ? to.y + to.vy * .5 : p.y + I.y / im * 13, d = H(tx - p.x, ty - p.y) || 1, v = clamp(d * .85, 6, 12) + (q ? q.h * 2 : 0); this.kick(p, (tx - p.x) / d * v, (ty - p.y) / d * v, to ? .6 : 2.4, 'head'); p.kick = 0; b.target = to; this.say('head'); return; }
      const m = this.act(p.t).filter(q => q !== p && !q.gk).map(q => [q, H(q.x - p.x, q.y - p.y), (q.x - p.x) * s]).filter(a => a[1] < 18 && a[1] > 3).sort((a, z) => (z[2] - z[1] * .3) - (a[2] - a[1] * .3))[0]; const tx = m ? m[0].x : p.x + s * 12, ty = m ? m[0].y : p.y + (Math.random() - .5) * 10, d = H(tx - p.x, ty - p.y) || 1, v = clamp(d * .85, 6, 12); this.kick(p, (tx - p.x) / d * v, (ty - p.y) / d * v, .4, 'head'); p.kick = 0; b.target = m ? m[0] : null; this.say('head'); }
    saveIt(p, sp) { const b = this.b, sh = b.shot; if (sh && sh.on && !sh.cnt) { sh.cnt = 1; this.st[sh.p.t].on++; this.st[p.t].saves++; } const c = .96 - Math.max(0, sp - 13) * (.062 - p.d.gk * .0003) - (p.st === 'dive' ? .14 : 0); this.say('save', { big: sp > 20 }); if (Math.random() < c) { this.take(p); p.hold = 1; p.vy *= .4; } else { const s = this.dir[p.t], side = Math.sign(b.y - p.y) || 1; b.vx = s * (1.5 + Math.random() * 6) * (Math.random() < .5 ? -1.6 : 1); b.vy = side * (4 + Math.random() * 6); b.vz = 1 + Math.random() * 4; b.last = p; b.lastT = this.t; b.shot = null; b.target = null; b.off = null; p.nt = .6; b.prev = null; this.pred.length = 0; } }
    foul(p, q, sev) { if (this.mode === 'free') return; this.st[p.t].fouls++; q.st = 'fall'; q.tm = 1.3; const s = this.dir[q.t], box = q.x * s > 36 && Math.abs(q.y) < 20.16, lastMan = q.x * s > 20 && this.act(p.t).filter(k => !k.gk && k !== p && k.x * s > q.x * s).length === 0; let card = null; const r = Math.random(); if (r < sev * (lastMan ? .4 : .04)) card = 'r'; else if (r < sev) card = 'y'; if (card === 'y') { p.yc++; if (p.yc > 1) card = 'r'; } this.say('foul', { p, q, card }); if (card) { this.cards.push([p.d.id, card, p.t]); this.st[p.t][card + 'c']++; if (card === 'r') { p.out = true; p.x = 0; p.y = -60; if (this.ctl === p) this.ctl = this.act(p.t).find(k => !k.gk); if (p.gk) { const T = this.teams[p.t], v = T.ps.filter(k => !k.out).pop(); v.out = true; v.x = 0; v.y = -60; p.out = false; p.d = { ...v.d, gk: 30 }; } } } box ? this.restart('pen', q.t, this.gx(q.t) - s * 11, 0, 1.8) : this.restart('fk', q.t, q.x, q.y, 1.6); }

    // ---------- lines, goals and restarts
    bounds() {
      const b = this.b; if (b.net) return; if (Math.abs(b.y) > HW + .11 && Math.abs(b.x) <= HL + .11) { if (this.mode !== 'match') return this.again(); const t = b.last ? 1 - b.last.t : 0; this.say('out'); return this.restart('throw', t, clamp(b.x, -51, 51), Math.sign(b.y) * HW, .75); }
      if (Math.abs(b.x) > HL + .11) { const s = Math.sign(b.x), at = this.dir[0] === s ? 0 : 1;
        if (Math.abs(b.y) < GW && b.z < GH) { b.net = s; if (b.shot && !b.shot.cnt) this.st[at].on++; return this.goal(at); }
        if (b.shot) this.say('miss', { d: Math.abs(b.y) < 7 && b.z < 5 ? 1 : 0, p: b.shot.p }); if (this.mode !== 'match') return this.again(); this.say('out'); const l = b.last ? b.last.t : at; if (l === at) this.restart('goalkick', 1 - at, s * (HL - 5.5), Math.sign(b.y) * 6, 1); else { this.st[at].corners++; this.restart('corner', at, s * HL, Math.sign(b.y) * HW, 1.1); } }
    }
    goal(t) { const b = this.b, l = b.shot && b.shot.p.t === t ? b.shot.p : b.last, og = l && l.t !== t && !(b.shot && b.shot.p.t === t); this.score[t]++; let p = l; if (og) { p = l; } this.gt = t; this.gp = og ? this.act(t)[9] || this.act(t)[1] : p; const as = !og && b.prev && b.prev.t === t && b.prev !== p ? b.prev : null, d = b.shot ? b.shot.d : 0; const G2 = { t, p: p.d, og, min: this.min(), as: as && as.d, d, wood: b.shot && b.shot.wood }; this.goals.push(G2); if (!og) p.gl++; if (t === this.human && !og) { this.longest = Math.max(this.longest, d); if (G2.wood) this.wood = 1; } this.say('goal', G2); if (this.mode !== 'match') return this.again(2.2); this.phase = 'goal'; this.ptm = 5.2; }
    min() { const m = Math.floor(this.clock / 60) + 1, e = this.half <= 2 ? this.half * 45 : 90 + (this.half - 2) * 15; return m > e ? e + '+' + (m - e) : '' + m; }
    restart(type, t, x, y, wait, ex) { this.phase = 'dead'; this.ptm = wait; this.set = { type, t, x, y, ...ex }; this.b.own = null; this.b.dr = null; this.gkM = 0; this.cT = null; this.ch = null; this.buf = null; this.b.off = null; }
    place() { // cut to the set piece
      const S = this.set, b = this.b, t = S.t, s = this.dir[t], T = this.teams[t]; Object.assign(b, { x: S.x, y: S.y, z: .11, vx: 0, vy: 0, vz: 0, cu: 0, own: null, last: null, prev: null, target: null, shot: null, off: null, net: 0, hit: null });
      for (const p of this.ps) { if (p.out) continue; p.st = 'run'; p.tm = 0; p.vx = p.vy = 0; p.hold = 0; p.cel = 0; p.nt = 0; p.cd = 0; p.goT = 0; const f = this.teams[p.t].sl[p.i], sd = this.dir[p.t], at = p.t === t, bx = S.x * sd, L = D.LINE[f[0]];
        let x = f[1] * 34 + bx * .52 + (at ? 7 : -5), y = f[2] * 26 + S.y * .2;
        if (S.type === 'kickoff') { x = Math.min(-1.5, f[1] * 25 - 13); y = f[2] * 26; if (!at && H(x, y) < 10) x = -10; }
        if (S.type === 'corner') { if (at) { if (L === 'ATT' || L === 'MID' || p.i === 2 || p.i === 3) { x = 38 + (p.i * 37 % 9); y = -8 + (p.i * 53 % 17); } else { x = 4 + p.i; y = f[2] * 18; } } else if (L !== 'ATT') { x = -(40 + (p.i * 31 % 9)); y = -7 + (p.i * 47 % 15); } else x = -14; }
        if (S.type === 'goalkick') { x = at ? f[1] * 34 + 4 : f[1] * 26 + 6; }
        if (S.type === 'pen') { x = at ? 32 - (p.i * 7 % 6) : -(32 - (p.i * 5 % 6)); y = -16 + p.i * 3; }
        if (S.type === 'fk' && bx > 14 && at && L !== 'DEF') { x = Math.min(47, 34 + (p.i * 37 % 9)); y = -9 + (p.i * 53 % 19); }
        if (S.type === 'fk' && bx < -14 && !at && L !== 'ATT') { x = -(36 + (p.i * 31 % 9)); y = -8 + (p.i * 47 % 17); }
        p.x = clamp(x, -50, 50) * sd; p.y = clamp(y, -32, 32); if (p.gk) { p.x = -HL * sd + sd * (S.type === 'pen' && !at ? .2 : 2.5); p.y = S.type === 'pen' ? 0 : clamp(S.y * .06, -2, 2); }
        p.f = Math.atan2(S.y - p.y, S.x - p.x); }
      // attackers stay onside at a free kick
      if (S.type === 'fk') { const ln = this.act(1 - t).map(q => q.x * s).sort((a, z) => z - a)[1]; for (const p of this.act(t)) if (p.x * s > Math.max(ln, S.x * s)) p.x = (Math.max(ln, S.x * s) - .6) * s; }
      let k; const A = this.act(t); if (S.type === 'goalkick') k = T.ps[0]; else if (S.type === 'kickoff') k = A[A.length - 1]; else if (S.type === 'pen' || S.type === 'fk') k = S.k || A.filter(p => !p.gk).sort((a, z) => (S.type === 'pen' ? z.d.sho - a.d.sho : z.d.sho + z.d.pas - a.d.sho - a.d.pas))[S.n || 0] || A[1]; else if (S.type === 'corner') k = A.filter(p => !p.gk).sort((a, z) => z.d.pas - a.d.pas)[0]; else k = A.filter(p => !p.gk).sort((a, z) => H(a.x - S.x, a.y - S.y) - H(z.x - S.x, z.y - S.y))[0];
      S.k = k; const X = this.gx(t); S.a = S.type === 'throw' ? Math.atan2(-S.y, s * 14) : S.type === 'corner' ? Math.atan2(-S.y, X - s * 9 - S.x) : S.type === 'kickoff' ? (s > 0 ? PI : 0) : Math.atan2((S.type === 'fk' ? 0 : 0) - S.y, X - S.x);
      if (S.type === 'goalkick') S.a = s > 0 ? 0 : PI; const back = S.type === 'pen' ? 2.6 : S.type === 'throw' ? .3 : S.type === 'fk' ? 1.6 : S.type === 'goalkick' ? 2.6 : .7; k.x = S.x - Math.cos(S.a) * back; k.y = S.y - Math.sin(S.a) * back; k.f = S.a; S.a0 = S.a; S.aim = 0; S.tm = 0;
      const min = S.type === 'throw' ? 3 : 9.15; for (const p of this.act(1 - t)) { if (S.type === 'pen' && p.gk) continue; const d = H(p.x - S.x, p.y - S.y); if (d < min) { const a = Math.atan2(p.y - S.y, p.x - S.x) || PI; p.x = S.x + Math.cos(a) * min; p.y = clamp(S.y + Math.sin(a) * min, -33, 33); } }
      if (S.type === 'fk' && H(X - S.x, S.y) < 30 && !S.ind) { const w = this.act(1 - t).filter(p => !p.gk).sort((a, z) => H(a.x - S.x, a.y - S.y) - H(z.x - S.x, z.y - S.y)).slice(0, 4), a = Math.atan2(-Math.sign(S.y || 1) * -1.6 - S.y, X - S.x); w.forEach((p, i) => { const o = (i - 1.5) * .62; p.x = S.x + Math.cos(a) * 9.2 - Math.sin(a) * o; p.y = S.y + Math.sin(a) * 9.2 + Math.cos(a) * o; p.f = a + PI; p.wall = 1; }); }
      if (S.type === 'kickoff') { const m = A[A.length - 2]; m.x = S.x - s * 6; m.y = -5; S.mate = m; }
      if (t === this.human) this.ctl = k; else if (this.human >= 0) this.ctl = this.act(this.human).filter(p => !p.gk).sort((a, z) => H(a.x - b.x, a.y - b.y) - H(z.x - b.x, z.y - b.y))[0]; this.predict(); this.phase = 'set'; this.say('set', { type: S.type, t });
    }
    setStep() {
      const S = this.set, k = S.k, b = this.b, I = this.inp, hum = S.t === this.human, s = this.dir[S.t], X = this.gx(S.t); S.tm += DT; b.x = S.x; b.y = S.y; b.z = S.type === 'throw' ? 2.1 : .11; b.vx = b.vy = b.vz = 0;
      for (const p of this.ps) { if (p.out || p === k) continue; p.dx = p.x; p.dy = p.y; p.sp = 0; if (!p.gk && (S.type === 'corner' || S.type === 'fk') && !p.wall) { p.dx = p.x + Math.cos(this.t * 1.3 + p.i) * .8; p.dy = p.y + Math.sin(this.t * 1.7 + p.i * 2) * .8; p.sp = .3; } if (p.gk && p.t === this.human && S.type === 'pen' && S.t !== this.human && Math.abs(I.y) > .2) { p.dy = clamp(p.y + I.y * 2, -.7, .7); p.sp = .3; } this.move(p); } k.vx = k.vy = 0; // facing a penalty: shuffle along the line, then dive the way the stick points
     
      if (S.type === 'pen' && hum && H(I.x, I.y) > .25) { const w = clamp(I.y * 1.15, -1.05, 1.05), q = 6.5 * DT; S.aim = (S.aim || 0) + clamp(w - (S.aim || 0), -q, q); } // the shot goes where the stick points, right up to the strike
      if (S.run) { const q = S.type === 'goalkick' ? Math.min(1, DT / S.run) : .13; S.run -= DT; k.x += (S.x - Math.cos(S.a) * .5 - k.x) * q; k.y += (S.y - Math.sin(S.a) * .5 - k.y) * q; k.vx = Math.cos(S.a) * 4; k.vy = Math.sin(S.a) * 4; if (S.run <= 0) { S.run = 0; this.takeSet(S.c, S.h); } return; }
      const fire = (c, h) => { S.c = c; S.h = h; S.run = S.type === 'pen' ? .5 : S.type === 'fk' || S.type === 'corner' ? .28 : S.type === 'goalkick' ? .55 : .02; this.ch = null; };
      if (!hum) { if (S.tm > (S.type === 'pen' ? 1.7 : S.type === 'throw' || S.type === 'goalkick' ? .7 : 1.1)) { const d = H(X - S.x, S.y); S.aim = (Math.random() < .5 ? -1 : 1) * (.55 + Math.random() * .4); fire(S.type === 'pen' || (S.type === 'fk' && d < 29 && !S.ind) ? 'B' : S.type === 'corner' || S.type === 'goalkick' || (S.type === 'fk' && S.x * s > 12) ? 'C' : 'A', .4 + Math.random() * .3); } return; }
      const m = H(I.x, I.y); if (S.type === 'pen' || (S.type === 'fk' && H(X - S.x, S.y) < 32)) { S.aim = clamp((S.aim || 0) + (m > .2 && S.type === 'fk' ? I.y * 1.1 * DT : 0), -1.25, 1.25); if (S.type === 'fk') { S.a = Math.atan2(S.aim * 4 - S.y, X - S.x); if (m > .5 && I.x * s < -.55) S.a = Math.atan2(I.y, I.x); } } else if (m > .3) { let a = Math.atan2(I.y, I.x); if (S.type === 'throw' && Math.sin(a) * S.y > 0) a = Math.cos(a) > 0 ? -.1 * Math.sign(S.y) : PI + .1 * Math.sign(S.y); S.a = wrap(S.a + clamp(wrap(a - S.a), -4 * DT, 4 * DT)); }
      k.f = S.a; if (S.type !== 'pen') { const bk = S.type === 'throw' ? .3 : S.type === 'fk' ? 1.6 : S.type === 'goalkick' ? 2.6 : .7; k.x = S.x - Math.cos(S.a) * bk; k.y = S.y - Math.sin(S.a) * bk; }
      const dn = I.dn || {}, up = I.up || {}; if (S.tm > .15) for (const c of 'ABC') if (dn[c]) this.ch = { k: c, t: 0 }; if (this.ch) { this.ch.t += DT; if (up[this.ch.k] || !(I.hold || {})[this.ch.k] ) fire(this.ch.k, this.power(this.ch.t)); } else if (S.type === 'kickoff' && S.tm > .5 && m > .7) fire('A', .1);
    }
    takeSet(c, h) {
      const S = this.set, k = S.k, b = this.b, s = this.dir[S.t], X = this.gx(S.t), hum = S.t === this.human, I = this.inp, d = H(X - S.x, S.y); this.phase = 'play'; for (const p of this.ps) { if (p.wall) p.wallT = this.t; p.wall = 0; } b.last = k; b.own = null; const pe = (Math.random() - .5) * (1.05 - k.d.pas / 100) * .1;
      const done = () => { this.b.off = null; if (S.type === 'fk') this.flagOff(k); this.set = null; if (S.so) this.soT = this.t; };
      if (S.type === 'kickoff') { this.passTo(k, S.mate, false, 0, 0); return done(); }
      if (S.type === 'pen') { const e = hum ? .2 : .3; this.shot(k, clamp(S.aim * 2.75, -3.4, 3.4), .3 + h * 1.5 + (h > .85 ? (h - .85) * 9 : 0), 20 + h * 7, 0, e); const gk = this.teams[1 - S.t].ps[0], hg = 1 - S.t === this.human; let dy = hg ? (H(I.x, I.y) > .25 ? Math.sign(I.y) : 0) : Math.random() < .2 + gk.d.gk * .0014 ? Math.sign(b.shot.y) : Math.random() < .25 ? 0 : -Math.sign(b.shot.y); if (dy) { gk.st = 'dive'; gk.tm = 1.1; gk.vx = 0; gk.vy = dy * (2.9 + gk.d.gk * .031) * (.8 + Math.random() * .3); gk.dz = .3 + Math.random() * 1.3; gk.f = -s > 0 ? 0 : PI; if (hg && dy === Math.sign(b.shot.y - gk.y)) { const T = 11 / Math.abs(b.vx), r = Math.random; gk.vy = dy * Math.min(Math.max(.6, Math.abs(b.shot.y - gk.y) - .4) / T * (r() < .3 ? .1 : .88 + r() * .22), 3.4 + gk.d.gk * .034); gk.dz = clamp(b.shot.z + (r() + r() - 1) * (1.5 - gk.d.gk * .006), .3, 2.1); } this.say('dive'); } else if (hg) b.shot.pen = 1; // your guess: the right side gives him a real chance, standing still very little
        return done(); }
      if (S.type === 'throw') { let q = null, bs = -99; for (const p of this.act(S.t)) { if (p === k) continue; const D2 = H(p.x - S.x, p.y - S.y); if (D2 > 26 || D2 < 2) continue; const da = Math.abs(wrap(Math.atan2(p.y - S.y, p.x - S.x) - S.a)), v = -da * (hum ? 3 : .6) - D2 * .05 + Math.min(this.near(p, 1 - S.t), 5) * .3; if (v > bs) { bs = v; q = p; } } const tx = q ? q.x : S.x + Math.cos(S.a) * 10, ty = q ? q.y : S.y + Math.sin(S.a) * 10, D2 = Math.min(24, H(tx - S.x, ty - S.y)), a = Math.atan2(ty - S.y, tx - S.x), v = Math.sqrt(g * (D2 + .5)) * .84; b.z = 2; this.kick(k, Math.cos(a) * v * .8, Math.sin(a) * v * .8, v * .42, 'throw'); b.target = q; k.kick = 0; k.thr = this.t; k.y = clamp(k.y, -HW, HW); return done(); }
      if (S.type === 'corner' && c !== 'A') { const tx = X - s * (hum ? 5 + (1 - h) * 9 : 5 + Math.random() * 7), ty = hum ? Math.sign(S.y) * (6 - h * 13) + I.y * 3 : (Math.random() - .5) * 11, q = this.act(S.t).filter(p => p !== k && !p.gk).sort((a, z) => H(a.x - tx, a.y - ty) - H(z.x - tx, z.y - ty))[0]; this.loft(k, tx, ty, .56, pe, 'cross', -Math.sign(S.y) * s * .13); b.target = q; q.goX = tx; q.goY = ty; q.goT = this.t + 2.4; return done(); }
      if (S.type === 'fk' && c === 'B' && d < 36) { const cu = clamp(-(hum ? I.y : S.aim) * .22, -.22, .22); this.shot(k, clamp(S.aim * 3.4, -4.2, 4.2), 1.2 + h * 1.5 + (h > .8 ? (h - .8) * 9 : 0), 24 + h * 8, cu, .6); if (d > 14 && d < 30) { const t1 = 9.2 / H(b.vx, b.vy); b.vz = Math.max(b.vz, (1.95 + h * .3 + g * t1 * t1 / 2) / t1); } return done(); }
      if (S.type === 'goalkick' && c !== 'A') { this.loft(k, S.x + Math.cos(S.a) * (32 + h * 30), S.y + Math.sin(S.a) * (32 + h * 30) + (hum ? 0 : (Math.random() - .5) * 26), .68, pe, 'clear'); b.target = null; return done(); }
      const sv = this.inp; this.inp = { x: Math.cos(S.a), y: Math.sin(S.a) }; const sf = k.f; k.f = S.a; if (hum) this.humanKick(k, c, h); else { let q = null, bs = -99; for (const p of this.act(S.t)) { if (p === k || p.gk) continue; const D2 = H(p.x - S.x, p.y - S.y), v = Math.min(this.openTo(k, p.x, p.y), 4) - Math.abs(D2 - (c === 'C' ? 26 : 13)) * .12; if (v > bs) { bs = v; q = p; } } this.passTo(k, q, c === 'C', 0, pe); } this.inp = sv; done();
    }

    // ---------- penalties and training
    startPens() { this.shoot = { n: 0, r: [[], []] }; this.half = 5; this.nextPen(); }
    nextPen() { const Q = this.shoot, t = Q.n % 2; this.dir = t ? [-1, 1] : [1, -1]; this.phase = 'dead'; this.ptm = .3; this.mode = 'pens'; this.set = { type: 'pen', t, x: this.gx(t) - this.dir[t] * 11, y: 0, n: Math.floor(Q.n / 2) % 8, so: 1 }; }
    again(w) { // training and shoot-outs start the next kick
      if (this.mode === 'pens') { const Q = this.shoot, t = Q.n % 2; if (Q.busy) return; Q.busy = 1; const ok = this.b.net ? 1 : 0; if (ok) this.score[t]--, this.goals.pop(); Q.r[t].push(ok); this.say('pen', { t, ok }); Q.n++; this.phase = 'wait'; this.phase = 'dead'; const sc = Q.r.map(a => a.reduce((x, y) => x + y, 0)), L = [5 - Q.r[0].length, 5 - Q.r[1].length], over = Q.n <= 10 ? sc[0] > sc[1] + Math.max(0, L[1]) || sc[1] > sc[0] + Math.max(0, L[0]) : Q.n % 2 === 0 && sc[0] !== sc[1]; if (over) { this.pen = sc; this.ptm = 99; this.phase = 'end'; this.endT = this.t + 2; return; } this.set = { type: 'pen', t: Q.n % 2 }; this.soNext = this.t + 1.8; this.phase = 'wait'; return; }
      if (this.phase !== 'play') return; this.phase = 'wait'; this.soNext = this.t + (w || .9); }
    training() { const m = this.mode; this.dir = [1, -1]; this.human = 0; if (m === 'free') { this.teams[1].ps.forEach((p, i) => { if (i) p.out = true, p.x = 0, p.y = -60; }); this.teams[0].ps.forEach((p, i) => { if (i < 7) p.out = true, p.x = 0, p.y = -60; }); this.phase = 'play'; this.freeStart(); return; } this.trSet(); }
    freeStart() { this.b.net = 0; this.teams[0].ps.slice(7).forEach((p, i) => { p.x = 14 + i * 4; p.y = [-12, 0, 10, 20][i]; p.f = 0; }); const k = this.teams[1].ps[0]; k.x = 50; k.y = 0; this.b.shot = null; this.b.off = null; this.take(this.teams[0].ps[8]); this.b.x = this.b.own.x; this.b.y = this.b.own.y; this.phase = 'play'; }
    trSet() { const m = this.mode, r = Math.random; if (m === 'free') return this.freeStart(); const S = m === 'pen' ? ['pen', 41.5, 0] : m === 'corner' ? ['corner', 52.5, r() < .5 ? -34 : 34] : ['fk', 28 + r() * 7, (r() - .5) * 30]; this.b.net = 0; this.restart(S[0], 0, S[1], S[2], .05); }
    tickWait() { // called every step by update()
      if (this.phase === 'wait') { this.ballStep(); this.coast(); if (this.t > this.soNext) { if (this.mode === 'pens') { this.shoot.busy = 0; this.nextPen(); } else this.trSet(); } this.t += 0; }
      else if (this.phase === 'end') { this.coast(); if (this.t > this.endT) this.finish(); }
      else if (this.phase === 'play' && this.mode !== 'match' && this.mode !== 'free') { const b = this.b; if (this.mode === 'pens') { if ((b.own || this.t - (this.soT || 0) > 2.6 || (b.last && b.last.gk))) this.again(); } else if ((b.own && b.own.t === 1) || (this.mode === 'pen' && b.last && b.last.t === 1)) this.again(1); }
      else if (this.phase === 'play' && this.mode === 'free') { const b = this.b; if (b.own && b.own.t === 1) this.again(.8); }
    }
    update(inp) { this.step(inp); this.tickWait(); }
  }
  G.Match = Match; G.PITCH = { HL, HW, GW, GH };
})(typeof window === 'undefined' ? globalThis : window);
