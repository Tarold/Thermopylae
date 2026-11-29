# Architecture (per-file map)

| File | Contents |
|---|---|
| `config.js` | `canvas`, `context`, `world` (camera `scale`, size in world px, `groundLevel`, `laneLevel`, `impactLevel`, `basePosition`, `holdLine`), teams `GREEKS`/`PERSIANS`, types `INFANTRY`/`ELITE`/`SLINGER`/`ARCHER`, `UNIT_STATS[team][type]`, `ENTITY_SETTINGS` + `settings` (`limit(team, type)`), spawn rates, phalanx (`PHALANX_*`, `BLOCK_CAP`), waves (`WAVE_*`, `WAVE_KINDS`), rout (`ROUT_*`, `WHIP_LINE_SHARE`), press into the sea (`PRESS_*`), campaign (`CAMPAIGN_DAYS`, `DAY_LENGTH`, `NIGHT_*`, `FLANK_SPAWN_X`, `LAST_DAY_REAR_SHARE`, `ALLIES_DISMISSED_SHARE`), javelin/sling/arrow/arrow-storm tunables, `clamp()`, `randomBetween()` |
| `movement.js` | `Movement`: `advanceGroundUnit`, `retreatGroundUnit`, field bounds, `turnToward`, `stepProjectile`, `stepSmoke` (drag + gravity), ballistics (`lobbedShot`, `arrowShot`, `javelinShot`, `slingShot`, `archerShot`), `aimPointY` |
| `art.js` | `Art`: scene (`drawBackground` → sun, cliffs from `ridgeY`, road, sea, Phocian wall, Persian camp), warriors (`drawGroundUnit` → `drawBody` + Greek/Persian heads, `drawWarrior` = spear + `drawAspis`/`drawWickerShield`, `drawSlinger`, `drawArcher`), `drawProjectile`, `drawBanner`, `drawDusk`, `drawNight` (campfires, torches on the ridge in the night of betrayal), `drawHud`, `drawResult` (defeat or victory screen), `drawScores`, `drawSmoke` |
| `effects.js` | `Smoke` (smoke/fire or a coloured particle with gravity), `Banner` (own colour and life) + `spawnSmoke`, `spawnBlood`, `spawnDust`, `spawnSpark`, `spawnSplash`, `spawnWhipCrack`, `spawnBanner`, `spawnLegendEffect`; `damageArea(x, radius, damage, team, lane, owner, kind)` |
| `projectile.js` | `segmentHitsRectangle`, `Projectile` (`static fire(options)`, `update`, `hitGroundUnit`, `land`, `draw`). `kind` = `'javelin'` / `'stone'` / `'arrow'`. Arrows (`explosionRadius = ARROW_RADIUS`) damage a small area on landing. Arrows and javelins stay stuck in the ground for `STUCK_TIME` (`stuckTimer`, `flying` getter) |
| `ground-unit.js` | `GroundUnit`: `static deploy` (per-team cap, takes a Greek from `battle.greekReserve`), `randomType(team)`, `update` → `updateRout` / `updateMelee` / `updateRanged`, `strike`, `countPhalanx` + `phalanxBonus`, `isPressedToSea` → `drown`, `tryThrowJavelin`, `canAdvance` (hold line), `blockedByAlly` (ranks), `fire`, `takeDamage(amount, attacker, kind)` → `tryBlock` + `auraBonus`, legends |
| `arrow-storm.js` | `arrowStorm`: timer, `start` (needs archers and Greeks), `launchArrow` (from a random archer at a random Greek), `shieldsUp`, `dusk` |
| `waves.js` | `persianWaves`: `start` (size and kind of wave n), `spawnOne`, `onLoss` → `rout` at `breakShare`, `onWhipped` (rallied men join the next wave), `pause` between waves, `nightfall` / `dawn`; on the last day every wave is a pincer: `spawnOne` puts `LAST_DAY_REAR_SHARE` of its men in the rear (`flank`, `WAVE_KINDS.rear` weights) |
| `othismos.js` | `othismos.update`: per lane, if the Greek and Persian fronts are within `PUSH_CONTACT`, sums `weight` (`PUSH_WEIGHT[team][type]` or `PUSH_HERO_WEIGHT`, × stamina) of each mass within `PUSH_DEPTH` and shifts both masses by `PUSH_SPEED × (difference / total)` (≤ `PUSH_MAX`); never pushes the Greeks into the Wall; `push[lane]` keeps the last speed |
| `campaign.js` | `campaign`: `day`, `night`, `clock`, `darkness`, `timeLeft`, `lastDay`, `betrayalNight`; `nightfall` (Persians withdraw) and `dawn` (Greeks healed, next day) |
| `commands.js` | `commands`: `trigger(id)` (`feign`/`wall`/`charge`, keys in `COMMAND_KEYS`, only while Leonidas lives), `cooldown`/`timer` per order, getters `feigning`, `counterattack`, `greekDamage`, `greekPush`, `holdLineShift`; `startFeign` sets `disorderTimer` on Persians near the front |
| `progress.js` | `progress`: saved `glory`, `levels` (agoge), `trial`/`unlockedTrial`, `records` (`load`/`save`/`reset`, key `PROGRESS_STORAGE_KEY`); per battle `battleTrial`, `perks`, `choice` (`offerChoice`, `choose`, keys 1–4 in a capture listener), `result` (`finishBattle`: rating, glory, records, trial unlock), `buy`, `setTrial`; bonus getters used by the game: `greekBlock`, `greekDamage`, `reserveBonus`, `leonidasHealth`, `orderCooldown`, `greekPush`, `phalanxFactor`, `helotDamage`, `rearShare`, `persianDamage`, `waveGrowth`, `extraLimit` |
| `player.js` | `player`: `enabled`, `takeControl` (any of `CONTROL_KEYS` or a click on the canvas), `toggle` (key 3), `summon` → `GroundUnit.deployHero`, input state (`keys`, `mouseX/Y` in world px, `striking`, `shield`, `takeLaneRequest`, `takeThrowRequest`), message |
| `hints.js` | `HINTS` (id, text, `when()`), `hints.update` shows each once per battle for the first `HINT_BATTLES` battles |
| `agoge.js` | `agogePanel` (key 4): DOM panel with glory, trial selector, upgrade buttons and records; while it is open after a battle, the restart countdown waits |
| `battle.js` | `GroundSpawner` (per team and lane, `SPAWN_INTERVAL[team]`; Persians get only slingers and archers), `battle` (`update`, `render`, `checkDefeat`, `restart`, `deployInitialForces`, `topScores`, `applySettings`, `handleResize`), main `loop`; the first battle deploys on the first frame |

