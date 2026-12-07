import { DistrictConfig, DistrictId, HouseDetailInfo } from '../types';

export const DETAILS_PER_HOUSE = 20;
export const LEVELS_PER_DETAIL = 5;

const BASE_DETAIL_SLOTS: Array<{ key: string; defaultName: string }> = [
  { key: 'deck', defaultName: 'Дубовый настил' },
  { key: 'railings', defaultName: 'Резные перила' },
  { key: 'ladder', defaultName: 'Верёвочная лесенка' },
  { key: 'mat', defaultName: 'Уютный коврик' },
  { key: 'window', defaultName: 'Тёплое окошко' },
  { key: 'door', defaultName: 'Дубовая дверца' },
  { key: 'mailbox', defaultName: 'Почтовый ящик' },
  { key: 'flowerbox', defaultName: 'Цветочный ящик' },
  { key: 'chimney', defaultName: 'Труба с дымком' },
  { key: 'lantern', defaultName: 'Фонарик у входа' },
  { key: 'awning', defaultName: 'Полосатый навес' },
  { key: 'birdhouse', defaultName: 'Скворечник на ветке' },
  { key: 'hammock', defaultName: 'Вязаный гамак' },
  { key: 'swing', defaultName: 'Деревянные качели' },
  { key: 'garland', defaultName: 'Гирлянда огоньков' },
  { key: 'bunting', defaultName: 'Флажки дружбы' },
  { key: 'weathervane', defaultName: 'Медный флюгер' },
  { key: 'chimes', defaultName: 'Ветряной колокольчик' },
  { key: 'wreath', defaultName: 'Праздничный венок' },
  { key: 'finial', defaultName: 'Золотая звёздочка' },
];

function buildDetails(customNames: string[]): HouseDetailInfo[] {
  return BASE_DETAIL_SLOTS.map((slot, i) => ({
    index: i,
    name: customNames[i] ?? slot.defaultName,
    slotKey: slot.key,
  }));
}

export const TOWN_WORLD_WIDTH = 3120;

