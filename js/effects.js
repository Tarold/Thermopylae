'use strict';

// Частинка: дим/вогонь (fire) або кольорова частинка (color: кров, пил, іскри) з власною гравітацією.
class Smoke {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.velocityX = 0;
        this.velocityY = 0;
        this.life = 0;
        this.maximumLife = 1;
        this.fire = false;
        this.color = null;
        this.gravity = 0;
        this.drag = 0;
    }

    launch(x, y, velocityX, velocityY, fire, lifeScale, color = null, gravity = 0) {
        this.drag = 0;
        this.active = true;
        this.x = x + (Math.random() - 0.5) * 4;
        this.y = y + (Math.random() - 0.5) * 4;
        this.velocityX = velocityX + (Math.random() - 0.5) * 20;
        this.velocityY = velocityY - 8 - Math.random() * 18;
        this.maximumLife = (0.7 + Math.random() * 0.6) * lifeScale;
        this.life = this.maximumLife;
        this.fire = fire;
        this.color = color;
        this.gravity = gravity;
    }

    update(deltaTime) {
        this.life -= deltaTime;

        if (this.life <= 0) {
            this.active = false;
            return;
        }

        Movement.stepSmoke(this, deltaTime);
    }

    draw() {
        Art.drawSmoke(this);
    }
}

let smokeIndex = 0;

function spawnSmoke(x, y, velocityX, velocityY, fire = false, lifeScale = 1, color = null, gravity = 0) {
    const smoke = battle.smoke[smokeIndex];
    smokeIndex = (smokeIndex + 1) % battle.smoke.length;
    smoke.launch(x, y, velocityX, velocityY, fire, lifeScale, color, gravity);
    return smoke;
}

// Бризки крові: летять убік від удару (direction) і падають.
function spawnBlood(x, y, direction, count = 6) {
    for (let index = 0; index < count; index++) {
        spawnSmoke(x, y, direction * (20 + Math.random() * 60), -20 - Math.random() * 40, false, 0.5, BLOOD_COLOR, 260);
    }
}

// Пилюка з-під ніг або від падіння тіла.
function spawnDust(x, y, count = 6) {
    for (let index = 0; index < count; index++) {
        spawnSmoke(x, y, (Math.random() - 0.5) * 50, -5, false, 0.8, DUST_COLOR);
    }
}

// Іскри від удару в бронзовий щит.
function spawnSpark(x, y, direction) {
    for (let index = 0; index < 3; index++) {
        spawnSmoke(x, y, direction * (30 + Math.random() * 40), -30 - Math.random() * 30, false, 0.25, SPARK_COLOR, 200);
    }
}

// Бризки з затоки, коли Перса зіштовхнули у воду.
function spawnSplash(x, y) {
    for (let index = 0; index < 8; index++) {
        spawnSmoke(x, y, (Math.random() - 0.5) * 60, -40 - Math.random() * 50, false, 0.6, SEA_SPLASH_COLOR, 220);
    }
}

// Удар батога над утікачем: світлі іскри вгору.
function spawnWhipCrack(x, y) {
    for (let index = 0; index < 4; index++) {
        spawnSmoke(x, y, (Math.random() - 0.5) * 70, -50 - Math.random() * 40, false, 0.3, WHIP_COLOR, 200);
    }
}

// Великий напис над юнітом (підвищення до легенди, крики перед залпом).
class Banner {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.text = '';
        this.color = LEGEND_COLOR;
        this.life = 0;
        this.maximumLife = 1;
    }

    launch(x, y, text, color, life) {
        this.active = true;
        this.x = x;
        this.y = y;
        this.text = text;
        this.color = color;
        this.life = life;
        this.maximumLife = life;
    }

    update(deltaTime) {
        this.life -= deltaTime;
        this.y -= 18 * deltaTime;

        if (this.life <= 0) {
            this.active = false;
        }
    }

    draw() {
        Art.drawBanner(this);
    }
}

let bannerIndex = 0;

function spawnBanner(x, y, text, color = LEGEND_COLOR, life = LEGEND_BANNER_LIFE) {
    const banner = battle.banners[bannerIndex];
    bannerIndex = (bannerIndex + 1) % battle.banners.length;
    banner.launch(x, y, text, color, life);
}

// Підвищення до легенди: стовп світла, ударне кільце, напис і уповільнення часу.
function spawnLegendEffect(x, y, title) {
    for (let index = 0; index < 16; index++) {
        spawnSmoke(x, y - index * 14, 0, -150, true, 1.4);
    }

    const ringCount = 28;

    for (let index = 0; index < ringCount; index++) {
        const angle = (index / ringCount) * Math.PI * 2;
        spawnSmoke(x, y, Math.cos(angle) * 150, Math.sin(angle) * 35, true, 1.2);
    }

    spawnBanner(x, y - 45, '★ ' + title + ' ★');
    battle.slowTimer = LEGEND_SLOWMO_TIME;
}

// Шкода по ворожих юнітах у радіусі падіння снаряда на заданій лінії. kind — вид удару для блоку щитом.
function damageArea(x, radius, damage, team, targetLane, owner = null, kind = 'arrow') {
    if (targetLane < 0) {
        return;
    }

    for (const unit of battle.groundUnits) {
        if (!unit.active || unit.team === team || unit.lane !== targetLane) {
            continue;
        }

        const distance = Math.abs(unit.x - x);

        if (distance < radius) {
            unit.takeDamage(damage * (1 - distance / radius * 0.5), owner, kind);
        }
    }
}
