/* Packarps Julquiz – frågor och bilder.
   Alla fakta är kontrollerade mot Wikipedia (sv) och kompletterande källor, december 2026. */

const CITIES = ["Vetlanda", "Varberg", "Växjö", "Örebro"];

const CITY_INFO = {
  Vetlanda: { color: "#e4574c", icon: "🌲", region: "Småland" },
  Varberg: { color: "#3d8fd1", icon: "🌊", region: "Halland" },
  "Växjö": { color: "#3fae7a", icon: "⛪", region: "Småland" },
  "Örebro": { color: "#e0a93b", icon: "🏰", region: "Närke" },
};

/* Bilder visas ENDAST på avslöjandet efter svar, och bara för rätt stad. */
const CITY_PHOTOS = {
  Vetlanda: [
    { src: "images/vetlanda-kyrka.jpg", caption: "Vetlanda kyrka" },
    { src: "images/vetlanda-stadshuset.jpg", caption: "Stadshuset i Vetlanda" },
  ],
  Varberg: [
    { src: "images/varberg-kallbadhus.jpg", caption: "Kallbadhuset i Varberg" },
    { src: "images/varberg-fastning.jpg", caption: "Varbergs fästning" },
  ],
  "Växjö": [
    { src: "images/vaxjo-domkyrka.jpg", caption: "Växjö domkyrka" },
    { src: "images/vaxjo-station.jpg", caption: "Växjö station och kommunhus" },
  ],
  "Örebro": [
    { src: "images/orebro-slott.jpg", caption: "Örebro slott" },
    { src: "images/orebro-svampen.jpg", caption: "Vattentornet Svampen" },
  ],
};

