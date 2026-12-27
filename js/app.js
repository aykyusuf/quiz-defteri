// Quiz Defteri: uygulama mantığı.
// Hangi sayfanın çizileceğine adres çubuğundaki "#"'den sonraki kısım karar verir (hash routing):
// "#/" ve "#/all/yeni/3" soru sayfası, "#/quiz/yeni-3" tek tek çözme, "#/exam" deneme gibi.
// Soru sayfası ana sayfadır: Oku cevapları gösterir, Çöz aynı sayfada cevaplatır.
// "Quizi başlat" ve deneme aynı tek soruluk ekranı kullanır.

const DATA = window.QUIZ_DATA;
const app = document.getElementById("app");
const root = document.documentElement;
const LETTERS = "abcd";

// ===== Veriye hızlı erişim =====
// "eski-4" -> quiz, "eski-4-12" -> soru; her soru kendi quizini, her quiz kendi kaynağını bilir
const quizById = {};
const questionById = {};
for (const source of DATA.sources) {
  for (const quiz of source.quizzes) {
    quiz.source = source;
    quizById[quiz.id] = quiz;
    for (const q of quiz.questions) {
      q.quiz = quiz;
      questionById[q.id] = q;
    }
  }
}
const allQuizzes = DATA.sources.flatMap((s) => s.quizzes);
const idsOf = (quizzes) => quizzes.flatMap((quiz) => quiz.questions.map((q) => q.id));
const TOTAL = idsOf(allQuizzes).length;
const chapterCount = DATA.sources[0].quizzes.length;
const sourceById = (id) => DATA.sources.find((s) => s.id === id);

// Seçime uyan quizler, bölüm bölüm (aynı bölümün yenisi ve eskisi arka arkaya). set: "all" ikisi, chapter: 0 hepsi
const quizzesIn = (set, chapter) => Array.from({ length: chapterCount }, (_, c) => c + 1)
  .filter((c) => !chapter || c === chapter)
  .flatMap((c) => DATA.sources.filter((s) => set === "all" || s.id === set)
    .flatMap((s) => s.quizzes.filter((quiz) => quiz.chapter === c)));
const chapterTitle = (set, chapter) => quizzesIn(set, chapter)[0].title;

// ===== Kayıt (localStorage) =====
// answers: her sorunun son sonucu, pos: her listede kalınan soru, order: karıştırılmış
// listelerin sırası, exam: süren ya da biten son deneme, marked: işaretlenen sorular
const STORE_KEY = "quiz-defteri";
const store = loadStore();
refreshAnswers();

function loadStore() {
  const empty = { answers: {}, pos: {}, order: {}, exam: null, marked: {} };
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(STORE_KEY)) };
  } catch (e) {
    return empty;
  }
}

// Cevap anahtarı sonradan düzeltilmiş olabilir: seçilen şık kayıtlıysa doğruluğu yeniden hesapla
function refreshAnswers() {
  for (const [id, a] of Object.entries(store.answers)) {
    if (questionById[id] && a.choice != null) a.correct = a.choice === questionById[id].answer;
  }
}

function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {}
}

// "Yeniden çöz" denen sorular: yeni cevap gelene kadar eski cevap kayıtta durur ama gösterilmez
const reopened = new Set();

function record(qid, correct, choice) {
  store.answers[qid] = choice == null ? { correct } : { correct, choice };
  reopened.delete(qid);
  save();
}

const wrongIds = () =>
  Object.keys(store.answers).filter((id) => questionById[id] && !store.answers[id].correct);
const solvedCount = () => Object.keys(store.answers).filter((id) => questionById[id]).length;
const markedIds = () => Object.keys(store.marked).filter((id) => questionById[id]);

function toggleMark(id) {
  if (store.marked[id]) delete store.marked[id];
  else store.marked[id] = true;
  save();
}

function tally(ids) {
  const t = { ok: 0, bad: 0, done: 0, all: ids.length };
  for (const id of ids) if (store.answers[id]) t[store.answers[id].correct ? "ok" : "bad"]++;
  t.done = t.ok + t.bad;
  return t;
}

// Küçük, kaybolsa da olur kayıtlar (son bakılan bölüm, açık liste, sayfadaki yer)
const readJson = (area, key) => { try { return JSON.parse(window[area].getItem(key)); } catch (e) { return null; } };
const writeJson = (area, key, value) => { try { window[area].setItem(key, JSON.stringify(value)); } catch (e) {} };

// ===== Yardımcılar =====

