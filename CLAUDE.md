# Thermopylae (ASCII)

Vanilla JS canvas game (no build, no deps, no tests). Open `index.html` in a browser.
Comments in code are in Ukrainian; match that style. Use 4-space indent, `'use strict'`, single quotes.

## Rules
- Plain `<script>` tags, global scope. **Load order matters** (see `index.html`): config → movement → art → effects → projectile → ground-unit → arrow-storm → waves → othismos → campaign → commands → progress → player → hints → battle → settings → help → agoge. New file = add a `<script>` tag.
- Tunables/constants go in `js/config.js`, not inline.
- `movement.js` = math/physics only; `art.js` = drawing only; entities own state + behavior.
- Pooled objects (`Smoke`, `Projectile`, `GroundUnit`, `Banner`) are reused via `spawn`/`launch`/`fire` — don't `new` per event.
- Teams: `GREEKS` 0 (left, bronze) and `PERSIANS` 1 (right, purple). `unit.direction` is the side a unit advances to (the day-3 flank Persians advance right); `unit.facing` is where it looks right now — draw with `facing`. Lanes 0–2 (`LANE_OFFSETS`). Stats are `UNIT_STATS[team][type]`.
- Coordinates are world px; the canvas is zoomed by `world.scale` (set in `world.resize`).

## Map
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for per-file API. Read only the file you need.
