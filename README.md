# Touchline Soccer

A 3D football game for iPhone, iPad and computers. Build a club, climb four divisions and play matches with an on-screen stick and three buttons. All teams, players, art and built-in sounds are original.

## Play on an iPhone or iPad

1. Open https://ajwo05-code.github.io/touchline-soccer1/ in Safari.
2. Tap Share, then **Add to Home Screen**.
3. Open it from the new icon. After the first visit it also works offline.

Your club is saved on the device. To carry it to another copy, use **My profile > Move club**.

## Controls

| Touch | Keyboard | With the ball | Defending |
| --- | --- | --- | --- |
| Left stick | Arrows or WASD | Run and aim | Run |
| A | J | Shoot, hold for power | Slide tackle |
| B | K | Pass, hold for longer | Hold to press |
| C | L | Lob or cross | Tap to switch player, hold to take over the keeper |
| Double tap right side | Space | Skill move | |

## Files

There is no build step. Serve the folder with any web server, for example `python3 -m http.server`.

- `match.js` rules, ball physics and computer players
- `view.js`, `body.js` 3D drawing, player bodies and animation
- `career.js`, `data.js` club, seasons and invented teams
- `app.js` screens and controls
- `scenes.js` the walk-out, handshakes and reaction shots
- `audio.js`, `db.js` sound and optional game packs, read on the device only

Uses [three.js](https://threejs.org) (MIT, see `three.LICENSE.txt`). Do not commit game packs or files from other games.

## Commentary voices

The commentary in `talkdata.js` is synthetic speech made for this game with the Kokoro model (Apache-2.0). It is not a recording or an imitation of any real commentator.

## Recorded commentator

The game can also use a recorded commentator from your own file. Load a zip that holds `match-voice.bin` on the Game file screen, then choose Recorded or Built in under Settings. No recordings are included here.

## VS Attack

Ninety seconds of attacking chances against a computer rival. Win coins and rank points for your club.

The stadium announcer says the names of the clubs that come with the game. A zip with `club-names.bin`, loaded on the Game file screen, adds more.
