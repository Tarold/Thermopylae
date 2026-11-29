# Architecture (per-file map)

| File | Contents |
|---|---|
| `config.js` | `canvas`, `context`, `world` (camera `scale`, size in world px, `groundLevel`, `laneLevel`, `impactLevel`, `basePosition`, `holdLine`), teams `GREEKS`/`PERSIANS`, types `INFANTRY`/`ELITE`/`SLINGER`/`ARCHER`, `UNIT_STATS[team][type]`, `ENTITY_SETTINGS` + `settings` (`limit(team, type)`), spawn rates, javelin/sling/arrow/arrow-storm tunables, `clamp()`, `randomBetween()` |
| `movement.js` | `Movement`: `advanceGroundUnit`, field bounds, `turnToward`, `stepProjectile`, `stepSmoke` (drag + gravity), ballistics (`lobbedShot`, `arrowShot`, `javelinShot`, `slingShot`, `archerShot`), `aimPointY` |
| `art.js` | `Art`: scene (`drawBackground` → sun, cliffs from `ridgeY`, road, sea, Phocian wall, Persian camp), warriors (`drawGroundUnit` → `drawBody` + Greek/Persian heads, `drawWarrior` = spear + `drawAspis`/`drawWickerShield`, `drawSlinger`, `drawArcher`), `drawProjectile`, `drawBanner`, `drawDusk`, `drawHud`, `drawFallen`, `drawScores`, `drawSmoke` |
| `effects.js` | `Smoke` (smoke/fire or a coloured particle with gravity), `Banner` (own colour and life) + `spawnSmoke`, `spawnBlood`, `spawnDust`, `spawnSpark`, `spawnBanner`, `spawnLegendEffect`; `damageArea(x, radius, damage, team, lane, owner, kind)` |
| `projectile.js` | `segmentHitsRectangle`, `Projectile` (`static fire(options)`, `update`, `hitGroundUnit`, `land`, `draw`). `kind` = `'javelin'` / `'stone'` / `'arrow'`. Arrows (`explosionRadius = ARROW_RADIUS`) damage a small area on landing. Arrows and javelins stay stuck in the ground for `STUCK_TIME` (`stuckTimer`, `flying` getter) |
| `ground-unit.js` | `GroundUnit`: `static deploy` (per-team cap, takes a Greek from `battle.greekReserve`), `randomType(team)`, `update` → `updateMelee` / `updateRanged`, `strike`, `tryThrowJavelin`, `canAdvance` (hold line), `blockedByAlly` (ranks), `fire`, `takeDamage(amount, attacker, kind)` → `tryBlock` + `auraBonus`, legends |
| `arrow-storm.js` | `arrowStorm`: timer, `start` (needs archers and Greeks), `launchArrow` (from a random archer at a random Greek), `shieldsUp`, `dusk` |
| `battle.js` | `GroundSpawner` (per team and lane, `SPAWN_INTERVAL[team]`), `battle` (`update`, `render`, `checkDefeat`, `restart`, `deployInitialForces`, `topScores`, `applySettings`, `handleResize`), main `loop`; the first battle deploys on the first frame |

## Flow
`loop` → `battle.update` (spawners, arrow storm, units, projectiles, particles) → `battle.render` (camera transform `world.scale`, background, units by lane, particles, dusk, projectiles over the dusk, banners, HUD).

## Combat
- **Melee** (`INFANTRY`, `ELITE`): the nearest enemy within `stats.range` (`MELEE_REACH`) is struck directly (`strike` → `takeDamage(..., 'melee')`). The warrior stops at `MELEE_STOP` from the enemy, or `RANK_SPACING` behind a melee ally (`blockedByAlly`), so the second rank reaches too. Greeks never advance past `world.holdLine()`.
- **Javelins**: only units with `stats.javelin` (Greeks) throw them, when an enemy is between `JAVELIN_MIN_RANGE` and `JAVELIN_RANGE`. They fly a low arc (`Movement.javelinShot`).
- **Ranged** (`SLINGER`, `ARCHER`): they stand and shoot while a target is in range. Stones fly straight; arrows fly a high arc and damage a small area.
- **Shields**: `tryBlock(kind)` uses `stats.block` (+ aura from a legend nearby). Arrows use `block × ARROW_BLOCK_FACTOR`, or `ARROW_SHIELD_BLOCK` while `shieldsUp`.
- **Kills** are credited through `attacker` (melee) or `Projectile.liveOwner` (missiles, area damage).

## Legends
`kills` → `addKill()` → `becomeLegend()`. The threshold, HP, title and perks live in `UNIT_STATS[team][type].legend` and are read through `perk` (null if not legendary): `aura`, `cleave`, `shots`, `damage`, `fire`.

## Asymmetry and defeat
`battle.greekReserve` starts at `GREEK_RESERVE` (300) and is decremented by every Greek deploy. `checkDefeat` sets `fallenTimer` once the reserve is empty and no Greek is alive. `Art.drawFallen` shows the result, and the game restarts after `RESTART_DELAY` or on `R`.

## Where to change X
- Balance numbers → `config.js`
- New unit type → const + a row in both `UNIT_STATS` teams + `ENTITY_SETTINGS`/`SPAWN_WEIGHTS` (config), sprite in `art.js`, behaviour in `ground-unit.js`
- New missile → `kind` in `projectile.js`, ballistics in `movement.js`, look in `Art.drawProjectile`
- Visual effect → `effects.js`
