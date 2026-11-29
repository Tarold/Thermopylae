# Thermopylae

An ASCII auto-battler on an HTML5 canvas: 300 Greeks hold the Hot Gates against the endless Persian host (480 BC). It is a fork of [Battleground](https://github.com/Tarold/Battleground), rebuilt for the ancient setting: no aircraft, no guns. Spears, shields, javelins, slings and arrows decide the fight.

Written in plain JavaScript, with no frameworks, no build step and no dependencies.

**[▶ Play in the browser](https://tarold.github.io/Thermopylae/)**

## How the battle plays

- **The pass.** Three lanes squeezed between the cliffs of Mount Kallidromos and the Malian Gulf. The Phocian Wall stands behind the Greeks, and the Persian camp sits on the right.
- **The phalanx.** Greek spearmen march to the narrowest point of the pass (`HOLD_LINE_SHARE`) and hold it. They form ranks: the first two ranks reach the enemy with their spears, and the ranks behind them throw javelins over their heads.
- **Othismos (the shove).** Where the fronts meet, both masses push: the Greeks with the weight of their shields, the Persians with the depth of their column. The front slides toward the weaker side; a strong wave can drive the Greeks back toward the Wall, a tired wave gets shoved down the pass. When the enemy is gone, the Greeks step back to their line.
- **Fatigue and rotation.** Men in the fight tire: they hit softer, block worse and look paler. A worn-out Greek in the front rank swaps places with a fresh man behind him, so the phalanx keeps shuffling, as the Greeks really did. Persians do not rotate; fresh waves replace them. Leonidas never tires.
- **The phalanx.** Greeks who stand shoulder to shoulder (on their own or a neighbouring lane) block more often: up to +16% with four men around them. Their shields get a light rim. A man out of formation fights alone.
- **Persian waves.** Xerxes throws in one contingent after another: *Medes and Kissians*, growing with every wave, and every fourth wave *the Immortals*. Slingers and archers keep coming from the camp between waves.
- **Morale and rout.** When three quarters of a wave have fallen (85% for the Immortals), the rest break and run back to camp with their backs to the spears, unable to block. At the camp the officers' whips drive most of them back into the next wave.
- **Press into the sea.** On the lane by the gulf, men crammed in the Persian column are sometimes pushed into the water and drown.
- **Three days.** As in Herodotus, the battle lasts three days, about 7 minutes in all. Days 1 and 2 (80 s each) end at dusk: the Persians withdraw to their camp, campfires burn, and at dawn the surviving Greeks are rested and whole again. In the second night a chain of torches crosses the mountain: *Ephialtes leads the Immortals over the path*. On day 3 there is no night. At dawn Leonidas dismisses the allies (the reserve shrinks by 40%), and every wave closes in like pincers: half of it comes from the front, half are Immortals **from the rear**, by the Phocian Wall. The Greeks turn to fight on both sides.
- **Without you, Persia wins.** The Persians are stronger: left alone, Leonidas waits behind the phalanx and the army falls. Every chance to hold comes from your decisions: leading Leonidas, giving orders, choosing at night and spending glory between battles.
- **Council by the fire.** Each night you choose one of three cards (four with War Council) for the rest of the battle: repair the Wall, stones for the helots, tend the wounded, scouts on the path, drill the phalanx, sharpen the spears, council of war, the king's guard. Press `1`–`4` or click a card. While you think, the night waits (up to 20 s); if you don't choose, you get nothing.
- **Leonidas grows, the men harden.** Leonidas levels up at 10, 25, 45, 70 and 100 kills: more HP, harder blows, faster spear throws. Greeks who live through a day become veterans (more HP and damage, a light bar over the helmet).
- **The Persians learn.** Each feigned retreat in a battle fools fewer of them, and they answer a shield wall with an arrow storm.
- **Glory, agoge and trials.** Every battle, lost or won, earns glory (Persians slain, days held, victory, Leonidas' kills) and a rating from S to D. Spend glory in the **agoge** (`4`): bronze shields, spear drill, a larger muster, the king's vigor, strategos (shorter order cooldowns), war council (a fourth card). A victory unlocks the next **trial**: Persians hit 12% harder and come in bigger waves per level, and glory grows by 25%. **Modifiers** (no helots, no wall, no night council, slow orders) make a battle harder for +25% glory each. The **daily trial** gives everyone the same weather, cards and modifier on a given day; your best daily glory is kept. Ten **achievements** add 50 glory each. After every battle a short **chronicle** tells each day: Persians slain, waves broken, Xerxes' leaps, the breach, the card chosen at night. Progress, records, squad and achievements are saved in your browser.
- **Officers, axemen and Xerxes.** Every wave of Medes brings two officers with whips who stay behind their men; kill one (a thrown spear is ideal) and the wave breaks sooner. From wave 3, Saka axemen without shields shatter the shield of whoever they hit for 8 s — kill them first or lock shields. Xerxes watches from his throne above the camp; every 120 Persian dead he leaps up (Herodotus VII.212) and his next wave is 40% bigger.
- **A battlefield that changes.** The dead stay where they fall and slow anyone who walks over them, so a wall of bodies grows at the front (they are buried each night). The Phocian Wall now has strength: on day 3 the Immortals from the rear must break it first; it is patched each night, and the "Repair the Wall" card rebuilds it stronger. Each day brings weather: clear sky, rain (arrows weaker), sea fog (arrows and stones weaker) or scorching heat (men tire faster).
- **The rear and the Wall.** On day 3 the Immortals from the rear must first break the Phocian Wall. Your phalanx holds its front and ignores them until they are close, so defending the Wall is your call:
  - `Q` becomes **"TO THE WALL!"** when the Immortals are at the Wall or behind you: the phalanx falls back all the way to the Wall, and its "turn and strike" hits the nearest enemy on either side.
  - Greeks standing at the Wall strike the Immortals **over the parapet**, while those can only hack at the stones; the helots join in with stones.
  - Kill 10 of the rear detachment within 10 s and the rest **flee to the mountains**: no more Immortals from the rear until the next wave.
  - The Wall breaks on **one lane** (a crack shows where); after the breach the Immortals can only come through that gap, a second narrow pass.
  - `F` **Forward** makes every front kill count double for the wave's morale, so the front wave breaks sooner — a pause to turn to the Wall.
  - The price: while the phalanx is at the Wall, the front is open; and fighting on **two fronts** at once tires the men 1.5× faster (the HUD warns you, and shows the Wall's strength).
- **The squad.** A Greek who kills 5 earns a name (Dienekes, Alpheus, Maron…). The named who live through a battle become your squad: up to five veterans who march into the next battle with their kills. The fallen are remembered in the agoge.
- **Hints.** In your first three battles short hints appear at the right moment (shield under arrows, feigned retreat, healing, officers, axemen, the rear).
- **Victory or death.** Hold the pass through the whole of day 3 (5 minutes, the countdown is at the top) and Xerxes turns back: *the Hot Gates hold*. Left to the AI, the Greeks never win.
- **Asymmetry.** The Greeks have a finite reserve of **300**, and each reinforcement takes one man from it. The Persians have no end. When the reserve is spent and the pass is empty, the Hot Gates fall. The game then shows on which day the pass fell, how long you held, how many waves came and how many Persians fell (and drowned), and starts a new battle.
- **Counter-fire.** Slingers and archers shoot the enemy's slingers and archers first, when they can reach them.
- **Shields.** Every melee hit, stone or arrow can be blocked by a shield. The Spartan *aspis* blocks far more often than the Persian wicker *spara*.
- **"Our arrows will blot out the sun."** Every 14–20 s, all Persian archers loose a mass volley. The sky darkens, and the Greeks raise their shields overhead, stop and wait for it to pass. *"Then we shall fight in the shade."*
- **Play as Leonidas.** The king stands behind the phalanx in every battle and fights on his own until you touch the controls: any of `WASD`, the arrows, `Shift`/`Space` or a click on the field puts him in your hands (`3` hands him back to the AI). He has a gold crest, a marker and a health bar over his head. Easy to learn: walk the whole pass and switch lanes; he thrusts with his spear by himself whenever an enemy is in reach (two at a time); click to throw a spear where you aim (the target is framed in gold); hold the shield to block almost anything. Next to his men (two Greeks close by) he slowly heals, once nobody has wounded him for 3 s: step back behind the front rank to recover. He is not taken from the reserve. **If Leonidas falls, the battle is lost.** 
- **Orders.** While Leonidas lives, you command the army:
  - `Q` **Feigned retreat** (Herodotus VII.211): the Greeks turn and fall back toward the Wall; the Persians nearby break ranks to chase them (no blocking, no ranks, marked `?`). Then the Greeks turn and strike 2.5× harder for 4 s. Cooldown 35 s.
  - `E` **Shield wall**: for 6 s the Greeks stand fast, block 25% more and shove harder. Cooldown 25 s.
  - `F` **Forward**: for 6 s the Greeks may push 90 px past their line and shove harder. Cooldown 30 s.
  The orders and their cooldowns are shown at the bottom left. The AI never gives orders.
- **Legends.** Warriors who rack up kills are promoted, with a slow-motion banner:

  | Unit | Legend | Perk |
  | :--- | :--- | :--- |
  | Hoplite | Polemarch | Shield aura: nearby allies block more often |
  | Spartiate | Hero of Sparta | Each spear thrust hits two enemies |
  | Helot slinger / Persian slinger | — | Two stones per throw |
  | Sparabara | Sparabara captain | Shield aura |
  | Immortal | Immortal champion | Each spear thrust hits two enemies |
  | Archer | Master archer | Three fire arrows per shot |

## Units

| Greeks (left, bronze) | Persians (right, purple) |
| :--- | :--- |
| **Hoplite**: spear, round aspis with a Λ, javelins | **Sparabara**: spear, tall wicker shield |
| **Spartiate**: red crest and cloak, hits harder, blocks more | **Immortal**: tall cap with a gold band, elite spearman |
| **Helot slinger**: stands behind the phalanx, out-ranges Persian slingers | **Slinger**: comes within javelin range of the phalanx |
| none | **Archer**: high arcing arrows from behind the slingers, source of the arrow storm |

## Controls

| Key | Action |
| :--- | :--- |
| `F1` | Show shortcuts |
| `1` | Toggle the scoreboard (best kills per unit type vs. kills needed for legend) |
| `2` | Toggle the settings panel (how many of each unit can be alive at once, per side) |
| `3` | Leonidas: hand him to the AI / take him back (`WASD`, `Shift`, `Space` or a click also take him) |
| `A` / `D` or `←` / `→` | Leonidas: step left / right |
| `W` / `S` or `↑` / `↓` | Leonidas: lane up / down |
| Mouse | Leonidas faces the cursor |
| Click (any button) | Leonidas: throw a spear at the cursor |
| `Shift` / `Space` (hold) | Leonidas: shield (blocks 95%, no attacks, half speed) |
| `Q` | Order: feigned retreat |
| `E` | Order: shield wall |
| `F` | Order: forward |
| `4` | Agoge: upgrades for glory, choose the trial, records |
| `1`–`4` (at night) | Choose a card |
| `R` | Start a new battle |

## Running

Play online at **https://tarold.github.io/Thermopylae/**, or run it locally. There is nothing to install: clone the repository and open `index.html` in a browser.

```bash
git clone https://github.com/Tarold/Thermopylae.git
cd Thermopylae
xdg-open index.html        # macOS: open index.html · Windows: start index.html
```

## Architecture

| File | Responsibility |
| :--- | :--- |
| `js/config.js` | Canvas, camera zoom, world geometry and every balance constant (`UNIT_STATS[team][type]`, spawn rates, arrow storm) |
| `js/movement.js` | Pure math and physics: marching, projectile steps, javelin / sling / arrow ballistics |
| `js/art.js` | Drawing only: the pass, the wall, the camp, warriors, projectiles, HUD and overlays |
| `js/effects.js` | Particles (blood, dust, shield sparks), banners, area damage |
| `js/projectile.js` | Javelins, stones and arrows: flight, hit tests, landing (arrows and javelins stay stuck in the ground) |
| `js/ground-unit.js` | Warriors: melee and ranks, phalanx, rout, press into the sea, javelins, ranged fire, shield blocks, legends |
| `js/arrow-storm.js` | The Persian mass volley |
| `js/waves.js` | Persian waves, morale, rout and the whips |
| `js/othismos.js` | The shove: where the fronts meet, the stronger mass pushes the line |
| `js/campaign.js` | The three days: dusk, night, dawn, the betrayal and the attack from the rear |
| `js/battle.js` | Spawners, the Greek reserve, defeat and restart, the update/render loop |
| `js/player.js` | Player input and Leonidas (taking control, summon, keys and mouse) |
| `js/commands.js` | Leonidas' orders: feigned retreat, shield wall, forward |
| `js/progress.js` | Glory, agoge levels, trials, modifiers, daily trial, squad, achievements, records (saved in localStorage), night cards, chronicle, battle result |
| `js/hints.js` | Hints for the first battles |
| `js/settings.js`, `js/help.js`, `js/agoge.js` | Settings panel, help overlay, agoge panel |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the per-file API.
