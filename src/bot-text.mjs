// Что говорит бот. Читателю — на его языке, редактору — по-русски.
// Кнопки под полем ввода отправляют свой текст, поэтому по нему же бот узнаёт и действие, и язык.
export const BUTTONS = {
  hy: { now: "🔥 Հիմա", opinions: "🗣 Կարծիքներ", r: "🗑 Հեռացնել գրառում", e: "✏️ Սխալ կա", s: "🔗 Առաջարկել աղբյուր", o: "💬 Առաջարկել կարծիք" },
  ru: { now: "🔥 Сейчас", opinions: "🗣 Мнения", r: "🗑 Убрать пост", e: "✏️ Есть ошибка", s: "🔗 Предложить источник", o: "💬 Предложить мнение" },
  en: { now: "🔥 Now", opinions: "🗣 Opinions", r: "🗑 Remove a post", e: "✏️ Report a mistake", s: "🔗 Suggest a source", o: "💬 Suggest an opinion" },
};

export const T = {
  hy: {
    hello: "Բարև։ Սա reverb-ի բոտն է։ Այստեղ կարող եք՝\n\n🗑 խնդրել հեռացնել գրառումը,\n✏️ հայտնել սխալի մասին,\n🔗 առաջարկել աղբյուր,\n💬 առաջարկել կարծիք, որի շուրջ արժե վիճել,\n🔥 տեսնել, թե ինչ են քննարկում հիմա։\n\nԿարող եք նաև պարզապես գրել։ Խմբագիրը կկարդա և կպատասխանի այստեղ։",
    slow: "Բոտը նամակները ստուգում է մի քանի րոպեն մեկ, այնպես որ առաջին պատասխանը երբեմն ուշանում է մինչև կես ժամ։",
    ask: {
      r: "Ուղարկեք գրառման հղումը և գրեք, թե ինչու այն պետք է հեռացնել։ Եթե դուք եք հեղինակը, նշեք դա։",
      e: "Ի՞նչն է սխալ։ Ուղարկեք հղումը և մի քանի խոսքով նկարագրեք։",
      s: "Ուղարկեք ալիքի կամ կայքի հղումը և գրեք, թե ով է այն վարում։",
      o: "Ո՞ւմ խոսքերի շուրջ արժե վիճել։ Ուղարկեք հրապարակային գրառման հղումը։ Պետք է հայտնի լինի, թե ով է դա ասել։",
      w: "Գրեք ձեր հաղորդագրությունը։ Խմբագիրը կկարդա և կպատասխանի այստեղ։",
    },
    askPost: "Ի՞նչն է սխալ <a href=\"{mark}\">այս գրառման</a> մեջ։ Գրեք մի քանի խոսքով։",
    took: {
      r: "Խնդրանքն ընդունված է և փոխանցված խմբագրին։ Պատասխանը կգա այստեղ՝ մեկ օրվա ընթացքում։ Եթե դուք եք հեղինակը կամ ուզում եք բացատրել պատճառը, <a href=\"{mark}\">գրեք այստեղ</a>։",
      e: "Շնորհակալություն։ Փոխանցեցի խմբագրին։ Եթե սխալը հաստատվի, կուղղենք։",
      s: "Շնորհակալություն։ Խմբագիրը կստուգի աղբյուրը։ Ընդունում ենք հրապարակային ալիքներ և կայքեր, որոնց հեղինակը հայտնի է։",
      o: "Շնորհակալություն։ Խմբագիրը կկարդա։ Կայքում տեղը որոշում են ընթերցողների ռեակցիաները, ոչ թե խմբագրի կարծիքը։",
      w: "Փոխանցեցի խմբագրին։ Պատասխանը կգա այստեղ։",
    },
    removed: "Գրառումը հեռացված է կայքից։ Էջերը կթարմացվեն մոտ տասնհինգ րոպեից։",
    sourceRemoved: "Աղբյուրը հեռացված է կայքից՝ իր բոլոր գրառումներով։ Էջերը կթարմացվեն մոտ տասնհինգ րոպեից։",
    rejected: "Խմբագիրը դիտարկեց խնդրանքը. գրառումը մնում է կայքում։ Եթե ունեք նոր փաստարկներ, գրեք այստեղ։",
    thanks: "Խմբագիրը կարդաց ձեր հաղորդագրությունը։ Շնորհակալություն։",
    editor: "Խմբագրի պատասխանը",
    textOnly: "Ես հասկանում եմ միայն տեքստ և հղումներ։ Գրեք խոսքերով, խնդրում եմ։",
    tooMany: "Շատ հաղորդագրություններ են եկել իրար հետևից։ Խմբագիրն արդեն ունի առաջինները, մնացածը գրեք մի փոքր ուշ։",
    heat: "Լարվածությունը՝ {n} 10-ից, {word}", top: "Ամենաշատ քննարկվողը", opinions: "Կարծիքներ, որոնց շուրջ վիճում են", vote: "Կողմ, թե՞ դեմ", site: "Բացել reverb-ը", all: "Բոլոր կարծիքները",
    noData: "Թարմ տվյալներ դեռ չկան։ Փորձեք մի փոքր ուշ։",
    privacy: "Խմբագիրը տեսնում է ձեր հաղորդագրությունը, անունը և Telegram-ի օգտանունը։ Դրանք մնում են խմբագրի և բոտի նամակագրության մեջ և պետք են միայն ձեզ պատասխանելու համար։ Մենք դրանք չենք հրապարակում և առանձին չենք պահում։ Եթե ուզում եք, որ հեռացնենք, գրեք այստեղ։",
    commands: { start: "Ինչ կարող է բոտը", now: "Ինչ են քննարկում հիմա", opinions: "Կարծիքներ, որոնց շուրջ վիճում են", remove: "Հեռացնել գրառում", mistake: "Հայտնել սխալի մասին", source: "Առաջարկել աղբյուր", suggest: "Առաջարկել կարծիք", privacy: "Ինչ գիտի բոտը ձեր մասին", ru: "На русском", en: "In English" },
    about: "Գրեք reverb-ի խմբագրին. հեռացնել գրառում, հայտնել սխալի մասին, առաջարկել աղբյուր կամ կարծիք։",
    description: "reverb-ը ցույց է տալիս, թե ինչի մասին է խոսում հայկական համացանցը։\n\nԱյստեղ կարող եք խնդրել հեռացնել գրառումը, հայտնել սխալի մասին, առաջարկել աղբյուր կամ կարծիք և տեսնել, թե ինչ են քննարկում հիմա։",
  },
  ru: {
    hello: "Здравствуйте. Это бот reverb. Здесь можно:\n\n🗑 попросить убрать пост,\n✏️ сообщить об ошибке,\n🔗 предложить источник,\n💬 предложить мнение, о котором стоит поспорить,\n🔥 узнать, что обсуждают сейчас.\n\nМожно и просто написать. Редактор прочитает и ответит здесь.",
    slow: "Бот проверяет сообщения раз в несколько минут, поэтому первый ответ иногда приходит с задержкой до получаса.",
    ask: {
      r: "Пришлите ссылку на пост и напишите, почему его нужно убрать. Если вы автор, скажите об этом.",
      e: "Что не так? Пришлите ссылку и опишите в двух словах.",
      s: "Пришлите ссылку на канал или сайт и напишите, кто его ведёт.",
      o: "О чьих словах стоит поспорить? Пришлите ссылку на открытый пост. Должно быть известно, кто это сказал.",
      w: "Напишите ваше сообщение. Редактор прочитает и ответит здесь.",
    },
    askPost: "Что не так с <a href=\"{mark}\">этим постом</a>? Опишите в двух словах.",
    took: {
      r: "Просьба принята и передана редактору. Ответ придёт сюда в течение суток. Если вы автор или хотите объяснить причину, <a href=\"{mark}\">напишите здесь</a>.",
      e: "Спасибо. Передал редактору. Если ошибка подтвердится, исправим.",
      s: "Спасибо. Редактор проверит источник. Берём открытые каналы и сайты, у которых известен автор.",
      o: "Спасибо. Редактор прочитает. Место на сайте определяют реакции читателей, а не мнение редактора.",
      w: "Передал редактору. Ответ придёт сюда.",
    },
    removed: "Пост убран с сайта. Страницы обновятся примерно через пятнадцать минут.",
    sourceRemoved: "Источник убран с сайта вместе со всеми постами. Страницы обновятся примерно через пятнадцать минут.",
    rejected: "Редактор рассмотрел просьбу: пост остаётся на сайте. Если есть новые доводы, напишите здесь.",
    thanks: "Редактор прочитал ваше сообщение. Спасибо.",
    editor: "Ответ редактора",
    textOnly: "Я понимаю только текст и ссылки. Напишите словами, пожалуйста.",
    tooMany: "Пришло много сообщений подряд. Первые уже у редактора, остальное напишите чуть позже.",
    heat: "Накал: {n} из 10, {word}", top: "Обсуждают больше всего", opinions: "Мнения, о которых спорят", vote: "За или против?", site: "Открыть reverb", all: "Все мнения",
    noData: "Свежих данных пока нет. Попробуйте чуть позже.",
    privacy: "Редактор видит ваше сообщение, имя и имя пользователя в Telegram. Они остаются в переписке редактора с ботом и нужны только для ответа вам. Мы их не публикуем и отдельно не храним. Если хотите, чтобы мы их удалили, напишите здесь.",
    commands: { start: "Что умеет бот", now: "Что обсуждают сейчас", opinions: "Мнения, о которых спорят", remove: "Убрать пост", mistake: "Сообщить об ошибке", source: "Предложить источник", suggest: "Предложить мнение", privacy: "Что бот знает о вас", hy: "Հայերեն", en: "In English" },
    about: "Напишите редактору reverb: убрать пост, сообщить об ошибке, предложить источник или мнение.",
    description: "reverb показывает, о чём говорит армянский интернет.\n\nЗдесь можно попросить убрать пост, сообщить об ошибке, предложить источник или мнение и узнать, что обсуждают сейчас.",
  },
  en: {
    hello: "Hello. This is the reverb bot. Here you can:\n\n🗑 ask us to remove a post,\n✏️ report a mistake,\n🔗 suggest a source,\n💬 suggest an opinion worth arguing about,\n🔥 see what people are discussing now.\n\nOr just write. The editor will read it and answer here.",
    slow: "The bot checks messages every few minutes, so the first answer can take up to half an hour.",
    ask: {
      r: "Send the link to the post and tell us why it should be removed. If you are the author, say so.",
      e: "What is wrong? Send the link and describe it in a few words.",
      s: "Send the link to the channel or website and tell us who runs it.",
      o: "Whose words are worth arguing about? Send the link to a public post. It must be clear who said it.",
      w: "Write your message. The editor will read it and answer here.",
    },
    askPost: "What is wrong with <a href=\"{mark}\">this post</a>? Describe it in a few words.",
    took: {
      r: "Your request has gone to the editor. The answer will come here within a day. If you are the author or want to explain why, <a href=\"{mark}\">write here</a>.",
      e: "Thank you. The editor has it. If the mistake is confirmed, we will fix it.",
      s: "Thank you. The editor will check the source. We take public channels and websites with a known author.",
      o: "Thank you. The editor will read it. On the site, readers' reactions decide the place, not the editor's view.",
      w: "The editor has your message. The answer will come here.",
    },
    removed: "The post has been removed from the site. Pages will update in about fifteen minutes.",
    sourceRemoved: "The source and all its posts have been removed from the site. Pages will update in about fifteen minutes.",
    rejected: "The editor looked at the request: the post stays on the site. If you have new arguments, write here.",
    thanks: "The editor has read your message. Thank you.",
    editor: "The editor's answer",
    textOnly: "I understand only text and links. Please write it in words.",
    tooMany: "That was a lot of messages in a row. The editor already has the first ones; please send the rest a little later.",
    heat: "Heat: {n} out of 10, {word}", top: "Most discussed", opinions: "Opinions people argue about", vote: "For or against?", site: "Open reverb", all: "All opinions",
    noData: "There is no fresh data yet. Please try a little later.",
    privacy: "The editor sees your message, your name and your Telegram username. They stay in the editor's chat with the bot and are used only to answer you. We do not publish them or store them anywhere else. If you want them deleted, write here.",
    commands: { start: "What the bot can do", now: "What people discuss now", opinions: "Opinions people argue about", remove: "Remove a post", mistake: "Report a mistake", source: "Suggest a source", suggest: "Suggest an opinion", privacy: "What the bot knows about you", hy: "Հայերեն", ru: "На русском" },
    about: "Write to the reverb editor: remove a post, report a mistake, suggest a source or an opinion.",
    description: "reverb shows what the Armenian internet is talking about.\n\nHere you can ask us to remove a post, report a mistake, suggest a source or an opinion, and see what people are discussing now.",
  },
};

/** Команды читателя → действие. */
export const COMMANDS = { now: "now", opinions: "opinions", remove: "r", mistake: "e", source: "s", suggest: "o", privacy: "privacy", help: "hello", start: "hello" };

export const EDITOR = {
  title: { r: "🗑 Просьба убрать пост", e: "✏️ Ошибка", s: "🔗 Предлагают источник", o: "💬 Предлагают мнение", w: "✉️ Сообщение" },
  help: `Вы редактор reverb. Сюда приходят обращения читателей.

<b>Ответить читателю:</b> смахните его сообщение влево (или нажмите «Ответить») и напишите текст.
<b>Скрыть пост:</b> кнопка под обращением или просто пришлите мне ссылку на пост.

/status — как работает сайт
/poll — какой опрос выйдет, заменить или отменить
/hidden — что скрыто и как вернуть
/now и /opinions — что видят читатели

Прежде чем убирать пост по просьбе «автора», проверьте, что пишет действительно автор: попросите ответить с самого канала или ненадолго изменить его описание.`,
  commands: { status: "Как работает сайт", poll: "Какой опрос выйдет", hidden: "Что скрыто", now: "Что обсуждают сейчас", opinions: "Мнения, о которых спорят", help: "Что умеет бот" },
};