// Soru metinleri HTML'e yazılmadan önce < > & " karakterleri zararsız hale getirilir
function esc(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Fisher–Yates karıştırma: her sıralama eşit olasılıkla çıkar
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function formatTime(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const pad = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(sec % 60)}` : `${m}:${pad(sec % 60)}`;
}

const shortSource = (quiz) => quiz.source.title.split(" ")[0]; // "Yeni Quizler" -> "Yeni"
const quizName = (quiz) => `${shortSource(quiz)} quiz, ${quiz.chapter}. ${esc(quiz.title)}`;

// İkonlar index.html'deki <symbol> listesinden gelir
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const srOnly = (text) => `<span class="sr-only">${text}</span>`;
const optionTags = (list, selected) => list.map(([value, label]) =>
  `<option value="${value}" ${value === selected ? "selected" : ""}>${esc(label)}</option>`).join("");
const chapterOptions = (set) => Array.from({ length: chapterCount }, (_, c) => [c + 1, `${c + 1}. ${chapterTitle(set, c + 1)}`]);

const phone = matchMedia("(max-width: 860px)");
// Hareket tercihi işlem anında okunur; ayar sayfa açıkken değişebilir
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const visible = (el) => !!el && el.getClientRects().length > 0;

// ===== Pencereler =====
let openDialog = null;
function showDialog(className, labelId, html) {
  openDialog?.close();
  const dlg = document.createElement("dialog");
  dlg.className = className;
  dlg.setAttribute("aria-labelledby", labelId);
  dlg.innerHTML = html;
  document.body.append(dlg);
  openDialog = dlg;
  dlg.addEventListener("close", () => {
    if (openDialog === dlg) openDialog = null;
    dlg.remove();
  }, { once: true });
  dlg.showModal();
  return dlg;
}

// Tarayıcının confirm() kutusu yerine sayfa içi onay penceresi; Promise<boolean> döner
function ask(message, okLabel = "Evet", cancelLabel = "Vazgeç") {
  const dlg = showDialog("ask", "ask-text", `<form method="dialog">
    <p id="ask-text">${esc(message)}</p>
    <div class="row end">
      <button class="btn second" value="no" autofocus>${esc(cancelLabel)}</button>
      <button class="btn main" value="yes">${esc(okLabel)}</button>
    </div></form>`);
  return new Promise((resolve) => dlg.addEventListener("close", () => resolve(dlg.returnValue === "yes"), { once: true }));
}

// ===== Arama =====
// Büyük/küçük harf ve Türkçe harf farkı sayılmaz. Harfler bire bir çevrilir: kopyanın uzunluğu
// aslıyla aynıdır, bulunan yer asıl metinde de geçerlidir.
const FOLD = { ğ: "g", ü: "u", ş: "s", ı: "i", ö: "o", ç: "c", â: "a", î: "i", û: "u" };
const fold = (text) => text.toLocaleLowerCase("tr").replace(/[ğüşıöçâîû]/g, (c) => FOLD[c]);
const searchCopies = new Map();
function searchCopy(text) {
  let copy = searchCopies.get(text);
  if (copy == null) searchCopies.set(text, copy = fold(text.normalize("NFC")));
  return copy;
}

// tek harf aranmaz: neredeyse her soruda geçer
const searchKey = (typed) => (typed.trim().length > 1 ? fold(typed.trim().normalize("NFC")) : "");
const findQuestions = (set, chapter, find) => quizzesIn(set, chapter).flatMap((quiz) => quiz.questions.filter((q) =>
  [q.text, ...q.options, q.explanation, q.uncertainNote || ""].some((t) => searchCopy(t).includes(find))));

// Eşleşen parçaları <mark> içine alır; her parça ayrı ayrı esc() edilir
function markMatches(raw, find) {
  const text = raw.normalize("NFC");
  const copy = searchCopy(raw);
  let html = "", from = 0;
  for (let at; (at = copy.indexOf(find, from)) >= 0; from = at + find.length) {
    html += `${esc(text.slice(from, at))}<mark>${esc(text.slice(at, at + find.length))}</mark>`;
  }
  return html + esc(text.slice(from));
}

// ===== Listelerdeki soru (soru sayfası ve sonuç dökümü) =====
// o.mode: "read" cevaplı, "solve" sayfada çözülür, "review" sonuç dökümü
// o.no: soldaki numara, o.choice: dökümde verilen cevap, o.find: aranan metin, o.from: nereden geldiği yazsın

const peeked = new Set(); // Çöz'de cevabına kaydetmeden bakılan sorular

function uncertainHtml(q, text = esc) {
  if (!q.uncertain) return "";
  return `<p class="uncertain">${icon("alert-triangle")}<span>Kontrol et: bu cevap kesin değil.${q.uncertainNote ? ` ${text(q.uncertainNote)}` : ""}</span></p>`;
}

function qaHtml(q, o) {
  const text = o.find ? (t) => markMatches(t, o.find) : esc;
  const saved = o.mode === "solve" && !reopened.has(q.id) ? store.answers[q.id] : null;
  const peek = o.mode === "solve" && !saved && peeked.has(q.id);
  const shown = o.mode !== "solve" || !!saved || peek;
  let body = "";

  if (q.type === "open") {
    if (shown) body += `<div class="model"><p class="label">Örnek cevap</p><p class="explanation">${text(q.explanation)}</p></div>`;
    if (saved) body += `<p class="self">${saved.correct ? "Bildim dedin." : "Bilemedim dedin."}</p>`;
    else if (peek) body += `<div class="row"><button type="button" class="btn second" data-action="page-known">Bildim</button>
      <button type="button" class="btn second" data-action="page-unknown">Bilemedim</button></div>`;
  } else if (o.mode === "solve" && !peek) {
    body += `<div class="picks">${q.options.map((option, k) => {
      const cls = !saved ? "" : k === q.answer ? "ok" : k === saved.choice ? "bad" : "";
      return `<button type="button" class="pick ${cls}" data-action="page-pick" data-k="${k}" ${saved ? "disabled" : ""}>
        <span class="letter">${LETTERS[k]})</span><span class="txt">${text(option)}</span>${
        cls ? icon(cls === "ok" ? "check" : "x") + srOnly(cls === "ok" ? "Doğru cevap" : "Senin cevabın, yanlış") : ""}</button>`;
    }).join("")}</div>`;
    if (saved && saved.choice == null) body += `<p class="self">Bu soruyu daha önce ${saved.correct ? "doğru" : "yanlış"} yapmıştın.</p>`;
  } else {
    body += `<ol class="opts">${q.options.map((option, k) => {
      const right = k === q.answer;
      const picked = o.mode === "review" && k === o.choice;
      const miss = picked && !right;
      return `<li class="${right ? "right" : ""}${miss ? "miss" : ""}"><span class="letter">${LETTERS[k]})</span><span class="txt">${text(option)}</span>${
        right ? icon("check") + srOnly(picked ? "Doğru cevap, senin cevabın" : "Doğru cevap") : miss ? icon("x") + srOnly("Senin cevabın") : ""}</li>`;
    }).join("")}</ol>`;
    if (o.mode === "review" && o.choice == null) body += `<p class="self">Boş bıraktın.</p>`;
  }
  if (shown && q.type !== "open" && q.explanation) body += `<p class="explanation">${text(q.explanation)}</p>`;
  if (shown) body += uncertainHtml(q, text);
  else if (o.find && ![q.text, ...q.options].some((t) => searchCopy(t).includes(o.find))) body += `<p class="self">Aradığın kelime cevapta geçiyor.</p>`;

  if (o.mode === "solve") {
    body += saved ? `<button type="button" class="link" data-action="page-redo">Yeniden çöz</button>`
      : `<button type="button" class="link" data-action="page-peek" aria-expanded="${peek}">${peek ? "Cevabı gizle" : "Cevabı göster"}</button>`;
  }
  const marked = !!store.marked[q.id];
  return `<article class="qa" data-id="${q.id}"><span class="qa-no">${o.no}</span>
    ${o.find || o.from ? `<p class="qa-from">${quizName(q.quiz)}</p>` : ""}<h3 class="qa-q">${text(q.text)}</h3>${body}
    <button type="button" class="bookmark" data-action="page-mark" aria-pressed="${marked}" aria-label="${o.no}. soruyu işaretle"
      title="${marked ? "İşareti kaldır" : "Soruyu işaretle"}">${icon("bookmark")}</button></article>`;
}

// ===== Yapraklar =====
// Sorular yaprak yaprak, sabit sütunlara dağıtılır: her yaprak bir ekran boyu, cevap açılınca
// hiçbir soru başka sütuna atlamaz. Boylar ölçülmez, metin uzunluğundan kestirilir.
const columnCount = () => (innerWidth >= 1700 ? 3 : innerWidth >= 1000 ? 2 : 1);

function guessHeight(q, mode, cols) {
  const perLine = phone.matches ? (innerWidth - 80) / 8.3 - 2 : (Math.min(innerWidth, 1824) - 190 - 56 * (cols - 1)) / cols / 8.3 - 9;
  const lines = (t, k = 1) => Math.ceil((t.length * k) / perLine);
  const solving = mode === "solve";
  const shown = !solving || (store.answers[q.id] && !reopened.has(q.id));
  return 34 + lines(q.text, 1.07) * 25 + (solving ? 36 : 0) + (q.uncertain && shown ? 40 : 0)
    + q.options.reduce((sum, o) => sum + (solving ? Math.max(45, lines(o) * 23 + 17) : lines(o) * 24 + 6), 0)
    + (shown ? lines(q.explanation) * 23 : 0);
}

// items: [{ q, no, choice }], head: ilk yaprağın başlığı
function sheetsHtml(items, head, o) {
  const cols = columnCount();
  const heights = items.map(({ q }) => guessHeight(q, o.mode, cols));
  const total = heights.reduce((a, b) => a + b, 0);
  const count = Math.max(1, Math.round(total / cols / 720));
  const limit = total / (count * cols);
  const columns = Array.from({ length: count * cols }, () => []);
  let sum = 0;
  items.forEach((item, i) => {
    const at = items.length <= cols ? i : Math.min(columns.length - 1, Math.floor((sum + heights[i] / 2) / limit));
    columns[at].push(qaHtml(item.q, { ...o, no: item.no, choice: item.choice }));
    sum += heights[i];
  });
  return Array.from({ length: count }, (_, s) => `<section class="sheet">${s ? "" : head}
    <div class="cols" style="--n:${cols}">${columns.slice(s * cols, (s + 1) * cols).map((c) => `<div class="col">${c.join("")}</div>`).join("")}</div></section>`).join("");
}

// ===== Tema (açık / koyu) =====
const currentTheme = () => root.dataset.theme || "light";
const themeLabel = () => (currentTheme() === "dark" ? "Açık temaya geç" : "Koyu temaya geç");
const themeButton = () => `<button type="button" class="btn theme" id="theme-toggle" data-action="theme" aria-label="${themeLabel()}" title="${themeLabel()}">${icon(currentTheme() === "dark" ? "sun" : "moon")}</button>`;

// ===== Soru sayfası (ana sayfa) =====
// Seçim adreste durur (#/all/yeni/3). "#/" en son bakılan bölümü açar.

const ALL_ROUTE = /^#\/all(?:\/(yeni|eski))?(?:\/(10|[1-9]))?$/;
const VIEW_KEY = "quiz-defteri-view";     // { set, chapter, mode }
const PLACE_KEY = "quiz-defteri-places";  // sayfada kalınan yer, sekme kapanınca silinir
const SETS = [["yeni", "Yeni sorular"], ["eski", "Eski sorular"], ["all", "İkisi"]];

const view = { set: "yeni", chapter: 0, mode: "read", query: "", before: null };
const places = readJson("sessionStorage", PLACE_KEY) || {};

// İlk açılışta: yarım kalan ilk yeni quiz, yoksa hiç başlanmamış ilk quiz
function firstChapter() {
  const state = DATA.sources[0].quizzes.map((quiz) => ({ chapter: quiz.chapter, ...tally(idsOf([quiz])) }));
  return (state.find((t) => t.done && t.done < t.all) || state.find((t) => !t.done) || state[0]).chapter;
}

function loadView() {
  const saved = readJson("localStorage", VIEW_KEY) || {};
  view.set = SETS.some(([id]) => id === saved.set) ? saved.set : "yeni";
  view.chapter = Number.isInteger(saved.chapter) && saved.chapter >= 0 && saved.chapter <= chapterCount ? saved.chapter : firstChapter();
  view.mode = saved.mode === "solve" ? "solve" : "read";
}
loadView();
const rememberView = () => writeJson("localStorage", VIEW_KEY, { set: view.set, chapter: view.chapter, mode: view.mode });

const viewHash = () => "#/all" + (view.set !== "all" ? `/${view.set}` : "") + (view.chapter ? `/${view.chapter}` : "");
const viewIds = () => (searchKey(view.query)
  ? findQuestions(view.set, view.chapter, searchKey(view.query)).map((q) => q.id)
  : idsOf(quizzesIn(view.set, view.chapter)));

// Seçimin quiz anahtarı: "Quizi başlat" ekranda ne varsa onu açar
function viewKey() {
  if (searchKey(view.query)) return `find:${view.set}:${view.chapter}:${view.query.trim()}`;
  if (!view.chapter) return `set:${view.set}`;
  return view.set === "all" ? `chapter:${view.chapter}` : `quiz:${quizzesIn(view.set, view.chapter)[0].id}`;
}

const onHome = () => !!app.querySelector(".home");
const placeName = () => `${view.set}/${view.chapter}`;
const topQuestion = () => {
  const edge = app.querySelector(".toolbar").getBoundingClientRect().bottom;
  return [...app.querySelectorAll(".qa")].find((el) => el.getBoundingClientRect().bottom > edge + 40);
};

// Sayfada kalınan yer soruya göre tutulur; yazı boyu ya da ekran değişse de aynı soruya dönülür
function keepPlace() {
  if (!onHome()) return;
  const el = scrollY > 40 && topQuestion();
  const place = { id: el ? el.dataset.id : null, top: el ? el.getBoundingClientRect().top : 0 };
  const { set, chapter, query, before } = view;
  if (query) places.search = { ...place, set, chapter, query, before };
  else {
    places[placeName()] = place;
    delete places.search;
  }
  writeJson("sessionStorage", PLACE_KEY, places);
}

function scrollToQuestion(id, top) {
  const el = id && app.querySelector(`.qa[data-id="${CSS.escape(id)}"]`);
  if (!el) return scrollTo(0, 0);
  // ekran dışındaki yaprakların boyu tahminidir; yaklaştıkça düzelir
  for (let i = 0; i < 4; i++) scrollBy(0, el.getBoundingClientRect().top - top);
}

function renderHome(set, chapter) {
  if (set) Object.assign(view, { set, chapter });
  else {
    const { mode } = view;
    loadView();
    view.mode = mode;
  }
  rememberView();
  // quizden aramaya dönülüyorsa arama olduğu gibi gelir
  const { search } = places;
  const searching = search?.before?.set === view.set && search.before.chapter === view.chapter;
  Object.assign(view, { query: "", before: null });
  if (searching) Object.assign(view, { set: search.set, chapter: search.chapter, query: search.query, before: search.before });
  const place = searching ? search : places[placeName()];
  if (!onHome()) {
    app.innerHTML = homeShell();
    // çubuk üste yapışınca bölüm seçimi de içine gelir
    const bar = app.querySelector(".toolbar");
    new IntersectionObserver(([e]) => bar.classList.toggle("stuck", !e.isIntersecting && e.boundingClientRect.top < 0))
      .observe(app.querySelector(".toolbar-top"));
  }
  app.querySelector("#all-q").value = view.query;
  openSearch(!!view.query, false);
  drawHome();
  // denemeden çıkınca ya da süre dolunca en üstteki deneme satırı görünsün
  if (examExpired || lastHash === "#/exam/run") scrollTo(0, 0);
  else scrollToQuestion(place?.id, place?.top);
}

const homeShell = () => `
  <section class="home">
    <header class="cover"><div class="wrap">
      <div class="cover-top">
        <p class="brand">BT Etiği<span> defteri</span></p>
        <button type="button" class="btn all-phone" data-action="all">${icon("book")}Tüm soruları oku</button>
        <a class="btn" href="#/exam">${icon("clock")}Denemeye gir</a>
        <a class="btn" href="#/wrong">${icon("pencil")}Yanlışlarımı çöz <span class="count" data-count="wrong"></span></a>
        <a class="btn" href="#/marked">${icon("bookmark")}İşaretlediklerimi çöz <span class="count" data-count="marked"></span></a>
        ${themeButton()}
      </div>
      <nav class="index" aria-label="Bölümler"><div class="chapters"></div>
        <button type="button" class="all-btn" data-action="all">${icon("book")}<span>Tüm soruları oku<small>${TOTAL} soru, cevaplarıyla</small></span></button></nav>
    </div></header>
    <div class="toolbar-top"></div>
    <div class="toolbar" role="region" aria-label="Okuma ve quiz"><div class="wrap">
      <div class="mode" role="group" aria-label="Görünüm">
        <button type="button" data-action="mode" data-mode="read">${icon("book")}<span>Oku<small>cevaplar açık</small></span></button>
        <button type="button" data-action="mode" data-mode="solve">${icon("pencil")}<span>Çöz<small>bu sayfada cevapla</small></span></button></div>
      <div class="sets" role="group" aria-label="Soru seti">${SETS.map(([id, label]) =>
        `<button type="button" data-action="set" data-set="${id}">${label}</button>`).join("")}</div>
      <div class="picker"><select class="select" data-action="chapter" aria-label="Bölüm seç"></select></div>
      <div class="search">${icon("search")}<input type="search" id="all-q" aria-label="Bütün sorularda ara" placeholder="${TOTAL} soruda ara" autocomplete="off" enterkeyhint="search">
        <button type="button" data-action="search-clear" aria-label="Aramayı temizle" hidden>${icon("x")}</button></div>
      <button type="button" class="search-open" data-action="search-open"></button>
      <div class="dock"><button type="button" class="start" data-action="start"></button>
        <button type="button" class="btn second more" data-action="more">${icon("pencil")}Diğer quizler</button></div>
    </div></div>
    <main class="wrap flow"></main>
  </section>`;

// Seçimle birlikte değişen düğmeler ve sayılar
function drawChrome() {
  app.querySelector(".mode").classList.toggle("solve", view.mode === "solve");
  const press = (selector, test) => app.querySelectorAll(selector).forEach((b) => b.setAttribute("aria-pressed", test(b)));
  press("[data-mode]", (b) => b.dataset.mode === view.mode);
  press(".sets [data-set]", (b) => b.dataset.set === view.set);
  press('[data-action="all"]', () => !view.chapter);
  app.querySelector(".chapters").innerHTML = chapterOptions(view.set).map(([c]) => {
    const t = tally(idsOf(quizzesIn(view.set, c)));
    return `<button type="button" data-action="go-chapter" data-chapter="${c}" aria-pressed="${view.chapter === c}"><b>${c}</b><span>${esc(chapterTitle(view.set, c))}${
      t.done ? `<small>${t.done === t.all ? "bitti" : `${t.done}/${t.all}`}</small>` : ""}</span></button>`;
  }).join("");
  app.querySelector(".picker select").innerHTML = optionTags([[0, "Tüm bölümler"], ...chapterOptions(view.set)], view.chapter);
  app.querySelector('[data-count="wrong"]').textContent = wrongIds().length;
  app.querySelector('[data-count="marked"]').textContent = markedIds().length;
  app.querySelector('[data-action="search-clear"]').hidden = !view.query;

  const ids = viewIds();
  const t = tally(ids);
  const [label, sub] = searchKey(view.query) ? ["Bulunanları çöz", `${t.all} soru, tek tek`]
    : !t.done ? ["Quizi başlat", `${t.all} soru, tek tek`]
    : t.done === t.all ? ["Quizi tekrar çöz", `${t.all} soru, bitti`]
    : ["Quize devam et", `${t.done}/${t.all} çözüldü`];
  const start = app.querySelector(".start");
  start.innerHTML = `${icon("player-play")}<span>${label}<small>${sub}</small></span>`;
  start.disabled = !t.all;
}

const quizKinds = (quiz) => {
  const has = (type) => quiz.questions.some((q) => q.type === type);
  return has("tf") ? `Doğru yanlış ve çoktan seçmeli${has("open") ? ", birkaç açık uçlu" : ""}.` : "Hepsi çoktan seçmeli.";
};
const printButton = () => `<button type="button" class="btn second square" data-action="print" aria-label="Yazdır" title="Yazdır">${icon("printer")}</button>`;

// Bir quizin başlığı. main: sayfada tek bölüm var, başlık sayfanın başlığıdır
function sheetHead(quiz, main) {
  const t = tally(idsOf([quiz]));
  const tag = main ? "h1" : "h2";
  return `<header class="sheet-head" data-quiz="${quiz.id}" data-main="${main ? 1 : ""}">
    <div><${tag} ${main ? 'tabindex="-1"' : ""}>${quiz.chapter}. ${esc(quiz.title)}</${tag}>
      <p>${shortSource(quiz)} quiz, ${t.all} soru. ${t.done ? `<span class="stat">${t.done === t.all ? "Bitti" : `${t.done} çözüldü`}: ${t.ok} doğru, ${t.bad} yanlış.</span>` : quizKinds(quiz)}</p></div>
    ${main ? "" : `<button type="button" class="btn second keep" data-action="start-quiz" data-key="quiz:${quiz.id}">${
      !t.done ? "Bu quizi başlat" : t.done === t.all ? "Tekrar çöz" : "Devam et"}</button>`}
    ${t.done && main ? `<button type="button" class="btn second" data-action="restart-quiz" data-key="quiz:${quiz.id}">Baştan başla</button>` : ""}
    <button type="button" class="btn second" data-action="shuffle-quiz" data-key="quiz:${quiz.id}">${icon("arrows-shuffle")}Karışık çöz</button>
    ${main ? printButton() : ""}
    ${quiz.summary ? `<details class="summary"><summary>Konu özeti</summary><p>${esc(quiz.summary)}</p></details>` : ""}</header>`;
}

// Yarım ya da süresi yeni dolmuş deneme
function examLineHtml() {
  const ex = store.exam;
  if (!ex) return "";
  if (ex.finishedAt) {
    return examExpired ? `<p class="exam-line"><span>Denemenin süresi doldu.</span><a class="btn second" href="#/exam/result">Sonucu gör</a></p>` : "";
  }
  const left = ex.duration ? Math.max(0, ex.duration - Math.floor((Date.now() - ex.startedAt) / 1000)) : null;
  return `<p class="exam-line"><span>Yarım deneme: ${Object.keys(ex.choices).length}/${ex.ids.length} cevaplandı${left != null ? `, ${formatTime(left)} kaldı` : ""}.</span>
    <a class="btn second" href="#/exam/run">Denemeye devam et</a></p>`;
}

function footHtml() {
  const solved = solvedCount();
  if (!solved && !markedIds().length && !store.exam) return "";
  return `<footer class="foot"><p>${TOTAL} sorunun ${solved} tanesini çözdün. İlerlemen bu tarayıcıda saklanır.</p>
    <button type="button" class="link" data-action="reset-progress">İlerlemeyi sıfırla</button></footer>`;
}

function drawHome(sweep = false) {
  drawChrome();
  const find = searchKey(view.query);
  const o = { mode: view.mode, find };
  const tip = view.mode === "solve" ? `<p class="tip">Şıkka bas, doğrusu hemen görünür. Tek tek, büyük yazıyla çözmek için quizi başlat.</p>` : "";
  let html = examLineHtml();
  if (find) {
    const list = findQuestions(view.set, view.chapter, find);
    const typed = esc(view.query.trim());
    html += list.length
      ? `<div class="intro"><h1 tabindex="-1" role="status">${list.length} soru bulundu</h1><p>Aranan: "${typed}"</p></div>${tip}${sheetsHtml(list.map((q) => ({ q, no: q.no })), "", o)}`
      : `<section class="sheet message none"><h1 tabindex="-1" role="status">"${typed}" için soru bulunamadı</h1><p>Daha kısa bir kelime dene ya da set ve bölüm seçimini genişlet.</p>
          <button type="button" class="btn main" data-action="search-reset">Aramayı temizle</button></section>`;
  } else {
    const quizzes = quizzesIn(view.set, view.chapter);
    const main = quizzes.length === 1;
    if (!main) {
      const size = (id) => idsOf(sourceById(id).quizzes).length;
      html += `<div class="intro"><h1 tabindex="-1">${view.chapter ? `${view.chapter}. ${esc(chapterTitle(view.set, view.chapter))}` : `Tüm sorular${view.mode === "read" ? " ve cevapları" : ""}`}</h1>
        <p>${view.chapter ? `Yeni ve eski quiz, ${idsOf(quizzes).length} soru.`
          : view.set === "all" ? `${chapterCount} bölüm, ${TOTAL} soru. Yeni sette ${size("yeni")}, eski sette ${size("eski")} soru var.`
          : `${chapterCount} bölüm, ${idsOf(quizzes).length} soru.`}</p>
        <button type="button" class="btn second" data-action="shuffle-quiz" data-key="${view.chapter ? viewKey() : `mix:${view.set}`}">${icon("arrows-shuffle")}Karışık çöz</button>${printButton()}</div>`;
    }
    html += tip + quizzes.map((quiz) => sheetsHtml(quiz.questions.map((q) => ({ q, no: q.no })), sheetHead(quiz, main), o)).join("");
    if (view.chapter) {
      const next = view.chapter + 1;
      html += `<div class="flow-end"><p>${view.chapter}. bölümün sonu</p>
        <button type="button" class="btn second" data-action="to-top">Başa dön</button>
        ${view.chapter < chapterCount ? `<button type="button" class="btn main" data-action="go-chapter" data-chapter="${next}">${next}. bölüme geç: ${esc(chapterTitle(view.set, next))}${icon("arrow-right")}</button>` : ""}</div>`;
    }
  }
  const flow = app.querySelector(".flow");
  flow.classList.toggle("sweep", sweep);
  flow.innerHTML = html + footHtml();
}

// Set ya da bölüm değişince liste baştan başlar; geri tuşu önceki seçime döner
function choose(change) {
  if (!searchKey(view.query)) keepPlace();
  Object.assign(view, change);
  if (!view.query) {
    delete places[placeName()];
    rememberView();
    if (location.hash !== viewHash()) try { history.pushState(null, "", viewHash()); } catch (e) {}
  }
  drawHome();
  listTop();
}

function listTop() {
  const top = app.querySelector(".toolbar-top").getBoundingClientRect().top;
  if (top < 0) scrollBy(0, top);
}

// Arama bütün sorularda başlar; temizlenince önceki bölüme dönülür
function setQuery(value) {
  if (value && !view.before) {
    keepPlace();
    view.before = { set: view.set, chapter: view.chapter };
    Object.assign(view, { set: "all", chapter: 0 });
  } else if (!value && view.before) {
    Object.assign(view, view.before, { before: null });
    delete places.search;
  }
  view.query = value;
  drawHome();
  listTop();
}

let searchTimer;
function clearSearch() {
  clearTimeout(searchTimer);
  app.querySelector("#all-q").value = "";
  setQuery("");
}

// Telefonda arama kutusu büyüteçle açılır
function openSearch(open, focus = true) {
  const button = app.querySelector(".search-open");
  app.querySelector(".toolbar").classList.toggle("searching", open);
  button.innerHTML = icon(open ? "x" : "search");
  button.setAttribute("aria-expanded", open);
  button.setAttribute("aria-label", open ? "Aramayı kapat" : "Sorularda ara");
  if (focus) (open ? app.querySelector("#all-q") : button).focus();
}

function setMode(mode) {
  if (mode === view.mode) return;
  // okunan soru ekranda aynı yerde kalır
  const el = app.querySelector(".toolbar").classList.contains("stuck") && topQuestion();
  const id = el && el.dataset.id;
  const top = el && el.getBoundingClientRect().top;
  view.mode = mode;
  peeked.clear();
  rememberView();
  drawHome(mode === "read");
  if (id) scrollToQuestion(id, top);
}

// Sayfadaki tek soruyu ve ona bağlı sayıları yeniler
function redrawQuestion(id, focus) {
  const el = app.querySelector(`.flow .qa[data-id="${CSS.escape(id)}"]`);
  const q = questionById[id];
  el.outerHTML = qaHtml(q, { mode: view.mode, find: searchKey(view.query), no: q.no });
  const head = app.querySelector(`.sheet-head[data-quiz="${q.quiz.id}"]`);
  if (head) {
    const open = head.querySelector("details")?.open;
    head.outerHTML = sheetHead(q.quiz, !!head.dataset.main);
    if (open) app.querySelector(`.sheet-head[data-quiz="${q.quiz.id}"] details`).open = true;
  }
  drawChrome();
  app.querySelector(`.flow .qa[data-id="${CSS.escape(id)}"] ${focus}`)?.focus({ preventScroll: true });
}

// Telefonda ikinci derecedeki işler alttan açılan listededir
function openMore() {
  const ids = viewIds();
  const t = tally(ids);
  const find = searchKey(view.query);
  const where = find ? "bulunan sorular" : view.chapter ? `${view.chapter}. bölüm, ${t.all} soru` : `${t.all} soru`;
  const line = (attrs, name, label, sub) => `<${attrs.startsWith("href") ? "a" : 'button type="button"'} ${attrs}>${icon(name)}<span>${label}<small>${sub}</small></span></${attrs.startsWith("href") ? "a" : "button"}>`;
  showDialog("more-sheet", "more-title", `<h2 id="more-title">Diğer quizler</h2><div class="menu">
    ${line('href="#/exam"', "clock", "Denemeye gir", "süreli, cevaplar sonda")}
    ${line('href="#/wrong"', "pencil", "Yanlışlarımı çöz", `${wrongIds().length} soru`)}
    ${line('href="#/marked"', "bookmark", "İşaretlediklerimi çöz", `${markedIds().length} soru`)}
    ${find ? "" : line(`data-action="shuffle-quiz" data-key="${esc(view.chapter ? viewKey() : `mix:${view.set}`)}"`, "arrows-shuffle", "Karışık çöz", where)}
    ${t.done && !find ? line(`data-action="restart-quiz" data-key="${esc(viewKey())}"`, "refresh", "Baştan başla", `${t.done} cevabı siler, önce sorar`) : ""}
    ${line('data-action="print"', "printer", "Yazdır", where)}</div>
    <button type="button" class="btn second" data-action="close-dialog">Kapat</button>`);
}

// ===== Listeler =====
// Bir "liste" hangi soruların hangi sırayla çözüleceğini tutar. Anahtarlar: "quiz:yeni-3", "chapter:3" (yeni + eski),
// "set:eski" (sırayla), "mix:all" (karışık), "wrong", "marked", "find:set:bölüm:aranan"

function makeList(key) {
  const [kind, id, ...rest] = key.split(":");
  if (kind === "quiz") {
    const quiz = quizById[id];
    if (!quiz) return null;
    return { title: quiz.title, chapter: quiz.chapter, set: quiz.source.id, summary: quiz.summary, base: idsOf([quiz]), canShuffle: true };
  }
  if (kind === "chapter") {
    const chapter = Number(id);
    if (!Number.isInteger(chapter) || chapter < 1 || chapter > chapterCount) return null;
    return { title: chapterTitle("all", chapter), chapter, set: "all", base: idsOf(quizzesIn("all", chapter)), canShuffle: true };
  }
  if (kind === "set" || kind === "mix") {
    const source = sourceById(id);
    if (id !== "all" && !source) return null;
    const title = source ? source.title : "Tüm sorular";
    if (kind === "set") return { title, base: idsOf(quizzesIn(id, 0)) };
    return { title: `${title}, karışık`, base: idsOf(source ? source.quizzes : allQuizzes), alwaysShuffled: true };
  }
  if (kind === "wrong") {
    return { title: "Yanlışlarım", note: "Doğru yaptığın soru bu listeden çıkar.", base: wrongIds(),
      empty: { title: "Yanlışın yok", text: "Yanlış yaptığın sorular burada toplanır." } };
  }
  if (kind === "marked") {
    return { title: "İşaretlediklerim", base: markedIds(),
      empty: { title: "İşaretli soru yok", text: "Bir sorunun yanındaki işarete basarsan soru buraya gelir." } };
  }
  if (kind === "find") {
    const find = searchKey(rest.slice(1).join(":"));
    const chapter = Number(rest[0]);
    if (!find || !SETS.some(([set]) => set === id) || !(chapter >= 0 && chapter <= chapterCount)) return null;
    return { title: "Bulunan sorular", base: findQuestions(id, chapter, find).map((q) => q.id),
      empty: { title: "Soru bulunamadı", text: "Aradığın kelime hiçbir soruda geçmiyor." } };
  }
  return null;
}

// içeriği çözdükçe ya da aramayla değişen listeler: sıra ve kalınan yer kayda yazılmaz, eski cevap sayılmaz
const isFixedList = (key) => key === "wrong" || key === "marked" || key.startsWith("find:");

function hashOf(key) {
  const [kind, ...rest] = key.split(":");
  if (kind === "find") return `#/find/${rest[0]}/${rest[1]}/${encodeURIComponent(rest.slice(2).join(":"))}`;
  return `#/${[kind, ...rest].join("/")}`;
}

