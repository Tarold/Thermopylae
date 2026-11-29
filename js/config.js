'use strict';

// ---------------------------------------------------------------------------
// Canvas and world geometry
// ---------------------------------------------------------------------------

const canvas = document.getElementById('battlefield');
const context = canvas.getContext('2d');

// Камера наближена (VIEW_SCALE): без авіації небо порожнє, тож поле малюється крупніше.
// world.width/height — розміри поля у світових координатах (пікселі вікна / scale).
const world = {
    width: window.innerWidth,
    height: window.innerHeight,
    scale: 1,

    resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        this.scale = clamp(window.innerHeight / VIEW_HEIGHT, VIEW_SCALE_MIN, VIEW_SCALE_MAX);
        this.width = canvas.width / this.scale;
        this.height = canvas.height / this.scale;
    },

    groundLevel() {
        return this.height - 60;
    },

    laneLevel(lane) {
        return this.groundLevel() - LANE_OFFSETS[lane];
    },

    // Рівень, на якому снаряд падає: лінія цілі або загальна земля.
    impactLevel(targetLane) {
        return targetLane >= 0 ? this.laneLevel(targetLane) : this.groundLevel();
    },

    basePosition(team) {
        const margin = Math.min(115, this.width * 0.18);
        return team === 0 ? margin : this.width - margin;
    },

    // Найвужче місце проходу: далі за цю лінію Греки не наступають, а тримають стрій.
    holdLine() {
        return this.width * HOLD_LINE_SHARE;
    }
};


// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

// Наближення камери: стільки світових пікселів по висоті видно на екрані (у межах VIEW_SCALE_MIN..MAX).
const VIEW_HEIGHT = 420;
const VIEW_SCALE_MIN = 1;
const VIEW_SCALE_MAX = 2;

// Команди: 0 — Греки (ліворуч, бронза), 1 — Перси (праворуч, пурпур).
const GREEKS = 0;
const PERSIANS = 1;
const TEAM_COLORS = ['#e0a458', '#b58cff'];
const TEAM_NAMES = ['SPARTANS', 'PERSIANS'];
const SPARTAN_CREST_COLOR = '#e04a3a';
const GRAVITY = 180;

// Типи юнітів (індекс у UNIT_STATS[team]).
const INFANTRY = 0;   // гопліт / спарабара: спис і щит, метає дротик
const ELITE = 1;      // спартіат / Безсмертний: важкий воїн ближнього бою
const SLINGER = 2;    // пращник: камінь прямою наводкою
const ARCHER = 3;     // лучник: стріли по дузі (лише Перси)
const MELEE_TYPES = [INFANTRY, ELITE];

const LANE_OFFSETS = [38, 21, 4];
const LANE_SCALES = [0.78, 0.9, 1];

// Ближній бій: дальність списа, на якій воїн зупиняється перед ворогом, і крок між шеренгами.
// Друга шеренга (MELEE_STOP + RANK_SPACING) теж дістає ворога списом, третя вже ні.
const MELEE_REACH = 36;
const MELEE_STOP = 20;
const RANK_SPACING = 15;
// Скільки триває випад списом (анімація) і на скільки пікселів спис висувається вперед.
const STRIKE_TIME = 0.2;
const STRIKE_LUNGE = 8;

// Параметри юнітів: UNIT_STATS[team][type].
// reload — пауза між ударами списом / пострілами; range — дальність удару (ближній бій) або пострілу;
// block — шанс прийняти удар на щит (стріли без піднятого щита — ARROW_BLOCK_FACTOR цього шансу);
// javelin — чи метає воїн дротики (лише Греки: Перси йдуть у ближній бій);
// killValue — скільки вбивств отримує той, хто знищив юніта.
// legend: kills = скільки вбивств до статусу легенди, health = HP легенди, решта — перки:
// aura = бонус до блоку союзникам поруч, cleave = скільки ворогів зачіпає удар, shots = кількість снарядів за постріл,
// damage = шкода легенди, fire = вогняні стріли.
const UNIT_STATS = [
    [
        { name: 'HOPLITE', health: 6, javelin: true, speed: 24, range: MELEE_REACH, reload: 0.9, damage: 1.5, block: 0.45, killValue: 1,
            legend: { title: 'POLEMARCH', kills: 5, health: 10, aura: 0.15 } },
        { name: 'SPARTIATE', health: 9, javelin: true, speed: 22, range: MELEE_REACH, reload: 0.8, damage: 2.4, block: 0.55, killValue: 1,
            legend: { title: 'HERO OF SPARTA', kills: 6, health: 14, cleave: 2, damage: 3 } },
        { name: 'HELOT SLINGER', health: 2, speed: 26, range: 320, reload: 1.4, damage: 1, block: 0, killValue: 1,
            legend: { title: 'HELOT SLINGER', kills: 4, health: 4, shots: 2 } },
        { name: 'ARCHER', health: 2, speed: 20, range: 520, reload: 2.6, damage: 1.2, block: 0, killValue: 1,
            legend: { title: 'ARCHER', kills: 4, health: 4, shots: 3 } }
    ],
    [
        { name: 'SPARABARA', health: 3, speed: 27, range: MELEE_REACH, reload: 1.1, damage: 2.4, block: 0.15, killValue: 1,
            legend: { title: 'SPARABARA CAPTAIN', kills: 2, health: 6, aura: 0.1 } },
        { name: 'IMMORTAL', health: 6, speed: 24, range: MELEE_REACH, reload: 0.9, damage: 3.3, block: 0.3, killValue: 1,
            legend: { title: 'IMMORTAL CHAMPION', kills: 3, health: 9, cleave: 2, damage: 2.4 } },
        { name: 'SLINGER', health: 2, speed: 28, range: 190, reload: 1.8, damage: 0.9, block: 0, killValue: 1,
            legend: { title: 'SLINGER', kills: 5, health: 4, shots: 2 } },
        { name: 'ARCHER', health: 2, speed: 20, range: 240, reload: 3.4, damage: 0.9, block: 0, killValue: 1,
            legend: { title: 'MASTER ARCHER', kills: 6, health: 4, shots: 3, fire: true } }
    ]
];

