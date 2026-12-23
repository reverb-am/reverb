// ─────────────────────────────────────────────────────────────────────────────
// ИСТОЧНИКИ — ядро проекта. Лента хороша ровно настолько, насколько хорош этот список.
//
// Одна строка — один издатель (редакция, ведомство, автор) со всеми его площадками.
// Все его аккаунты считаются ОДНИМ голосом: пост в Telegram и видео в YouTube той же
// редакции не превращаются в два независимых источника.
//
//   id        — короткое имя латиницей, больше нигде не повторяется
//   name      — как источник называет себя сам; ru, en — то же для читателей, которые не знают этого алфавита
//   group     — раздел: gov, politics, media, author, anonymous, region, economy, culture, sport, diaspora, intl
//   site      — официальный сайт, который сам ссылается на эти аккаунты (наше подтверждение подлинности)
//   telegram  — имя канала (или список), youtube — id вида UC…, facebook — имя страницы, x — имя аккаунта
//   rss       — лента статей сайта (или список лент на разных языках)
//   icon      — адрес значка, если у сайта он не находится сам (квадрат от 60 точек)
//   twins     — true, если номер статьи в адресе один для всех языков сайта: так мы точно знаем перевод
//   web       — сайт, который называет сам канал, но обратной ссылки с него мы не нашли (подлинность не подтверждает)
//   topic     — если источник пишет почти всегда об одном: sport, economy, culture, incidents…
//
// Telegram, YouTube и сайты читаются БЕЗ КЛЮЧЕЙ и бесплатно. Facebook, X и Threads включаются сами,
// как только появится соответствующий ключ (см. .env.example).
//
// ПРАВИЛА ОТБОРА (они же показаны на странице «Источники»):
//  1. Взгляды не важны: берём редакции, ведомства, партии и авторов, которые себя называют.
//  2. Канал без указанного автора, редакции или сайта попадает сюда, только если у него от 20 тысяч
//     подписчиков. У него пометка «автор не указан», и он НЕ усиливает «эхо» темы — так сеть
//     безымянных каналов не может сама поднять тему наверх.
//  3. Не берём: пиратское видео, казино и ставки, магазины, банки, частные дневники.
// ─────────────────────────────────────────────────────────────────────────────