export const DISTRICTS: DistrictConfig[] = [
  {
    id: 0,
    name: 'Терем Бенджи',
    shortName: 'Бенджи',
    description: 'Главный дубовый теремок кота Бенджи в самом сердце великого дуба.',
    friendId: 'benji',
    friendName: 'Бенджи',
    friendTitle: 'Кот-архитектор',
    friendSheet: 'benji_sheet',
    friendFrame: 2,
    friendArtHeight: 312,
    friendQuotes: [
      'Мур-р! Добро пожаловать в наш городок!',
      'Каждый домик станет ещё уютнее с новой деталью!',
      'Сверху виден весь сказочный лес!',
    ],
    buildingTexture: 'treehouse_stages',
    buildingFrame: 3,
    buildingArtHeight: 362,
    townPos: { x: 240, ry: 0.48 },
    friendOffset: { dx: -82, dy: 12 },
    details: buildDetails([
      'Крепкий дубовый настил',
      'Резные перила с лапками',
      'Верёвочная лесенка',
      'Мягкий коврик из шерсти',
      'Круглое окошко-иллюминатор',
      'Тёплая дубовая дверца',
      'Почтовый ящик с ушками',
      'Ящик с осенними астрами',
      'Каминная труба с дымком',
      'Янтарный фонарь на ветке',
      'Тёплый шерстяной козырёк',
      'Домик для синичек',
      'Плетёный гамак для сна',
      'Качели под большой веткой',
      'Сверкающая гирлянда',
      'Флажки лесной дружбы',
      'Флюгер «Золотой кот»',
      'Музыкальные колокольчики',
      'Венок из кленовых листьев',
      'Шпиль с путеводной звездой',
    ]),
  },
  {
    id: 1,
    name: 'Чайная пекарня',
    shortName: 'Фёдор',
    description: 'Ароматные пироги и мятный чай от доброго ёжика Фёдора.',
    friendId: 'hedgehog',
    friendName: 'Ёжик Фёдор',
    friendTitle: 'Мастер пирогов',
    friendSheet: 'friends_sheet',
    friendFrame: 2,
    friendArtHeight: 508,
    friendQuotes: [
      'Фыр-фыр! Пирог с малиной уже подрумянился!',
      'Заходи на кружечку мятного чая!',
      'Уютная пекарня пахнет корицей и дождиком!',
    ],
    buildingTexture: 'town_buildings',
    buildingFrame: 0,
    buildingArtHeight: 488,
    townPos: { x: 470, ry: 0.69 },
    friendOffset: { dx: 82, dy: 10 },
    details: buildDetails([
      'Крыльцо из берёзовых досок',
      'Перила с резными кренделями',
      'Лесенка для гостей',
      'Тканый половичок у входа',
      'Окошко со сладкой витриной',
      'Дверца с медным колокольчиком',
      'Почтовый ящик для рецептов',
      'Кадки с душистой мятой',
      'Печная труба с вкусным дымком',
      'Тёплый фонарь-чайничек',
      'Полосатый навес кондитерской',
      'Кормушка для щеглов',
      'Гамак после выпечки',
      'Качели с ягодной подушкой',
      'Медовые огоньки под крышей',
      'Ленточки ярмарки',
      'Флюгер «Пузатый самовар»',
      'Звоночек «Чай готов»',
      'Венок из сушёных яблок',
      'Золотой крендель на коньке',
    ]),
  },
  {
    id: 2,
    name: 'Лесная мастерская',
    shortName: 'Рыжик',
    description: 'Верстак, резные игрушки и скворечники от бельчонка Рыжика.',
    friendId: 'squirrel',
    friendName: 'Бельчонок Рыжик',
    friendTitle: 'Ловкий плотник',
    friendSheet: 'friends_sheet',
    friendFrame: 0,
    friendArtHeight: 513,
    friendQuotes: [
      'Цок-цок! Смастерим ещё одну красивую деталь!',
      'Орешки на полке, а рубанок уже наготове!',
      'Надёжнее нашего дерева ничего нет!',
    ],
    buildingTexture: 'town_buildings',
    buildingFrame: 1,
    buildingArtHeight: 473,
    townPos: { x: 700, ry: 0.36 },
    friendOffset: { dx: -80, dy: 10 },
    details: buildDetails([
      'Крепкая дубовая платформа',
      'Резные перила-шишечки',
      'Прочная приставная лесенка',
      'Коврик из льняного полотна',
      'Окошко с деревянными ставнями',
      'Дверь с латунной ручкой',
      'Ящик для чертежей',
      'Полка с лесными папоротниками',
      'Дымоход кузнечной печки',
      'Лампа мастера на кронштейне',
      'Навес над верстаком',
      'Образцовый скворечник',
      'Подвесная сетка-гамак',
      'Качели на толстом канате',
      'Гирлянда-фонарики',
      'Плотницкие вымпелы',
      'Флюгер-жёлудь на шпиле',
      'Деревянные трещотки-подвески',
      'Венок из сосновых шишек',
      'Золотой молоточек на крыше',
    ]),
  },
  {
    id: 3,
    name: 'Цветочная беседка',
    shortName: 'Пушок',
    description: 'Весёлые пикники, качели и гирлянды вместе с кроликом Пушком.',
    friendId: 'bunny',
    friendName: 'Кролик Пушок',
    friendTitle: 'Прыгун-помощник',
    friendSheet: 'friends_sheet',
    friendFrame: 3,
    friendArtHeight: 528,
    friendQuotes: [
      'Прыг-скок! Пойдём качаться до самых облаков!',
      'Всегда рад расчистить целый ряд на поле!',
      'Цветы в беседке расцвели ещё ярче!',
    ],
    buildingTexture: 'town_buildings',
    buildingFrame: 2,
    buildingArtHeight: 507,
    townPos: { x: 930, ry: 0.66 },
    friendOffset: { dx: 80, dy: 8 },
    details: buildDetails([
      'Солнечная восьмигранная палуба',
      'Кружевные перила',
      'Вьющаяся лесенка в плюще',
      'Цветочный коврик для пикника',
      'Ажурное окошко',
      'Арка с ленточками',
      'Почтовый ящик-морковка',
      'Ящики с колокольчиками',
      'Труба самовара',
      'Садовые фонарики',
      'Шёлковый летний балдахин',
      'Гнёздышко для ласточек',
      'Мягкий гамак в тени',
      'Высокие качели с цветами',
      'Светящиеся росинки-гирлянды',
      'Праздничные флажки',
      'Флюгер-бабочка',
      'Хрустальная музыка ветра',
      'Венок из ромашек',
      'Хрустальный бутон на макушке',
    ]),
  },
  {
    id: 4,
    name: 'Звёздная обсерватория',
    shortName: 'Мудра',
    description: 'Медный телескоп, звёздные карты и добрые сказки от совы Мудры.',
    friendId: 'owl',
    friendName: 'Сова Мудра',
    friendTitle: 'Хранительница звёзд',
    friendSheet: 'friends_sheet',
    friendFrame: 1,
    friendArtHeight: 486,
    friendQuotes: [
      'Ух-ух! Сегодня видны самые яркие созвездия!',
      'Каждая звезда напоминает о наших друзьях.',
      'Соберём библиотеку сказок под куполом!',
    ],
    buildingTexture: 'town_buildings',
    buildingFrame: 3,
    buildingArtHeight: 499,
    townPos: { x: 1160, ry: 0.33 },
    friendOffset: { dx: -78, dy: 12 },
    details: buildDetails([
      'Смотровая площадка астронома',
      'Перила со звёздным узором',
      'Винтовая лесенка наверх',
      'Бархатный ковёр созвездий',
      'Высокое стрельчатое окно',
      'Дверь с полумесяцем',
      'Ящик для звёздной почты',
      'Горшки с ночной фиалкой',
      'Труба уютной читальни',
      'Маяк-фонарь на башенке',
      'Тёмно-синий козырёк',
      'Домик для ночной пташки',
      'Гамак для наблюдения за небом',
      'Качели под лунным светом',
      'Гирлянда «Млечный Путь»',
      'Синие вымпелы со звёздами',
      'Флюгер-компас',
      'Лунные звоночки',
      'Венок из серебристых листьев',
      'Сверкающий астрономический шпиль',
    ]),
  },
  {
    id: 5,
    name: 'Фонарная веранда',
    shortName: 'Искорка',
    description: 'Бумажные фонарики и тёплый вечерний уют у лисички Искорки.',
    friendId: 'fox',
    friendName: 'Лисичка Искорка',
    friendTitle: 'Мастер фонариков',
    friendSheet: 'friends_sheet_2',
    friendFrame: 0,
    friendArtHeight: 504,
    friendQuotes: [
      'Тяф-тяф! Мои бумажные фонарики освещают всю ветку!',
      'Погреемся у тёплых огоньков, Бенджи!',
      'У каждого фонарика — свой секрет уюта!',
    ],
    buildingTexture: 'town_buildings_2',
    buildingFrame: 0,
    buildingArtHeight: 500,
    townPos: { x: 1390, ry: 0.67 },
    friendOffset: { dx: 82, dy: 10 },
    details: buildDetails([
      'Терраса из золотистой лиственницы',
      'Резные перила-фонарики',
      'Ажурная лесенка на ветку',
      'Огненно-рыжий коврик',
      'Решётчатое окно с тёплым светом',
      'Раздвижная деревянная дверца',
      'Лисий почтовый домик',
      'Ящик с бархатцами',
      'Тонкая труба очага',
      'Праздничный бумажный фонарь',
      'Шёлковый красный козырёк',
      'Птичий домик-пагода',
      'Плетёный гамак у террасы',
      'Качели с фонариками',
      'Ожерелье янтарных огоньков',
      'Шёлковые ленты на ветру',
      'Флюгер-лисичка',
      'Стеклянный колокольчик-подвеска',
      'Венок из рябины',
      'Сияющая жемчужина на кровле',
    ]),
  },
  {
    id: 6,
    name: 'Уютная кладовая',
    shortName: 'Ворчун',
    description: 'Бочки с вареньем, мёдом и соленьями у запасливого барсука Ворчуна.',
    friendId: 'badger',
    friendName: 'Барсук Ворчун',
    friendTitle: 'Хранитель припасов',
    friendSheet: 'friends_sheet_2',
    friendFrame: 1,
    friendArtHeight: 489,
    friendQuotes: [
      'Грм-хм! Всё должно лежать по баночкам и полочкам!',
      'Ну ладно, ладно... заходи на малиновое варенье!',
      'В хорошо построенном доме ни один жёлудь не пропадёт!',
    ],
    buildingTexture: 'town_buildings_2',
    buildingFrame: 1,
    buildingArtHeight: 480,
    townPos: { x: 1620, ry: 0.37 },
    friendOffset: { dx: -82, dy: 10 },
    details: buildDetails([
      'Каменный погребок и помост',
      'Толстые дубовые перила',
      'Крепкие ступеньки вниз',
      'Полосатый домотканый коврик',
      'Окошко с баночками варенья',
      'Круглая бочкообразная дверь',
      'Ящик для важных писем',
      'Кадки с тимьяном и розмарином',
      'Каменная печная труба',
      'Медный амбарный фонарь',
      'Крепкий дощатый козырёк',
      'Скворечник-бочонок',
      'Прочный холщовый гамак',
      'Качели из толстой доски',
      'Тёплые лампочки-гирлянды',
      'Флажки урожая',
      'Флюгер-ложка',
      'Медные колокольчики',
      'Венок из золотых колосьев',
      'Кубок главного кладовщика',
    ]),
  },
  {
    id: 7,
    name: 'Певчий теремок',
    shortName: 'Пик',
    description: 'Музыкальный балкончик с колокольчиками звонкой синички Пик.',
    friendId: 'songbird',
    friendName: 'Синичка Пик',
    friendTitle: 'Лесная певунья',
    friendSheet: 'friends_sheet_2',
    friendFrame: 2,
    friendArtHeight: 463,
    friendQuotes: [
      'Пик-тиу! Споём песенку, пока строим городок!',
      'Колокольчики звенят прямо в такт ветру!',
      'На самом высоком балкончике лучше всего поётся!',
    ],
    buildingTexture: 'town_buildings_2',
    buildingFrame: 2,
    buildingArtHeight: 494,
    townPos: { x: 1850, ry: 0.65 },
    friendOffset: { dx: 78, dy: 8 },
    details: buildDetails([
      'Резной полукруглый балкон',
      'Ноты-перила из дуба',
      'Лёгкая лесенка-жердочка',
      'Пуховый коврик у порога',
      'Окошко в форме сердечка',
      'Ажурная птичья дверца',
      'Почтовый ящик с пёрышком',
      'Корзинки с незабудками',
      'Миниатюрная труба',
      'Фонарик-капелька',
      'Кружевной навес над дверью',
      'Гостевое гнёздышко',
      'Колыбелька-гамак',
      'Певчие качели на веточке',
      'Звёздная гирлянда',
      'Разноцветные музыкальные флажки',
      'Флюгер-скрипичный ключ',
      'Хрустальные музыкальные трубы',
      'Венок из ландышей',
      'Золотая нотка на верхушке',
    ]),
  },
  {
    id: 8,
    name: 'Резная плотничья',
    shortName: 'Стук',
    description: 'Деревянная мельница и точная столярка неутомимого бобра Стука.',
    friendId: 'beaver',
    friendName: 'Бобёр Стук',
    friendTitle: 'Главный строитель',
    friendSheet: 'friends_sheet_2',
    friendFrame: 3,
    friendArtHeight: 494,
    friendQuotes: [
      'Тук-тук! Брёвна подогнаны миллиметр в миллиметр!',
      'Хорошая древесина — залог крепкого городка!',
      'Мой молоток готов к любым задачам!',
    ],
    buildingTexture: 'town_buildings_2',
    buildingFrame: 3,
    buildingArtHeight: 464,
    townPos: { x: 2080, ry: 0.35 },
    friendOffset: { dx: -82, dy: 12 },
    details: buildDetails([
      'Бревенчатый сруб и помост',
      'Точёные балясины перил',
      'Лесенка из отборных реек',
      'Коврик из плетеной коры',
      'Квадратное окно в раме',
      'Массивная дверь с засовом',
      'Столярный почтовый ящик',
      'Кадушка с лесными папоротниками',
      'Широкая кирпичная труба',
      'Кованый фонарь плотника',
      'Шинглевый навес от дождя',
      'Резной скворечник-терем',
      'Гамак из крепкой бечёвки',
      'Качели из полированного ясеня',
      'Гирлянда-фонарики',
      'Флажки гильдии строителей',
      'Флюгер-топорик',
      'Деревянные ветряные пластины',
      'Венок из дубовых веточек',
      'Золотой циркуль на шпиле',
    ]),
  },
  {
    id: 9,
    name: 'Солнечная оранжерея',
    shortName: 'Лучик',
    description: 'Стеклянная теплица с редкими цветами нежного оленёнка Лучика.',
    friendId: 'fawn',
    friendName: 'Оленёнок Лучик',
    friendTitle: 'Лесной садовник',
    friendSheet: 'friends_sheet_3',
    friendFrame: 0,
    friendArtHeight: 504,
    friendQuotes: [
      'Как красиво распускаются бутоны под стеклянной крышей!',
      'Каждый цветочек тянется к солнышку!',
      'Заходи вдохнуть аромат лаванды и роз!',
    ],
    buildingTexture: 'town_buildings_3',
    buildingFrame: 0,
    buildingArtHeight: 457,
    townPos: { x: 2310, ry: 0.67 },
    friendOffset: { dx: 86, dy: 10 },
    details: buildDetails([
      'Садовая палуба из тёплого тика',
      'Решётчатые цветочные перила',
      'Лесенка, обвитая вьюнком',
      'Моховой мягкий коврик',
      'Большие витражные стёкла',
      'Стеклянная дверца в сад',
      'Ящик с цветочным орнаментом',
      'Тройные кашпо с пионами',
      'Дымоход для тёплой теплицы',
      'Фонарик-росинка',
      'Лёгкий кружевной тент',
      'Домик для колибри',
      'Цветочный гамак',
      'Качели в живой изгороди',
      'Гирлянда «Солнечные зайчики»',
      'Весенние лепестковые флажки',
      'Флюгер-подсолнух',
      'Звенящие керамические подвески',
      'Пышный цветочный венок',
      'Солнечный кристалл на куполе',
    ]),
  },
  {
    id: 10,
    name: 'Полосатая веранда',
    shortName: 'Полоскун',
    description: 'Чистые полотенца, мыльные пузыри и порядок у енота Полоскуна.',
    friendId: 'raccoon',
    friendName: 'Енот Полоскун',
    friendTitle: 'Мастер чистоты',
    friendSheet: 'friends_sheet_3',
    friendFrame: 1,
    friendArtHeight: 448,
    friendQuotes: [
      'Шур-буль! Всё блестит и переливается пузырями!',
      'После дождика я всегда мою крышу до блеска!',
      'Уют начинается с чистоты и свежести!',
    ],
    buildingTexture: 'town_buildings_3',
    buildingFrame: 1,
    buildingArtHeight: 481,
    townPos: { x: 2540, ry: 0.36 },
    friendOffset: { dx: -82, dy: 10 },
    details: buildDetails([
      'Дощатый помывочный настил',
      'Аккуратные белые перила',
      'Чисто вымытые ступеньки',
      'Свежий полосатый коврик',
      'Сверкающее окно без пылинки',
      'Дверца с полосатой ручкой',
      'Сияющий почтовый ящик',
      'Горшочки с лавандой',
      'Труба для тёплой воды',
      'Хрустальный фонарь чистоты',
      'Полосатый красно-белый тент',
      'Чистенький скворечник',
      'Свежий льняной гамак',
      'Качели с мягким сиденьем',
      'Переливчатая пузырьковая гирлянда',
      'Свежие флажки на верёвочке',
      'Флюгер-щёточка',
      'Серебристые звоночки',
      'Венок из свежего эвкалипта',
      'Сияющая капелька на крыше',
    ]),
  },
  {
    id: 11,
    name: 'Чайниковый домик',
    shortName: 'Зёрнышко',
    description: 'Сказочный домик-чайник под мшистой крышей мышки Зёрнышко.',
    friendId: 'mouse',
    friendName: 'Мышка Зёрнышко',
    friendTitle: 'Пекарь булочек',
    friendSheet: 'friends_sheet_3',
    friendFrame: 2,
    friendArtHeight: 363,
    friendQuotes: [
      'Пи-пи! Попробуй свежеиспечённую зерновую булочку!',
      'Мой домик-чайничек всегда тёплый внутри!',
      'Даже маленькие детали делают дом волшебным!',
    ],
    buildingTexture: 'town_buildings_3',
    buildingFrame: 2,
    buildingArtHeight: 471,
    townPos: { x: 2770, ry: 0.66 },
    friendOffset: { dx: 76, dy: 8 },
    details: buildDetails([
      'Круглая платформа-блюдце',
      'Изящные перила вокруг блюдца',
      'Маленькая уютная лесенка',
      'Вышитый коврик-салфетка',
      'Окошко с кружевной занавеской',
      'Арочная дверца с колоском',
      'Маленький ящик-напёрсток',
      'Ящик с золотыми колосками',
      'Носик-дымоход с паром',
      'Фонарик-светлячок',
      'Кружевной козырёк над дверью',
      'Крохотное гнёздышко',
      'Шерстяной мини-гамак',
      'Качели на тесёмке',
      'Крошечные золотые огоньки',
      'Лоскутные флажки',
      'Флюгер-колосок',
      'Колокольчики из жёлудевых шапочек',
      'Венок из спелых колосьев',
      'Сахарная крышечка-коронка',
    ]),
  },
  {
    id: 12,
    name: 'Медовый чердачок',
    shortName: 'Мёдик',
    description: 'Янтарные соты, липовый мёд и тёплые объятия медвежонка Мёдика.',
    friendId: 'bear',
    friendName: 'Медвежонок Мёдик',
    friendTitle: 'Добрый пчеловод',
    friendSheet: 'friends_sheet_3',
    friendFrame: 3,
    friendArtHeight: 476,
    friendQuotes: [
      'Ммм-уу! Липовый мёд сегодня особенно сладкий!',
      'Все друзья поместятся на моей большой веранде!',
      'Вот это городок мы построили вместе!',
    ],
    buildingTexture: 'town_buildings_3',
    buildingFrame: 3,
    buildingArtHeight: 486,
    townPos: { x: 2960, ry: 0.44 },
    friendOffset: { dx: -80, dy: 12 },
    details: buildDetails([
      'Широкая дубовая веранда',
      'Крепкие перила-соты',
      'Широкая деревянная лесенка',
      'Плюшевый золотистый коврик',
      'Шестиугольное медовое окно',
      'Просторная дубовая дверь',
      'Почтовый ящик-бочонок',
      'Клумба с медуницей и клевером',
      'Труба тёплой медоварни',
      'Янтарный медовый фонарь',
      'Навес цвета сотового воска',
      'Резной пчелиный домик',
      'Большой медвежий гамак',
      'Надёжные качели на ветке',
      'Золотая медовая гирлянда',
      'Праздничные флажки городка',
      'Флюгер-пчёлка',
      'Звенящие янтарные подвески',
      'Венок из липового цвета',
      'Королевский бочонок мёда',
    ]),
  },
];