// Контрбатарейний вогонь (COUNTER_FIRE[team]): пращники-ілоти насамперед стріляють по ворожих стрільцях у межах
// дальності, а перські стрільці завжди б'ють по найближчому (фаланзі). Ілоти б'ють далі за перських пращників,
// а ті підходять ближче за JAVELIN_RANGE до фаланги, тож їх дістають і дротики. Перські лучники стають
// за пращниками (дальність 240 від фаланги), тож ілоти (320) дістають і їх.
const COUNTER_FIRE = [true, true];

// Леонід — герой під керуванням гравця (клавіша 3). Завжди легенда: перки в legend (аура, удар по двох, шкода).
// Не бере воїна з резерву й не рахується в лімітах. Коли гравець вимикає режим, Леонід б'ється сам, як спартіат.
const LEONIDAS_STATS = {
    name: 'LEONIDAS', health: 40, javelin: true, speed: 42, range: MELEE_REACH, reload: 0.5, damage: 3.5, block: 0.6,
    killValue: 5,
    legend: { title: 'LEONIDAS', kills: Infinity, health: 40, aura: 0.15, cleave: 2, damage: 3.5 }
};
// Керування Леонідом: щит (утримання Shift/Space) блокує майже все, але Леонід не б'є й іде повільніше.
// Дротик (ПКМ) — у точку курсора на своїй лінії, з власною перезарядкою. Зміна лінії (W/S) — не частіше за LANE_SWITCH_TIME.
const LEONIDAS_SHIELD_BLOCK = 0.95;
const LEONIDAS_SHIELD_SPEED = 0.5;
const LEONIDAS_JAVELIN_RELOAD = 2.5;
const LEONIDAS_JAVELIN_DAMAGE = 3;
const LEONIDAS_LANE = 1;
// Без гравця Леонід стоїть за фалангою, на стільки позаду лінії утримання.
const LEONIDAS_AI_HOLD_BACK = RANK_SPACING * 3;
// Біля свого війська Леонід відновлюється: LEONIDAS_REGEN HP/с, коли поруч (|dx| < LEONIDAS_REGEN_RADIUS,
// своя або сусідня лінія) щонайменше LEONIDAS_REGEN_ALLIES живих Греків і його не ранили LEONIDAS_REGEN_DELAY с
// (щоб відновитися, треба відійти з першої шеренги за спини своїх).
const LEONIDAS_REGEN = 1.5;
const LEONIDAS_REGEN_RADIUS = 45;
const LEONIDAS_REGEN_ALLIES = 2;
const LEONIDAS_REGEN_DELAY = 3;
const LANE_SWITCH_TIME = 0.25;
// Підсвічування цілі кидка: ворог на лінії Леоніда не далі за стільки від курсора.
const THROW_PICK_RADIUS = 14;
// Підказки новачкові: перші стільки боїв, кожна — стільки секунд.
const HINT_BATTLES = 3;
const HINT_TIME = 5;
const PLAYER_MESSAGE_TIME = 2.5;

// Витривалість (0..1) воїнів ближнього бою. У бою (STAMINA_COMBAT_TIME с після удару чи пораненя) вона тане
// на STAMINA_DRAIN за секунду, поза боєм відновлюється на STAMINA_RECOVER. Утомлений б'є слабше
// (шкода × STAMINA_DAMAGE_MIN..1) і гірше тримає щит (блок × STAMINA_BLOCK_MIN..1). Леонід не втомлюється.
const STAMINA_DRAIN = 0.1;
const STAMINA_RECOVER = 0.15;
const STAMINA_COMBAT_TIME = 1.2;
const STAMINA_DAMAGE_MIN = 0.6;
const STAMINA_BLOCK_MIN = 0.75;
// Ротація шеренг (лише Греки): утомлений (< ROTATE_TIRED) воїн першої шеренги міняється місцями зі свіжим
// (> ROTATE_FRESH) воїном позаду на своїй лінії, не далі ROTATE_RANGE. Обидва переходять на нове місце
// зі швидкістю ROTATE_SPEED і в цей час не б'ються.
const ROTATE_TIRED = 0.35;
const ROTATE_FRESH = 0.7;
const ROTATE_RANGE = 50;
const ROTATE_SPEED = 70;