// Listedeki cevapları siler; sormadan silinmez
async function clearList(key, message) {
  const base = makeList(key).base;
  const n = tally(base).done;
  if (n && !(await ask(message(n), "Sil ve baştan başla"))) return false;
  for (const id of base) {
    delete store.answers[id];
    reopened.delete(id);
  }
  delete store.pos[key];
  save();
  return true;
}
const restartText = (n) => `Bu listedeki ${n} cevabın silinip baştan başlansın mı? İşaretlediklerin kalır.`;

let clicked = false; // liste düğmeyle mi açıldı; yenileme ve geri tuşu kalınan soruya döner

// Listeyi açar. Hepsi çözülmüşse önce sorup temizler.
async function launch(key, { shuffled = false, restart = false } = {}) {
  const list = makeList(key);
  if (!list) return;
  const here = location.hash;
  if (!isFixedList(key) && (restart || tally(list.base).done === list.base.length)) {
    const text = restart ? restartText : (n) => `Bu quizi bitirmiştin. Tekrar çözmek için ${n} cevabın silinsin mi? İşaretlediklerin kalır.`;
    if (!(await clearList(key, text)) || location.hash !== here) return;
  }
  if (shuffled) {
    store.order[key] = shuffle(list.base);
    delete store.pos[key];
    save();
  }
  clicked = true;
  location.hash = hashOf(key);
}

