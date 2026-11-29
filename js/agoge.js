'use strict';

// Агоге (клавіша 4): слава, вибір випробування, постійні покращення за славу й рекорди.
// Поки панель відкрита після кінця бою, відлік до нового бою стоїть.
const agogePanel = {
    element: null,

    get open() {
        return !this.element.hidden;
    },

    build() {
        const panel = document.createElement('div');
        panel.id = 'agoge';
        panel.hidden = true;
        document.body.appendChild(panel);
        this.element = panel;
    },

    // Панель перебудовується щоразу після зміни (вона маленька).
    render() {
        const panel = this.element;

        panel.replaceChildren();

        const title = document.createElement('div');
        title.className = 'settings-title';
        title.textContent = `AGOGE [4]  ·  GLORY ${progress.glory}`;
        panel.appendChild(title);

        const trial = document.createElement('div');
        trial.className = 'agoge-row';
        trial.append(
            this.text(`TRIAL ${progress.trial + 1} of ${progress.unlockedTrial + 1}`),
            this.text(`Persians +${Math.round(TRIAL_PERSIAN_DAMAGE * progress.trial * 100)}% damage, ` +
                `glory +${Math.round(TRIAL_GLORY * progress.trial * 100)}%`, 'agoge-note'),
            this.button('◀', progress.trial > 0, () => progress.setTrial(progress.trial - 1)),
            this.button('▶', progress.trial < progress.unlockedTrial, () => progress.setTrial(progress.trial + 1))
        );
        panel.appendChild(trial);

        const today = progress.records.daily?.date === progress.todaySeed ? progress.records.daily.glory : 0;
        const daily = document.createElement('div');
        daily.className = 'agoge-row';
        daily.append(
            this.text(`DAILY TRIAL ${progress.daily ? 'ON' : 'OFF'}`),
            this.text(`same weather, cards and modifier for everyone today: ${MODIFIERS[progress.dailyModifier].name}` +
                ` · best today ${today}`, 'agoge-note'),
            this.button(progress.daily ? 'TURN OFF' : 'TURN ON', true, () => progress.toggleDaily())
        );
        panel.appendChild(daily);

        panel.appendChild(this.heading('MODIFIERS — harder battles, more glory'));

        for (const [id, modifier] of Object.entries(MODIFIERS)) {
            const on = progress.modifiers.has(id);
            const row = document.createElement('div');
            row.className = 'agoge-row';
            row.append(
                this.text(`${modifier.name} ${on ? 'ON' : 'OFF'}`),
                this.text(`${modifier.text}, +${Math.round(modifier.glory * 100)}% glory`, 'agoge-note'),
                this.button(on ? 'TURN OFF' : 'TURN ON', true, () => progress.toggleModifier(id))
            );
            panel.appendChild(row);
        }

        panel.appendChild(this.heading('UPGRADES'));

        for (const [id, upgrade] of Object.entries(AGOGE)) {
            const level = progress.levels[id];
            const cost = progress.cost(id);
            const row = document.createElement('div');
            row.className = 'agoge-row';
            row.append(
                this.text(`${upgrade.name} ${level}/${upgrade.cost.length}`),
                this.text(upgrade.text, 'agoge-note'),
                cost === undefined
                    ? this.text('MAX', 'agoge-max')
                    : this.button(`BUY ${cost}`, progress.glory >= cost, () => progress.buy(id))
            );
            panel.appendChild(row);
        }

        panel.appendChild(this.heading('SQUAD — named veterans who march into the next battle'));
        panel.appendChild(this.text(progress.squad.length > 0
            ? progress.squad.map(member => `${member.name} (${member.kills})`).join(' · ')
            : `none yet: a Greek who kills ${SQUAD_MIN_KILLS} earns a name; the named who survive join the squad`,
        'agoge-note'));

        if (progress.records.fallen.length > 0) {
            panel.appendChild(document.createElement('br'));
            panel.appendChild(this.text('Remembered: ' + progress.records.fallen.join(', '), 'agoge-note'));
        }

        panel.appendChild(this.heading(`ACHIEVEMENTS ${progress.achievements.size}/${Object.keys(ACHIEVEMENTS).length}` +
            ` (+${ACHIEVEMENT_GLORY} glory each)`));

        for (const [id, achievement] of Object.entries(ACHIEVEMENTS)) {
            const row = document.createElement('div');
            row.className = progress.achievements.has(id) ? 'agoge-achievement done' : 'agoge-achievement';
            row.textContent = `${progress.achievements.has(id) ? '★' : '·'} ${achievement.name} — ${achievement.text}`;
            panel.appendChild(row);
        }

        const records = progress.records;
        const footer = document.createElement('div');
        footer.className = 'agoge-records';
        footer.textContent = `Battles ${records.battles} · victories ${records.victories} · best rating ` +
            `${records.best || '-'} · longest hold ${Art.formatTime(records.held)} · ` +
            `Leonidas best ${records.leonidasKills} kills. Trial and upgrades apply from the next battle.`;
        panel.appendChild(footer);

        panel.appendChild(this.button('RESET PROGRESS', true, () => {
            if (window.confirm('Reset all glory, upgrades, trials and records?')) {
                progress.reset();
            }
        }, 'agoge-reset'));
    },

    heading(content) {
        const heading = document.createElement('div');
        heading.className = 'agoge-heading';
        heading.textContent = content;
        return heading;
    },

    text(content, className = '') {
        const span = document.createElement('span');
        span.className = className;
        span.textContent = content;
        return span;
    },

    button(label, enabled, action, className = '') {
        const button = document.createElement('button');
        button.className = className;
        button.textContent = label;
        button.disabled = !enabled;
        button.addEventListener('click', () => {
            action();
            this.render();
        });
        return button;
    },

    toggle() {
        this.element.hidden = !this.element.hidden;

        if (!this.element.hidden) {
            this.render();
        } else if (document.activeElement) {
            document.activeElement.blur();
        }
    }
};

agogePanel.build();

window.addEventListener('keydown', event => {
    if (keyOf(event) === '4' && !event.repeat) {
        agogePanel.toggle();
    }
});