// Отизмос (тиск щитами): коли на лінії фронти Греків і Персів зійшлися ближче за PUSH_CONTACT, кожна сторона тисне
// вагою воїнів у глибину PUSH_DEPTH від свого фронту (PUSH_WEIGHT[team][type] × витривалість, не менше PUSH_STAMINA_MIN).
// Обидві маси зсуваються в бік слабшої зі швидкістю PUSH_SPEED × (різниця / сума ваг), не швидше за PUSH_MAX.
// Греків не можна відтіснити далі за PUSH_WALL_MARGIN від стіни. Леонід важить PUSH_HERO_WEIGHT.
const PUSH_CONTACT = MELEE_REACH;
const PUSH_DEPTH = 50;
const PUSH_WEIGHT = [[1.3, 1.6, 0, 0], [0.8, 1.1, 0, 0]];
const PUSH_HERO_WEIGHT = 2.5;
const PUSH_STAMINA_MIN = 0.3;
const PUSH_SPEED = 30;
const PUSH_MAX = 14;
const PUSH_WALL_MARGIN = 40;
// Греки, яких тиск заніс за лінію утримання, коли ворога поруч немає, повертаються назад зі швидкістю REFORM_SPEED.
const REFORM_SPEED = 18;

// Накази Леоніда (клавіші COMMAND_KEYS), поки він живий. cooldown — пауза між наказами одного виду, duration — скільки діє.
// Удаваний відступ (Геродот, VII.211): FEIGN_FLEE_TIME с Греки біжать до стіни (FEIGN_SPEED), Перси поблизу
// (FEIGN_LURE_RANGE від фронту Греків) кидаються навздогін і ламають стрій (disordered: швидші в FEIGN_CHASE_SPEED разів,
// не блокують, не тримають шеренгу). Потім Греки розвертаються: FEIGN_COUNTER_TIME с б'ють у FEIGN_COUNTER_DAMAGE рази сильніше,
// а Перси весь цей час ще без строю.
// Стіна щитів: Греки стоять (не наступають), блок + SHIELD_WALL_BLOCK, тиск × SHIELD_WALL_PUSH.
// Уперед: Греки можуть піти за лінію утримання на CHARGE_DISTANCE, тиск × CHARGE_PUSH.
const COMMAND_KEYS = { q: 'feign', e: 'wall', f: 'charge' };
const COMMANDS = {
    feign: { key: 'Q', name: 'FEIGNED RETREAT', cooldown: 35 },
    wall: { key: 'E', name: 'SHIELD WALL', cooldown: 25, duration: 6 },
    charge: { key: 'F', name: 'FORWARD', cooldown: 30, duration: 6 }
};
const FEIGN_FLEE_TIME = 2.5;
const FEIGN_SPEED = 32;
const FEIGN_LURE_RANGE = 160;
const FEIGN_CHASE_SPEED = 1.15;
const FEIGN_COUNTER_TIME = 4;
const FEIGN_COUNTER_DAMAGE = 2.5;
const SHIELD_WALL_BLOCK = 0.25;
const SHIELD_WALL_PUSH = 1.6;
const CHARGE_DISTANCE = 90;
const CHARGE_PUSH = 1.5;

// --- Особливі Перси ------------------------------------------------------------
// Офіцер із батогом: OFFICERS_PER_WAVE на хвилю (не з тилу), стоїть позаду своїх (не ближче OFFICER_STANDOFF
// до Греків) і підганяє хвилю. Якщо його вбити, хвиля тікає раніше: її поріг втрат меншає на OFFICER_BREAK.
const OFFICER_STATS = {
    name: 'OFFICER', health: 5, speed: 27, range: MELEE_REACH, reload: 1.2, damage: 1.5, block: 0.3, killValue: 2,
    legend: { title: 'OFFICER', kills: Infinity, health: 5 }
};
const OFFICERS_PER_WAVE = 2;
const OFFICER_STANDOFF = 110;
const OFFICER_BREAK = 0.2;
const OFFICER_WHIP_TIME = [1.5, 3];
// Сакський сокирник (з хвилі AXEMAN_FROM_WAVE, частка AXEMAN_SHARE хвилі): без щита, але кожен удар
// розбиває щит цілі на SHIELD_BREAK_TIME с (блок × SHIELD_BREAK_FACTOR).
const AXEMAN_STATS = {
    name: 'SAKA AXEMAN', health: 4, speed: 26, range: MELEE_REACH, reload: 1.2, damage: 2.6, block: 0, killValue: 1,
    legend: { title: 'SAKA CHIEFTAIN', kills: 3, health: 7, cleave: 2, damage: 3 }
};
const AXEMAN_FROM_WAVE = 3;
const AXEMAN_SHARE = 0.08;
const SHIELD_BREAK_TIME = 8;
const SHIELD_BREAK_FACTOR = 0.4;
// Ксеркс на троні: кожні XERXES_LEAP_EVERY загиблих Персів він «тричі зіскакує з трону» (Геродот, VII.212),
// не більше XERXES_LEAPS разів за бій; наступна хвиля — у XERXES_SURGE рази більша.
const XERXES_LEAP_EVERY = 120;
const XERXES_LEAPS = 3;
const XERXES_SURGE = 1.4;

