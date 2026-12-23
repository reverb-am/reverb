// Словарь понятий на трёх языках. Одна строка — одно понятие:
//   тема  понятие : армянские основы | русские основы | английские основы
// Служит двум задачам: определяет темы постов и связывает сюжеты между языками.
// Основа совпадает с началом слова; «$» — слово целиком. Выигрывает самая длинная основа,
// поэтому «քաղաքական» (политический) не путается с «քաղաք» (город), а «electricity» с «city».
// «~» после темы — слабый признак: в одиночку тему не определяет. «-» — только связь языков.
// Правится прямо здесь: добавь основу в нужную строку.

const TABLE = `
politics politic : քաղաքական,քաղաքագետ | политич,политик,политолог | politic
politics parliament : խորհրդարան,պատգամավոր,աժ$ | парламент,депутат,нацсобран | parliament,lawmaker,legislator
politics government : կառավարութ | правительств,кабмин | government$,governmental
politics premier : վարչապետ,փոխվարչապետ | премьер$,премьером$,премьеру$,премьер-,вице-премьер | premier$
politics~ president : նախագահ,նախագահական | президент | president
politics~ minister : նախարար | министр,министерств,замминистр | minister,ministry
politics~ election : ընտրութ,ընտրող,ընտրվ,քվեարկ,ընտրարշավ,ընտրատարած | выбор$,выборы$,выборов$,выборах$,выборам$,избират,избран,избрал,голосован,переизбр | election,elected,vote$,voted,votes$,voting,ballot
politics party : կուսակցութ,խմբակցութ,ընդդիմ,դաշինք | партия$,партии$,партию$,партией$,партий$,фракци,оппозиц | party$,parties$,opposition,faction
politics~ authority : իշխանութ,իշխան | власт | authorit
politics constitution : սահմանադր | конституц | constitution
politics council : ավագանի,ավագանու,ավագանին,քաղաքապետ,համայնքապետ,համայնք | мэр$,мэра$,мэром$,мэри,горсовет,старейшин,муниципал,общин | mayor,municipal,councillor
politics protest : հանրահավաք,երթ$,բողոքի$,ցուցարար,անհնազանդ | митинг,протест,шестви,неповиновен | protest,rally$,rallies$,demonstrat
politics law : օրինագ,օրենսդր,օրենք | законопроект,законодат,закон$,закона$ | legislat,bill$
politics~ official : պաշտոնյա,պաշտոնատար | чиновник,должностн | official$,officials$
politics~ statement : հայտարարութ | заявлен | statement
politics pashinyan : փաշինյան | пашинян | pashinyan
politics kocharyan : քոչարյան | кочарян | kocharyan
politics sargsyan : սերժ$ | серж$,сержа$ | serzh
politics tsarukyan : ծառուկյան | царукян | tsarukyan
politics simonyan : ալեն$ | ален$,алена$ | alen$
politics prisoner : քաղբանտարկ,կալանավոր,գերի$,գերիներ,գերեվար | политзаключ,заключенн,пленн,военнопленн | prisoner,detainee,captive
politics corruption : կոռուպց | коррупц | corrupt
politics army : բանակ,զինվոր,զինծառայ,պաշտպանութ,զորք,զորամաս,զինված$ | арми$,армия$,армии$,армию$,военн,солдат,оборон,войск,вооруженн | army$,military,soldier,defence,defense,troops
politics rulingparty : քպ$ | гд$ | civilcontract
politics drills : վարժական,վարժանք,զինատեսակ | учения$,учений$,вооружени | drills$,armament
politics artsakh : արցախ,ղարաբաղ,ստեփանակերտ | арцах,карабах,степанакерт | artsakh,karabakh,stepanakert
world border : սահմանին$,սահմանի$,սահմանազատ,սահմանապահ,սահմանագիծ,սահմանամերձ | границ,погранич,делимитац | border
world peace : խաղաղ | мирн,перемири,мирного$ | peace,ceasefire
world diplomacy : դեսպան,դիվանագ,արտգործ | посол$,посла$,послом$,посольств,дипломат,мид$ | embass,ambassador,diplomat
world talks : բանակց | переговор | negotiat,talks$
world visit : այցել,այցով$,այց$,այցի$ | визит,посетил,посещени | visit$,visits$,visited,visiting
world russia : ռուսաստան,ռուսական,ռուս$,մոսկվա,կրեմլ,պուտին,ռդ$,լավրով,զախարով,պեսկով | росси,российск,москв,кремл,путин,рф$,лавров,захаров,песков | russia,moscow,kremlin,putin
world usa : ամն$,ամերիկ,վաշինգտոն,թրամփ,վենս$ | сша$,американск,америк,вашингтон,трамп,вэнс | washington,trump,american$,americans$,u.s
world azerbaijan : ադրբեջան,ալիեւ,բաքու,բաքվ | азербайджан,алиев,баку$,бакинск | azerbaijan,aliyev,baku$
world turkey : թուրքիա,թուրքակ,էրդողան,անկարա | турци,турецк,эрдоган,анкар | turkey$,turkish,erdogan,ankara,türkiye
world iran : իրան$,իրանի,իրանակ,թեհրան | иран,тегеран | iran,tehran
world georgia : վրաստան,վրացական,թբիլիսի | грузи,тбилис | georgia$,georgian,tbilisi
world ukraine : ուկրաին,կիեւ,զելենսկի,դոնբաս | украин,киев,зеленск,донбас | ukrain,kyiv,zelensk
world israel : իսրայել,գազա$,գազայի$,նեթանյահու | израил,газе$,газы$,нетаньяху,палестин | israel,gaza$,netanyahu,palestin
world china : չինաստան,չինական,պեկին | кита,пекин | china$,chinese,beijing
world france : ֆրանսիա,ֆրանսիակ,մակրոն,փարիզ | франци,французск,макрон,париж | france$,french$,macron,paris$
world europe : եվրամիութ,եվրոպակ,եվրախորհրդ,եվրահանձնաժողով,բրյուսել | евросоюз,европейск,еврокомисс,европарламент,брюссел,ес$ | europe,brussels,eu$
world nato : նատո$,նատոյ | нато$ | nato$
world cis : ապհ$,հապկ$ | снг$,одкб$ | cis$,csto$
world~ eaeu : եատմ$ | еаэс$ | eaeu$
world sanctions : պատժամիջոց | санкци | sanction
world war : պատերազմ,հրթիռ,ռմբակոծ,անօդաչու | войн,ракет,бомбардир,беспилотник,дрон | war$,wars$,missile,airstrike,drone
world belarus : բելառուս,բելոռուս,լուկաշենկո | белорус,беларус,лукашенко | belarus,lukashenko
world tripp : թրիփփ,թրիպ | трипп,tripp | tripp
world osce : եահկ$,մակ$ | обсе$,оон$ | osce$
world turkic : թյուրք,պանթուրան | тюрк,пантюрк | turkic
world attack : հարձակվ,հարվածել,գնդակոծ | атак,обстрел | attack
world middleeast : սիրիա,լիբանան,սաուդ,իրաք | сири,ливан,саудовск,ирак$,ираке$ | syria,lebanon,saudi,iraq
incidents police : ոստիկան,պարեկ,ուժային | полици,патрул,силовик | police
incidents~ interior : նգն$ | мвд$ | mia$
incidents missing : անհետ,որոնվում,որոնողական | разыскива,пропал,пропавш,безвести | missing
incidents crime : հանցագործ,սպան,գողութ,գողաց,ավազակ,թմրանյութ,քրեական,խարդախ,դանակահար | преступ,убийств,убил,убит,краж,ограблен,наркотик,уголовн,мошенн | crime,murder,theft,robber,drug$,drugs$,criminal,fraud
incidents arrest : ձերբակալ,կալանավորվ,կալանք,բերման$,հետախուզվ | задержан,задержал,арест,розыск | arrest,detained,custody
incidents court : դատարան,դատավոր,դատական,դատախազ,դատավար,քննչական,հետաքննութ,նախաքննութ,փաստաբան | суд$,суда$,суде$,суду$,судом$,суды$,судеб,судья$,судьи$,прокур,следств,следовател,расследован,адвокат | court$,courts$,judge$,prosecut,lawyer,investigat
incidents accident : վթար,ավտովթար,բախվ,վրաերթ,ճտպ$ | дтп$,авари,столкнове,столкнул,наезд | crash,collision,accident
incidents fire : հրդեհ,այրվել,փրկարար | пожар,возгоран,спасател,спасатель | fire$,blaze,firefight,rescue
incidents quake : երկրաշարժ,մագնիտուդ,սեյսմ,էպիկենտրոն | землетряс,магнитуд,сейсм,эпицентр | earthquake,quake,magnitude,seismic
incidents victims : տուժած,տուժել,վիրավոր,զոհ$,զոհվ,մահաց,դի$ | пострадав,погиб,ранен,скончал,труп | injured,killed,dead$,death$,died$
incidents explosion : պայթյուն,պայթ | взрыв | explosion,blast$
society school : դպրոց,աշակերտ,ուսանող,համալսարան,կրթ,ուսուցիչ,ուսուցչ,մանկապարտեզ | школ,студент,университет,вуз,образовани,учител,детсад | school,student,universit,educat,teacher,kindergarten
society health : առողջապահ,հիվանդան,հիվանդաս,բժիշկ,բժշկ,դեղամիջ,դեղատ,վիրահատ,պատվաստ | здравоохран,минздрав,больниц,врач,медиц,лекарств,пациент,операци$,реанимац,вакцин | hospital,doctor$,doctors$,medic,patient,vaccin,healthcare
society~ condition : առողջական$,առողջութ | здоровь,состояни | health$
society transport : տրանսպորտ,ավտոբուս,մետրո$,մետրոյ,ճանապարհ,ավտոճանապարհ,երթեւեկ,տաքսի | транспорт,автобус,метро$,дорога$,дороги$,дорогу$,дороге$,дорогах$,дорожн,такси | transport,bus$,buses$,metro$,road$,roads$,traffic,taxi
society~ city : քաղաք$,քաղաքի$,քաղաքում$,քաղաքաց,մայրաքաղաք,փողոց,թաղամաս | город$,города$,городе$,городск,столиц,улиц,район | city$,cities$,capital$,street
society housing : բնակարան,շինարար,կառուցապատ,հիփոթեք | квартир,жиль,жилищ,застройщ,ипотек,строительств | housing,apartment,mortgage,construction
society church : եկեղեց,կաթողիկոս,քահանա,սրբազան,պատարագ,էջմիածին,հոգեւոր | церков,католикос,священн,архиепископ,эчмиадзин,духовенств | church,catholicos,priest,archbishop,etchmiadzin
society driver : վարորդ,կայանատեղ,կայանման | водител,парковк | driver,parking
society pension : թոշակ,նպաստ,սոցիալակ,կենսաթոշակ | пенси,пособи,соцвыплат,социальн | pension,welfare
society children : երեխա,մանուկ,անչափահաս | ребенок,ребёнок,дети$,детей$,детям$,детск,несовершеннолетн | child,minor$,minors$
society refugees : փախստական,տեղահան | беженц,переселенц,вынужденн | refugee,displaced
society utilities : ջրամատակարար,ջուր$,ջրի$,գազամատակարար,հոսանքազրկ,էլեկտրաէներգ,աղբ$,աղբահան | водоснабжен,отключени,электроэнерг,электроснабжен,мусор | electricity,outage,water$,garbage
society holiday : ամանոր,տոնածառ,սուրբ$,ծնունդ,տոնակ | новогодн,рождеств,праздник,праздничн,елк | holiday,christmas,new-year
economy economy : տնտես,գործարար,բիզնես | эконом,бизнес,предпринимат | econom,business$,businesses$,entrepreneur
economy budget : բյուջե | бюджет | budget
economy tax : հարկային,հարկեր,հարկատու,տուրք,մաքս | налог,пошлин,тамож | tax$,taxes$,tariff,customs$
economy price : գինը$,գներ,գնաճ,թանկաց,էժան,սակագ | цена$,цены$,цене$,цену$,ценам$,инфляц,подорожа,тариф | price,inflation
economy money : դոլար,եվրո$,մլրդ$,միլիարդ,փոխարժեք,արժույթ | доллар,евро$,млрд$,миллиард,валют,курс$ | dollar,euro$,billion,currency,exchange-rate
economy~ sum : մլն$,միլիոն,դրամ$,դրամի$,դրամով$ | млн$,миллион,драмов$,драм$ | million,drams$,amd$
economy bank : բանկ,վարկ$,վարկեր,վարկավոր | банк$,банка$,банки$,банков,кредит | bank$,banks$,loan$,credit$
economy investment : ներդրում,բաժնետոմս,բորսա | инвест,акционер,бирж | invest,stock$,stocks$,shareholder
economy trade : արտահան,ներմուծ,առեւտ,շուկա | экспорт,импорт,торгов,рынок$,рынка$,рынке$,товарооборот | export,import$,imports$,trade$,market$,markets$
economy salary : աշխատավարձ,պարգեւավճ,գործազուրկ,գործազրկ | зарплат,заработн,безработ,преми$,премии$,премию$ | salary,salaries,wage,unemploy
economy company : ընկերութ,գործարան,արտադր | компани,завод,производств | company$,companies$,factory,manufactur
economy energy : էներգետ,ատոմակայան,աէկ$,նավթ | энергет,аэс$,нефт,газопровод | energy,nuclear,oil$
economy airport : օդանավակայան,ավիաընկեր,չվերթ,զվարթնոց | аэропорт,авиакомпан,рейс,звартноц | airport,airline,flight,zvartnots
economy infrastructure : ենթակառուցված,լոգիստ | инфраструктур,логист | infrastructure,logistic
economy insurance : ապահովագր | страхован,страховк | insurance
economy tourism : զբոսաշրջ,տուրիս | турист,туризм | tourism,tourist
technology tech : տեխնոլոգ,թվային,թվայն | технолог,цифров | technolog,tech$,digital
technology ai : բանականութ,ինտելեկտ | искусственн,ии$,нейросет,ии-фабрик | ai$,artificial,neural
technology software : ծրագրավոր,ստարտափ,հավելված$,կիբեռ,հաքեր | программист,стартап,приложени,кибер,хакер | software,startup,app$,cyber,hacker
technology space : տիեզեր,արբանյակ,աստղադիտ | космос,космич,астроном | space$,satellite,astronom
technology science : գիտնական,գիտական,հետազոտութ,գյուտ | ученые$,учёные$,ученых$,научн,исследовани,изобрет | scientist,scientific,research$,invention
technology chips : կիսահաղորդ,չիպ,գերհամակարգ,ֆայրբըրդ | полупровод,чип$,чипы$,суперкомпьют | chip$,chips$,semiconductor,supercomputer,firebird,nvidia
culture culture : մշակույթ,մշակութ,արվեստ | культур,искусство$,искусства$,искусств$ | cultur,arts$,art$
culture museum : թանգարան,ցուցահանդես,ցուցադր,պատկերասրահ,ցուցանմուշ | музе,выставк,экспозиц,галере | museum,exhibition,gallery
culture cinema : կինո,ֆիլմ,ռեժիսոր,դերասան | кино,фильм,режиссер,режиссёр,актер$,актёр$,актрис | film$,films$,movie,cinema,director$,actor$,actress
culture music : երաժշտ,համերգ,երգիչ,երգչ,երգահան,նվագախ,օպերա | музык,концерт,певец$,певиц,композитор,оркестр,опер$,опера$,оперы$ | music,concert,singer,composer,orchestra,opera
culture theatre : թատրոն,թատեր,ներկայացում,բալետ | театр,спектакл,балет | theatre,theater,ballet
culture book : գիրք$,գրքի$,գրքեր,գրող$,բանաստեղծ,գրական,մատենադարան | книг,писател,поэт$,поэта$,литератур,матенадаран | book$,books$,writer$,poet$,poetry,literature,matenadaran
culture heritage : ժառանգութ,հուշարձան,վանք,հնագ,խաչքար | наследи,памятник,монастыр,археолог,хачкар | heritage,monument,monastery,archaeolog
culture festival : փառատոն,մրցանակաբաշխ | фестивал,кинофестивал | festival
sport sport : սպորտ,մարզիկ,մարզաշխարհ,մարզադաշտ | спорт,стадион | sport,stadium,athlete
sport football : ֆուտբոլ,ֆիֆա,ուեֆա,հֆֆ$,ջորկաեֆ,մխիթարյան | футбол,фифа$,уефа$,ффа$,джоркаефф,мхитарян | football,soccer,fifa$,uefa$,djorkaeff,mkhitaryan
sport match : մրցաշար,առաջնութ,չեմպիոն,հավաքական,խաղացող,մրցախաղ,գոլ$ | матч,турнир,чемпион,сборная$,сборной$,сборную$,лига$,лиги$,лиге$,гол$ | match$,matches$,tournament,champion,league
sport chess : շախմատ,գրոսմայստեր,արոնյան | шахмат,гроссмейстер,аронян | chess$,grandmaster,aronian
sport fight : բռնցք,ըմբշ,ծանրամարտ,մենամարտ,սամբո | бокс,борьбе$,борец$,тяжелоатлет,единоборств,mma$,ufc$,поединок,нокаут,нокдаун | boxing,boxer,wrestl,weightlift,mma$,ufc$,knockout
sport olympic : օլիմպ,մեդալ | олимпи,медал | olympic,medal
environment weather : եղանակ,ջերմաստիճան,տեղումներ,ձյուն,անձրեւ,մերկասառ,սառնամանիք,քամի | погод,температур,осадк,снег,снегопад,дожд,гололед,гололёд,мороз,синоптик | weather,temperature$,snow,rain$,rainfall,frost
environment sky : արեւադարձ,մոլորակ,յուպիտեր,խավարում | солнцестоян,планет,юпитер,затмени | solstice,planet,eclipse
environment landslide : սողանք | оползень,оползн | landslide
environment nature : բնապահպան,էկոլոգ,շրջակա$,անտառ,աղտոտ,կլիմա,սեւանա | эколог,окружающ,лес$,леса$,лесов$,лесу$,загрязнен,климат,севан | environment,forest,pollution,climate,sevan,wildlife
environment animals : կենդանի,արջ$,գայլ,թռչուն,մեղու | животн,медвед,волк$,птиц,пчел | animal,bear$,bird$,birds$,bees$
- hospitalmove : տեղափոխ | перевед,переведен,перевезл | transferred
- street : վերանվան | переимен | renam
- terminal : տերմինալ | терминал | terminal
- visitnight : կենդանաբանակ | зоопарк | zoo$
- vote-result : ձայն$,ձայնով$,ձայներ | голос$,голосов$,голоса$,голосами$ | votes$
- woman : կին$,կնոջ$,կանայք$ | женщин | woman,women
- man : տղամարդ | мужчин | man$,men$
- car : մեքենա,ավտոմեքենա | автомобил,машин | car$,cars$,vehicle
- gun : զենք,զինանոց,կրակ | оружи,выстрел,стрельб | weapon,gun$,shooting
- document : փաստաթուղթ,պայմանագ | документ,договор,соглашени | document,agreement,treaty
- journalist : լրագրող | журналист | journalist
- library : գրադարան | библиотек | library
- hand : ողջագուր,սեղմ$,հանդիպ | встрет,встреч | meeting$,met$
- memory : հիշատակ,տարելից | памят,годовщин | anniversary,memorial
- hacker : կեղծ | фейк,подделк | fake
- arrival : ժամանել,ժամանեց,մեկնել,մեկնեց,մեկնում | прибыл,прибыт,вылетел,отбыл | arriv,depart,leaves$
- funeral : հոգեհանգ,հուղարկավոր | панихид,похорон,прощани | funeral,requiem,burial
- cyber : կիբեր | кибер | cyber
- violation : իրավախախտ | правонаруш | violation,offence
- threat : սպառնալիք | угроз | threat
- award : պարգեւ,շքանշան,մրցանակ,մեդալ | наград,орден$,ордена$,орденом$,преми,медал | award,medal,prize
- appointment : նշանակվ,նշանակել,հրաժարական,պաշտոնանկ | назначен,назначил,отставк,уволен | appoint,resign,dismiss
- release : արձակվ,արձակել | освобод,освобожд | released,freed
- ambulance : շտապօգն | скорая$,скорую$,скорой$ | ambulance
- condolence : ցավակց | соболезнован | condolence
- congratulation : շնորհավոր | поздрав | congratulat
- signing : ստորագր | подписа | signed,signing,signs$
- opening : բացվել,բացվեց,բացում | открыти,открылс,открыли$ | opens$,opened,opening,inaugurat
- ban : արգելվ,արգելել,արգելք | запрет,запрещ | ban$,bans$,banned,prohibit
- fine : տուգան | штраф | fine$,fined,fines$
- raid : խուզարկ | обыск | raid$,raids$
- poll : հարցում,հարցման | опрос | poll$,polls$,survey
- strike : գործադուլ,հացադուլ | забастовк,голодовк | strike$,hunger
- deportation : արտաքս,արտահանձն | депорт,экстрадиц,высылк | deport,extradit
- rate : տոկոսադրույք,վերաֆինանս | ставк,рефинанс | refinanc,interest-rate
- summit : գագաթնաժողով,գագաթաժողով | саммит | summit
- prison : բանտ,քկհ$ | тюрьм,тюрем,сизо$,колони | prison,jail
- declaration : հռչակագիր,հռչակագր | деклараци | declaration
- referendum : հանրաքվե | референдум | referendum
- passport : անձնագ,կենսաչափ | паспорт,биометр | passport,biometric
- railway : երկաթուղ,երկաթգ,գնացք | железнодорож,поезд$,поезда$,поездов$ | railway,rail$,train$,trains$
- visa : վիզա | виз$,визы$,визов | visa
`;

