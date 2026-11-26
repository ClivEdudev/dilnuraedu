/* Lesson 1 · Navigate A1 Units 1–2: Your world · My day.
   Unit 1: to be, my / your / his / her, possessive ’s, a / an, there is / there are, countries, family.
   Unit 2: present simple (I / you / we / they and he / she + s), don’t / doesn’t, always / usually / sometimes / never,
   telling the time, daily activities.
   Taught in one long class (about 90 minutes): Part 1 = me and my family, Part 2 = my day. */
window.LESSON = {
  n: 1,
  title: "Your world · My day",
  slides: [
    { t: "cover", tag: "Lesson 1 · Units 1–2", title: "Your world · <span class='cy'>My day</span>", lead: "Navigate A1 · Units 1–2 · Men, oilam va kunim", chips: [["Men Toshkentdanman.", "peach"], ["Bu mening opam.", "mint"], ["Men har kuni ishlayman.", "skyb"]] },
    { t: "goals", items: [
      ["Say who you are and where you’re from", "I’m Madina. I’m from Uzbekistan.", "Men Madinaman. Men O’zbekistondanman."],
      ["Talk about your family", "This is my brother. His name is Aziz.", "Bu mening akam. Uning ismi Aziz."],
      ["Say what you do every day", "I get up at seven. She never drinks coffee.", "Men soat yettida turaman. U hech qachon qahva ichmaydi."] ] },
    { t: "spot", bg: "yel", title: "Warm-up: where are they from?", sub: "Pick a card. Say: “He’s from … He’s …” (country + nationality)", size: 46,
      cards: [{ t: "🇺🇿 Uzbekistan", uz: "Uzbek" }, { t: "🇹🇷 Turkey", uz: "Turkish" }, { t: "🇷🇺 Russia", uz: "Russian" }, { t: "🇬🇧 the UK", uz: "British" }, { t: "🇰🇷 South Korea", uz: "Korean" }, { t: "🇯🇵 Japan", uz: "Japanese" }] },

    /* ---------- PART 1 · TO BE ---------- */
    { t: "table", eb: "Part 1 · To be", title: "I am, you are, she is", menu: "To be: am / is / are", head: ["Who", "to be", "Short form", "Example", "Uzbek"], rows: [
      ["I", "<b class='ca'>am</b>", "I’m", "I’m a teacher.", "Men o’qituvchiman."],
      ["You", "<b class='ca'>are</b>", "you’re", "You’re a student.", "Siz talabasiz."],
      ["He / She / It", "<b class='ca'>is</b>", "he’s / she’s / it’s", "She’s from Samarkand.", "U Samarqanddan."],
      ["We", "<b class='ca'>are</b>", "we’re", "We’re in class.", "Biz darsdamiz."],
      ["They", "<b class='ca'>are</b>", "they’re", "They’re Korean.", "Ular koreyslar."] ],
      notes: ["Uzbek has no “am / is / are”: English always needs it!", "Men talaba ✗ → I am a student ✓"] },
    { t: "cols", eb: "To be", title: "Yes, no and questions", menu: "To be: no and questions", cols: [
      { bg: "mint", label: "Yes ✓", lc: "g", fs: 38, lines: ["I<span class='ca'>’m</span> from Tashkent.", "She<span class='ca'>’s</span> married.", "They<span class='ca'>’re</span> friends."] },
      { bg: "peach", label: "No ✗", lc: "r", fs: 38, lines: ["I<span class='cn'>’m not</span> from Bukhara.", "She <span class='cn'>isn’t</span> single.", "They <span class='cn'>aren’t</span> sisters."] },
      { bg: "skyb", label: "Question ?", lc: "b", fs: 38, lines: ["<span class='cw'>Are</span> you from Tashkent?", "<span class='cw'>Is</span> she married?", "<span class='cw'>Where are</span> they from?"] } ],
      notes: ["Yes, I am. · No, I’m not.", "Yes, she is. · No, she isn’t."] },
    { t: "words", eb: "New words · Yangi so’zlar", title: "Countries and nationalities", tint: "skyb", items: [
      ["Uzbekistan → Uzbek", "O’zbekiston → o’zbek", "I’m <span class=\"hl\">Uzbek</span>. I speak Uzbek and Russian.", "country"],
      ["Turkey → Turkish", "Turkiya → turk", "My friend is <span class=\"hl\">Turkish</span>. She’s from Istanbul.", "country"],
      ["the UK → British", "Buyuk Britaniya → britaniyalik", "The Navigate book is <span class=\"hl\">British</span>.", "country"],
      ["China → Chinese", "Xitoy → xitoylik", "My phone is <span class=\"hl\">Chinese</span>.", "country"],
      ["Germany → German", "Germaniya → nemis", "Is your car <span class=\"hl\">German</span>?", "country"],
      ["Kazakhstan → Kazakh", "Qozog’iston → qozoq", "They aren’t Uzbek. They’re <span class=\"hl\">Kazakh</span>.", "country"] ] },
    { t: "gaps", title: "Am, is or are?", sub: "Say the full sentence. Tap to check.", w: 200, fs: 38, rows: [
      ["I ___ from Namangan.", "am"], ["My parents ___ teachers.", "are"], ["Tokyo ___ in Japan.", "is"],
      ["___ you Turkish?", "Are"], ["We ___ not from Russia.", "are"], ["___ your sister married?", "Is"] ] },

    /* ---------- MY / YOUR / ’S ---------- */
    { t: "cols", eb: "My, your, his, her", title: "Whose is it?", menu: "My, your, his, her, ’s", cols: [
      { bg: "skyb", label: "I → my", lc: "b", fs: 38, lines: ["I → <span class='ca'>my</span> name", "you → <span class='ca'>your</span> name", "we → <span class='ca'>our</span> name"], uz: "mening · sizning · bizning" },
      { bg: "mint", label: "he / she", lc: "g", fs: 38, lines: ["he → <span class='ca'>his</span> name", "she → <span class='ca'>her</span> name", "they → <span class='ca'>their</span> name"], uz: "uning (erkak) · uning (ayol) · ularning" },
      { bg: "peach", label: "name + ’s", lc: "r", fs: 38, lines: ["Aziz<span class='ca'>’s</span> car", "my mother<span class='ca'>’s</span> name", "Lola<span class='ca'>’s</span> son"], uz: "Azizning mashinasi · onamning ismi" } ],
      notes: ["his = a man · her = a woman", "Uzbek “uning” = his OR her!"] },
    { t: "words", eb: "New words · Yangi so’zlar", title: "My family", tint: "mint", items: [
      ["mother / father", "ona / ota", "My <span class=\"hl\">mother</span>’s name is Gulnora.", "family"],
      ["sister / brother", "opa-singil / aka-uka", "Her <span class=\"hl\">brother</span> is a doctor.", "family"],
      ["wife / husband", "xotin / er", "My <span class=\"hl\">husband</span> is from Fergana.", "family"],
      ["son / daughter", "o’g’il / qiz", "Their <span class=\"hl\">daughter</span> is six.", "family"],
      ["grandmother", "buvi", "My <span class=\"hl\">grandmother</span> is 80.", "family"],
      ["parents / children", "ota-ona / bolalar", "Are your <span class=\"hl\">parents</span> at home?", "family"] ] },
    { t: "gaps", title: "My, your, his, her or ’s?", sub: "Tap to check.", w: 220, fs: 36, rows: [
      ["This is Aziz. ___ wife is Madina.", "His"], ["This is Lola. ___ son is Bobur.", "Her"], ["I’m Dilnoza. ___ name is Dilnoza.", "My"],
      ["Where are you from? What’s ___ name?", "your"], ["Bobur is Lola___ son.", "’s"], ["We’re sisters. ___ parents are teachers.", "Our"] ] },
    { t: "spot", bg: "sky", title: "Show and tell: my family", sub: "Show a photo on your phone. Say 3 sentences. The class asks one question.", size: 46,
      cards: ["This is my…", "His / Her name is…", "He’s / She’s … years old.", "He’s / She’s from…", "He’s / She’s a …", "Is he / she married?"] },

    /* ---------- THERE IS / ARE + A / AN ---------- */
    { t: "formula", bg: "ink", eb: "There is · There are", title: "There is a… · There are two…", menu: "There is / there are", rows: [
      { chips: [["There is", "peach"], ["a", "butter"], ["bank", "mint"], ["in my street.", "skyb"]], uz: "Ko’chamda bank bor." },
      { chips: [["There is", "peach"], ["an", "butter"], ["airport", "mint"], ["in Tashkent.", "skyb"]], uz: "Toshkentda aeroport bor." },
      { chips: [["There are", "peach"], ["three", "butter"], ["children", "mint"], ["in my family.", "skyb"]], uz: "Oilamda uchta bola bor." } ],
      notes: ["one → there is · many → there are", "a + b, c, d… · an + a, e, i, o, u", "Is there…? · Are there…?"] },
    { t: "quad", eb: "Plurals · Ko’plik", title: "One → many", items: [
      { bg: "peach", w: "+s", label: "a book → books", en: "There are two books.", uz: "Ikkita kitob bor." },
      { bg: "mint", w: "+es", label: "a bus → buses", en: "There are three buses.", uz: "Uchta avtobus bor." },
      { bg: "skyb", w: "y→ies", label: "a city → cities", en: "There are big cities in Uzbekistan.", uz: "O’zbekistonda katta shaharlar bor." },
      { bg: "butter", w: "!", label: "child → children · man → men · woman → women · person → people", en: "There are 20 people here.", uz: "Bu yerda 20 kishi bor." } ] },

    /* ---------- PART 2 · PRESENT SIMPLE ---------- */
    { t: "cols", eb: "Part 2 · Present simple", title: "Things I do every day", menu: "Present simple", cols: [
      { bg: "mint", label: "I / you / we / they", lc: "g", fs: 38, lines: ["I <span class='ca'>work</span> in a bank.", "We <span class='ca'>live</span> in Tashkent.", "They <span class='ca'>drink</span> green tea."], uz: "Fe’l o’zgarmaydi." },
      { bg: "peach", label: "he / she / it + s", lc: "r", fs: 38, lines: ["She <span class='ca'>works</span> in a bank.", "He <span class='ca'>lives</span> in Tashkent.", "My dad <span class='ca'>drinks</span> green tea."], uz: "U (u, u, u) → fe’lga -s qo’shiladi." },
      { bg: "butter", label: "Spelling", fs: 38, lines: ["go → go<span class='ca'>es</span> · do → do<span class='ca'>es</span>", "watch → watch<span class='ca'>es</span>", "study → stud<span class='ca'>ies</span> · have → <span class='ca'>has</span>"] } ],
      notes: ["Every day, every week, on Mondays → present simple", "Uzbek: -aman / -adi (ishlayman, ishlaydi)"] },
    { t: "words", eb: "New words · Yangi so’zlar", title: "My day", tint: "butter", items: [
      ["get up", "o’rnidan turmoq", "I <span class=\"hl\">get up</span> at seven o’clock.", "daily"],
      ["have breakfast", "nonushta qilmoq", "We <span class=\"hl\">have breakfast</span> at home.", "daily"],
      ["go to work", "ishga bormoq", "My husband <span class=\"hl\">goes to work</span> by bus.", "daily"],
      ["finish work", "ishni tugatmoq", "She <span class=\"hl\">finishes work</span> at five.", "daily"],
      ["cook dinner", "kechki ovqat pishirmoq", "My mum <span class=\"hl\">cooks dinner</span> every day.", "daily"],
      ["go to bed", "uxlashga yotmoq", "The children <span class=\"hl\">go to bed</span> at nine.", "daily"] ] },
    { t: "quad", eb: "Telling the time · Vaqt", title: "What time is it?", items: [
      { bg: "peach", w: "7:00", label: "seven o’clock", en: "I get up at seven o’clock.", uz: "Soat yettida turaman." },
      { bg: "mint", w: "7:30", label: "half past seven", en: "I have breakfast at half past seven.", uz: "Yetti yarimda nonushta qilaman." },
      { bg: "skyb", w: "8:15", label: "quarter past eight", en: "The bus comes at quarter past eight.", uz: "Avtobus sakkizdan o’n beshda keladi." },
      { bg: "butter", w: "8:45", label: "quarter to nine", en: "I start work at quarter to nine.", uz: "To’qqizga o’n besh daqiqa qolganda ishni boshlayman." } ] },
    { t: "gaps", title: "Add -s or not?", sub: "Say the sentence. Tap to check.", w: 260, fs: 36, rows: [
      ["She ___ (live) in Andijan.", "lives"], ["I ___ (work) in a hospital.", "work"], ["My son ___ (go) to school.", "goes"],
      ["We ___ (have) breakfast at 8.", "have"], ["Aziz ___ (watch) TV at night.", "watches"], ["My sister ___ (study) English.", "studies"] ] },

    /* ---------- NEGATIVE ---------- */
    { t: "formula", bg: "ink", eb: "Negative · Inkor", title: "don’t / doesn’t + verb", rows: [
      { chips: [["I", "skyb"], ["don’t", "peach"], ["drink", "mint"], ["coffee.", "butter"]], uz: "Men qahva ichmayman." },
      { chips: [["She", "skyb"], ["doesn’t", "peach"], ["work", "mint"], ["on Sundays.", "butter"]], uz: "U yakshanba kunlari ishlamaydi." },
      { chips: [["They", "skyb"], ["don’t", "peach"], ["live", "mint"], ["here.", "butter"]], uz: "Ular bu yerda yashashmaydi." } ],
      notes: ["doesn’t + verb with NO -s", "She doesn’t works ✗ → She doesn’t work ✓"] },
    { t: "examples", eb: "Negative", title: "Examples: no sentences", items: [
      ["I <span class='cn'>don’t</span> get up early on Saturdays.", "Shanba kunlari erta turmayman."],
      ["My husband <span class='cn'>doesn’t</span> cook.", "Erim ovqat pishirmaydi."],
      ["We <span class='cn'>don’t</span> watch TV in the morning.", "Biz ertalab televizor ko’rmaymiz."],
      ["Lola <span class='cn'>doesn’t</span> eat meat.", "Lola go’sht yemaydi."],
      ["My children <span class='cn'>don’t</span> like milk.", "Bolalarim sutni yoqtirishmaydi."],
      ["He <span class='cn'>doesn’t</span> have breakfast.", "U nonushta qilmaydi."] ] },

    /* ---------- HOW OFTEN ---------- */
    { t: "cols", eb: "How often? · Qanchalik tez-tez?", title: "always, usually, sometimes, never", menu: "Adverbs of frequency", cols: [
      { bg: "mint", label: "100% → 0%", lc: "g", fs: 36, lines: ["always ●●●●", "usually ●●●○", "sometimes ●●○○", "never ○○○○"], uz: "doim · odatda · ba’zan · hech qachon" },
      { bg: "skyb", label: "Before the verb", lc: "b", fs: 36, lines: ["I <span class='ca'>always</span> drink tea.", "She <span class='ca'>usually</span> walks to work.", "We <span class='ca'>never</span> eat fast food."] },
      { bg: "peach", label: "After am / is / are", lc: "r", fs: 36, lines: ["I’m <span class='ca'>always</span> tired.", "He’s <span class='ca'>never</span> late.", "They’re <span class='ca'>sometimes</span> busy."] } ],
      notes: ["never = no “not”: I never drink coffee ✓ · I don’t never ✗"] },
    { t: "cols", eb: "Be careful! · Ehtiyot bo’ling!", title: "Common mistakes", menu: "Be careful!", cols: [
      { bg: "peach", label: "Wrong ✗", lc: "r", fs: 36, lines: ["I <span class='cn'>student</span>.", "She <span class='cn'>work</span> in a bank.", "He <span class='cn'>don’t</span> like tea.", "This is Aziz. <span class='cn'>Her</span> car is new."] },
      { bg: "mint", label: "Right ✓", lc: "g", fs: 36, lines: ["I <span class='ca'>am</span> a student.", "She <span class='ca'>works</span> in a bank.", "He <span class='ca'>doesn’t</span> like tea.", "This is Aziz. <span class='ca'>His</span> car is new."] } ],
      notes: ["to be is never missing", "he / she → -s, doesn’t", "his = man · her = woman"] },

    /* ---------- PRACTICE ---------- */
    { t: "quiz", bg: "yel", kind: "uz", title: "Quiz 1: say it in English", sub: "Students answer first. Tap to reveal.", rows: [
      ["Men Farg’onadanman.", "I’m from Fergana."],
      ["Uning (ayol) eri shifokor.", "Her husband is a doctor."],
      ["U soat yettida turadi.", "He gets up at seven o’clock."],
      ["Men hech qachon qahva ichmayman.", "I never drink coffee."],
      ["Oilamda beshta odam bor.", "There are five people in my family."] ] },
    { t: "quiz", kind: "en", title: "Quiz 2: make it negative", sub: "Say it with not / don’t / doesn’t. Tap to check.", fs: 38, rows: [
      ["She is married.", "She isn’t married."],
      ["I work on Saturdays.", "I don’t work on Saturdays."],
      ["My son plays football.", "My son doesn’t play football."],
      ["They are from Turkey.", "They aren’t from Turkey."] ] },
    { t: "quiz", kind: "fix", title: "Find the mistake", sub: "Shout “Stop!” at the mistake. Tap to fix.", rows: [
      ["My sister teacher.", "My sister is a teacher."],
      ["He live in Bukhara.", "He lives in Bukhara."],
      ["There is two banks in my street.", "There are two banks in my street."],
      ["She doesn’t drinks tea.", "She doesn’t drink tea."] ] },
    { t: "quiz", kind: "fix", title: "Find the mistake: round 2", sub: "Harder ones! Tap to fix.", rows: [
      ["I go always to work by bus.", "I always go to work by bus."],
      ["This is Lola. His son is five.", "This is Lola. Her son is five."],
      ["She is a engineer.", "She is an engineer."],
      ["We don’t never eat meat.", "We never eat meat."] ] },
    { t: "spot", bg: "sky", title: "Find someone who…", sub: "Stand up. Ask: “Do you…?” or “Are you…?” Find a name for each card!", size: 44,
      cards: ["…always gets up before 7", "…is from another city", "…never drinks coffee", "…has two brothers", "…cooks dinner every day", "…is married"] },
    { t: "spot", bg: "yel", title: "My perfect day", sub: "Pairs. Tell your partner about your day: 5 sentences with times. Then tell the class about your partner’s day (with -s!).", size: 44,
      cards: [{ t: "I get up at…", uz: "…da turaman" }, { t: "I usually have…", uz: "odatda … qilaman" }, { t: "I never…", uz: "hech qachon…" }, { t: "She gets up at…", uz: "U … da turadi" }, { t: "He doesn’t…", uz: "U … maydi" }, { t: "They sometimes…", uz: "Ular ba’zan…" }] },

    /* ---------- GAMES ---------- */
    { t: "game", g: "mime", bg: "sky" },
    { t: "game", g: "board" },
    { t: "game", g: "wheel", bg: "sky" },
    { t: "game", g: "build" },
    { t: "game", g: "auction", bg: "ink" },
    { t: "check", items: ["say who I am and where I’m from (am / is / are)", "use my, your, his, her and ’s", "use there is / there are, a / an and plurals", "say what I do every day (he / she + s)", "use don’t / doesn’t", "say how often: always, usually, sometimes, never"] },
    { t: "bye", chips: [["I’m from…", "peach"], ["She works…", "mint"], ["I never…", "skyb"]] }
  ],
  games: {
    mime: [
      { cue: "get up", say: "You get up! / She gets up at seven." }, { cue: "have breakfast", say: "You have breakfast!" },
      { cue: "go to work by bus", say: "You go to work by bus!" }, { cue: "cook dinner", say: "You cook dinner! / He cooks dinner." },
      { cue: "drink tea", say: "You drink tea!" }, { cue: "go to bed", say: "You go to bed!" },
      { cue: "watch TV", say: "You watch TV! / She watches TV." }, { cue: "read a book", say: "You read a book!" },
      { cue: "brush your teeth", say: "You brush your teeth!" }, { cue: "have a shower", say: "You have a shower!" },
      { cue: "take a photo", say: "You take a photo!" }, { cue: "a grandmother", say: "You are a grandmother!" },
      { cue: "a teacher", say: "You are a teacher!" }, { cue: "a baby", say: "You are a baby!" }
    ],
    board: [
      { cat: "To be", qs: [["I ___ from Tashkent.", "am"], ["My parents ___ doctors.", "are"], ["Make a question: She is married.", "Is she married?"]] },
      { cat: "Countries", qs: [["Turkey → nationality?", "Turkish"], ["German → country?", "Germany"], ["Say 3 nationalities with -ese or -ish.", "Chinese, Japanese · Turkish, British, English…"]] },
      { cat: "Family", qs: [["My mother’s mother is my…", "grandmother"], ["My mother’s husband is my…", "father"], ["Aziz → ___ wife · Lola → ___ husband", "his · her"]] },
      { cat: "There is / are", qs: [["There ___ a bank near here.", "is"], ["There ___ ten people in the room.", "are"], ["a or an? ___ airport, ___ city, ___ apple", "an · a · an"]] },
      { cat: "My day", qs: [["She ___ (get) up at 7.", "gets"], ["Negative: He drinks coffee.", "He doesn’t drink coffee."], ["Say the time: 8:45", "quarter to nine"]] },
      { cat: "How often?", qs: [["0% = ?", "never"], ["Put it in: I drink tea. (always)", "I always drink tea."], ["Put it in: He is late. (never)", "He is never late."]] }
    ],
    wheel: [
      { name: "Me", tasks: ["Say your name, age and city.", "Say where you are from and your nationality.", "Say 2 things you aren’t.", "Spell your name and your city."] },
      { name: "Family", tasks: ["Say 3 people in your family and their names.", "Talk about your mother: name, job, city.", "Use his and her in two sentences.", "Ask a classmate 2 questions about their family."] },
      { name: "My day", tasks: ["Say 3 things you do every morning, with times.", "Say what your best friend does every day (with -s!).", "Say 2 things you don’t do on Sundays.", "Tell your evening from 6 to 11."] },
      { name: "How often?", tasks: ["Say something you always do.", "Say something you never do.", "Say something your mother usually does.", "Ask: “Do you ever…?” to a classmate."] },
      { name: "Time", tasks: ["What time is it now?", "Say: 7:30, 9:15, 4:45.", "What time do you go to bed?", "What time does this class finish?"] },
      { name: "My town", tasks: ["There is… : say 3 things in your street.", "There are… : say 2 things in your city.", "Is there a park near your home?", "Say a / an + 4 things in this room."] }
    ],
    build: [
      { w: ["I’m", "from", "Samarkand"], e: "." }, { w: ["Where", "are", "you", "from"], e: "?" }, { w: ["Her", "husband", "is", "a", "doctor"], e: "." },
      { w: ["There", "are", "two", "banks", "in", "my", "street"], e: "." }, { w: ["She", "gets", "up", "at", "seven"], e: "." },
      { w: ["My", "son", "doesn’t", "like", "milk"], e: "." }, { w: ["I", "always", "drink", "green", "tea"], e: "." },
      { w: ["He", "is", "never", "late"], e: "." }, { w: ["What", "time", "is", "it"], e: "?" }
    ],
    auction: [
      { s: "I am from Uzbekistan.", ok: true },
      { s: "She teacher.", ok: false, fix: "She is a teacher." },
      { s: "This is Aziz. His wife is Madina.", ok: true },
      { s: "There is three people in my family.", ok: false, fix: "There are three people in my family." },
      { s: "My father works in a bank.", ok: true },
      { s: "He go to work by bus.", ok: false, fix: "He goes to work by bus." },
      { s: "We don’t eat meat.", ok: true },
      { s: "She doesn’t likes coffee.", ok: false, fix: "She doesn’t like coffee." },
      { s: "I usually get up at seven.", ok: true },
      { s: "I get up always early.", ok: false, fix: "I always get up early." },
      { s: "There is an airport in Tashkent.", ok: true },
      { s: "My sister studys English.", ok: false, fix: "My sister studies English." }
    ]
  }
};