// --- Поле бою -----------------------------------------------------------------
// Тіла: кожен загиблий лишається на землі (не більше BODY_MAX, до світанку — тоді їх ховають). Хто йде через тіла
// на своїй лінії (у межах BODY_RADIUS), сповільнюється на BODY_SLOW за кожне, але не нижче BODY_SLOW_MIN.
const BODY_MAX = 160;
const BODY_RADIUS = 8;
const BODY_SLOW = 0.15;
const BODY_SLOW_MIN = 0.5;
// Фокейська стіна: Безсмертні з тилу мусять спершу її пробити (WALL_HP; кожен удар — шкода × WALL_DAMAGE_FACTOR).
// Б'ють ті, хто стоїть ближче WALL_FRONT до стіни. Щоночі стіну лагодять на WALL_NIGHT_REPAIR її міцності;
// картка «Repair the Wall» — повністю і ще +WALL_PERK_BONUS до міцності.
const WALL_HP = 600;
const WALL_DAMAGE_FACTOR = 0.3;
const WALL_FRONT = 24;
const WALL_NIGHT_REPAIR = 0.5;
const WALL_PERK_BONUS = 0.5;
// Бій біля стіни. Поки стіна стоїть, Греки не заходять за неї ближче WALL_INNER від центру стіни, а Безсмертні ззовні
// б'ють тільки стіну. Греки біля стіни (не далі WALL_INNER + WALL_DEFENDER_ZONE) дістають їх списом через парапет
// на WALL_STRIKE_REACH, а ілоти насамперед кидають каміння в тих, хто ламає стіну.
// Стіна падає проломом на одній лінії (breachLane, тріщину видно від WALL_CRACK_SHARE міцності): далі лише через пролом.
const WALL_INNER = 30;
const WALL_DEFENDER_ZONE = 15;
const WALL_STRIKE_REACH = 70;
const WALL_CRACK_SHARE = 0.4;
// Тиловий загін ламається, якщо за REAR_SHOCK_WINDOW с загинуло REAR_SHOCK_KILLS його воїнів: решта тікає в гори,
// і до кінця хвилі з тилу більше ніхто не приходить.
const REAR_SHOCK_KILLS = 10;
const REAR_SHOCK_WINDOW = 10;
// Наказ «Уперед»: кожен убитий на фронті рахується хвилі як CHARGE_MORALE втрат (хвиля тікає раніше).
const CHARGE_MORALE = 2;
// Бій на два фронти (Безсмертні біля стіни чи в тилу, і фронт у зіткненні): Греки втомлюються в TWO_FRONT_DRAIN рази швидше.
const TWO_FRONT_DRAIN = 1.5;
// Греки самі не кидають фронт заради тилу: на Безсмертних позаду реагують, лише коли ті ближче REAR_REACT_DISTANCE.
// Вивести фалангу до стіни — рішення гравця (Q «To the wall!»).
const REAR_REACT_DISTANCE = 60;
// Погода на день (оголошується на світанку): rain — стріли × arrows, fog — усі стріли й каміння × ranged,
// heat — витривалість тане × stamina. weight — шанс вибору.
const WEATHER = {
    clear: { name: 'CLEAR SKY', weight: 4 },
    rain: { name: 'RAIN', weight: 2, arrows: 0.5 },
    fog: { name: 'SEA FOG', weight: 2, ranged: 0.7 },
    heat: { name: 'SCORCHING HEAT', weight: 2, stamina: 1.4 }
};

