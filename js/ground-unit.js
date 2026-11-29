'use strict';

// Воїн на одній із ліній проходу. Тип (INFANTRY/ELITE/SLINGER/ARCHER) і команда задають параметри (UNIT_STATS[team][type]).
// Піхота й еліта б'ються списом зблизька, стають шеренгами (RANK_SPACING) і метають дротики через голови своїх;
// пращники й лучники стоять і стріляють. Греки йдуть лише до найвужчого місця проходу (world.holdLine) і тримають стрій.
class GroundUnit {
    constructor() {
        this.active = false;
        this.type = INFANTRY;
        this.team = GREEKS;
        this.lane = 0;
        this.x = 0;
        this.y = 0;
        this.health = 1;
        this.reload = 0;
        this.javelinReload = 0;
        // Скільки ще триває анімація випаду списом / кидка.
        this.strikeTimer = 0;
        this.throwTimer = 0;
        this.kills = 0;
        // Лічильник «поколінь» слота пулу: снаряди не зараховують вбивства тому, хто з'явився після їхнього пострілу.
        this.generation = 0;
        this.legendary = false;
        this.animationPhase = 0;
        this.aimAngle = 0;
        this.moving = false;
        // Скільки своїх стоїть поруч у строю (лише Греки ближнього бою, рахується щокадру).
        this.phalanx = 0;
        // Номер перської хвилі (0 — не з хвилі: лучники, пращники, Греки) і чи воїн тікає.
        this.waveId = 0;
        this.routing = false;
        // Перс з обходу (день 3): з'являється в тилу Греків і йде праворуч.
        this.flank = false;
        // Куди воїн дивиться і рухається: 1 — праворуч, -1 — ліворуч (до найближчого ворога).
        this.facing = 1;
        // Леонід (герой гравця): власні параметри LEONIDAS_STATS, завжди легенда; regenerating — зараз лікується.
        this.hero = false;
        this.regenerating = false;
        // Секунд від останнього поранення (для лікування Леоніда).
        this.sinceWound = 0;
        // Витривалість 0..1, скільки ще триває «у бою» і куди воїн переходить під час ротації шеренг (null — нікуди).
        this.stamina = 1;
        this.combatTimer = 0;
        this.slideTarget = null;
        // Скільки ще перс без строю (погнався за удаваним відступом Греків).
        this.disorderTimer = 0;
        // Грек пережив день — ветеран (більше здоров'я й шкоди).
        this.veteran = false;
        // Особливі Перси: офіцер із батогом, сакський сокирник; скільки ще розбитий щит; таймер батога.
        this.officer = false;
        this.axeman = false;
        this.shieldBreak = 0;
        this.whipTimer = 0;
        // Ім'я героя (Грек з SQUAD_MIN_KILLS вбивствами або член загону) або null.
        this.squadName = null;
    }

    get stats() {
        if (this.hero) {
            return LEONIDAS_STATS;
        }

        if (this.officer) {
            return OFFICER_STATS;
        }

        return this.axeman ? AXEMAN_STATS : UNIT_STATS[this.team][this.type];
    }

    // Леонідом зараз керує гравець.
    get controlled() {
        return this.hero && player.enabled;
    }

    // Напрямок наступу: Греки йдуть праворуч, Перси ліворуч, а загін з обходу — праворуч, з тилу.
    get direction() {
        return this.team === GREEKS || this.flank ? 1 : -1;
    }

    get melee() {
        return MELEE_TYPES.includes(this.type);
    }

    // Перки легенди або null, якщо воїн звичайний.
    get perk() {
        return this.legendary ? this.stats.legend : null;
    }

    // Греки ближнього бою тримають щити над головою, поки летить «хмара стріл».
    // Леонід під керуванням гравця піднімає щит, коли гравець тримає Shift/Space.
    get shieldsUp() {
        if (this.controlled) {
            return player.shield;
        }

        return this.team === GREEKS && this.melee && battle.arrowStorm.shieldsUp;
    }

    static randomType(team) {
        const weights = SPAWN_WEIGHTS[team];
        let choice = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);

        for (let type = 0; type < weights.length; type++) {
            choice -= weights[type];

            if (choice < 0) {
                return type;
            }
        }