// ===== Tek soruluk ekran: quiz ve deneme =====

const SESSION_KEY = "quiz-defteri-session"; // açık liste; yenileyince aynı yere dönmek için (sekmeye özel)
let session = null; // açık liste ya da deneme; sayfadan çıkınca sıfırlanır

function startStudy(key) {
  const list = makeList(key);
  if (!list) return renderNotFound();
  const fixed = isFixedList(key);
  const kept = clicked ? null : readJson("sessionStorage", SESSION_KEY);
  const same = kept && kept.key === key && Array.isArray(kept.ids) && kept.ids.length && kept.ids.every((id) => questionById[id]) ? kept : null;
  // kayıtlı sıra eskimiş olabilir (soru sayısı değişti ya da bir soru silindi)
  const inBase = new Set(list.base);
  const orderOk = (o) => Array.isArray(o) && o.length === inBase.size && new Set(o).size === o.length && o.every((id) => inBase.has(id));
  if (list.alwaysShuffled && !orderOk(store.order[key])) {
    store.order[key] = shuffle(list.base);
    save();
  }
  const saved = fixed ? null : store.order[key];
  const ids = fixed && same ? same.ids : orderOk(saved) ? saved : list.base;
  if (!ids.length) return renderMessage(list.empty);
  let index = Math.min((fixed ? same?.index : store.pos[key]) || 0, ids.length - 1);
  // düğmeyle devam edilince ilk çözülmemiş soruya gelinir
  if (clicked && !fixed && store.answers[ids[index]]) {
    const open = (id) => !store.answers[id];
    const next = ids.findIndex((id, i) => i > index && open(id));
    index = next >= 0 ? next : Math.max(0, ids.findIndex(open));
  }
  session = { ...list, key, kind: key.split(":")[0], ids, index, fixed, shuffled: ids === saved,
    selected: same?.selected || {}, revealed: (fixed && same?.revealed) || {}, startedAt: same?.startedAt || Date.now(), tapped: 0 };
  renderPlayer();
}

const keepSession = () => {
  if (!session || session.exam) return;
  const { key, ids, index, selected, revealed, startedAt } = session;
  writeJson("sessionStorage", SESSION_KEY, { key, ids, index, selected, revealed, startedAt });
};

// açık uçlu sorular puanlanmaz; sonuç ve deneme sadece şıklı soruları alır
const gradableIds = (ids) => ids.filter((id) => questionById[id].type !== "open");
const currentQuestion = () => questionById[session.ids[session.index]];

// Sorunun ekrandaki hali. revealed: cevap açık, result: açık uçluda "known" | "unknown"
function stateOf(q) {
  const s = session;
  if (s.exam) return { choice: store.exam.choices[q.id] ?? null, revealed: false };
  const rev = s.revealed[q.id];
  if (rev) return { revealed: true, choice: rev.choice ?? null, result: rev.result };
  const saved = store.answers[q.id];
  if (saved && !s.fixed && !reopened.has(q.id)) {
    return { revealed: true, choice: saved.choice ?? null, correct: saved.correct, result: q.type === "open" ? (saved.correct ? "known" : "unknown") : null };
  }
  return { choice: s.selected[q.id] ?? null, revealed: false, past: saved };
}

const isRight = (q, st) => (q.type === "open" ? st.result === "known" : st.choice != null ? st.choice === q.answer : !!st.correct);
function statusOf(q) {
  const st = stateOf(q);
  if (session.exam) return st.choice != null ? "done" : "";
  if (!st.revealed || (q.type === "open" && !st.result)) return "";
  return isRight(q, st) ? "ok" : "bad";
}

