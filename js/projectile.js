'use strict';

// Перетин відрізка руху снаряда з прямокутником (slab method).
function segmentHitsRectangle(projectile, centerX, centerY, halfWidth, halfHeight) {
    let minimumTime = 0;
    let maximumTime = 1;

    const axes = [
        [projectile.previousX, projectile.x - projectile.previousX, centerX, halfWidth],
        [projectile.previousY, projectile.y - projectile.previousY, centerY, halfHeight]
    ];

    for (const [start, movement, center, halfSize] of axes) {
        if (Math.abs(movement) < 0.00001) {
            if (Math.abs(start - center) > halfSize) {
                return false;
            }
        } else {
            const firstTime = (center - halfSize - start) / movement;
            const secondTime = (center + halfSize - start) / movement;
            minimumTime = Math.max(minimumTime, Math.min(firstTime, secondTime));
            maximumTime = Math.min(maximumTime, Math.max(firstTime, secondTime));
        }
    }

    return minimumTime <= maximumTime;
}

// Снаряди: дротик ('javelin'), камінь з пращі ('stone'), стріла ('arrow').
// Стріли й дротики після падіння ще STUCK_TIME с стирчать із землі (stuckTimer) — лише для краси.
class Projectile {
    constructor() {
        this.active = false;
        this.kind = 'stone';
        this.x = 0;
        this.y = 0;
        this.previousX = 0;
        this.previousY = 0;
        this.velocityX = 0;
        this.velocityY = 0;
        this.angle = 0;
        this.team = 0;
        this.damage = 1;
        this.owner = null;
        this.ownerGeneration = 0;
        this.gravity = 0;
        this.explosionRadius = 0;
        this.impactY = 0;
        this.life = 0;
        this.targetLane = -1;
        this.fire = false;
        this.stuckTimer = 0;
    }

    // Бере наступний снаряд із кільцевого пулу та запускає його.
    static fire(options) {
        const projectile = battle.projectiles[Projectile.nextIndex];
        Projectile.nextIndex = (Projectile.nextIndex + 1) % battle.projectiles.length;
        projectile.launch(options);
    }

    launch({
        x, y, velocityX, velocityY, team, damage, kind, owner = null,
        gravity = 0, explosionRadius = 0, targetLane = -1, life = 6, fire = false
    }) {
        this.active = true;
        this.kind = kind;
        this.x = x;
        this.y = y;
        this.previousX = x;
        this.previousY = y;
        this.velocityX = velocityX;
        this.velocityY = velocityY;
        this.angle = Math.atan2(velocityY, velocityX);
        this.team = team;
        this.damage = damage;
        this.owner = owner;
        this.ownerGeneration = owner?.generation;
        this.gravity = gravity;
        this.explosionRadius = explosionRadius;
        this.targetLane = targetLane;
        this.impactY = world.impactLevel(targetLane);
        this.life = life;
        this.fire = fire;
        this.stuckTimer = 0;
    }

    // Власник пострілу або null, якщо його слот у пулі вже зайняла інша сутність.
    get liveOwner() {
        return this.owner?.generation === this.ownerGeneration ? this.owner : null;
    }

    // Снаряд ще летить (не стирчить у землі).
    get flying() {
        return this.active && this.stuckTimer === 0;
    }

    update(deltaTime) {
        if (this.stuckTimer > 0) {
            this.stuckTimer = Math.max(0, this.stuckTimer - deltaTime);
            this.active = this.stuckTimer > 0;
            return;
        }

        this.life -= deltaTime;

        if (this.life <= 0 || Movement.isProjectileOutOfBounds(this)) {
            this.active = false;
            return;
        }

        Movement.stepProjectile(this, deltaTime);

        if (this.fire && Math.random() < 0.5) {
            spawnSmoke(this.x, this.y, 0, 0, true, 0.3);
        }

        if (this.hitGroundUnit()) {
            return;
        }

        if (this.velocityY >= 0 && this.y >= this.impactY) {
            this.y = this.impactY;
            this.land();
        }
    }

    hitGroundUnit() {
        for (const unit of battle.groundUnits) {
            if (!unit.active || unit.team === this.team || unit.lane !== this.targetLane) {
                continue;
            }

            const scale = LANE_SCALES[unit.lane];
            const centerY = unit.y - UNIT_HIT_CENTER_Y;

            if (!segmentHitsRectangle(this, unit.x, centerY,
                UNIT_HIT_HALF_WIDTH * scale, UNIT_HIT_HALF_HEIGHT * scale)) {
                continue;
            }

            if (this.explosionRadius > 0) {
                this.x = unit.x;
                this.y = centerY;
                this.land();
            } else {
                this.active = false;
                unit.takeDamage(this.damage, this.liveOwner, this.kind);
            }

            return true;
        }

        return false;
    }

    // Падіння на землю: стріли б'ють по малій площі, все, крім каменя, стирчить із землі.
    land() {
        if (this.explosionRadius > 0) {
            damageArea(this.x, this.explosionRadius, this.damage, this.team, this.targetLane, this.liveOwner, this.kind);
        }

        spawnDust(this.x, this.y, this.kind === 'stone' ? 2 : 1);

        if (this.fire) {
            spawnSmoke(this.x, this.y, 0, -10, true, 0.8);
        }

        if (this.kind === 'stone') {
            this.active = false;
            return;
        }

        this.stuckTimer = STUCK_TIME;
    }

    // Після зміни розмірів вікна лінія землі зсувається.
    refreshImpactLevel() {
        this.impactY = world.impactLevel(this.targetLane);
    }

    draw() {
        Art.drawProjectile(this);
    }
}

Projectile.nextIndex = 0;