## Flow
`loop` → `battle.update` (campaign clock, spawners (no Persians at night), Persian waves, arrow storm, units, projectiles, particles) → `battle.render` (camera transform `world.scale`, background, units by lane, particles, dusk/night, night fires, projectiles over the dusk, banners, HUD).

## Combat
- **Melee** (`INFANTRY`, `ELITE`): the nearest enemy within `stats.range` (`MELEE_REACH`) is struck directly (`strike` → `takeDamage(..., 'melee')`). The warrior stops at `MELEE_STOP` from the enemy, or `RANK_SPACING` behind a melee ally (`blockedByAlly`), so the second rank reaches too. Greeks never advance past `world.holdLine()`.
- **Javelins**: only units with `stats.javelin` (Greeks) throw them, when an enemy is between `JAVELIN_MIN_RANGE` and `JAVELIN_RANGE`. They fly a low arc (`Movement.javelinShot`).
- **Ranged** (`SLINGER`, `ARCHER`): they stand and shoot while a target is in range. If `COUNTER_FIRE[team]`, they shoot enemy slingers and archers in range first (`findGroundTarget(range, min, rangedOnly = true)`), then the nearest enemy. Helot slingers (320) out-range Persian slingers (190) and archers (240); both stop that close to the phalanx, so helots reach them, and javelins reach the slingers. Stones fly straight; arrows fly a high arc and damage a small area.
- **Shields**: `tryBlock(kind)` uses `stats.block` + aura from a legend nearby + phalanx bonus, capped at `BLOCK_CAP`. A routing unit never blocks. Arrows use `block × ARROW_BLOCK_FACTOR`, or `ARROW_SHIELD_BLOCK` while `shieldsUp`.
- **Kills** are credited through `attacker` (melee) or `Projectile.liveOwner` (missiles, area damage).

## Legends
`kills` → `addKill()` → `becomeLegend()`. The threshold, HP, title and perks live in `UNIT_STATS[team][type].legend` and are read through `perk` (null if not legendary): `aura`, `cleave`, `shots`, `damage`, `fire`.

## Stamina, rotation and the shove
Melee units have `stamina` (0..1). `updateStamina` drains it by `STAMINA_DRAIN`/s while `combatTimer` > 0 (set by a strike or a melee hit) and restores it by `STAMINA_RECOVER`/s otherwise; damage is multiplied by `fatigueDamage` and block by `STAMINA_BLOCK_MIN..1`. A Greek in combat below `ROTATE_TIRED` calls `tryRotate`: he swaps places with the nearest ally behind him (within `ROTATE_RANGE`, stamina > `ROTATE_FRESH`); both walk there in `updateSlide` (`slideTarget`) and do not fight meanwhile. Leonidas has no stamina drain. Dawn restores stamina. After a shove carried Greeks past the hold line and no enemy is near, they walk back at `REFORM_SPEED` until they meet the rank behind them.

