/* Lesson 2 · Navigate A1 Units 3–4: Work · Places and things.
   Unit 3: jobs (-er / -or / -ist), yes/no questions (Do you…? Does she…?), Wh- questions, polite requests.
   Unit 4: places in town, rooms and furniture, prepositions of place, opposite adjectives,
   imperatives and directions.
   One long class: Part 1 = work and questions, Part 2 = places, where things are, directions. */
window.LESSON = {
  n: 2,
  title: "Work · Places and things",
  slides: [
    { t: "cover", tag: "Lesson 2 · Units 3–4", title: "Work · <span class='cy'>Places</span> and things", lead: "Navigate A1 · Units 3–4 · Ish, joylar va narsalar", chips: [["Siz qayerda ishlaysiz?", "peach"], ["Bank qayerda?", "mint"], ["To’g’riga yuring!", "skyb"]] },
    { t: "goals", items: [
      ["Talk about jobs", "What do you do? I’m a nurse.", "Kasbingiz nima? Men hamshiraman."],
      ["Ask questions with do / does", "Does she work at night?", "U kechasi ishlaydimi?"],
      ["Say where things are and give directions", "The bank is next to the café. Turn left.", "Bank kafe yonida. Chapga buriling."] ] },
    { t: "spot", bg: "yel", title: "Warm-up: guess the job!", sub: "The teacher says 3 clues. You say: “Is he a…?”", size: 46,
      cards: [{ t: "👩‍⚕️", uz: "shifokor?" }, { t: "👨‍🍳", uz: "oshpaz?" }, { t: "👮", uz: "politsiyachi?" }, { t: "👩‍🏫", uz: "o’qituvchi?" }, { t: "🚕", uz: "haydovchi?" }, { t: "👩‍💻", uz: "dasturchi?" }] },

    /* ---------- PART 1 · JOBS ---------- */
    { t: "words", eb: "New words · Yangi so’zlar", title: "Jobs", tint: "skyb", items: [
      ["doctor / nurse", "shifokor / hamshira", "My sister is a <span class=\"hl\">nurse</span>. She works in a hospital.", "job"],
      ["teacher", "o’qituvchi", "He’s a <span class=\"hl\">teacher</span> at School 21.", "job"],
      ["driver", "haydovchi", "My uncle is a taxi <span class=\"hl\">driver</span>.", "job"],
      ["shop assistant", "sotuvchi", "She’s a <span class=\"hl\">shop assistant</span> in a clothes shop.", "job"],
      ["engineer", "muhandis", "Is your husband an <span class=\"hl\">engineer</span>?", "job"],
      ["accountant", "buxgalter", "I’m an <span class=\"hl\">accountant</span>. I work with numbers.", "job"] ] },
    { t: "cols", eb: "Making jobs", title: "Verb + er / or / ist", menu: "Jobs: -er, -or, -ist", cols: [
      { bg: "mint", label: "-er", lc: "g", fs: 40, lines: ["teach → teach<span class='ca'>er</span>", "drive → driv<span class='ca'>er</span>", "build → build<span class='ca'>er</span>"], uz: "Fe’l + -er = shu ishni qiladigan odam." },
      { bg: "skyb", label: "-or", lc: "b", fs: 40, lines: ["act → act<span class='ca'>or</span>", "direct → direct<span class='ca'>or</span>", "translate → translat<span class='ca'>or</span>"] },
      { bg: "peach", label: "-ist", lc: "r", fs: 40, lines: ["dentist", "journalist", "artist"], uz: "tish shifokori · jurnalist · rassom" } ],
      notes: ["a teacher · an engineer · an actor", "What do you do? = What’s your job?"] },
    { t: "words", eb: "New words · Yangi so’zlar", title: "At work", tint: "mint", items: [
      ["work in an office", "ofisda ishlamoq", "I <span class=\"hl\">work in an office</span> in the city centre.", "work"],
      ["work from home", "uydan ishlamoq", "On Fridays she <span class=\"hl\">works from home</span>.", "work"],
      ["start / finish", "boshlamoq / tugatmoq", "We <span class=\"hl\">start</span> at nine and finish at six.", "work"],
      ["a boss", "boshliq", "My <span class=\"hl\">boss</span> is very kind.", "work"],
      ["earn money", "pul ishlamoq", "Does he <span class=\"hl\">earn</span> good money?", "work"],
      ["a day off", "dam olish kuni", "Sunday is my <span class=\"hl\">day off</span>.", "work"] ] },

    /* ---------- YES / NO QUESTIONS ---------- */
    { t: "formula", bg: "ink", eb: "Yes / no questions", title: "Do / Does + who + verb?", menu: "Do you…? Does she…?", rows: [
      { chips: [["Do", "peach"], ["you", "skyb"], ["work", "mint"], ["in a bank?", "butter"]], uz: "Siz bankda ishlaysizmi?" },
      { chips: [["Does", "peach"], ["she", "skyb"], ["like", "mint"], ["her job?", "butter"]], uz: "U ishini yoqtiradimi?" },
      { chips: [["Do", "peach"], ["they", "skyb"], ["live", "mint"], ["near here?", "butter"]], uz: "Ular shu yaqinda yashaydimi?" } ],
      notes: ["Does + verb with NO -s", "Does she works? ✗ → Does she work? ✓", "With to be: Are you a nurse? (no do!)"] },
    { t: "cols", eb: "Short answers · Qisqa javoblar", title: "Yes, I do. No, she doesn’t.", cols: [
      { bg: "skyb", label: "Question", lc: "b", fs: 38, lines: ["<span class='cw'>Do</span> you drive?", "<span class='cw'>Does</span> he work at night?", "<span class='cw'>Are</span> you a doctor?"] },
      { bg: "mint", label: "Yes", lc: "g", fs: 38, lines: ["Yes, I <span class='ca'>do</span>.", "Yes, he <span class='ca'>does</span>.", "Yes, I <span class='ca'>am</span>."] },
      { bg: "peach", label: "No", lc: "r", fs: 38, lines: ["No, I <span class='cn'>don’t</span>.", "No, he <span class='cn'>doesn’t</span>.", "No, I<span class='cn'>’m not</span>."] } ] },
    { t: "examples", eb: "Wh- questions", title: "What? Where? When? Who? How?", menu: "Wh- questions", items: [
      ["<span class='cw'>What</span> do you do?", "Kasbingiz nima?"],
      ["<span class='cw'>Where</span> does she work?", "U qayerda ishlaydi?"],
      ["<span class='cw'>When</span> do you start work?", "Ishni qachon boshlaysiz?"],
      ["<span class='cw'>How</span> do you go to work?", "Ishga qanday borasiz?"],
      ["<span class='cw'>Who</span> is your boss?", "Boshlig’ingiz kim?"],
      ["<span class='cw'>What time</span> does the shop open?", "Do’kon soat nechada ochiladi?"] ] },
    { t: "gaps", title: "Do, does, am, is or are?", sub: "Say the question. Tap to check.", w: 200, fs: 38, rows: [
      ["___ you like your job?", "Do"], ["___ your husband a driver?", "Is"], ["Where ___ your sister work?", "does"],
      ["___ they work from home?", "Do"], ["What time ___ you finish?", "do"], ["___ you a teacher?", "Are"] ] },
    { t: "cols", eb: "Polite requests · Iltimos", title: "Can I…? Could you…?", menu: "Making requests", cols: [
      { bg: "butter", label: "Asking", fs: 38, lines: ["<span class='cw'>Can I</span> have a coffee, please?", "<span class='cw'>Could you</span> help me, please?", "<span class='cw'>Can you</span> open the window?"], uz: "… olsam bo’ladimi? · … yordam bera olasizmi?" },
      { bg: "mint", label: "Yes", lc: "g", fs: 38, lines: ["Sure!", "Of course.", "Yes, no problem."] },
      { bg: "peach", label: "No (politely)", lc: "r", fs: 38, lines: ["Sorry, I can’t.", "I’m sorry, I’m busy now."] } ],
      notes: ["could = more polite than can", "Always say “please” 😊"] },
    { t: "spot", bg: "sky", title: "Job interview!", sub: "Pairs. A: ask 5 questions (What…? Where…? Do you…?). B: choose a job card and answer.", size: 46,
      cards: [{ t: "a nurse", uz: "hamshira" }, { t: "a taxi driver", uz: "taksi haydovchisi" }, { t: "a chef", uz: "oshpaz" }, { t: "an English teacher", uz: "ingliz tili o’qituvchisi" }, { t: "a shop assistant", uz: "sotuvchi" }, { t: "a journalist", uz: "jurnalist" }] },

    /* ---------- PART 2 · PLACES ---------- */
    { t: "words", eb: "Part 2 · New words · Yangi so’zlar", title: "Places in town", tint: "butter", items: [
      ["bank", "bank", "There’s a <span class=\"hl\">bank</span> on Navoi Street.", "place"],
      ["pharmacy", "dorixona", "Is there a <span class=\"hl\">pharmacy</span> near here?", "place"],
      ["supermarket", "supermarket", "I buy food at the <span class=\"hl\">supermarket</span>.", "place"],
      ["post office", "pochta", "The <span class=\"hl\">post office</span> opens at nine.", "place"],
      ["bus stop", "avtobus bekati", "Wait at the <span class=\"hl\">bus stop</span>.", "place"],
      ["museum", "muzey", "There are three <span class=\"hl\">museums</span> in our city.", "place"] ] },
    { t: "words", eb: "New words · Yangi so’zlar", title: "Rooms and furniture", tint: "skyb", items: [
      ["kitchen", "oshxona", "We have breakfast in the <span class=\"hl\">kitchen</span>.", "home"],
      ["living room", "mehmonxona", "The TV is in the <span class=\"hl\">living room</span>.", "home"],
      ["bedroom", "yotoqxona", "There are two <span class=\"hl\">bedrooms</span> in my flat.", "home"],
      ["sofa / armchair", "divan / kreslo", "The cat is on the <span class=\"hl\">sofa</span>.", "home"],
      ["wardrobe", "shkaf (kiyim)", "My clothes are in the <span class=\"hl\">wardrobe</span>.", "home"],
      ["shelf / shelves", "javon", "The books are on the <span class=\"hl\">shelf</span>.", "home"] ] },
    { t: "quad", eb: "Where is it? · Qayerda?", title: "Prepositions of place", menu: "In, on, under, next to…", items: [
      { bg: "peach", w: "📦🐱", label: "in = ichida", en: "The cat is in the box.", uz: "Mushuk qutining ichida." },
      { bg: "mint", w: "🐱<br>📦", label: "on = ustida", en: "The cat is on the box.", uz: "Mushuk qutining ustida." },
      { bg: "skyb", w: "📦<br>🐱", label: "under = ostida", en: "The cat is under the table.", uz: "Mushuk stolning ostida." },
      { bg: "butter", w: "📦🐱📦", label: "next to · between · opposite", en: "The bank is between the café and the pharmacy.", uz: "Bank kafe va dorixona orasida." } ] },
    { t: "gaps", title: "In, on, under, next to?", sub: "Look at your classroom. Tap to check.", w: 240, fs: 36, rows: [
      ["My phone is ___ my bag.", "in"], ["The book is ___ the desk.", "on"], ["My bag is ___ the chair.", "under"],
      ["Madina sits ___ Lola.", "next to"], ["The board is ___ the wall.", "on"], ["The pharmacy is ___ the bank and the café.", "between"] ] },
    { t: "cols", eb: "Opposites · Qarama-qarshi", title: "big ↔ small", menu: "Opposite adjectives", cols: [
      { bg: "mint", label: "😀", lc: "g", fs: 38, lines: ["big", "new", "cheap", "clean", "quiet"], uz: "katta · yangi · arzon · toza · tinch" },
      { bg: "peach", label: "😕", lc: "r", fs: 38, lines: ["small", "old", "expensive", "dirty", "noisy"], uz: "kichik · eski · qimmat · iflos · shovqinli" },
      { bg: "skyb", label: "In a sentence", lc: "b", fs: 34, lines: ["My flat is <span class='ca'>small</span> but <span class='ca'>clean</span>.", "It’s a <span class='ca'>new</span> car.", "The café is <span class='ca'>cheap</span>."] } ],
      notes: ["adjective + noun: a big house ✓ · a house big ✗", "No -s: two big houses (not bigs)"] },

    /* ---------- IMPERATIVES + DIRECTIONS ---------- */
    { t: "formula", bg: "ink", eb: "Imperatives · Buyruq", title: "Verb! · Don’t + verb!", menu: "Imperatives", rows: [
      { chips: [["Open", "mint"], ["your books,", "skyb"], ["please.", "butter"]], uz: "Kitoblaringizni oching, iltimos." },
      { chips: [["Turn", "mint"], ["left", "skyb"], ["at the bank.", "butter"]], uz: "Bank oldida chapga buriling." },
      { chips: [["Don’t", "peach"], ["park", "mint"], ["here!", "butter"]], uz: "Bu yerda mashina qo’ymang!" } ],
      notes: ["No “you”: Sit down! (not “You sit down!”)", "Add “please” to be polite"] },
    { t: "examples", eb: "Directions · Yo’l ko’rsatish", title: "Excuse me, where’s the bank?", menu: "Asking for directions", items: [
      ["<span class='cw'>Excuse me, where’s</span> the post office?", "Kechirasiz, pochta qayerda?"],
      ["<span class='ca'>Go straight on</span>.", "To’g’riga yuring."],
      ["<span class='ca'>Turn left</span> / <span class='ca'>turn right</span>.", "Chapga / o’ngga buriling."],
      ["It’s <span class='ca'>on the left</span>, next to the bank.", "U chap tomonda, bank yonida."],
      ["It’s <span class='ca'>opposite</span> the museum.", "U muzeyning qarshisida."],
      ["<span class='cw'>Is it far?</span> — No, it’s five minutes.", "Uzoqmi? — Yo’q, besh daqiqa."] ] },
    { t: "cols", eb: "Be careful! · Ehtiyot bo’ling!", title: "Common mistakes", menu: "Be careful!", cols: [
      { bg: "peach", label: "Wrong ✗", lc: "r", fs: 36, lines: ["<span class='cn'>You work</span> in a bank?", "Does she <span class='cn'>works</span> here?", "<span class='cn'>Do you are</span> a nurse?", "I am <span class='cn'>doctor</span>."] },
      { bg: "mint", label: "Right ✓", lc: "g", fs: 36, lines: ["<span class='ca'>Do you work</span> in a bank?", "Does she <span class='ca'>work</span> here?", "<span class='ca'>Are you</span> a nurse?", "I am <span class='ca'>a doctor</span>."] } ],
      notes: ["Jobs need a / an", "to be questions: no do / does"] },

    /* ---------- PRACTICE ---------- */
    { t: "quiz", bg: "yel", kind: "uz", title: "Quiz 1: say it in English", sub: "Students answer first. Tap to reveal.", rows: [
      ["Siz qayerda ishlaysiz?", "Where do you work?"],
      ["Opam hamshira. U kasalxonada ishlaydi.", "My sister is a nurse. She works in a hospital."],
      ["Bu yaqinda dorixona bormi?", "Is there a pharmacy near here?"],
      ["Chapga buriling. Bank o’ng tomonda.", "Turn left. The bank is on the right."],
      ["Kalitlarim stol ustida.", "My keys are on the table."] ] },
    { t: "quiz", kind: "en", title: "Quiz 2: make a question", sub: "Say the question. Tap to check.", fs: 38, rows: [
      ["She works in a bank. (Where…?)", "Where does she work?"],
      ["They start at eight. (What time…?)", "What time do they start?"],
      ["He drives a taxi. (yes/no)", "Does he drive a taxi?"],
      ["You are an engineer. (yes/no)", "Are you an engineer?"] ] },
    { t: "quiz", kind: "fix", title: "Find the mistake", sub: "Shout “Stop!” at the mistake. Tap to fix.", rows: [
      ["Where you work?", "Where do you work?"],
      ["Does your father works at night?", "Does your father work at night?"],
      ["She is nurse.", "She is a nurse."],
      ["The cat is in the sofa.", "The cat is on the sofa."] ] },
    { t: "quiz", kind: "fix", title: "Find the mistake: round 2", sub: "Harder ones! Tap to fix.", rows: [
      ["You don’t park here!", "Don’t park here!"],
      ["It’s a house very big.", "It’s a very big house."],
      ["Do you are a teacher?", "Are you a teacher?"],
      ["The bank is between the café.", "The bank is next to the café. / between the café and the shop."] ] },
    { t: "spot", bg: "sky", title: "Draw my room", sub: "Pairs. A describes a room in their home (There is… It’s next to…). B draws it. Then compare!", size: 44,
      cards: ["There is a … in my bedroom.", "It’s next to the…", "The … is on the…", "There are two…", "My room is small / big.", "Is there a…?"] },
    { t: "spot", bg: "yel", title: "Where is it?", sub: "Pairs. Use a map of your town (or draw one). A asks the way, B gives directions. Swap!", size: 44,
      cards: [{ t: "the bank", uz: "bank" }, { t: "the pharmacy", uz: "dorixona" }, { t: "the bus stop", uz: "bekat" }, { t: "the museum", uz: "muzey" }, { t: "the supermarket", uz: "supermarket" }, { t: "the post office", uz: "pochta" }] },

    /* ---------- GAMES ---------- */
    { t: "game", g: "mime", bg: "sky" },
    { t: "game", g: "board" },
    { t: "game", g: "wheel", bg: "sky" },
    { t: "game", g: "build" },
    { t: "game", g: "auction", bg: "ink" },
    { t: "check", items: ["say my job and ask about jobs", "ask yes/no questions with do / does and answer", "ask Wh- questions: What? Where? When? How?", "make polite requests: Can I…? Could you…?", "say where things are: in, on, under, next to, between", "give directions: go straight on, turn left"] },
    { t: "bye", chips: [["What do you do?", "peach"], ["It’s next to…", "mint"], ["Turn left!", "skyb"]] }
  ],
  games: {
    mime: [
      { cue: "a doctor", say: "Are you a doctor? — Yes, I am!" }, { cue: "a taxi driver", say: "Are you a taxi driver?" },
      { cue: "a chef", say: "Are you a chef?" }, { cue: "a teacher", say: "Are you a teacher?" },
      { cue: "a dentist", say: "Are you a dentist?" }, { cue: "a builder", say: "Are you a builder?" },
      { cue: "a singer", say: "Are you a singer?" }, { cue: "a police officer", say: "Are you a police officer?" },
      { cue: "Turn left!", say: "Turn left!" }, { cue: "Sit down!", say: "Sit down!" },
      { cue: "Don’t talk!", say: "Don’t talk!" }, { cue: "Open the door, please.", say: "Open the door, please." },
      { cue: "The cat is under the table.", say: "The cat is under the table!" }, { cue: "Go straight on!", say: "Go straight on!" }
    ],
    board: [
      { cat: "Jobs", qs: [["She works in a hospital. She’s a…", "nurse / doctor"], ["drive → ?", "driver"], ["a or an? ___ engineer, ___ teacher, ___ actor", "an · a · an"]] },
      { cat: "Do / does", qs: [["___ you like coffee?", "Do"], ["___ he work at night?", "Does"], ["Short answer (no): Does she drive?", "No, she doesn’t."]] },
      { cat: "Wh- questions", qs: [["___ do you live? — In Tashkent.", "Where"], ["___ time does the bank open?", "What"], ["Ask about the job: She is a nurse.", "What does she do?"]] },
      { cat: "Places", qs: [["You buy medicine at a…", "pharmacy"], ["You wait for the bus at a…", "bus stop"], ["Name 4 places in your town.", "bank, park, museum, bazaar… (any 4)"]] },
      { cat: "Where is it?", qs: [["The cat is ___ the box. (inside)", "in"], ["The bank is ___ the café and the shop.", "between"], ["Say where your phone is now.", "It’s in my bag / on the desk… (true)"]] },
      { cat: "Directions", qs: [["⬅️ = ?", "Turn left."], ["⬆️ = ?", "Go straight on."], ["Make it polite: Help me.", "Could you help me, please?"]] }
    ],
    wheel: [
      { name: "Jobs", tasks: ["Say your job (or your dream job) and where you work.", "Say 3 jobs with -er.", "Describe a job. The class guesses it.", "Say what your mother or father does."] },
      { name: "Questions", tasks: ["Ask a classmate 2 “Do you…?” questions.", "Ask the teacher 2 “Where / When…?” questions.", "Ask about a classmate’s friend: “Does he / she…?”", "Answer: “Do you work on Sundays?” in a full sentence."] },
      { name: "Requests", tasks: ["Ask for a coffee politely.", "Ask a classmate to open the window.", "Say no politely to a request.", "Ask the teacher to repeat, please."] },
      { name: "Home", tasks: ["Say 3 things in your kitchen.", "Say where your bed is (next to…).", "Describe your living room with 2 adjectives.", "Is there a sofa in your bedroom?"] },
      { name: "Town", tasks: ["Say 3 places near your home.", "Give directions from this room to the street.", "Ask: “Excuse me, where’s the…?”", "Say a place that is opposite your home."] },
      { name: "Opposites", tasks: ["Say the opposite: big, old, cheap.", "Say the opposite: clean, quiet, new.", "Describe your phone with 2 adjectives.", "Describe this classroom with 3 adjectives."] }
    ],
    build: [
      { w: ["What", "do", "you", "do"], e: "?" }, { w: ["Where", "does", "she", "work"], e: "?" }, { w: ["Does", "he", "work", "at", "night"], e: "?" },
      { w: ["Could", "you", "help", "me", "please"], e: "?" }, { w: ["The", "bank", "is", "next", "to", "the", "café"], e: "." },
      { w: ["Turn", "left", "at", "the", "museum"], e: "." }, { w: ["Is", "there", "a", "pharmacy", "near", "here"], e: "?" },
      { w: ["My", "flat", "is", "small", "but", "clean"], e: "." }, { w: ["Don’t", "park", "here"], e: "!" }
    ],
    auction: [
      { s: "My brother is a driver.", ok: true },
      { s: "Where you live?", ok: false, fix: "Where do you live?" },
      { s: "Does she work in a bank?", ok: true },
      { s: "He is engineer.", ok: false, fix: "He is an engineer." },
      { s: "Could you open the window, please?", ok: true },
      { s: "Does your sister likes her job?", ok: false, fix: "Does your sister like her job?" },
      { s: "The keys are on the table.", ok: true },
      { s: "It’s a car very new.", ok: false, fix: "It’s a very new car." },
      { s: "Turn right at the bus stop.", ok: true },
      { s: "Do you are a nurse?", ok: false, fix: "Are you a nurse?" },
      { s: "There are two bedrooms in my flat.", ok: true },
      { s: "You don’t smoke here!", ok: false, fix: "Don’t smoke here!" }
    ]
  }
};
