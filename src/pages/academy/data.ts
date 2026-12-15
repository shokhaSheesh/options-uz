/* Academy, mock content. Real courses, videos and tests come from the admin panel (LMS) later.
   Structure follows the client's own mock (meeting 10 Dec, 01:58): course → topics (mavzu) → lessons + a topic test.
   A lesson counts as watched at 98%. Text is per language: { uz, ru, en }. */

export type L3 = { uz: string; ru: string; en: string }
const L = (uz: string, ru: string, en: string): L3 => ({ uz, ru, en })
export const tr = (x: L3, lang: string) => (x as Record<string, string>)[lang] ?? x.uz

export type Q = { q: L3; opts: L3[]; a: number; why: L3 }
export type Lesson = {
  kind: 'lesson'
  id: string
  title: L3
  desc: L3
  /** the one idea the video slide shows */
  key: L3
  min: number
  quiz: Q[]
  try?: 'calculator' | 'demo'
  hw?: L3
}
export type Test = { kind: 'test'; id: string }
export type Item = Lesson | Test
export type Topic = { id: string; title: L3; lessons: Lesson[] }
export type Course = { id: string; title: L3; desc: L3; level: 'start' | 'basic' | 'pro'; free?: boolean; soon?: boolean; topics: Topic[] }

export const WATCHED = 0.98
export const PASS = 0.7

