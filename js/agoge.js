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
    if (event.key === '4' && !event.repeat) {
        agogePanel.toggle();
    }
});