const LANGS = ["hy", "ru", "en"];
const prefixes = { hy: new Map(), ru: new Map(), en: new Map() };
const whole = { hy: new Map(), ru: new Map(), en: new Map() };
for (const line of TABLE.trim().split("\n")) {
  const [, topic, concept, rest] = line.match(/^(\S+)\s+(\S+)\s*:\s*(.*)$/);
  const entry = { concept, topic: topic === "-" ? null : topic.replace("~", ""), weight: topic.endsWith("~") ? 1 : 2 };
  rest.split("|").forEach((stems, i) => {
    for (const raw of stems.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)) {
      const exact = raw.endsWith("$");
      (exact ? whole : prefixes)[LANGS[i]].set(exact ? raw.slice(0, -1) : raw, entry);
    }
  });
}

/** Устойчивые сочетания, которые по отдельным словам не узнать. */
export const PHRASES = [
  [/иностранн\p{L}+ дел|արտաքին գործեր|foreign (?:minister|affairs)/iu, { concept: "diplomacy", topic: "world", weight: 2 }],
  [/внутренн\p{L}+ дел|ներքին գործեր/iu, { concept: "interior", topic: "incidents", weight: 1 }],
  [/граждан\p{L}+ договор|քաղաքացիական պայմանագիր|civil contract/iu, { concept: "rulingparty", topic: "politics", weight: 2 }],
  [/\bG20\b|G20-|больш\p{L}+ двадцатк|մեծ քսանյակ/iu, { concept: "g20", topic: "world", weight: 2 }],
  [/национальн\p{L}+ собрани|ազգային ժողով|national assembly/iu, { concept: "parliament", topic: "politics", weight: 2 }],
  [/качеств\p{L}+ воздуха|օդի որակ|air quality/iu, { concept: "air", topic: "environment", weight: 2 }],
  [/чрезвычайн\p{L}+ ситуаци|արտակարգ իրավիճակ|emergency/iu, { concept: "emergency", topic: "incidents", weight: 1 }],
];

