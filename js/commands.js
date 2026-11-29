'use strict';

// Накази Леоніда війську (клавіші Q/E/F, поки Леонід живий; ШІ ними не користується).
// feign — удаваний відступ: Греки біжать, Перси кидаються навздогін без строю, Греки розвертаються й б'ють сильніше;
// wall — стіна щитів: стоять, краще блокують і сильніше тиснуть; charge — уперед за лінію утримання.
const commands = {
    // Секунд до готовності кожного наказу і скільки ще діє (для feign — увесь відступ + контрудар).
    cooldown: { feign: 0, wall: 0, charge: 0 },
    timer: { feign: 0, wall: 0, charge: 0 },

    reset() {
        for (const id of Object.keys(COMMANDS)) {
            this.cooldown[id] = 0;
            this.timer[id] = 0;
        }
    },

    active(id) {
        return this.timer[id] > 0;
    },

    // Греки зараз біжать (перша частина удаваного відступу).
    get feigning() {
        return this.timer.feign > FEIGN_COUNTER_TIME;
    },

    // Греки щойно розвернулися після удаваного відступу й б'ють сильніше.
    get counterattack() {
        return this.timer.feign > 0 && !this.feigning;
    },

    // Множник шкоди Греків від наказів.
    get greekDamage() {
        return this.counterattack ? FEIGN_COUNTER_DAMAGE : 1;
    },

    // Множник ваги Греків у тиску (отизмос).
    get greekPush() {
        return (this.active('wall') ? SHIELD_WALL_PUSH : 1) * (this.active('charge') ? CHARGE_PUSH : 1);
    },

    // Наскільки далі за лінію утримання можна йти Грекам.
    get holdLineShift() {
        return this.active('charge') ? CHARGE_DISTANCE : 0;
    },

    trigger(id) {
        const leonidas = player.leonidas;

        // Під час удаваного відступу (і контрудару) інших наказів не дають.
        if (!leonidas || battle.over || this.cooldown[id] > 0 || this.timer.feign > 0) {
            return;
        }

        this.cooldown[id] = COMMANDS[id].cooldown * progress.orderCooldown;

        if (id === 'feign') {
            this.startFeign();
        } else {
            this.timer[id] = COMMANDS[id].duration;

            // Перси відповідають на стіну щитів «хмарою стріл».
            if (id === 'wall' && !battle.arrowStorm.active) {
                battle.arrowStorm.timer = Math.min(battle.arrowStorm.timer, WALL_STORM_DELAY);
            }
            // Стіна щитів і наступ не діють разом.
            this.timer[id === 'wall' ? 'charge' : 'wall'] = 0;
        }

        const shout = { feign: this.toWall ? 'TO THE WALL!' : 'FALL BACK!', wall: 'LOCK SHIELDS!',
            charge: 'FORWARD, SPARTANS!' }[id];

        spawnBanner(leonidas.x, leonidas.y - 50, shout, LEGEND_COLOR, WAVE_BANNER_LIFE * 0.7);
    },

    // Відступ іде до стіни, якщо тил атакують (діє весь відступ і контрудар).
    toWall: false,

    // Удаваний відступ: перси біля фронту ламають стрій на весь відступ і контрудар.
    // Якщо Безсмертні вже біля стіни чи в тилу — Греки біжать аж до стіни («TO THE WALL!»).
    startFeign() {
        this.toWall = battle.groundUnits.some(unit => unit.active && unit.flank && !unit.routing);
        this.timer.feign = FEIGN_FLEE_TIME + FEIGN_COUNTER_TIME;
        this.timer.wall = 0;
        this.timer.charge = 0;

        // Перси вчаться: кожен наступний відступ у бою дурить їх рідше.
        const chance = FEIGN_LEARN ** progress.feignsUsed;
        progress.feignsUsed++;

        const greeks = battle.groundUnits.filter(unit => unit.active && unit.team === GREEKS && unit.melee);
        const front = greeks.length > 0 ? Math.max(...greeks.map(unit => unit.x)) : world.holdLine();

        for (const unit of battle.groundUnits) {
            if (unit.active && unit.team === PERSIANS && unit.melee && !unit.routing && !unit.flank &&
                unit.x - front < FEIGN_LURE_RANGE && Math.random() < chance) {
                unit.disorderTimer = this.timer.feign;
            }
        }
    },

    update(deltaTime) {
        const wasFeigning = this.feigning;

        for (const id of Object.keys(COMMANDS)) {
            this.cooldown[id] = Math.max(0, this.cooldown[id] - deltaTime);
            this.timer[id] = Math.max(0, this.timer[id] - deltaTime);
        }

        if (wasFeigning && !this.feigning && player.leonidas) {
            spawnBanner(player.leonidas.x, player.leonidas.y - 50, 'TURN AND STRIKE!', LEGEND_COLOR, WAVE_BANNER_LIFE * 0.7);
        }
    }
};