export default {
  publishers: [
    // ── Государство ──────────────────────────────────────────────────────────
    { id: "pm", name: "Նիկոլ Փաշինյան", ru: "Никол Пашинян", en: "Nikol Pashinyan", group: "gov", site: "primeminister.am", youtube: "UCa70sIKSr0ru99kZyFurNgg", facebook: "nikol.pashinyan", x: "NikolPashinyan" },
    { id: "gov", name: "ՀՀ կառավարություն", ru: "Правительство Армении", en: "Government of Armenia", group: "gov", site: "gov.am", telegram: "arm_gov", youtube: "UCgJCL1nZT3GRM0qX7ve9vVQ", facebook: "armgovernment", x: "armgov" },
    { id: "parliament", name: "ՀՀ Ազգային ժողով", ru: "Национальное собрание Армении", en: "National Assembly of Armenia", group: "gov", site: "parliament.am", telegram: "parliament_armenia", youtube: "UCnbiSB0cBe9AngwbcdwWzng", facebook: "parliament.am" },
    { id: "mfa", name: "ՀՀ արտաքին գործերի նախարարություն", ru: "МИД Армении", en: "Foreign Ministry of Armenia", group: "gov", site: "mfa.am", telegram: "MFAITofArmenia", youtube: "UCy5qc_GKWj3BrP31XhlSx9w", facebook: "MFA.Armenia", x: "MFAofArmenia" },
    { id: "mod", name: "ՀՀ պաշտպանության նախարարություն", ru: "Минобороны Армении", en: "Defence Ministry of Armenia", group: "gov", site: "mil.am", telegram: "mil_armenia", youtube: "UCH5dvlXECL-WSLwWsXl4_eg", facebook: "ArmeniaMOD", x: "armeniamodteam" },
    { id: "police", name: "ՀՀ ոստիկանություն", ru: "Полиция Армении", en: "Police of Armenia", group: "gov", site: "police.am", telegram: "Policeofarmenia", youtube: "UCdi4uxpgppyDKrbggzJuohQ", topic: "incidents" },
    { id: "rescue", name: "ՀՀ փրկարար ծառայություն", ru: "Спасательная служба Армении", en: "Rescue Service of Armenia", group: "gov", telegram: "rescueam", topic: "incidents" },
    { id: "prosecutor", name: "ՀՀ գլխավոր դատախազություն", ru: "Генпрокуратура Армении", en: "Prosecutor General of Armenia", group: "gov", telegram: "genprocarm", topic: "incidents" },
    { id: "src", name: "ՀՀ պետական եկամուտների կոմիտե", ru: "Комитет госдоходов Армении", en: "State Revenue Committee of Armenia", group: "gov", telegram: "petekamutner_arm", topic: "economy" },
    { id: "mineconomy", name: "ՀՀ էկոնոմիկայի նախարարություն", ru: "Минэкономики Армении", en: "Economy Ministry of Armenia", group: "gov", telegram: "ministryofeconomyRA", topic: "economy" },
    { id: "hightech", name: "ՀՀ բարձր տեխնոլոգիաների նախարարություն", ru: "Министерство высоких технологий Армении", en: "High-Tech Ministry of Armenia", group: "gov", telegram: "HTI_Armenia", topic: "technology" },
    { id: "ecopatrol", name: "ՀՀ էկոպարեկային ծառայություն", ru: "Экопатруль Армении", en: "Eco-Patrol of Armenia", group: "gov", telegram: "ecopatrolservicearmenia", topic: "environment" },
    { id: "yerevan", name: "Երևանի քաղաքապետարան", ru: "Мэрия Еревана", en: "Yerevan Municipality", group: "gov", site: "yerevan.am", telegram: "yerevanmunicipality", youtube: "UC7aPC8OoAuDaS-D6F4cEkWA", facebook: "YerevanCityHall", topic: "society" },
    { id: "mirzoyan", name: "Ararat Mirzoyan", group: "gov", x: "AraratMirzoyan" },

    // ── Партии и движения ────────────────────────────────────────────────────
    { id: "hayastan", name: "«Հայաստան» դաշինք", ru: "Блок «Армения»", en: "Armenia Alliance", group: "politics", telegram: "hayastandashinq" },
    { id: "arf", name: "ՀՅԴ Հայաստան", ru: "АРФД Армении", en: "ARF Armenia", group: "politics", telegram: "arfarmenia" },
    { id: "srbazan", name: "Սրբազան պայքար", ru: "Священная борьба", en: "Sacred Struggle", group: "politics", telegram: "srbazan_payqar" },
    { id: "azatagrum", name: "Мика Бадалян · Azatagrum", en: "Mika Badalyan · Azatagrum", group: "politics", telegram: ["mikayelbad", "azatagrum"] },
    { id: "rpa", name: "ՀՀԿ", ru: "Республиканская партия Армении", en: "Republican Party of Armenia", group: "politics", site: "hhk.am", x: "rparmenia" },

    // ── СМИ ──────────────────────────────────────────────────────────────────
    { id: "azatutyun", name: "Ազատություն", ru: "Азатутюн", en: "Azatutyun", group: "media", site: "azatutyun.am", telegram: "azatutyuntv", youtube: "UCcQXtTeOtC67KKuPJFUqtPg", facebook: "azatutyun", x: "azatutyunradio", rss: "https://www.azatutyun.am/api/zkjprl-vomx-tpej_yq" },
    { id: "newsam", name: "NEWS.am", group: "media", site: "news.am", icon: "https://news.am/favicon/news/apple-touch-icon.png", rss: ["https://news.am/arm/rss/", "https://news.am/rus/rss/", "https://news.am/eng/rss/"], twins: true },
    { id: "publictv", name: "Հ1 Լուրեր", ru: "1Lurer · Общественное ТВ", en: "1Lurer · Public TV", group: "media", site: "1lurer.am", telegram: "LurerH1", youtube: ["UCqi9r70a6DuOrXnOra4VLQQ", "UCSnr4wFDHDZZMeeHQvaHpjA"], facebook: "lurer1tv" },
    { id: "civilnet", name: "CIVILNET", group: "media", site: "civilnet.am", telegram: "civilnetv", youtube: "UCxPJyX0oQWmqZ5akbuN5DTg", x: "CivilNetTV", rss: ["https://www.civilnet.am/hy/rss", "https://www.civilnet.am/ru/rss", "https://www.civilnet.am/en/rss"], twins: true },
    { id: "infocom", name: "Infocom", group: "media", site: "infocom.am", telegram: "infocomm", youtube: "UC5XszYyC_a09pXFoqlkRznQ", facebook: "infocomm", x: "infocom_am" },
    { id: "hetq", name: "Հետք", ru: "Hetq", en: "Hetq", group: "media", site: "hetq.am", telegram: ["hetqonline", "hetqinrussian"], youtube: "UCbtlA3A-Ka5Ip5vo6NJ0RKA", facebook: "hetqonline", x: "Hetq_Trace", rss: ["https://hetq.am/hy/rss", "https://hetq.am/ru/rss", "https://hetq.am/en/rss"], twins: true },
    { id: "aravot", name: "Առավոտ", ru: "Аравот", en: "Aravot", group: "media", site: "aravot.am", telegram: ["aravot", "aravotru", "aravoten"], youtube: "UCtC-B-TWyAKx5pecVIXm2IA", facebook: "aravot.am", x: "aravotdaily", rss: "https://en.aravot.am/feed/" },
    { id: "factor", name: "Factor TV", group: "media", site: "factor.am", telegram: "factoram", youtube: "UCkI5KAJDh9S-BQFc6QzSUiA", facebook: "factor.am", x: "factorarmenia" },
    { id: "radar", name: "Radar Armenia", group: "media", site: "radararmenia.am", telegram: "RadarARM", youtube: "UCgQu9UiR9OY31UezxkPH59g", facebook: "RadarARM", x: "RadarARMENIA" },
    { id: "shant", name: "Shant News", group: "media", site: "shantnews.am", telegram: "shantnews", youtube: "UCNHi3NPwZpHn4NRmf4SGbpw", facebook: "SHANTNEWS.am" },
    { id: "5tv", name: "5TV", group: "media", site: "5tv.am", telegram: "News_5TV", youtube: "UCvhOxd4DL1kUZLOPJV-K-aA", facebook: "5tvArm", x: "5tv_channel" },
    { id: "yerkirmedia", name: "Երկիր Մեդիա", ru: "Еркир Медиа", en: "Yerkir Media", group: "media", site: "yerkirmedia.am", telegram: "yerkirmedia_am", youtube: "UCzcoHjOzAcTRbHAgzT7QXMw", facebook: "Yerkirmedia" },
    { id: "kentron", name: "Կենտրոն", ru: "Кентрон", en: "Kentron TV", group: "media", site: "kentron.tv", youtube: "UClDhYp-aePzj5rGM-B03NaA", facebook: "kentrontv1" },
    { id: "armtimes", name: "Հայկական ժամանակ", ru: "Айкакан жаманак", en: "Armenian Times", group: "media", site: "armtimes.com", telegram: "armtimes_com", youtube: "UCO2jtkpFhJwhEPAf4gdbaSw", facebook: "armtimes.hy" },
    { id: "168", name: "168 ժամ", ru: "168 жам", en: "168 Hours", group: "media", site: "168.am", youtube: "UC90eEWVjMscYhoVVLjuiRVA", facebook: "168.am", x: "168am_official" },
    { id: "1in", name: "Առաջին լրատվական", ru: "1in.am", en: "1in.am", group: "media", site: "1in.am", telegram: "arajinTV", youtube: "UCcku2B0bzJi6H5gxspIuchw", facebook: "1in.am.tv" },
    { id: "armlur", name: "Ժողովուրդ · ArmLur", ru: "Жоховурд · ArmLur", en: "Zhoghovurd · ArmLur", group: "media", site: "armlur.am", telegram: "armluram", youtube: "UCF7IjAb4HPEmM7EfRjK4uXg", facebook: "armlur.am", x: "armlurnews" },
    { id: "oragir", name: "Oragir.News", group: "media", site: "oragir.news", telegram: "oragir_news", youtube: "UCIIqTHRpOfjC3jpMI4qpKNw", facebook: "oragir1" },
    { id: "pastinfo", name: "Փաստինֆո", ru: "Пастинфо", en: "Pastinfo", group: "media", site: "pastinfo.am", telegram: "pastinfoam", youtube: "UCDmZVabwaTNPFxvy2Xufrew" },
    { id: "panorama", name: "Panorama.am", group: "media", site: "panorama.am", telegram: "panoramaam", facebook: "PanoramaAM" },
    { id: "pan", name: "PAN.am", group: "media", site: "pan.am", telegram: "panarmeniannet", facebook: "panarmenian.net", x: "PanARMENIANNet", rss: "https://www.pan.am/en/feed/" },
    { id: "mamul", name: "Mamul.am", group: "media", site: "mamul.am", telegram: "mamul_am", facebook: "mamul.am", x: "mamul_am", threads: "mamul.am" },
    { id: "shabat", name: "Shabat.news", group: "media", site: "shabat.news", telegram: "shabat_am", youtube: "UCMa1LZvtVwZFLtC9alkrCeQ", facebook: "shabatarm", x: "am_shabat" },
    { id: "7or", name: "7or.am", group: "media", web: "7or.am", telegram: "news7or" },
    { id: "hraparak", name: "Հրապարակ", ru: "Грапарак", en: "Hraparak", group: "media", web: "hraparak.am", telegram: "hraparakam" },
    { id: "mediamax", name: "Mediamax", group: "media", site: "mediamax.am", telegram: "mediamaxam", facebook: "Mediamax.am", x: "MediamaxNews" },
    { id: "a1plus", name: "Ա1+", ru: "A1+", en: "A1+", group: "media", site: "a1plus.am", telegram: "a1plusarmenia", youtube: "UCXdAEFA6DLFd-rcPYnATCRA", facebook: "a1plus.am", x: "a1plusnews" },
    { id: "medialab", name: "MediaLab.am", group: "media", site: "medialab.am", telegram: "medialabam", facebook: "MediaLab.am", x: "MedialabArmenia" },
    { id: "verelq", name: "Verelq", group: "media", site: "verelq.am", telegram: "verelq", facebook: "verelq.am", x: "VERELQ" },
    { id: "publicradio", name: "Հանրային ռադիո", ru: "Общественное радио Армении", en: "Public Radio of Armenia", group: "media", web: "armradio.am", telegram: "hanrayinradio", x: "armradio" },
    { id: "antifake", name: "AntiFake.am", group: "media", site: "antifake.am", telegram: "AntiFake_am", youtube: "UC6YDj-mf8yz0221b7E4zi-g", facebook: "antifake.am", x: "antifake_am" },
    { id: "fip", name: "FIP.am", group: "media", web: "fip.am", telegram: "fiparmenia" },
    { id: "ampop", name: "Ampop Media", group: "media", site: "ampop.am", telegram: "ampopmedia", facebook: "ampop.am", x: "ampoparmenia" },
    { id: "epress", name: "Epress.am", group: "media", site: "epress.am", telegram: "epressam", x: "epressam" },
    { id: "evnreport", name: "EVN Report", group: "media", site: "evnreport.com", telegram: "evnreport", youtube: "UCD4dlFFs5bKTcW5cPv_OarA", facebook: "evnreport", x: "evn_report" },
    { id: "livenews", name: "LiveNews.am", group: "media", site: "livenews.am", telegram: "livenewsam" },
    { id: "armenpress", name: "Armenpress", group: "media", web: "armenpress.am", telegram: "armenpress", x: "armenpress" },
    { id: "newsarmenia", name: "Новости-Армения", en: "Novosti-Armenia", group: "media", site: "newsarmenia.am", telegram: "novostiarmenia" },
    { id: "sputnik", name: "Sputnik Армения", en: "Sputnik Armenia", group: "media", site: "am.sputniknews.ru", web: "armeniasputnik.am", telegram: ["sputnikarm", "armeniasputnik"], rss: ["https://arm.sputniknews.ru/export/rss2/archive/index.xml", "https://am.sputniknews.ru/export/rss2/archive/index.xml"] }, // Telegram-каналы не открываются с серверов GitHub, поэтому читаем и сайт
    { id: "alphanews", name: "Alpha News", group: "media", site: "alphanews.am", telegram: "alphanewsam", youtube: "UCwTcJT1XJIHL3gJiS7OvxZg", facebook: "alphanews.am", x: "AlphaNewsAM", rss: "https://alphanews.am/en/feed/" },
    { id: "armtoday", name: "Armenia Today", group: "media", web: "armeniatoday.news", telegram: "armtoday" },
    { id: "yerevantoday", name: "Yerevan.Today", group: "media", web: "yerevan.today", telegram: "rusyerevantoday" },
    { id: "infoteka", name: "Инфотека24", en: "Infoteka24", group: "media", web: "infoteka24.ru", telegram: "infoteka24" },
    { id: "golos", name: "Голос Армении", en: "Golos Armenii", group: "media", site: "golosarmenii.am", telegram: "golos_armenii" },
    { id: "politik", name: "Politik.am", group: "media", site: "politik.am", telegram: "politiknews", youtube: "UCwD7jlv5q7hFJa52iK6zm5g", facebook: "politikyou", x: "politik_am" },
    { id: "noyantapan", name: "Նոյյան տապան", ru: "Ноян Тапан", en: "Noyan Tapan", group: "media", site: "nt.am", telegram: "NoyanTapanTV", youtube: "UCCAQbNU87xy-ykE98-PdVVg", facebook: "NoyanTapanMedia", x: "NoyanTapan" },
    { id: "shamshyan", name: "Shamshyan.com", group: "media", site: "shamshyan.com", telegram: "shamshyan_com", youtube: "UCUWd5fkt8qGeW1GDzqiftKQ", topic: "incidents" },
    { id: "paratv", name: "PARA.TV", group: "media", telegram: "paratv" },
    { id: "hayeli", name: "Հայելի", ru: "Айели", en: "Hayeli", group: "media", site: "hayeli.am", youtube: "UCEixa_S3rf9XZQ-96vFHtFg", facebook: "Hayeli.am" },
    { id: "tert", name: "Tert.am", group: "media", site: "tert.am", youtube: "UCcKCO7SQuHdOGo3jiqW-7bw" },
    { id: "iravaban", name: "Iravaban.net", group: "media", site: "iravaban.net", youtube: "UCnHNTLpvYIIpC_vUWK5cglg", facebook: "Iravabannet", x: "iravabannet", rss: "https://iravaban.net/en/feed" },
    { id: "blognews", name: "BlogNews.am", group: "media", site: "blognews.am", facebook: "blognews.am", x: "BlogNews_am" },
    { id: "arminfo", name: "ArmInfo", group: "media", site: "arminfo.info", facebook: "arminfo.info", x: "ArmInfo_news" },

    // ── Авторы, которые пишут под своим именем ───────────────────────────────
    { id: "voskanyan", name: "Ժիրայր Ոսկանյան", ru: "Жирайр Восканян", en: "Zhirayr Voskanyan", group: "author", telegram: "zhirayrvoskanyan" },
    { id: "chibukhchyan", name: "Արմեն Չիբուխչյան", ru: "Армен Чибухчян", en: "Armen Chibukhchyan", group: "author", telegram: "armenchibukhchyan" },
    { id: "elbakyan", name: "Էդգար Էլբակյան", ru: "Эдгар Элбакян", en: "Edgar Elbakyan", group: "author", telegram: "elbakyan_edgar" },
    { id: "vardanean", name: "Эрнест Варданян", en: "Ernest Vardanean", group: "author", telegram: "ErnestV_2020" },
    { id: "abovyan", name: "Արման Աբովյան", ru: "Арман Абовян", en: "Arman Abovyan", group: "author", telegram: "abovyanarman" },
    { id: "sanamyan", name: "Emil Sanamyan", group: "author", x: "EmilSanamyan" },
    { id: "broers", name: "Laurence Broers", group: "author", x: "LaurenceBroers" },
    { id: "hauer", name: "Neil Hauer", group: "author", x: "NeilPHauer" },
    { id: "dewaal", name: "Thomas de Waal", group: "author", x: "Tom_deWaal" },

    // ── Крупные каналы, где автор не указан (правило 2) ──────────────────────
    { id: "bagramyan26", name: "Баграмян 26", en: "Bagramyan 26", group: "anonymous", telegram: "bagramyan26", anonymous: true },
    { id: "reartsakh", name: "Re:public of Artsakh", group: "anonymous", telegram: "reartsakh", anonymous: true },
    { id: "militaryarm", name: "Armenian Military Portal", group: "anonymous", telegram: "military_arm", anonymous: true },
    { id: "redararat", name: "Red Ararat Media", group: "anonymous", telegram: "RedAraratMedia", anonymous: true },
    { id: "vendetta", name: "Армянская вендетта", en: "Armyanskaya Vendetta", group: "anonymous", telegram: "armenianvendetta", anonymous: true },
    { id: "caucasar", name: "Кавказарь", en: "Kavkazar", group: "anonymous", telegram: "caucasar", anonymous: true },
    { id: "aniv", name: "Анив Армения", en: "Aniv Armenia", group: "anonymous", telegram: "anivarmenia", anonymous: true },
    { id: "sismasis", name: "SisMasis", group: "anonymous", telegram: "sisumasis", anonymous: true },
    { id: "economyofarmenia", name: "Economy of Armenia", group: "anonymous", telegram: "economyofarmenia", topic: "economy", anonymous: true },

    // ── Регионы и города ─────────────────────────────────────────────────────
    { id: "yerevanch", name: "ЕреваныЧ", en: "Yerevanych", group: "region", telegram: "yerevanch", topic: "society" },
    { id: "afisha", name: "Афиша Ереван", en: "Afisha Yerevan", group: "region", telegram: "ErevanRus", topic: "culture" },
    { id: "tsayg", name: "Ցայգ · Գյումրի", ru: "Цайг · Гюмри", en: "Tsayg · Gyumri", group: "region", site: "tsayg.am", telegram: "tsaygtvr", youtube: "UCl2fuv_ejgujN06wEGmD-yA", facebook: "TSAYGlTV" },
    { id: "gyumrinews", name: "Новости Гюмри", en: "Gyumri News", group: "region", telegram: "gyumrinews" },
    { id: "tavush", name: "Tavush News", group: "region", telegram: "tavush_news" },
    { id: "jermuk", name: "Jermuk News", group: "region", telegram: "Jermuknews" },

    // ── Экономика ────────────────────────────────────────────────────────────
    { id: "b24", name: "B24.am", group: "economy", site: "b24.am", telegram: "b24am", facebook: "b24.am", x: "b24am", topic: "economy" },
    { id: "banksnews", name: "BanksNews.am", group: "economy", web: "banksnews.am", telegram: "banksnews", topic: "economy" },
    { id: "finarm", name: "FINARM", group: "economy", telegram: "finarm_am", topic: "economy" },
    { id: "amx", name: "Armenia Securities Exchange", group: "economy", telegram: "amxarmenia", topic: "economy" },
    { id: "mtqaran", name: "Mtqaran Economy", group: "economy", telegram: "mtqaran", topic: "economy" },
    { id: "itel", name: "Itel.am", group: "economy", site: "itel.am", x: "itel_am", topic: "technology" },

    // ── Культура, наука, общество ────────────────────────────────────────────
    { id: "mothersee", name: "Մայր Աթոռ Սուրբ Էջմիածին", ru: "Первопрестольный Святой Эчмиадзин", en: "Mother See of Holy Etchmiadzin", group: "culture", site: "armenianchurch.org", telegram: "MotherSee", facebook: "holyetchmiadzin", x: "HolyEtchmiadzin", topic: "society" },
    { id: "boon", name: "Բուն TV", ru: "Бун ТВ", en: "Boon TV", group: "culture", site: "boon.am", youtube: "UCRrEtoEV1qKbmhL3JHabWSQ", facebook: "boonTVofficial", topic: "culture" },
    { id: "kinopress", name: "ԿինոՊրես", ru: "КиноПресс", en: "KinoPress", group: "culture", telegram: "kinopressam", topic: "culture" },
    { id: "ancientphotos", name: "Armenian Ancient Photos", group: "culture", telegram: "AncientArmPhotos", topic: "culture" },
    { id: "patmakan", name: "Պատմական հետքերով", ru: "По следам истории", en: "In the Footsteps of History", group: "culture", telegram: "patmakanhetq", topic: "culture" },
    { id: "ysmu", name: "ԵՊԲՀ", ru: "ЕГМУ", en: "Yerevan State Medical University", group: "culture", telegram: "ysmuofficial", topic: "society" },
    { id: "mediamag", name: "MediaMag", group: "culture", web: "mediamag.am", telegram: "mediamagam", topic: "culture" },
    { id: "ecolur", name: "EcoLur", group: "culture", site: "ecolur.org", x: "EcoLur", topic: "environment" },

    // ── Спорт ────────────────────────────────────────────────────────────────
    { id: "ffa", name: "ՀՖՖ", ru: "Федерация футбола Армении", en: "Football Federation of Armenia", group: "sport", site: "ffa.am", youtube: "UCtY08I_ERIXE_3mCImIGh8Q", facebook: "FootballFederationofArmenia", x: "OfficialArmFF", topic: "sport" },
    { id: "sportaran", name: "Sportaran", group: "sport", site: "sportaran.com", telegram: "sportaran", facebook: "sportaran", topic: "sport" },
    { id: "fastsports", name: "Fast Sports", group: "sport", telegram: "fastsportstv", topic: "sport" },
    { id: "armmma", name: "Armenia MMA", group: "sport", telegram: "ArmeniaMMA", topic: "sport" },
    { id: "armfootball", name: "ARMANian Football", group: "sport", telegram: "armanianfootball", topic: "sport" },
    { id: "pyunik", name: "FC Pyunik", group: "sport", telegram: "pyunik_fc", topic: "sport" },
    { id: "urartu", name: "FC Urartu", group: "sport", telegram: "urartufc", topic: "sport" },

    // ── Диаспора ─────────────────────────────────────────────────────────────
    { id: "agc", name: "Armenian Global Community", group: "diaspora", web: "armeniangc.com", telegram: "armeniangc" },
    { id: "aztag", name: "Ազդակ", ru: "Аздак", en: "Aztag", group: "diaspora", site: "aztagdaily.com", telegram: "aztagdaily", facebook: "aztagdaily", x: "AztagD" },
    { id: "asbarez", name: "Asbarez", group: "diaspora", site: "asbarez.com", facebook: "asbarez", x: "Asbarez", youtube: "UC4Ajl7DseIdLFrY7FpQHxBg" },
    { id: "armenianweekly", name: "Armenian Weekly", group: "diaspora", site: "armenianweekly.com", facebook: "ArmenianWeekly", x: "armenianweekly", rss: "https://armenianweekly.com/feed/", youtube: "UCslQ4lsY577LXkJq4eoNVag" },
    { id: "mirrorspectator", name: "Armenian Mirror-Spectator", group: "diaspora", site: "mirrorspectator.com", facebook: "MirrorSpectator", x: "MirrorSpectator", rss: "https://mirrorspectator.com/feed/" },
    { id: "massispost", name: "Massis Post", group: "diaspora", site: "massispost.com", facebook: "MassisPost", x: "MassisPost", rss: "https://massispost.com/feed/" },
    { id: "anca", name: "ANCA", group: "diaspora", site: "anca.org", facebook: "ancagrassroots", x: "ANCA_DC", youtube: "UCTLF4t7-wb2mWiVTXauyM4A" },
    { id: "agbu", name: "AGBU", group: "diaspora", site: "agbu.org", facebook: "agbu.org", x: "AGBU", youtube: "UC3yutohFhN89xD4u6GdSOKQ" },
    { id: "armenianreport", name: "The Armenian Report", group: "diaspora", site: "thearmenianreport.com", rss: "https://www.thearmenianreport.com/blog-feed.xml", youtube: "UCdHKUm5Xqz6HP1dNFKo3g9w" },
    { id: "zartonk", name: "Zartonk Media", group: "diaspora", site: "zartonkmedia.com", rss: "https://zartonkmedia.com/feed/" },
    { id: "horizonweekly", name: "Horizon Weekly", group: "diaspora", site: "horizonweekly.ca", rss: "https://horizonweekly.ca/en/feed/" },
    { id: "groong", name: "Groong", group: "diaspora", web: "groong.org", youtube: "UCciT1KXwap4PV8-KbsADD5g" },
    { id: "armassembly", name: "Armenian Assembly", group: "diaspora", x: "ArmAssembly" },

    // ── Международные редакции и миссии ──────────────────────────────────────
    { id: "ocmedia", name: "OC Media", group: "intl", site: "oc-media.org", icon: "https://oc-media.org/content/images/2024/12/oc-media-logo-1.png", facebook: "ocmediaorg", x: "OCMediaorg", rss: "https://oc-media.org/rss/" },
    { id: "jamnews", name: "JAMnews", group: "intl", site: "jam-news.net", facebook: "JAMnewsInEnglish", x: "JAMnewsCaucasus", rss: "https://jam-news.net/feed/", youtube: "UCXQbUCme2pykuZYXWHx4VPg" },
    { id: "euarmenia", name: "EU in Armenia", group: "intl", x: "EUinArmenia" },
    { id: "ukarmenia", name: "UK in Armenia", group: "intl", x: "UKinArmenia" },
  ],

  // Поиск в X и Threads ловит заметные посты от тех, кого нет в списке. Нужен платный ключ.
  searches: [
    { lang: "en", query: "(Armenia OR Armenian OR Yerevan) lang:en -filter:retweets -filter:replies" },
    { lang: "ru", query: "(Армения OR Армении OR Ереван) lang:ru -filter:retweets -filter:replies" },
    { lang: "hy", query: "(Հայաստան OR Երևան OR Երեւան) lang:hy -filter:retweets -filter:replies" },
  ],
  threadsSearches: [
    // { lang: "hy", query: "Հայաստան" },
  ],

  providers: {
    // Как сборщик представляется сайтам. Пусто — нейтрально, без имени проекта. После запуска вежливо
    // указать название и страницу для связи: "reverb (+https://твой-домен/ru/about/)".
    userAgent: "",
    // Telegram без ключей: сколько каналов читать одновременно и сколько страниц (по ~20 постов) на канал.
    telegramWeb: { parallel: 6, maxPages: 14, pauseMs: 120 },
    // Ленты сайтов: у части изданий на странице всего 10 статей, поэтому читаем и продолжение.
    rss: { parallel: 6, maxPages: 10, pauseMs: 150 },
    // Apify (Facebook + Threads): общий предел расходов на один сбор, предел одного запуска, постов на страницу.
    apify: { runBudgetUsd: 2, actorBudgetUsd: 1.5, maxPosts: 30 },
  },

  rules: {
    // Ответы в чужих ветках X не берём (только самостоятельные посты и цитаты).
    includeReplies: false,
    // Авторы из поиска с меньшей аудиторией не попадают в ленту —
    // защита частных лиц, случайно сказавших что-то громкое.
    searchMinFollowers: 1000,
    // Аккаунт X из списка без подтверждения сайтом должен иметь хотя бы столько подписчиков (ловит тёзок).
    trackedMinFollowers: 2000,
    // Сколько страниц (по 20 постов) читать у одного аккаунта X и по одному запросу.
    maxPagesPerAccount: 4,
    maxPagesPerSearch: 3,
    // Сколько карточек хранить за день: общий верх плюс запас на каждую тему, язык и площадку,
    // чтобы фильтры находили посты, не попавшие в общий верх.
    keepTop: 200,
    keepPerFilter: 30,
    // Английских сюжетов в общем верху немного, поэтому запас на каждый язык больше.
    keepPerLanguage: 80,
    // Сколько сюжетов с чьим-то высказыванием хранить для раздела «Резонанс».
    keepOpinions: 60,
    // Длинный пост показываем началом и ссылкой на оригинал: мы указатель, а не перепечатка.
    excerptChars: 420,
  },

  budget: {
    // Цена чтения X: twitterapi.io — $0.15 за 1000 постов, SocialData — $0.20 (сверь с тарифом).
    costPer1000Tweets: 0.15,
    // Страж: за один прогон не читать больше стольких постов X.
    maxTweetsPerRun: 15000,
    // Месячный бюджет — бот предупредит, если прогноз его превысит.
    monthlyBudgetUsd: 100,
  },
};