const barHtml = (title, extra = "") => `<header class="cover quiz-bar"><div class="wrap">
  <a class="btn" href="#/">${icon("arrow-left")}Sorulara dön</a><h1 tabindex="-1">${esc(title)}</h1>${extra}${themeButton()}</div></header>`;
const chapterSelect = () => (session.chapter ? `<label class="chapter-pick"><span>Bölüm değiştir</span>
  <select class="select" data-action="quiz-chapter">${optionTags(chapterOptions(session.set), session.chapter)}</select></label>` : "");

function renderPlayer() {
  const s = session;
  const gradable = gradableIds(s.ids).length > 0;
  s.mixed = new Set(s.ids.map((id) => questionById[id].quiz.id)).size > 1;
  const tool = (action, name, label) => `<button type="button" data-action="${action}">${icon(name)}${label}</button>`;
  app.innerHTML = `
    <section class="player">
      ${barHtml(s.chapter ? "Quiz" : s.title, s.exam ? `<span class="timer">${icon("clock")}<span class="time"></span><span class="timer-note">Son 1 dakika</span></span>` : chapterSelect())}
      <main class="stage"><div class="sheet quiz">
        <section class="q-main" aria-label="Soru"></section>
        <div class="scrim" data-action="map-close"></div>
        <aside class="q-side" aria-label="Soru haritası ve araçlar">
          <div class="side-head">${chapterSelect()}<button type="button" class="btn second" data-action="map-close">Haritayı kapat</button></div>
          <div class="q-map"></div>
          ${s.exam ? "" : `<div class="tools">
            ${s.canShuffle ? `<label class="switch"><input type="checkbox" role="switch" data-action="toggle-shuffle" ${s.shuffled ? "checked" : ""}>Karışık sıra</label>` : ""}
            ${s.alwaysShuffled ? tool("reshuffle", "arrows-shuffle", "Yeniden karıştır") : ""}
            ${s.chapter ? tool("read-list", "book", "Cevaplarıyla oku") : ""}
            ${tool("restart-list", "refresh", "Baştan başla")}
            ${gradable ? tool("quiz-mode", "clock", "Deneme gibi çöz") : ""}
          </div>
          ${s.summary ? `<details class="summary"><summary>Konu özeti</summary><p>${esc(s.summary)}</p></details>` : ""}`}
          ${gradable ? `<button type="button" class="btn second finish" data-action="${s.exam ? "finish-exam" : "finish-study"}">${s.exam ? "Denemeyi bitir" : "Quizi bitir"}</button>` : ""}
        </aside>
      </div></main>
    </section>`;
  bindSwipe(app.querySelector(".q-main"));
  drawQuestion();
  keepSession();
}

function questionHtml(q, st) {
  const s = session;
  const last = s.index === s.ids.length - 1;
  const endless = !gradableIds(s.ids).length;
  // son soruda ilerlemek quizi bitirir
  const nextAction = !last ? "next" : endless ? "leave" : s.exam ? "finish-exam" : "finish-study";
  const nextLabel = !last ? "Sonraki soru" : endless ? "Sorulara dön" : s.exam ? "Denemeyi bitir" : "Quizi bitir";
  const button = (action, label, cls = "main") => `<button type="button" class="btn ${cls}" data-action="${action}">${label}</button>`;
  const next = button(nextAction, nextLabel);
  const marked = !!store.marked[q.id];
  const redo = `<button type="button" class="link" data-action="redo">Yeniden çöz</button>`;
  let thumb = ""; // telefonda asıl düğme hep altta, başparmağın yerinde
  let body;

  if (q.type === "open") {
    const grade = button("open-unknown", "Bilemedim", "second") + button("open-known", "Bildim");
    if (!st.revealed) {
      thumb = button("show-open", "Cevabı göster");
      body = `<div class="feedback"><p class="hint shown">Cevabını aklından ya da kâğıda yaz, sonra karşılaştır.${st.past ? ` Daha önce ${st.past.correct ? "bildim" : "bilemedim"} demiştin.` : ""}</p></div><div class="row inline">${thumb}</div>`;
    } else {
      thumb = st.result ? next : grade;
      body = `<div class="feedback"><p class="label">Örnek cevap</p><p class="explanation">${esc(q.explanation)}</p>${uncertainHtml(q)}
        ${st.result ? `<p class="self">${st.result === "known" ? "Bildim dedin." : "Bilemedim dedin, yanlışlarına eklendi."} ${redo}</p>` : `<p class="self">Kendini değerlendir: aynı şeyi söyledin mi?</p>`}</div>
        <div class="row inline">${thumb}</div>`;
    }
  } else {
    const right = isRight(q, st);
    const go = st.revealed ? st.choice ?? q.answer : st.choice; // düğmenin durduğu satır
    if (st.revealed || (s.exam && st.choice != null)) thumb = next;
    else if (st.choice != null) thumb = button("check", "Kontrol et");
    body = `<div class="options" role="radiogroup" aria-label="Şıklar">${q.options.map((text, k) => {
      const cls = !st.revealed ? "" : k === q.answer ? "ok" : k === st.choice ? "bad" : "";
      return `<div class="opt-row"><button type="button" class="option ${cls}${st.revealed ? " locked" : ""}" role="radio" aria-checked="${k === st.choice}" ${st.revealed ? 'aria-disabled="true"' : ""}
        data-action="select" data-k="${k}"><span class="letter">${cls ? icon(cls === "ok" ? "check" : "x") : LETTERS[k].toUpperCase()}</span><span>${esc(text)}</span>${
        cls ? srOnly(cls === "ok" ? "Doğru cevap" : "Senin cevabın, yanlış") : ""}</button>${k === go ? `<span class="go">${thumb}</span>` : ""}</div>`;
    }).join("")}</div>
      <div class="feedback" role="status">${st.revealed
        ? `<p class="result-line ${right ? "ok" : "bad"}">${right ? "Doğru" : `Yanlış. Doğru cevap ${LETTERS[q.answer].toUpperCase()}`} ${redo}</p>${q.explanation ? `<p class="explanation">${esc(q.explanation)}</p>` : ""}${uncertainHtml(q)}`
        : s.exam ? (st.choice == null ? `<p class="hint">Bir şık seç. Cevaplar deneme bitince görünür.</p>`
          : `<p class="hint shown">Cevabın kaydedildi. <button type="button" class="link" data-action="exam-clear">Boş bırak</button></p>`)
        : `${st.past ? `<p class="past">Bu soruyu daha önce ${st.past.correct ? "doğru" : "yanlış"} yapmıştın.</p>` : ""}<p class="hint">${
          st.choice == null ? "Bir şık seç. Klavyede 1–4 seçer, Enter kontrol eder." : "Kararın kesinse aynı satırda kontrol et."}</p>`}</div>`;
  }
  const waiting = !thumb || (q.type === "open" && !st.revealed);
  return `
    <div class="q-top"><b>Soru ${s.index + 1}/${s.ids.length}</b><span>${s.mixed ? quizName(q.quiz) : `${shortSource(q.quiz)} quiz`}</span>
      <button type="button" class="btn second map-open" data-action="map-open" aria-expanded="false">Soru haritası</button>
      <button type="button" class="btn second mark" data-action="mark" aria-pressed="${marked}">${icon("bookmark")}<span>${marked ? "İşareti kaldır" : "Soruyu işaretle"}</span></button></div>
    <h2 class="q-text${q.text.length > 170 ? " long" : ""}" tabindex="-1">${esc(q.text)}</h2>
    ${body}
    <div class="q-foot">
      <button type="button" class="btn second prev" data-action="prev" ${s.index ? "" : "disabled"}>${icon("arrow-left")}<span>Önceki soru</span></button>
      ${waiting && !last ? `<button type="button" class="btn second skip" data-action="next">${q.type === "open" ? "Geç" : "Boş bırak, geç"}${icon("arrow-right")}</button>` : ""}
      ${thumb || last ? `<span class="thumb">${thumb || button(nextAction, nextLabel, "second")}</span>` : ""}</div>`;
}

// Uzun listelerde harita parça parça gösterilir: sıralı listede quiz quiz, karışıkta 60'ar
function mapGroups() {
  const { ids, kind } = session;
  if (session.groups) return session.groups;
  const groups = [];
  ids.forEach((id, i) => {
    const quiz = questionById[id].quiz;
    const same = ids.length <= 80 || (kind === "set" ? groups.at(-1)?.quiz === quiz : i % 60 !== 0);
    if (groups.length && same) groups.at(-1).end = i;
    else groups.push({ quiz, start: i, end: i });
  });
  return (session.groups = groups);
}

function mapHtml() {
  const s = session;
  const groups = mapGroups();
  const g = groups.findIndex((x) => s.index <= x.end);
  const { start, end, quiz } = groups[g];
  const t = { ok: 0, bad: 0, done: 0, "": 0 };
  for (const id of s.ids) t[statusOf(questionById[id])]++;
  const names = { ok: "doğru", bad: "yanlış", done: "cevaplandı", "": "boş" };
  const jump = (to, name, label) => `<button type="button" class="btn second square" data-action="jump" data-i="${to?.start}" aria-label="${label}" ${to ? "" : "disabled"}>${icon(name)}</button>`;
  return `<h2>Soru haritası</h2>
    ${groups.length > 1 ? `<div class="groups">${jump(groups[g - 1], "arrow-left", "Önceki sorular")}<span>${s.kind === "set" ? quizName(quiz) : `${start + 1}–${end + 1} arası`}</span>${jump(groups[g + 1], "arrow-right", "Sonraki sorular")}</div>` : ""}
    <div class="map${end - start >= 40 ? " dense" : ""}">${s.ids.slice(start, end + 1).map((id, k) => {
      const i = start + k;
      const status = statusOf(questionById[id]);
      return `<button type="button" class="cell ${status}${store.marked[id] ? " marked" : ""}" data-action="jump" data-i="${i}" ${i === s.index ? 'aria-current="true"' : ""}
        aria-label="${i + 1}. soruya git, ${names[status]}${store.marked[id] ? ", işaretli" : ""}">${i + 1}</button>`;
    }).join("")}</div>
    <p class="legend">${s.exam ? `<span><i class="done"></i>${t.done} cevaplandı</span>` : `<span><i class="ok"></i>${t.ok} doğru</span><span><i class="bad"></i>${t.bad} yanlış</span>`}<span><i></i>${t[""]} boş</span></p>
    ${s.note ? `<p class="note">${s.note}</p>` : ""}`;
}

// focus: yeniden çizilen ekranda odağın gideceği yerler, ilk görünen alınır
function drawQuestion(...focus) {
  const q = currentQuestion();
  app.querySelector(".q-main").innerHTML = questionHtml(q, stateOf(q));
  app.querySelector(".q-map").innerHTML = mapHtml();
  focus.map((selector) => app.querySelector(selector)).find(visible)?.focus({ preventScroll: true });
}