/** Понятие слова: точное совпадение, иначе самая длинная подходящая основа. */
export function conceptOf(word, lang) {
  const w = String(word).toLowerCase().replace(/և/g, "եւ").replace(/ё/g, "е");
  const exact = whole[lang]?.get(w) || (w.includes("-") ? whole[lang]?.get(w.split("-")[0]) : null);
  if (exact) return exact;
  const table = prefixes[lang];
  if (!table) return null;
  for (let n = w.length; n >= 3; n--) {
    const hit = table.get(w.slice(0, n));
    if (hit) return hit;
  }
  return null;
}

export const scriptOf = (word) => (/[\u0531-\u0587]/.test(word) ? "hy" : /[а-яё]/i.test(word) ? "ru" : "en");

// Понятия, которые отвечают на вопрос «кто и где», а не «что случилось»: страны, ведомства, должности, общие слова.
const WHO = new Set(("politic parliament government premier president minister party authority council official statement army rulingparty diplomacy police interior emergency " +
  "pashinyan kocharyan sargsyan tsarukyan simonyan artsakh russia usa azerbaijan turkey iran georgia ukraine israel china france europe belarus middleeast nato cis eaeu osce turkic " +
  "war city economy sum company woman man journalist hand").split(" "));
/** Понятие называет событие: суд, авария, выборы, награда. Два поста об одних людях — ещё не одна новость. */
export const isEvent = (concept) => !WHO.has(concept);
