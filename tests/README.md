# Headless checks

Run from the project root with Node (no packages required):

```
node tests/smoke.js
node tests/progression.js
node tests/dawn.js
```

`harness.js` stubs the DOM and canvas and runs the real fixed-step loop.
Progression sets ring angles to their targets and verifies the 0.9 second lock
and the two-level completion path.