        return INFANTRY;
    }

    // Розгортає воїна у першому вільному слоті пулу (якщо такий є) і повертає його, інакше null.
    // Кожен грецький воїн бере одного з резерву (GREEK_RESERVE); коли резерв порожній — підкріплень немає.
    static deploy(team, type, lane, initialPosition = null, waveId = 0, flank = false) {
        if (team === GREEKS && battle.greekReserve <= 0) {
            return null;
        }

        const limit = settings.limit(team, type) + progress.extraLimit(team, type);
        const alive = battle.groundUnits.filter(candidate =>
            candidate.active && !candidate.hero && candidate.team === team && candidate.type === type).length;

        if (alive >= limit) {
            return null;
        }

        const unit = battle.groundUnits.find(candidate => !candidate.active);

        if (!unit) {
            return null;
        }

        unit.spawn(team, type, lane, initialPosition, waveId, flank);

        if (team === GREEKS) {
            battle.greekReserve--;
        }

        return unit;
    }

    // Леонід: поза резервом і лімітами, одразу легенда з повним здоров'ям.
    static deployHero(lane, x) {
        const unit = battle.groundUnits.find(candidate => !candidate.active);

        if (!unit) {
            return null;
        }

        unit.spawn(GREEKS, ELITE, lane, x, 0, false);
        unit.hero = true;
        unit.legendary = true;
        unit.health = unit.maxHealth;
        spawnLegendEffect(unit.x, unit.y, LEONIDAS_STATS.name);

        return unit;
    }

    spawn(team, type, lane, initialPosition, waveId, flank) {
        this.active = true;
        this.hero = false;
        this.generation++;
        this.team = team;
        this.type = type;
        this.lane = lane;
        this.flank = flank;
        this.facing = this.direction;
        const origin = flank ? FLANK_SPAWN_X : world.basePosition(team);

        this.x = initialPosition === null ? origin + (Math.random() - 0.5) * 18 : initialPosition;
        this.y = world.laneLevel(lane);
        this.health = this.stats.health;
        this.reload = 0.3 + Math.random();
        this.javelinReload = 1 + Math.random() * 3;
        this.strikeTimer = 0;
        this.throwTimer = 0;
        this.kills = 0;
        this.legendary = false;
        this.animationPhase = Math.random() * 10;
        this.aimAngle = this.facing === 1 ? 0 : Math.PI;
        this.moving = false;
        this.phalanx = 0;
        this.waveId = waveId;
        this.routing = false;
        this.stamina = 1;
        this.combatTimer = 0;
        this.slideTarget = null;
        this.disorderTimer = 0;
        this.veteran = false;
        this.officer = false;
        this.axeman = false;
        this.shieldBreak = 0;
        this.whipTimer = randomBetween(OFFICER_WHIP_TIME);
        this.squadName = null;
    }

    // Найбільше здоров'я: Леонід — з агоге, нічною карткою й рівнями; ветерани — × VETERAN_HEALTH.
    get maxHealth() {
        if (this.hero) {
            return LEONIDAS_STATS.health + progress.leonidasHealth + battle.leonidasLevel * LEONIDAS_LEVEL_HEALTH;
        }

        const base = this.legendary ? this.stats.legend.health : this.stats.health;

        return base * (this.veteran ? VETERAN_HEALTH : 1);
    }

    // Множник шкоди від прогресу: Греки — агоге, картки, ветеранство, рівні Леоніда; Перси — випробування.
    get damageFactor() {
        if (this.team === PERSIANS) {
            return progress.persianDamage;
        }

        const veteran = this.veteran ? VETERAN_DAMAGE : 1;
        const level = this.hero ? 1 + LEONIDAS_LEVEL_DAMAGE * battle.leonidasLevel : 1;

        return progress.greekDamage * veteran * level * commands.greekDamage;
    }

    get disordered() {
        return this.disorderTimer > 0;
    }

    // Грецький воїн ближнього бою (не Леонід), якого стосуються накази.
    get follower() {
        return this.team === GREEKS && this.melee && !this.hero;
    }

    // Наскільки втома зменшує шкоду (STAMINA_DAMAGE_MIN..1).
    get fatigueDamage() {
        return STAMINA_DAMAGE_MIN + (1 - STAMINA_DAMAGE_MIN) * this.stamina;
    }

    // attacker — сутність, якій зараховується вбивство (може бути null); kind — чим влучили ('melee', 'javelin', 'stone', 'arrow').
    takeDamage(amount, attacker = null, kind = 'melee') {
        if (kind === 'melee') {
            this.combatTimer = STAMINA_COMBAT_TIME;
        }

        if (this.tryBlock(kind)) {
            spawnSpark(this.x + this.facing * ASPIS_X, this.y - 8, -this.facing);
            return;
        }

        this.health -= amount;
        this.sinceWound = 0;
        spawnBlood(this.x, this.y - 8, -this.facing, 3);

        if (this.health <= 0) {
            this.destroy();

            if (attacker?.hero && kind === 'javelin') {
                battle.throwKills++;
            }

            if (attacker && attacker.team !== this.team) {
                attacker.addKill(this.stats.killValue);
            }
        }
    }

    // Щит: стріли без піднятого щита блокуються гірше (ARROW_BLOCK_FACTOR), з піднятим — з шансом ARROW_SHIELD_BLOCK.
    // Хто тікає, повернувся до ворога спиною і не блокує зовсім. Фаланга й аура додають до блоку (до BLOCK_CAP).
    tryBlock(kind) {
        if (this.stats.block === 0 || this.routing || this.disordered) {
            return false;
        }

        if (this.controlled && player.shield) {
            return Math.random() < LEONIDAS_SHIELD_BLOCK;
        }

        const fatigue = STAMINA_BLOCK_MIN + (1 - STAMINA_BLOCK_MIN) * this.stamina;
        const wall = this.team === GREEKS
            ? (commands.active('wall') ? SHIELD_WALL_BLOCK : 0) + progress.greekBlock
            : 0;
        const broken = this.shieldBreak > 0 ? SHIELD_BREAK_FACTOR : 1;
        const block = Math.min(BLOCK_CAP,
            ((this.stats.block + this.auraBonus() + this.phalanxBonus()) * fatigue + wall) * broken);
        let chance = block;

        if (kind === 'arrow') {
            chance = this.shieldsUp ? ARROW_SHIELD_BLOCK : block * ARROW_BLOCK_FACTOR;
        }

        return Math.random() < chance;
    }

    // Легенда з аурою (полемарх) додає бонус до блоку союзникам своєї лінії поруч; бонуси не сумуються.
    auraBonus() {
        let bonus = 0;

        for (const ally of battle.groundUnits) {
            const aura = ally.active && ally.team === this.team && ally.lane === this.lane ? ally.perk?.aura : 0;

            if (aura && Math.abs(ally.x - this.x) < AURA_RADIUS) {
                bonus = Math.max(bonus, aura);
            }
        }

        return bonus;
    }

    // Леонід біля свого війська, якщо його кілька секунд не ранили, повільно відновлює здоров'я (до максимуму).
    regenerate(deltaTime) {
        this.sinceWound += deltaTime;

        let allies = 0;

        for (const ally of battle.groundUnits) {
            if (ally !== this && ally.active && ally.team === GREEKS && Math.abs(ally.lane - this.lane) <= 1 &&
                Math.abs(ally.x - this.x) < LEONIDAS_REGEN_RADIUS) {
                allies++;
            }
        }

        this.regenerating = allies >= LEONIDAS_REGEN_ALLIES && this.sinceWound >= LEONIDAS_REGEN_DELAY &&
            this.health < this.maxHealth;

        if (this.regenerating) {
            this.health = Math.min(this.maxHealth, this.health + LEONIDAS_REGEN * deltaTime);
        }
    }

    phalanxBonus() {
        return Math.min(this.phalanx, PHALANX_MAX_ALLIES) * PHALANX_BLOCK_PER_ALLY * progress.phalanxFactor;
    }

    // Скільки грецьких воїнів ближнього бою стоїть пліч-о-пліч: на своїй або сусідній лінії, ближче за PHALANX_RADIUS.
    countPhalanx() {
        let count = 0;

        for (const ally of battle.groundUnits) {
            if (ally !== this && ally.active && ally.team === GREEKS && ally.melee &&
                Math.abs(ally.lane - this.lane) <= 1 && Math.abs(ally.x - this.x) < PHALANX_RADIUS) {
                count++;
            }
        }

        return count;
    }

    addKill(value = 1) {
        if (!this.active) {
            return;
        }

        this.kills += value;

        if (this.hero) {
            battle.leonidasKills = this.kills;
            this.checkLevel();
            return;
        }

        // Грек, що набрав SQUAD_MIN_KILLS вбивств, стає героєм з іменем (кандидат у загін).
        if (this.team === GREEKS && !this.squadName && this.kills >= SQUAD_MIN_KILLS) {
            this.squadName = progress.takeName();
        }

        if (!this.legendary && this.kills >= this.stats.legend.kills) {
            this.becomeLegend();
        }
    }

    // Леонід набрав вбивств на новий рівень: +здоров'я (і лікування на стільки ж), +шкода, швидший кидок списа.
    checkLevel() {
        const level = LEONIDAS_LEVEL_KILLS.filter(kills => this.kills >= kills).length;

        if (level > battle.leonidasLevel) {
            battle.leonidasLevel = level;
            this.health = Math.min(this.maxHealth, this.health + LEONIDAS_LEVEL_HEALTH);
            spawnBanner(this.x, this.y - 50, `LEONIDAS — LEVEL ${level + 1}`, LEGEND_COLOR, WAVE_BANNER_LIFE * 0.7);
        }
    }

    becomeLegend() {
        this.legendary = true;
        this.health = this.stats.legend.health ?? this.health;
        spawnLegendEffect(this.x, this.y, this.stats.legend.title);
    }

    destroy() {
        this.active = false;
        battle.addBody(this);

        if (this.squadName) {
            battle.fallenHeroes.push(this.squadName);
        }

        if (this.flank) {
            battle.noteRearLoss();
        }
        spawnBlood(this.x, this.y - 6, -this.facing, 8);
        spawnDust(this.x, this.y, 5);

        if (this.team === PERSIANS) {
            battle.persiansSlain++;
            persianWaves.onLoss(this);
        }

        // Загибель Леоніда — кінець бою (поразка).
        if (this.hero) {
            battle.leonidasFallen = true;
            player.enabled = false;
            battle.lose();
        }
    }

    // Перса зіштовхнули в затоку: падає з бризками, рахується як загиблий.
    drown() {
        this.active = false;
        spawnSplash(this.x, world.groundLevel() + 14);
        battle.persiansSlain++;
        battle.persiansDrowned++;
        persianWaves.onLoss(this);
    }

    update(deltaTime) {
        this.y = world.laneLevel(this.lane);
        this.reload -= deltaTime;
        this.javelinReload -= deltaTime;
        this.strikeTimer = Math.max(0, this.strikeTimer - deltaTime);
        this.throwTimer = Math.max(0, this.throwTimer - deltaTime);
        this.disorderTimer = Math.max(0, this.disorderTimer - deltaTime);
        this.shieldBreak = Math.max(0, this.shieldBreak - deltaTime);
        this.moving = false;

        if (this.team === GREEKS && this.melee) {
            this.phalanx = this.countPhalanx();
        }

        if (this.hero) {
            this.regenerate(deltaTime);
            battle.leonidasMinShare = Math.min(battle.leonidasMinShare, this.health / this.maxHealth);
        } else if (this.melee) {
            this.updateStamina(deltaTime);
        }

        if (this.slideTarget !== null) {
            this.updateSlide(deltaTime);
        } else if (this.follower && commands.feigning) {
            this.updateFeign(deltaTime);
        } else if (this.controlled) {
            this.updatePlayer(deltaTime);
        } else if (this.routing) {
            this.updateRout(deltaTime);
        } else if (this.melee) {
            this.updateMelee(deltaTime);
        } else {
            this.updateRanged(deltaTime);
        }

        if (this.active) {
            this.keepInsideWall();
        }
    }

    // --- Stamina and rank rotation -----------------------------------------

    updateStamina(deltaTime) {
        this.combatTimer = Math.max(0, this.combatTimer - deltaTime);

        const twoFronts = this.team === GREEKS && battle.twoFronts ? TWO_FRONT_DRAIN : 1;
        const change = this.combatTimer > 0 ? -STAMINA_DRAIN * campaign.staminaFactor * twoFronts : STAMINA_RECOVER;

        this.stamina = clamp(this.stamina + change * deltaTime, 0, 1);

        if (this.team === GREEKS && this.combatTimer > 0 && this.stamina < ROTATE_TIRED && this.slideTarget === null) {
            this.tryRotate();
        }
    }

    // Утомлений грецький воїн першої шеренги міняється місцями з найближчим свіжим воїном позаду.
    tryRotate() {
        let partner = null;
        let partnerDistance = ROTATE_RANGE;

        for (const ally of battle.groundUnits) {
            if (!ally.active || ally === this || ally.hero || ally.team !== GREEKS || !ally.melee ||
                ally.lane !== this.lane || ally.slideTarget !== null || ally.stamina < ROTATE_FRESH) {
                continue;
            }

            const behind = (this.x - ally.x) * this.facing;

            if (behind > 0 && behind < partnerDistance) {
                partner = ally;
                partnerDistance = behind;
            }
        }

        if (partner) {
            this.slideTarget = partner.x;
            partner.slideTarget = this.x;
            partner.facing = this.facing;
        }
    }

    // Перехід на нове місце під час ротації: воїн іде крізь своїх і не б'ється.
    updateSlide(deltaTime) {
        const step = ROTATE_SPEED * deltaTime;
        const distance = this.slideTarget - this.x;

        this.moving = true;
        this.aimAngle = this.facing === 1 ? -0.35 : -Math.PI + 0.35;

        if (Math.abs(distance) <= step) {
            this.x = this.slideTarget;
            this.slideTarget = null;
        } else {
            this.x += Math.sign(distance) * step;
        }
    }

    // Удаваний відступ: воїн розвертається й біжить до стіни (не ближче за PUSH_WALL_MARGIN), не б'ючись.
    // Коли тил атакують, відступ іде аж до стіни («до стіни!»), щоб ударити по Безсмертних.
    updateFeign(deltaTime) {
        const limit = commands.toWall ? battle.wallX + WALL_INNER : world.basePosition(GREEKS) + PUSH_WALL_MARGIN;

        this.facing = -this.direction;
        this.aimAngle = this.facing === 1 ? -0.35 : -Math.PI + 0.35;
        this.x = Math.max(limit, this.x - FEIGN_SPEED * deltaTime);
        this.moving = true;
    }

    // --- Melee -------------------------------------------------------------

    // Воїн ближнього бою: розвертається до найближчого ворога (з будь-якого боку, бо на день 3 Перси є й у тилу),
    // б'є його списом у межах досяжності, інакше метає дротик і підходить, поки не впреться в нього чи в спину свого.
    updateMelee(deltaTime) {
        let nearest = this.findGroundTarget(Infinity);

        // Грек тримає фронт: далекий тил (Безсмертні за стіною чи в проломі) не відволікає його.
        if (this.follower && nearest?.flank && Math.abs(nearest.x - this.x) > REAR_REACT_DISTANCE) {
            nearest = this.findGroundTarget(Infinity, 0, false, false, true);
        }

        const distance = nearest ? Math.abs(nearest.x - this.x) : Infinity;

        this.facing = nearest ? Math.sign(nearest.x - this.x) || this.direction : this.direction;

        // Безсмертні з тилу, поки стіна перекриває їхню лінію, ламають її (Греків за парапетом не дістають),
        // а після пролому йдуть до нього.
        if (this.flank && this.x < battle.wallX && battle.wallBlocks(this.lane)) {
            if (battle.wall.hp > 0) {
                this.attackWall(deltaTime);
            } else {
                this.lane = battle.breachLane;
            }

            return;
        }

        const reach = this.reachTo(nearest);

        if (distance < reach) {
            this.aimAngle = Math.atan2(Movement.aimPointY(nearest) - (this.y + SPEAR_SHOULDER_Y), nearest.x - this.x);

            if (this.reload <= 0 && !this.shieldsUp) {
                this.strike(nearest, reach);
            }
        } else {
            this.aimAngle = this.facing === 1 ? 0 : Math.PI;

            if (!this.shieldsUp) {
                this.tryThrowJavelin();
            }
        }

        // Тиск заніс грецького воїна за лінію утримання, а ворога поруч уже немає — повертається в стрій.
        // Офіцер не лізе в бій: стоїть позаду своєї хвилі й час від часу хльоскає батогом.
        if (this.officer && distance < OFFICER_STANDOFF && distance > reach) {
            this.updateOfficerWhip(deltaTime);
            return;
        }

        // Відходить, доки не впреться в наступну шеренгу (RANK_SPACING).
        if (this.follower && distance > MELEE_REACH * 1.5 &&
            this.x > world.holdLine() + commands.holdLineShift + 2) {
            if (!this.blockedByAlly(-1)) {
                this.x -= REFORM_SPEED * deltaTime;
                this.moving = true;
            }

            return;
        }

        if (distance > MELEE_STOP && !this.shieldsUp && this.throwTimer === 0 && this.canAdvance(this.facing)) {
            if (!this.blockedByAlly(this.facing)) {
                this.advance(deltaTime, this.facing);
            } else if (this.isPressedToSea() && Math.random() < PRESS_DROWN_RATE * deltaTime) {
                this.drown();
            }
        }
    }

    // Чи воїн стоїть на стіні зсередини (захисник).
    get atWall() {
        return this.team === GREEKS && battle.wall.hp > 0 && this.x - battle.wallX < WALL_INNER + WALL_DEFENDER_ZONE;
    }

    // Досяжність удару по цілі: Грек біля стіни дістає через парапет тих, хто її ламає.
    reachTo(target) {
        if (target && this.atWall && target.x < battle.wallX) {
            return WALL_STRIKE_REACH;
        }

        return this.stats.range;
    }

    // Греки не проходять крізь стіну там, де вона ще стоїть.
    keepInsideWall() {
        const inner = battle.wallX + WALL_INNER;

        if (this.team === GREEKS && this.x < inner && battle.wallBlocks(this.lane)) {
            this.x = inner;
        }
    }

    attackWall(deltaTime) {
        this.facing = 1;
        this.aimAngle = 0;

        if (this.x < battle.wallX - WALL_FRONT) {
            if (!this.blockedByAlly(1)) {
                this.advance(deltaTime, 1);
            }

            return;
        }

        if (this.reload <= 0) {
            this.reload = this.stats.reload * (0.85 + Math.random() * 0.3);
            this.strikeTimer = STRIKE_TIME;
            battle.damageWall(this.stats.damage * this.damageFactor * WALL_DAMAGE_FACTOR);
        }
    }

    updateOfficerWhip(deltaTime) {
        this.whipTimer -= deltaTime;

        if (this.whipTimer <= 0) {
            this.whipTimer = randomBetween(OFFICER_WHIP_TIME);
            this.throwTimer = STRIKE_TIME * 2;
            spawnWhipCrack(this.x + this.facing * 14, this.y - 18);
        }
    }

    // --- Player (Leonidas) ------------------------------------------------

    // Леонід під керуванням гравця: крок A/D, лінія W/S, погляд за курсором, удар ЛКМ, дротик ПКМ, щит Shift/Space.
    // Ходить усім проходом (від тилу до табору), обмеження лінії утримання на нього не діє.
    updatePlayer(deltaTime) {
        // Запит на зміну лінії чекає, доки мине LANE_SWITCH_TIME після попередньої.
        const laneStep = player.laneTimer === 0 ? player.takeLaneRequest() : 0;

        if (laneStep) {
            this.lane = clamp(this.lane + laneStep, 0, LANE_OFFSETS.length - 1);
            this.y = world.laneLevel(this.lane);
            player.laneTimer = LANE_SWITCH_TIME;
        }

        if (player.hasMouse) {
            this.facing = player.mouseX >= this.x ? 1 : -1;
        }

        const step = (player.right ? 1 : 0) - (player.left ? 1 : 0);

        if (step !== 0) {
            const speed = this.stats.speed * (player.shield ? LEONIDAS_SHIELD_SPEED : 1);

            this.x = clamp(this.x + step * speed * deltaTime, FLANK_SPAWN_X, world.width - 40);
            this.moving = true;
        }

        const range = this.atWall && this.facing < 0 ? WALL_STRIKE_REACH : this.stats.range;
        const victims = this.findGroundTargets(range, this.perk.cleave)
            .filter(enemy => Math.sign(enemy.x - this.x) === this.facing);

        this.aimAngle = victims.length > 0
            ? Math.atan2(Movement.aimPointY(victims[0]) - (this.y + SPEAR_SHOULDER_Y), victims[0].x - this.x)
            : (this.facing === 1 ? 0 : Math.PI);

        // Удар списом — сам, щойно ворог у досяжності з того боку, куди Леонід дивиться (і щит опущено).
        if (victims.length > 0 && !player.shield && this.reload <= 0) {
            this.reload = this.stats.reload;
            this.strikeTimer = STRIKE_TIME;

            for (const victim of victims) {
                victim.takeDamage(this.perk.damage * this.damageFactor, this, 'melee');
            }
        }

        player.target = this.findThrowTarget();

        if (player.takeThrowRequest() && !player.shield && this.javelinReload <= 0) {
            const handY = this.y - 12;
            const targetY = world.laneLevel(this.lane) - UNIT_HIT_CENTER_Y;

            this.javelinReload = LEONIDAS_JAVELIN_RELOAD * (1 - LEONIDAS_LEVEL_THROW * battle.leonidasLevel);
            this.launchJavelin(player.mouseX - this.x, targetY - handY, this.lane, LEONIDAS_JAVELIN_DAMAGE);
        }
    }

    // Ворог, у якого влучить кинутий спис: на лінії Леоніда, найближчий до курсора (не далі THROW_PICK_RADIUS)
    // і в межах дальності кидка. Для підсвічування.
    findThrowTarget() {
        if (!player.hasMouse || Math.abs(player.mouseX - this.x) > JAVELIN_RANGE) {
            return null;
        }

        let best = null;
        let bestDistance = THROW_PICK_RADIUS;

        for (const enemy of battle.groundUnits) {
            if (enemy.active && enemy.team !== this.team && enemy.lane === this.lane &&
                Math.abs(enemy.x - player.mouseX) < bestDistance) {
                best = enemy;
                bestDistance = Math.abs(enemy.x - player.mouseX);
            }
        }

        return best;
    }

    // Перс на лінії біля моря, якого в тісняві підпирають свої ззаду.
    isPressedToSea() {
        if (this.team !== PERSIANS || this.lane !== PRESS_LANE) {
            return false;
        }

        let crowd = 0;

        for (const ally of battle.groundUnits) {
            const behind = ally.active && ally.team === PERSIANS && ally.lane === this.lane && ally.melee && !ally.routing
                ? (ally.x - this.x) * -this.direction : 0;

            if (behind > 0 && behind < PRESS_RADIUS) {
                crowd++;
            }
        }

        return crowd >= PRESS_CROWD;
    }

    // Зламана хвиля (або всі Перси на ніч) біжить до табору; біля табору офіцери з батогами повертають утікачів у строй.
    // Загін з обходу відходить назад, у гори, за лівий край поля.
    updateRout(deltaTime) {
        this.facing = -this.direction;
        this.aimAngle = this.facing === 1 ? 0 : Math.PI;
        Movement.retreatGroundUnit(this, ROUT_SPEED_FACTOR, deltaTime);
        this.moving = true;

        if (this.flank ? this.x < FLANK_SPAWN_X - 15 : this.x >= world.width * WHIP_LINE_SHARE) {
            this.active = false;
            persianWaves.onWhipped(this);
        }
    }

    // Удар списом; легенда з cleave зачіпає кількох найближчих ворогів у межах досяжності.
    strike(target, reach = this.stats.range) {
        this.reload = this.stats.reload * (0.85 + Math.random() * 0.3);
        this.strikeTimer = STRIKE_TIME;
        this.combatTimer = STAMINA_COMBAT_TIME;

        const damage = (this.perk?.damage ?? this.stats.damage) * this.fatigueDamage * this.damageFactor;
        const victims = this.perk?.cleave ? this.findGroundTargets(reach, this.perk.cleave) : [target];

        for (const victim of victims) {
            // Сокира розбиває щит, навіть якщо удар прийнято на щит.
            if (this.axeman) {
                victim.shieldBreak = SHIELD_BREAK_TIME;
            }

            victim.takeDamage(damage, this, 'melee');
        }
    }

    // Дротик через голови своїх (лише Греки): коли ворог уже близько, але ще не на відстані списа.
    tryThrowJavelin() {
        if (!this.stats.javelin || this.javelinReload > 0) {
            return;
        }

        const target = this.findGroundTarget(JAVELIN_RANGE, JAVELIN_MIN_RANGE);

        if (!target) {
            return;
        }

        const handY = this.y - 12;

        this.javelinReload = JAVELIN_RELOAD + Math.random() * 2;
        this.launchJavelin(target.x - this.x, Movement.aimPointY(target) - handY, target.lane, JAVELIN_DAMAGE);
    }

    // Кидок дротика з руки на відстань dx (по горизонталі) і dy (по вертикалі) у лінію lane.
    launchJavelin(dx, dy, lane, damage) {
        const shot = Movement.javelinShot(dx, dy);

        this.throwTimer = STRIKE_TIME * 1.5;

        Projectile.fire({
            x: this.x + this.facing * 4,
            y: this.y - 12,
            velocityX: shot.velocityX,
            velocityY: shot.velocityY,
            gravity: shot.gravity,
            team: this.team,
            owner: this,
            damage,
            kind: 'javelin',
            targetLane: lane,
            life: 3
        });
    }

    // Греки не заходять далі найвужчого місця проходу; пращники стоять позаду фаланги.
    // Назад, до ворога в тилу (heading −1), Грек іти може.
    // Під наказом «стіна щитів» Греки стоять, під наказом «уперед» лінія утримання зсувається на CHARGE_DISTANCE.
    // Леонід без гравця стоїть за фалангою (LEONIDAS_AI_HOLD_BACK від лінії) і б'є лише тих, хто до нього дійшов:
    // перемоги без рішень гравця не буває.
    canAdvance(heading = this.direction) {
        if (this.team === PERSIANS || heading < 0) {
            return true;
        }

        if (this.hero) {
            return this.x < world.holdLine() - LEONIDAS_AI_HOLD_BACK;
        }

        if (this.follower && commands.active('wall')) {
            return false;
        }

        const limit = world.holdLine() + (this.melee ? commands.holdLineShift : -SLINGER_HOLD_BACK);

        return this.x < limit;
    }

    // Попереду (у напрямку heading) на відстані шеренги стоїть свій воїн ближнього бою — чекаємо в другій шерензі.
    blockedByAlly(heading = this.direction) {
        // Перси без строю не тримають шеренги — товпляться.
        if (this.disordered) {
            return false;
        }

        for (const ally of battle.groundUnits) {
            if (ally === this || !ally.active || ally.team !== this.team || ally.lane !== this.lane ||
                !ally.melee || ally.routing) {
                continue;
            }

            const ahead = (ally.x - this.x) * heading;

            if (ahead > 0 && ahead < RANK_SPACING) {
                return true;
            }
        }

        return false;
    }

    // --- Ranged ------------------------------------------------------------

    // Пращник і лучник стоять і стріляють, поки бачать ціль; лучник не б'є впритул.
    // Ілоти (COUNTER_FIRE[team]) спершу б'ють ворожих стрільців у межах дальності; перські стрільці — по фаланзі.
    updateRanged(deltaTime) {
        const minimum = this.type === ARCHER ? ARCHER_MINIMUM_RANGE : 0;
        // Коли фаланга біля стіни, ілоти насамперед кидають каміння в тих, хто її ламає; далі — стрільці, далі — найближчий.
        const wallAttacker = this.team === GREEKS && battle.wallManned
            ? this.findGroundTarget(this.stats.range, minimum, false, true)
            : null;
        const priority = COUNTER_FIRE[this.team] ? this.findGroundTarget(this.stats.range, minimum, true) : null;
        const target = wallAttacker ?? priority ?? this.findGroundTarget(this.stats.range, minimum);

        this.facing = target ? Math.sign(target.x - this.x) || this.direction : this.direction;

        if (!target) {
            this.aimAngle = this.facing === 1 ? 0 : Math.PI;

            if (this.canAdvance()) {
                this.advance(deltaTime);
            }

            return;
        }

        this.aimAngle = this.type === ARCHER
            ? Math.atan2(-1, target.x > this.x ? 1 : -1)
            : Math.atan2(Movement.aimPointY(target) - this.y, target.x - this.x);

        if (this.reload <= 0) {
            this.fire(target);
        }
    }

    fire(target) {
        const shots = this.perk?.shots ?? 1;
        const archer = this.type === ARCHER;
        const muzzleX = this.x + this.facing * 6;
        const muzzleY = this.y - (archer ? 9 : 12);

        this.reload = this.stats.reload + Math.random() * 0.3;
        this.throwTimer = STRIKE_TIME * 1.5;

        for (let index = 0; index < shots; index++) {
            const offset = shots === 1 ? 0 : index - (shots - 1) / 2;
            const shot = archer
                ? Movement.archerShot(this, target, muzzleY, offset)
                : Movement.slingShot(this, target, muzzleY, offset);

            Projectile.fire({
                x: muzzleX,
                y: muzzleY,
                velocityX: shot.velocityX,
                velocityY: shot.velocityY,
                gravity: shot.gravity,
                explosionRadius: shot.explosionRadius,
                team: this.team,
                owner: this,
                damage: (this.perk?.damage ?? this.stats.damage) * (this.team === GREEKS
                    ? progress.helotDamage
                    : progress.persianDamage) * (archer ? campaign.arrowFactor : campaign.stoneFactor),
                kind: archer ? 'arrow' : 'stone',
                targetLane: target.lane,
                fire: archer && Boolean(this.perk?.fire)
            });
        }
    }

    // Перс без строю біжить швидше (FEIGN_CHASE_SPEED).
    // Тіла під ногами сповільнюють (BODY_SLOW за кожне, не нижче BODY_SLOW_MIN).
    advance(deltaTime, heading = this.direction) {
        const bodies = Math.max(BODY_SLOW_MIN, 1 - BODY_SLOW * battle.bodiesAt(this.x, this.lane));
        const speed = (this.disordered ? FEIGN_CHASE_SPEED : 1) * bodies;

        Movement.advanceGroundUnit(this, deltaTime * speed, heading);
        this.moving = true;

        if (Movement.isOutsideField(this)) {
            this.active = false;
        }
    }

    // --- Targeting ---------------------------------------------------------

    // Найближчий ворог своєї лінії між minimumDistance і range (rangedOnly — лише пращники й лучники).
    // flankOnly — лише загін з обходу (тил); noFlank — усі, крім нього.
    findGroundTarget(range, minimumDistance = 0, rangedOnly = false, flankOnly = false, noFlank = false) {
        let nearestTarget = null;
        let nearestDistance = range;

        for (const enemy of battle.groundUnits) {
            if (!enemy.active || enemy.team === this.team || enemy.lane !== this.lane || (rangedOnly && enemy.melee) ||
                (flankOnly && !enemy.flank) || (noFlank && enemy.flank)) {
                continue;
            }

            const distance = Math.abs(enemy.x - this.x);

            if (distance >= minimumDistance && distance < nearestDistance) {
                nearestTarget = enemy;
                nearestDistance = distance;
            }
        }

        return nearestTarget;
    }

    // До count найближчих ворогів своєї лінії в межах range (для удару легенди з cleave).
    findGroundTargets(range, count) {
        return battle.groundUnits
            .filter(enemy => enemy.active && enemy.team !== this.team && enemy.lane === this.lane &&
                Math.abs(enemy.x - this.x) < range)
            .sort((first, second) => Math.abs(first.x - this.x) - Math.abs(second.x - this.x))
            .slice(0, count);
    }

    draw(time) {
        Art.drawGroundUnit(this, time);
    }
}