export const TOTAL_HOUSE_DETAILS = DISTRICTS.length * DETAILS_PER_HOUSE; // 13 * 20 = 260

/**
 * Step size (in levels) for unlocking milestone `milestoneNumber` (1-based):
 * - Details 1..5:   every 1 level  (levels 1, 2, 3, 4, 5)
 * - Details 6..15:  every 2 levels (levels 7, 9, 11, ..., 25)
 * - Details 16..25: every 3 levels (levels 28, 31, ..., 55)
 * - Details 26..40: every 4 levels (levels 59, 63, ..., 115)
 * - Details 41+:    every 5 levels (levels 120, 125, ..., 1215)
 */
export function getStepForMilestone(milestoneNumber: number): number {
  if (milestoneNumber <= 5) return 1;
  if (milestoneNumber <= 15) return 2;
  if (milestoneNumber <= 25) return 3;
  if (milestoneNumber <= 40) return 4;
  return LEVELS_PER_DETAIL;
}

export const MILESTONE_UNLOCK_LEVELS: number[] = (() => {
  const levels: number[] = [];
  let acc = 0;
  for (let m = 1; m <= TOTAL_HOUSE_DETAILS; m++) {
    acc += getStepForMilestone(m);
    levels.push(acc);
  }
  return levels;
})();

