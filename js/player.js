'use strict';

// Гравець — Леонід. Він є в кожному бою з самого початку й б'ється сам (ШІ), доки гравець не торкнеться
// керування: будь-яка з WASD/стрілок, Shift/Space або кнопка миші над полем одразу віддає Леоніда гравцеві.
// Клавіша 3 повертає його ШІ (і знову бере керування).
// A/D або ←/→ — крок уздовж лінії, W/S або ↑/↓ — сусідня лінія, курсор — куди Леонід дивиться,
// ЛКМ (утримання) — удари списом, ПКМ — кидок списа в точку курсора, Shift/Space (утримання) — щит.
// Q/E/F — накази війську (commands.js). Якщо Леонід загинув — бій програно.
// Клавіші, натискання яких віддає Леоніда гравцеві.
const CONTROL_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' '];

const player = {
    enabled: false,
    // Курсор у світових координатах.
    mouseX: 0,
    mouseY: 0,
    hasMouse: false,
    keys: new Set(),
    striking: false,
    throwRequest: false,
    laneRequest: 0,
    laneTimer: 0,
    message: '',
    messageTimer: 0,

    get left() {
        return this.keys.has('a') || this.keys.has('arrowleft');
    },

    get right() {
        return this.keys.has('d') || this.keys.has('arrowright');
    },

    get shield() {
        return this.keys.has('shift') || this.keys.has(' ');
    },

    // Живий Леонід цього бою або undefined.
    get leonidas() {
        return battle.groundUnits.find(unit => unit.active && unit.hero);
    },

    toggle() {
        this.enabled = !this.enabled;
        this.striking = false;
        this.throwRequest = false;

        if (!this.enabled) {
            this.say('PLAYER MODE OFF');
        } else if (this.leonidas || this.summon()) {
            this.say('YOU ARE LEONIDAS');
        } else {
            this.enabled = false;
            this.say('LEONIDAS HAS FALLEN IN THIS BATTLE');
        }
    },

    // Леонід стає в середню лінію позаду фаланги (раз на бій). Повертає його або null.
    summon() {
        if (battle.leonidasFallen || battle.over) {
            return null;
        }

        return GroundUnit.deployHero(LEONIDAS_LANE, world.holdLine() - RANK_SPACING * 3);
    },

    // Перше торкання керування (WASD, стрілки, щит, кнопка миші) — гравець бере Леоніда, якщо той живий.
    takeControl() {
        if (!this.enabled && this.leonidas) {
            this.enabled = true;
            this.say('YOU ARE LEONIDAS');
        }
    },

    say(text) {
        this.message = text;
        this.messageTimer = PLAYER_MESSAGE_TIME;
    },

    update(deltaTime) {
        this.messageTimer = Math.max(0, this.messageTimer - deltaTime);
        this.laneTimer = Math.max(0, this.laneTimer - deltaTime);
    },

    // Запит на зміну лінії (−1 угору, +1 униз) забирає той, хто ним скористався.
    takeLaneRequest() {
        const request = this.laneRequest;

        this.laneRequest = 0;
        return request;
    },

    takeThrowRequest() {
        const request = this.throwRequest;

        this.throwRequest = false;
        return request;
    }
};

window.addEventListener('mousemove', event => {
    player.mouseX = event.clientX / world.scale;
    player.mouseY = event.clientY / world.scale;
    player.hasMouse = true;
});

window.addEventListener('mousedown', event => {
    // Кліки по панелях (налаштування, довідка) Леоніда не чіпають.
    if (event.target !== canvas) {
        return;
    }

    // Клік по нічній картці — вибір картки.
    if (progress.choice) {
        const x = event.clientX / world.scale;
        const y = event.clientY / world.scale;
        const index = progress.cardRects.findIndex(rect =>
            x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height);

        if (index >= 0) {
            progress.choose(index);
            return;
        }
    }

    player.takeControl();

    if (!player.enabled) {
        return;
    }

    if (event.button === 0) {
        player.striking = true;
    } else if (event.button === 2) {
        player.throwRequest = true;
    }
});

window.addEventListener('mouseup', event => {
    if (event.button === 0) {
        player.striking = false;
    }
});

window.addEventListener('blur', () => {
    player.striking = false;
    player.keys.clear();
});

// Права кнопка — дротик, тож меню браузера в режимі гравця не потрібне.
window.addEventListener('contextmenu', event => {
    if (player.enabled) {
        event.preventDefault();
    }
});

window.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();

    if (CONTROL_KEYS.includes(key)) {
        player.takeControl();
    }

    if (player.enabled && [' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        // Щоб сторінка не прокручувалась (і коли керування взяли щойно).
        event.preventDefault();
    }

    player.keys.add(key);

    if (event.repeat) {
        return;
    }

    if (key in COMMAND_KEYS) {
        commands.trigger(COMMAND_KEYS[key]);
    } else if (key === '3') {
        player.toggle();
    } else if (key === 'w' || key === 'arrowup') {
        player.laneRequest = -1;
    } else if (key === 's' || key === 'arrowdown') {
        player.laneRequest = 1;
    }
});

window.addEventListener('keyup', event => {
    player.keys.delete(event.key.toLowerCase());
});