## Phalanx
Every frame a Greek melee unit counts Greek melee allies on its own or a neighbouring lane closer than `PHALANX_RADIUS` (`phalanx`). Each one adds `PHALANX_BLOCK_PER_ALLY` to its block, up to `PHALANX_MAX_ALLIES`. From `PHALANX_VISUAL_MIN` allies the aspis gets a light rim.

## Persian waves and morale
Persian infantry comes only in waves (`persianWaves`); each unit carries its `waveId`. Wave n has `WAVE_BASE_SIZE + WAVE_GROWTH × (n − 1)` men (capped) plus the men rallied from the previous rout; every `WAVE_IMMORTALS_EVERY`-th wave is the Immortals. When `breakShare` of a wave has fallen, `rout()` sets `routing` on all its men: they run back to camp, do not fight or block, and at `WHIP_LINE_SHARE` the whips send `ROUT_RALLY_SHARE` of them into the next wave. The next wave starts `WAVE_PAUSE` s after the last man of the current one is gone.

**Press into the sea**: a Persian on `PRESS_LANE` who is stuck behind an ally with at least `PRESS_CROWD` allies behind him may be pushed into the gulf (`drown`, counted in `persiansSlain` and `persiansDrowned`).

## Three days
Days 1 and 2 last `DAY_LENGTH` s and end with a night of `NIGHT_LENGTH` s: `persianWaves.nightfall` sets every Persian `routing` (they leave the field), Persian spawners, waves and arrow storms stop, and the sky darkens to `NIGHT_DARKNESS`. At `dawn` every living Greek is healed. In the second night (`betrayalNight`) Ephialtes leads the Immortals over the mountain: a chain of torches crosses the ridge. On day `CAMPAIGN_DAYS` there is no night; at its dawn Leonidas dismisses the allies (the reserve shrinks by `ALLIES_DISMISSED_SHARE`), and every wave is a pincer: `LAST_DAY_REAR_SHARE` of its men spawn at `FLANK_SPAWN_X` with `flank = true` and attack the Greeks from behind.

**Two-way fighting**: melee units turn to the nearest enemy on either side (`facing`) and step toward it (`advance(deltaTime, heading)`, `blockedByAlly(heading)`); a Greek may always step back toward an enemy behind him, but never forward past the hold line.

## Leonidas (player)
`GroundUnit.hero` marks Leonidas: `stats` returns `LEONIDAS_STATS`, he is always `legendary` (perks: aura, cleave, damage), and he is outside the reserve, the limits, the settings and the scoreboard. While `controlled` (`hero && player.enabled`), `update` calls `updatePlayer` instead of the AI; `shieldsUp` and `tryBlock` follow the shield key (`LEONIDAS_SHIELD_BLOCK`). `regenerate` heals him by `LEONIDAS_REGEN` HP/s while at least `LEONIDAS_REGEN_ALLIES` Greeks stand within `LEONIDAS_REGEN_RADIUS` and he has not been wounded for `LEONIDAS_REGEN_DELAY` s (`regenerating` shows `(+)` on the panel). His death sets `battle.leonidasFallen` and ends the battle (`battle.lose`); `battle.restart` always summons him (he is on the field in every battle, AI-controlled until key 3). `Art.drawHeroMarker` and `Art.drawPlayer` draw the marker, health bar, crosshair and panel.

## Orders
`GroundUnit.follower` = a Greek melee unit other than Leonidas. While `commands.feigning`, followers run `updateFeign` (back toward the Wall, no fighting, out of the shove); `disordered` Persians (`disorderTimer`) never block, ignore ranks (`blockedByAlly`) and move `FEIGN_CHASE_SPEED` times faster. During `counterattack` Greek blows (AI and Leonidas) are multiplied by `greekDamage`. Shield wall adds `SHIELD_WALL_BLOCK` in `tryBlock` and stops followers in `canAdvance`; forward moves the hold line by `holdLineShift`; both scale Greek shove weight by `greekPush`. While a feigned retreat runs, no other order can be given.

## Progress
Without the player the Persians must win: AI Leonidas stays `LEONIDAS_AI_HOLD_BACK` behind the hold line (`canAdvance`), the AI never gives orders or picks night cards. Everything that helps the Greeks comes from `progress` getters (agoge levels × night perks) and `commands`. `GroundUnit.maxHealth` and `damageFactor` combine them with veterans (`veteran`, set at dawn) and Leonidas' level (`battle.leonidasLevel`, `checkLevel` on kills). `campaign.nightfall` calls `progress.offerChoice`; the night clock waits while `progress.choice` is open. `battle.lose` / `battle.win` call `progress.finishBattle` once.