// --- Прогрес -----------------------------------------------------------------
// Без гравця Перси сильніші й перемагають; усе, що дає шанс вистояти, — рішення гравця: накази, Леонід,
// нічні картки (вибір PERK_CHOICE_TIME с, ШІ не обирає), агоге між боями (купується за славу) і рівень випробування.
const PROGRESS_STORAGE_KEY = 'thermopylae-progress-v1';
// Агоге (клавіша 4): постійні покращення. value — ефект за рівень, cost — ціна кожного рівня в славі.
const AGOGE = {
    shields: { name: 'BRONZE SHIELDS', text: '+2% Greek block', value: 0.02, cost: [40, 100, 220] },
    spears: { name: 'SPEAR DRILL', text: '+5% Greek damage', value: 0.05, cost: [40, 100, 220] },
    muster: { name: 'LARGER MUSTER', text: '+10 men in reserve', value: 10, cost: [50, 120, 250] },
    vigor: { name: "KING'S VIGOR", text: '+5 Leonidas HP', value: 5, cost: [40, 100, 220] },
    strategos: { name: 'STRATEGOS', text: '-10% order cooldowns', value: 0.1, cost: [50, 120, 250] },
    council: { name: 'WAR COUNCIL', text: '4 cards each night', value: 1, cost: [150] }
};
// Нічні картки: діють до кінця бою.
const NIGHT_PERKS = {
    wall: { name: 'REPAIR THE WALL', text: 'the Wall fully repaired and 50% stronger; Greeks shove 25% harder' },
    slings: { name: 'STONES FOR HELOTS', text: '+4 helot slingers, +30% stone damage' },
    wounded: { name: 'TEND THE WOUNDED', text: '+30 men back to the reserve' },
    scouts: { name: 'SCOUTS ON THE PATH', text: 'fewer Immortals from the rear on day 3' },
    drill: { name: 'DRILL THE PHALANX', text: 'phalanx block bonus x1.5' },
    sharpen: { name: 'SHARPEN THE SPEARS', text: '+15% Greek damage' },
    council: { name: 'COUNCIL OF WAR', text: 'order cooldowns -30%' },
    guard: { name: "THE KING'S GUARD", text: '+15 Leonidas HP, fully healed' }
};
const PERK_CHOICE_TIME = 20;
const PERK_WALL_PUSH = 1.25;
const PERK_SLINGS_LIMIT = 4;
const PERK_SLINGS_DAMAGE = 1.3;
const PERK_WOUNDED_RESERVE = 30;
const PERK_SCOUTS_REAR_SHARE = 0.3;
const PERK_DRILL_PHALANX = 1.5;
const PERK_SHARPEN_DAMAGE = 1.15;
const PERK_COUNCIL_COOLDOWN = 0.7;
const PERK_GUARD_HEALTH = 15;
// Рівні Леоніда: пороги вбивств; кожен рівень дає +HP (і лікує на стільки ж), +шкоди, швидший кидок списа.
const LEONIDAS_LEVEL_KILLS = [10, 25, 45, 70, 100];
const LEONIDAS_LEVEL_HEALTH = 5;
const LEONIDAS_LEVEL_DAMAGE = 0.08;
const LEONIDAS_LEVEL_THROW = 0.1;
// Ветерани: Греки, що пережили день, на світанку отримують більше здоров'я й шкоди.
const VETERAN_HEALTH = 1.3;
const VETERAN_DAMAGE = 1.1;
const VETERAN_COLOR = '#ffe2b0';
// Випробування (рівень складності): кожна перемога відкриває наступне. За рівень: шкода Персів +TRIAL_PERSIAN_DAMAGE,
// ріст хвиль +TRIAL_WAVE_GROWTH, слави більше на TRIAL_GLORY.
const TRIAL_PERSIAN_DAMAGE = 0.12;
const TRIAL_WAVE_GROWTH = 2;
const TRIAL_GLORY = 0.25;
// Слава за бій: Перси / GLORY_PER_SLAIN, за кожен прожитий день, за перемогу, за кожне вбивство Леоніда.
const GLORY_PER_SLAIN = 5;
const GLORY_PER_DAY = 25;
const GLORY_VICTORY = 150;
const GLORY_PER_LEONIDAS_KILL = 1;
// Рейтинг S: перемога, і Леонід убив щонайменше стільки.
const RATING_S_KILLS = 60;
// Перси вчаться: кожен наступний удаваний відступ у бою ламає стрій лише з шансом FEIGN_LEARN^(разів до того);
// на стіну щитів вони відповідають «хмарою стріл» не пізніше ніж за WALL_STORM_DELAY с.
const FEIGN_LEARN = 0.7;
// Загін ветеранів між боями: Грек, що вбив SQUAD_MIN_KILLS ворогів, отримує ім'я. Після бою живі з іменами (до SQUAD_MAX)
// стають загоном і виходять у наступний бій ветеранами з набраними вбивствами; хто загинув — лишається в пам'яті.
const SQUAD_MIN_KILLS = 5;
const SQUAD_MAX = 5;
const SPARTAN_NAMES = ['DIENEKES', 'ALPHEUS', 'MARON', 'EURYTUS', 'ARISTODEMUS', 'PANTITES', 'DITHYRAMBUS',
    'MEGISTIAS', 'DEMOPHILUS', 'AGIS', 'BRASIDAS', 'LYKON', 'ORSIPPOS', 'POLYDORUS', 'KLEOMENES', 'TELEKLOS',
    'ANAXANDROS', 'EUKLEIDAS', 'THEOPOMPOS', 'ARCHIDAMOS'];
