// Season rules: leagues, cups, coins, transfers, training, objectives and feats. No drawing here.
(function (G) {
  const D = G.D, { rng, clamp } = D, R = Math.random, KEY = 'touchline-soccer';
  const TRAIN = { // type: [name, stats]
    fitness: ['Fitness', ['spe', 'acc', 'sta', 'str']], ball: ['Ball Skills', ['con', 'sho']], dist: ['Distribution', ['pas', 'con']],
    defend: ['Defending', ['tac', 'str']], keeper: ['Goalkeeping', ['gk', 'acc']], all: ['All Round', ['spe', 'acc', 'sta', 'con', 'str', 'tac', 'pas', 'sho', 'gk']] };
  const FEATS = [['first', 'First Signing', 'Sign your first player', 10, s => s.signed >= 1], ['free', 'On a Budget', 'Sign a player on a free transfer', 5, s => s.free >= 1], ['rec', 'Record Breaker', 'Buy a player worth over 600 coins', 25, s => s.maxBuy >= 600], ['s5', 'Squad Builder', 'Sign 5 players', 25, s => s.signed >= 5], ['s20', 'Revolving Door', 'Sign 20 players', 100, s => s.signed >= 20],
    ['g1', 'Off the Mark', 'Score your first goal', 5, s => s.gf >= 1], ['g10', 'Ten and Counting', 'Score 10 goals', 10, s => s.gf >= 10], ['g50', 'Natural Finisher', 'Score 50 goals', 20, s => s.gf >= 50], ['g100', 'Century of Goals', 'Score 100 goals', 50, s => s.gf >= 100], ['g500', 'Five Hundred', 'Score 500 goals', 100, s => s.gf >= 500],
    ['w1', 'Victory', 'Win your first match', 5, s => s.w >= 1], ['w10', 'Winning Team', 'Win 10 matches', 10, s => s.w >= 10], ['w50', 'Top Form', 'Win 50 matches', 50, s => s.w >= 50], ['d10', 'Draw Specialist', 'Draw 10 matches', 10, s => s.d >= 10], ['w100', 'Hundred Club', 'Win 100 matches', 100, s => s.w >= 100],
    ['long', 'Long Ranger', 'Score from over 30 metres', 15, s => s.longest >= 30], ['hat', 'Hat-trick Hero', 'Score 3 with one player in a match', 15, s => s.hat >= 3], ['fire', 'On Fire', 'Score 5 with one player in a match', 30, s => s.hat >= 5], ['wood', 'Woodwork Winner', 'Score off the post or bar', 15, s => s.wood >= 1], ['gkg', 'Keeper on the Sheet', 'Score with your goalkeeper', 50, s => s.gkg >= 1],
    ['d3', 'Division 3 Champions', 'Finish top of Division 3', 20, s => s.champ[3] > 0], ['d2', 'Division 2 Champions', 'Finish top of Division 2', 30, s => s.champ[2] > 0], ['d1', 'Division 1 Champions', 'Finish top of Division 1', 40, s => s.champ[1] > 0], ['d0', 'Elite Champions', 'Finish top of the Elite Division', 50, s => s.champ[0] > 0], ['cup', 'Cup Winner', 'Win the Global Challenge Cup', 50, s => s.cups >= 1], ['intl', 'World Beaters', 'Win the International Cup', 80, s => s.intl >= 1], ['star', 'Among the Stars', 'Win the All-Star Cup', 100, s => s.star >= 1], ['dev', 'Final Boss', 'Beat Touchline United', 150, s => s.dev >= 1],
    ['dbl', 'The Double', 'Win your league and the Global Challenge Cup in one season', 50, s => s.dbl >= 1], ['inv', 'Invincible', 'Finish a league season undefeated', 50, s => s.inv >= 1], ['gd', 'Scoring for Fun', 'Finish a season with +50 goal difference', 25, s => s.gd50 >= 1], ['clean', 'Well Behaved', 'Play a season without a red card', 25, s => s.nored >= 1], ['obj', 'Meet Your Targets', 'Meet every objective in a season', 30, s => s.allobj >= 1],
    ['up1', 'Home Sweet Home', 'Buy a stadium upgrade', 10, s => s.stad >= 1], ['up9', 'Stadium Lover', 'Own the biggest stadium', 100, s => s.stad >= 5], ['t1', 'Personal Trainer', 'Spend 250 coins on training', 20, s => s.trained >= 250], ['t2', 'Legendary Trainer', 'Spend 1,000 coins on training', 60, s => s.trained >= 1000], ['c1', 'Moving Up', 'Earn 1,000 coins', 25, s => s.earned >= 1000], ['c2', 'Rolling in It', 'Earn 5,000 coins', 100, s => s.earned >= 5000], ['ovr', 'Ultimate Team', 'Reach a team rating of 80', 100, s => s.best >= 80]];

  let S = null, onSave = null;
  const save = () => { if (!S) return; S.t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} onSave && onSave(S); };
  const load = () => { try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; } return S; };
  const adopt = s => { S = s; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const wipe = () => { S = null; try { localStorage.removeItem(KEY); } catch (e) {} };
  const setOvr = p => (p.o = D.ovr(p), p);

  function create(o) { // name, short, kit, away, badge, captain
    S = { v: 1, t: Date.now(), club: { n: o.n, s: o.s, kit: o.kit, away: o.away, badge: o.badge }, coins: 100, stad: 0, squad: [], form: '4-4-2', xi: [], cap: 0, season: 0, div: 3, divs: { 0: [], 1: [], 2: [], 3: [] }, taken: {}, nid: 90000, fans: 50, feats: {}, news: [], honours: [],
      st: { signed: 0, free: 0, maxBuy: 0, gf: 0, ga: 0, w: 0, d: 0, l: 0, longest: 0, hat: 0, wood: 0, gkg: 0, champ: [0, 0, 0, 0], cups: 0, intl: 0, star: 0, dev: 0, dbl: 0, inv: 0, gd50: 0, nored: 0, allobj: 0, stad: 0, trained: 0, earned: 0, spent: 0, best: 0 }, quali: 0 };
    S.db = o.db ? D.cur || D.real : 0; D.use(S.db); D.TEAMS.forEach(t => { if (t.d >= 0) S.divs[t.d].push(t.id); });
    const r = rng(Date.now() & 0xffffff);
    ['GK', 'LB', 'CB', 'CB', 'RB', 'LM', 'CM', 'CM', 'RM', 'ST', 'ST', 'GK', 'CB', 'LB', 'DM', 'AM', 'ST'].forEach((pos, i) => { let p = D.makePlayer(r, S.nid++, pos, i > 10 ? 47 : 52); if (D.frees) { const lo = i > 10 ? 43 : 48, l = D.frees.filter(x => x.pos === pos && x.o >= lo && x.o <= lo + 7 && !S.taken[x.id]); if (l.length) { p = Object.assign({}, D.pick(r, l)); S.taken[p.id] = 1; } } p.num = [1, 3, 5, 6, 2, 11, 8, 4, 7, 10, 9, 13, 12, 14, 15, 16, 17][i]; S.squad.push(p); });
    S.taken[o.captain.id] = 1; if (o.captain.pid) S.taken['p' + o.captain.pid] = 1; const c = Object.assign({}, o.captain, { num: 18, id: S.nid++ }); S.squad.push(c); S.cap = c.id; auto(); newSeason(); save(); return S;
  }
  const captains = () => { const r = rng(Date.now() & 0xffffff); if (D.frees) { const all = D.TEAMS.filter(t => t.k === 'club').flatMap(t => D.squad(t.id)); return [['CB', 68], ['CM', 68], ['ST', 67]].map(a => D.pick(r, all.filter(p => p.pos === a[0] && Math.abs(p.o - a[1] - 1) < 2))); } return [['CB', 68], ['CM', 68], ['ST', 67]].map((a, i) => D.makePlayer(r, 89000 + i, a[0], a[1])); };

  const get = id => S.squad.find(p => p.id === id);
  function auto() { // best eleven for the formation
    const left = S.squad.filter(p => !p.susp); S.xi = Array(11).fill(0); const slots = D.F[S.form].map((f, i) => i);
    while (slots.length && left.length) { let b = -1, bi, bp; for (const i of slots) for (const p of left) { const v = D.fit(p, D.F[S.form][i][0]) * p.o + (D.F[S.form][i][0] === 'GK' ? 50 * (p.pos === 'GK') : 0); if (v > b) { b = v; bi = i; bp = p; } } S.xi[bi] = bp.id; slots.splice(slots.indexOf(bi), 1); left.splice(left.indexOf(bp), 1); }
  }
  const rating = () => { let s = 0; S.xi.forEach((id, i) => { const p = get(id); s += p ? p.o * D.fit(p, D.F[S.form][i][0]) : 40; }); return Math.round(s / 11); };
  const bench = () => S.squad.filter(p => !S.xi.includes(p.id));

  // ---- calendar
  const LG = 15, CUPW = [2, 5, 8, 11];
  function newSeason() {
    S.season++; S.wk = 0; S.trainWk = 0; const d = S.div; while (S.divs[d].length > 15) S.divs[d].pop();
    const ids = [0, ...S.divs[d]]; S.table = {}; for (const i of ids) S.table[i] = { p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pt: 0 };
    const a = ids.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    S.fix = []; for (let r = 0; r < LG; r++) { const m = []; for (let i = 0; i < 8; i++) { const x = a[i], y = a[15 - i]; m.push((r + i) % 2 ? [x, y] : [y, x]); } S.fix.push(m); a.splice(1, 0, a.pop()); }
    // balance home games for the player: alternate
    S.fix.forEach((m, r) => m.forEach(g => { if ((g[0] === 0) !== (r % 2 === 0) && (g[0] === 0 || g[1] === 0)) g.reverse(); }));
    const pool = D.TEAMS.filter(t => t.d >= 0).map(t => t.id).sort(() => R() - .5).slice(0, 15);
    S.cups = [{ k: 'cup', n: 'Global Challenge Cup', ts: [0, ...pool], rd: 0, out: false, res: [], prize: 60 }];
    if (S.quali >= 1) S.cups.push({ k: 'intl', n: 'International Cup', ts: [0, ...(D.frees ? D.TEAMS.filter(t => t.k === 'nat').slice(0, 24) : D.TEAMS.filter(t => t.r >= 71 && t.d >= 0)).map(t => t.id).sort(() => R() - .5).slice(0, 15)], rd: 0, out: false, res: [], prize: 150 });
    if (S.quali >= 2) S.cups.push({ k: 'star', n: 'All-Star Cup', ts: [0, ...D.STARS, ...D.TEAMS.filter(t => t.r >= 80 && t.d >= 0).map(t => t.id).sort(() => R() - .5).slice(0, 5)], rd: 0, out: false, res: [], prize: 250 });
    S.cups.forEach(c => { const me = c.ts.shift(); c.ts.sort(() => R() - .5); c.ts.splice(Math.floor(R() * (c.ts.length + 1)), 0, me); });
    S.cal = []; for (let w = 0; w < LG; w++) { S.cal.push(['L', w]); if (CUPW.includes(w)) S.cal.push(['C', 0]); if (S.cups[1] && CUPW.includes(w - 1)) S.cal.push(['C', 1]); if (S.cups[2] && [6, 10, 13].includes(w)) S.cal.push(['C', 2]); }
    if (S.quali >= 3) S.cal.push(['F']);
    S.scor = {}; S.cards = {}; S.squad.forEach(p => { p.g = 0; p.as = 0; p.y = 0; p.rc = 0; p.ap = 0; p.susp = 0; p.fit = 1; p.age++ > 60; });
    const rk = [[8, 5], [6, 3], [5, 2], [4, 1]][3 - d]; // objectives
    S.obj = [{ k: 'win', v: 5 + Math.floor(R() * 2), c: 15 }, R() < .5 ? { k: 'goals', v: 20 + Math.floor(R() * 8), c: 20 } : { k: 'conc', v: 18, c: 20 }, R() < .5 ? { k: 'pos', v: rk[1] + 1, c: 40 } : { k: 'cupr', v: 2, c: 40 }];
    S.reds = 0; S.sum = null;
  }
  const objText = o => ({ win: `Win at least ${o.v} league games`, goals: `Score at least ${o.v} league goals`, conc: `Concede no more than ${o.v} league goals`, pos: `Finish in the top ${o.v}`, cupr: 'Reach the Global Challenge Cup semi-final' })[o.k];
  const objMet = o => { const t = S.table[0]; return o.k === 'win' ? t.w >= o.v : o.k === 'goals' ? t.f >= o.v : o.k === 'conc' ? t.a <= o.v : o.k === 'pos' ? standing().indexOf(0) + 1 <= o.v : S.cups[0].best >= o.v; };
  const standing = () => Object.keys(S.table).map(Number).sort((a, b) => { const x = S.table[a], y = S.table[b]; return y.pt - x.pt || (y.f - y.a) - (x.f - x.a) || y.f - x.f || a - b; });
  const team = id => id === 0 ? { id: 0, n: S.club.n, s: S.club.s, r: rating(), kit: S.club.kit, f: S.form, me: 1 } : D.byId[id];
  const RN = n => n === 2 ? 'Final' : n === 4 ? 'Semi-final' : n === 8 ? 'Quarter-final' : 'Round of 16';

  function next() { // the player's next fixture, or null at season end
    while (S.wk < S.cal.length) {
      const c = S.cal[S.wk];
      if (c[0] === 'L') { const g = S.fix[c[1]].find(g => g[0] === 0 || g[1] === 0); return { type: 'L', comp: D.DIV[S.div], sub: 'Week ' + (c[1] + 1) + ' of 15', home: g[0], away: g[1], ko: 0 }; }
      if (c[0] === 'F') return { type: 'F', comp: 'Challenge Match', sub: 'One night only', home: 0, away: D.BOSS, ko: 1 };
      const q = S.cups[c[1]]; if (!q.out && q.ts.length > 1) { const i = q.ts.indexOf(0), j = i ^ 1, o = q.ts[j]; return { type: 'C', ci: c[1], comp: q.n, sub: RN(q.ts.length), home: i < j ? 0 : o, away: i < j ? o : 0, ko: 1, neutral: q.ts.length === 2 }; }
      S.wk++;
    }
    return null;
  }
  const pois = l => { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= R(); } while (p > L); return k - 1; };
  function sim(a, b, ko) { const d = (team(a).r - team(b).r) / 10; const x = pois(clamp(1.45 + d * .62, .25, 5)), y = pois(clamp(1.12 - d * .62, .2, 5)); let pen; if (ko && x === y) pen = R() < .5 + d * .08 ? [5, 4] : [3, 4]; return [x, y, pen]; }
  function tally(id, n) { if (!id) return; const sq = D.squad(id); for (let i = 0; i < n; i++) { const r = R(), p = r < .55 ? sq[D.pick(R, [10, 11, 12, 13])] : r < .85 ? sq[D.pick(R, [5, 7, 8, 9])] : sq[D.pick(R, [1, 2, 3, 4, 6])]; S.scor[p.id] = (S.scor[p.id] || 0) + 1; } }
  function book(a, b, x, y) { const A = S.table[a], B = S.table[b]; A.p++; B.p++; A.f += x; A.a += y; B.f += y; B.a += x; if (x > y) { A.w++; B.l++; A.pt += 3; } else if (x < y) { B.w++; A.l++; B.pt += 3; } else { A.d++; B.d++; A.pt++; B.pt++; } }

  // match objectives offered before each game
  function matchObj() { const r = R(), o = [{ k: 'win', t: 'Win the match', c: 5 }, r < .33 ? { k: 'two', t: 'Score 2 or more goals', c: 6 } : r < .66 ? { k: 'clean', t: 'Keep a clean sheet', c: 8 } : { k: 'nocard', t: 'Finish without a card', c: 4 }, R() < .5 ? { k: 'marg', t: 'Win by 3 or more', c: 15 } : { k: 'poss', t: 'Win with 55% possession', c: 12 }]; return o; }
  // r: {hg, ag, pen, scorers:[id], assists:[id], cards:[[id,'y'|'r']], poss, longest, wood, simmed}
  function finish(fx, r, objs) {
    const home = fx.home === 0, my = home ? r.hg : r.ag, op = home ? r.ag : r.hg, st = S.st, lines = [], tier = 3 - S.div;
    const win = my > op || (my === op && r.pen && (home ? r.pen[0] > r.pen[1] : r.pen[1] > r.pen[0])), draw = my === op && !r.pen;
    const add = (n, c) => { if (c) lines.push([n, c]); };
    add(win ? 'Win' : draw ? 'Draw' : '', win ? [18, 24, 30, 38][tier] + (fx.type === 'L' ? 0 : 6) : draw ? [8, 10, 13, 16][tier] : 0); add('Goals scored', my * 2); add('Clean sheet', op === 0 ? 5 : 0);
    const cy = r.cards.filter(c => c[1] === 'y').length, cr = r.cards.length - cy; add('Yellow cards', -cy); add('Red cards', -3 * cr);
    if (home) add('Stadium bonus', D.STAD[S.stad].bonus);
    if (objs && !r.simmed) for (const o of objs) { const ok = o.k === 'win' ? win : o.k === 'two' ? my >= 2 : o.k === 'clean' ? op === 0 : o.k === 'nocard' ? !r.cards.length : o.k === 'marg' ? my - op >= 3 : win && r.poss >= 55; o.ok = ok; if (ok) add(o.t, o.c); }
    st.gf += my; st.ga += op; win ? st.w++ : draw ? st.d++ : st.l++; st.longest = Math.max(st.longest, r.longest || 0); if (r.wood) st.wood++; S.reds += cr;
    const cnt = {}; S.squad.forEach(p => { if (p.susp) p.susp--; }); (r.scorers || []).forEach(id => { const p = get(id); if (p) { p.g++; if (p.pos === 'GK') st.gkg++; } cnt[id] = (cnt[id] || 0) + 1; st.hat = Math.max(st.hat, cnt[id]); });
    (r.assists || []).forEach(id => { const p = get(id); if (p) p.as++; }); (r.cards || []).forEach(([id, k]) => { const p = get(id); if (!p) return; if (k === 'y') { p.y++; if (p.y % 5 === 0) { p.susp = 1; S.news.unshift(`${p.n} misses the next match after 5 yellow cards.`); } } else { p.rc++; p.susp = 1; S.news.unshift(`${p.n} is suspended for the next match.`); } });
    (r.played || S.xi).forEach(id => { const p = get(id); if (p) p.ap++; });
    S.fans = clamp(S.fans + (win ? 3 : draw ? 0 : -3) + (my >= 3 ? 1 : 0), 0, 100);
    if (fx.type === 'L') { const w = S.cal[S.wk][1]; S.fix[w].forEach(g => { if (g[0] === 0 || g[1] === 0) { g[2] = r.hg; g[3] = r.ag; } else { const q = sim(g[0], g[1]); g[2] = q[0]; g[3] = q[1]; } book(g[0], g[1], g[2], g[3]); tally(g[0], g[0] ? g[2] : 0); tally(g[1], g[1] ? g[3] : 0); }); if (r.oppScorers) r.oppScorers; }
    else if (fx.type === 'C') { const q = S.cups[fx.ci], nx = [], rr = []; for (let i = 0; i < q.ts.length; i += 2) { const a = q.ts[i], b = q.ts[i + 1]; let s; if (a === 0 || b === 0) { s = [r.hg, r.ag, r.pen]; if (a !== fx.home) s = [r.ag, r.hg, r.pen && [r.pen[1], r.pen[0]]]; } else s = sim(a, b, 1); rr.push([a, b, s[0], s[1], s[2]]); nx.push(s[0] > s[1] || (s[2] && s[2][0] > s[2][1]) ? a : b); }
      q.res.push(rr); q.rd++; q.ts = nx; q.best = Math.max(q.best || 0, win ? q.rd : q.rd - 1); if (!win) { q.out = true; let t = nx; while (t.length > 1) { const z = []; for (let i = 0; i < t.length; i += 2) { const s = sim(t[i], t[i + 1], 1); z.push(s[0] > s[1] || (s[2] && s[2][0] > s[2][1]) ? t[i] : t[i + 1]); } t = z; } q.won = t[0]; }
      else if (nx.length === 1) { q.won = 0; add(q.n + ' winners', q.prize); st[q.k === 'cup' ? 'cups' : q.k]++; S.honours.unshift(`Season ${S.season}: ${q.n}`); if (q.k === 'intl') S.quali = Math.max(S.quali, 2); if (q.k === 'star') S.quali = Math.max(S.quali, 3); } else add('Cup progress', 8); }
    else if (win) { st.dev++; add('Beat Touchline United', 200); }
    S.wk++; S.trainWk = 0; S.news = S.news.slice(0, 6); const tot = Math.max(0, lines.reduce((s, l) => s + l[1], 0)); earn(tot);
    if (S.squad.some(p => p.susp && S.xi.includes(p.id))) auto(); st.best = Math.max(st.best, rating()); const f = feats();
    const end = !next(); if (end) S.sum = seasonEnd(); save(); return { win, draw, lines, tot, feats: f, end };
  }
  const earn = c => { S.coins += c; S.st.earned += c; };
  function feats() { const out = []; for (const f of FEATS) if (!S.feats[f[0]] && f[4](S.st)) { S.feats[f[0]] = 1; earn(f[3]); out.push(f); } return out; }
  // VS Attack: rank points decide the rank, and every rank pays a little better
  const RANK = [['Amateur', 0], ['Semi-pro', 90], ['Professional', 210], ['World class', 390], ['Legendary', 630]], vaS = () => S.va || (S.va = { p: 0, w: 0, d: 0, l: 0, st: 0, best: 0, g: 0 }), vaRank = p => { let i = 0; while (i < RANK.length - 1 && p >= RANK[i + 1][1]) i++; return i; };
  function vaRivals() { const T = D.TEAMS.filter(t => t.id && t.k !== 'star' && t.k !== 'leg'), aim = clampR(rating() - 5 + vaRank(vaS().p) * 3), near = T.slice().sort((a, b) => Math.abs(a.r - aim) - Math.abs(b.r - aim)).slice(0, 24), out = []; while (out.length < 3 && near.length) out.push(near.splice(Math.floor(Math.random() * near.length), 1)[0].id); return out.sort((a, b) => D.byId[a].r - D.byId[b].r); }
  const clampR = r => Math.max(40, Math.min(92, r)), vaPay = r => { const k = vaRank(vaS().p); return 8 + k * 2 + Math.max(0, Math.min(6, Math.round((r - rating()) / 2))); };
  function vaDone(my, op, r) { const v = vaS(), was = vaRank(v.p), win = my > op, draw = my === op, lines = []; if (win) lines.push(['Win', vaPay(r)]); else if (draw) lines.push(['Draw', 4]); else lines.push(['Played', 1]); if (my) lines.push([`Goals scored: ${my}`, Math.min(my, 6)]); if (win) { v.w++; v.st++; if (v.st > 1) lines.push([`${v.st} wins in a row`, Math.min(v.st - 1, 5)]); } else { v.st = 0; draw ? v.d++ : v.l++; } const pts = win ? 30 : draw ? 10 : -15, from = v.p; v.p = Math.max(0, v.p + pts); v.g += my; const now = vaRank(v.p); let up = ''; if (now > v.best) { v.best = now; up = RANK[now][0]; lines.push([`Reached ${up}`, [0, 20, 35, 60, 100][now]]); } const tot = lines.reduce((a, l) => a + l[1], 0); earn(tot); const fs = feats(); save(); return { lines, tot, win, draw, pts: v.p - from, from, p: v.p, was, now, up, feats: fs }; }
  function seasonEnd() {
    const o = standing(), pos = o.indexOf(0) + 1, t = S.table[0], st = S.st, d = S.div, lines = []; let mv = 0;
    const pr = Math.max(0, Math.round((17 - pos) * [16, 10, 7, 4][d])); lines.push([`Finished ${pos}${['st', 'nd', 'rd'][pos - 1] || 'th'}`, pr]);
    if (pos === 1) { st.champ[d]++; S.honours.unshift(`Season ${S.season}: ${D.DIV[d]} champions`); lines.push(['Champions bonus', [200, 120, 80, 50][d]]); if (S.cups[0].won === 0) { st.dbl++; S.honours.unshift(`Season ${S.season}: The Double`); } }
    let all = 1; S.obj.forEach(x => { x.ok = objMet(x); if (x.ok) lines.push([objText(x), x.c]); else all = 0; }); st.allobj += all; if (!t.l) st.inv++; if (t.f - t.a >= 50) st.gd50++; if (!S.reds) st.nored++;
    if (d === 0 && pos === 1) S.quali = Math.max(S.quali, 1);
    if (d > 0 && pos <= 3) mv = 1; if (d < 3 && pos >= 14) mv = -1;
    lines.forEach(l => earn(l[1])); return { pos, mv, lines, table: o, d, feats: feats() };
  }
  const canPromote = () => 'CBAS'.indexOf(D.STAD[S.stad].c) >= 'CBAS'.indexOf(D.NEED[S.div - 1]);
  function rollOver() { // move clubs between divisions, then start the next season
    const s = S.sum, d = S.div, my = s.table.filter(i => i); let blocked = false; const mv = s.mv > 0 && !canPromote() ? (blocked = true, 0) : s.mv;
    const rank = i => i === d ? my.slice() : S.divs[i].slice().sort((a, b) => D.byId[b].r + R() * 12 - D.byId[a].r - R() * 12), L = [0, 1, 2, 3].map(rank), N = [[], [], [], []];
    for (let i = 0; i < 4; i++) { const n = L[i].length; L[i].forEach((id, k) => N[i > 0 && k < 3 ? i - 1 : i < 3 && k >= n - 3 ? i + 1 : i].push(id)); }
    S.div = d - mv; const all = N.flat(); let q = 0; S.divs = {}; for (let i = 0; i < 4; i++) { const n = i === S.div ? 15 : 16; S.divs[i] = all.slice(q, q + n); q += n; }
    S.news = []; if (blocked) S.news.push(`Promotion was refused: ${D.DIV[d - 1]} needs a class ${D.NEED[d - 1]} stadium.`); newSeason(); S.squad.forEach(p => { if (p.o < 75 && p.age < 24) { const k = D.pick(R, D.LINE[p.pos] === 'GK' ? ['gk'] : ['con', 'pas', 'sho', 'tac', 'spe']); p[k] = Math.min(97, p[k] + 2); setOvr(p); } }); save(); return blocked;
  }

  // ---- squad business
  const market = () => D.TEAMS.filter(t => t.k === 'club' || t.k === 'leg').flatMap(t => D.squad(t.id).filter(p => !gone(p)).map(p => ({ p, t, c: D.price(p.o) })));
  const gone = p => S.taken[p.id] || (p.pid && S.taken['p' + p.pid]);
  function frees() { if (D.frees) { const r = rng(S.season * 1000 + S.wk * 37 + 5), top = 54 + (3 - S.div) * 5, l = D.frees.filter(p => p.o >= top - 12 && p.o <= top), out = new Set(); for (let i = 0; i < 40 && out.size < 12 && l.length; i++) out.add(D.pick(r, l)); return [...out].filter(p => !gone(p)).map(p => ({ p, t: null, c: 0 })); } const r = rng(S.season * 1000 + S.wk * 37 + 5), out = []; for (let i = 0; i < 10; i++) { const p = D.makePlayer(r, 80000 + S.season * 1000 + S.wk * 20 + i, D.pick(r, ['GK', 'LB', 'CB', 'RB', 'CM', 'DM', 'LM', 'RM', 'AM', 'ST', 'LW', 'RW']), 46 + (3 - S.div) * 4 + r() * 8); if (!S.taken[p.id]) out.push({ p, t: null, c: 0 }); } return out; }
  function sign(p, c) { if (S.squad.length >= 32) return 'Your squad is full (32 players). Release someone first.'; if (S.coins < c) return 'You do not have enough coins.'; S.coins -= c; S.st.spent += c; S.st.signed++; if (!c) S.st.free++; S.st.maxBuy = Math.max(S.st.maxBuy, c); S.taken[p.id] = 1; if (p.pid) S.taken['p' + p.pid] = 1; const q = Object.assign({}, p, { g: 0, as: 0, y: 0, rc: 0, ap: 0, susp: 0, fit: 1 }); q.num = freeNum(p.num); S.squad.push(q); save(); return ''; }
  const freeNum = n => { const u = new Set(S.squad.map(p => p.num)); while (u.has(n) || !n) n = (n || 0) % 99 + 1; return n; };
  function release(id) { if (S.squad.length <= 16) return 'You need at least 16 players.'; const p = get(id); if (p.pos === 'GK' && S.squad.filter(x => x.pos === 'GK').length < 2) return 'You need a goalkeeper.'; if (S.cap === id) S.cap = 0; const v = Math.round(D.price(p.o) * .4); S.squad = S.squad.filter(x => x.id !== id); earn(v); if (S.xi.includes(id)) auto(); if (!S.cap) S.cap = S.xi[5]; save(); return ''; }
  function custom(o) { const c = 150; if (S.coins < c) return 'You do not have enough coins.'; if (S.squad.length >= 32) return 'Your squad is full.'; const p = D.makePlayer(R, S.nid++, o.pos, 66); Object.assign(p, { n: o.n, skin: o.skin, hair: o.hair, hs: o.hs }); p.num = freeNum(10); p.g = p.as = p.y = p.rc = p.ap = p.susp = 0; S.coins -= c; S.st.spent += c; S.squad.push(p); save(); return ''; }
  const trainCost = (o, teamwide) => teamwide ? 60 : Math.max(4, Math.round(D.price(o) * .12) + 4);
  function train(ids, type, teamwide) { if (S.trainWk >= 5) return { err: 'You have used all 5 training sessions this week.' }; const ps = ids.map(get), c = trainCost(ps[0].o, teamwide); if (S.coins < c) return { err: 'You do not have enough coins.' }; S.coins -= c; S.st.trained += c; S.st.spent += c; S.trainWk++; const res = [];
    for (const p of ps) { p.tr = p.tr || {}; const ks = TRAIN[type][1].filter(k => k !== 'gk' || p.pos === 'GK'), was = p.o, up = []; for (const k of ks) { const room = Math.min(20 - (p.tr[k] || 0), 97 - p[k]), g = Math.min(room, teamwide ? (R() < .55 ? 1 : 0) : type === 'all' ? (R() < .75 ? 1 : 2) : 1 + Math.floor(R() * 3)); if (g > 0) { p[k] += g; p.tr[k] = (p.tr[k] || 0) + g; up.push([k, g]); } } setOvr(p); res.push({ p, was, up }); }
    S.st.best = Math.max(S.st.best, rating()); feats(); save(); return { res, c }; }
  function buyStad(i) { const st = D.STAD[i]; if (S.coins < st.cost) return 'You do not have enough coins.'; S.coins -= st.cost; S.st.spent += st.cost; S.stad = i; S.st.stad = Math.max(S.st.stad, i); feats(); save(); return ''; }
  function scorers() { const l = Object.entries(S.scor).map(([id, g]) => { const t = Math.floor(id / 100); return { p: D.squad(t).find(p => p.id === +id), t, g }; }); S.squad.forEach(p => { if (p.g) l.push({ p, t: 0, g: p.g }); }); return l.sort((a, b) => b.g - a.g).slice(0, 25); }

  // eleven ready for the match engine
  function lineup(id) { if (id === 0) return { ps: S.xi.map((x, i) => { const p = get(x), k = D.fit(p, D.F[S.form][i][0]); return k === 1 ? p : Object.assign({}, p, ...D.STATS.map(s => ({ [s]: Math.round(p[s] * k) }))); }), subs: bench().filter(p => !p.susp).sort((a, b) => b.o - a.o).slice(0, 7), f: S.form };
    const sq = D.squad(id), t = D.byId[id], left = (l => l.length > 15 && l.some(p => p.pos === 'GK') ? l : sq.slice())(sq.filter(p => !(S && t.k === 'club' && gone(p)))), ps = D.F[t.f].map(sl => { let b = -1, bp; for (const p of left) { const v = p.o * D.fit(p, sl[0]) + (sl[0] === 'GK' && p.pos === 'GK' ? 99 : 0); if (v > b) { b = v; bp = p; } } left.splice(left.indexOf(bp), 1); return bp; }); return { ps, subs: left.slice(0, 7), f: t.f }; }

  G.C = { get S() { return S; }, set onSave(f) { onSave = f; }, KEY, TRAIN, FEATS, save, load, adopt, wipe, create, captains, get, auto, rating, bench, next, team, sim, matchObj, finish, rollOver, canPromote, standing, objText, objMet, market, frees, sign, release, custom, train, trainCost, buyStad, scorers, lineup, RN, setOvr, RANK, vaS, vaRank, vaRivals, vaPay, vaDone };
})(typeof window === 'undefined' ? globalThis : window);