const MILESTONE_LEVEL_SET = new Set<number>(MILESTONE_UNLOCK_LEVELS);

export const TOTAL_LEVELS_FOR_TOWN =
  MILESTONE_UNLOCK_LEVELS[TOTAL_HOUSE_DETAILS - 1]; // 1215 levels

export function getRequiredLevelsForMilestone(milestoneNumber: number): number {
  const idx = Math.max(
    0,
    Math.min(TOTAL_HOUSE_DETAILS - 1, Math.floor(milestoneNumber) - 1)
  );
  return MILESTONE_UNLOCK_LEVELS[idx];
}

export function isMilestoneLevel(levelId: number): boolean {
  return MILESTONE_LEVEL_SET.has(Math.floor(levelId));
}

/**
 * Returns the 1-based milestone number that `levelId` works toward
 * (or unlocks if `isMilestoneLevel(levelId)` is true).
 */
export function getMilestoneNumberForLevel(levelId: number): number {
  const lv = Math.max(1, Math.floor(levelId));
  for (let i = 0; i < MILESTONE_UNLOCK_LEVELS.length; i++) {
    if (lv <= MILESTONE_UNLOCK_LEVELS[i]) {
      return i + 1;
    }
  }
  return TOTAL_HOUSE_DETAILS;
}

