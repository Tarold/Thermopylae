'use strict';

// Уся ASCII-графіка: прохід Фермопіл, воїни, снаряди, частинки й написи.
const Art = {
    SMOKE_CHARACTERS: ['@', '%', '#', '*', '+', ':', '.'],
    PARTICLE_CHARACTERS: ['•', '.', '.'],
    ROCK_CHARACTERS: ['.', ':', '`', '\''],

    // --- Scene -------------------------------------------------------------

    // Підніжжя скель (верх дороги) і висота хребта в точці x: сума синусоїд, тож рельєф стабільний між кадрами.
    cliffBase() {
        return world.laneLevel(0) - 22;
    },

    ridgeY(x) {
        const height = 120 + Math.sin(x * 0.004 + 1) * 55 + Math.sin(x * 0.011 + 2) * 30 + Math.sin(x * 0.031) * 10;

        return this.cliffBase() - Math.min(height, this.cliffBase() - 90);
    },

    drawBackground(time) {
        const sky = context.createLinearGradient(0, 0, 0, this.cliffBase());
        sky.addColorStop(0, '#0f0c16');
        sky.addColorStop(1, '#2a1c1e');
        context.fillStyle = sky;
        context.fillRect(0, 0, world.width, world.height);

        this.drawSun();
        this.drawCliffs();
        this.drawRoad();
        this.drawSea(time);
        this.drawWall();
        this.drawCamp(time);
        this.drawXerxes(time);
    },

    // Сонце, яке закривають стріли (його ховає затемнення drawDusk).
    drawSun() {
        const x = world.width * 0.72;
        const y = 70;

        context.save();
        context.fillStyle = '#e8b86a';
        context.shadowColor = '#e8b86a';
        context.shadowBlur = 30;
        context.beginPath();
        context.arc(x, y, 16, 0, Math.PI * 2);
        context.fill();
        context.restore();
    },

    // Гори Каллідром: темний силует, гребінь з символів '/', '\', '‾' і розсип каміння.
    drawCliffs() {
        const step = 10;
        const base = this.cliffBase();

        context.fillStyle = '#18141c';
        context.beginPath();
        context.moveTo(0, base);

        for (let x = 0; x <= world.width + step; x += step) {
            context.lineTo(x, this.ridgeY(x));
        }

        context.lineTo(world.width, base);
        context.closePath();
        context.fill();

        context.font = SPRITE_FONT;
        context.textAlign = 'center';
        context.fillStyle = '#4c4256';

        for (let x = 0; x <= world.width; x += step) {
            const slope = this.ridgeY(x + step) - this.ridgeY(x);
            const character = slope < -3 ? '/' : slope > 3 ? '\\' : '‾';

            context.fillText(character, x + step / 2, this.ridgeY(x + step / 2) + 6);
        }

        context.fillStyle = '#2e2836';

        for (let x = 20; x < world.width; x += 38) {
            for (let y = base - 14; y > this.ridgeY(x) + 18; y -= 26) {
                const hash = Math.abs(Math.sin(x * 12.9898 + y * 78.233)) * 1000;

                context.fillText(this.ROCK_CHARACTERS[Math.floor(hash) % this.ROCK_CHARACTERS.length], x + (hash % 14), y);
            }
        }
    },

    // Вузька дорога між скелями й морем, на якій стоять три лінії.
    drawRoad() {
        context.fillStyle = '#16120e';
        context.fillRect(0, this.cliffBase(), world.width, world.groundLevel() + 9 - this.cliffBase());

        context.strokeStyle = '#5a4a36';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(0, world.groundLevel() + 9);
        context.lineTo(world.width, world.groundLevel() + 9);
        context.stroke();
    },

    // Малійська затока: хвилі '~' пливуть у два ряди.
    drawSea(time) {
        const top = world.groundLevel() + 11;

        context.fillStyle = '#0a1824';
        context.fillRect(0, top, world.width, world.height - top);

        context.font = SPRITE_FONT;
        context.fillStyle = '#2f6a8a';

        for (let row = 0; row < 3; row++) {
            const y = top + 14 + row * 15;
            const shift = (time * (12 + row * 6) + row * 13) % 26;

            context.globalAlpha = 0.7 - row * 0.18;

            for (let x = -26 + shift; x < world.width + 26; x += 26) {
                context.fillText(row % 2 ? '~ ~' : '~', x, y);
            }
        }

        context.globalAlpha = 1;
    },

    // Фокейська стіна позаду грецького табору: ряди цегли '[__]' зі зубцями.
    // Висота стіни відповідає її міцності (після пролому лишаються два ряди). На лінії майбутнього пролому
    // з WALL_CRACK_SHARE міцності видно тріщину, після пролому там — діра й каміння. Без стіни — лише руїни.
    drawWall() {
        const x = battle.wallX;
        const bottom = world.groundLevel() + 6;
        const wall = battle.wall;

        context.font = SPRITE_FONT;
        context.textAlign = 'center';
        context.fillStyle = '#7a6650';

        if (wall.max === 0) {
            context.fillText('.:_:.', x, bottom);
            return;
        }

        const rows = wall.hp > 0 ? Math.max(2, Math.ceil(6 * wall.hp / wall.max)) : 2;

        for (let row = 0; row < rows; row++) {
            context.fillText(row % 2 ? '[_][_]' : '_][_][', x, bottom - row * 11);
        }

        context.fillText(rows === 6 ? 'П П П' : 'П . П', x, bottom - rows * 11);

        const laneY = world.laneLevel(battle.breachLane);

        if (wall.hp === 0) {
            context.fillStyle = '#16120e';
            context.fillRect(x - 26, laneY - 14, 52, 16);
            context.fillStyle = '#7a6650';
            context.fillText('.:_ _:.', x, laneY + 2);
        } else if (wall.hp < wall.max * WALL_CRACK_SHARE) {
            context.strokeStyle = '#3a2c20';
            context.lineWidth = 1.5;
            context.beginPath();
            context.moveTo(x - 6, laneY - 16);
            context.lineTo(x + 2, laneY - 8);
            context.lineTo(x - 3, laneY - 2);
            context.lineTo(x + 5, laneY + 4);
            context.stroke();
        }
    },

    // Тіла загиблих на лінії: лежачі фігури кольору своєї команди, напівпрозорі.
    drawBodies(bodies, lane) {
        const y = world.laneLevel(lane) + 3;

        context.save();
        context.font = SPRITE_FONT;
        context.textAlign = 'center';
        context.globalAlpha = 0.3;

        for (const body of bodies) {
            if (body.lane === lane) {
                context.fillStyle = TEAM_COLORS[body.team];
                context.fillText('—o', body.x, y);
            }
        }

        context.restore();
    },

    // Погода: дощ — косі риски, туман — сіра пелена, спека — тепле марево.
    drawWeather(weather, time) {
        context.save();

        if (weather === 'rain') {
            context.strokeStyle = '#7a8ca0';
            context.globalAlpha = 0.35;
            context.lineWidth = 1;
            context.beginPath();

            for (let index = 0; index < 90; index++) {
                const x = (index * 97 + time * 220) % (world.width + 40) - 20;
                const y = (index * 53 + time * 420) % world.height;

                context.moveTo(x, y);
                context.lineTo(x - 4, y + 10);
            }

            context.stroke();
        } else if (weather === 'fog') {
            const fog = context.createLinearGradient(0, world.height * 0.3, 0, world.height);

            fog.addColorStop(0, 'rgba(150, 160, 170, 0)');
            fog.addColorStop(1, 'rgba(150, 160, 170, 0.28)');
            context.fillStyle = fog;
            context.fillRect(0, 0, world.width, world.height);
        } else if (weather === 'heat') {
            context.globalAlpha = 0.07 + Math.sin(time * 2) * 0.02;
            context.fillStyle = '#ff9a3a';
            context.fillRect(0, 0, world.width, world.height);
        }

        context.restore();
    },

    // Перський табір: намети й пурпурові прапори, що майорять.
    drawCamp(time) {
        const base = this.cliffBase() + 4;

        context.font = SPRITE_FONT;
        context.textAlign = 'center';

        for (let index = 0; index < 3; index++) {
            const x = world.width - 40 - index * 48;
            const y = base - (index % 2) * 6;

            context.fillStyle = '#6a5a80';
            context.fillText('/\\', x, y - 10);
            context.fillText('/__\\', x, y);

            context.strokeStyle = '#6a5a80';
            context.lineWidth = 1.5;
            context.beginPath();
            context.moveTo(x, y - 22);
            context.lineTo(x, y - 40);
            context.stroke();

            context.fillStyle = TEAM_COLORS[PERSIANS];
            context.fillText(Math.sin(time * 4 + index) > 0 ? '▶' : '►', x + 6, y - 32);
        }
    },

    // --- Warriors ----------------------------------------------------------

    drawGroundUnit(unit, time) {
        const direction = unit.facing;
        const scale = LANE_SCALES[unit.lane] * (unit.hero ? 1.2 : unit.type === ELITE ? 1.08 : 1);

        context.save();
        context.translate(unit.x, unit.y);
        context.scale(scale, scale);

        if (unit.legendary) {
            context.shadowColor = LEGEND_COLOR;
            context.shadowBlur = 10;
        }

        // Утомлені воїни блідіші.
        context.globalAlpha = (0.6 + unit.lane * 0.2) * (0.65 + 0.35 * unit.stamina);
        context.fillStyle = TEAM_COLORS[unit.team];
        context.strokeStyle = TEAM_COLORS[unit.team];
        context.textAlign = 'center';
        context.font = SPRITE_FONT;

        this.drawBody(unit, time);

        if (unit.melee) {
            this.drawWarrior(unit, direction);
        } else if (unit.type === SLINGER) {
            this.drawSlinger(unit, direction, time);
        } else {
            this.drawArcher(unit, direction);
        }

        if (unit.hero) {
            this.drawHeroMarker(unit, time);
        } else if (unit.legendary) {
            this.drawLegendStar(0, -30, time);
        } else if (unit.veteran) {
            // Ветеран (пережив день): світла риска над шоломом.
            context.fillStyle = VETERAN_COLOR;
            context.fillRect(-3, -25, 6, 1.5);
        }

        // Ім'я героя загону дрібно над головою.
        if (unit.squadName) {
            context.save();
            context.shadowBlur = 0;
            context.font = 'bold 8px monospace';
            context.fillStyle = VETERAN_COLOR;
            context.fillText(unit.squadName, 0, unit.legendary ? -38 : -29);
            context.restore();
        }

        if (unit.routing) {
            context.fillStyle = WHIP_COLOR;
            context.fillText('!', 0, -24);
        } else if (unit.disordered) {
            // Перс без строю (погнався за удаваним відступом).
            context.fillStyle = WHIP_COLOR;
            context.fillText('?', 0, -24);
        }

        context.restore();
    },

    // Голова 'o' над ногами; на марші ноги по черзі то розставлені, то разом. Головний убір — за командою й типом.
    drawBody(unit, time) {
        const step = unit.moving && Math.sin(time * 10 + unit.animationPhase) > 0;

        context.fillText('o', 0, -5);
        context.fillText(step ? '||' : '/\\', 0, 5);

        if (unit.team === GREEKS) {
            this.drawGreekHead(unit);
        } else {
            this.drawPersianHead(unit);
        }
    },

    // Коринфський шолом із гребенем; у спартіата — червоний поперечний гребінь і червоний плащ за спиною.
    drawGreekHead(unit) {
        if (unit.type === SLINGER) {
            // Ілот у повстяній шапці-пілосі.
            context.beginPath();
            context.moveTo(-4, -12);
            context.lineTo(0, -17);
            context.lineTo(4, -12);
            context.fill();
            return;
        }

        const direction = unit.facing;
        const spartiate = unit.type === ELITE;

        context.fillRect(-4, -14, 8, 3);

        context.save();
        context.strokeStyle = unit.hero ? LEGEND_COLOR : spartiate ? SPARTAN_CREST_COLOR : TEAM_COLORS[GREEKS];
        context.lineWidth = spartiate ? 3 : 2;
        context.beginPath();
        context.moveTo(-direction * 6, -12);
        context.quadraticCurveTo(0, spartiate ? -22 : -19, direction * 4, -14);
        context.stroke();

        if (spartiate) {
            context.lineWidth = 2.5;
            context.beginPath();
            context.moveTo(-direction * 2, -7);
            context.lineTo(-direction * 7, 3);
            context.stroke();
        }

        context.restore();
    },

    // М'яка перська тіара; у Безсмертного — висока шапка із золотою пов'язкою.
    drawPersianHead(unit) {
        if (unit.type === ELITE) {
            context.fillRect(-3, -19, 6, 6);
            context.save();
            context.fillStyle = LEGEND_COLOR;
            context.fillRect(-4, -14, 8, 1.5);
            context.restore();
            return;
        }

        context.beginPath();
        context.moveTo(-4, -12);
        context.quadraticCurveTo(-1 * unit.facing, -19, 4, -12);
        context.fill();
    },

    // Воїн ближнього бою: спис під кутом удару (з випадом) і щит перед тулубом.
    // Під «хмарою стріл» щит над головою, а спис стоїть вертикально.
    drawWarrior(unit, direction) {
        if (unit.officer) {
            this.drawOfficer(unit, direction);
            return;
        }

        const shoulderX = direction * SPEAR_SHOULDER_X;
        let angle = unit.aimAngle;

        if (unit.shieldsUp || unit.routing) {
            angle = -Math.PI / 2;
        } else if (unit.throwTimer > 0) {
            angle = direction === 1 ? -0.6 : -Math.PI + 0.6;
        } else if (unit.moving) {
            angle = direction === 1 ? -0.35 : -Math.PI + 0.35;
        }

        const progress = 1 - unit.strikeTimer / STRIKE_TIME;
        const lunge = unit.strikeTimer > 0 ? Math.sin(progress * Math.PI) * STRIKE_LUNGE : 0;

        if (unit.axeman) {
            this.drawAxe(shoulderX, SPEAR_SHOULDER_Y, angle, lunge);
            return;
        }

        // Під час кидка дротика в руці не видно списа: його щойно метнули.
        if (unit.throwTimer === 0) {
            this.drawSpear(shoulderX, SPEAR_SHOULDER_Y, angle, lunge);
        }

        if (unit.team === GREEKS) {
            this.drawAspis(unit, direction);
        } else {
            this.drawWickerShield(unit, direction);
        }
    },

    // Сакська сокира: коротке руків'я й широке лезо; щита немає.
    drawAxe(x, y, angle, lunge) {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const tip = 13 + lunge;

        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(x - cos * 3, y - sin * 3);
        context.lineTo(x + cos * tip, y + sin * tip);
        context.stroke();

        context.beginPath();
        context.moveTo(x + cos * tip - sin * 5, y + sin * tip + cos * 5);
        context.lineTo(x + cos * (tip + 3) - sin * 1, y + sin * (tip + 3) + cos * 1);
        context.lineTo(x + cos * tip + sin * 4, y + sin * tip - cos * 4);
        context.closePath();
        context.fill();
    },

    // Офіцер: високий світлий плюмаж і батіг, що хльоскає, коли він підганяє своїх.
    drawOfficer(unit, direction) {
        context.save();
        context.strokeStyle = WHIP_COLOR;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(0, -17);
        context.quadraticCurveTo(-direction * 4, -28, -direction * 2, -32);
        context.stroke();
        context.restore();

        const cracking = unit.throwTimer > 0;
        const handX = direction * 4;
        const endX = handX + direction * (cracking ? 18 : 6);
        const endY = cracking ? -20 : 4;

        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(handX, -6);
        context.quadraticCurveTo(handX + direction * 10, cracking ? -26 : -2, endX, endY);
        context.stroke();
    },

    // Ксеркс на троні над табором; коли він «зіскакує з трону», фігура підстрибує.
    drawXerxes(time) {
        const x = world.width - 95;
        const base = this.cliffBase() - 34;
        const jump = persianWaves.jumpTimer > 0 ? Math.abs(Math.sin(persianWaves.jumpTimer * 9)) * 10 : 0;

        context.save();
        context.font = SPRITE_FONT;
        context.textAlign = 'center';
        context.fillStyle = '#6a5a80';
        context.fillText('|‾‾|', x, base + 12);
        context.fillText('|__|', x, base + 22);
        context.fillStyle = TEAM_COLORS[PERSIANS];
        context.fillText('o', x, base - jump);
        context.fillText(jump > 0 ? '\\o/' : '/|\\', x, base + 9 - jump);
        context.fillStyle = LEGEND_COLOR;
        context.fillText('^', x, base - 9 - jump);
        context.restore();
    },

    // Спис: древко від плеча назад і вперед, наконечник товщий.
    drawSpear(x, y, angle, lunge) {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const tip = SPEAR_LENGTH + lunge;
        const back = SPEAR_BACK - lunge;

        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(x - cos * back, y - sin * back);
        context.lineTo(x + cos * tip, y + sin * tip);
        context.stroke();

        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(x + cos * (tip - 4), y + sin * (tip - 4));
        context.lineTo(x + cos * tip, y + sin * tip);
        context.stroke();
    },

    // Круглий гоплон-аспіс з лямбдою (Λ — Лакедемон); під стрілами — над головою, у профіль.
    drawAspis(unit, direction) {
        const raised = unit.shieldsUp;
        const x = raised ? direction * 1 : direction * ASPIS_X;
        const y = raised ? -19 : -3;

        context.save();
        context.translate(x, y);

        if (raised) {
            context.scale(1.3, 0.45);
        }

        context.beginPath();
        context.arc(0, 0, ASPIS_RADIUS, 0, Math.PI * 2);
        context.fill();

        // Щит у зімкненому строю (фаланга) має світлий обідок.
        if (unit.phalanx >= PHALANX_VISUAL_MIN) {
            context.strokeStyle = PHALANX_RIM_COLOR;
            context.lineWidth = 1.2;
            context.stroke();
        }

        if (!raised) {
            context.fillStyle = '#3a2410';
            context.font = 'bold 9px monospace';
            context.fillText('Λ', 0, 3);
        }

        context.restore();
    },

    // Високий плетений щит спарабари (у Безсмертного — менший): рамка з поперечним плетінням.
    drawWickerShield(unit, direction) {
        const elite = unit.type === ELITE;
        const top = elite ? -11 : -16;
        const height = elite ? 13 : 19;
        const left = direction * ASPIS_X - 3;

        context.save();
        context.globalAlpha *= 0.55;
        context.fillRect(left, top, 6, height);
        context.restore();

        context.lineWidth = 1;
        context.strokeRect(left, top, 6, height);
        context.beginPath();

        for (let y = top + 3; y < top + height; y += 3) {
            context.moveTo(left, y);
            context.lineTo(left + 6, y);
        }

        context.stroke();
    },

    // Пращник: після пострілу ремінь крутиться над головою з каменем на кінці, інакше висить з руки.
    drawSlinger(unit, direction, time) {
        const handX = direction * 3;
        const handY = -9;
        const swinging = unit.throwTimer > 0 || unit.reload < 0.5;
        const angle = swinging ? time * 22 * direction : Math.PI / 2 - direction * 0.3;
        const endX = handX + Math.cos(angle) * 9;
        const endY = handY + Math.sin(angle) * 9;

        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(handX, handY);
        context.lineTo(endX, endY);
        context.stroke();

        context.beginPath();
        context.arc(endX, endY, 1.8, 0, Math.PI * 2);
        context.fill();
    },

    // Лучник: дуга лука, повернута за кутом пострілу; між пострілами тятива натягнута і стріла на ній.
    drawArcher(unit, direction) {
        const drawn = unit.throwTimer === 0;

        context.save();
        context.translate(direction * 5, -8);
        context.rotate(unit.aimAngle);

        context.lineWidth = 1.5;
        context.beginPath();
        context.arc(0, 0, 9, -1.1, 1.1);
        context.stroke();

        const endX = Math.cos(1.1) * 9;
        const endY = Math.sin(1.1) * 9;
        const nockX = drawn ? -4 : endX;

        context.lineWidth = 0.8;
        context.beginPath();
        context.moveTo(endX, -endY);
        context.lineTo(nockX, 0);
        context.lineTo(endX, endY);
        context.stroke();

        if (drawn) {
            context.lineWidth = 1;
            context.beginPath();
            context.moveTo(nockX, 0);
            context.lineTo(12, 0);
            context.stroke();
        }

        context.restore();
    },

    // Над Леонідом — золотий трикутник (щоб гравець бачив себе в натовпі) і смужка здоров'я.
    drawHeroMarker(unit, time) {
        const share = clamp(unit.health / unit.maxHealth, 0, 1);

        context.save();
        context.shadowBlur = 0;
        context.globalAlpha = 1;
        context.fillStyle = '#3a2410';
        context.fillRect(-10, -40, 20, 3);
        context.fillStyle = share > 0.35 ? LEGEND_COLOR : BLOOD_COLOR;
        context.fillRect(-10, -40, 20 * share, 3);
        context.fillStyle = LEGEND_COLOR;
        context.font = SPRITE_FONT;
        context.fillText('▼', 0, -27 + Math.sin(time * 5) * 1.5);
        context.restore();
    },

    // Режим гравця: приціл дротика біля курсора, панель Леоніда внизу ліворуч і повідомлення.
    drawPlayer(leonidas) {
        context.save();
        context.textBaseline = 'alphabetic';

        if (player.enabled && player.hasMouse) {
            context.strokeStyle = LEGEND_COLOR;
            context.globalAlpha = 0.8;
            context.lineWidth = 1;
            context.beginPath();
            context.moveTo(player.mouseX - 6, player.mouseY);
            context.lineTo(player.mouseX + 6, player.mouseY);
            context.moveTo(player.mouseX, player.mouseY - 6);
            context.lineTo(player.mouseX, player.mouseY + 6);
            context.stroke();
            context.globalAlpha = 1;
        }

        if (leonidas) {
            this.drawCommands(leonidas);
        }

        // Ціль кидка списа — золоті дужки навколо ворога під курсором.
        if (player.enabled && player.target) {
            const target = player.target;
            const y = target.y - UNIT_HIT_CENTER_Y;

            context.strokeStyle = LEGEND_COLOR;
            context.lineWidth = 1.5;
            context.beginPath();
            context.moveTo(target.x - 8, y - 12);
            context.lineTo(target.x - 11, y - 12);
            context.lineTo(target.x - 11, y + 12);
            context.lineTo(target.x - 8, y + 12);
            context.moveTo(target.x + 8, y - 12);
            context.lineTo(target.x + 11, y - 12);
            context.lineTo(target.x + 11, y + 12);
            context.lineTo(target.x + 8, y + 12);
            context.stroke();
        }

        if (player.enabled && leonidas) {
            const spear = leonidas.javelinReload > 0 ? leonidas.javelinReload.toFixed(1) + 's' : 'READY';
            const status = `♛ LEONIDAS LV ${battle.leonidasLevel + 1}  HP ${Math.ceil(leonidas.health)}/${leonidas.maxHealth}` +
                (leonidas.regenerating ? ' (+)' : '') +
                `  KILLS ${leonidas.kills}  SPEAR THROW ${spear}` + (player.shield ? '  [SHIELD]' : '');

            context.font = 'bold 13px monospace';
            context.textAlign = 'left';
            context.fillStyle = LEGEND_COLOR;
            context.fillText(status, 12, world.height - 12);
        }

        if (player.messageTimer > 0) {
            context.font = 'bold 18px monospace';
            context.textAlign = 'center';
            context.globalAlpha = Math.min(1, player.messageTimer);
            context.fillStyle = LEGEND_COLOR;
            context.shadowColor = LEGEND_COLOR;
            context.shadowBlur = 10;
            context.fillText(player.message, world.width / 2, world.height * 0.18);
        }

        context.restore();
    },

    // Підказка новачкові внизу по центру, над панеллю Леоніда.
    drawHint(text) {
        context.save();
        context.font = 'bold 13px monospace';
        context.textAlign = 'center';
        context.textBaseline = 'alphabetic';
        context.fillStyle = '#05030a';
        context.globalAlpha = 0.7;

        const width = context.measureText(text).width + 24;

        context.fillRect(world.width / 2 - width / 2, world.height - 70, width, 22);
        context.globalAlpha = 1;
        context.fillStyle = LEGEND_COLOR;
        context.fillText(text, world.width / 2, world.height - 54);
        context.restore();
    },

    // Нічні картки: по центру екрана, клавіші 1–4 або клік; угорі — скільки ще чекає вибір.
    drawPerkChoice() {
        const cards = progress.choice;
        const width = 150;
        const height = 86;
        const gap = 14;
        const left = world.width / 2 - (cards.length * width + (cards.length - 1) * gap) / 2;
        const top = world.height * 0.36;

        context.save();
        context.globalAlpha = 0.85;
        context.fillStyle = '#05030a';
        context.fillRect(0, top - 46, world.width, height + 70);
        context.globalAlpha = 1;
        context.textAlign = 'center';
        context.textBaseline = 'alphabetic';
        context.font = 'bold 15px monospace';
        context.fillStyle = LEGEND_COLOR;
        context.fillText(`COUNCIL BY THE FIRE — CHOOSE ONE (${Math.ceil(progress.choiceTimer)})`, world.width / 2, top - 20);

        progress.cardRects = cards.map((id, index) => {
            const x = left + index * (width + gap);
            const perk = NIGHT_PERKS[id];

            context.strokeStyle = TEAM_COLORS[GREEKS];
            context.lineWidth = 1.5;
            context.strokeRect(x, top, width, height);
            context.font = 'bold 13px monospace';
            context.fillStyle = LEGEND_COLOR;
            context.fillText(`[${index + 1}]`, x + width / 2, top + 18);
            context.fillStyle = TEAM_COLORS[GREEKS];
            context.fillText(perk.name, x + width / 2, top + 38);
            context.font = '11px monospace';
            context.fillStyle = '#d8d0c0';
            this.wrapText(perk.text, x + width / 2, top + 56, width - 12, 13);

            return { x, y: top, width, height };
        });

        context.restore();
    },

    // Текст у кілька рядків по ширині maxWidth (по словах).
    wrapText(text, x, y, maxWidth, lineHeight) {
        let line = '';

        for (const word of text.split(' ')) {
            const test = line ? line + ' ' + word : word;

            if (context.measureText(test).width > maxWidth && line) {
                context.fillText(line, x, y);
                line = word;
                y += lineHeight;
            } else {
                line = test;
            }
        }

        context.fillText(line, x, y);
    },

    // Рядок наказів над панеллю Леоніда: клавіша, назва, готовність / скільки ще діє / перезарядка.
    // Коли Леонідом керує ШІ — ще й підказка, як узяти керування.
    drawCommands(leonidas) {
        const parts = Object.entries(COMMANDS).map(([id, command]) => {
            let state = 'READY';

            if (commands.timer[id] > 0) {
                state = 'NOW';
            } else if (commands.cooldown[id] > 0) {
                state = Math.ceil(commands.cooldown[id]) + 's';
            }

            return `${command.key} ${command.name} ${state}`;
        });

        context.font = 'bold 12px monospace';
        context.textAlign = 'left';
        context.fillStyle = TEAM_COLORS[GREEKS];
        context.fillText(parts.join('   '), 12, world.height - 30);

        if (!player.enabled) {
            context.fillStyle = LEGEND_COLOR;
            context.fillText('WASD / CLICK — LEAD AS LEONIDAS', 12, world.height - 12);
        }
    },

    // Золота зірка над легендою, що пульсує.
    drawLegendStar(x, y, time) {
        context.globalAlpha = 0.7 + Math.sin(time * 6) * 0.3;
        context.fillStyle = LEGEND_COLOR;
        context.font = SPRITE_FONT;
        context.fillText('★', x, y);
        context.globalAlpha = 1;
    },

    // --- Projectiles -------------------------------------------------------

    PROJECTILE_COLORS: { stone: '#cfc6b0', javelin: '#d8c8a0', arrow: '#c8b89a' },

    // Стріла й дротик — лінії вздовж курсу (стріла з оперенням), камінь — крапка.
    // Те, що стирчить із землі, згасає в останню секунду.
    drawProjectile(projectile) {
        context.save();
        context.translate(projectile.x, projectile.y);
        context.rotate(projectile.angle);
        context.globalAlpha = projectile.stuckTimer > 0 ? Math.min(1, projectile.stuckTimer) * 0.8 : 1;

        const color = projectile.fire ? '#ffb347' : this.PROJECTILE_COLORS[projectile.kind];

        context.fillStyle = color;
        context.strokeStyle = color;

        if (projectile.kind === 'stone') {
            context.beginPath();
            context.arc(0, 0, 1.8, 0, Math.PI * 2);
            context.fill();
            context.restore();
            return;
        }

        const length = projectile.kind === 'javelin' ? JAVELIN_LENGTH : 10;

        context.lineWidth = projectile.kind === 'javelin' ? 1.5 : 1;
        context.beginPath();
        context.moveTo(-length, 0);
        context.lineTo(0, 0);
        context.stroke();

        context.lineWidth = 2.5;
        context.beginPath();
        context.moveTo(-2.5, 0);
        context.lineTo(0, 0);
        context.stroke();

        if (projectile.kind === 'arrow') {
            context.lineWidth = 1;
            context.beginPath();
            context.moveTo(-length, 0);
            context.lineTo(-length - 3, -2.5);
            context.moveTo(-length, 0);
            context.lineTo(-length - 3, 2.5);
            context.stroke();
        }

        context.restore();
    },

    // --- Overlays ----------------------------------------------------------

    drawBanner(banner) {
        const fade = Math.min(1, banner.life / (banner.maximumLife * 0.4));

        context.save();
        context.textAlign = 'center';
        context.font = 'bold 16px monospace';
        context.globalAlpha = fade;
        context.fillStyle = banner.color;
        context.shadowColor = banner.color;
        context.shadowBlur = 12;
        // Напис не вилазить за краї поля.
        const half = context.measureText(banner.text).width / 2 + 10;

        context.fillText(banner.text, clamp(banner.x, half, Math.max(half, world.width - half)), banner.y);
        context.restore();
    },

    // Ніч (strength 0..1): багаття біля грецької стіни й у перському таборі, а в ніч зради —
    // ланцюжок смолоскипів Безсмертних, що йде гірським хребтом справа наліво.
    drawNight(time, strength) {
        const fires = [
            world.basePosition(GREEKS) - 20,
            world.basePosition(GREEKS) + 30,
            world.width - 64,
            world.width - 112,
            world.width - 160
        ];

        context.save();
        context.font = SPRITE_FONT;
        context.textAlign = 'center';
        context.globalAlpha = strength;

        fires.forEach((x, index) => {
            const flicker = Math.floor(time * 9 + index * 3) % CAMPFIRE_COLORS.length;

            context.fillStyle = CAMPFIRE_COLORS[flicker];
            context.shadowColor = CAMPFIRE_COLORS[1];
            context.shadowBlur = 14;
            context.fillText(flicker === 0 ? '^' : '*', x, this.cliffBase() + 8);
            context.fillStyle = '#5a3a20';
            context.shadowBlur = 0;
            context.fillText('==', x, this.cliffBase() + 16);
        });

        if (campaign.betrayalNight) {
            const progress = campaign.clock / NIGHT_LENGTH;
            const head = world.width * (0.95 - 0.9 * progress);

            context.fillStyle = CAMPFIRE_COLORS[1];
            context.shadowColor = CAMPFIRE_COLORS[1];
            context.shadowBlur = 8;

            for (let index = 0; index < TORCH_COUNT; index++) {
                const x = head + index * 16;

                if (x > 0 && x < world.width) {
                    context.fillText('.', x, this.ridgeY(x) - 2 + Math.sin(time * 6 + index) * 1.5);
                }
            }
        }

        context.restore();
    },

    // Затемнення неба під «хмарою стріл».
    drawDusk(amount) {
        context.save();
        context.globalAlpha = amount;
        context.fillStyle = '#05030a';
        context.fillRect(0, 0, world.width, world.height);
        context.restore();
    },

    formatTime(seconds) {
        const minutes = Math.floor(seconds / 60);

        return String(minutes).padStart(2, '0') + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
    },

    // Рядок угорі: резерв Греків і скільки їх у проході, скільки тримається прохід, скільки Персів загинуло.
    drawHud() {
        const greeksInPass = battle.groundUnits.filter(unit => unit.active && unit.team === GREEKS).length;

        context.save();
        context.font = 'bold 13px monospace';
        context.textBaseline = 'top';

        context.textAlign = 'left';
        context.fillStyle = TEAM_COLORS[GREEKS];
        context.fillText(`Λ ${battle.greekReserve}/${battle.reserveMax}  ⚔ ${greeksInPass}`, 12, 10);

        const waves = battle.waves;
        const days = battle.campaign;
        let status;

        if (days.night) {
            status = `NIGHT ${days.day}  ·  DAWN IN ${Math.ceil(days.timeLeft)}`;
        } else {
            status = `DAY ${days.day} ${WEATHER[days.weather].name}  ·  ` +
                (days.lastDay ? 'HOLD ' : 'DUSK IN ') + this.formatTime(days.timeLeft);

            if (waves.number > 0 && waves.pause > 0 && Number.isFinite(waves.pause)) {
                status += `  ·  WAVE ${waves.number + 1} IN ${Math.ceil(waves.pause)}`;
            } else if (waves.number > 0) {
                status += `  ·  WAVE ${waves.number}` + (waves.broken ? ' FLEES' : '');
            }
        }

        context.textAlign = 'center';
        context.fillStyle = '#d8d0c0';
        context.fillText(status, world.width / 2, 10);

        // Попередження: бій на два фронти, і скільки лишилось стіні.
        const warnings = [];

        if (battle.wall.max > 0 && battle.wall.hp < battle.wall.max) {
            warnings.push(battle.wall.hp > 0 ? `WALL ${Math.ceil(battle.wall.hp / battle.wall.max * 100)}%` : 'WALL BREACHED');
        }

        if (battle.twoFronts) {
            warnings.push('TWO FRONTS — THE MEN TIRE');
        }

        if (warnings.length > 0) {
            context.fillStyle = BLOOD_COLOR;
            context.fillText(warnings.join('  ·  '), world.width / 2, 28);
        }

        context.textAlign = 'right';
        context.fillStyle = TEAM_COLORS[PERSIANS];
        const mode = progress.battleDaily ? 'DAILY' : `TRIAL ${progress.battleTrial + 1}`;
        const modifiers = progress.battleModifiers.size > 0 ? ` +${progress.battleModifiers.size} MOD` : '';

        context.fillText(`SLAIN ${battle.persiansSlain}  ·  ${mode}${modifiers}`, world.width - 12, 10);

        context.restore();
    },

    // Кінець бою: заголовок, підсумок, цитата, хроніка по днях, рейтинг і слава, рекорди й досягнення.
    drawResult() {
        const centerX = world.width / 2;
        const top = Math.max(50, world.height * 0.32 - 60);
        const won = battle.victory;
        const result = progress.result;
        let y = top + 34;

        context.save();
        context.globalAlpha = 0.8;
        context.fillStyle = '#05030a';
        context.fillRect(0, top, world.width, 300);
        context.globalAlpha = 1;
        context.textAlign = 'center';
        context.textBaseline = 'alphabetic';

        const title = won ? 'THE HOT GATES HOLD' : battle.leonidasFallen ? 'LEONIDAS HAS FALLEN' : 'THE HOT GATES HAVE FALLEN';
        const daily = progress.battleDaily ? 'DAILY TRIAL  ·  ' : '';

        context.font = 'bold 28px monospace';
        context.fillStyle = won ? LEGEND_COLOR : TEAM_COLORS[GREEKS];
        context.fillText(title, centerX, y);

        const outcome = won ? `Held all ${CAMPAIGN_DAYS} days` : `Fell on day ${battle.campaign.day} of ${CAMPAIGN_DAYS}`;
        const leonidas = `  ·  Leonidas: ${battle.leonidasKills} kills`;

        context.font = 'bold 14px monospace';
        context.fillStyle = '#d8d0c0';
        context.fillText(`${daily}${outcome}  ·  held ${this.formatTime(battle.elapsed)}  ·  waves: ${battle.waves.number}`,
            centerX, y += 28);
        context.fillText(`Persians slain: ${battle.persiansSlain} (${battle.persiansDrowned} drowned)${leonidas}`,
            centerX, y += 18);

        context.font = 'italic 12px monospace';
        context.fillStyle = '#a89c88';

        if (won) {
            context.fillText('Xerxes turns his host back from the pass.  "Come and take them."  — Leonidas (Plutarch)',
                centerX, y += 24);
        } else {
            context.fillText('"Go tell the Spartans, stranger passing by, that here, obedient to their laws, we lie."',
                centerX, y += 24);
            context.fillText('— Simonides', centerX, y += 14);
        }

        if (result) {
            context.font = '11px monospace';
            context.fillStyle = '#c8bca8';

            for (const line of result.chronicle) {
                context.fillText(line, centerX, y += 16);
            }

            const extra = result.records.map(record => 'NEW RECORD: ' + record)
                .concat(result.achievements.map(name => '★ ' + name));

            if (result.unlocked) {
                extra.push(`TRIAL ${progress.unlockedTrial + 1} UNLOCKED`);
            }

            if (battle.fallenHeroes.length > 0) {
                extra.push('FALLEN: ' + battle.fallenHeroes.join(', '));
            }

            context.font = 'bold 15px monospace';
            context.fillStyle = LEGEND_COLOR;
            context.fillText(`RATING ${result.rating}  ·  +${result.glory} GLORY (total ${progress.glory})`,
                centerX, y += 26);
            context.font = 'bold 11px monospace';
            this.wrapText(extra.join('  ·  '), centerX, y += 18, world.width - 40, 14);
        }

        context.font = 'bold 13px monospace';
        context.fillStyle = TEAM_COLORS[GREEKS];
        context.fillText(`R — fight again (${Math.ceil(battle.fallenTimer)})  ·  4 — AGOGE (upgrades)`,
            centerX, top + 288);
        context.restore();
    },

    // Таблиця "найкращий рахунок / потрібно до легенди" для обох команд.
    drawScores(teams) {
        const lineHeight = 17;
        const format = value => Number.isInteger(value) ? String(value) : value.toFixed(1);

        context.save();
        context.font = 'bold 12px monospace';
        context.textBaseline = 'top';

        teams.forEach((rows, team) => {
            const x = team === GREEKS ? 16 : world.width - 16;

            context.textAlign = team === GREEKS ? 'left' : 'right';
            context.fillStyle = TEAM_COLORS[team];
            context.fillText(TEAM_NAMES[team] + ' — TOP SCORE', x, 34);

            rows.forEach((row, index) => {
                const score = row.legendary
                    ? '★ LEGEND'
                    : format(Math.min(row.kills, row.needed)) + '/' + format(row.needed);

                context.fillStyle = row.legendary ? LEGEND_COLOR : TEAM_COLORS[team];
                context.fillText(row.name + ' ' + score, x, 56 + index * lineHeight);
            });
        });

        context.restore();
    },

    // --- Particles ---------------------------------------------------------

    // Дим і вогонь міняють символ і колір з віком; кольорові частинки (кров, пил, іскри) — крапки свого кольору.
    drawSmoke(smoke) {
        const progress = 1 - smoke.life / smoke.maximumLife;
        const characters = smoke.color ? this.PARTICLE_CHARACTERS : this.SMOKE_CHARACTERS;
        const characterIndex = Math.min(Math.floor(progress * characters.length), characters.length - 1);

        context.font = SPRITE_FONT;
        context.textAlign = 'center';
        context.globalAlpha = smoke.life / smoke.maximumLife * 0.75;

        if (smoke.color) {
            context.fillStyle = smoke.color;
        } else if (smoke.fire && progress < 0.45) {
            context.fillStyle = progress < 0.2 ? '#ffe65a' : '#ff6e28';
        } else {
            context.fillStyle = '#9ba0aa';
            context.globalAlpha *= 0.7;
        }

        context.fillText(characters[characterIndex], smoke.x, smoke.y);
        context.globalAlpha = 1;
    }
};
