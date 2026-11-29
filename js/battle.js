'use strict';

// Кожна команда на кожній лінії має незалежний таймер підкріплень. Перський спавнер дає лише стрільців:
// піхота Персів приходить хвилями (persianWaves).
class GroundSpawner {
    constructor(team, lane) {
        this.team = team;
        this.lane = lane;
        this.reset();
    }

    reset() {
        this.timer = 0.3 + Math.random() * 3.5;
    }

    update(deltaTime) {
        this.timer -= deltaTime;

        if (this.timer > 0) {
            return;
        }

        GroundUnit.deploy(this.team, GroundUnit.randomType(this.team), this.lane);
        this.timer = randomBetween(SPAWN_INTERVAL[this.team]);
    }
}

// Увесь стан бою: пули сутностей, спавнери, рахунок.
const battle = {
    smoke: Array.from({ length: 1000 }, () => new Smoke()),
    projectiles: Array.from({ length: 600 }, () => new Projectile()),
    groundUnits: Array.from({ length: GROUND_UNIT_POOL }, () => new GroundUnit()),
    banners: Array.from({ length: 8 }, () => new Banner()),
    arrowStorm,
    waves: persianWaves,
    campaign,
    othismos,
    slowTimer: 0,
    showScores: false,
    // Скільки Греків ще можуть вийти в прохід, скільки Персів загинуло, скільки секунд тримається прохід.
    greekReserve: GREEK_RESERVE,
    persiansSlain: 0,
    persiansDrowned: 0,
    // Леонід загинув у цьому бою (більше не з'явиться до нового бою) і скільки ворогів він убив.
    leonidasFallen: false,
    leonidasKills: 0,
    // Рівень Леоніда в цьому бою (0 — перший) і повний резерв цього бою (300 + агоге).
    leonidasLevel: 0,
    reserveMax: GREEK_RESERVE,
    // Тіла загиблих на землі: { x, lane, team }.
    bodies: [],
    // Для загону й досягнень: імена полеглих героїв, вбивства кинутим списом Леоніда, убиті офіцери,
    // найменша частка здоров'я Леоніда за бій.
    fallenHeroes: [],
    throwKills: 0,
    officersSlain: 0,
    leonidasMinShare: 1,
    // Фокейська стіна: міцність зараз і найбільша; лінія, де вона проломиться.
    wall: { hp: WALL_HP, max: WALL_HP },
    breachLane: 1,
    // Бій на два фронти зараз; часи загибелі воїнів тилового загону (для його втечі).
    twoFronts: false,
    rearLosses: [],

    // Чи стіна перекриває лінію: ціла — всі лінії, проломлена — всі, крім лінії пролому; без стіни — жодної.
    wallBlocks(lane) {
        return this.wall.max > 0 && (this.wall.hp > 0 || lane !== this.breachLane);
    },

    // Загинув воїн тилового загону: якщо за REAR_SHOCK_WINDOW загинуло REAR_SHOCK_KILLS — загін тікає в гори.
    noteRearLoss() {
        this.rearLosses.push(this.elapsed);
        this.rearLosses = this.rearLosses.filter(time => time > this.elapsed - REAR_SHOCK_WINDOW);

        if (this.rearLosses.length >= REAR_SHOCK_KILLS && !this.waves.rearBroken) {
            this.waves.rearBroken = true;
            this.rearLosses = [];

            for (const unit of this.groundUnits) {
                if (unit.active && unit.flank) {
                    unit.routing = true;
                }
            }

            spawnBanner(this.wallX + 140, world.height * 0.3, 'THE IMMORTALS FLEE TO THE MOUNTAINS!',
                TEAM_COLORS[GREEKS], WAVE_BANNER_LIFE);
        }
    },

    // Хтось із фаланги стоїть на стіні зсередини (тоді ілоти теж б'ють по тих, хто її ламає).
    wallManned: false,

    // Безсмертні біля стіни чи в тилу і водночас фронт у зіткненні.
    updateTwoFronts() {
        this.wallManned = this.groundUnits.some(unit => unit.active && unit.follower && unit.atWall);
        const rear = this.groundUnits.some(unit => unit.active && unit.flank && !unit.routing);

        this.twoFronts = rear && this.othismos.contact.some(Boolean);
    },

    // Де стоїть стіна (центр, як її малює Art.drawWall).
    get wallX() {
        return world.basePosition(GREEKS) - 58;
    },

    addBody(unit) {
        this.bodies.push({ x: unit.x, lane: unit.lane, team: unit.team });

        if (this.bodies.length > BODY_MAX) {
            this.bodies.shift();
        }
    },

    // Скільки тіл під ногами в точці x на лінії lane.
    bodiesAt(x, lane) {
        let count = 0;

        for (const body of this.bodies) {
            if (body.lane === lane && Math.abs(body.x - x) < BODY_RADIUS) {
                count++;
            }
        }

        return count;
    },

    // Удар по стіні; коли міцність скінчилась — пролом.
    damageWall(amount) {
        if (this.wall.hp <= 0) {
            return;
        }

        this.wall.hp = Math.max(0, this.wall.hp - amount);
        spawnDust(this.wallX + 10, world.groundLevel() - 10, 1);

        if (this.wall.hp === 0) {
            progress.note('breach');
            spawnDust(this.wallX, world.laneLevel(this.breachLane) - 8, 20);
            spawnBanner(this.wallX + 120, world.height * 0.3, 'THE WALL IS BREACHED!', TEAM_COLORS[PERSIANS],
                WAVE_BANNER_LIFE);
        }
    },
    elapsed: 0,
    // Бій скінчився (прохід упав або вистояв): секунд до автоматичного перезапуску (0 — бій триває).
    fallenTimer: 0,
    // Греки протрималися останній день — перемога.
    victory: false,
    spawners: Array.from({ length: LANE_OFFSETS.length * 2 }, (_, index) =>
        new GroundSpawner(index % 2, Math.floor(index / 2))),

    get over() {
        return this.fallenTimer > 0;
    },

    update(deltaTime) {
        if (this.over) {
            // Поки гравець у агоге, новий бій не починається.
            if (!agogePanel.open) {
                this.fallenTimer -= deltaTime;
            }

            if (this.fallenTimer <= 0) {
                this.restart();
                return;
            }
        } else {
            this.elapsed += deltaTime;
            this.checkDefeat();
        }

        if (!this.over) {
            this.campaign.update(deltaTime);
        }

        for (const spawner of this.spawners) {
            // Уночі перський табір нікого не висилає.
            // Після перемоги — теж: Ксеркс відступає.
            if (!((this.campaign.night || this.victory) && spawner.team === PERSIANS)) {
                spawner.update(deltaTime);
            }
        }

        player.update(deltaTime);
        progress.update(deltaTime);
        hints.update(deltaTime);
        commands.update(deltaTime);
        this.waves.update(deltaTime);
        this.arrowStorm.update(deltaTime);

        for (const unit of this.groundUnits) {
            if (unit.active) {
                unit.update(deltaTime);
            }
        }

        this.othismos.update(deltaTime);
        this.updateTwoFronts();

        for (const projectile of this.projectiles) {
            if (projectile.active) {
                projectile.update(deltaTime);
            }
        }

        for (const smoke of this.smoke) {
            if (smoke.active) {
                smoke.update(deltaTime);
            }
        }

        for (const banner of this.banners) {
            if (banner.active) {
                banner.update(deltaTime);
            }
        }
    },

    // Поразка: секунди до перезапуску (причину видно з leonidasFallen).
    lose() {
        if (!this.over) {
            this.fallenTimer = RESTART_DELAY;
            progress.finishBattle();
        }
    },

    // Резерв вичерпано і в проході не лишилося жодного Грека — Гарячі ворота впали.
    checkDefeat() {
        if (this.greekReserve > 0) {
            return;
        }

        if (this.groundUnits.some(unit => unit.active && unit.team === GREEKS)) {
            return;
        }

        this.lose();
    },

    // Греки вистояли останній день: Перси відходять, бій закінчується перемогою.
    win() {
        this.victory = true;
        this.fallenTimer = RESTART_DELAY;
        this.waves.nightfall();
        progress.finishBattle();
        spawnBanner(world.width / 2, world.height * 0.25, 'XERXES TURNS BACK', LEGEND_COLOR, WAVE_BANNER_LIFE);
    },

    render(time) {
        context.setTransform(world.scale, 0, 0, world.scale, 0, 0);
        Art.drawBackground(time);

        // Далекі лінії малюються першими, щоб ближні перекривали їх; тіла — під живими.
        for (let lane = 0; lane < LANE_OFFSETS.length; lane++) {
            Art.drawBodies(this.bodies, lane);

            for (const unit of this.groundUnits) {
                if (unit.active && unit.lane === lane) {
                    unit.draw(time);
                }
            }
        }

        for (const smoke of this.smoke) {
            if (smoke.active) {
                smoke.draw();
            }
        }

        Art.drawWeather(this.campaign.weather, time);

        const darkness = Math.max(this.arrowStorm.dusk, this.campaign.darkness);

        if (darkness > 0.01) {
            Art.drawDusk(darkness);
        }

        // Багаття і смолоскипи світять крізь нічну темряву.
        if (this.campaign.darkness > 0.05) {
            Art.drawNight(time, this.campaign.darkness / NIGHT_DARKNESS);
        }

        // Снаряди поверх затемнення: «хмара стріл» має бути видно на тлі темного неба.
        for (const projectile of this.projectiles) {
            if (projectile.active) {
                projectile.draw();
            }
        }

        for (const banner of this.banners) {
            if (banner.active) {
                banner.draw();
            }
        }

        Art.drawHud();

        if (!this.over) {
            Art.drawPlayer(player.leonidas);
        }

        if (progress.choice) {
            Art.drawPerkChoice();
        }

        if (hints.current && !this.over) {
            Art.drawHint(hints.current);
        }

        if (this.showScores) {
            Art.drawScores([this.topScores(GREEKS), this.topScores(PERSIANS)]);
        }

        if (this.over) {
            Art.drawResult();
        }
    },

    // Найкращий рахунок по кожному типу воїна команди: kills / потрібно до легенди.
    topScores(team) {
        const rows = ENTITY_SETTINGS
            .filter(entry => entry.team === team)
            .map(entry => {
                const stats = UNIT_STATS[team][entry.type];

                return { type: entry.type, name: stats.name, kills: 0, needed: stats.legend.kills, legendary: false };
            });

        for (const unit of this.groundUnits) {
            const row = unit.active && !unit.hero && unit.team === team ? rows.find(candidate => candidate.type === unit.type) : null;

            if (row) {
                row.kills = Math.max(row.kills, unit.kills);
                row.legendary = row.legendary || unit.legendary;
            }
        }

        return rows;
    },

    // Початок: фаланга Греків уже стоїть у проході шеренгами, біля табору — перські лучники; піхота прийде першою хвилею.
    deployInitialForces() {
        for (let lane = 0; lane < LANE_OFFSETS.length; lane++) {
            const front = world.holdLine() - lane * 6;

            GroundUnit.deploy(GREEKS, ELITE, lane, front);

            for (let rank = 1; rank <= 2; rank++) {
                GroundUnit.deploy(GREEKS, INFANTRY, lane, front - rank * RANK_SPACING);
            }

            GroundUnit.deploy(GREEKS, SLINGER, lane, front - RANK_SPACING * 2 - SLINGER_HOLD_BACK);
        }

        for (let index = 0; index < 3; index++) {
            GroundUnit.deploy(PERSIANS, ARCHER, index % LANE_OFFSETS.length);
        }

        // Загін ветеранів з минулих боїв стає в перші шеренги, зі своїми іменами й вбивствами.
        progress.squad.forEach((member, index) => {
            const lane = index % LANE_OFFSETS.length;
            const unit = GroundUnit.deploy(GREEKS, ELITE, lane, world.holdLine() - lane * 6 - RANK_SPACING * 0.5);

            if (unit) {
                unit.squadName = member.name;
                unit.kills = member.kills;
                unit.veteran = true;
                unit.legendary = member.kills >= unit.stats.legend.kills;
                unit.health = unit.maxHealth;
            }
        });
    },

    // Новий бій з нуля: повний резерв, чисте поле.
    restart() {
        for (const pool of [this.groundUnits, this.projectiles, this.smoke, this.banners]) {
            for (const entity of pool) {
                entity.active = false;
            }
        }

        for (const spawner of this.spawners) {
            spawner.reset();
        }

        // Спершу прогрес: він задає випробування, модифікатори й зерно щоденного бою (погода, картки).
        progress.startBattle();
        this.arrowStorm.reset();
        this.waves.reset();
        this.campaign.reset();
        this.othismos.reset();
        commands.reset();
        hints.reset();
        this.reserveMax = GREEK_RESERVE + progress.reserveBonus;
        this.greekReserve = this.reserveMax;
        this.leonidasLevel = 0;
        this.bodies = [];
        this.wall.max = progress.wallMax;
        this.wall.hp = this.wall.max;
        this.breachLane = Math.floor(random.campaign() * LANE_OFFSETS.length);
        this.twoFronts = false;
        this.rearLosses = [];
        this.fallenHeroes = [];
        this.throwKills = 0;
        this.officersSlain = 0;
        this.leonidasMinShare = 1;
        this.persiansSlain = 0;
        this.persiansDrowned = 0;
        this.leonidasFallen = false;
        this.leonidasKills = 0;
        this.elapsed = 0;
        this.fallenTimer = 0;
        this.victory = false;
        this.slowTimer = 0;
        this.deployInitialForces();
        // Леонід є в кожному бою: сам б'ється як ШІ, доки гравець не візьме керування (клавіша 3).
        player.summon();
    },

    // Застосовує повзунки: зайвих воїнів прибирає одразу.
    applySettings() {
        for (const entry of ENTITY_SETTINGS) {
            let excess = -settings.counts[entry.id];

            for (const unit of this.groundUnits) {
                if (unit.active && !unit.hero && unit.team === entry.team && unit.type === entry.type) {
                    excess++;

                    if (excess > 0) {
                        unit.active = false;
                    }
                }
            }
        }
    },

    handleResize() {
        world.resize();

        for (const unit of this.groundUnits) {
            if (unit.active) {
                Movement.keepGroundUnitOnField(unit);
            }
        }

        for (const projectile of this.projectiles) {
            if (projectile.active) {
                projectile.refreshImpactLevel();
            }
        }
    }
};

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------

let lastTime = performance.now();

function loop(now) {
    const deltaTime = Math.min((now - lastTime) / 1000, 0.04);
    lastTime = now;
    const time = now / 1000;

    // Уповільнення часу при підвищенні до легенди.
    let gameDelta = deltaTime;

    if (battle.slowTimer > 0) {
        battle.slowTimer -= deltaTime;
        gameDelta *= LEGEND_SLOWMO_SCALE;
    }

    battle.update(gameDelta);
    battle.render(time);

    requestAnimationFrame(loop);
}

window.addEventListener('resize', () => battle.handleResize());

// Клавіша 1 — таблиця рахунку до легенди, R — новий бій.
window.addEventListener('keydown', event => {
    if (event.repeat) {
        return;
    }

    const key = keyOf(event);

    if (key === '1') {
        battle.showScores = !battle.showScores;
    } else if (key === 'r') {
        battle.restart();
    }
});

// Перший бій розгортається на першому кадрі, коли вікно вже має справжній розмір.
requestAnimationFrame(now => {
    lastTime = now;
    world.resize();
    battle.restart();
    loop(now);
});