// Модифікатори випробувань (вмикаються в агоге): кожен робить бій важчим і додає слави.
const MODIFIERS = {
    nohelots: { name: 'NO HELOTS', text: 'no helot slingers', glory: 0.25 },
    nowall: { name: 'NO WALL', text: 'the Phocian Wall lies in ruins', glory: 0.25 },
    nocouncil: { name: 'NO COUNCIL', text: 'no cards at night', glory: 0.25 },
    slow: { name: 'SLOW ORDERS', text: 'order cooldowns doubled', glory: 0.25 }
};
// Досягнення: за кожне нове — ACHIEVEMENT_GLORY слави.
const ACHIEVEMENTS = {
    first: { name: 'HOLD THE GATES', text: 'win a battle' },
    unbroken: { name: 'UNBROKEN', text: 'win with Leonidas never below half health' },
    spear: { name: 'SPEAR OF THE KING', text: 'Leonidas kills 15 with thrown spears in a battle' },
    officers: { name: 'CUT OFF THE HEAD', text: 'kill 8 officers in a battle' },
    nofeign: { name: 'NO STEP BACK', text: 'win without a feigned retreat' },
    hundred: { name: 'THE HUNDRED', text: 'Leonidas kills 100 in a battle' },
    wall: { name: 'THE WALL STANDS', text: 'win with the Wall unbroken' },
    trial3: { name: 'TRIAL BY FIRE', text: 'unlock trial 3' },
    squad: { name: 'BAND OF BROTHERS', text: 'have a squad of 5 named veterans' },
    daily: { name: 'DAY OF GLORY', text: 'win a daily trial' }
};
const ACHIEVEMENT_GLORY = 50;
const ACHIEVEMENT_SPEAR_KILLS = 15;
const ACHIEVEMENT_OFFICERS = 8;
const ACHIEVEMENT_HUNDRED = 100;
const WALL_STORM_DELAY = 6;

// Греки йдуть до найвужчого місця проходу (частка ширини поля) і тримають там стрій.
// Пращники стоять на SLINGER_HOLD_BACK позаду фаланги.
const HOLD_LINE_SHARE = 0.36;
const SLINGER_HOLD_BACK = 70;

// Скільки Греків є загалом: кожне підкріплення бере воїна з цього резерву. Коли він вичерпаний
// і в проході нікого не лишилося — бій програно.
const GREEK_RESERVE = 300;

// Підкріплення: інтервал (с) між появою юнітів на одній лінії і ваги вибору типу для кожної команди.
// Перська піхота приходить хвилями (PERSIAN_WAVES), а спавнер Персів дає лише пращників і лучників.
const SPAWN_INTERVAL = [[3.2, 6], [3.5, 6.5]];
const SPAWN_WEIGHTS = [
    [0.55, 0.3, 0.15, 0],
    [0, 0, 0.45, 0.55]
];

// Фаланга: грецький воїн ближнього бою, у якого поруч (|dx| < PHALANX_RADIUS, сусідня або своя лінія) стоять свої,
// отримує PHALANX_BLOCK_PER_ALLY до блоку за кожного (не більше PHALANX_MAX_ALLIES). Хто вийшов зі строю — без бонусу.
// Блок разом з аурою не більший за BLOCK_CAP. Від PHALANX_VISUAL_MIN сусідів щит світлішає.
const PHALANX_RADIUS = 20;
const PHALANX_BLOCK_PER_ALLY = 0.04;
const PHALANX_MAX_ALLIES = 4;
const PHALANX_VISUAL_MIN = 3;
const PHALANX_RIM_COLOR = '#ffe2b0';
const BLOCK_CAP = 0.9;

// Хвилі перської піхоти. Розмір хвилі n (від 1): WAVE_BASE_SIZE + WAVE_GROWTH × (n − 1), не більше WAVE_MAX_SIZE,
// плюс ті, кого батоги повернули з минулої хвилі. Воїни виходять по WAVE_SPAWN_RATE за секунду на випадкову лінію.
// Кожна WAVE_IMMORTALS_EVERY-та хвиля — Безсмертні (менша, WAVE_IMMORTALS_SIZE розміру).
// weights — частки [INFANTRY, ELITE]; breakShare — частка втрат, після якої хвиля тікає.
// Між хвилями — пауза WAVE_PAUSE с (коли попередня вся загинула або втекла).
const WAVE_FIRST_DELAY = 2;
const WAVE_BASE_SIZE = 36;
const WAVE_GROWTH = 12;
const WAVE_MAX_SIZE = 90;
const WAVE_SPAWN_RATE = 10;
const WAVE_PAUSE = [3, 5];
const WAVE_IMMORTALS_EVERY = 4;
const WAVE_IMMORTALS_SIZE = 0.6;
const WAVE_KINDS = {
    levy: { name: 'MEDES AND KISSIANS', weights: [0.88, 0.12], breakShare: 0.75 },
    immortals: { name: 'THE IMMORTALS', weights: [0.15, 0.85], breakShare: 0.85 },
    // День 3: Безсмертні, яких Ефіальт провів гірською стежкою, б'ють з тилу (зліва). Тут лише назва й склад:
    // ці воїни входять до кожної хвилі останнього дня (частка LAST_DAY_REAR_SHARE).
    rear: { name: 'THE IMMORTALS FROM THE REAR', weights: [0.3, 0.7] }
};
const LAST_DAY_REAR_SHARE = 0.5;
const WAVE_BANNER_LIFE = 3.5;

// Втеча: зламана хвиля біжить до табору (швидкість × ROUT_SPEED_FACTOR), не б'ється і не прикривається щитом.
// Біля табору (WHIP_LINE_SHARE ширини поля) офіцери з батогами повертають їх у строй: ці воїни прийдуть з наступною хвилею
// (лише частка ROUT_RALLY_SHARE; решта розбігається).
const ROUT_SPEED_FACTOR = 1.4;
const WHIP_LINE_SHARE = 0.86;
const ROUT_RALLY_SHARE = 0.7;
const WHIP_COLOR = '#f0e0c0';