function goTo(i, turn = false) {
  const s = session;
  if (i < 0 || i >= s.ids.length || i === s.index) return;
  const main = app.querySelector(".q-main");
  const leaf = turn && i > s.index && !reducedMotion() ? main.cloneNode(true) : null;
  s.index = i;
  s.tapped = Date.now();
  if (s.exam) store.exam.index = i;
  else if (!s.fixed) store.pos[s.key] = i;
  if (s.exam || !s.fixed) save();
  keepSession();
  toggleMap(false);
  drawQuestion(".q-text");
  scrollTo(0, 0);
  if (leaf) turnLeaf(leaf);
}

// Sayfa çevirme: eski sorunun kopyası yeni sorunun üstünden döner. Klavyede oynamaz.
function turnLeaf(leaf) {
  app.querySelectorAll(".leaf").forEach((el) => el.remove());
  leaf.querySelector(".q-foot").remove();
  leaf.classList.add("leaf");
  leaf.inert = true;
  leaf.setAttribute("aria-hidden", "true");
  app.querySelector(".quiz").append(leaf);
  leaf.animate({ transform: ["perspective(2200px) rotateY(0)", "perspective(2200px) rotateY(-94deg)"] },
    { duration: 280, easing: "cubic-bezier(.77, 0, .175, 1)", fill: "forwards" }).finished.then(() => leaf.remove(), () => {});
}

// Telefonda harita alttan açılır
function toggleMap(open) {
  const quiz = app.querySelector(".quiz");
  if (quiz.classList.contains("map-shown") === open) return;
  quiz.classList.toggle("map-shown", open);
  app.querySelector(".q-main").inert = open;
  app.querySelector(".map-open").setAttribute("aria-expanded", open);
  app.querySelector(open ? ".cell[aria-current]" : ".map-open").focus({ preventScroll: !open });
}

// Yatay kaydırma soruyu değiştirir
function bindSwipe(el) {
  let start = null;
  el.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    start = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  el.addEventListener("touchend", (e) => {
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    start = null;
    if (session && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) goTo(session.index + (dx < 0 ? 1 : -1), true);
  });
}

// Masaüstünde seçili satıra yeniden basmak o satırdaki düğmeyle aynı işi görür:
// seç, kontrol et, sonraki; fare yerinden kıpırdamaz. Yanlışlıkla çift tıklama sayılmaz.
function pressRow(btn, turn) {
  const s = session;
  const q = currentQuestion();
  const st = stateOf(q);
  const k = Number(btn.dataset.k);
  if (st.choice === k || st.revealed) {
    if (phone.matches || st.choice !== k || Date.now() - s.tapped < 220) return;
    const go = btn.parentElement.querySelector(".go .btn");
    if (go) actions[go.dataset.action](go, turn);
    return;
  }
  s.tapped = Date.now();
  if (s.exam) {
    store.exam.choices[q.id] = k;
    save();
  } else {
    s.selected[q.id] = k;
    keepSession();
  }
  drawQuestion(".thumb .btn", ".go .btn");
}

// ===== Deneme sınavı =====

// Süresi dolmuş denemeyi kapatır (cevapları kayda işlenir), verisi eskimiş denemeyi siler.
// Her sayfa açılışında ve yeni deneme yaratılmadan önce çağrılır.
let examExpired = false; // ana sayfadaki "süre doldu" satırı için
function settleExam() {
  const ex = store.exam;
  if (!ex) return;
  if (!examValid(ex)) {
    store.exam = null;
    save();
  } else if (!ex.finishedAt && ex.duration && Date.now() >= ex.startedAt + ex.duration * 1000) {
    closeExam(true);
    examExpired = true;
  }
}

// Yarım deneme varsa üzerine yazmadan önce sorar; devam edilebiliyorsa true
async function mayReplaceExam() {
  settleExam();
  if (!store.exam || store.exam.finishedAt) return true;
  return ask("Yarım kalan denemen silinecek. Devam edilsin mi?", "Sil ve devam et");
}

// kayıtlı denemedeki bir soru artık veride yoksa (soru dosyası güncellendi) deneme kullanılamaz
const examValid = (ex) => Array.isArray(ex.ids) && ex.ids.length > 0 && !!ex.choices && ex.ids.every((id) => questionById[id]);

const examPool = (form) => gradableIds(idsOf(quizzesIn(form.set.value, Number(form.chapter.value))));
const quickButtons = (name, list, label) => `<div class="quick" role="group" aria-label="${label}">${list.map(([n, text]) =>
  `<button type="button" class="btn second" data-action="exam-fill" data-name="${name}" data-n="${n}">${text}</button>`).join("")}</div>`;

// Ayar sayfasının yanındaki not: yarım deneme, son sonuç ya da nasıl işlediği
function examAsideHtml() {
  const ex = store.exam;
  if (ex && !ex.finishedAt) {
    return `<h2>Yarım kalan denemen var</h2><p>${esc(ex.title)}: ${Object.keys(ex.choices).length}/${ex.ids.length} soru cevaplandı.</p>
      <a class="btn second" href="#/exam/run">Denemeye devam et</a>`;
  }
  if (ex) {
    return `<h2>Son sonucun</h2><p>${esc(ex.title)}: ${ex.ids.length} sorudan ${ex.ids.filter((id) => reviewKind(ex, id) === "ok").length} doğru.</p>
      <a class="btn second" href="#/exam/result">Son sonucu gör</a>`;
  }
  return `<h2>Nasıl işler?</h2><p>Bir soruyu boş bırakıp sonra haritadan dönebilirsin. Sayfayı kapatsan da denemen kaybolmaz, ama süre işlemeye devam eder.</p>`;
}

function renderExamSetup() {
  app.innerHTML = `
    <section class="player">
      ${barHtml("Deneme sınavı")}
      <main class="stage"><div class="sheet setup">
        <form class="exam-form" data-action="start-exam" novalidate>
          <h2>Denemeni hazırla</h2>
          <p class="lead">Sorular karışık gelir, cevaplar deneme bitince görünür. Açık uçlu sorular sorulmaz.</p>
          <fieldset><legend>Hangi sorulardan?</legend><div class="radios">${SETS.map(([id, label]) =>
            `<label><input type="radio" name="set" value="${id}" ${id === "all" ? "checked" : ""} data-action="exam-scope">${label}</label>`).join("")}</div></fieldset>
          <label class="field"><span>Hangi bölümden?</span><select class="select" name="chapter" data-action="exam-scope"></select></label>
          <div class="two">
            <div><label class="field"><span>Kaç soru?</span><input name="count" type="number" inputmode="numeric" min="1" value="20" aria-describedby="count-hint"></label>
              ${quickButtons("count", [[10, 10], [20, 20], [40, 40], [60, 60]], "Hazır soru sayıları")}
              <p class="hint" id="count-hint"></p></div>
            <div><label class="field"><span>Kaç dakika?</span><input name="minutes" type="number" inputmode="numeric" min="0" value="30" aria-describedby="time-hint"></label>
              ${quickButtons("minutes", [[0, "Süresiz"], [15, 15], [30, 30], [60, 60]], "Hazır süreler")}
              <p class="hint" id="time-hint">0 yazarsan süre tutulmaz.</p></div>
          </div>
          <button class="btn main big" type="submit">Denemeyi başlat</button>
        </form>
        <aside class="setup-side">${examAsideHtml()}</aside>
      </div></main>
    </section>`;
  fillExamChapters();
  checkExamCount();
}

function fillExamChapters() {
  const form = app.querySelector(".exam-form");
  const chapter = Number(form.chapter.value) || 0;
  form.chapter.innerHTML = optionTags([[0, "Tüm bölümler"], ...chapterOptions(form.set.value)], chapter);
}

// Soru sayısının altındaki yardım yazısını günceller; sayı kapsama uyuyorsa true
function checkExamCount() {
  const form = app.querySelector(".exam-form");
  const max = examPool(form).length;
  const n = Number(form.count.value);
  const valid = Number.isInteger(n) && n >= 1 && n <= max;
  form.count.max = max;
  form.count.setAttribute("aria-invalid", !valid);
  const hint = app.querySelector("#count-hint");
  hint.textContent = valid ? `En fazla ${max} soru seçebilirsin.` : `1 ile ${max} arasında bir sayı yaz.`;
  hint.classList.toggle("bad", !valid);
  form.querySelectorAll(".quick .btn").forEach((b) => {
    if (b.dataset.name === "count") b.disabled = Number(b.dataset.n) > max;
    b.setAttribute("aria-pressed", form[b.dataset.name].value === b.dataset.n);
  });
  return valid;
}

async function startExam(form) {
  if (!checkExamCount()) return form.count.focus();
  if (!(await mayReplaceExam())) return;
  const set = form.set.value;
  const chapter = Number(form.chapter.value);
  const pool = examPool(form);
  const count = Math.max(1, Math.min(parseInt(form.count.value, 10) || 20, pool.length));
  const label = { yeni: "Yeni sorular", eski: "Eski sorular", all: "Tüm sorular" }[set];
  store.exam = {
    title: chapter ? `${chapter}. ${chapterTitle(set, chapter)}` : label,
    ids: shuffle(pool).slice(0, count),
    choices: {},
    index: 0,
    startedAt: Date.now(),
    duration: Math.max(0, parseInt(form.minutes.value, 10) || 0) * 60,
    finishedAt: null,
  };
  save();
  location.hash = "#/exam/run";
}

let timer = null;
let lowTimeSaid = false;  // "Son 1 dakika" bir kez duyurulur

function dropExam() {
  store.exam = null;
  save();
  location.replace("#/exam");
}

function renderExamRun() {
  const ex = store.exam;
  if (!ex || !examValid(ex)) return dropExam();
  if (ex.finishedAt) return location.replace("#/exam/result");
  session = { exam: true, title: `Deneme: ${ex.title}`, ids: ex.ids, index: Math.min(ex.index || 0, ex.ids.length - 1), tapped: 0 };
  renderPlayer();
  clearInterval(timer);
  lowTimeSaid = false;
  tick();
  timer = setInterval(tick, 1000);
}

// Her saniye çalışır: geçen ya da kalan süreyi yazar, süre bitince denemeyi kapatır
function tick() {
  const ex = store.exam;
  const el = app.querySelector(".timer");
  if (!ex || ex.finishedAt || !el) return clearInterval(timer);
  const elapsed = Math.floor((Date.now() - ex.startedAt) / 1000);
  const left = ex.duration - elapsed;
  if (ex.duration && left <= 0) return finishExam(true);
  const low = !!ex.duration && left <= 60;
  el.querySelector(".time").textContent = formatTime(ex.duration ? left : elapsed);
  el.classList.toggle("low", low);
  if (low && !lowTimeSaid) {
    lowTimeSaid = true;
    document.getElementById("live").textContent = "Son 1 dakika";
  }
}

