// The words of Guess the Drawing in every language of ../langs.js, in the same order: en|es|fr|de|it|pt|pl|ru|zh|ja|ko.
// The first word of a language is the one people see; the others, after commas, also count as right.
import { LANGS } from '../langs.js';
const TABLE = `
sun|sol|soleil|Sonne|sole|sol|słońce|солнце|太阳,太陽|太陽,たいよう,お日様,おひさま|태양,해,햇님,해님
house|casa|maison|Haus|casa|casa|dom,domek|дом,домик|房子,屋子,家|家,いえ,うち|집
cat|gato,gata|chat,chatte|Katze,Kater|gatto,gatta|gato,gata|kot,kotek|кошка,кот|猫,貓,小猫,猫咪|猫,ねこ|고양이
dog|perro,perra|chien,chienne|Hund|cane|cachorro,cão,cadela|pies,piesek|собака,пёс|狗,小狗|犬,いぬ|개,강아지
fish|pez,pescado|poisson|Fisch|pesce|peixe|ryba,rybka|рыба,рыбка|鱼,魚|魚,さかな|물고기,생선
tree|árbol|arbre|Baum|albero|árvore|drzewo|дерево|树,樹,大树|木,き,樹木|나무
car|coche,carro,auto,automóvil|voiture,auto,automobile|Auto,Wagen|macchina,auto,automobile|carro,automóvel|samochód,auto|машина,автомобиль,авто|汽车,汽車,车,車,车子,小汽车|車,くるま,自動車|자동차,차
boat|barco,bote,barca|bateau,barque|Boot,Schiff|barca,nave|barco,bote|łódź,łódka,statek|лодка,корабль|船,小船|船,ふね,ボート|배,보트
star|estrella|étoile|Stern|stella|estrela|gwiazda|звезда|星星,星|星,ほし|별
moon|luna|lune|Mond|luna|lua|księżyc|луна,месяц|月亮,月|月,つき|달
flower|flor|fleur|Blume,Blüte|fiore|flor|kwiat,kwiatek|цветок,цветы|花,花朵|花,はな|꽃
apple|manzana|pomme|Apfel|mela|maçã|jabłko|яблоко|苹果,蘋果|りんご,林檎|사과
banana|plátano,banana,banano|banane|Banane|banana|banana|banan|банан|香蕉|バナナ|바나나
hat|sombrero,gorro|chapeau|Hut|cappello|chapéu|kapelusz,czapka|шляпа,шапка|帽子|帽子,ぼうし|모자
shoe|zapato|chaussure,soulier|Schuh|scarpa,scarpe|sapato|but,buty|ботинок,туфля,туфли,обувь|鞋,鞋子|靴,くつ|신발,구두
egg|huevo|œuf|Ei|uovo|ovo|jajko,jajo|яйцо|鸡蛋,雞蛋,蛋|卵,玉子,たまご|달걀,계란,알
cake|pastel,tarta,torta|gâteau|Kuchen,Torte|torta|bolo|ciasto,tort|торт,пирог|蛋糕|ケーキ|케이크,케익
ice cream|helado|glace|Eis,Eiscreme|gelato|sorvete,gelado|lody,lód|мороженое|冰淇淋,冰激凌,雪糕|アイスクリーム,アイス|아이스크림
pizza|pizza|pizza|Pizza|pizza|pizza|pizza|пицца|披萨,比萨,披薩,比薩|ピザ,ピッツァ|피자
snake|serpiente,culebra|serpent|Schlange|serpente|cobra,serpente|wąż|змея|蛇|蛇,へび|뱀
spider|araña|araignée|Spinne|ragno|aranha|pająk|паук|蜘蛛|くも,蜘蛛|거미
bee|abeja|abeille|Biene|ape|abelha|pszczoła|пчела|蜜蜂|蜂,はち,みつばち,蜜蜂|벌,꿀벌
duck|pato|canard|Ente|anatra,papera|pato|kaczka|утка|鸭子,鴨子,鸭|あひる,鴨,かも|오리
pig|cerdo,puerco,chancho,cochino|cochon,porc|Schwein|maiale,porco|porco|świnia,świnka|свинья|猪,豬|豚,ぶた|돼지
cow|vaca|vache|Kuh|mucca,vacca|vaca|krowa|корова|奶牛,牛,母牛,乳牛|牛,うし|소,젖소
bird|pájaro,ave|oiseau|Vogel|uccello|pássaro,ave|ptak|птица,птичка|鸟,鳥,小鸟,小鳥|鳥,とり|새
ball|pelota,balón,bola|balle,ballon|Ball|palla,pallone|bola|piłka|мяч,мячик|球|ボール,球|공
balloon|globo|ballon|Luftballon,Ballon|palloncino|balão,bexiga|balon,balonik|воздушный шар,шарик,воздушный шарик|气球,氣球|風船,ふうせん|풍선
key|llave|clé,clef|Schlüssel|chiave|chave|klucz|ключ|钥匙,鑰匙|鍵,かぎ|열쇠
door|puerta|porte|Tür|porta|porta|drzwi|дверь|门,門|ドア,扉,とびら|문
bed|cama|lit|Bett|letto|cama|łóżko|кровать,постель|床|ベッド|침대
chair|silla|chaise|Stuhl|sedia|cadeira|krzesło|стул|椅子|椅子,いす|의자
cup|taza,vaso|tasse|Tasse,Becher|tazza|xícara,copo,chávena|kubek,filiżanka|чашка,кружка|杯子,茶杯|コップ,カップ|컵,잔
book|libro|livre|Buch|libro|livro|książka|книга|书,書,书本|本,ほん|책
rainbow|arcoíris,arco iris|arc-en-ciel|Regenbogen|arcobaleno|arco-íris|tęcza|радуга|彩虹|虹,にじ|무지개
snowman|muñeco de nieve|bonhomme de neige|Schneemann|pupazzo di neve|boneco de neve|bałwan,bałwanek|снеговик|雪人|雪だるま,ゆきだるま|눈사람
cloud|nube|nuage|Wolke|nuvola|nuvem|chmura,chmurka|облако,туча|云,雲,云朵|雲,くも|구름
rain|lluvia|pluie|Regen|pioggia|chuva|deszcz|дождь|雨,下雨|雨,あめ|비
heart|corazón|cœur|Herz|cuore|coração|serce|сердце|心,爱心,愛心,心脏|ハート,心,心臓|하트,심장
smile|sonrisa|sourire|Lächeln|sorriso|sorriso|uśmiech|улыбка|微笑,笑脸,笑臉,笑|笑顔,えがお,スマイル|미소,웃음
eye|ojo|œil,yeux|Auge|occhio|olho|oko|глаз|眼睛,眼|目,め|눈
hand|mano|main|Hand|mano|mão|ręka,dłoń|рука,ладонь|手|手,て|손
foot|pie|pied|Fuß|piede|pé|stopa|нога,ступня,стопа|脚,腳|足,あし|발
nose|nariz|nez|Nase|naso|nariz|nos|нос|鼻子|鼻,はな|코
train|tren|train|Zug,Eisenbahn|treno|comboio,trem|pociąg|поезд|火车,火車,列车|電車,でんしゃ,列車,汽車|기차,열차
bus|autobús,bus,camión,colectivo,guagua|bus,autobus|Bus,Autobus|autobus,bus|ônibus,autocarro|autobus|автобус|公交车,公共汽车,巴士,公車|バス|버스
rocket|cohete|fusée|Rakete|razzo|foguete,foguetão|rakieta|ракета|火箭|ロケット|로켓
robot|robot|robot|Roboter|robot|robô|robot|робот|机器人,機器人|ロボット|로봇
ghost|fantasma|fantôme|Geist,Gespenst|fantasma|fantasma|duch|привидение,призрак|鬼,幽灵,幽靈|お化け,おばけ,幽霊,ゆうれい|유령,귀신
crown|corona|couronne|Krone|corona|coroa|korona|корона|皇冠,王冠|王冠,おうかん,冠,かんむり|왕관
kite|cometa,papalote,barrilete,volantín|cerf-volant|Drachen|aquilone|pipa,papagaio|latawiec|воздушный змей|风筝,風箏|凧,たこ|연
drum|tambor|tambour|Trommel|tamburo|tambor|bęben,bębenek|барабан|鼓|太鼓,たいこ,ドラム|북,드럼
clock|reloj|horloge,pendule|Uhr|orologio|relógio|zegar,zegarek|часы|钟,時鐘,时钟,鐘|時計,とけい|시계
ladder|escalera|échelle|Leiter|scala|escada,escadote|drabina|лестница,стремянка|梯子|はしご,梯子|사다리
bridge|puente|pont|Brücke|ponte|ponte|most|мост|桥,橋|橋,はし|다리
mountain|montaña|montagne|Berg|montagna|montanha|góra|гора|山|山,やま|산
butterfly|mariposa|papillon|Schmetterling|farfalla|borboleta|motyl,motylek|бабочка|蝴蝶|蝶,ちょう,ちょうちょ,蝶々|나비
turtle|tortuga|tortue|Schildkröte|tartaruga|tartaruga|żółw|черепаха|乌龟,烏龜,海龟|亀,かめ|거북이,거북
rabbit|conejo|lapin|Hase,Kaninchen|coniglio|coelho|królik|кролик,заяц|兔子|うさぎ,兎|토끼
carrot|zanahoria|carotte|Karotte,Möhre|carota|cenoura|marchewka,marchew|морковь,морковка|胡萝卜,胡蘿蔔,红萝卜|にんじん,人参|당근
candle|vela|bougie|Kerze|candela|vela|świeca,świeczka|свеча,свечка|蜡烛,蠟燭|ろうそく,キャンドル|양초,촛불,초
umbrella|paraguas,sombrilla|parapluie|Regenschirm,Schirm|ombrello|guarda-chuva,sombrinha|parasol,parasolka|зонт,зонтик|雨伞,雨傘,伞|傘,かさ|우산
glasses|gafas,lentes,anteojos|lunettes|Brille|occhiali|óculos|okulary|очки|眼镜,眼鏡|眼鏡,めがね|안경
sock|calcetín,media|chaussette|Socke,Strumpf|calzino,calza|meia,peúga|skarpeta,skarpetka|носок,носки|袜子,襪子|靴下,くつした,ソックス|양말
lighthouse|faro|phare|Leuchtturm|faro|farol|latarnia morska|маяк|灯塔,燈塔|灯台,とうだい|등대
octopus|pulpo|pieuvre,poulpe|Krake,Oktopus,Tintenfisch|polpo,piovra|polvo|ośmiornica|осьминог|章鱼,章魚|たこ,蛸|문어
penguin|pingüino|pingouin,manchot|Pinguin|pinguino|pinguim|pingwin|пингвин|企鹅,企鵝|ペンギン|펭귄
elephant|elefante|éléphant|Elefant|elefante|elefante|słoń|слон|大象|象,ぞう|코끼리
giraffe|jirafa|girafe|Giraffe|giraffa|girafa|żyrafa|жираф|长颈鹿,長頸鹿|キリン|기린
kangaroo|canguro|kangourou|Känguru|canguro|canguru|kangur|кенгуру|袋鼠|カンガルー|캥거루
dragon|dragón|dragon|Drache|drago|dragão|smok|дракон|龙,龍|ドラゴン,竜,龍,りゅう|용,드래곤
mermaid|sirena|sirène|Meerjungfrau|sirena|sereia|syrena,syrenka|русалка|美人鱼,美人魚|人魚,にんぎょ,マーメイド|인어,인어공주
pirate|pirata|pirate|Pirat|pirata|pirata|pirat|пират|海盗,海盜|海賊,かいぞく|해적
wizard|mago,hechicero,brujo|sorcier,magicien|Zauberer|mago,stregone|mago,feiticeiro,bruxo|czarodziej|волшебник,маг,колдун|巫师,巫師,魔法师|魔法使い,まほうつかい|마법사
astronaut|astronauta|astronaute|Astronaut|astronauta|astronauta|astronauta,kosmonauta|космонавт,астронавт|宇航员,太空人|宇宙飛行士,うちゅうひこうし|우주비행사,우주인
volcano|volcán|volcan|Vulkan|vulcano|vulcão|wulkan|вулкан|火山|火山,かざん|화산
desert|desierto|désert|Wüste|deserto|deserto|pustynia|пустыня|沙漠|砂漠,さばく|사막
waterfall|cascada,catarata|cascade,chute d'eau|Wasserfall|cascata|cachoeira,cascata,queda d'água|wodospad|водопад|瀑布|滝,たき|폭포
island|isla|île|Insel|isola|ilha|wyspa|остров|岛,島,岛屿,小岛|島,しま|섬
castle|castillo|château|Burg,Schloss|castello|castelo|zamek|замок|城堡|城,しろ,お城|성
skyscraper|rascacielos|gratte-ciel|Wolkenkratzer,Hochhaus|grattacielo|arranha-céu|wieżowiec,drapacz chmur|небоскрёб|摩天大楼,摩天大樓,摩天楼|超高層ビル,高層ビル,摩天楼|고층빌딩,마천루,초고층빌딩
windmill|molino,molino de viento|moulin,moulin à vent|Windmühle|mulino a vento,mulino|moinho,moinho de vento|wiatrak|мельница,ветряная мельница|风车,風車|風車,ふうしゃ|풍차
igloo|iglú|igloo|Iglu|igloo,iglù|iglu|igloo|иглу|冰屋|イグルー,かまくら|이글루
treehouse|casa del árbol,casa en el árbol|cabane dans les arbres,cabane|Baumhaus|casa sull'albero|casa na árvore|domek na drzewie|дом на дереве,домик на дереве|树屋,樹屋|ツリーハウス|나무집,트리하우스
campfire|fogata,hoguera|feu de camp|Lagerfeuer|falò|fogueira|ognisko|костёр|篝火,营火,營火|焚き火,たきび,キャンプファイヤー|모닥불,캠프파이어
telescope|telescopio|télescope|Teleskop,Fernrohr|telescopio|telescópio|teleskop|телескоп|望远镜,望遠鏡|望遠鏡,ぼうえんきょう|망원경
microscope|microscopio|microscope|Mikroskop|microscopio|microscópio|mikroskop|микроскоп|显微镜,顯微鏡|顕微鏡,けんびきょう|현미경
headphones|auriculares,audífonos,cascos|casque,écouteurs|Kopfhörer|cuffie|fones de ouvido,fone de ouvido,auscultadores,headphones|słuchawki|наушники|耳机,耳機|ヘッドホン,ヘッドフォン|헤드폰,헤드셋
toaster|tostadora,tostador|grille-pain|Toaster|tostapane|torradeira|toster|тостер|烤面包机,面包机,烤麵包機|トースター|토스터,토스터기
vacuum cleaner|aspiradora|aspirateur|Staubsauger|aspirapolvere|aspirador,aspirador de pó|odkurzacz|пылесос|吸尘器,吸塵器|掃除機,そうじき|청소기,진공청소기
washing machine|lavadora,lavarropas|machine à laver,lave-linge|Waschmaschine|lavatrice|máquina de lavar,lavadora,máquina de lavar roupa|pralka|стиральная машина,стиралка|洗衣机,洗衣機|洗濯機,せんたくき|세탁기
traffic light|semáforo|feu tricolore,feu rouge,feu de circulation,feu|Ampel|semaforo|semáforo,sinal,farol|sygnalizacja świetlna,światła,sygnalizator|светофор|红绿灯,紅綠燈,交通灯|信号,しんごう,信号機|신호등
roller coaster|montaña rusa|montagnes russes,grand huit|Achterbahn|montagne russe|montanha-russa|kolejka górska,rollercoaster|американские горки|过山车,雲霄飛車,云霄飞车|ジェットコースター|롤러코스터
hot air balloon|globo aerostático,globo|montgolfière|Heißluftballon|mongolfiera|balão de ar quente,balão|balon,balon na ogrzane powietrze|воздушный шар|热气球,熱氣球|熱気球,気球,ききゅう,ねつききゅう|열기구
submarine|submarino|sous-marin|U-Boot,Unterseeboot|sottomarino|submarino|łódź podwodna,okręt podwodny|подводная лодка,подлодка|潜水艇,潛水艇,潜艇|潜水艦,せんすいかん|잠수함
helicopter|helicóptero|hélicoptère|Hubschrauber,Helikopter|elicottero|helicóptero|helikopter,śmigłowiec|вертолёт|直升机,直升機,直升飞机|ヘリコプター,ヘリ|헬리콥터,헬기
skateboard|monopatín,patineta,skate|skateboard,skate,planche à roulettes|Skateboard|skateboard|skate|deskorolka|скейтборд,скейт|滑板|スケートボード,スケボー|스케이트보드
bicycle|bicicleta,bici|vélo,bicyclette|Fahrrad,Rad|bicicletta,bici|bicicleta|rower|велосипед|自行车,腳踏車,脚踏车,单车|自転車,じてんしゃ|자전거
sandwich|sándwich,bocadillo,emparedado|sandwich|Sandwich|panino,sandwich,tramezzino|sanduíche,sandes|kanapka|бутерброд,сэндвич|三明治|サンドイッチ,サンドウィッチ|샌드위치
spaghetti|espagueti,espaguetis|spaghetti,spaghettis|Spaghetti,Spagetti|spaghetti|espaguete,esparguete|spaghetti|спагетти|意大利面,意面,義大利麵|スパゲッティ,スパゲティ,パスタ|스파게티
popcorn|palomitas,palomitas de maíz|pop-corn|Popcorn|popcorn|pipoca|popcorn|попкорн|爆米花|ポップコーン|팝콘
pineapple|piña,ananá|ananas|Ananas|ananas|abacaxi,ananás|ananas|ананас|菠萝,鳳梨,凤梨|パイナップル,パイン|파인애플
watermelon|sandía|pastèque|Wassermelone|anguria,cocomero|melancia|arbuz|арбуз|西瓜|すいか,西瓜|수박
birthday party|fiesta de cumpleaños,cumpleaños|fête d'anniversaire,anniversaire|Geburtstagsparty,Geburtstagsfeier,Geburtstag|festa di compleanno,compleanno|festa de aniversário,aniversário,festa de anos|przyjęcie urodzinowe,urodziny|день рождения|生日派对,生日聚会,生日,生日派對|誕生日パーティー,誕生日会,誕生日,たんじょうび|생일파티,생일
football match|partido de fútbol,fútbol|match de football,match de foot,football,foot|Fußballspiel,Fußball|partita di calcio,calcio|jogo de futebol,partida de futebol,futebol|mecz piłki nożnej,mecz,piłka nożna|футбольный матч,футбол|足球比赛,足球赛,足球,足球比賽|サッカーの試合,サッカー,サッカー試合|축구 경기,축구,축구 시합
fishing|pesca,pescar|pêche,pêcher|Angeln,Fischen|pesca,pescare|pesca,pescar|wędkowanie,łowienie ryb|рыбалка|钓鱼,釣魚|釣り,つり,魚釣り|낚시
sleeping|dormir,durmiendo|dormir,sommeil|Schlafen,Schlaf|dormire|dormir,dormindo|spanie,sen,spać|сон,спать|睡觉,睡覺|寝る,ねる,睡眠,眠る|잠,잠자기,수면,자다
swimming|nadar,natación,nadando|nager,natation,nage|Schwimmen|nuotare,nuoto|nadar,natação,nadando|pływanie,pływać|плавание,плавать|游泳|水泳,すいえい,泳ぐ,およぐ|수영
sneezing|estornudar,estornudo|éternuer,éternuement|Niesen|starnutire,starnuto|espirrar,espirro|kichanie,kichać|чихание,чихать,чих|打喷嚏,打噴嚏,喷嚏|くしゃみ|재채기
haircut|corte de pelo,corte de cabello|coupe de cheveux|Haarschnitt,Haare schneiden|taglio di capelli|corte de cabelo|strzyżenie,obcinanie włosów|стрижка|理发,剪头发,剪髮,剪发|散髪,さんぱつ,ヘアカット|이발,머리 자르기,커트
dentist|dentista|dentiste|Zahnarzt,Zahnärztin|dentista|dentista|dentysta,stomatolog|стоматолог,дантист,зубной врач|牙医,牙醫|歯医者,はいしゃ,歯科医|치과의사,치과
scarecrow|espantapájaros|épouvantail|Vogelscheuche|spaventapasseri|espantalho|strach na wróble|пугало,чучело|稻草人|かかし,案山子|허수아비
snow globe|bola de nieve|boule à neige|Schneekugel|palla di neve,sfera di neve|globo de neve|kula śnieżna,śnieżna kula|снежный шар|雪花玻璃球,水晶球,雪景球|スノードーム,スノーグローブ|스노우볼,스노볼
magnet|imán|aimant|Magnet|calamita,magnete|ímã,íman|magnes|магнит|磁铁,磁鐵,吸铁石|磁石,じしゃく,マグネット|자석
parachute|paracaídas|parachute|Fallschirm|paracadute|paraquedas|spadochron|парашют|降落伞,降落傘|パラシュート|낙하산
compass|brújula|boussole|Kompass|bussola|bússola|kompas|компас|指南针,指南針|コンパス,方位磁針,羅針盤|나침반
anchor|ancla|ancre|Anker|ancora|âncora|kotwica|якорь|锚,錨,船锚|錨,いかり|닻
treasure chest|cofre del tesoro,cofre|coffre au trésor,coffre|Schatztruhe,Schatzkiste|forziere,scrigno del tesoro,baule del tesoro|baú do tesouro,arca do tesouro|skrzynia skarbów,skrzynia ze skarbem|сундук с сокровищами,сундук|宝箱,寶箱,藏宝箱|宝箱,たからばこ|보물상자
shipwreck|naufragio|naufrage,épave|Schiffswrack,Wrack|naufragio,relitto|naufrágio|wrak statku,wrak|кораблекрушение|沉船|難破船,なんぱせん,沈没船|난파선
shadow|sombra|ombre|Schatten|ombra|sombra|cień|тень|影子|影,かげ|그림자
mirror|espejo|miroir|Spiegel|specchio|espelho|lustro,lusterko|зеркало|镜子,鏡子|鏡,かがみ,ミラー|거울
tornado|tornado|tornade|Tornado,Wirbelsturm|tornado,tromba d'aria|tornado|tornado,trąba powietrzna|торнадо,смерч|龙卷风,龍捲風|竜巻,たつまき,トルネード|토네이도,회오리바람,회오리
lightning|rayo,relámpago|éclair,foudre|Blitz|fulmine,lampo|raio,relâmpago|błyskawica,piorun|молния|闪电,閃電|稲妻,いなずま,雷,かみなり|번개
spider web|telaraña,tela de araña|toile d'araignée|Spinnennetz,Spinnwebe|ragnatela|teia de aranha,teia|pajęczyna|паутина|蜘蛛网,蜘蛛網|蜘蛛の巣,くもの巣,くものす|거미줄
beehive|colmena|ruche|Bienenstock,Bienenkorb|alveare|colmeia|ul|улей|蜂巢,蜂窝,蜂窩|蜂の巣,はちの巣,はちのす|벌집
sandcastle|castillo de arena|château de sable|Sandburg|castello di sabbia|castelo de areia|zamek z piasku|замок из песка,песочный замок|沙堡,沙子城堡|砂の城,すなのしろ|모래성
jellyfish|medusa|méduse|Qualle|medusa|água-viva,medusa,alforreca|meduza|медуза|水母|くらげ,海月|해파리
hedgehog|erizo|hérisson|Igel|riccio|ouriço,porco-espinho|jeż|ёж,ёжик|刺猬,刺蝟|ハリネズミ|고슴도치
flamingo|flamenco|flamant rose,flamant|Flamingo|fenicottero|flamingo|flaming|фламинго|火烈鸟,紅鶴,火烈鳥|フラミンゴ|홍학,플라밍고
peacock|pavo real|paon|Pfau|pavone|pavão|paw|павлин|孔雀|孔雀,くじゃく|공작,공작새
lobster|langosta,bogavante|homard|Hummer|aragosta,astice|lagosta|homar|омар,лобстер|龙虾,龍蝦|ロブスター|바닷가재,랍스터,로브스터
snail|caracol|escargot|Schnecke|lumaca,chiocciola|caracol|ślimak|улитка|蜗牛,蝸牛|かたつむり,カタツムリ|달팽이
chameleon|camaleón|caméléon|Chamäleon|camaleonte|camaleão|kameleon|хамелеон|变色龙,變色龍|カメレオン|카멜레온
vampire|vampiro|vampire|Vampir|vampiro|vampiro|wampir|вампир|吸血鬼|吸血鬼,きゅうけつき,ヴァンパイア,バンパイア|뱀파이어,흡혈귀
mummy|momia|momie|Mumie|mummia|múmia|mumia|мумия|木乃伊|ミイラ|미라
knight|caballero|chevalier|Ritter|cavaliere|cavaleiro|rycerz|рыцарь|骑士,騎士|騎士,きし,ナイト|기사
ballerina|bailarina|ballerine,danseuse|Ballerina,Balletttänzerin|ballerina|bailarina|baletnica|балерина|芭蕾舞演员,芭蕾舞者|バレリーナ|발레리나
chef|chef,cocinero,cocinera|cuisinier,cuisinière,chef|Koch,Köchin|cuoco,cuoca,chef|cozinheiro,cozinheira,chef,chefe|kucharz,kucharka|повар,шеф-повар|厨师,廚師|シェフ,料理人,コック|요리사,셰프
firefighter|bombero,bombera|pompier|Feuerwehrmann,Feuerwehrfrau|pompiere,vigile del fuoco|bombeiro,bombeira|strażak|пожарный,пожарник|消防员,消防員|消防士,しょうぼうし|소방관
magician|mago,maga|magicien,magicienne,prestidigitateur|Zauberer,Magier|mago,illusionista,prestigiatore|mágico,mágica,ilusionista|magik,iluzjonista|фокусник|魔术师,魔術師|マジシャン,手品師,奇術師|마술사
trampoline|cama elástica,trampolín|trampoline|Trampolin|trampolino,tappeto elastico|trampolim,cama elástica|trampolina|батут|蹦床|トランポリン|트램펄린,트램폴린
seesaw|balancín,subibaja,sube y baja|bascule,balançoire à bascule|Wippe|altalena a bilico,altalena,dondolo|gangorra,balancé|huśtawka|качели|跷跷板,蹺蹺板|シーソー|시소
hammock|hamaca|hamac|Hängematte|amaca|rede,cama de rede|hamak|гамак|吊床|ハンモック|해먹
backpack|mochila|sac à dos|Rucksack|zaino|mochila|plecak|рюкзак|背包,书包,書包|リュックサック,リュック,バックパック|배낭,책가방,백팩
passport|pasaporte|passeport|Reisepass,Pass|passaporto|passaporte|paszport|паспорт|护照,護照|パスポート,旅券|여권
zip|cremallera,cierre|fermeture éclair,zip|Reißverschluss|cerniera,zip,cerniera lampo|zíper,fecho,fecho éclair,fecho ecler|zamek błyskawiczny,suwak,zamek|молния,застёжка-молния|拉链,拉鏈|ファスナー,チャック,ジッパー|지퍼
plug|enchufe|prise,prise électrique|Stecker|spina|tomada,ficha,plugue|wtyczka|вилка,штепсель|插头,插頭|プラグ,コンセント|플러그,콘센트
tennis racket|raqueta de tenis,raqueta|raquette de tennis,raquette|Tennisschläger|racchetta da tennis,racchetta|raquete de tênis,raquete de ténis,raquete|rakieta tenisowa|теннисная ракетка,ракетка|网球拍,網球拍|テニスラケット,ラケット|테니스 라켓,테니스 채,라켓
trophy|trofeo|trophée|Pokal,Trophäe|trofeo,coppa|troféu,taça|puchar,trofeum|трофей,кубок|奖杯,獎盃|トロフィー|트로피
jigsaw|rompecabezas,puzle,puzzle|puzzle|Puzzle|puzzle|quebra-cabeça,puzzle|puzzle,układanka|пазл,пазлы,головоломка|拼图,拼圖|ジグソーパズル,パズル|퍼즐,직소퍼즐
chess|ajedrez|échecs|Schach|scacchi|xadrez|szachy|шахматы|国际象棋,象棋,西洋棋,國際象棋|チェス|체스
dice|dados,dado|dés,dé|Würfel|dadi,dado|dados,dado|kostka,kostka do gry,kości|кости,игральные кости,кубик|骰子,色子|サイコロ,さいころ|주사위
yo-yo|yoyó,yoyo|yo-yo|Jo-Jo,Yo-Yo|yo-yo|ioiô,yo-yo|jojo,yoyo|йо-йо|溜溜球,悠悠球|ヨーヨー|요요
escalator|escalera mecánica,escaleras mecánicas|escalator,escalier roulant,escalier mécanique|Rolltreppe|scala mobile|escada rolante|schody ruchome,ruchome schody|эскалатор|自动扶梯,扶梯,手扶梯,电扶梯|エスカレーター|에스컬레이터
elevator|ascensor,elevador|ascenseur|Aufzug,Fahrstuhl,Lift|ascensore|elevador|winda|лифт|电梯,電梯|エレベーター|엘리베이터,승강기
tunnel|túnel|tunnel|Tunnel|galleria,tunnel|túnel|tunel|туннель,тоннель|隧道|トンネル|터널
crocodile|cocodrilo|crocodile|Krokodil|coccodrillo|crocodilo,jacaré|krokodyl|крокодил|鳄鱼,鱷魚|ワニ,鰐|악어
dinosaur|dinosaurio|dinosaure|Dinosaurier,Dino|dinosauro|dinossauro|dinozaur|динозавр|恐龙,恐龍|恐竜,きょうりゅう|공룡
unicorn|unicornio|licorne|Einhorn|unicorno|unicórnio|jednorożec|единорог|独角兽,獨角獸|ユニコーン,一角獣|유니콘
time machine|máquina del tiempo|machine à remonter le temps,machine à voyager dans le temps|Zeitmaschine|macchina del tempo|máquina do tempo|wehikuł czasu,maszyna czasu|машина времени|时光机,時光機,时间机器|タイムマシン,タイムマシーン|타임머신
solar system|sistema solar|système solaire|Sonnensystem|sistema solare|sistema solar|układ słoneczny|солнечная система|太阳系,太陽系|太陽系,たいようけい|태양계
`;
const WORDS = new Map(TABLE.trim().split('\n').map(l => { const c = l.split('|').map(x => x.split(',')); return [c[0][0], new Map(LANGS.map(([k], i) => [k, c[i]]))] }));
// every right answer for an English word in a language; the first is the one to show
export const answers = (word, lang) => WORDS.get(word)?.get(lang) || [word];
export const show = (word, lang) => answers(word, lang)[0];
// "el gato" is as good as "gato"
const THE = { es: /^(el|la|los|las|un|una|unos|unas)\s+/i, fr: /^((le|la|les|un|une|des|du)\s+|l['’]\s*)/i, de: /^(der|die|das|ein|eine|einen)\s+/i, it: /^((il|lo|la|i|gli|le|un|uno|una)\s+|(l|un)['’]\s*)/i, pt: /^(o|a|os|as|um|uma)\s+/i };
const SAME = { œ: 'oe', æ: 'ae', ß: 'ss', ł: 'l', ø: 'o' };
// leaves out accents, spaces and capitals, and writes katakana as hiragana. The marks of が and ぱ stay: they are different letters.
export const norm = s => s.toLowerCase().replace(/[œæßłø]/g, c => SAME[c]).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}\p{M}]/gu, '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/s$/, '');
const near = (a, b) => { if (Math.abs(a.length - b.length) > 1 || b.length < 4) return false; let r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = r[0]; r[0] = i; for (let j = 1; j <= b.length; j++) { const t = r[j]; r[j] = Math.min(r[j] + 1, r[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = t } } return r[b.length] === 1 };
const forms = (word, lang) => answers(word, lang).flatMap(w => lang === 'de' ? [norm(w), norm(w.toLowerCase().replace(/[äöü]/g, c => ({ ä: 'ae', ö: 'oe', ü: 'ue' })[c]))] : [norm(w)]);
// Is this guess right? 'yes', 'near', 'other' (right, but in a language this player didn't choose), or ''. English always counts.
export function judge(guess, word, lang) {
  const said = l => [norm(guess), ...(THE[l] ? [norm(guess.trim().replace(THE[l], ''))] : [])].filter(Boolean), hit = (l, f) => { const w = forms(word, l); return said(l).some(a => w.some(b => f(a, b))) }, eq = (a, b) => a === b, mine = [...new Set([lang, 'en'])];
  if (mine.some(l => hit(l, eq))) return 'yes';
  if (mine.some(l => hit(l, near))) return 'near';
  return LANGS.some(([l]) => hit(l, eq)) ? 'other' : '';
}
