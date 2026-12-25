// Reads the player and team tables out of the original game's .ipa, on the player's own device.
(function (G) {
  const POS = { GK: 'GK', FBL: 'LB', WBL: 'LB', FBR: 'RB', WBR: 'RB', CBL: 'CB', CBR: 'CB', CBC: 'CB', DMC: 'DM', DML: 'DM', DMR: 'DM', MC: 'CM', CML: 'CM', CMR: 'CM', AMC: 'AM', WL: 'LM', WR: 'RM', AML: 'LW', AMR: 'RW', SST: 'ST', LST: 'ST', RST: 'ST', CST: 'ST' };
  const PAT = { Plain: 0, Stripes: 1, Hoops: 2, Sash: 3, Sleeves: 4, Halves: 5 };
  const hs = t => [0, 1, 0, 1, 3, 1, 3, 1, 1, 1, 1, 2, 1, 4, 4, 4, 2][t] ?? 1;
  const f = (b, k) => { const i = b.indexOf('\t' + k + ' = '); if (i < 0) return ''; const s = i + k.length + 4, e = b.indexOf('\n', s); return b.slice(s, e < 0 ? undefined : e).trim(); };
  const blocks = (t, k) => t.split('\n' + k + ' ID = ').slice(1).map(b => { const m = b.match(/^(\d+) : ([^\n\r]*)/); return [+m[1], m[2], b]; });
  const hex = s => { const m = s.match(/\d+/g) || [128, 128, 128]; return '#' + m.slice(0, 3).map(x => (+x).toString(16).padStart(2, '0')).join(''); };
  // -> { v, p: {id: [name, nation, pos, spe, acc, sta, con, str, tac, pas, sho, gk, skin, hair, style, boot, height]}, t: [[id, name, league, kit, away, [[playerId, number]]]] }
  function parse(pt, tt, lt) {
    pt = pt.replace(/\r/g, ''); tt = tt.replace(/\r/g, '').replace(/\n\t ?/g, '\n\t'); lt = lt.replace(/\r/g, '');
    const P = {}, T = [], L = {}, used = {};
    for (const [id, , b] of blocks(lt, 'Team')) { L[id] = [...b.matchAll(/Player ID = (\d+) :.*?Shirt Number = (\d+)/g)].map(m => [+m[1], +m[2]]); L[id].forEach(x => used[x[0]] = 1); }
    for (const [id, nm, b] of blocks(pt, 'Player')) {
      const n = nm.replace(/^.*,\s*(\S.*)$/, '$1').replace(/,\s*$/, '').trim(), v = k => +f(b, k) || 0; let q = POS[f(b, 'iPrefPos')]; if ((q === 'LM' || q === 'RM') && v('uShooting') >= 70) q = q[0] + 'W'; if (!q || (!used[id] && (v('bRetired') || v('bFakePlayer') || /^Classic /.test(n)))) continue;
      P[id] = [n, f(b, 'Nationality'), q, v('uSpeed'), v('uAcceleration'), v('uStamina'), v('uBallControl'), Math.round(v('uHeading') * .55 + (v('uWeight') || 75) * .5), v('uTackling'), Math.round(v('uPassing') * .8 + v('uCrossing') * .2), v('uShooting'), Math.round((v('uGKShotStopping') + v('uGKHandling') + v('uGKPresence')) / 3), v('uSkin'), v('uHairCol'), hs(v('uHairType')), v('uBoots'), v('uHeight') || 180];
    }
    for (const [id, nm, b] of blocks(tt, 'Team')) { const kit = h => ({ a: hex(f(b, h + ' Primary')), b: hex(f(b, h + ' Secondary')), c: hex(f(b, h + ' Shorts')), s: hex(f(b, h + ' Socks')), pat: PAT[f(b, `i${h}KitType`)] ?? 0 }), l = (L[id] || []).filter(x => P[x[0]]); if (l.length >= 14) T.push([id, nm.trim(), f(b, 'iLeagueID'), kit('Home'), kit('Away'), l]); }
    if (T.length < 64) throw Error('The player database in that file could not be read.'); return { v: 1, p: P, t: T };
  }
  G.DB = { parse };
})(typeof window !== 'undefined' ? window : globalThis);
