'use strict';

// Прогрес гравця. Між боями — слава, агоге (постійні покращення) і випробування (складність), збережені в localStorage.
// Усередині бою — нічні картки (гравець обирає одну; ШІ не обирає), рівні Леоніда й ветерани.
// Усі бонуси Греків читаються звідси через гетери, тож без рішень гравця вони нульові.
const progress = {
    glory: 0,
    levels: Object.fromEntries(Object.keys(AGOGE).map(id => [id, 0])),
    // Обране випробування і найвище відкрите.
    trial: 0,
    unlockedTrial: 0,
    records: { held: 0, leonidasKills: 0, victories: 0, battles: 0, best: '' },

    // Поточний бій: випробування на момент старту, обрані картки, відкритий вибір карток, підсумок.
    battleTrial: 0,
    perks: new Set(),
    choice: null,
    choiceTimer: 0,
    // Прямокутники карток на екрані (для кліку мишею), заповнює Art.drawPerkChoice.
    cardRects: [],
    result: null,
    feignsUsed: 0,

    load() {
        try {
            const saved = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) || 'null');

            if (saved) {
                this.glory = saved.glory ?? 0;
                Object.assign(this.levels, saved.levels);
                this.trial = saved.trial ?? 0;
                this.unlockedTrial = saved.unlockedTrial ?? 0;
                Object.assign(this.records, saved.records);
            }
        } catch {
            // Сховище недоступне (приватне вікно тощо) — граємо без збереження.
        }
    },

    save() {
        try {
            localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({
                glory: this.glory, levels: this.levels, trial: this.trial,
                unlockedTrial: this.unlockedTrial, records: this.records
            }));
        } catch {
            // Без збереження.
        }
    },

    reset() {
        this.glory = 0;

        for (const id of Object.keys(this.levels)) {
            this.levels[id] = 0;
        }

        this.trial = 0;
        this.unlockedTrial = 0;
        this.records = { held: 0, leonidasKills: 0, victories: 0, battles: 0, best: '' };
        this.save();
    },

    // --- Бонуси (агоге × нічні картки × випробування) ------------------------

    agoge(id) {
        return this.levels[id] * AGOGE[id].value;
    },

    has(perk) {
        return this.perks.has(perk);
    },

    get greekBlock() {
        return this.agoge('shields');
    },

    get greekDamage() {
        return (1 + this.agoge('spears')) * (this.has('sharpen') ? PERK_SHARPEN_DAMAGE : 1);
    },

    get reserveBonus() {
        return this.agoge('muster');
    },

    get leonidasHealth() {
        return this.agoge('vigor') + (this.has('guard') ? PERK_GUARD_HEALTH : 0);
    },

    get orderCooldown() {
        return (1 - this.agoge('strategos')) * (this.has('council') ? PERK_COUNCIL_COOLDOWN : 1);
    },

    get greekPush() {
        return this.has('wall') ? PERK_WALL_PUSH : 1;
    },

    get phalanxFactor() {
        return this.has('drill') ? PERK_DRILL_PHALANX : 1;
    },

    get helotDamage() {
        return this.has('slings') ? PERK_SLINGS_DAMAGE : 1;
    },

    get rearShare() {
        return this.has('scouts') ? PERK_SCOUTS_REAR_SHARE : LAST_DAY_REAR_SHARE;
    },

    get persianDamage() {
        return 1 + TRIAL_PERSIAN_DAMAGE * this.battleTrial;
    },

    get waveGrowth() {
        return WAVE_GROWTH + TRIAL_WAVE_GROWTH * this.battleTrial;
    },

    // Скільки воїнів типу понад ліміт налаштувань (картка «каміння для ілотів»).
    extraLimit(team, type) {
        return team === GREEKS && type === SLINGER && this.has('slings') ? PERK_SLINGS_LIMIT : 0;
    },

    // --- Бій -----------------------------------------------------------------

    startBattle() {
        this.battleTrial = this.trial;
        this.perks.clear();
        this.choice = null;
        this.result = null;
        this.feignsUsed = 0;
    },

    // Ніч: гравцеві пропонують кілька випадкових карток, яких ще не брали в цьому бою.
    offerChoice() {
        const count = this.levels.council > 0 ? 4 : 3;
        const pool = Object.keys(NIGHT_PERKS).filter(id => !this.perks.has(id));

        for (let index = pool.length - 1; index > 0; index--) {
            const swap = Math.floor(Math.random() * (index + 1));
            [pool[index], pool[swap]] = [pool[swap], pool[index]];
        }

        this.choice = pool.slice(0, count);
        this.choiceTimer = PERK_CHOICE_TIME;
    },

    choose(index) {
        const id = this.choice?.[index];

        if (!id) {
            return;
        }

        this.perks.add(id);
        this.choice = null;

        if (id === 'wounded') {
            battle.greekReserve += PERK_WOUNDED_RESERVE;
        } else if (id === 'guard' && player.leonidas) {
            player.leonidas.health = player.leonidas.maxHealth;
        }

        spawnBanner(world.width / 2, world.height * 0.3, NIGHT_PERKS[id].name, LEGEND_COLOR, WAVE_BANNER_LIFE);
    },

    update(deltaTime) {
        if (this.choice) {
            this.choiceTimer -= deltaTime;

            if (this.choiceTimer <= 0) {
                this.choice = null;
            }
        }
    },

    // Кінець бою: рейтинг, слава, рекорди, наступне випробування після перемоги.
    finishBattle() {
        if (this.result) {
            return;
        }

        const won = battle.victory;
        const day = campaign.day;
        let rating = ['D', 'C', 'B'][day - 1] ?? 'B';

        if (won) {
            rating = battle.leonidasKills >= RATING_S_KILLS ? 'S' : 'A';
        }

        const base = battle.persiansSlain / GLORY_PER_SLAIN + (day - 1) * GLORY_PER_DAY +
            (won ? GLORY_VICTORY : 0) + battle.leonidasKills * GLORY_PER_LEONIDAS_KILL;
        const glory = Math.round(base * (1 + TRIAL_GLORY * this.battleTrial));
        const records = [];

        if (battle.elapsed > this.records.held) {
            this.records.held = battle.elapsed;
            records.push('LONGEST HOLD');
        }

        if (battle.leonidasKills > this.records.leonidasKills) {
            this.records.leonidasKills = battle.leonidasKills;
            records.push('MOST KILLS BY LEONIDAS');
        }

        if (!this.records.best || 'SABCD'.indexOf(rating) < 'SABCD'.indexOf(this.records.best)) {
            this.records.best = rating;
            records.push('BEST RATING');
        }

        this.records.battles++;

        let unlocked = false;

        if (won) {
            this.records.victories++;

            if (this.battleTrial === this.unlockedTrial) {
                this.unlockedTrial++;
                this.trial = this.unlockedTrial;
                unlocked = true;
            }
        }

        this.glory += glory;
        this.save();
        this.result = { rating, glory, records, unlocked };
    },

    cost(id) {
        return AGOGE[id].cost[this.levels[id]];
    },

    // Купівля наступного рівня покращення; повертає true, якщо вдалося.
    buy(id) {
        const cost = this.cost(id);

        if (cost === undefined || this.glory < cost) {
            return false;
        }

        this.glory -= cost;
        this.levels[id]++;
        this.save();
        return true;
    },

    setTrial(trial) {
        this.trial = clamp(trial, 0, this.unlockedTrial);
        this.save();
    }
};

progress.load();

// Поки відкриті нічні картки, клавіші 1–4 обирають картку (і не роблять нічого іншого).
window.addEventListener('keydown', event => {
    if (!progress.choice || event.repeat) {
        return;
    }

    const index = Number(event.key) - 1;

    if (index >= 0 && index < progress.choice.length) {
        progress.choose(index);
        event.stopImmediatePropagation();
        event.preventDefault();
    }
}, true);