// Кампанія «три дні» (Геродот, VII.210–225). Дні 1 і 2 тривають DAY_LENGTH с, після них — ніч NIGHT_LENGTH с:
// Перси відходять у табір, атаки й залпи стріл припиняються, а на світанку Греки відпочилі (повне здоров'я).
// У другу ніч Ефіальт веде Безсмертних гірською стежкою; на день CAMPAIGN_DAYS кожна хвиля б'є з двох боків
// (частина воїнів з'являється біля FLANK_SPAWN_X), і цей день триває до останнього Грека.
const CAMPAIGN_DAYS = 3;
const DAY_LENGTH = 80;
const NIGHT_LENGTH = 8;
const NIGHT_DARKNESS = 0.62;
const FLANK_SPAWN_X = 40;
// На світанку останнього дня Леонід відпускає союзників (Геродот, VII.220): резерв Греків зменшується на цю частку.
const ALLIES_DISMISSED_SHARE = 0.4;
// Перемога: якщо Греки протрималися весь останній день (LAST_DAY_LENGTH с), Ксеркс відступає.
const LAST_DAY_LENGTH = 300;
const CAMPFIRE_COLORS = ['#ffe65a', '#ff9a3a', '#ff5a28'];
const TORCH_COUNT = 14;

// Тиснява біля моря: перського воїна на ближній до затоки лінії (PRESS_LANE), що стоїть у натовпі
// (не менше PRESS_CROWD своїх позаду в межах PRESS_RADIUS), з шансом PRESS_DROWN_RATE за секунду зіштовхують у воду.
const PRESS_LANE = 2;
const PRESS_RADIUS = 50;
const PRESS_CROWD = 3;
const PRESS_DROWN_RATE = 0.03;
const SEA_SPLASH_COLOR = '#6fb4d8';

// Налаштування кількості юнітів (меню на клавіші 2): одночасно живих юнітів типу type у команди team.
// Повзунок: від 0 до defaultCount * ENTITY_COUNT_MAX_FACTOR. Типу без запису (грецькі лучники) немає взагалі.
const ENTITY_COUNT_MAX_FACTOR = 2;
const ENTITY_SETTINGS = [
    { id: 'hoplite', team: GREEKS, type: INFANTRY, label: 'HOPLITE', defaultCount: 24 },
    { id: 'spartiate', team: GREEKS, type: ELITE, label: 'SPARTIATE', defaultCount: 12 },
    { id: 'helot', team: GREEKS, type: SLINGER, label: 'HELOT SLINGER', defaultCount: 6 },
    { id: 'sparabara', team: PERSIANS, type: INFANTRY, label: 'SPARABARA', defaultCount: 100 },
    { id: 'immortal', team: PERSIANS, type: ELITE, label: 'IMMORTAL', defaultCount: 30 },
    { id: 'slinger', team: PERSIANS, type: SLINGER, label: 'SLINGER', defaultCount: 8 },
    { id: 'archer', team: PERSIANS, type: ARCHER, label: 'ARCHER', defaultCount: 10 }
];

// Поточні значення повзунків: id → кількість.
const settings = {
    counts: Object.fromEntries(ENTITY_SETTINGS.map(entry => [entry.id, entry.defaultCount])),

    maxCount(id) {
        return ENTITY_SETTINGS.find(entry => entry.id === id).defaultCount * ENTITY_COUNT_MAX_FACTOR;
    },

    // Ліміт живих юнітів типу type у команди team (0, якщо такого юніта в команди немає).
    limit(team, type) {
        const entry = ENTITY_SETTINGS.find(candidate => candidate.team === team && candidate.type === type);

        return entry ? this.counts[entry.id] : 0;
    }
};

// Розмір пулу наземних юнітів (обидві команди разом).
const GROUND_UNIT_POOL = 260;

// Хітбокс воїна (півширина, піввисота) і центр по висоті над лінією.
const UNIT_HIT_HALF_WIDTH = 8;
const UNIT_HIT_HALF_HEIGHT = 9;
const UNIT_HIT_CENTER_Y = 6;

// Дротик: метає піхота, коли ворог між JAVELIN_MIN_RANGE і JAVELIN_RANGE (ще не в зоні списа).
// Летить по пологій дузі: кут росте з дистанцією, швидкість підбирається під дугу (JAVELIN_SPEED — найбільша).
const JAVELIN_MIN_RANGE = 60;
const JAVELIN_RANGE = 200;
const JAVELIN_RELOAD = 11;
const JAVELIN_SPEED = 300;
const JAVELIN_MIN_ELEVATION = 6 * Math.PI / 180;
const JAVELIN_MAX_ELEVATION = 16 * Math.PI / 180;
const JAVELIN_GRAVITY = JAVELIN_SPEED * JAVELIN_SPEED * Math.sin(2 * JAVELIN_MAX_ELEVATION) / JAVELIN_RANGE;
const JAVELIN_DAMAGE = 1.5;
const JAVELIN_LENGTH = 16;