const PHOTO_CREDITS = [
  { file: "Vetlanda kyrka", author: "Helen Simonsson", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Vetlanda_kyrka_exteri%C3%B6r_Sverige.jpg" },
  { file: "Stadshuset i Vetlanda", author: "I99pema", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Stadshuset_i_Vetlanda.jpg" },
  { file: "Varbergs kallbadhus", author: "David Castor", license: "CC0", url: "https://commons.wikimedia.org/wiki/File:Varbergs_kallbadhus_10_maj_2024.jpg" },
  { file: "Varbergs fästning", author: "Wolfgangus Mozart", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Varbergs_f%C3%A4stning_2010_a.jpg" },
  { file: "Växjö domkyrka", author: "AleWi", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:V%C3%A4xj%C3%B6_Domkyrka,_20220806.jpg" },
  { file: "Växjö station och kommunhus", author: "ScanianDragon", license: "CC0", url: "https://commons.wikimedia.org/wiki/File:V%C3%A4xj%C3%B6_station_och_kommunhus.jpg" },
  { file: "Örebro slott", author: "ArildV", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:%C3%96rebro_slott_May_2014_01.jpg" },
  { file: "Vattentornet Svampen", author: "Einarspetz", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Svampen1.JPG" },
];

const QUESTIONS = [
  /* ---------- DEL 1: UPPVÄRMNING ---------- */
  {
    del: 1,
    category: "Musik & kändisar",
    text: "Vilken stad föddes artisten Lena Philipsson, ofta kallad Lena Ph, i år 1966?",
    answer: "Vetlanda",
    explanation: "Lena Philipsson föddes den 19 januari 1966 i Vetlanda församling och växte upp i en musikalisk familj i Vetlanda. Hon slog igenom med ”Kärleken är evig” i Melodifestivalen 1986.",
  },
  {
    del: 1,
    category: "Sevärdheter",
    text: "I vilken stad står det orientaliska kallbadhuset från 1903 på pålar ute i havet?",
    answer: "Varberg",
    explanation: "Kallbadhuset uppfördes 1903 i orientalisk stil och står på pålar i Kattegatt vid Strandpromenaden. Där kan man fortfarande bada, i skilda herr- och damavdelningar.",
  },
  {
    del: 1,
    category: "Kuriosa",
    text: "Vilken stad utnämndes 2007 av brittiska BBC till ”Europas grönaste stad”?",
    answer: "Växjö",
    explanation: "År 2007 utnämnde BBC staden till Europas grönaste stad för det målmedvetna arbetet med att sänka klimatpåverkan. Staden använder sloganen än i dag.",
  },
  {
    del: 1,
    category: "Sevärdheter",
    text: "I vilken stad är det 58 meter höga vattentornet Svampen, invigt 1958, ett välkänt kännetecken?",
    answer: "Örebro",
    explanation: "Svampen ritades av Sune Lindström och Poul Kyhl och invigdes den 13 maj 1958. Tornet rymmer 9 miljoner liter vatten och har kafé högst upp.",
  },
  {
    del: 1,
    category: "Sport",
    text: "Vilken stads bandyklubb har blivit svenska mästare tre gånger: 1986, 1991 och 1992?",
    answer: "Vetlanda",
    explanation: "Vetlanda BK bildades 1944, har spelat SM-final sju gånger och blev svenska mästare 1986, 1991 och 1992. Klubben vann dessutom Europacupen 1991.",
  },
  {
    del: 1,
    category: "Historia",
    text: "I vilken stad visas Bockstensmannen, mossliket från medeltiden som en 11-åring hittade 1936?",
    answer: "Varberg",
    explanation: "Bockstensmannen hittades den 22 juni 1936 av 11-årige Thure G. Johansson i Bockstens mosse. Sedan 1937 visas fyndet på Hallands kulturhistoriska museum på fästningen.",
  },
  {
    del: 1,
    category: "Historia",
    text: "I vilken stad ligger Utvandrarnas hus, museet och arkivet om den stora svenska utvandringen till Amerika?",
    answer: "Växjö",
    explanation: "Utvandrarnas hus i Museiparken öppnades 1968 och rymmer amerikabrev, dagböcker och uppgifter om miljontals svenskättlingar. Ett rum är tillägnat Vilhelm Mobergs utvandrarromaner.",
  },
  {
    del: 1,
    category: "Historia",
    text: "I vilken stad valdes den franske marskalken Jean Baptiste Bernadotte till svensk tronföljare år 1810?",
    answer: "Örebro",
    explanation: "Vid den urtima riksdagen valdes Bernadotte till tronföljare den 21 augusti 1810, i S:t Nicolai kyrka. Som kung tog han namnet Karl XIV Johan.",
  },
  {
    del: 1,
    category: "Litteratur",
    text: "Vilken stad föddes författaren Hjalmar Bergman i år 1883?",
    answer: "Örebro",
    explanation: "Hjalmar Bergman föddes den 19 september 1883. Barndomsstaden blev förebild för Wadköping i hans berättelser, bland annat Markurells i Wadköping.",
  },
  {
    del: 1,
    category: "Historia",
    text: "I vilken stad började Carl von Linné i katedralskolan år 1724?",
    answer: "Växjö",
    explanation: "Linné började i katedralskolan 1724 och läste grekiska, hebreiska, teologi och matematik. Senare höll han själv sin första undervisning i anatomi i stadens gamla gymnasium.",
  },

  /* ---------- DEL 2: SVÅRARE RUNDA (1,5× POÄNG) ---------- */
  {
    del: 2,
    category: "Järnväg",
    text: "Vilken stads gamla järnvägsstation var unik i Sverige genom att ha haft spår med tre olika spårvidder?",
    answer: "Växjö",
    explanation: "Den gamla stationen var unik i Sverige och en av ett tiotal i världen med spår i tre olika spårvidder. Normalspår mötte smalspår mot bland annat Västervik och Karlshamn.",
  },
  {
    del: 2,
    category: "Historia",
    text: "I vilken stad hette den medeltida staden ursprungligen Getakärr och fick först på 1400-talet namn efter en borg på klippan Vardberget?",
    answer: "Varberg",
    explanation: "Det äldsta skriftliga belägget är från 1343, då staden kallas ”villa Getakir”. Borgen på Vardberget, uppförd av greve Jacob Nielsen i slutet av 1200-talet, gav sedan staden dess namn.",
  },
  {
    del: 2,
    category: "Industri",
    text: "I vilken stad låg tändsticksfabriken som i folkmun kallas ”Stickan”, där det fortfarande tillverkas tändstickor?",
    answer: "Vetlanda",
    explanation: "Vetlanda var länge känt för sin tändsticksfabrik, kallad Stickan. I kommunen har det funnits sju tändsticksfabriker, och Stickan är den som finns kvar.",
  },
  {
    del: 2,
    category: "Världshistoria",
    text: "I vilken stad undertecknades den 18 juli 1812, i det så kallade Fredshuset, både freden mellan Sverige och Storbritannien och freden mellan Storbritannien och Ryssland?",
    answer: "Örebro",
    explanation: "Frederna slöts samma dag i Fredshuset på Storgatan, i samband med 1812 års riksdag. Båda var viktiga förutsättningar för att Napoleon så småningom skulle kunna besegras.",
  },
  {
    del: 2,
    category: "Sport",
    text: "NHL-backarna och OS-medaljörerna Erik Karlsson och Johan Franzén är båda födda i Landsbro. Vilken kommun ligger Landsbro i?",
    answer: "Vetlanda",
    explanation: "Erik Karlsson (född 1990) och Johan Franzén (född 1979) är båda födda i Landsbro i Lannaskede församling. Båda har Boro/Vetlanda HC som moderklubb.",
  },
  {
    del: 2,
    category: "Industri",
    text: "I vilken stad grundade Birger Svensson år 1908 cykelföretaget som blev känt som Monark, och där det fortfarande byggs cyklar?",
    answer: "Varberg",
    explanation: "Birger Svensson registrerade 1908 firman Svenska Cykeldepoten, som blev Monark. Han kallades ”Fattigpojken som blev Sveriges cykelmonark”, och cyklar byggs fortfarande i fabriken.",
  },
  {
    del: 2,
    category: "Litteratur",
    text: "Vilken stad föddes Pär Lagerkvist i år 1891 – författaren som fick Nobelpriset i litteratur 1951?",
    answer: "Växjö",
    explanation: "Pär Lagerkvist föddes den 23 maj 1891. Barndomshemmet låg i järnvägsstationens arbetarbostäder, eftersom fadern var järnvägsanställd.",
  },
  {
    del: 2,
    category: "Musik",
    text: "Pianisten och körledaren Putte Nelsson, lagledare i tv-programmet ”Så ska det låta”, växte delvis upp i en av städerna. Hans kör därifrån vann Körslaget 2012. Vilken stad?",
    answer: "Vetlanda",
    explanation: "Putte Nelsson föddes 1971 i Addis Abeba och växte upp i Umeå och Vetlanda. Hans kör från Vetlanda vann Körslaget 2012.",
  },
  {
    del: 2,
    category: "Historia",
    text: "Vilken stad föddes reformatorn Olaus Petri i år 1493 – han som var med och översatte Nya testamentet till svenska 1526?",
    answer: "Örebro",
    explanation: "Olaus Petri föddes den 6 januari 1493 som son till smeden Peter Olofsson. Tillsammans med Laurentius Andreæ översatte han Nya testamentet till svenska 1526.",
  },
  {
    del: 2,
    category: "Kuriosa",
    text: "I vilken stad visas ”kulknappen”, knappen som enligt en sägen gjordes om till kula och dödade Karl XII år 1718?",
    answer: "Varberg",
    explanation: "Enligt sägnen hittade soldaten Nordenstierna knappen efter skottet vid Fredriksten. Den återfanns 1924 i ett grustag och har funnits på Hallands kulturhistoriska museum sedan 1932.",
  },
];
