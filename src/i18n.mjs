// Все тексты интерфейса на трёх языках. Армянский стоит вычитать носителю перед запуском.
// {name} — подстановки. Словарь понятий: ru «сюжет» = hy «թեմա» = en «story»;
// ru «тема» = hy «բաժին» = en «topic»; ru «эхо» = hy «արձագանք» = en «echo»; ru «реакции» = hy «ռեակցիաներ».

export const LANG_NAMES = {
  hy: { short: "ՀԱՅ", full: "Հայերեն" },
  ru: { short: "РУС", full: "Русский" },
  en: { short: "ENG", full: "English" },
};

const S = {
  hy: {
    tagline: "Ինչի մասին է խոսում հայկական համացանցը",
    skip: "Անցնել բովանդակությանը", navToday: "Հոսք", navArchive: "Արխիվ", navSources: "Աղբյուրներ", navVoices: "Ձայներ", navAbout: "Նախագծի մասին",
    themeToggle: "Փոխել ձևավորումը", textSize: "Տեքստի չափը", langSwitch: "Լեզու", close: "Փակել", privacy: "Գաղտնիություն", langPrompt: "Կարդալ հայերեն",
    live: "Վերջին 24 ժամում", updated: "թարմացվել է {time}‑ին", dayTitle: "Օրվա ամփոփում", prevDay: "Նախորդ օրը", nextDay: "Հաջորդ օրը", toLive: "Վերջին 24 ժամը",
    focusLive: "Հիմա քննարկում են", focusDay: "Այդ օրը քննարկում էին",
    yesterday: "երեկ", place: "№ {n}", echoLabel: "{count}՝ {from}-ից մինչև {to}։ Առաջինը՝ {name}", first: "առաջինը", storyPage: "Թեմայի էջը", allPosts: "Բոլորը՝ {count}",
    readFull: "Կարդալ ամբողջությամբ", openOn: "Բացել {platform}-ում", videoOn: "Դիտել {platform}-ում", openSite: "Կարդալ կայքում", photoBy: "Լուսանկարը՝ {name}", embedPost: "Ցույց տալ գրառումն այստեղ", embedVideo: "Դիտել այստեղ", translate: "Թարգմանել", translateHint: "Բացել տեքստը Google Թարգմանիչում", article: "Նյութը աղբյուրի կայքում",
    views: "Դիտումներ", reactions: "Ռեակցիաներ", likes: "Հավանումներ", reposts: "Տարածումներ", replies: "Մեկնաբանություններ",
    lift: "×{n} սովորականից", liftHint: "Քանի անգամ են դիտումները գերազանցում այս աղբյուրի սովորական մակարդակը",
    anonymous: "հեղինակը նշված չէ", anonymousHint: "Ալիքի նկարագրության մեջ չկա հեղինակ, խմբագրություն կամ կայք։ Այդպիսի ալիքը չի ուժեղացնում թեմայի արձագանքը։",
    split: "Լսարանների կարծիքը տարբեր է", splitHint: "Հավանող և չհավանող ռեակցիաների բաժինը երկու մեծ լսարաններում", share: "Կիսվել", shareEdition: "Կիսվել",
    topAuthors: "Օրվա հեղինակները", authorsHint: "Ռեակցիաներ աղբյուրի բոլոր գրառումների տակ", firstTitle: "Ովքեր էին առաջինը", firstHint: "Քանի թեմա է աղբյուրն առաջինը հաղորդել՝ նրանցից, որոնք շարունակել են առնվազն երեքը",
    sharePostTitle: "Կիսվել թեմայով", shareDayTitle: "Կիսվել օրվա հոսքով", shareLink: "Հղում", copyShort: "Պատճենել", copied: "Հղումը պատճենված է",
    copyError: "Չհաջողվեց պատճենել։ Ընտրեք հղումը և պատճենեք ձեռքով։", saveCard: "Պահպանել պատկերը", shareMore: "Այլ հավելվածներ", shareError: "Չհաջողվեց բացել հավելվածները։ Ընտրեք հարթակը կամ պատճենեք հղումը։", sharePreview: "Քարտի նախադիտում",
    shareDay: "Ինչի մասին էր խոսում հայկական համացանցը՝ {date}", shareLive: "Ինչի մասին է հիմա խոսում հայկական համացանցը",
    markNew: "Նոր է հոսքում", markNewHint: "Առաջին 25-ի մեջ է մտել վերջին թարմացումներից մեկով", markUp: "+{count} 2 ժամում", markUpHint: "Քանի նոր աղբյուր է գրել վերջին երկու ժամում", oneSource: "Առայժմ մեկ աղբյուր", risingTitle: "Հիմա տարածվում է",
    echoTitle: "Ինչպես տարածվեց լուրը", echoIntro: "Իրադարձության մասին պատմել է {count}։ Առաջինը՝ {name}, {time}։", echoSingle: "Առայժմ իրադարձության մասին գրել է միայն այս աղբյուրը։",
    audienceTitle: "Ինչպես արձագանքեցին ընթերցողները", audienceHint: "Նույն լուրը՝ տարբեր լսարաններում։ Սրանք ռեակցիաներ են յուրաքանչյուր աղբյուրի գրառումների տակ, ոչ թե հարցում։",
    allTitle: "Բոլոր գրառումները այս մասին", scoreLine: "№ {n} · միավոր՝ {score} 100-ից", wholeDay: "Ամբողջ օրը", howCounted: "Ինչպես ենք հաշվում",
    heatNow: "Հանրային լարվածությունը հիմա", heatDay: "Օրվա լարվածությունը", heat0: "լուռ է", heat1: "հանգիստ է", heat2: "աշխույժ է", heat3: "թեժ է", heat4: "եռում է", heatAria: "{n}՝ 10-ից, {word}", heatLine: "Լարվածությունը՝ {n} 10-ից, {word}", heatBefore: "{date}՝ {n}", heatWhy: "Ինչն է ամենից շատ զայրացնում", heatParts: "Ինչից է կազմված", heatHistory: "Վերջին օրերը",
    heat_irritation: "Զայրացած և չհավանող ռեակցիաներ", heat_activity: "Ռեակցիա՝ 1000 դիտման հաշվով", heat_focus: "Գլխավոր իրադարձության մասին գրող աղբյուրներ", heatUsual: "սովորաբար՝ {n}", heatNote: "Հաշվում ենք մեր աղբյուրների ընթերցողների {reactions} ռեակցիայով Telegram-ում։ Սա հարցում չէ և ամբողջ հասարակության պատկերը չէ։ Սովորական օրը 5–6 է, 1-ն ու 10-ը բացառիկ օրեր են։",
    pollTitle: "Օրվա քվեարկությունը", pollPast: "Նախորդ քվեարկությունները", pollVote: "Քվեարկել Telegram-ում", pollVotes: "ձայն՝ {n}", pollStart: "Քվեարկությունը նոր է սկսվել։", pollYes: "Համաձայն են", pollNo: "Համաձայն չեն", pollUnsure: "Դժվարանում են պատասխանել", pollReaders: "{brand}-ի ընթերցողներ", pollNote: "Ձայները հաշվում է Telegram-ը։ Քվեարկում են նրանք, ովքեր եկել են մեր ալիք, ուստի սա հասարակության հարցում չէ։",
    navResonance: "Ռեզոնանս", resTitle: "Ռեզոնանս", resLead: "Կողմ, թե՞ դեմ․ կարծիքներ, որոնց շուրջ վիճում են", resIntro: "Այստեղ լուրեր չեն, այլ մարդկանց խոսքեր, այդ թվում՝ ոչ հանրաճանաչ։ Պատասխանեք՝ կողմ եք, թե դեմ, և կտեսնեք, թե ինչպես են արձագանքել տարբեր ալիքների ընթերցողները։",
    resFeatured: "Կարծիք, որի շուրջ վիճում են", resMore: "Բոլոր կարծիքները՝ {count}", resAsk: "Կողմ, թե՞ դեմ", resFor: "Կողմ", resAgainst: "Դեմ", resShow: "Ցույց տալ առանց պատասխանի", resFew: "Գնահատականներն առայժմ քիչ են. համեմատելու բան չկա։ Կիսվեք և հարցրեք մյուսներին։",
    resKindAgainst: "Հոսանքին հակառակ", resHintAgainst: "Ընթերցողները հիմնականում դեմ են այս խոսքերին։", resKindSplit: "Կարծիքները բաժանվեցին", resHintSplit: "Կողմ և դեմ ռեակցիաները մոտավորապես հավասար են, կամ տարբեր ալիքների լսարանները տարբեր են արձագանքել։", resKindSaid: "Էլ ինչ են ասել", resHintSaid: "Նկատելի խոսքեր, որոնց շուրջ վեճը դեռ առջևում է։",
    resMostly: "Դուք {side} եք, ինչպես արձագանքած ընթերցողների {n}%-ը։ Դուք մեծամասնության հետ եք։", resRarely: "Դուք {side} եք, ինչպես արձագանքած ընթերցողների միայն {n}%-ը։ Դուք փոքրամասնության մեջ եք։", resAlone: "Դուք {side} եք։", resTally: "Ձեր պատասխանները՝ {all}։ Մեծամասնության հետ՝ {with}, դեմ՝ {without}։",
    resAlso: "Նույնի մասին ասել են նաև՝ {count}", resOnFacebook: "Facebook-ում, փոխանցում է {name}", resShareFor: "Ես կողմ եմ՝ {quote} — {who}։ Իսկ դո՞ւք", resShareAgainst: "Ես դեմ եմ՝ {quote} — {who}։ Իսկ դո՞ւք", resRulesTitle: "Ինչպես ենք ընտրում", resEmpty: "Այսօր դեռ կարծիքներ չկան։",
    archiveTitle: "Արխիվ", archiveIntro: "Յուրաքանչյուր օրվա գլխավոր թեմաները։ Ամփոփումը ֆիքսվում է հաջորդ առավոտյան և այլևս չի փոխվում։",
    voicesTitle: "Ձայներ", voicesIntro: "Ովքեր են ամենից հաճախ ներկայացնում առաջին էջի թեմաները։ Յուրաքանչյուր քառակուսին մեկ օր է։", period7: "7 օր", period30: "30 օր", daysOf: "{n} օր {m}-ից", colDays: "Օր", colBest: "Լավագույն տեղ", colPosts: "Թեմա", colFirst: "Առաջինն էր", gathering: "Առայժմ հավաքված է {n} օր։ Պատկերն ավելի ճշգրիտ կդառնա, երբ օրերը շատանան։",
    sourcesTitle: "Աղբյուրներ", sourcesIntro: "Ում ենք կարդում։ Մեկ հրատարակիչը մեկ ձայն է, որքան էլ հարթակ ունենա։ Հայացքները նշանակություն չունեն. կարևոր է, որ աղբյուրն իրեն ներկայացնի։",
    sourcesState: "Վերջին հավաքման պահին պատասխանել է {ok} հաշիվ {total}-ից։", sourcesPosts: "{count}՝ 24 ժամում", followers: "Հետևորդներ", confirmedBy: "Հաշիվները հաստատված են կայքով՝ {site}", notConnected: "Սպասում է միացման", notAnswered: "Վերջին անգամ չի պատասխանել", itsPosts: "Գրառումները հոսքում",
    suggestTitle: "Առաջարկել աղբյուր", suggestText: "Գիտե՞ք ալիք կամ կայք, որն այստեղ պակասում է։ Ուղարկեք հղումը և գրեք, թե ով է այն վարում։", suggestButton: "Գրել բոտին", writeUs: "Գրել մեզ", reportError: "Հայտնել սխալի մասին", reportRemove: "Խնդրել հեռացնել", resSuggestTitle: "Ո՞ւմ խոսքն է այստեղ պակասում", resSuggestText: "Լսե՞լ եք կարծիք, որի շուրջ արժե վիճել, թեկուզ այն դուր չի գալիս։ Ուղարկեք հրապարակային գրառման հղումը։", resSuggestButton: "Առաջարկել կարծիք",
    tgTitle: "Քվեարկեք Telegram-ում", tgText: "Ամեն օր՝ մեկ կարծիք, որի շուրջ վիճում են։ Համաձա՞յն եք։", tgButton: "Բաժանորդագրվել", supportTitle: "Աջակցեք նախագծին", supportText: "Հոսքն անվճար է և բաց բոլորի համար։", supportButton: "Աջակցել",
    adLabel: "Գովազդ", sponsorLabel: "Օրվա գործընկեր",
    empty: "Առայժմ թողարկում չկա։ Այն կհայտնվի առաջին հավաքումից հետո։", notFound: "Էջը չի գտնվել", notFoundText: "Հնարավոր է՝ հղումը հնացել է։", backHome: "Վերադառնալ հոսք", opening: "Բացում ենք գրառումը…",
    footerAbout: "{brand}-ն անկախ նախագիծ է։ Գրառումները պատկանում են իրենց հեղինակներին. մենք ցույց ենք տալիս սկիզբը և բնօրինակի հղումը։",
    aboutTitle: "Ինչպես է աշխատում {brand}-ը", privacyTitle: "Գաղտնիություն",
  },
  ru: {
    tagline: "О чём говорит армянский интернет",
    skip: "К содержанию", navToday: "Лента", navArchive: "Архив", navSources: "Источники", navVoices: "Голоса", navAbout: "О проекте",
    themeToggle: "Сменить оформление", textSize: "Размер текста", langSwitch: "Язык", close: "Закрыть", privacy: "Конфиденциальность", langPrompt: "Читать по-русски",
    live: "За последние 24 часа", updated: "обновлено в {time}", dayTitle: "Итоги дня", prevDay: "Предыдущий день", nextDay: "Следующий день", toLive: "Последние 24 часа",
    focusLive: "Сейчас обсуждают", focusDay: "В этот день обсуждали",
    yesterday: "вчера", place: "№ {n}", echoLabel: "{count}: с {from} до {to}, первым — {name}", first: "раньше всех", storyPage: "Страница сюжета", allPosts: "Все {count}",
    readFull: "Читать полностью", openOn: "Открыть в {platform}", videoOn: "Смотреть в {platform}", openSite: "Читать на сайте", photoBy: "Фото: {name}", embedPost: "Показать пост здесь", embedVideo: "Смотреть здесь", translate: "Перевести", translateHint: "Открыть текст в Google Переводчике", article: "Материал на сайте источника",
    views: "Просмотры", reactions: "Реакции", likes: "Лайки", reposts: "Репосты", replies: "Комментарии",
    lift: "×{n} к обычному", liftHint: "Во сколько раз просмотров больше, чем обычно у этого источника",
    anonymous: "автор не указан", anonymousHint: "В описании канала нет автора, редакции или сайта. Такой канал не усиливает эхо сюжета.",
    split: "Читатели разошлись", splitHint: "Доля одобряющих или неодобряющих реакций у двух крупных аудиторий", share: "Поделиться", shareEdition: "Поделиться",
    topAuthors: "Авторы дня", authorsHint: "Реакции под всеми постами источника", firstTitle: "Раньше других", firstHint: "Сколько сюжетов источник сообщил первым — из тех, что подхватили хотя бы трое",
    sharePostTitle: "Поделиться сюжетом", shareDayTitle: "Поделиться лентой", shareLink: "Ссылка", copyShort: "Копировать", copied: "Ссылка скопирована",
    copyError: "Не удалось скопировать. Выделите ссылку и скопируйте вручную.", saveCard: "Сохранить картинку", shareMore: "Другие приложения", shareError: "Не удалось открыть приложения. Выберите площадку или скопируйте ссылку.", sharePreview: "Предпросмотр карточки",
    shareDay: "О чём говорил армянский интернет {date}", shareLive: "О чём сейчас говорит армянский интернет",
    markNew: "Новое в ленте", markNewHint: "Вошло в первые 25 с одним из последних обновлений", markUp: "+{count} за 2 часа", markUpHint: "Сколько новых источников написали за последние два часа", oneSource: "Пока один источник", risingTitle: "Набирает сейчас",
    echoTitle: "Как разошлась новость", echoIntro: "О событии рассказали {count}. Первым — {name}, {time}.", echoSingle: "Пока о событии написал только этот источник.",
    audienceTitle: "Как отозвались читатели", audienceHint: "Одна новость в разных аудиториях. Это реакции под постами каждого источника, а не опрос.",
    allTitle: "Все посты о событии", scoreLine: "№ {n} · балл {score} из 100", wholeDay: "Весь день", howCounted: "Как мы считаем",
    heatNow: "Накал сейчас", heatDay: "Накал дня", heat0: "Тихо", heat1: "Спокойно", heat2: "Оживлённо", heat3: "Горячо", heat4: "Кипит", heatAria: "{n} из 10, {word}", heatLine: "Накал: {n} из 10, {word}", heatBefore: "{date} было {n}", heatWhy: "Что злит сильнее всего", heatParts: "Из чего сложилось", heatHistory: "Последние дни",
    heat_irritation: "Злых и неодобрительных реакций", heat_activity: "Реакций на 1000 просмотров", heat_focus: "Источников пишут о главном событии", heatUsual: "обычно {n}", heatNote: "Считаем по реакциям читателей наших источников в Telegram: {reactions}. Это не опрос и не всё общество. Обычный день — 5–6, а 1 и 10 — дни исключительные.",
    pollTitle: "Голосование дня", pollPast: "Прошлые голосования", pollVote: "Проголосовать в Telegram", pollVotes: "голосов: {n}", pollStart: "Голосование только началось.", pollYes: "Согласны", pollNo: "Не согласны", pollUnsure: "Затруднились ответить", pollReaders: "Читатели {brand}", pollNote: "Голоса считает Telegram. Голосуют те, кто пришёл в наш канал, поэтому это не опрос общества.",
    navResonance: "Резонанс", resTitle: "Резонанс", resLead: "За или против? Мнения, о которых спорят", resIntro: "Здесь не новости, а слова людей, в том числе непопулярные. Ответьте, за вы или против, и увидите, как отозвались читатели разных каналов.",
    resFeatured: "Мнение, о котором спорят", resMore: "Все мнения: {count}", resAsk: "За или против?", resFor: "За", resAgainst: "Против", resShow: "Показать без ответа", resFew: "Оценок пока мало: сравнить не с чем. Поделитесь и спросите других.",
    resKindAgainst: "Против течения", resHintAgainst: "Читатели в основном против этих слов.", resKindSplit: "Мнения разделились", resHintSplit: "Реакций за и против почти поровну, или читатели разных каналов отозвались по-разному.", resKindSaid: "Что ещё сказали", resHintSaid: "Заметные слова, спор о которых ещё впереди.",
    resMostly: "Вы {side}, как {n}% отозвавшихся читателей. Вы с большинством.", resRarely: "Вы {side}, как только {n}% отозвавшихся читателей. Вы в меньшинстве.", resAlone: "Вы {side}.", resTally: "Ваших ответов: {all}. С большинством — {with}, против большинства — {without}.",
    resAlso: "Об этом же высказались: {count}", resOnFacebook: "в Facebook, пересказ {name}", resShareFor: "Я за: {quote} — {who}. А вы?", resShareAgainst: "Я против: {quote} — {who}. А вы?", resRulesTitle: "Как мы отбираем", resEmpty: "Сегодня мнений пока нет.",
    archiveTitle: "Архив", archiveIntro: "Главные сюжеты каждого дня. Итоги фиксируются на следующее утро и больше не меняются.",
    voicesTitle: "Голоса", voicesIntro: "Кто чаще всех представляет сюжеты первой страницы. Каждый квадрат — один день.", period7: "7 дней", period30: "30 дней", daysOf: "{n} из {m} дн.", colDays: "Дней", colBest: "Лучшее место", colPosts: "Сюжетов", colFirst: "Был первым", gathering: "Пока накоплено дней: {n}. Чем больше дней, тем точнее картина.",
    sourcesTitle: "Источники", sourcesIntro: "Кого мы читаем. Один издатель — один голос, сколько бы площадок у него ни было. Взгляды значения не имеют: важно, что источник себя называет.",
    sourcesState: "При последнем сборе ответили {ok} аккаунтов из {total}.", sourcesPosts: "{count} за сутки", followers: "Подписчики", confirmedBy: "Аккаунты подтверждены сайтом {site}", notConnected: "Ждёт подключения", notAnswered: "В последний раз не ответил", itsPosts: "Его посты в ленте",
    suggestTitle: "Предложить источник", suggestText: "Знаете канал или сайт, которого здесь не хватает? Пришлите ссылку и напишите, кто его ведёт.", suggestButton: "Написать боту", writeUs: "Написать нам", reportError: "Сообщить об ошибке", reportRemove: "Попросить убрать", resSuggestTitle: "Чьих слов здесь не хватает?", resSuggestText: "Слышали мнение, о котором стоит поспорить, пусть даже неприятное? Пришлите ссылку на открытый пост.", resSuggestButton: "Предложить мнение",
    tgTitle: "Голосуйте в Telegram", tgText: "Каждый день — одно мнение, о котором спорят. Вы согласны?", tgButton: "Подписаться", supportTitle: "Поддержать проект", supportText: "Лента бесплатна и открыта для всех.", supportButton: "Поддержать",
    adLabel: "Реклама", sponsorLabel: "Партнёр дня",
    empty: "Выпусков пока нет. Они появятся после первого сбора.", notFound: "Страница не найдена", notFoundText: "Возможно, ссылка устарела.", backHome: "Вернуться к ленте", opening: "Открываем пост…",
    footerAbout: "{brand} — независимый проект. Посты принадлежат их авторам: мы показываем начало и ссылку на оригинал.",
    aboutTitle: "Как устроен {brand}", privacyTitle: "Конфиденциальность",
  },
  en: {
    tagline: "What the Armenian internet is talking about",
    skip: "Skip to content", navToday: "Feed", navArchive: "Archive", navSources: "Sources", navVoices: "Voices", navAbout: "About",
    themeToggle: "Switch appearance", textSize: "Text size", langSwitch: "Language", close: "Close", privacy: "Privacy", langPrompt: "Read in English",
    live: "The last 24 hours", updated: "updated at {time}", dayTitle: "The day in full", prevDay: "Previous day", nextDay: "Next day", toLive: "Last 24 hours",
    focusLive: "Being discussed now", focusDay: "Discussed that day",
    yesterday: "yesterday", place: "No. {n}", echoLabel: "{count}, from {from} to {to}; first: {name}", first: "first", storyPage: "Story page", allPosts: "All {count}",
    readFull: "Read in full", openOn: "Open on {platform}", videoOn: "Watch on {platform}", openSite: "Read on the site", photoBy: "Photo: {name}", embedPost: "Show the post here", embedVideo: "Watch here", translate: "Translate", translateHint: "Open the text in Google Translate", article: "Article on the source's site",
    views: "Views", reactions: "Reactions", likes: "Likes", reposts: "Reposts", replies: "Comments",
    lift: "×{n} the usual", liftHint: "How many times more views than this source usually gets",
    anonymous: "no named author", anonymousHint: "The channel description names no author, newsroom or site. Such a channel does not add to a story's echo.",
    split: "Audiences disagreed", splitHint: "Share of approving or disapproving reactions in two large audiences", share: "Share", shareEdition: "Share",
    topAuthors: "Authors of the day", authorsHint: "Reactions under all of a source's posts", firstTitle: "First to report", firstHint: "Stories a source reported first, among those picked up by at least three",
    sharePostTitle: "Share this story", shareDayTitle: "Share the feed", shareLink: "Link", copyShort: "Copy", copied: "Link copied",
    copyError: "Could not copy. Select the link and copy it manually.", saveCard: "Save image", shareMore: "More apps", shareError: "Could not open other apps. Choose a network or copy the link.", sharePreview: "Card preview",
    shareDay: "What the Armenian internet talked about on {date}", shareLive: "What the Armenian internet is talking about now",
    markNew: "New in the feed", markNewHint: "Entered the top 25 in one of the latest updates", markUp: "+{count} in 2 hours", markUpHint: "How many new sources have written in the last two hours", oneSource: "One source so far", risingTitle: "Picking up now",
    echoTitle: "How the news travelled", echoIntro: "{count} reported this. First: {name}, {time}.", echoSingle: "So far only this source has written about it.",
    audienceTitle: "How audiences reacted", audienceHint: "One story, different audiences. These are reactions under each source's posts, not a poll.",
    allTitle: "Every post about this", scoreLine: "No. {n} · score {score} of 100", wholeDay: "The whole day", howCounted: "How we count",
    heatNow: "The heat now", heatDay: "The heat of the day", heat0: "Quiet", heat1: "Calm", heat2: "Lively", heat3: "Heated", heat4: "Boiling", heatAria: "{n} out of 10, {word}", heatLine: "Heat: {n} out of 10, {word}", heatBefore: "{date}: {n}", heatWhy: "What angers people most", heatParts: "What it is made of", heatHistory: "Recent days",
    heat_irritation: "Angry and disapproving reactions", heat_activity: "Reactions per 1,000 views", heat_focus: "Sources writing about the main event", heatUsual: "usually {n}", heatNote: "Counted from the reactions of our sources' readers on Telegram: {reactions}. It is not a poll and not the whole of society. An ordinary day is 5–6; 1 and 10 are exceptional.",
    pollTitle: "Vote of the day", pollPast: "Earlier votes", pollVote: "Vote on Telegram", pollVotes: "votes: {n}", pollStart: "The vote has just begun.", pollYes: "Agree", pollNo: "Disagree", pollUnsure: "Not sure", pollReaders: "{brand} readers", pollNote: "Telegram counts the votes. Those who came to our channel take part, so it is not a poll of society.",
    navResonance: "Resonance", resTitle: "Resonance", resLead: "For or against? The opinions people argue about", resIntro: "Not news, but people's words, unpopular ones included. Say whether you are for or against and see how readers of different channels reacted.",
    resFeatured: "The opinion people argue about", resMore: "All opinions: {count}", resAsk: "For or against?", resFor: "For", resAgainst: "Against", resShow: "Show without answering", resFew: "Too few ratings so far to compare. Share it and ask others.",
    resKindAgainst: "Against the current", resHintAgainst: "Readers are mostly against these words.", resKindSplit: "Opinion is divided", resHintSplit: "Reactions for and against are close to equal, or audiences of different channels reacted differently.", resKindSaid: "What else was said", resHintSaid: "Prominent words whose argument is still ahead.",
    resMostly: "You are {side}, like {n}% of the readers who reacted. You are with the majority.", resRarely: "You are {side}, like only {n}% of the readers who reacted. You are in the minority.", resAlone: "You are {side}.", resTally: "Your answers: {all}. With the majority: {with}, against it: {without}.",
    resAlso: "Others on the same subject: {count}", resOnFacebook: "on Facebook, via {name}", resShareFor: "I am for: {quote} — {who}. And you?", resShareAgainst: "I am against: {quote} — {who}. And you?", resRulesTitle: "How we choose", resEmpty: "No opinions yet today.",
    archiveTitle: "Archive", archiveIntro: "The main stories of every day. Results are fixed the next morning and do not change afterwards.",
    voicesTitle: "Voices", voicesIntro: "Who most often represents front-page stories. Each square is one day.", period7: "7 days", period30: "30 days", daysOf: "{n} of {m} days", colDays: "Days", colBest: "Best place", colPosts: "Stories", colFirst: "Was first", gathering: "Days collected so far: {n}. The picture gets sharper as more days are added.",
    sourcesTitle: "Sources", sourcesIntro: "Who we read. One publisher is one voice, however many platforms it uses. Viewpoint does not matter; what matters is that the source names itself.",
    sourcesState: "At the last collection {ok} of {total} accounts answered.", sourcesPosts: "{count} in 24 hours", followers: "Followers", confirmedBy: "Accounts confirmed by {site}", notConnected: "Waiting to be connected", notAnswered: "Did not answer last time", itsPosts: "Its posts in the feed",
    suggestTitle: "Suggest a source", suggestText: "Know a channel or website that is missing here? Send the link and tell us who runs it.", suggestButton: "Write to the bot", writeUs: "Write to us", reportError: "Report a mistake", reportRemove: "Ask to remove", resSuggestTitle: "Whose words are missing here?", resSuggestText: "Heard an opinion worth arguing about, even an uncomfortable one? Send the link to a public post.", resSuggestButton: "Suggest an opinion",
    tgTitle: "Vote on Telegram", tgText: "Every day: one opinion people argue about. Do you agree?", tgButton: "Subscribe", supportTitle: "Support the project", supportText: "The feed is free and open to everyone.", supportButton: "Support",
    adLabel: "Advertisement", sponsorLabel: "Partner of the day",
    empty: "No editions yet. They appear after the first collection.", notFound: "Page not found", notFoundText: "The link may be out of date.", backHome: "Back to the feed", opening: "Opening the post…",
    footerAbout: "{brand} is an independent project. Posts belong to their authors: we show the opening and link to the original.",
    aboutTitle: "How {brand} works", privacyTitle: "Privacy",
  },
};