/**
 * Total details unlocked across the entire town given number of completed levels.
 */
export function getTotalDetailsUnlocked(completedCount: number): number {
  const done = Math.max(0, Math.floor(completedCount));
  let unlocked = 0;
  for (let i = 0; i < MILESTONE_UNLOCK_LEVELS.length; i++) {
    if (done >= MILESTONE_UNLOCK_LEVELS[i]) {
      unlocked = i + 1;
    } else {
      break;
    }
  }
  return unlocked;
}

/**
 * How many more completed levels are needed to unlock the very next town detail.
 */
export function getLevelsRemainingForNextDetail(completedCount: number): number {
  const done = Math.max(0, Math.floor(completedCount));
  const unlocked = getTotalDetailsUnlocked(done);
  if (unlocked >= TOTAL_HOUSE_DETAILS) return 0;
  return Math.max(1, MILESTONE_UNLOCK_LEVELS[unlocked] - done);
}

/**
 * How many details (0..20) are unlocked on a specific house.
 * Unlocks distribute round-robin across all 13 houses so players see
 * every friend's house grow steadily as they progress!
 */
export function getHouseDetailCount(
  houseId: DistrictId,
  totalDetailsUnlocked: number
): number {
  const n = DISTRICTS.length;
  if (totalDetailsUnlocked <= 0 || houseId < 0 || houseId >= n) return 0;
  const count = Math.floor((totalDetailsUnlocked + n - 1 - houseId) / n);
  return Math.min(DETAILS_PER_HOUSE, Math.max(0, count));
}

