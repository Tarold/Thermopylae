'use strict';

// Отизмос — «штовханина» фаланг: на кожній лінії, де зійшлися фронти Греків і Персів, сильніша маса
// повільно відтісняє слабшу. Перси тиснуть числом (глибиною колони), Греки — вагою щитів і витривалістю.
// Загін з обходу (день 3) і утікачі в тиску не беруть участі.
const othismos = {
    // Поточна швидкість зсуву фронту на кожній лінії (+ — Греки тиснуть праворуч), для пилу й налагодження.
    push: LANE_OFFSETS.map(() => 0),
    // Чи фронти на лінії зараз у зіткненні.
    contact: LANE_OFFSETS.map(() => false),

    reset() {
        this.push.fill(0);
        this.contact.fill(false);
    },

    update(deltaTime) {
        for (let lane = 0; lane < LANE_OFFSETS.length; lane++) {
            this.contact[lane] = false;
            this.push[lane] = this.updateLane(lane, deltaTime);
        }
    },

    // Хто бере участь у тиску: не утікачі, не загін з обходу, не ті, хто міняється шеренгою чи удавано відступає.
    pushers(unit) {
        return unit.active && unit.melee && !unit.routing && !unit.flank && unit.slideTarget === null &&
            !(unit.follower && commands.feigning);
    },

    // Вага воїна в тиску; накази Леоніда (стіна щитів, уперед) додають вагу Грекам.
    weight(unit) {
        const base = unit.hero ? PUSH_HERO_WEIGHT : PUSH_WEIGHT[unit.team][unit.type];
        const order = unit.team === GREEKS ? commands.greekPush * progress.greekPush : 1;

        return base * Math.max(PUSH_STAMINA_MIN, unit.stamina) * order;
    },

    updateLane(lane, deltaTime) {
        const units = battle.groundUnits.filter(unit => unit.lane === lane && this.pushers(unit));
        const greeks = units.filter(unit => unit.team === GREEKS);
        const persians = units.filter(unit => unit.team === PERSIANS);

        if (greeks.length === 0 || persians.length === 0) {
            return 0;
        }

        const greekFront = Math.max(...greeks.map(unit => unit.x));
        const persianFront = Math.min(...persians.filter(unit => unit.x > greekFront - 5).map(unit => unit.x), Infinity);

        if (persianFront - greekFront > PUSH_CONTACT) {
            return 0;
        }

        this.contact[lane] = true;

        const greekMass = greeks.filter(unit => unit.x >= greekFront - PUSH_DEPTH);
        const persianMass = persians.filter(unit => unit.x >= persianFront && unit.x <= persianFront + PUSH_DEPTH);
        const greekWeight = greekMass.reduce((sum, unit) => sum + this.weight(unit), 0);
        const persianWeight = persianMass.reduce((sum, unit) => sum + this.weight(unit), 0);
        const total = greekWeight + persianWeight;

        if (total === 0) {
            return 0;
        }

        let speed = clamp(PUSH_SPEED * (greekWeight - persianWeight) / total, -PUSH_MAX, PUSH_MAX);

        // Біля стіни Греків уже нікуди відтісняти.
        if (speed < 0 && greekFront - PUSH_DEPTH <= world.basePosition(GREEKS) + PUSH_WALL_MARGIN) {
            speed = 0;
        }

        const shift = speed * deltaTime;

        for (const unit of greekMass.concat(persianMass)) {
            unit.x += shift;
        }

        if (Math.abs(speed) > PUSH_MAX * 0.5 && Math.random() < deltaTime * 4) {
            spawnDust((greekFront + persianFront) / 2, world.laneLevel(lane), 2);
        }

        return speed;
    }
};