async function finishExam(timeUp) {
  const ex = store.exam;
  if (timeUp) openDialog?.close();
  else {
    const blank = ex.ids.length - Object.keys(ex.choices).length;
    if (!(await ask(blank ? `${blank} soru boş. Denemeyi bitirmek istiyor musun?` : "Denemeyi bitirmek istiyor musun?", "Denemeyi bitir"))) return;
    if (store.exam !== ex || ex.finishedAt) return; // onay beklerken süre dolmuş olabilir
  }
  clearInterval(timer);
  closeExam(timeUp);
  location.replace("#/exam/result");
}

// Denemeyi kapatır ve cevapları kayda işler (yönlendirme yapmaz; ana sayfa da kullanır)
function closeExam(timeUp) {
  const ex = store.exam;
  ex.finishedAt = timeUp ? ex.startedAt + ex.duration * 1000 : Date.now();
  for (const [id, choice] of Object.entries(ex.choices)) {
    store.answers[id] = { correct: choice === questionById[id].answer, choice };
    reopened.delete(id);
  }
  save();
}

// ===== Sonuç =====

const REVIEW_KINDS = [["all", "Hepsi"], ["ok", "Doğrular"], ["bad", "Yanlışlar"], ["blank", "Boşlar"]];
const reviewKind = (ex, id) => (ex.choices[id] == null ? "blank" : ex.choices[id] === questionById[id].answer ? "ok" : "bad");

function renderExamResult() {
  const ex = store.exam;
  if (!ex || !examValid(ex)) return dropExam();
  if (!ex.finishedAt) return location.replace("#/exam");
  examExpired = false; // sonuç görüldü; ana sayfadaki "süre doldu" satırı kalksın

  const total = ex.ids.length;
  const n = { all: total, ok: 0, bad: 0, blank: 0 };
  for (const id of ex.ids) n[reviewKind(ex, id)]++;
  const pct = Math.round((100 * n.ok) / total);
  const note = pct >= 85 ? "Aferin!" : pct >= 70 ? "İyi gidiyorsun." : pct >= 50 ? "Biraz daha çalış." : "Bu konuyu tekrar et.";
  const spent = Math.round((ex.finishedAt - ex.startedAt) / 1000);
  const from = ex.fromStudy && !isFixedList(ex.fromStudy) ? makeList(ex.fromStudy) : null;
  const nextKey = from?.chapter && from.chapter < chapterCount
    ? (from.set === "all" ? `chapter:${from.chapter + 1}` : `quiz:${quizzesIn(from.set, from.chapter + 1)[0].id}`) : null;

  app.innerHTML = `
    <section class="player result-page">
      ${barHtml("Sonuç")}
      <main class="wrap flow">
        <section class="sheet result">
          <div class="score">
            <h2 tabindex="-1">${total} sorudan ${n.ok} doğru</h2>
            <p>${esc(ex.title)}. Süre ${formatTime(spent)}. ${note}</p>
            <div class="score-bar" role="img" aria-label="${n.ok} doğru, ${n.bad} yanlış, ${n.blank} boş">${["ok", "bad", "blank"].map((k) => (n[k] ? `<i class="${k}" style="flex-grow:${n[k]}"></i>` : "")).join("")}</div>
            <p class="legend"><span><i class="ok"></i>${n.ok} doğru</span><span><i class="bad"></i>${n.bad} yanlış</span><span><i></i>${n.blank} boş</span><span>%${pct} başarı</span></p>
          </div>
          <div class="result-actions">
            <button type="button" class="btn main" data-action="retry-test">Aynı testi tekrar çöz</button>
            ${n.bad ? `<a class="btn second" href="#/wrong">Yanlışlarımı çöz</a>` : ""}
            ${from && n.blank ? `<button type="button" class="btn second" data-action="start-quiz" data-key="${esc(ex.fromStudy)}">Boşlara devam et</button>` : ""}
            ${nextKey ? `<button type="button" class="btn second" data-action="start-quiz" data-key="${nextKey}">${from.chapter + 1}. bölümün quizine geç</button>` : ""}
            ${from ? "" : `<a class="btn second" href="#/exam">Yeni deneme hazırla</a>`}
          </div>
        </section>
        <div class="review-filter" role="group" aria-label="Soruları süz">${REVIEW_KINDS.map(([kind, label]) =>
          `<button type="button" class="filter" data-action="filter-review" data-kind="${kind}" aria-pressed="${kind === "all"}" ${n[kind] ? "" : "disabled"}>${label} <span>${n[kind]}</span></button>`).join("")}</div>
        <div id="review-list"></div>
      </main>
    </section>`;
  renderReview("all");
}

function renderReview(kind) {
  const ex = store.exam;
  const items = ex.ids.map((id, i) => ({ id, q: questionById[id], no: i + 1, choice: ex.choices[id] }))
    .filter(({ id }) => kind === "all" || reviewKind(ex, id) === kind);
  const from = new Set(ex.ids.map((id) => questionById[id].quiz.id)).size > 1;
  app.querySelector("#review-list").innerHTML = sheetsHtml(items, "", { mode: "review", from });
}

// ===== Boş ve bulunamayan sayfalar =====

function renderMessage({ title, text, button = "Sorulara dön" }) {
  app.innerHTML = `
    <section class="player">
      ${barHtml("BT Etiği defteri")}
      <main class="stage"><div class="sheet message"><h2>${title}</h2><p>${text}</p>
        <a class="btn main" href="#/">${button}</a></div></main>
    </section>`;
}

const renderNotFound = () => renderMessage({ title: "Bu sayfa defterde yok", text: "Adres yanlış yazılmış olabilir. Bütün sorular ana sayfada." });

// ===== İşlemler =====
// Her butonda data-action="..." yazar; tek bir dinleyici hangisine tıklandığına bakıp
// aşağıdaki listeden ilgili işlemi çalıştırır (event delegation).

const questionOf = (btn) => btn.closest(".qa").dataset.id;