/** Тексты ленты, нужные и в браузере. */
export const FEED_TEXT = {
  hy: {
    all: "Բոլորը", topics: "Բաժիններ", politics: "Քաղաքականություն", world: "Աշխարհ", incidents: "Պատահարներ", society: "Հասարակություն", economy: "Տնտեսություն", technology: "Տեխնոլոգիաներ", culture: "Մշակույթ", sport: "Սպորտ", environment: "Եղանակ և բնություն", other: "Այլ",
    platforms: "Հարթակներ", web: "Կայքեր", fewOwn: "Հայերեն տեքստ ունի այս {total} թեմայից {own}-ը։ Մնացածը կարելի է թարգմանել։", onlyOwn: "Միայն հայերեն", filters: "Որոնում և զտիչներ", postLanguage: "Գրառումների լեզուն", allLanguages: "Բոլոր լեզուները", search: "Որոնել հոսքում", searchHint: "Տեքստ կամ աղբյուր", sort: "Հերթականությունը", popular: "Գլխավորը՝ սկզբում", latest: "Նորերը՝ սկզբում",
    reset: "Մաքրել", more: "Ցույց տալ ևս", results: "{shown}՝ {total} թեմայից", empty: "Այս զտիչներով թեմաներ չկան", emptyHint: "Ընտրեք այլ բաժին կամ մաքրեք զտիչները։", failed: "Չհաջողվեց բեռնել հոսքը։", retry: "Կրկին փորձել", loading: "Բեռնվում է…", partial: "Աղբյուրների մի մասը չի պատասխանել. հոսքը կարող է թերի լինել։", ago: "թարմացվել է {time}", stale: "Հոսքը վաղուց չի թարմացվել։ Նոր գրառումներն այստեղ դեռ չկան։", newer: "Հոսքը թարմացվել է", showNewer: "Ցույց տալ", shareSelection: "Կիսվել ընտրանիով", onlySource: "Միայն՝ {name}", onlyName: "Թեմաներ՝ {name}",
  },
  ru: {
    all: "Всё", topics: "Темы", politics: "Политика", world: "Мир", incidents: "Происшествия", society: "Общество", economy: "Экономика", technology: "Технологии", culture: "Культура", sport: "Спорт", environment: "Погода и природа", other: "Другое",
    platforms: "Площадки", web: "Сайты", fewOwn: "Текст на русском есть у {own} из этих {total} сюжетов. Остальные можно перевести.", onlyOwn: "Только на русском", filters: "Поиск и фильтры", postLanguage: "Язык постов", allLanguages: "Все языки", search: "Поиск в ленте", searchHint: "Текст или источник", sort: "Порядок", popular: "Сначала главное", latest: "Сначала новое",
    reset: "Сбросить", more: "Показать ещё", results: "{shown} из {total} сюжетов", empty: "По этим фильтрам сюжетов нет", emptyHint: "Выберите другую тему или сбросьте фильтры.", failed: "Не удалось загрузить ленту.", retry: "Повторить", loading: "Загружаем…", partial: "Часть источников не ответила — лента может быть неполной.", ago: "обновлено {time}", stale: "Лента давно не обновлялась. Новых постов здесь пока нет.", newer: "Лента обновилась", showNewer: "Показать", shareSelection: "Поделиться подборкой", onlySource: "Только: {name}", onlyName: "Сюжеты: {name}",
  },
  en: {
    all: "All", topics: "Topics", politics: "Politics", world: "World", incidents: "Incidents", society: "Society", economy: "Economy", technology: "Technology", culture: "Culture", sport: "Sport", environment: "Weather and nature", other: "Other",
    platforms: "Platforms", web: "Websites", fewOwn: "{own} of these {total} stories have an English text. The rest can be translated.", onlyOwn: "Only in English", filters: "Search and filters", postLanguage: "Post language", allLanguages: "All languages", search: "Search the feed", searchHint: "Text or source", sort: "Order", popular: "Main stories first", latest: "Newest first",
    reset: "Reset", more: "Show more", results: "{shown} of {total} stories", empty: "No stories match these filters", emptyHint: "Try another topic or reset the filters.", failed: "Could not load the feed.", retry: "Try again", loading: "Loading…", partial: "Some sources did not answer, so the feed may be incomplete.", ago: "updated {time}", stale: "The feed has not been updated for a while. The latest posts are not here yet.", newer: "The feed has been updated", showNewer: "Show", shareSelection: "Share this selection", onlySource: "Only: {name}", onlyName: "Stories: {name}",
  },
};

