'use strict';

// Підказки для новачка: перші HINT_BATTLES боїв, кожна — раз за бій, коли настає її момент.
// Показуються внизу по центру HINT_TIME с; поки одна на екрані, наступна чекає.
const HINTS = [
    { id: 'start', text: 'WASD — MOVE LEONIDAS  ·  CLICK — THROW YOUR SPEAR  ·  HE STRIKES BY HIMSELF',
        when: () => battle.elapsed > 2 },
    { id: 'storm', text: 'HOLD SHIFT — RAISE YOUR SHIELD UNDER THE ARROWS',
        when: () => battle.arrowStorm.active },
    { id: 'feign', text: 'Q — FEIGNED RETREAT WHEN A FRESH WAVE PRESSES YOUR LINE',
        when: () => battle.othismos.push.some(push => push < -3) },
    { id: 'heal', text: 'STEP BACK BEHIND YOUR MEN TO HEAL',
        when: () => player.leonidas && player.leonidas.health < player.leonidas.maxHealth * 0.5 },
    { id: 'officer', text: 'KILL THE OFFICER WITH THE WHIP — HIS WAVE BREAKS SOONER',
        when: () => battle.groundUnits.some(unit => unit.active && unit.officer) },
    { id: 'axe', text: 'AXEMEN SHATTER SHIELDS — KILL THEM FIRST OR LOCK SHIELDS (E)',
        when: () => battle.groundUnits.some(unit => unit.active && unit.axeman && unit.x < world.holdLine() + 150) },
    { id: 'rear', text: 'IMMORTALS AT THE WALL — Q: FALL BACK TO IT AND STRIKE THEM OVER THE PARAPET',
        when: () => campaign.lastDay && battle.groundUnits.some(unit => unit.active && unit.flank) }
];

const hints = {
    shown: new Set(),
    current: null,
    timer: 0,

    get enabled() {
        return progress.records.battles < HINT_BATTLES;
    },

    reset() {
        this.shown.clear();
        this.current = null;
        this.timer = 0;
    },

    update(deltaTime) {
        this.timer = Math.max(0, this.timer - deltaTime);

        if (this.timer > 0 || !this.enabled || battle.over) {
            if (this.timer === 0) {
                this.current = null;
            }

            return;
        }

        this.current = null;

        const hint = HINTS.find(candidate => !this.shown.has(candidate.id) && candidate.when());

        if (hint) {
            this.shown.add(hint.id);
            this.current = hint.text;
            this.timer = HINT_TIME;
        }
    }
};