const actions = {
  theme() {
    root.dataset.theme = currentTheme() === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
    document.getElementById("theme-toggle").outerHTML = themeButton();
    document.getElementById("theme-toggle").focus();
  },
  "close-dialog"() {},

  // soru sayfası: seçim
  mode(btn) { setMode(btn.dataset.mode); },
  set(btn) { choose({ set: btn.dataset.set }); },
  chapter(select) { choose({ chapter: Number(select.value) }); },
  "go-chapter"(btn) {
    const inIndex = !!btn.closest(".chapters");
    if (view.query) clearSearch();
    openSearch(false, false);
    choose({ chapter: Number(btn.dataset.chapter) });
    if (inIndex) app.querySelector(`.chapters [data-chapter="${view.chapter}"]`).focus();
    else {
      scrollTo(0, 0);
      app.querySelector(".flow h1").focus({ preventScroll: true });
    }
  },
  all() {
    if (view.query) clearSearch();
    openSearch(false, false);
    view.mode = "read";
    choose({ set: "all", chapter: 0 });
  },
  "search-open"() {
    const open = !app.querySelector(".toolbar").classList.contains("searching");
    if (!open && view.query) clearSearch();
    openSearch(open);
  },
  "search-clear"() {
    clearSearch();
    app.querySelector("#all-q").focus();
  },
  "search-reset"() { actions["search-clear"](); },
  "to-top"() { scrollTo(0, 0); },
  print() { print(); },
  more() { openMore(); },

  // soru sayfası: quiz açma
  start() { launch(viewKey()); },
  "start-quiz"(btn) { launch(btn.dataset.key); },
  "shuffle-quiz"(btn) { launch(btn.dataset.key, { shuffled: true }); },
  "restart-quiz"(btn) { launch(btn.dataset.key, { restart: true }); },

  // soru sayfası: aynı sayfada çözme
  "page-pick"(btn) {
    const id = questionOf(btn);
    const k = Number(btn.dataset.k);
    record(id, k === questionById[id].answer, k);
    redrawQuestion(id, ".link");
  },
  "page-peek"(btn) {
    const id = questionOf(btn);
    if (!peeked.delete(id)) peeked.add(id);
    redrawQuestion(id, ".link");
  },
  "page-known"(btn) { const id = questionOf(btn); record(id, true); redrawQuestion(id, ".link"); },
  "page-unknown"(btn) { const id = questionOf(btn); record(id, false); redrawQuestion(id, ".link"); },
  "page-redo"(btn) {
    const id = questionOf(btn);
    reopened.add(id);
    peeked.delete(id);
    redrawQuestion(id, ".pick, .link");
  },
  "page-mark"(btn) {
    const id = questionOf(btn);
    toggleMark(id);
    btn.setAttribute("aria-pressed", !!store.marked[id]);
    btn.title = store.marked[id] ? "İşareti kaldır" : "Soruyu işaretle";
    if (onHome()) drawChrome();
  },

  // tek soruluk ekran
  select(btn, turn) { pressRow(btn, turn); },
  check() {
    const q = currentQuestion();
    const { choice, revealed } = stateOf(q);
    if (choice == null || revealed) return;
    session.revealed[q.id] = { choice };
    session.tapped = Date.now();
    record(q.id, choice === q.answer, choice);
    keepSession();
    drawQuestion(".thumb .btn", ".go .btn");
    if (phone.matches) app.querySelector(".feedback").scrollIntoView({ block: "nearest" });
  },
  "show-open"() {
    session.revealed[currentQuestion().id] = {};
    keepSession();
    drawQuestion(".thumb .main", ".inline .main");
  },
  "open-known"() { actions["grade-open"](true); },
  "open-unknown"() { actions["grade-open"](false); },
  "grade-open"(known) {
    const q = currentQuestion();
    session.revealed[q.id] = { result: known ? "known" : "unknown" };
    record(q.id, known);
    keepSession();
    drawQuestion(".thumb .main", ".inline .main");
  },
  redo() {
    const { id } = currentQuestion();
    delete session.revealed[id];
    delete session.selected[id];
    reopened.add(id);
    keepSession();
    drawQuestion(".option", ".thumb .btn", ".inline .btn");
  },
  mark() {
    toggleMark(currentQuestion().id);
    drawQuestion(".mark");
  },
  prev() { goTo(session.index - 1); },
  next(btn, turn) { goTo(session.index + 1, turn); },
  leave() { location.hash = "#/"; },
  jump(btn) { goTo(Number(btn.dataset.i)); },
  "map-open"() { toggleMap(true); },
  "map-close"() { toggleMap(false); },
  "quiz-chapter"(select) {
    const chapter = Number(select.value);
    const { set } = session;
    // "Sorulara dön" yeni bölüme dönsün
    writeJson("localStorage", VIEW_KEY, { set, chapter, mode: view.mode });
    launch(set === "all" ? `chapter:${chapter}` : `quiz:${quizzesIn(set, chapter)[0].id}`);
    select.value = session.chapter; // onay penceresinde vazgeçilirse eski bölüm yazılı kalır
  },
  "read-list"() {
    const { set, chapter } = session;
    view.mode = "read";
    location.hash = `#/all${set !== "all" ? `/${set}` : ""}/${chapter}`;
  },
  "toggle-shuffle"(input) {
    if (input.checked) store.order[session.key] = shuffle(session.base);
    else delete store.order[session.key];
    store.pos[session.key] = 0;
    save();
    clicked = true;
    startStudy(session.key);
    clicked = false;
  },
  reshuffle() {
    store.order[session.key] = shuffle(session.base);
    store.pos[session.key] = 0;
    save();
    clicked = true;
    startStudy(session.key);
    clicked = false;
  },

  // deneme
  "exam-clear"() {
    delete store.exam.choices[currentQuestion().id];
    save();
    drawQuestion(".option");
  },
  "finish-exam"() { finishExam(false); },
  // açık listeyi süresiz bir teste çevir: cevaplar bitirince görünür
  async "quiz-mode"() {
    const { title, ids: all } = session;
    const ids = gradableIds(all);
    if (!ids.length || !(await mayReplaceExam())) return;
    store.exam = { title, ids, choices: {}, index: 0, startedAt: Date.now(), duration: 0, finishedAt: null };
    save();
    location.hash = "#/exam/run";
  },
  // sonuç dökümünde sadece doğruları / yanlışları / boşları göster
  "filter-review"(btn) {
    app.querySelectorAll(".filter").forEach((b) => b.setAttribute("aria-pressed", b === btn));
    renderReview(btn.dataset.kind);
  },
  "exam-scope"() {
    fillExamChapters();
    const form = app.querySelector(".exam-form");
    form.count.value = Math.min(form.count.value, examPool(form).length) || 1;
    checkExamCount();
  },
  "exam-fill"(btn) {
    btn.form[btn.dataset.name].value = btn.dataset.n;
    checkExamCount();
  },

  // quizi bitir: kontrol edilen cevaplardan sonuç sayfası oluşur
  async "finish-study"() {
    const s = session;
    const ids = gradableIds(s.ids);
    const choices = {};
    for (const id of ids) {
      const q = questionById[id];
      // yanlışlar/işaretliler listesinde eski cevap sayılmaz: dokunulmayan soru boş kalır
      const past = s.fixed || reopened.has(id) ? null : store.answers[id];
      // önce bu oturumda kontrol edilen, sonra seçilip kontrol edilmeyen, en son daha önce çözülen cevap
      let choice = s.revealed[id]?.choice ?? s.selected[id];
      if (choice == null && past) choice = past.choice ?? (past.correct ? q.answer : (q.answer + 1) % q.options.length);
      if (choice != null) choices[id] = choice;
    }
    if (!Object.keys(choices).length && !(await ask("Henüz hiç soru çözmedin. Yine de bitirilsin mi?", "Bitir"))) return;
    if (!(await mayReplaceExam()) || session !== s) return;
    // seçilip kontrol edilmeyen cevaplar da puanlandığı için kayda (ve Yanlışlarım'a) işlenir
    for (const id of ids) {
      if (!s.revealed[id] && s.selected[id] != null) record(id, s.selected[id] === questionById[id].answer, s.selected[id]);
    }
    store.exam = { title: s.title, ids, choices, index: 0, startedAt: s.startedAt,
      duration: 0, finishedAt: Date.now(), fromStudy: s.key };
    save();
    location.hash = "#/exam/result";
  },
  // sonuç sayfasından aynı soruları sıfırdan çöz
  async "retry-test"() {
    const ex = store.exam;
    const key = ex.fromStudy;
    if (key && !isFixedList(key) && makeList(key)) {
      if (!(await clearList(key, (n) => `Bu listedeki ${n} cevabın silinip baştan başlanacak.`))) return;
      clicked = true;
      location.hash = hashOf(key);
    } else {
      // yanlışlar/işaretliler listesi o arada değişmiş olabilir; aynı sorular test olarak açılır
      const { fromStudy, ...rest } = ex;
      store.exam = { ...rest, choices: {}, index: 0, startedAt: Date.now(), finishedAt: null };
      save();
      location.hash = "#/exam/run";
    }
  },
  // sadece bu listenin ilerlemesini siler (cevaplar, kalınan yer); diğer bölümlere dokunmaz
  async "restart-list"() {
    const s = session;
    // yanlışlar/işaretliler listesinde cevap silinmez (Yanlışlarım boşalırdı), liste baştan açılır
    if (!s.fixed && (!(await clearList(s.key, restartText)) || session !== s)) return;
    clicked = true;
    startStudy(s.key);
    clicked = false;
  },
  async "reset-progress"() {
    if (!(await ask("Bütün ilerlemen (çözdüğün sorular, yanlışların, işaretlerin, denemeler) silinsin mi?", "Hepsini sil"))) return;
    Object.assign(store, { answers: {}, pos: {}, order: {}, exam: null, marked: {} });
    reopened.clear();
    save();
    if (onHome()) {
      drawHome();
      scrollTo(0, 0);
    }
  },
};

document.addEventListener("click", (e) => {
  // alttan açılan liste: dışına ya da bir satırına basınca kapanır
  const dialog = e.target.closest("dialog.more-sheet");
  if (e.target.closest('a[href^="#/"]')) clicked = true;
  const el = e.target.closest("button[data-action], .scrim[data-action]");
  if (dialog && (el || e.target === dialog || e.target.closest("a"))) dialog.close();
  if (el && !el.disabled) actions[el.dataset.action]?.(el, e.detail > 0); // detail 0: klavye
});
app.addEventListener("change", (e) => {
  const el = e.target.closest("select[data-action], input[data-action]");
  if (el) actions[el.dataset.action]?.(el);
});
app.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.dataset.action === "start-exam") startExam(e.target);
});
app.addEventListener("input", (e) => {
  if (e.target.id === "all-q") {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { if (onHome()) setQuery(e.target.value); }, 150);
  } else if (e.target.closest(".exam-form") && e.target.type === "number") checkExamCount();
});

// Klavye: ← → soru değiştirir, 1-4 şık seçer, Enter kontrol eder ve ilerler
document.addEventListener("keydown", (e) => {
  if (!session || openDialog || e.metaKey || e.ctrlKey || e.altKey || !app.querySelector(".q-main")) return;
  if (app.querySelector(".map-shown")) {
    if (e.key === "Escape") toggleMap(false);
    return;
  }
  if (e.target.closest("input, select, textarea")) return;
  if (e.key === "ArrowLeft") goTo(session.index - 1);
  else if (e.key === "ArrowRight") goTo(session.index + 1);
  else if (e.key >= "1" && e.key <= "4") {
    const option = app.querySelectorAll(".option:not(.locked)")[e.key - 1];
    if (option && option.getAttribute("aria-checked") !== "true") pressRow(option, false);
  } else if (e.key === "Enter" && !e.repeat) {
    // odak başka bir düğmedeyse Enter o düğmeye aittir
    const control = e.target.closest("a, summary, button");
    if (control && !control.matches('.option[aria-checked="true"], .go .btn, .thumb .btn, .inline .btn')) return;
    const btn = control?.matches(".btn") ? control : app.querySelector(".go .btn, .inline .main");
    if (!btn) return;
    e.preventDefault();
    actions[btn.dataset.action](btn, false);
  }
});

// Sütun sayısı değişince (pencere daralınca, telefon yan çevrilince) yapraklar yeniden dizilir
let lastLayout = `${columnCount()}${phone.matches}`;
addEventListener("resize", () => {
  const layout = `${columnCount()}${phone.matches}`;
  if (layout === lastLayout) return;
  lastLayout = layout;
  if (onHome()) {
    const el = scrollY > 40 && topQuestion();
    const top = el && el.getBoundingClientRect().top;
    drawHome();
    if (el) scrollToQuestion(el.dataset.id, top);
  } else if (app.querySelector("#review-list")) {
    renderReview(app.querySelector('.filter[aria-pressed="true"]').dataset.kind);
  }
});
addEventListener("pagehide", keepPlace);

// ===== Adresler =====

const decode = (text) => { try { return decodeURIComponent(text); } catch (e) { return ""; } };
const routes = [
  [/^#\/?$/, () => renderHome()],
  [ALL_ROUTE, (m) => renderHome(m[1] || "all", Number(m[2]) || 0)],
  [/^#\/(quiz|chapter|set|mix)\/([\w-]+)$/, (m) => startStudy(`${m[1]}:${m[2]}`)],
  [/^#\/(wrong|marked)$/, (m) => startStudy(m[1])],
  [/^#\/find\/(\w+)\/(\d+)\/(.+)$/, (m) => startStudy(`find:${m[1]}:${m[2]}:${decode(m[3])}`)],
  [/^#\/exam$/, () => renderExamSetup()],
  [/^#\/exam\/run$/, () => renderExamRun()],
  [/^#\/exam\/result$/, () => renderExamResult()],
];

let routed = false;
let lastHash = "";
function router() {
  clearInterval(timer);
  clearTimeout(searchTimer);
  keepPlace();
  session = null;
  document.getElementById("live").textContent = "";
  openDialog?.close();
  settleExam();
  const hash = location.hash || "#/";
  const [pattern, render] = routes.find(([p]) => p.test(hash)) || [/^/, renderNotFound];
  const home = onHome();
  if (!ALL_ROUTE.test(hash) && !/^#\/?$/.test(hash)) app.innerHTML = "";
  render(hash.match(pattern));
  clicked = false;
  lastHash = hash;
  if (!onHome()) scrollTo(0, 0);
  // yeni ekran kısa bir solmayla gelir; ekran okuyucu ve klavye yeni başlıktan devam eder
  if (routed && !(home && onHome())) {
    app.firstElementChild?.classList.add("enter");
    [".q-text", ".result h2", ".quiz-bar h1", ".flow h1"].map((sel) => app.querySelector(sel)).find(Boolean)?.focus({ preventScroll: true });
  }
  routed = true;
}

if ("scrollRestoration" in history) history.scrollRestoration = "manual";
addEventListener("hashchange", router);
router();

// Defter açılışı: oturumda bir kez, kendiliğinden; tıklama istemez, tıklamayı engellemez
if (onHome() && !readJson("sessionStorage", "quiz-defteri-opened") && !reducedMotion()) {
  const cover = document.createElement("div");
  cover.className = "opening";
  cover.setAttribute("aria-hidden", "true");
  cover.textContent = "BT Etiği defteri";
  cover.addEventListener("animationend", () => cover.remove());
  document.body.append(cover);
}
writeJson("sessionStorage", "quiz-defteri-opened", 1);