export const GROUP_TEXT = {
  hy: { gov: "Պետական մարմիններ", politics: "Կուսակցություններ և շարժումներ", media: "Լրատվամիջոցներ", author: "Հեղինակներ", anonymous: "Խոշոր ալիքներ՝ առանց նշված հեղինակի", region: "Մարզեր և քաղաքներ", economy: "Տնտեսություն", culture: "Մշակույթ և հասարակություն", sport: "Սպորտ", diaspora: "Սփյուռք", intl: "Միջազգային" },
  ru: { gov: "Государство", politics: "Партии и движения", media: "СМИ", author: "Авторы", anonymous: "Крупные каналы без указанного автора", region: "Регионы и города", economy: "Экономика", culture: "Культура и общество", sport: "Спорт", diaspora: "Диаспора", intl: "Международные" },
  en: { gov: "State bodies", politics: "Parties and movements", media: "News media", author: "Individual authors", anonymous: "Large channels with no named author", region: "Regions and cities", economy: "Economy", culture: "Culture and society", sport: "Sport", diaspora: "Diaspora", intl: "International" },
};

export const SOURCE_RULES = {
  hy: ["Վերցնում ենք խմբագրություններ, գերատեսչություններ, կուսակցություններ և հեղինակներ, որոնք իրենց ներկայացնում են։", "Առանց նշված հեղինակի ալիքը մտնում է ցանկ միայն 20 հազար և ավելի հետևորդի դեպքում։ Այն ունի նշում և չի ուժեղացնում արձագանքը, որպեսզի անանուն ալիքների ցանցը չկարողանա ինքնուրույն վեր բարձրացնել թեման։", "Չենք վերցնում խաղադրույքներ, ծովահենային տեսանյութեր, խանութներ և մասնավոր օրագրեր։"],
  ru: ["Берём редакции, ведомства, партии и авторов, которые себя называют.", "Канал без указанного автора попадает в список, только если у него от 20 тысяч подписчиков. Он помечен и не усиливает эхо, чтобы сеть безымянных каналов не могла сама поднять тему.", "Не берём ставки и казино, пиратское видео, магазины и частные дневники."],
  en: ["We take newsrooms, institutions, parties and authors who name themselves.", "A channel with no named author is listed only if it has 20,000 followers or more. It is labelled and does not add to the echo, so a network of unnamed channels cannot push a story up by itself.", "We do not take betting and casinos, pirated video, shops or private diaries."],
};