/**
 * Which (houseId, detailIndex) is unlocked by milestone `milestoneNumber` (1-based).
 */
export function getMilestoneUnlockInfo(milestoneNumber: number): {
  houseId: DistrictId;
  detailIndex: number;
  requiredCompletedLevels: number;
} {
  const clamped = Math.max(
    1,
    Math.min(TOTAL_HOUSE_DETAILS, Math.floor(milestoneNumber))
  );
  const idx = clamped - 1;
  const n = DISTRICTS.length;
  return {
    houseId: idx % n,
    detailIndex: Math.min(DETAILS_PER_HOUSE - 1, Math.floor(idx / n)),
    requiredCompletedLevels: getRequiredLevelsForMilestone(clamped),
  };
}

/**
 * Returns the next upcoming town detail to unlock, or null if the entire town is complete.
 */
export function getNextDetailTarget(completedCount: number): {
  milestoneNumber: number;
  houseId: DistrictId;
  detailIndex: number;
  requiredCompletedLevels: number;
  remainingLevels: number;
} | null {
  const done = Math.max(0, Math.floor(completedCount));
  const unlocked = getTotalDetailsUnlocked(done);
  if (unlocked >= TOTAL_HOUSE_DETAILS) return null;
  const milestoneNumber = unlocked + 1;
  const info = getMilestoneUnlockInfo(milestoneNumber);
  return {
    milestoneNumber,
    houseId: info.houseId,
    detailIndex: info.detailIndex,
    requiredCompletedLevels: info.requiredCompletedLevels,
    remainingLevels: Math.max(1, info.requiredCompletedLevels - done),
  };
}

/**
 * Returns the level number that unlocks detail `detailIndex` (0..19) for `houseId`.
 */
export function getDetailUnlockLevel(
  houseId: DistrictId,
  detailIndex: number
): number {
  const milestoneNumber = detailIndex * DISTRICTS.length + houseId + 1;
  return getRequiredLevelsForMilestone(milestoneNumber);
}
