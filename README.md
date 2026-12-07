# Fjord Astrolabe

A two-level alignment puzzle on narrow fjord channels. Rotate the altitude rings
of glacier-floe astrolabes, match each pointer to its orange bearing notch, and
hold the rig steady until it locks. Dawn is always moving closer.

## Run it

Open `index.html` in a browser. No build step, dependencies or network access.

## Controls

| Action | Key |
| --- | --- |
| Rotate selected ring | `A` / `D` or `&larr;` / `&rarr;` |
| Select ring | `W` / `S` or `&uarr;` / `&darr;` |
| Select rig | `Q` / `E` or `Tab` |
| Restart | `R` or the restart button |

Clicking a rig selects it.

## Rules

- Each rig has two concentric rings. An orange notch marks each ring's target.
  Bring the pointer within 0.11 radians and hold for 0.9 seconds to lock.
- Locked rings stop moving. Lock every rig before the dawn timer expires.
- Level 1 has one rig and 75 seconds. Level 2 has two rigs, 80 seconds, and
  alternating friction: every nine seconds the selected ring switches between
  high friction (direct control) and zero friction (momentum, counter-steer).
- Calving icebergs drift through the channel and nudge the selected ring every
  seven seconds.
- Score: 500 per locked rig, 1600 per channel, plus 12 points per remaining
  second of dawn. Best score is saved locally.

## Tests

```
node tests/smoke.js
node tests/progression.js
node tests/dawn.js
```

Built with plain HTML, CSS and JavaScript. No assets or libraries.