// Праща: камінь летить прямо, з невеликим розкидом.
const SLING_SPEED = 330;
const SLING_SPREAD = 0.05;
const SLING_MULTISHOT_ANGLE = 0.05;

// Лучник стріляє по дузі (як артилерія); стріла б'є по малій площі навколо місця падіння.
const ARCHER_MINIMUM_RANGE = 80;
const ARROW_RADIUS = 14;
const ARROW_FLIGHT_SPEED = 170;
const ARROW_BARRAGE_SPREAD = 26;

// «Стріли закриють сонце»: періодичний масований залп перських лучників по Греках.
// Кількість стріл = ARROW_STORM_BASE + ARROW_STORM_PER_ARCHER × живі лучники (не більше ARROW_STORM_MAX).
// Стріли вилітають з позицій лучників протягом ARROW_STORM_LAUNCH_TIME с і летять ARROW_STORM_FLIGHT_TIME с.
// Небо темніє до ARROW_STORM_DUSK, Греки піднімають щити: тоді блокують стріли з шансом ARROW_SHIELD_BLOCK і не наступають.
const ARROW_STORM_FIRST_DELAY = 8;
const ARROW_STORM_INTERVAL = [14, 20];
const ARROW_STORM_RETRY = 5;
const ARROW_STORM_BASE = 35;
const ARROW_STORM_PER_ARCHER = 5;
const ARROW_STORM_MAX = 90;
const ARROW_STORM_LAUNCH_TIME = 1.4;
const ARROW_STORM_FLIGHT_TIME = [2.4, 3.0];
const ARROW_STORM_SPREAD = 70;
const ARROW_STORM_DAMAGE = 1;
const ARROW_STORM_DUSK = 0.5;
const ARROW_SHIELD_BLOCK = 0.85;
const ARROW_BLOCK_FACTOR = 0.8;
const SHIELD_RAISE_LEAD = 1.2;
const ARROW_STORM_BANNER_LIFE = 4.5;   // за скільки секунд до падіння стріл Греки піднімають щити

// Скільки секунд стріла чи дротик стирчить із землі після падіння.
const STUCK_TIME = 4;

// Єдиний шрифт для всіх ASCII-спрайтів (юніти, снаряди, частинки), щоб дизайн був однорідним.
const SPRITE_FONT_SIZE = 14;
const SPRITE_FONT = `bold ${SPRITE_FONT_SIZE}px monospace`;

// Вигляд воїна: спис — лінія від плеча під кутом удару, щит — перед тулубом.
const SPEAR_SHOULDER_X = 2;
const SPEAR_SHOULDER_Y = -3;
const SPEAR_LENGTH = 24;
const SPEAR_BACK = 8;
const ASPIS_RADIUS = 7;
const ASPIS_X = 5;

// Легенди: ефект підвищення та перки.
const LEGEND_COLOR = '#ffd700';
const LEGEND_SLOWMO_TIME = 0.5;
const LEGEND_SLOWMO_SCALE = 0.25;
const LEGEND_BANNER_LIFE = 2.4;
const AURA_RADIUS = 60;

// Частинки: колір крові, пилу та іскор від блоку щитом.
const BLOOD_COLOR = '#c0302a';
const DUST_COLOR = '#8a7a64';
const SPARK_COLOR = '#ffe08a';

// Після поразки бій сам перезапускається через стільки секунд (або клавіша R).
const RESTART_DELAY = 12;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Назва клавіші за фізичним місцем (event.code), щоб WASD, Q/E/F, R і цифри працювали в будь-якій розкладці
// (в українській event.key дав би «ц», «ф» тощо). Літери — малі латинські, цифри — '1'…, Shift — 'shift',
// пробіл — ' ', стрілки — 'arrowup' тощо; інше — event.key малими літерами.
function keyOf(event) {
    const code = event.code || '';

    if (code.startsWith('Key')) {
        return code.slice(3).toLowerCase();
    }

    if (code.startsWith('Digit')) {
        return code.slice(5);
    }

    if (code.startsWith('Numpad') && /\d$/.test(code)) {
        return code.slice(-1);
    }

    if (code.startsWith('Shift')) {
        return 'shift';
    }

    if (code === 'Space') {
        return ' ';
    }

    return (event.key || '').toLowerCase();
}

function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
}

// Випадковість кампанії (погода, нічні картки): звичайна, або з зерном — для щоденного випробування,
// щоб у всіх того дня були однакові умови.
const random = {
    seed: null,
    state: 0,

    setSeed(seed) {
        this.seed = seed;
        this.state = seed === null ? 0 : seed >>> 0;
    },

    // mulberry32
    campaign() {
        if (this.seed === null) {
            return Math.random();
        }

        this.state = (this.state + 0x6D2B79F5) >>> 0;
        let value = this.state;

        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    }
};

function randomBetween([minimum, maximum]) {
    return minimum + Math.random() * (maximum - minimum);
}

world.resize();