export const RES_RULES = {
  hy: ["Ցույց տալը համաձայնել չէ։ Յուրաքանչյուր խոսք ունի հեղինակ, աղբյուր և բնօրինակի հղում։", "Տեղը որոշում է մեկ բանաձև բոլորի համար՝ 40%-ը տեսանելիությունն է, 40%-ը ընթերցողների անհամաձայնությունը, 20%-ը՝ քանի հոգի է խոսել նույնի մասին։ Կուսակցությունն ու հայացքները հաշվի չեն առնվում։", "Մեկ մարդուց՝ մեկ կարծիք, մեկ աղբյուրից՝ առավելագույնը վեց։ Անանուն ալիքները չեն մասնակցում։", "Բռնության կոչեր և մարդկանց արժանապատվությունը նսեմացնող խոսքեր չենք ցույց տալիս։", "Ռեակցիաները հարցում չեն. դրանք տվյալ ալիքի ընթերցողներինն են և կարող են վերաբերել խոսքին, մարդուն կամ իրադարձությանը։ Ձեր պատասխանը պահվում է միայն ձեր դիտարկիչում։"],
  ru: ["Показать — не значит согласиться. У каждого высказывания есть автор, источник и ссылка на оригинал.", "Место определяет одна формула для всех: 40% — заметность, 40% — несогласие читателей, 20% — сколько людей высказались о том же. Партия и взгляды не учитываются.", "От одного человека — одно мнение, от одного источника — не больше шести. Безымянные каналы не участвуют.", "Призывы к насилию и слова, унижающие человеческое достоинство, не показываем.", "Реакции — не опрос: это читатели конкретного канала, и 👎 может относиться к словам, к человеку или к самому событию. Ваш ответ хранится только в вашем браузере."],
  en: ["Showing is not agreeing. Every statement has an author, a source and a link to the original.", "One formula decides the place for everyone: 40% is prominence, 40% is readers' disagreement, 20% is how many people spoke about the same thing. Party and views do not count.", "One opinion per person and at most six per source. Unnamed channels do not take part.", "Calls for violence and words that deny people their dignity are not shown.", "Reactions are not a poll: they come from one channel's readers, and a 👎 may be about the words, the person or the event itself. Your answer is stored only in your browser."],
};

