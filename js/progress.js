'use strict';

// Прогрес гравця. Між боями — слава, агоге (постійні покращення), випробування й модифікатори (складність),
// загін ветеранів, досягнення, щоденне випробування й рекорди, збережені в localStorage.
// Усередині бою — нічні картки (гравець обирає одну; ШІ не обирає), рівні Леоніда, ветерани й хроніка бою.
// Усі бонуси Греків читаються звідси через гетери, тож без рішень гравця вони нульові.
const NEW_RECORDS = () => ({ held: 0, leonidasKills: 0, victories: 0, battles: 0, best: '', fallen: [], daily: null });

const progress = {
    glory: 0,
    levels: Object.fromEntries(Object.keys(AGOGE).map(id => [id, 0])),
    // Обране випробування і найвище відкрите.
    trial: 0,
    unlockedTrial: 0,
    records: NEW_RECORDS(),
    // Загін ветеранів: [{ name, kills }]; увімкнені модифікатори; щоденне випробування; здобуті досягнення.
    squad: [],
    modifiers: new Set(),
    daily: false,
    achievements: new Set(),

    // Поточний бій: випробування на момент старту, обрані картки, відкритий вибір карток, підсумок.
    battleTrial: 0,
    battleModifiers: new Set(),
    battleDaily: false,
    // Хроніка: по днях — скільки хвиль зламалось, Перси загинули до кінця дня, стрибки Ксеркса, пролом, нічна картка.
    days: [],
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
                this.squad = saved.squad ?? [];
                this.modifiers = new Set(saved.modifiers ?? []);
                this.daily = saved.daily ?? false;
                this.achievements = new Set(saved.achievements ?? []);
            }
        } catch {
            // Сховище недоступне (приватне вікно тощо) — граємо без збереження.
        }
    },

    save() {
        try {
            localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({
                glory: this.glory, levels: this.levels, trial: this.trial,
                unlockedTrial: this.unlockedTrial, records: this.records, squad: this.squad,
                modifiers: [...this.modifiers], daily: this.daily, achievements: [...this.achievements]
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
        this.records = NEW_RECORDS();
        this.squad = [];
        this.modifiers.clear();
        this.daily = false;
        this.achievements.clear();
        this.save();
    },

    // --- Бонуси (агоге × нічні картки × випробування) ------------------------

    agoge(id) {
        return this.levels[id] * AGOGE[id].value;
    },

    has(perk) {
        return this.perks.has(perk);
    },

    modifier(id) {
        return this.battleModifiers.has(id);
    },

    // Міцність стіни на початку бою (модифікатор «без стіни» — 0).
    get wallMax() {
        return this.modifier('nowall') ? 0 : WALL_HP;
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
        return (1 - this.agoge('strategos')) * (this.has('council') ? PERK_COUNCIL_COOLDOWN : 1) *
            (this.modifier('slow') ? 2 : 1);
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

    // Скільки воїнів типу понад ліміт налаштувань (картка «каміння для ілотів»; модифікатор «без ілотів» — жодного).
    extraLimit(team, type) {
        if (team !== GREEKS || type !== SLINGER) {
            return 0;
        }

        if (this.modifier('nohelots')) {
            return -Infinity;
        }

        return this.has('slings') ? PERK_SLINGS_LIMIT : 0;
    },

    // Множник слави: випробування × модифікатори.
    get gloryFactor() {
        const modifiers = [...this.battleModifiers].reduce((sum, id) => sum + MODIFIERS[id].glory, 0);

        return (1 + TRIAL_GLORY * this.battleTrial) * (1 + modifiers);
    },

    // --- Щоденне випробування ---------------------------------------------------

    // Сьогоднішня дата числом (20261129) — зерно щоденного бою.
    get todaySeed() {
        const now = new Date();

        return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    },

    // Модифікатор щоденного випробування: однаковий для всіх того дня.
    get dailyModifier() {
        const ids = Object.keys(MODIFIERS);

        return ids[this.todaySeed % ids.length];
    },

    // --- Загін ветеранів ----------------------------------------------------------

    // Вільне ім'я для нового героя: не з загону, не серед живих і не з полеглих цього бою.
    takeName() {
        const used = new Set(this.squad.map(member => member.name));

        for (const unit of battle.groundUnits) {
            if (unit.active && unit.squadName) {
                used.add(unit.squadName);
            }
        }

        battle.fallenHeroes.forEach(name => used.add(name));

        const free = SPARTAN_NAMES.filter(name => !used.has(name));

        return free.length > 0 ? free[Math.floor(Math.random() * free.length)] : null;
    },

    // --- Хроніка ---------------------------------------------------------------

    day(number = campaign.day) {
        while (this.days.length < number) {
            this.days.push({ broken: 0, slain: 0, leaps: 0, breach: false, card: null });
        }

        return this.days[number - 1];
    },

    note(event) {
        const day = this.day();

        if (event === 'broken') {
            day.broken++;
        } else if (event === 'leap') {
            day.leaps++;
        } else if (event === 'breach') {
            day.breach = true;
        }
    },

    // Підсумок кінця дня: скільки Персів загинуло за весь бій на цю мить.
    closeDay() {
        this.day().slain = battle.persiansSlain;
    },

    // До трьох рядків хроніки в дусі Геродота.
    chronicle() {
        let before = 0;

        return this.days.map((day, index) => {
            const slain = (day.slain || battle.persiansSlain) - before;
            const parts = [`DAY ${index + 1}: ${slain} Persians fell`];

            before += slain;

            if (day.broken > 0) {
                parts.push(`${day.broken} wave${day.broken > 1 ? 's' : ''} broke`);
            }

            if (day.leaps > 0) {
                parts.push(`Xerxes leapt from his throne${day.leaps > 1 ? ' ' + day.leaps + ' times' : ''}`);
            }

            if (day.breach) {
                parts.push('the Immortals breached the Wall');
            }

            if (day.card) {
                parts.push(`that night: ${day.card}`);
            }

            return parts.join(', ') + '.';
        });
    },

    // --- Бій -----------------------------------------------------------------

    // Новий бій: фіксуємо випробування й модифікатори (щоденний бій — випробування 1, модифікатор дня, зерно дати).
    startBattle() {
        this.battleDaily = this.daily;
        this.battleTrial = this.daily ? 0 : this.trial;
        this.battleModifiers = new Set(this.daily ? [this.dailyModifier] : this.modifiers);
        random.setSeed(this.daily ? this.todaySeed : null);
        this.perks.clear();
        this.days = [];
        this.choice = null;
        this.result = null;
        this.feignsUsed = 0;
    },

    // Ніч: гравцеві пропонують кілька випадкових карток, яких ще не брали в цьому бою.
    offerChoice() {
        if (this.modifier('nocouncil')) {
            return;
        }

        const count = this.levels.council > 0 ? 4 : 3;
        const pool = Object.keys(NIGHT_PERKS).filter(id => !this.perks.has(id) &&
            !(id === 'wall' && this.modifier('nowall')));

        for (let index = pool.length - 1; index > 0; index--) {
            const swap = Math.floor(random.campaign() * (index + 1));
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
        this.day().card = NIGHT_PERKS[id].name;

        if (id === 'wall') {
            battle.wall.max = WALL_HP * (1 + WALL_PERK_BONUS);
            battle.wall.hp = battle.wall.max;
        } else if (id === 'wounded') {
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

    // Кінець бою: рейтинг, слава, рекорди, загін, досягнення, наступне випробування після перемоги.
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

        this.closeDay();

        const base = battle.persiansSlain / GLORY_PER_SLAIN + (day - 1) * GLORY_PER_DAY +
            (won ? GLORY_VICTORY : 0) + battle.leonidasKills * GLORY_PER_LEONIDAS_KILL;
        let glory = Math.round(base * this.gloryFactor);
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

            if (!this.battleDaily && this.battleTrial === this.unlockedTrial) {
                this.unlockedTrial++;
                this.trial = this.unlockedTrial;
                unlocked = true;
            }
        }

        this.updateSquad();

        const achievements = this.checkAchievements(won);

        glory += achievements.length * ACHIEVEMENT_GLORY;

        if (this.battleDaily) {
            const best = this.records.daily?.date === this.todaySeed ? this.records.daily.glory : 0;

            if (glory > best) {
                this.records.daily = { date: this.todaySeed, glory };
                records.push('BEST DAILY');
            }
        }

        this.glory += glory;
        this.save();
        this.result = { rating, glory, records, unlocked, achievements, chronicle: this.chronicle() };
    },

    // Живі герої з іменами (найкращі за вбивствами) стають загоном; полеглі лишаються в пам'яті.
    updateSquad() {
        const alive = battle.groundUnits
            .filter(unit => unit.active && unit.squadName)
            .sort((first, second) => second.kills - first.kills)
            .slice(0, SQUAD_MAX);

        this.squad = alive.map(unit => ({ name: unit.squadName, kills: unit.kills }));
        this.records.fallen = this.records.fallen.concat(battle.fallenHeroes).slice(-12);
    },

    // Нові досягнення цього бою (назви).
    checkAchievements(won) {
        const earned = {
            first: won,
            unbroken: won && battle.leonidasMinShare >= 0.5,
            spear: battle.throwKills >= ACHIEVEMENT_SPEAR_KILLS,
            officers: battle.officersSlain >= ACHIEVEMENT_OFFICERS,
            nofeign: won && this.feignsUsed === 0,
            hundred: battle.leonidasKills >= ACHIEVEMENT_HUNDRED,
            wall: won && this.wallMax > 0 && battle.wall.hp > 0,
            trial3: this.unlockedTrial >= 2,
            squad: this.squad.length >= SQUAD_MAX,
            daily: won && this.battleDaily
        };
        const fresh = Object.keys(earned).filter(id => earned[id] && !this.achievements.has(id));

        fresh.forEach(id => this.achievements.add(id));
        return fresh.map(id => ACHIEVEMENTS[id].name);
    },

    toggleModifier(id) {
        if (this.modifiers.has(id)) {
            this.modifiers.delete(id);
        } else {
            this.modifiers.add(id);
        }

        this.save();
    },

    toggleDaily() {
        this.daily = !this.daily;
        this.save();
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

    const index = Number(keyOf(event)) - 1;

    if (index >= 0 && index < progress.choice.length) {
        progress.choose(index);
        event.stopImmediatePropagation();
        event.preventDefault();
    }
}, true);
