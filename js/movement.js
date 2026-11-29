'use strict';

// Уся логіка руху та балістики. Нічого не малює і не створює сутностей:
// лише змінює координати/кути переданих об'єктів або повертає розрахунки.
const Movement = {
    // --- Ground units ------------------------------------------------------

    advanceGroundUnit(unit, deltaTime) {
        const direction = unit.team === GREEKS ? 1 : -1;
        unit.x += direction * unit.stats.speed * deltaTime;
    },

    // Втеча назад до свого табору, швидше за звичайний марш у speedFactor разів.
    retreatGroundUnit(unit, speedFactor, deltaTime) {
        const direction = unit.team === GREEKS ? 1 : -1;
        unit.x -= direction * unit.stats.speed * speedFactor * deltaTime;
    },

    isOutsideField(unit) {
        return unit.x < 25 || unit.x > world.width - 25;
    },

    keepGroundUnitOnField(unit) {
        unit.x = clamp(unit.x, 20, world.width - 20);
        unit.y = world.laneLevel(unit.lane);
    },

    // Повертає кут current до desired не більше ніж на maximumStep.
    turnToward(current, desired, maximumStep) {
        const difference = Math.atan2(Math.sin(desired - current), Math.cos(desired - current));

        return current + clamp(difference, -maximumStep, maximumStep);
    },

    // --- Projectiles and particles -----------------------------------------

    stepProjectile(projectile, deltaTime) {
        projectile.previousX = projectile.x;
        projectile.previousY = projectile.y;
        projectile.x += projectile.velocityX * deltaTime;
        projectile.y += projectile.velocityY * deltaTime +
            projectile.gravity * deltaTime * deltaTime * 0.5;
        projectile.velocityY += projectile.gravity * deltaTime;
        projectile.angle = Math.atan2(projectile.velocityY, projectile.velocityX);
    },

    isProjectileOutOfBounds(projectile) {
        return projectile.x < -100 || projectile.x > world.width + 100 ||
            projectile.y > world.height + 100;
    },

    stepSmoke(smoke, deltaTime) {
        if (smoke.drag > 0) {
            const damping = Math.exp(-smoke.drag * deltaTime);

            smoke.velocityX *= damping;
            smoke.velocityY *= damping;
        }

        smoke.velocityY += smoke.gravity * deltaTime;
        smoke.x += smoke.velocityX * deltaTime;
        smoke.y += smoke.velocityY * deltaTime;
    },

    // --- Ballistics --------------------------------------------------------

    // Навісна траєкторія: фіксований час польоту, гравітація діє на снаряд.
    lobbedShot(horizontalDistance, verticalDistance, flightTime, explosionRadius) {
        return {
            velocityX: horizontalDistance / flightTime,
            velocityY: (verticalDistance - 0.5 * GRAVITY * flightTime * flightTime) / flightTime,
            gravity: GRAVITY,
            explosionRadius
        };
    },

    // Стріла лучника: висока дуга, час польоту росте з дистанцією.
    arrowShot(horizontalDistance, verticalDistance) {
        const flightTime = clamp(Math.abs(horizontalDistance) / ARROW_FLIGHT_SPEED, 1.1, 3.2);

        return this.lobbedShot(horizontalDistance, verticalDistance, flightTime, ARROW_RADIUS);
    },

    // Дротик: кут залежить від дистанції (JAVELIN_MIN..MAX_ELEVATION), швидкість — така, щоб дуга прийшла в ціль.
    javelinShot(horizontalDistance, verticalDistance) {
        const distance = clamp(Math.abs(horizontalDistance), 1, JAVELIN_RANGE);
        const share = distance / JAVELIN_RANGE;
        const elevation = JAVELIN_MIN_ELEVATION + (JAVELIN_MAX_ELEVATION - JAVELIN_MIN_ELEVATION) * share;
        const cos = Math.cos(elevation);
        // Ціль нижче руки (verticalDistance > 0) — дуга коротша; знаменник не даємо звести до нуля впритул.
        const rise = Math.max(1, distance * Math.tan(elevation) + verticalDistance);
        const speed = Math.min(JAVELIN_SPEED, Math.sqrt(JAVELIN_GRAVITY * distance * distance / (2 * cos * cos * rise)));

        return {
            velocityX: Math.sign(horizontalDistance || 1) * cos * speed,
            velocityY: -Math.sin(elevation) * speed,
            gravity: JAVELIN_GRAVITY
        };
    },

    // Висота точки прицілу: центр хітбокса цілі.
    aimPointY(target) {
        return target.y - UNIT_HIT_CENTER_Y;
    },

    // Камінь з пращі летить прямо; offset (-1..1) зміщує його в залпі легенди.
    slingShot(unit, target, muzzleY, offset = 0) {
        const angle = Math.atan2(this.aimPointY(target) - muzzleY, target.x - unit.x) +
            (Math.random() - 0.5) * SLING_SPREAD + offset * SLING_MULTISHOT_ANGLE;

        return {
            velocityX: Math.cos(angle) * SLING_SPEED,
            velocityY: Math.sin(angle) * SLING_SPEED,
            gravity: 0,
            explosionRadius: 0
        };
    },

    // Стріла по наземній цілі; offset розсуває стріли залпу легенди.
    archerShot(unit, target, muzzleY, offset = 0) {
        const jitter = (Math.random() - 0.5) * 10;

        return this.arrowShot(
            target.x - unit.x + offset * ARROW_BARRAGE_SPREAD + jitter,
            this.aimPointY(target) - muzzleY
        );
    }
};