## Special Persians, battlefield, weather
`GroundUnit.officer` / `axeman` switch `stats` to `OFFICER_STATS` / `AXEMAN_STATS`. Officers (`OFFICERS_PER_WAVE` per Mede wave, spawned in `spawnOne` outside the wave size) stop `OFFICER_STANDOFF` from the Greeks and whip (`updateOfficerWhip`); an officer's death adds `OFFICER_BREAK` to the wave's `breakBonus`. Axemen set `shieldBreak` on whoever they strike (`tryBlock` × `SHIELD_BREAK_FACTOR`). `persianWaves.checkXerxes` makes the next wave `XERXES_SURGE` bigger every `XERXES_LEAP_EVERY` dead (`leaps`, `jumpTimer` for `Art.drawXerxes`).
`battle.bodies` (added in `destroy`, cleared at dawn) slow `advance` via `bodiesAt`. `battle.wall` (`hp`/`max`, `wallX`, `damageWall`) must be broken by `flank` units (`attackWall`) before they reach the Greeks; dawn repairs `WALL_NIGHT_REPAIR`. `campaign.weather` (`rollWeather` with `random.campaign`) gives `arrowFactor`, `stoneFactor`, `staminaFactor`; `Art.drawWeather` draws it.

## The rear and the Wall
`battle.wallBlocks(lane)` (whole Wall standing, or any lane but `breachLane` after the breach) keeps Greeks at `wallX + WALL_INNER` (`keepInsideWall`) and makes `flank` units outside attack the Wall (`attackWall`) or switch to `breachLane`. A Greek inside the Wall (`atWall`) reaches enemies beyond it with `WALL_STRIKE_REACH` (`reachTo`); helots prefer wall attackers while `battle.wallManned`. Followers ignore rear enemies farther than `REAR_REACT_DISTANCE`, so manning the Wall is the player's order: `commands.startFeign` sets `toWall` when Immortals are present, and `updateFeign` then runs to the Wall. `battle.noteRearLoss` routs the rear detachment after `REAR_SHOCK_KILLS` in `REAR_SHOCK_WINDOW` (`persianWaves.rearBroken` stops rear spawns until the next wave). Under the Forward order each front loss counts `CHARGE_MORALE`. `battle.twoFronts` (rear present and `othismos.contact`) multiplies Greek stamina drain by `TWO_FRONT_DRAIN`.

## Squad, modifiers, daily, achievements, chronicle
A Greek reaching `SQUAD_MIN_KILLS` gets `squadName` (`progress.takeName`); `progress.updateSquad` keeps the living named (up to `SQUAD_MAX`) and `deployInitialForces` brings them back as veterans. `progress.modifiers` (`MODIFIERS`) and the daily trial (`todaySeed`, `dailyModifier`, `random.setSeed`) are fixed per battle in `startBattle` (`battleModifiers`, `battleDaily`); `gloryFactor` adds their glory. `checkAchievements` runs in `finishBattle` (counters `battle.throwKills`, `officersSlain`, `leonidasMinShare`). `progress.note` / `closeDay` collect per-day facts for `chronicle()`.

## Asymmetry and defeat
`battle.greekReserve` starts at `GREEK_RESERVE` (300) and is decremented by every Greek deploy. `checkDefeat` sets `fallenTimer` once the reserve is empty and no Greek is alive; Leonidas' death does the same through `battle.lose`. If the Greeks hold the whole last day (`LAST_DAY_LENGTH` s, counted by `campaign`), `battle.win` sets `victory`, every Persian withdraws and no more Persians spawn. `Art.drawResult` shows either result, and the game restarts after `RESTART_DELAY` or on `R`.

## Where to change X
- Balance numbers → `config.js`
- Campaign length (about 7 min now) → `DAY_LENGTH`, `NIGHT_LENGTH`, `ALLIES_DISMISSED_SHARE`, Persian `damage` in `UNIT_STATS`
- Day and night length → `DAY_LENGTH`, `NIGHT_LENGTH` (config); day logic → `campaign.js`
- Wave size, kinds and morale → `WAVE_*`, `WAVE_KINDS` in `config.js`; wave logic → `waves.js`
- New unit type → const + a row in both `UNIT_STATS` teams + `ENTITY_SETTINGS`/`SPAWN_WEIGHTS` (config), sprite in `art.js`, behaviour in `ground-unit.js`
- New missile → `kind` in `projectile.js`, ballistics in `movement.js`, look in `Art.drawProjectile`
- Visual effect → `effects.js`
