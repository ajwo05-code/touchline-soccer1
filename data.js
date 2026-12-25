// Clubs, players and formations. Every name here is invented for this game.
(function (G) {
  const rng = s => { let a = s >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // f: slots as [position, forward -1..1, side -1..1]
  const F = {
    '4-4-2': [['GK', -1, 0], ['LB', -.62, -.75], ['CB', -.72, -.26], ['CB', -.72, .26], ['RB', -.62, .75], ['LM', -.02, -.78], ['CM', -.14, -.24], ['CM', -.14, .24], ['RM', -.02, .78], ['ST', .55, -.2], ['ST', .55, .2]],
    '4-3-3': [['GK', -1, 0], ['LB', -.6, -.75], ['CB', -.72, -.26], ['CB', -.72, .26], ['RB', -.6, .75], ['DM', -.32, 0], ['CM', -.06, -.34], ['CM', -.06, .34], ['LW', .42, -.72], ['ST', .6, 0], ['RW', .42, .72]],
    '4-2-3-1': [['GK', -1, 0], ['LB', -.6, -.75], ['CB', -.72, -.26], ['CB', -.72, .26], ['RB', -.6, .75], ['DM', -.3, -.22], ['DM', -.3, .22], ['LW', .26, -.7], ['AM', .2, 0], ['RW', .26, .7], ['ST', .6, 0]],
    '4-5-1': [['GK', -1, 0], ['LB', -.64, -.75], ['CB', -.74, -.26], ['CB', -.74, .26], ['RB', -.64, .75], ['LM', 0, -.78], ['CM', -.16, -.32], ['DM', -.34, 0], ['CM', -.16, .32], ['RM', 0, .78], ['ST', .52, 0]],
    '3-5-2': [['GK', -1, 0], ['CB', -.72, -.42], ['CB', -.76, 0], ['CB', -.72, .42], ['LM', -.1, -.84], ['CM', -.16, -.3], ['DM', -.36, 0], ['CM', -.16, .3], ['RM', -.1, .84], ['ST', .55, -.2], ['ST', .55, .2]],
    '3-4-3': [['GK', -1, 0], ['CB', -.72, -.42], ['CB', -.76, 0], ['CB', -.72, .42], ['LM', -.1, -.8], ['CM', -.18, -.24], ['CM', -.18, .24], ['RM', -.1, .8], ['LW', .42, -.6], ['ST', .6, 0], ['RW', .42, .6]],
    '5-3-2': [['GK', -1, 0], ['LB', -.55, -.82], ['CB', -.74, -.42], ['CB', -.78, 0], ['CB', -.74, .42], ['RB', -.55, .82], ['CM', -.16, -.42], ['DM', -.3, 0], ['CM', -.16, .42], ['ST', .52, -.2], ['ST', .52, .2]]
  };
  const STATS = ['spe', 'acc', 'sta', 'con', 'str', 'tac', 'pas', 'sho', 'gk'];
  const SN = { spe: 'Speed', acc: 'Acceleration', sta: 'Stamina', con: 'Control', str: 'Strength', tac: 'Tackling', pas: 'Passing', sho: 'Shooting', gk: 'Goalkeeping' };
  const LINE = { GK: 'GK', LB: 'DEF', CB: 'DEF', RB: 'DEF', DM: 'MID', CM: 'MID', LM: 'MID', RM: 'MID', AM: 'MID', LW: 'ATT', RW: 'ATT', ST: 'ATT' };
  const W = { // position weights for overall
    GK: { gk: 8, str: 1, acc: 1 }, DEF: { tac: 5, str: 2, spe: 2, pas: 1, acc: 1, sta: 1 },
    MID: { pas: 4, con: 3, sta: 1.5, tac: 1.5, spe: 1, sho: 1 }, ATT: { sho: 4.5, con: 2.5, spe: 2.5, acc: 1.5, pas: 1 } };
  const ovr = (p, line) => { const w = W[line || LINE[p.pos]]; let s = 0, n = 0; for (const k in w) { s += p[k] * w[k]; n += w[k]; } return Math.round(s / n); };
  // Out of position players lose a little, a lot across lines, and goalkeepers never swap well.
  const fit = (p, slot) => p.pos === slot ? 1 : LINE[p.pos] === LINE[slot] ? .97 : (LINE[p.pos] === 'GK' || LINE[slot] === 'GK') ? .5 : Math.abs('DMA'.indexOf(LINE[p.pos][0]) - 'DMA'.indexOf(LINE[slot][0])) === 1 ? .91 : .82;
  const price = o => Math.max(5, Math.round(8 * Math.exp((o - 50) / 7.4)));

  const INI = 'A B C D E F G H I J K L M N O P R S T V W Y Z'.split(' ');
  const SUR = ('Abernal Adjaro Albrecque Almado Andrasik Anquist Arbelo Ashgrove Atienko Baldorf Banerve Barrowby Bellandi Benkhal Bergdahl Birkett Bjornvik Bokamba Bonventre Borrel Braddick Brancourt Calderos Camarez Cardwell Castano Cerveny Chidumo Clavell Corrigale Cruzado Dahlstrom Dakouri Danvers Delacourte Diakhou Dobrev Donnegan Dragomir Duarez Eastlow Edvarsen Ekundare Elsworth Emberton Estevane Fabrizzo Fairlow Falkner Farquell Ferranti Fiorello Fofara Fonsaca Forsberg Galindez Garrowby Gasparet Gjerstad Goncharek Grimaldo Guerin Gustafel Haldorsen Hallworth Hargrave Hartmoor Hidalgo Holmqvist Ibarrola Idrissou Ilyenko Ivarsson Jankovar Jarnholm Kaboroh Kalinov Kamaro Karlberg Kasprik Keldane Kimathi Kirwood Kobalski Kolarik Konatey Korhola Kristev Lachapel Landaburu Larkmoor Leclairet Lindqvist Lomasko Lorenzano Lowther Maddocke Makinde Malvern Mancuso Marchetti Marrowby Mbekani Mendizo Mikkelborg Milosav Moravek Moretane Nakashiro Navarette Ndoyeh Nesterov Nikolaid Norquay Nwachi Obasande Odelund Okonjo Olivarez Onyekuru Ostrander Pacheqo Palmgren Pasquier Pellerin Petrovan Pinheira Popescal Pritchet Quintal Radovik Rasmusk Redfearn Renaudet Ribeiral Rosenvik Rothwell Rousselin Sakamori Salvatera Sandoval Santorelo Schallert Sedgemoor Serranito Shimabuku Sidibeh Silvano Skarsgard Solberg Soumaro Stanwick Stojanel Sundstrom Tachibara Tavarez Tennfjord Thornbury Tomasek Torrealba Traorin Trevanne Umarov Valcourt Vandermeer Varghese Velasquo Vesterholm Villareal Volkonin Wakefare Warsameh Westerlund Whitlock Yamazuki Yilmazer Zabaleto Zanetto Zielinka').split(' ');
  const POOL = ['GK', 'LB', 'CB', 'CB', 'RB', 'CM', 'DM', 'LM', 'RM', 'AM', 'ST', 'ST', 'LW', 'RW', 'CB', 'CM', 'ST', 'GK'];

  function makePlayer(r, id, pos, base) {
    const L = LINE[pos], p = { id, n: pick(r, INI) + '. ' + pick(r, SUR), pos, age: 17 + Math.floor(r() * 17) };
    const v = (d, s = 9) => Math.round(clamp(base + d + (r() + r() - 1) * s, 20, 97));
    p.spe = v(L === 'ATT' ? 3 : L === 'GK' ? -14 : pos === 'CB' ? -6 : 1); p.acc = v(L === 'ATT' ? 3 : L === 'GK' ? -6 : pos === 'CB' ? -5 : 1);
    p.sta = v(L === 'MID' ? 4 : L === 'GK' ? -12 : 0); p.con = v(L === 'DEF' ? -8 : L === 'GK' ? -25 : 2);
    p.str = v(pos === 'CB' || pos === 'ST' || L === 'GK' ? 4 : -4); p.tac = v(L === 'DEF' ? 3 : pos === 'DM' ? 4 : L === 'MID' ? -5 : L === 'GK' ? -30 : -20);
    p.pas = v(L === 'MID' ? 3 : L === 'DEF' ? -6 : L === 'GK' ? -18 : -4); p.sho = v(L === 'ATT' ? 3 : L === 'MID' ? -3 : L === 'GK' ? -40 : -20);
    p.gk = L === 'GK' ? v(2, 5) : 8 + Math.floor(r() * 10);
    p.skin = Math.floor(r() * 6); p.hair = Math.floor(r() * 6); p.hs = Math.floor(r() * 5); p.boot = Math.floor(r() * 6); p.h = +(pos === 'GK' || pos === 'CB' ? 1.02 + r() * .06 : .95 + r() * .09).toFixed(3);
    p.o = ovr(p); return p;
  }
  function makeSquad(teamId, base) { const r = rng(teamId * 7919 + 17), used = new Set(); return POOL.map((pos, i) => { let p = makePlayer(r, teamId * 100 + i, pos, base + (i > 10 ? -4 : 0) + (r() - .5) * 4); while (used.has(p.n)) p.n = pick(r, INI) + '. ' + pick(r, SUR); used.add(p.n); p.num = i === 17 ? 13 : i + 1; return p; }); }

  // name, short, strength, shirt, second colour, shorts, pattern
  const T = `Pellow Rovers|PEL|50|#c8102e|#ffffff|#ffffff|0;Kestrel Vale|KES|51|#1b6ca8|#f4d03f|#1b6ca8|1;Marsh End Town|MAR|52|#2e8b57|#ffffff|#1c1c1c|2;Coldwater FC|COL|52|#79c3ea|#1b2a5b|#1b2a5b|0;Brackenridge|BRA|53|#7a2048|#f2c14e|#7a2048|3;Saltby Harbour|SAL|53|#f07d1a|#151515|#151515|1;Tarn United|TAR|54|#ffffff|#c8102e|#1c1c1c|4;Ossian Park|OSS|54|#50409a|#ffffff|#ffffff|0;Lowmoor Athletic|LOW|55|#f4d03f|#176b3a|#176b3a|0;Denholt City|DEN|55|#151515|#f07d1a|#151515|1;Fennick Wanderers|FEN|56|#176b3a|#f4d03f|#ffffff|3;Port Callow|POR|56|#123c7c|#e63946|#ffffff|4;Wexmere|WEX|57|#e63946|#123c7c|#123c7c|2;Ardmoor Stags|ARD|58|#5b3a1e|#f3e5c3|#5b3a1e|0;Hollin Bay|HOL|59|#13a89e|#ffffff|#13a89e|1
Rio Calma|RIC|60|#ffd400|#0a6e31|#0a4ea2|0;Vantaris|VAN|60|#0a4ea2|#ffffff|#ffffff|2;Sporting Alveda|ALV|61|#0b7a3b|#ffffff|#151515|2;Montclare|MON|61|#9b1c31|#a9d6f5|#ffffff|3;Zeltberg 04|ZEL|62|#d71920|#ffffff|#d71920|0;Dynamo Kresk|DYK|62|#0057a8|#ffffff|#0057a8|4;Las Brisas|LAS|63|#ff8fb1|#151515|#151515|0;Ostrava Gate|OST|63|#3ba3dc|#ffffff|#ffffff|0;Nordhavn|NOR|64|#ffffff|#0a4ea2|#0a4ea2|1;Cape Meridian|CAP|64|#f7b500|#151515|#151515|0;Racing Belmonte|RAB|65|#7fc4ee|#ffffff|#151515|1;Stade Lorient-Nord|SLN|65|#ef7d00|#ffffff|#151515|0;AC Tivorno|TIV|66|#5a1a6d|#ffffff|#5a1a6d|0;Union Halberg|HAL|66|#c8102e|#f4d03f|#c8102e|4;Kuroshio SC|KUR|67|#1a3a8f|#e63946|#ffffff|0;Haverlock|HAV|68|#8b0000|#ffffff|#ffffff|3
Atletico Sorano|SOR|68|#cf142b|#ffffff|#123c7c|1;Borussen Eck|BOR|69|#151515|#ffe100|#151515|3;Olympic Marais|OLM|69|#ffffff|#29a3dc|#ffffff|0;Real Cordova|RCO|70|#0a6e31|#ffffff|#ffffff|1;Internazia|INZ|70|#0b3d91|#151515|#151515|1;Lisburn Eagles|LIE|71|#d71920|#ffffff|#ffffff|0;Ajora|AJO|71|#ffffff|#c8102e|#ffffff|4;Palmeira Verde|PAV|72|#0b7a3b|#ffffff|#ffffff|0;Kingsferry|KIN|72|#1c4fa1|#ffffff|#1c4fa1|0;Sankt Aurel|SAU|73|#8a5a2b|#ffffff|#ffffff|2;Boca Dorada|BOD|73|#0a2d6e|#ffc60b|#0a2d6e|2;Galatea SK|GSK|74|#a71930|#fdb913|#ffffff|4;Red Star Volna|RSV|74|#e30613|#ffffff|#e30613|1;Celtavera|CTV|75|#8ac3ee|#ffffff|#ffffff|3;Westbridge|WES|76|#7a263a|#1bb1e7|#ffffff|3;Porto Alto|PAL|76|#00428c|#ffffff|#00428c|1
Royal Castellan|RCA|78|#ffffff|#6b4fa0|#ffffff|0;Catalvera|CTL|79|#004d98|#a50044|#004d98|1;Bayerstadt|BAY|79|#dc052d|#ffffff|#dc052d|0;Northgate City|NGC|80|#6cabdd|#ffffff|#ffffff|0;Lombarda SC|LOM|80|#c8102e|#151515|#ffffff|1;Canonsgate|CAN|80|#e20613|#ffffff|#ffffff|3;Torinese|TOR|81|#ffffff|#151515|#ffffff|1;Paris Etoile|ETO|81|#0b1f4b|#e30613|#0b1f4b|4;Kingsmead Blues|KMB|82|#0a3ea8|#ffffff|#0a3ea8|0;Merseybank|MER|82|#b5121b|#ffffff|#b5121b|0;Trafford Lane|TRL|83|#da291c|#fbe122|#ffffff|0;Atlas Madrera|ATM|83|#cb3524|#ffffff|#272e61|1;Dortrecht|DOR|84|#fde100|#151515|#151515|0;Roma Fiora|ROM|84|#8e1f2f|#f0bc42|#ffffff|0;Lilywhite Forest|LIL|85|#ffffff|#132257|#132257|0;Napoleta|NAP|86|#12a0d7|#ffffff|#ffffff|0`
    .split('\n').map((l, d) => l.split(';').map(s => { const a = s.split('|'); return { d: 3 - d, n: a[0], s: a[1], r: +a[2], kit: { a: a[3], b: a[4], c: a[5], pat: +a[6] } }; })).flat();
  T.forEach((t, i) => { t.id = i + 1; t.f = Object.keys(F)[[0, 2, 1, 2, 0, 3, 2, 4][i % 8]]; });
  const X = [['World Stars', 'WLD', 89, '#101010', '#d8b25a', '#101010', 4], ['Legends XI', 'LEG', 91, '#f3e5c3', '#7a263a', '#7a263a', 3], ['Touchline United', 'TLU', 95, '#ff5a36', '#ffffff', '#ffffff', 0]].map((a, i) => ({ id: 70 + i, d: -1, n: a[0], s: a[1], r: a[2], kit: { a: a[3], b: a[4], c: a[5], pat: a[6] }, f: '4-3-3' }));
  const TEAMS = T.concat(X), byId = {}; TEAMS.forEach(t => byId[t.id] = t);
  const cache = {}; const squad = id => cache[id] || (cache[id] = makeSquad(id, byId[id].r));

  const STAD = [
    { n: 'Community Ground', c: 'C', cost: 0, bonus: 2, cap: '3,000' }, { n: 'County Park', c: 'B', cost: 300, bonus: 6, cap: '14,000' },
    { n: 'Riverside Bowl', c: 'B', cost: 550, bonus: 10, cap: '22,000' }, { n: 'City Arena', c: 'A', cost: 1000, bonus: 15, cap: '38,000' },
    { n: 'Grand Stadium', c: 'S', cost: 2200, bonus: 24, cap: '60,000' }, { n: 'The Colossus', c: 'S', cost: 4000, bonus: 36, cap: '90,000' }];
  const DIV = ['Elite Division', 'Division 1', 'Division 2', 'Division 3'], NEED = ['S', 'A', 'B', 'C'];

  // ---- the real squads, once the player has loaded their own copy of the original database
  const NAT = ['Europe', 'S.America', 'Africa', 'N.America', 'Asia'], fake = { TEAMS, byId, squad, STARS: [70, 71], BOSS: 72, frees: null };
  TEAMS.forEach(t => t.k = t.d < 0 ? 'star' : 'club'); const sets = {}; // 1: 2014/15, 2: 2024/25
  function install(db) {
    let real;
    const ID = 200, KEYS = ['spe', 'acc', 'sta', 'con', 'str', 'tac', 'pas', 'sho', 'gk'], T = [], B = {}, sq = {}, src = {}, used = new Set();
    // lower-league players are spread out so that a new Division 3 club has a real climb ahead
    const mk = (pid, id, num) => { const a = db.p[pid], p = { id, pid, n: a[0].replace(/^Classic /, '').replace(/^(\S+) \1$/, '$1'), nat: a[1], pos: a[2], skin: a[12] % 6, hair: a[13] % 6, hs: a[14], boot: a[15] % 6, h: +clamp(a[16] / 181, .9, 1.12).toFixed(3), num: num || 0 }; KEYS.forEach((k, i) => p[k] = a[3 + i]); const o = ovr(p), cut = Math.round(Math.max(0, 82 - o) * .55); if (cut) KEYS.forEach(k => p[k] = Math.max(8, p[k] - cut)); p.o = ovr(p); return p; };
    const order = l => { const left = l.slice(), out = POOL.map(pos => { let b = -1, bp; for (const p of left) { const v = p.o * fit(p, pos); if (v > b) { b = v; bp = p; } } if (bp) left.splice(left.indexOf(bp), 1); return bp; }).filter(Boolean); return out.concat(left); };
    const sqd = id => sq[id] || (sq[id] = order(src[id].map((x, i) => mk(x[0], id * 100 + i, x[1]))));
    const short = n => { const w = n.normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean); return (w.length > 1 && w[0].length === 1 ? w[0] + w[1].slice(0, 2) : w.length > 1 && w[w.length - 1].length === 1 ? w[0].slice(0, 2) + w[w.length - 1] : n === w[0] || w.length < 2 ? w[0].slice(0, 3) : w[0].slice(0, 3)).toUpperCase(); };
    for (const [oid, n, lg, kit, away, l, abbr] of db.t) { const id = ID + oid, k = oid === 490 || oid === 491 ? 'leg' : NAT.includes(lg) ? 'nat' : lg === 'Miscellaneous' && ![149, 494].includes(oid) ? 'star' : 'club', seen = new Set(); src[id] = l.filter(x => !seen.has(x[0]) && seen.add(x[0])).slice(0, 40); src[id].forEach(x => used.add(x[0])); const t = { id, n: oid === 490 ? 'Classic Legends' : oid === 491 ? 'Classic Icons' : n, s: abbr || short(n), k, lg, d: -1, kit, away, f: Object.keys(F)[[0, 2, 1, 2, 0, 3, 2, 1][oid % 8]] }; T.push(t); B[id] = t; const a = sqd(id).slice(0, 14); t.r = Math.round(a.slice(0, 11).reduce((s, p) => s + p.o, 0) / Math.min(11, a.length)); }
    T.sort((a, b) => b.r - a.r || a.id - b.id); const C = T.filter(t => t.k === 'club'), n = C.length, put = (i, d) => { while (C[i] && C[i].d >= 0) i++; if (C[i]) C[i].d = d; };
    for (let i = 0; i < 16; i++) put(i, 0); for (let i = 0; i < 16; i++) { put(16 + Math.round(i * 2.6), 1); put(Math.round(n * .3 + i * n * .018), 2); if (i < 15) put(Math.round(n * .66 + i * n * .021), 3); }
    const frees = Object.keys(db.p).filter(i => !used.has(+i)).map(i => mk(+i, 100000 + +i)); real = { TEAMS: T, byId: B, squad: sqd, STARS: (db.stars || [305, 325]).map(i => ID + i).filter(i => B[i]), BOSS: ID + (db.boss || 348), frees }; if (!B[real.BOSS]) real.BOSS = T[0].id; while (real.STARS.length < 2) real.STARS.push(T[real.STARS.length + 1].id); sets[db.y === 2024 ? 2 : 1] = real;
  }
  const use = v => { v = +v; const x = v && (sets[v] || sets[2] || sets[1]); G.D.cur = x ? (x === sets[2] ? 2 : 1) : 0; return Object.assign(G.D, x || fake); }, short = n => { const w = n.replace(/^\S\. /, '').split(' '); if (w.length < 2) return w[0]; const r = w.slice(1).join(' '); return r.length > 13 ? w[w.length - 1] : r; };

  G.D = { install, use, short, cur: 0, has: v => !!sets[+v], YEAR: { 1: '2014/15', 2: '2024/25' }, get real() { return sets[2] ? 2 : sets[1] ? 1 : 0; }, ...fake, rng, pick, clamp, F, STATS, SN, LINE, ovr, fit, price, makePlayer, STAD, DIV, NEED, SUR, INI };
})(typeof window === 'undefined' ? globalThis : window);