export const COURSES: Course[] = [
  {
    id: 'platforma',
    free: true,
    level: 'start',
    title: L('Platformadan foydalanish', 'Как пользоваться платформой', 'Using the platform'),
    desc: L(
      'Kalkulyator, demo savdo va AI ustoz bilan tanishuv. Qisqa kurs, hamma uchun ochiq.',
      'Знакомство с калькулятором, демо-торговлей и AI-учителем. Короткий курс, открыт для всех.',
      'Meet the calculator, paper trading and the AI teacher. A short course, open to everyone.',
    ),
    topics: [
      {
        id: 'p1',
        title: L('Platforma bilan tanishuv', 'Знакомство с платформой', 'Getting to know the platform'),
        lessons: [
          {
            kind: 'lesson',
            id: 'p1-1',
            min: 6,
            try: 'calculator',
            title: L('Kalkulyator: strategiyani koʻrish', 'Калькулятор: как увидеть стратегию', 'Calculator: seeing a strategy'),
            desc: L(
              'Aksiya, kutish va strategiyani tanlash, keyin foyda grafigini oʻqish: qayerda foyda, qayerda zarar va zararsizlik nuqtasi.',
              'Выбор акции, ожидания и стратегии, затем чтение графика прибыли: где прибыль, где убыток и точка безубыточности.',
              'Pick a stock, an outlook and a strategy, then read the profit chart: where it makes money, where it loses, and the breakeven.',
            ),
            key: L('Grafik: har bir narxda muddat tugaganda natija', 'График: результат при экспирации для каждой цены', 'The chart: your result at expiry for every price'),
            quiz: [
              {
                q: L('Kalkulyatordagi yashil zona nimani bildiradi?', 'Что означает зелёная зона в калькуляторе?', 'What does the green area in the calculator show?'),
                opts: [
                  L('Muddat tugaganda foyda boʻladigan narxlar', 'Цены, при которых на экспирации будет прибыль', 'Prices where you make money at expiry'),
                  L('Aksiya oʻsadigan kunlar', 'Дни, когда акция растёт', 'Days when the stock goes up'),
                  L('Eng arzon opsionlar', 'Самые дешёвые опционы', 'The cheapest options'),
                ],
                a: 0,
                why: L('Yashil — shu narxlarda muddat tugaganda pozitsiya foydada.', 'Зелёный — при этих ценах на экспирации позиция в прибыли.', 'Green means the position is in profit at those prices at expiry.'),
              },
              {
                q: L('Zararsizlik nuqtasi nima?', 'Что такое точка безубыточности?', 'What is the breakeven?'),
                opts: [
                  L('Foyda ham, zarar ham boʻlmaydigan narx', 'Цена, при которой нет ни прибыли, ни убытка', 'The price where you neither make nor lose money'),
                  L('Aksiyaning bugungi narxi', 'Сегодняшняя цена акции', 'Today’s stock price'),
                  L('Opsionning strike narxi', 'Страйк опциона', 'The option’s strike'),
                ],
                a: 0,
                why: L('Undan yuqorida (call uchun) har bir dollar foydaga qoʻshiladi.', 'Выше неё (для колла) каждый доллар идёт в прибыль.', 'Above it (for a call) every extra dollar is profit.'),
              },
            ],
          },
          {
            kind: 'lesson',
            id: 'p1-2',
            min: 8,
            try: 'demo',
            title: L('Demo savdo: birinchi virtual bitim', 'Демо-торговля: первая виртуальная сделка', 'Paper trading: your first virtual trade'),
            desc: L(
              'Virtual pul bilan real narxlarda bitim ochish, keyin uni Pozitsiyalar va Portfel boʻlimlarida kuzatish.',
              'Открыть сделку на виртуальные деньги по реальным ценам и следить за ней в разделах «Позиции» и «Портфель».',
              'Open a trade with pretend money at real prices, then follow it in Positions and Portfolio.',
            ),
            key: L('Demo: virtual pul, real narxlar', 'Демо: виртуальные деньги, реальные цены', 'Paper trading: pretend money, real prices'),
            quiz: [
              {
                q: L('Demo hisobdagi pul qanday?', 'Какие деньги на демо-счёте?', 'What money is in the paper account?'),
                opts: [
                  L('Virtual, mashq uchun', 'Виртуальные, для тренировки', 'Pretend money, for practice'),
                  L('Kartangizdagi haqiqiy pul', 'Настоящие деньги с вашей карты', 'Real money from your card'),
                  L('Bonus, keyin yechib olinadi', 'Бонус, который потом можно вывести', 'A bonus you can withdraw later'),
                ],
                a: 0,
                why: L('Demo savdoda haqiqiy pul ishlatilmaydi.', 'В демо-торговле настоящие деньги не используются.', 'Paper trading never uses real money.'),
              },
              {
                q: L('Ochilgan bitimni qayerda kuzatasiz?', 'Где следить за открытой сделкой?', 'Where do you follow an open trade?'),
                opts: [
                  L('Pozitsiyalar boʻlimida', 'В разделе «Позиции»', 'In Positions'),
                  L('Tariflar sahifasida', 'На странице тарифов', 'On the Pricing page'),
                  L('Faqat kalkulyatorda', 'Только в калькуляторе', 'Only in the calculator'),
                ],
                a: 0,
                why: L('Pozitsiyalar — ochiq bitimlar, Portfel — ularning umumiy riski.', '«Позиции» — открытые сделки, «Портфель» — их общий риск.', 'Positions lists open trades; Portfolio shows their combined risk.'),
              },
            ],
          },
          {
            kind: 'lesson',
            id: 'p1-3',
            min: 5,
            try: 'demo',
            title: L('AI ustoz bilan ishlash', 'Как работать с AI-учителем', 'Working with the AI teacher'),
            desc: L(
              'Dars, bitim yoki atama haqida savol bering: AI ustoz oddiy misol bilan tushuntiradi va mavzuni takrorlashga yordam beradi.',
              'Задайте вопрос об уроке, сделке или термине: AI-учитель объяснит на простом примере и поможет повторить тему.',
              'Ask about a lesson, a trade or a term: the AI teacher explains with a simple example and helps you review.',
            ),
            key: L('Savol bering — AI ustoz misol bilan tushuntiradi', 'Спросите — AI-учитель объяснит на примере', 'Ask, and the AI teacher explains with an example'),
            hw: L(
              'Demo hisobda bitta virtual bitim oching va AI ustozdan uni baholashni soʻrang. Javobdan bitta narsani yozing: nimani yangi bildingiz?',
              'Откройте одну виртуальную сделку на демо-счёте и попросите AI-учителя её оценить. Напишите одну вещь из ответа: что вы узнали нового?',
              'Open one virtual trade on the paper account and ask the AI teacher to review it. Write down one thing from the answer: what did you learn?',
            ),
            quiz: [
              {
                q: L('AI ustoz nima qiladi?', 'Что делает AI-учитель?', 'What does the AI teacher do?'),
                opts: [
                  L('Tushuntiradi va misol keltiradi', 'Объясняет и приводит примеры', 'Explains and gives examples'),
                  L('Siz uchun savdo qiladi', 'Торгует за вас', 'Trades for you'),
                  L('Qaysi aksiyani olishni aytadi', 'Говорит, какую акцию купить', 'Tells you which stock to buy'),
                ],
                a: 0,
                why: L('AI ustoz oʻrgatadi; savdo qarorini siz qilasiz.', 'AI-учитель обучает; решения о сделках принимаете вы.', 'The AI teacher teaches; trading decisions stay yours.'),
              },
              {
                q: L('AI ustozni qayerdan ochasiz?', 'Где открыть AI-учителя?', 'Where do you open the AI teacher?'),
                opts: [
                  L('Yuqoridagi «AI ustoz» tugmasidan', 'Кнопкой «AI-учитель» вверху', 'From the “AI teacher” button at the top'),
                  L('Faqat Akademiyadan', 'Только из Академии', 'Only from the Academy'),
                  L('Faqat Telegramdan', 'Только из Telegram', 'Only from Telegram'),
                ],
                a: 0,
                why: L('U har sahifada bor va oʻsha sahifa haqida savollarni taklif qiladi.', 'Она есть на каждой странице и предлагает вопросы о ней.', 'It is on every page and suggests questions about that page.'),
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'boshlovchilar',
    level: 'basic',
    title: L('Optionlar boshlovchilar uchun', 'Опционы для начинающих', 'Options for beginners'),
    desc: L(
      'Option nima, Call va Put, narx va greklar, birinchi strategiyalar. Har dars oxirida test, har mavzuda uy vazifasi.',
      'Что такое опцион, Call и Put, цена и греки, первые стратегии. Тест после каждого урока, домашнее задание в каждой теме.',
      'What an option is, calls and puts, price and Greeks, first strategies. A quiz after every lesson and homework in every topic.',
    ),
    topics: [
      {
        id: 'b1',
        title: L('Option asoslari', 'Основы опционов', 'Option basics'),
        lessons: [
          {
            kind: 'lesson',
            id: 'b1-1',
            min: 14,
            try: 'calculator',
            title: L('Option nima?', 'Что такое опцион?', 'What is an option?'),
            desc: L(
              'Option tushunchasi bilan tanishasiz: u nima uchun yaratilgan, kim va nima maqsadda ishlatadi hamda oddiy aksiya xaridan nimasi bilan farq qiladi.',
              'Знакомство с опционом: зачем он появился, кто и для чего его использует и чем он отличается от обычной покупки акции.',
              'Meet the option: why it exists, who uses it and why, and how it differs from simply buying a stock.',
            ),
            key: L('1 kontrakt = 100 ta aksiya', '1 контракт = 100 акций', '1 contract = 100 shares'),
            quiz: [
              {
                q: L('Bitta opsion kontrakti nechta aksiyaga teng?', 'Скольким акциям равен один опционный контракт?', 'How many shares does one option contract cover?'),
                opts: [L('100', '100', '100'), L('1', '1', '1'), L('10', '10', '10')],
                a: 0,
                why: L('Shuning uchun $1.50 lik premium aslida $150 turadi.', 'Поэтому премия $1.50 на деле стоит $150.', 'That is why a $1.50 premium actually costs $150.'),
              },
              {
                q: L('Opsion sotib olgan odam nimaga ega boʻladi?', 'Что получает покупатель опциона?', 'What does the buyer of an option get?'),
                opts: [
                  L('Huquqqa, majburiyatga emas', 'Право, а не обязанность', 'A right, not an obligation'),
                  L('Aksiyaning oʻziga', 'Саму акцию', 'The stock itself'),
                  L('Kafolatlangan foydaga', 'Гарантированную прибыль', 'A guaranteed profit'),
                ],
                a: 0,
                why: L('Xaridor huquqni ishlatish-ishlatmaslikni oʻzi hal qiladi.', 'Покупатель сам решает, использовать ли право.', 'The buyer decides whether to use the right.'),
              },
            ],
          },
          {
            kind: 'lesson',
            id: 'b1-2',
            min: 10,
            try: 'calculator',
            title: L('Call va Put', 'Call и Put', 'Calls and puts'),
            desc: L(
              'Ikki asosiy option turi — Call (sotib olish huquqi) va Put (sotish huquqi) — qanday ishlashi va qaysi vaziyatda qaysi biri ishlatilishi.',
              'Два основных типа опционов — Call (право купить) и Put (право продать): как они работают и когда какой используют.',
              'The two basic option types, calls (the right to buy) and puts (the right to sell): how they work and when each is used.',
            ),
            key: L('Call — sotib olish huquqi · Put — sotish huquqi', 'Call — право купить · Put — право продать', 'Call: right to buy · Put: right to sell'),
            quiz: [
              {
                q: L('Narx oshishidan foyda koʻrish uchun qaysi biri ishlatiladi?', 'Что используют, чтобы заработать на росте цены?', 'Which one profits from a rising price?'),
                opts: [L('Call sotib olish', 'Покупка Call', 'Buying a call'), L('Put sotib olish', 'Покупка Put', 'Buying a put'), L('Call sotish', 'Продажа Call', 'Selling a call')],
                a: 0,
                why: L('Call qimmatlashadi, chunki arzonroq narxda sotib olish huquqi qadrliroq boʻladi.', 'Call дорожает: право купить дешевле становится ценнее.', 'The call gains value because the right to buy cheaper is worth more.'),
              },
              {
                q: L('Put sotib olish nimaga oʻxshaydi?', 'На что похожа покупка Put?', 'What is buying a put like?'),
                opts: [
                  L('Narx tushishidan sugʻurtaga', 'На страховку от падения цены', 'Insurance against a falling price'),
                  L('Aksiyani arzon sotib olishga', 'На покупку акции дёшево', 'Buying a stock cheaply'),
                  L('Dividend olishga', 'На получение дивидендов', 'Collecting dividends'),
                ],
                a: 0,
                why: L('Narx tushsa ham kelishilgan narxda sotish huquqi qoladi.', 'Даже при падении остаётся право продать по оговорённой цене.', 'Even if the price falls you keep the right to sell at the agreed price.'),
              },
            ],
          },
          {
            kind: 'lesson',
            id: 'b1-3',
            min: 10,
            try: 'calculator',
            title: L('Strike, Expiration va Premium', 'Страйк, экспирация и премия', 'Strike, expiration and premium'),
            desc: L(
              'Opsionni tavsiflaydigan uchta soʻz: strike (kelishilgan narx), expiration (muddat) va premium (opsion narxi).',
              'Три слова, которые описывают опцион: страйк (оговорённая цена), экспирация (срок) и премия (цена опциона).',
              'Three words that describe an option: strike (the agreed price), expiration (the deadline) and premium (its price).',
            ),
            key: L('Zararsizlik (call): strike + premium', 'Безубыточность (call): страйк + премия', 'Breakeven (call): strike + premium'),
            hw: L(
              'Kalkulyatorda istalgan aksiya uchun long call tuzing. Strike, premium va zararsizlik nuqtasini yozing va ular qanday bogʻlanganini oʻz soʻzlaringiz bilan tushuntiring.',
              'Постройте в калькуляторе long call на любую акцию. Запишите страйк, премию и точку безубыточности и своими словами объясните, как они связаны.',
              'Build a long call on any stock in the calculator. Write down the strike, the premium and the breakeven, and explain in your own words how they connect.',
            ),
            quiz: [
              {
                q: L('Call: strike $100, premium $1. Zararsizlik nuqtasi qayerda?', 'Call: страйк $100, премия $1. Где безубыточность?', 'Call: strike $100, premium $1. Where is the breakeven?'),
                opts: [L('$101', '$101', '$101'), L('$99', '$99', '$99'), L('$100', '$100', '$100')],
                a: 0,
                why: L('Narx avval toʻlangan premiumni qoplashi kerak: 100 + 1 = 101.', 'Цена сначала должна покрыть уплаченную премию: 100 + 1 = 101.', 'The price first has to cover the premium paid: 100 + 1 = 101.'),
              },
              {
                q: L('Muddat tugaganda pulda boʻlmagan sotib olingan opsion qancha turadi?', 'Сколько стоит купленный опцион вне денег на экспирации?', 'What is a bought option worth at expiry if it is out of the money?'),
                opts: [
                  L('$0 — toʻlangan premium yoʻqoladi', '$0 — уплаченная премия сгорает', '$0: the premium paid is lost'),
                  L('Strike narxicha', 'Цену страйка', 'The strike price'),
                  L('Premiumning yarmi', 'Половину премии', 'Half the premium'),
                ],
                a: 0,
                why: L('Shuning uchun xaridor uchun muddat muhim: narx oʻz vaqtida yetishi kerak.', 'Поэтому для покупателя важен срок: цена должна дойти вовремя.', 'That is why timing matters to the buyer: the price has to get there in time.'),
              },
            ],
          },
        ],
      },
      {
        id: 'b2',
        title: L('Option narxi va greklar', 'Цена опциона и греки', 'Option price and the Greeks'),
        lessons: [
          {
            kind: 'lesson',
            id: 'b2-1',
            min: 12,
            try: 'calculator',
            title: L('Option narxi nimadan iborat', 'Из чего состоит цена опциона', 'What an option’s price is made of'),
            desc: L(
              'Ichki qiymat va vaqt qiymati: premium nimadan tashkil topadi va nega muddat yaqinlashgani sari arzonlashadi.',
              'Внутренняя и временная стоимость: из чего состоит премия и почему она дешевеет к экспирации.',
              'Intrinsic and time value: what the premium is made of, and why it shrinks as expiry gets closer.',
            ),
            key: L('Premium = ichki qiymat + vaqt qiymati', 'Премия = внутренняя + временная стоимость', 'Premium = intrinsic value + time value'),
            quiz: [
              {
                q: L('Aksiya $110, call strike $100, premium $13. Vaqt qiymati qancha?', 'Акция $110, call страйк $100, премия $13. Какова временная стоимость?', 'Stock $110, call strike $100, premium $13. How much is time value?'),
                opts: [L('$3', '$3', '$3'), L('$10', '$10', '$10'), L('$13', '$13', '$13')],
                a: 0,
                why: L('Ichki qiymat 110 − 100 = 10, qolgan 3 — vaqt qiymati.', 'Внутренняя стоимость 110 − 100 = 10, остальные 3 — временная.', 'Intrinsic value is 110 − 100 = 10; the other 3 is time value.'),
              },
              {
                q: L('Boshqa hech narsa oʻzgarmasa, vaqt oʻtishi bilan sotib olingan opsion…', 'Если ничего не меняется, купленный опцион со временем…', 'If nothing else changes, a bought option over time…'),
                opts: [L('Arzonlashadi', 'Дешевеет', 'Loses value'), L('Qimmatlashadi', 'Дорожает', 'Gains value'), L('Oʻzgarmaydi', 'Не меняется', 'Stays the same')],
                a: 0,
                why: L('Vaqt qiymati har kuni kamayadi — bu theta.', 'Временная стоимость тает каждый день — это тета.', 'Time value melts every day; that is theta.'),
              },
            ],
          },
          {
            kind: 'lesson',
            id: 'b2-2',
            min: 11,
            try: 'calculator',
            title: L('Delta va Theta', 'Дельта и тета', 'Delta and theta'),
            desc: L(
              'Delta — aksiya $1 oʻzgarganda opsion qancha oʻzgaradi. Theta — bir kun oʻtishi opsion qiymatidan qancha oladi.',
              'Дельта — насколько меняется опцион при движении акции на $1. Тета — сколько стоимости забирает один день.',
              'Delta: how much the option moves when the stock moves $1. Theta: how much value one day takes away.',
            ),
            key: L('Delta 0.50 → aksiya +$1 = opsion +$0.50', 'Дельта 0.50 → акция +$1 = опцион +$0.50', 'Delta 0.50 → stock +$1 = option +$0.50'),
            quiz: [
              {
                q: L('Delta 0.40. Aksiya $2 oshsa, opsion taxminan qanchaga oshadi?', 'Дельта 0.40. Акция выросла на $2. На сколько примерно вырастет опцион?', 'Delta is 0.40. The stock rises $2. Roughly how much does the option rise?'),
                opts: [L('$0.80', '$0.80', '$0.80'), L('$0.40', '$0.40', '$0.40'), L('$2.00', '$2.00', '$2.00')],
                a: 0,
                why: L('0.40 × 2 = 0.80 (bir aksiyaga).', '0.40 × 2 = 0.80 (на одну акцию).', '0.40 × 2 = 0.80 (per share).'),
              },
              {
                q: L('Theta −0.05 nimani bildiradi?', 'Что означает тета −0.05?', 'What does a theta of −0.05 mean?'),
                opts: [
                  L('Har kuni taxminan $0.05 qiymat yoʻqotiladi', 'Каждый день теряется около $0.05', 'About $0.05 of value is lost each day'),
                  L('Narx 5% tushadi', 'Цена упадёт на 5%', 'The price will fall 5%'),
                  L('Xavf 5%', 'Риск 5%', 'The risk is 5%'),
                ],
                a: 0,
                why: L('Bir aksiyaga; kontrakt uchun bu kuniga $5.', 'На одну акцию; на контракт это $5 в день.', 'Per share; for one contract that is $5 a day.'),
              },
            ],
          },
          {
            kind: 'lesson',
            id: 'b2-3',
            min: 13,
            try: 'calculator',
            title: L('Volatillik va IV crush', 'Волатильность и IV crush', 'Volatility and IV crush'),
            desc: L(
              'Kutilgan tebranish (IV) opsion narxiga qanday taʼsir qiladi va nega hisobotdan keyin opsionlar keskin arzonlashadi.',
              'Как ожидаемые колебания (IV) влияют на цену опциона и почему после отчёта опционы резко дешевеют.',
              'How expected swings (IV) move an option’s price, and why options drop sharply after earnings.',
            ),
            key: L('IV yuqori → opsion qimmat', 'IV высокая → опцион дорогой', 'High IV → expensive options'),
            hw: L(
              'Kalkulyatorda long call tuzing va volatillikni 20 punkt tushiring. Narx oʻzgarmasa ham opsion qiymati qancha kamayishini yozing va nima uchunligini tushuntiring.',
              'Постройте long call в калькуляторе и снизьте волатильность на 20 пунктов. Запишите, насколько подешевеет опцион при неизменной цене, и объясните почему.',
              'Build a long call in the calculator and lower volatility by 20 points. Write down how much the option loses even with the price unchanged, and explain why.',
            ),
            quiz: [
              {
                q: L(
                  'Bitcoin opsionlarida IV bugun 150. Bir oyda 50 ga tushishi mumkin. Narx oʻzgarmasa, bugun olingan call nima boʻladi?',
                  'IV по опционам на биткоин сегодня 150. Через месяц может упасть до 50. Что будет с купленным сегодня коллом, если цена не изменится?',
                  'IV on Bitcoin options is 150 today and may fall to 50 within a month. If the price doesn’t move, what happens to a call bought today?',
                ),
                opts: [
                  L('Arzonlashadi — IV tushishi premiumni kamaytiradi', 'Подешевеет — падение IV снижает премию', 'It loses value: falling IV shrinks the premium'),
                  L('Qimmatlashadi', 'Подорожает', 'It gains value'),
                  L('Oʻzgarmaydi', 'Не изменится', 'It stays the same'),
                ],
                a: 0,
                why: L('Yuqori IV da opsion qimmat sotib olinadi; IV tushsa, narx joyida boʻlsa ham qiymat yoʻqoladi.', 'При высокой IV опцион покупается дорого; когда IV падает, стоимость теряется даже без движения цены.', 'At high IV you pay a lot; when IV falls the value drops even if the price stays put.'),
              },
              {
                q: L('IV crush odatda qachon boʻladi?', 'Когда обычно бывает IV crush?', 'When does IV crush usually happen?'),
                opts: [L('Hisobotdan keyin', 'После отчёта', 'After an earnings report'), L('Dividend toʻlanganda', 'При выплате дивидендов', 'When a dividend is paid'), L('Har dushanba', 'Каждый понедельник', 'Every Monday')],
                a: 0,
                why: L('Hisobotgacha noaniqlik katta; natija chiqqach kutilgan tebranish pasayadi.', 'До отчёта неопределённость высока; после результатов ожидаемые колебания падают.', 'Uncertainty is high before the report; once results are out, expected swings fall.'),
              },
            ],
          },
        ],
      },
      {
        id: 'b3',
        title: L('Amaliyot va birinchi strategiyalar', 'Практика и первые стратегии', 'Practice and first strategies'),
        lessons: [
          {
            kind: 'lesson',
            id: 'b3-1',
            min: 12,
            try: 'calculator',
            title: L('Covered call', 'Covered call', 'Covered call'),
            desc: L(
              'Qoʻlingizdagi 100 ta aksiyaga call sotib, kutayotgan paytda premium olish va oʻsish qayerda cheklanishi.',
              'Продажа колла на свои 100 акций: премия, пока вы ждёте, и где ограничивается рост.',
              'Selling a call against 100 shares you own: collecting premium while you wait, and where your upside stops.',
            ),
            key: L('100 aksiya + 1 call sotish', '100 акций + продажа 1 колла', '100 shares + 1 sold call'),
            quiz: [
              {
                q: L('Covered call nimani cheklaydi?', 'Что ограничивает covered call?', 'What does a covered call limit?'),
                opts: [
                  L('Strike dan yuqori oʻsishdagi foydani', 'Прибыль от роста выше страйка', 'Profit from a rise above the strike'),
                  L('Tushishdagi zararni toʻliq', 'Убыток при падении полностью', 'All losses on a fall'),
                  L('Dividendlarni', 'Дивиденды', 'Dividends'),
                ],
                a: 0,
                why: L('Narx strike dan oshsa, aksiya shu narxda sotiladi.', 'Если цена выше страйка, акции продаются по страйку.', 'If the price ends above the strike, the shares are sold at the strike.'),
              },
              {
                q: L('Muddat tugaganda narx strike dan past boʻlsa nima boʻladi?', 'Что будет, если на экспирации цена ниже страйка?', 'What happens if the price is below the strike at expiry?'),
                opts: [
                  L('Premium ham, aksiya ham sizda qoladi', 'Остаются и премия, и акции', 'You keep both the premium and the shares'),
                  L('Aksiya avtomatik sotiladi', 'Акции продаются автоматически', 'The shares are sold automatically'),
                  L('Premium qaytariladi', 'Премию нужно вернуть', 'The premium is returned'),
                ],
                a: 0,
                why: L('Call ishlatilmaydi; keyingi muddatga yana sotish mumkin.', 'Колл не исполняется; можно продать снова на следующий срок.', 'The call isn’t exercised; you can sell another for the next expiry.'),
              },
            ],
          },
          {
            kind: 'lesson',
            id: 'b3-2',
            min: 11,
            try: 'calculator',
            title: L('Cash-secured put', 'Cash-secured put', 'Cash-secured put'),
            desc: L(
              'Aksiyani arzonroq narxda olishga tayyor boʻlsangiz, put sotib premium olish va narx tushsa nima boʻlishi.',
              'Продажа пута, если вы готовы купить акцию дешевле: премия сейчас и что будет при падении цены.',
              'Selling a put when you’d be happy to buy the stock cheaper: premium now, and what happens if the price falls.',
            ),
            key: L('Put sotish = narx tushishidan sugʻurta berish', 'Продажа пута = страховка от падения для другого', 'Selling a put = insuring someone else against a fall'),
            quiz: [
              {
                q: L('Strike $100 put sotdingiz, muddatda narx $95. Nima boʻladi?', 'Вы продали пут со страйком $100, на экспирации цена $95. Что будет?', 'You sold a $100 put and the price is $95 at expiry. What happens?'),
                opts: [L('100 ta aksiyani $100 dan olasiz', 'Вы купите 100 акций по $100', 'You buy 100 shares at $100'), L('Premium qaytariladi', 'Премию нужно вернуть', 'The premium is returned'), L('Hech narsa', 'Ничего', 'Nothing')],
                a: 0,
                why: L('Siz shu narxda olishga rozi boʻlgansiz; olingan premium xarid narxini kamaytiradi.', 'Вы согласились купить по этой цене; полученная премия снижает цену покупки.', 'You agreed to buy at that price; the premium you got lowers your cost.'),
              },
              {
                q: L('Put sotganda premiumni qachon olasiz?', 'Когда вы получаете премию при продаже пута?', 'When do you receive the premium for selling a put?'),
                opts: [L('Darhol, bitim ochilganda', 'Сразу при открытии сделки', 'Right away, when the trade opens'), L('Muddat tugaganda', 'На экспирации', 'At expiry'), L('Faqat foyda boʻlsa', 'Только если будет прибыль', 'Only if it ends in profit')],
                a: 0,
                why: L('Premium keyin nima boʻlishidan qatʼi nazar sizniki.', 'Премия ваша, что бы ни случилось дальше.', 'The premium is yours whatever happens next.'),
              },
            ],
          },
          {
            kind: 'lesson',
            id: 'b3-3',
            min: 14,
            try: 'demo',
            title: L('Spredlar: xavfni cheklash', 'Спреды: как ограничить риск', 'Spreads: capping the risk'),
            desc: L(
              'Bull call spread misolida: ikkinchi opsion narxni arzonlashtiradi va eng koʻp zararni oldindan belgilaydi.',
              'На примере bull call spread: второй опцион удешевляет позицию и заранее фиксирует максимальный убыток.',
              'Using a bull call spread: the second option lowers the cost and fixes the maximum loss in advance.',
            ),
            key: L('Eng koʻp zarar = toʻlangan narx', 'Максимальный убыток = уплаченная цена', 'Maximum loss = the price you paid'),
            hw: L(
              'Demo hisobda bull call spread oching. Eng koʻp foyda, eng koʻp zarar va zararsizlik nuqtasini yozing va nima uchun shu strike larni tanlaganingizni tushuntiring.',
              'Откройте bull call spread на демо-счёте. Запишите максимальную прибыль, максимальный убыток и безубыточность и объясните выбор страйков.',
              'Open a bull call spread on the paper account. Write down the maximum profit, the maximum loss and the breakeven, and explain why you chose those strikes.',
            ),
            quiz: [
              {
                q: L('Bull call spread da eng koʻp zarar qancha?', 'Каков максимальный убыток bull call spread?', 'What is the most a bull call spread can lose?'),
                opts: [L('Toʻlangan net premium', 'Уплаченная чистая премия', 'The net premium paid'), L('Cheksiz', 'Неограничен', 'Unlimited'), L('Strike lar orasidagi farq', 'Разница между страйками', 'The gap between the strikes')],
                a: 0,
                why: L('Ikkala call ham qadrsiz tugasa, faqat toʻlangan narx yoʻqoladi.', 'Если оба колла сгорят, теряется только уплаченное.', 'If both calls expire worthless, you lose only what you paid.'),
              },
              {
                q: L('Nega yuqori strike call sotiladi?', 'Зачем продают колл с более высоким страйком?', 'Why sell the higher-strike call?'),
                opts: [
                  L('Narxni arzonlashtirish uchun (foyda cheklanadi)', 'Чтобы удешевить позицию (прибыль ограничивается)', 'To lower the cost (profit gets capped)'),
                  L('Xavfni oshirish uchun', 'Чтобы увеличить риск', 'To add risk'),
                  L('Dividend olish uchun', 'Чтобы получить дивиденды', 'To collect dividends'),
                ],
                a: 0,
                why: L('Sotilgan call uchun olingan pul xarajatni kamaytiradi.', 'Деньги за проданный колл уменьшают затраты.', 'The money from the sold call reduces the cost.'),
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'strategiyalar',
    level: 'pro',
    soon: true,
    title: L('Hisobotlar va xavfni boshqarish', 'Отчёты и управление риском', 'Earnings and managing risk'),
    desc: L(
      'Hisobot oldidan strategiyalar, portfel riski, himoya usullari va pozitsiyani oʻzgartirish (roll).',
      'Стратегии перед отчётами, риск портфеля, способы защиты и перенос позиции (ролл).',
      'Strategies around earnings, portfolio risk, ways to protect a position and rolling it.',
    ),
    topics: [
      { id: 's1', title: L('Hisobotlar', 'Отчёты', 'Earnings'), lessons: [] },
      { id: 's2', title: L('Portfel riski va himoya', 'Риск портфеля и защита', 'Portfolio risk and protection'), lessons: [] },
    ],
  },
]

/** a course flattened into its study order: each topic's lessons, then that topic's test */
export function itemsOf(c: Course): { item: Item; topic: Topic; n: number }[] {
  const out: { item: Item; topic: Topic; n: number }[] = []
  let n = 0
  for (const tp of c.topics) {
    if (!tp.lessons.length) continue
    for (const l of tp.lessons) out.push({ item: l, topic: tp, n: ++n })
    out.push({ item: { kind: 'test', id: tp.id + '-test' }, topic: tp, n: 0 })
  }
  return out
}
export const courseOf = (id: string) => COURSES.find((c) => c.id === id)
export const minutesOf = (c: Course) => c.topics.reduce((s, tp) => s + tp.lessons.reduce((a, l) => a + l.min, 0), 0)
export const lessonCount = (c: Course) => c.topics.reduce((s, tp) => s + tp.lessons.length, 0)
/** a topic test asks every question from that topic's lessons */
export const testQuestions = (tp: Topic) => tp.lessons.flatMap((l) => l.quiz)
