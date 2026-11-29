'use strict';

// Кампанія «три дні». Дні 1 і 2 закінчуються ніччю: Перси відходять, Греки відпочивають.
// У другу ніч Ефіальт показує Безсмертним гірську стежку, і на день 3 вони б'ють з тилу.
// Останній день триває, доки живий хоч один Грек.
const campaign = {
    day: 1,
    night: false,
    // Секунд від початку поточного дня чи ночі.
    clock: 0,
    // Плавне затемнення неба вночі (0..NIGHT_DARKNESS).
    darkness: 0,
    // Погода поточного дня (ключ WEATHER).
    weather: 'clear',

    // Множники погоди: стріли (дощ і туман), каміння (туман), витрата витривалості (спека).
    get arrowFactor() {
        const weather = WEATHER[this.weather];

        return (weather.arrows ?? 1) * (weather.ranged ?? 1);
    },

    get stoneFactor() {
        return WEATHER[this.weather].ranged ?? 1;
    },

    get staminaFactor() {
        return WEATHER[this.weather].stamina ?? 1;
    },

    rollWeather() {
        const entries = Object.entries(WEATHER);
        let choice = random.campaign() * entries.reduce((sum, [, weather]) => sum + weather.weight, 0);

        for (const [id, weather] of entries) {
            choice -= weather.weight;

            if (choice < 0) {
                this.weather = id;
                return;
            }
        }

        this.weather = 'clear';
    },

    get lastDay() {
        return this.day === CAMPAIGN_DAYS;
    },

    // Скільки секунд лишилося до ночі, до світанку або (в останній день) до перемоги.
    get timeLeft() {
        const length = this.night ? NIGHT_LENGTH : this.lastDay ? LAST_DAY_LENGTH : DAY_LENGTH;

        return Math.max(0, length - this.clock);
    },

    // Ніч, коли Безсмертні йдуть стежкою через гору.
    get betrayalNight() {
        return this.night && this.day === CAMPAIGN_DAYS - 1;
    },

    reset() {
        this.day = 1;
        this.night = false;
        this.clock = 0;
        this.darkness = 0;
        this.rollWeather();
    },

    update(deltaTime) {
        const target = this.night ? NIGHT_DARKNESS : 0;

        this.darkness += (target - this.darkness) * Math.min(1, deltaTime * 1.5);
        // Поки гравець обирає нічну картку, ніч не минає.
        if (!(this.night && progress.choice)) {
            this.clock += deltaTime;
        }

        if (!this.night && this.lastDay && this.clock >= LAST_DAY_LENGTH) {
            battle.win();
        } else if (!this.night && !this.lastDay && this.clock >= DAY_LENGTH) {
            this.nightfall();
        } else if (this.night && this.clock >= NIGHT_LENGTH) {
            this.dawn();
        }
    },

    nightfall() {
        this.night = true;
        this.clock = 0;
        persianWaves.nightfall();
        progress.closeDay();
        progress.offerChoice();

        const text = this.betrayalNight
            ? 'EPHIALTES LEADS THE IMMORTALS OVER THE MOUNTAIN'
            : 'NIGHT FALLS. THE PASS STILL HOLDS';

        spawnBanner(world.width / 2, world.height * 0.3, text,
            this.betrayalNight ? TEAM_COLORS[PERSIANS] : TEAM_COLORS[GREEKS], NIGHT_LENGTH * 0.6);
    },

    // Світанок: новий день, Греки відпочили (повне здоров'я).
    dawn() {
        this.night = false;
        this.clock = 0;
        this.day++;

        // Хто пережив день — ветеран (крім Леоніда); усі відпочилі.
        for (const unit of battle.groundUnits) {
            if (unit.active && unit.team === GREEKS) {
                unit.veteran = !unit.hero;
                unit.health = unit.maxHealth;
                unit.stamina = 1;
            }
        }

        persianWaves.dawn();
        this.rollWeather();

        // Мертвих поховали вночі, стіну підлатали.
        battle.bodies = [];
        battle.wall.hp = Math.min(battle.wall.max, battle.wall.hp + battle.wall.max * WALL_NIGHT_REPAIR);

        const text = (this.lastDay
            ? `DAY ${this.day}: THE IMMORTALS ARE BEHIND US`
            : `DAY ${this.day}: XERXES SENDS FRESH TROOPS`) + ` — ${WEATHER[this.weather].name}`;

        spawnBanner(world.width / 2, world.height * 0.3, text,
            this.lastDay ? TEAM_COLORS[PERSIANS] : TEAM_COLORS[GREEKS], WAVE_BANNER_LIFE);

        // Останній день: Леонід відпускає союзників, лишаються спартанці (резерв зменшується).
        if (this.lastDay) {
            battle.greekReserve = Math.floor(battle.greekReserve * (1 - ALLIES_DISMISSED_SHARE));
            spawnBanner(world.width / 2, world.height * 0.3 + 30, 'LEONIDAS DISMISSES THE ALLIES',
                TEAM_COLORS[GREEKS], WAVE_BANNER_LIFE);
        }
    }
};
