'use strict';

// «Наші стріли закриють сонце» — «Тим краще, битимемося в тіні» (Геродот, VII.226).
// Раз на ARROW_STORM_INTERVAL с усі живі перські лучники дають масований залп по Греках:
// стріли вилітають з позицій лучників протягом ARROW_STORM_LAUNCH_TIME с, небо темніє,
// а Греки ближнього бою піднімають щити (shieldsUp): стоять на місці й майже не пропускають стріл.
const arrowStorm = {
    timer: ARROW_STORM_FIRST_DELAY,
    active: false,
    elapsed: 0,
    arrowsLeft: 0,
    launchInterval: 0,
    launchClock: 0,
    dusk: 0,

    // Щити підняті трохи раніше, ніж падають перші стріли, і до кінця залпу.
    get shieldsUp() {
        return this.active && this.elapsed >= ARROW_STORM_FLIGHT_TIME[0] - SHIELD_RAISE_LEAD;
    },

    get duration() {
        return ARROW_STORM_LAUNCH_TIME + ARROW_STORM_FLIGHT_TIME[1] + 0.3;
    },

    reset() {
        this.timer = ARROW_STORM_FIRST_DELAY;
        this.active = false;
        this.dusk = 0;
    },

    update(deltaTime) {
        const duskTarget = this.active ? ARROW_STORM_DUSK : 0;

        this.dusk += (duskTarget - this.dusk) * Math.min(1, deltaTime * 2);

        if (!this.active) {
            this.timer -= deltaTime;

            if (this.timer <= 0) {
                this.start();
            }

            return;
        }

        this.elapsed += deltaTime;
        this.launchClock += deltaTime;

        while (this.arrowsLeft > 0 && this.launchClock >= this.launchInterval) {
            this.launchClock -= this.launchInterval;
            this.arrowsLeft--;
            this.launchArrow();
        }

        if (this.elapsed >= this.duration) {
            this.active = false;
            this.timer = randomBetween(ARROW_STORM_INTERVAL);
        }
    },

    // Залп можливий лише вдень, коли є і лучники, і Греки в проході; інакше спроба через ARROW_STORM_RETRY с.
    start() {
        const archers = this.units(PERSIANS, ARCHER);

        if (campaign.night || battle.over || archers.length === 0 || this.units(GREEKS).length === 0) {
            this.timer = ARROW_STORM_RETRY;
            return;
        }

        this.active = true;
        this.elapsed = 0;
        this.launchClock = 0;
        this.arrowsLeft = Math.min(ARROW_STORM_MAX, ARROW_STORM_BASE + ARROW_STORM_PER_ARCHER * archers.length);
        this.launchInterval = ARROW_STORM_LAUNCH_TIME / this.arrowsLeft;

        const persianX = Math.max(...archers.map(archer => archer.x));
        const greekX = Math.min(...this.units(GREEKS).map(greek => greek.x));

        spawnBanner(clamp(persianX, world.width * 0.6, world.width - 200), world.height * 0.3,
            'OUR ARROWS WILL BLOT OUT THE SUN', TEAM_COLORS[PERSIANS], ARROW_STORM_BANNER_LIFE);
        spawnBanner(clamp(greekX + 100, 200, world.width * 0.4), world.height * 0.3 + 40,
            'THEN WE SHALL FIGHT IN THE SHADE', TEAM_COLORS[GREEKS], ARROW_STORM_BANNER_LIFE);
    },

    // Одна стріла: з позиції випадкового живого лучника по випадковому Грекові (з розкидом), по високій дузі.
    launchArrow() {
        const archers = this.units(PERSIANS, ARCHER);
        const greeks = this.units(GREEKS);

        if (archers.length === 0 || greeks.length === 0) {
            this.arrowsLeft = 0;
            return;
        }

        const archer = archers[Math.floor(Math.random() * archers.length)];
        const target = greeks[Math.floor(Math.random() * greeks.length)];
        const startX = archer.x - 6;
        const startY = archer.y - 9;
        const landX = target.x + (Math.random() - 0.5) * ARROW_STORM_SPREAD * 2;
        const shot = Movement.lobbedShot(
            landX - startX,
            world.laneLevel(target.lane) - startY,
            randomBetween(ARROW_STORM_FLIGHT_TIME),
            ARROW_RADIUS
        );

        archer.throwTimer = STRIKE_TIME * 1.5;

        Projectile.fire({
            x: startX,
            y: startY,
            velocityX: shot.velocityX,
            velocityY: shot.velocityY,
            gravity: shot.gravity,
            explosionRadius: shot.explosionRadius,
            team: PERSIANS,
            owner: archer,
            damage: ARROW_STORM_DAMAGE * progress.persianDamage * campaign.arrowFactor,
            kind: 'arrow',
            targetLane: target.lane,
            fire: Boolean(archer.perk?.fire),
            life: 6
        });
    },

    // Живі юніти команди (за потреби — лише типу type).
    units(team, type = null) {
        return battle.groundUnits.filter(unit =>
            unit.active && unit.team === team && (type === null || unit.type === type));
    }
};