export function t(lang, key, vars = {}) {
  let s = S[lang]?.[key] ?? S.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
export const allTexts = (lang) => ({ ...S[lang] });
/** Тексты карточки для браузера: остальное на странице уже готово. */
export const cardTexts = (lang) => Object.fromEntries(["yesterday", "place", "echoLabel", "first", "storyPage", "allPosts", "readFull", "openOn", "videoOn", "openSite", "photoBy", "close", "translate", "translateHint", "article", "views", "reactions", "likes", "reposts", "replies", "lift", "liftHint", "anonymous", "anonymousHint", "split", "splitHint", "share", "markNew", "markNewHint", "markUp", "markUpHint", "oneSource"].map((key) => [key, S[lang][key]]));

// ── Длинные тексты ──────────────────────────────────────────────────────────
// Список разделов [заголовок, абзац]. Подстановки: {brand}, {bot} — ссылка на бота, {cap}, {focusCap}, {page}.
export const ABOUT = {
  hy: {
    lead: "{brand}-ը ցույց է տալիս, թե ինչի մասին է խոսում հայկական համացանցը. հավաքում է հրապարակային գրառումներ, միավորում նույն իրադարձության մասին հաղորդումները և ցույց տալիս, թե որքան հեռու է հասել արձագանքը։ Անվճար է և առանց գրանցման։",
    sections: [
      ["Ինչ է արձագանքը", "Նույն իրադարձության մասին գրում են տասնյակ աղբյուրներ։ Մենք նրանց գրառումները հավաքում ենք մեկ թեմայի մեջ, նույնիսկ եթե դրանք տարբեր լեզուներով են։ Թեմայի տակի գիծը ժամանակն է. յուրաքանչյուր կետ այն պահն է, երբ լուրը հաղորդել է հերթական աղբյուրը, առաջինը նշված է օղակով։ Նույն խմբագրության Telegram ալիքը, YouTube-ը և կայքը մեկ ձայն են։"],
      ["Ինչպես է որոշվում տեղը", "Թեմայի միավորը 0-ից 100 է։ 70%-ը ամենատեսանելի գրառման տեսանելիությունն է՝ նրա տեղը նույն հարթակի բոլոր գրառումների մեջ ըստ դիտումների, ըստ ռեակցիաների և ըստ այն բանի, թե քանի անգամ է այն գերազանցել իր աղբյուրի սովորական մակարդակը։ 30%-ը արձագանքն է՝ քանի այլ անկախ աղբյուր է պատմել նույնի մասին։ Տարբեր հարթակների գրառումներն իրար հետ ուղղակի չեն համեմատվում։ Կայքերի հոդվածների դիտումներն ու ռեակցիաները չեն երևում, ուստի դրանք թեմային միայն արձագանք են ավելացնում։"],
      ["Առաջին էջի կանոնները", "Յուրաքանչյուր {page} թեմայի մեջ մեկ աղբյուրից առավելագույնը {cap} թեմա է, նույն անվան շուրջ՝ առավելագույնը {focusCap}։ Մնացածը գալիս են հետո։ Եթե թեմայի մասին գրում են միայն առանց նշված հեղինակի ալիքներ, այն կորցնում է միավորի հինգերորդ մասը։ Ալիքների գովազդային գրառումները չեն մասնակցում։ Կայքի գովազդը նշված է և տեղերի վրա չի ազդում։"],
      ["Ով է ներկայացնում թեման", "Այն գրառումը, որն ամենամոտն է իրադարձության էությանը և միաժամանակ տեսանելի է։ Եթե իրադարձության մասին գրել են ձեր լեզվով, կտեսնեք հենց այդ գրառումը, մյուսները՝ աղբյուրների ցանկում։ Եթե ձեր լեզվով ոչ ոք չի գրել, տեքստի տակ կա «Թարգմանել» կոճակը։"],
      ["Ընթերցողների ռեակցիաները", "Ցույց ենք տալիս գրառումների տակի ռեակցիաներն այնպես, ինչպես դրանք երևում են Telegram-ում։ Սա տվյալ ալիքի ընթերցողների պատասխանն է, ոչ թե հարցում կամ հասարակության կարծիք. յուրաքանչյուր ալիք ունի իր լսարանը։"],
      ["Ռեզոնանս և լարվածություն", "«Ռեզոնանս» բաժնում ոչ թե լուրեր են, այլ մարդկանց խոսքեր՝ անունով և աղբյուրով, այդ թվում՝ ոչ հանրաճանաչ։ Տեղը որոշում են տեսանելիությունը (40%), ընթերցողների անհամաձայնությունը (40%) և այն, թե քանի հոգի է խոսել նույնի մասին (20%)։ Լարվածության սանդղակը 1-ից 10 է. այն կազմված է զայրացած և չհավանող ռեակցիաների բաժնից (40%), ռեակցիաների ակտիվությունից (35%) և նրանից, թե աղբյուրների որ մասն է գրում մեկ գլխավոր իրադարձության մասին (25%)։ Սովորական օրը 5–6 է։"],
      ["Նշանները հոսքում", "«Նոր է հոսքում»՝ թեման առաջին {page}-ի մեջ է մտել վերջին թարմացումներից մեկով։ «+6 աղբյուր 2 ժամում»՝ վերջին երկու ժամում այդքան նոր աղբյուր է գրել իրադարձության մասին. առանց նշված հեղինակի ալիքները չենք հաշվում։ «Առայժմ մեկ աղբյուր»՝ իրադարձության մասին այլ հաղորդումներ չենք գտել։ «Հիմա տարածվում է» բաժնում այն թեմաներն են, որոնց մասին ամենից արագ են սկսում գրել, նույնիսկ եթե ռեակցիաները դեռ քիչ են։"],
      ["Բաժիններ", "Բաժինները որոշվում են երեք լեզվի բառարանով. նշումը միշտ կարելի է բացատրել տեքստի որևէ բառով։ Արհեստական բանականություն չի օգտագործվում։ Սխալներ հնարավոր են. գրեք մեզ։"],
      ["Երբ է թարմացվում", "Հոսքը թարմացվում է շուրջօրյա. ցերեկը՝ կես ժամը մեկ, երեկոյան՝ ամեն ժամ, գիշերը՝ երկու ժամը մեկ, Երևանի ժամանակով։ Այնտեղ թարմ թեմաներն առավելություն ունեն. հների միավորն աստիճանաբար նվազում է, բայց ոչ ավելի, քան մեկ քառորդով։ Օրվա ամփոփումը ֆիքսվում է հաջորդ առավոտյան, և այնտեղ թեմայի վաղեմությունը հաշվի չի առնվում։"],
      ["Ուղղումներ և հեռացում", "Եթե հեղինակն եք և չեք ցանկանում, որ ձեր գրառումը կամ ալիքն այստեղ լինի, գրեք մեր Telegram-ի բոտին՝ {bot}։ Կպատասխանենք մեկ օրվա ընթացքում։ Յուրաքանչյուր գրառման էջի ներքևում կա «Խնդրել հեռացնել» հղումը։"],
    ],
    example: "Օրինակ՝ «{title}». ամենատեսանելի գրառումը՝ {base}, արձագանքը՝ {echo} (ևս {count}), ընդամենը՝ 0,7 × {base} + 0,3 × {echo} = {score}։",
  },
  ru: {
    lead: "{brand} показывает, о чём говорит армянский интернет: собирает публичные посты, объединяет сообщения об одном событии и показывает, как далеко оно отозвалось. Бесплатно и без регистрации.",
    sections: [
      ["Что такое эхо", "Об одном событии пишут десятки источников. Мы собираем их посты в один сюжет, даже если они на разных языках. Линия под сюжетом — время: каждая точка — момент, когда новость сообщил очередной источник, первая отмечена кольцом. Telegram-канал, YouTube и сайт одной редакции — один голос."],
      ["Как определяется место", "Балл сюжета — от 0 до 100. 70% — заметность самого заметного поста: его место среди всех постов той же площадки по просмотрам, по реакциям и по тому, во сколько раз он обогнал обычный уровень своего источника. 30% — эхо: сколько других независимых источников рассказали о том же. Посты разных площадок напрямую не сравниваются. У статей с сайтов просмотры и реакции не видны, поэтому они добавляют сюжету только эхо."],
      ["Правила первой страницы", "На каждые {page} сюжетов — не больше {cap} от одного источника и не больше {focusCap} вокруг одного имени. Остальные идут следом. Сюжет, о котором пишут только каналы без указанного автора, теряет пятую часть балла. Рекламные посты каналов не участвуют. Реклама на самом сайте помечена и на места не влияет."],
      ["Кто представляет сюжет", "Пост, который ближе всего к сути события и при этом заметен. Если о событии писали на вашем языке, вы увидите пост на нём; остальные — в списке источников. Если на вашем языке никто не написал, под текстом есть кнопка «Перевести»."],
      ["Реакции читателей", "Мы показываем реакции под постами так, как их видно в Telegram. Это отклик читателей конкретного канала, а не опрос и не мнение общества: у каждого канала своя аудитория."],
      ["Резонанс и накал", "В «Резонансе» не новости, а слова людей с именем и источником, в том числе непопулярные. Место определяют заметность (40%), несогласие читателей (40%) и то, сколько людей высказались о том же (20%). Шкала накала — от 1 до 10: она складывается из доли злых и неодобрительных реакций (40%), активности реакций (35%) и доли источников, которые пишут об одном главном событии (25%). Обычный день — 5–6."],
      ["Пометки в ленте", "«Новое в ленте» — сюжет вошёл в первые {page} с одним из последних обновлений. «+6 источников за 2 часа» — столько новых источников написали о событии за последние два часа; каналы без указанного автора не считаем. «Пока один источник» — других сообщений о событии мы не нашли. В блоке «Набирает сейчас» — сюжеты, о которых начинают писать быстрее всего, даже если реакций под ними ещё мало."],
      ["Темы", "Темы определяются по словарю на трёх языках: метку всегда можно объяснить словом из текста. Искусственный интеллект не используется. Ошибки возможны — напишите нам."],
      ["Когда обновляется", "Лента — круглые сутки: днём каждые полчаса, вечером раз в час, ночью раз в два часа, по Еревану. Свежие сюжеты в ней важнее: балл стареющих плавно снижается, но не больше чем на четверть. Итоги дня фиксируются на следующее утро, и возраст сюжета в них не учитывается."],
      ["Исправления и удаление", "Если вы автор и не хотите, чтобы ваш пост или канал был здесь, напишите нашему боту в Telegram: {bot}. Ответим в течение суток. Внизу страницы каждого поста есть ссылка «Попросить убрать»."],
    ],
    example: "Пример: «{title}». Самый заметный пост — {base}, эхо — {echo} (ещё {count}), итог: 0,7 × {base} + 0,3 × {echo} = {score}.",
  },
  en: {
    lead: "{brand} shows what the Armenian internet is talking about: it collects public posts, joins reports of the same event and shows how far the news echoed. Free, with no sign-up.",
    sections: [
      ["What the echo is", "Dozens of sources write about the same event. We gather their posts into one story, even when they are in different languages. The line under a story is time: each dot is the moment another source reported the news, and the first is ringed. A newsroom's Telegram channel, its YouTube and its website count as one voice."],
      ["How the place is decided", "A story's score runs from 0 to 100. 70% is the prominence of its most prominent post: where it stands among all posts on the same platform by views, by reactions and by how far it beat its source's usual level. 30% is the echo: how many other independent sources reported the same thing. Posts from different platforms are never compared directly. Websites do not show views or reactions, so their articles add only to a story's echo."],
      ["Front-page rules", "Every {page} stories include at most {cap} from one source and at most {focusCap} around one name. The rest follow on. A story covered only by channels with no named author loses a fifth of its score. Channels' advertising posts are excluded. Advertising on this site is labelled and does not affect places."],
      ["Who represents a story", "The post closest to the heart of the event that is also prominent. If the event was covered in your language, you see that post; the others are in the list of sources. If nobody wrote in your language, there is a Translate button under the text."],
      ["Readers' reactions", "We show reactions under posts as they appear on Telegram. They are the response of one channel's readers, not a poll or public opinion: every channel has its own audience."],
      ["Resonance and heat", "“Resonance” holds not news but people's words, named and sourced, unpopular ones included. Their place depends on prominence (40%), readers' disagreement (40%) and how many people spoke about the same thing (20%). The heat scale runs from 1 to 10: the share of angry and disapproving reactions (40%), how actively people react (35%) and the share of sources writing about one main event (25%). An ordinary day is 5–6."],
      ["Marks in the feed", "“New in the feed” means the story entered the top {page} in one of the latest updates. “+6 sources in 2 hours” counts new sources that wrote about the event in the last two hours; channels with no named author are not counted. “One source so far” means we have found no other reports. “Picking up now” lists the stories that sources are joining fastest, even if there are few reactions yet."],
      ["Topics", "Topics come from a dictionary in three languages, so every label can be explained by a word in the text. No artificial intelligence is used. Mistakes happen; write to us."],
      ["When it updates", "The feed updates around the clock: every half hour by day, hourly in the evening and every two hours at night, Yerevan time. Fresh stories have an edge there: an older story's score slides down gradually, by a quarter at most. The day's results are fixed the next morning, and age does not count in them."],
      ["Corrections and removal", "If you are the author and do not want your post or channel here, write to our Telegram bot, {bot}. We will answer within a day. Every post page has an “Ask to remove” link at the bottom."],
    ],
    example: "Example: “{title}”. Most prominent post {base}, echo {echo} ({count} more), total: 0.7 × {base} + 0.3 × {echo} = {score}.",
  },
};

export const PRIVACY = {
  hy: {
    base: "Կայքը չի պահանջում գրանցում և անձնական տվյալներ չի հավաքում։ Տեքստի չափը, ձևավորումը և լեզվի ընտրությունը պահվում են միայն ձեր դիտարկիչում։",
    analytics: "Այցելությունները հաշվում ենք Cloudflare Web Analytics-ով՝ առանց cookie-ների և առանց առանձին այցելուներին հետևելու։",
    ads: "Գովազդը ցուցադրում է Google AdSense-ը, որը կարող է օգտագործել cookie-ներ։ ԵՄ-ից և Միացյալ Թագավորությունից այցելուներից համաձայնություն է խնդրվում առանձին պատուհանում։",
    embeds: "Պատկերները բեռնվում են Telegram-ի, YouTube-ի, լրատվական կայքերի և այն հարթակների սերվերներից, որտեղ հրապարակված է գրառումը։ Այդ սերվերները տեսնում են ձեր IP հասցեն, ինչպես սովորական դիտման ժամանակ։ Տեսանյութը և ամբողջական գրառումը բեռնվում են YouTube-ից կամ Telegram-ից միայն այն ժամանակ, երբ դուք բացում եք դրանք։ «Թարգմանել» կոճակը բացում է Google Թարգմանիչը և փոխանցում նրան գրառման տեքստը։",
    bot: "Եթե գրում եք մեր Telegram-ի բոտին՝ {bot}, խմբագիրը տեսնում է ձեր հաղորդագրությունը, անունը և օգտանունը։ Դրանք մնում են խմբագրի և բոտի նամակագրության մեջ և պետք են միայն ձեզ պատասխանելու համար։ Կայքում չենք հրապարակում։ Բոտն աշխատում է Cloudflare-ի սերվերներում, բայց այնտեղ հաղորդագրությունները չեն պահվում։ Եթե ինչ-որ մեկին արգելափակում ենք սպամի համար, պահում ենք միայն ծածկագիր, որով նրա անունը հնարավոր չէ իմանալ։",
  },
  ru: {
    base: "Сайт не требует регистрации и не собирает личные данные. Размер текста, оформление и выбор языка хранятся только в вашем браузере.",
    analytics: "Посещаемость считаем через Cloudflare Web Analytics — без cookies и без слежки за отдельными посетителями.",
    ads: "Рекламу показывает Google AdSense, который может использовать cookies. Посетителей из ЕС и Великобритании спрашивают согласие в отдельном окне.",
    embeds: "Изображения загружаются с серверов Telegram, YouTube, сайтов изданий и других площадок, где опубликован пост. Эти серверы видят ваш IP-адрес, как и при обычном просмотре. Видео и полный пост загружаются с YouTube или Telegram, только когда вы их открываете. Кнопка «Перевести» открывает Google Переводчик и передаёт ему текст поста.",
    bot: "Если вы пишете нашему боту в Telegram, {bot}, редактор видит ваше сообщение, имя и имя пользователя. Они остаются в переписке редактора с ботом и нужны только для ответа вам. На сайте мы их не публикуем. Бот работает на серверах Cloudflare, но сообщения там не хранятся. Если кого-то приходится заблокировать за спам, мы храним только код, по которому его имя не узнать.",
  },
  en: {
    base: "The site needs no account and collects no personal data. Text size, appearance and language choice are stored only in your browser.",
    analytics: "We count visits with Cloudflare Web Analytics, which uses no cookies and does not track individual visitors.",
    ads: "Ads are served by Google AdSense, which may use cookies. Visitors from the EU and UK are asked for consent in a separate prompt.",
    embeds: "Images load from the servers of Telegram, YouTube, news sites and other platforms where a post was published. Those servers see your IP address, as they do when you browse them directly. A video or a full post loads from YouTube or Telegram only when you open it. The Translate button opens Google Translate and passes it the text of the post.",
    bot: "If you write to our Telegram bot, {bot}, the editor sees your message, name and username. They stay in the editor's chat with the bot and are used only to answer you. We do not publish them on the site. The bot runs on Cloudflare servers, but messages are not stored there. If we have to block someone for spam, we keep only a code that does not reveal their name.",
  },
};
