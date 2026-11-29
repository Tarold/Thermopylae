'use strict';

// Хвилі перської піхоти. Ксеркс кидав у прохід загін за загоном (Геродот, VII.210–212): спершу мідян і кіссіїв,
// потім Безсмертних. Кожна хвиля має мораль: коли загине breakShare її воїнів, решта тікає до табору,
// а там офіцери з батогами женуть частину утікачів назад — вони приходять з наступною хвилею.
const persianWaves = {
    number: 0,
    kind: WAVE_KINDS.levy,
    size: 0,
    spawnLeft: 0,
    spawnClock: 0,
    lost: 0,
    broken: false,
    whipped: false,
    // Скільки утікачів батоги повернули в строй: вони додаються до наступної хвилі.
    rallied: 0,
    // Офіцери, яких ще треба вивести з поточною хвилею, і на скільки вбиті офіцери знизили поріг утечі.
    officersLeft: 0,
    breakBonus: 0,
    // Ксеркс: скільки разів зіскакував з трону, чи наступна хвиля — його гнів, анімація стрибка.
    leaps: 0,
    surge: false,
    jumpTimer: 0,
    // Тиловий загін цієї хвилі втік у гори: до кінця хвилі з тилу ніхто не приходить.
    rearBroken: false,
    pause: WAVE_FIRST_DELAY,

    reset() {
        this.number = 0;
        this.kind = WAVE_KINDS.levy;
        this.size = 0;
        this.spawnLeft = 0;
        this.lost = 0;
        this.broken = false;
        this.rallied = 0;
        this.pause = WAVE_FIRST_DELAY;
        this.officersLeft = 0;
        this.breakBonus = 0;
        this.leaps = 0;
        this.surge = false;
        this.jumpTimer = 0;
    },

    // Ніч: нові воїни не виходять, усі Перси відходять у табір (а загін з обходу — у гори).
    nightfall() {
        this.spawnLeft = 0;
        this.broken = true;
        this.pause = Infinity;

        for (const unit of battle.groundUnits) {
            if (unit.active && unit.team === PERSIANS) {
                unit.routing = true;
            }
        }
    },

    // Світанок: перша хвиля нового дня — після короткої паузи; утікачі минулого дня вже не повертаються.
    dawn() {
        this.pause = WAVE_FIRST_DELAY;
        this.rallied = 0;
    },

    update(deltaTime) {
        this.jumpTimer = Math.max(0, this.jumpTimer - deltaTime);
        this.checkXerxes();

        if (campaign.night) {
            return;
        }

        if (this.pause > 0) {
            this.pause -= deltaTime;

            if (this.pause <= 0) {
                this.start();
            }

            return;
        }

        if (this.spawnLeft > 0 && !this.broken) {
            this.spawnClock += deltaTime;

            while (this.spawnLeft > 0 && this.spawnClock >= 1 / WAVE_SPAWN_RATE) {
                this.spawnClock -= 1 / WAVE_SPAWN_RATE;
                this.spawnOne();
            }
        }

        // Хвиля скінчилась: усіх вивели на поле (або вона зламалась) і в проході нікого з неї не лишилось.
        if ((this.spawnLeft === 0 || this.broken) && !this.hasMembers()) {
            this.pause = randomBetween(WAVE_PAUSE);
        }
    },

    start() {
        this.number++;
        this.kind = this.number % WAVE_IMMORTALS_EVERY === 0 ? WAVE_KINDS.immortals : WAVE_KINDS.levy;

        const base = Math.min(WAVE_MAX_SIZE, WAVE_BASE_SIZE + progress.waveGrowth * (this.number - 1));
        const scale = this.kind === WAVE_KINDS.immortals ? WAVE_IMMORTALS_SIZE : 1;

        // Гнів Ксеркса: хвиля більша.
        const surge = this.surge ? XERXES_SURGE : 1;

        this.size = Math.round(base * scale * surge) + this.rallied;
        this.officersLeft = this.kind === WAVE_KINDS.levy ? OFFICERS_PER_WAVE : 0;
        this.breakBonus = 0;
        this.rearBroken = false;
        this.rallied = 0;
        this.spawnLeft = this.size;
        this.spawnClock = 0;
        this.lost = 0;
        this.broken = false;
        this.whipped = false;

        // В останній день кожна хвиля — кліщі: частина воїнів (LAST_DAY_REAR_SHARE) — Безсмертні з тилу.
        const pincer = campaign.lastDay ? ' + ' + WAVE_KINDS.rear.name : '';

        const wrath = this.surge ? " — XERXES' WRATH" : '';

        this.surge = false;
        spawnBanner(world.width * 0.6, world.height * 0.22, `WAVE ${this.number}: ${this.kind.name}${pincer}${wrath}`,
            TEAM_COLORS[PERSIANS], WAVE_BANNER_LIFE);
    },

    // Один воїн хвилі на випадкову лінію (в останній день — з шансом LAST_DAY_REAR_SHARE у тилу Греків).
    // Якщо пул чи ліміт повні — спробуємо на наступному кроці.
    spawnOne() {
        const flank = campaign.lastDay && !this.rearBroken && Math.random() < progress.rearShare;
        const weights = flank ? WAVE_KINDS.rear.weights : this.kind.weights;
        const type = Math.random() < weights[0] ? INFANTRY : ELITE;
        const lane = Math.floor(Math.random() * LANE_OFFSETS.length);
        const axeman = !flank && type === INFANTRY && this.number >= AXEMAN_FROM_WAVE && Math.random() < AXEMAN_SHARE;
        const unit = GroundUnit.deploy(PERSIANS, type, lane, null, this.number, flank);

        if (unit) {
            unit.axeman = axeman;
            unit.health = unit.stats.health;
            this.spawnLeft--;
        }

        // Офіцери йдуть у другій половині хвилі, позаду своїх (поза розміром хвилі).
        if (this.officersLeft > 0 && this.spawnLeft <= this.size / 2) {
            const officer = GroundUnit.deploy(PERSIANS, INFANTRY, Math.floor(Math.random() * LANE_OFFSETS.length),
                null, this.number);

            if (officer) {
                officer.officer = true;
                officer.health = OFFICER_STATS.health;
                this.officersLeft--;
            }
        }
    },

    hasMembers() {
        return battle.groundUnits.some(unit => unit.active && unit.waveId === this.number);
    },

    // Загинув воїн поточної хвилі: якщо втрати сягнули breakShare — хвиля ламається.
    onLoss(unit) {
        if (unit.waveId !== this.number || this.broken) {
            return;
        }

        if (unit.officer) {
            battle.officersSlain++;
            this.breakBonus += OFFICER_BREAK;
            spawnBanner(unit.x, unit.y - 45, 'THE OFFICER FALLS!', TEAM_COLORS[GREEKS], WAVE_BANNER_LIFE * 0.7);
        } else {
            // Під наказом «Уперед» кожна втрата на фронті б'є по духу хвилі сильніше.
            this.lost += commands.active('charge') && !unit.flank ? CHARGE_MORALE : 1;
        }

        if (this.lost >= this.size * Math.max(0.1, this.kind.breakShare - this.breakBonus)) {
            this.rout();
        }
    },

    // Кожні XERXES_LEAP_EVERY загиблих Ксеркс зіскакує з трону (до XERXES_LEAPS разів): наступна хвиля — його гнів.
    checkXerxes() {
        if (this.leaps >= XERXES_LEAPS || battle.persiansSlain < XERXES_LEAP_EVERY * (this.leaps + 1)) {
            return;
        }

        this.leaps++;
        this.surge = true;
        progress.note('leap');
        this.jumpTimer = 1.5;
        spawnBanner(world.width * 0.7, world.height * 0.2, 'XERXES LEAPS FROM HIS THRONE', TEAM_COLORS[PERSIANS],
            WAVE_BANNER_LIFE);
    },

    rout() {
        progress.note('broken');
        this.broken = true;
        this.spawnLeft = 0;

        let frontX = 0;

        for (const unit of battle.groundUnits) {
            if (unit.active && unit.waveId === this.number) {
                unit.routing = true;
                frontX = frontX === 0 ? unit.x : Math.min(frontX, unit.x);
            }
        }

        spawnBanner(clamp(frontX, world.width * 0.3, world.width * 0.7), world.height * 0.3,
            `${this.kind.name} BREAK AND FLEE!`, TEAM_COLORS[GREEKS], WAVE_BANNER_LIFE);
    },

    // Утікач добіг до табору: батіг повертає його в строй (з шансом ROUT_RALLY_SHARE).
    onWhipped(unit) {
        // Уночі, після перемоги Греків і в загоні з обходу батогів немає: воїн просто зникає з поля.
        if (campaign.night || battle.victory || unit.flank) {
            return;
        }

        spawnWhipCrack(unit.x, unit.y - 16);

        if (Math.random() < ROUT_RALLY_SHARE) {
            this.rallied++;
        }

        if (!this.whipped) {
            this.whipped = true;
            spawnBanner(world.width * 0.8, world.height * 0.3, 'THE WHIPS DRIVE THEM BACK', TEAM_COLORS[PERSIANS],
                WAVE_BANNER_LIFE);
        }
    }
};
