// Quiz Defteri — uygulama mantığı.
// Hangi sayfanın çizileceğine adres çubuğundaki "#"'den sonraki kısım karar verir
// (hash routing): "#/" İçindekiler, "#/quiz/yeni-3" Yeni Quiz 3, "#/exam" deneme gibi.
// Soru çözme ve deneme, sayfaları çevrilen bir kitapta (StPageFlip) gösterilir;
// "Tüm sorular" (#/all) ve sonuç dökümü aynı sütunlu soru listesini kullanır.

const DATA = window.QUIZ_DATA;
const app = document.getElementById("app");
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

// ===== Kayıt (localStorage) =====
// answers: her sorunun son sonucu, pos: her listede kalınan soru, order: karıştırılmış
// listelerin sırası, exam: süren ya da biten son deneme, marked: köşesi kıvrılan sorular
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

function record(qid, correct, choice) {
  store.answers[qid] = choice == null ? { correct } : { correct, choice };
  save();
}

const wrongIds = () =>
  Object.keys(store.answers).filter((id) => questionById[id] && !store.answers[id].correct);
const solvedCount = () => Object.keys(store.answers).filter((id) => questionById[id]).length;
const markedIds = () => Object.keys(store.marked).filter((id) => questionById[id]);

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

// Tarayıcının confirm() kutusu yerine sayfa içi onay penceresi; Promise<boolean> döner
let openDialog = null;
function ask(message, okLabel = "Evet", cancelLabel = "Vazgeç") {
  openDialog?.close();
  const dlg = document.createElement("dialog");
  dlg.className = "ask";
  dlg.setAttribute("aria-labelledby", "ask-text");
  dlg.innerHTML = `<form method="dialog">
    <p id="ask-text">${esc(message)}</p>
    <div class="ask-actions">
      <button class="btn" value="no">${esc(cancelLabel)}</button>
      <button class="btn primary" value="yes">${esc(okLabel)}</button>
    </div></form>`;
  document.body.append(dlg);
  openDialog = dlg;
  dlg.showModal();
  return new Promise((resolve) => dlg.addEventListener("close", () => {
    if (openDialog === dlg) openDialog = null;
    setTimeout(() => dlg.remove(), 130); // kapanırken kısa bir solma var
    resolve(dlg.returnValue === "yes");
  }, { once: true }));
}

const shortSource = (quiz) => quiz.source.title.split(" ")[0]; // "Yeni Quizler" -> "Yeni"

// İkonlar index.html'deki <symbol> listesinden gelir
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const srOnly = (text) => `<span class="sr-only">${text}</span>`;

// Hareket tercihi işlem anında okunur; ayar sayfa açıkken değişebilir
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ===== Fosforlu kalem rengi (tarayıcıda hatırlanır) =====
// Renkler style.css'te, [data-pen] ile tanımlı; tema değişince şeritler de kendiliğinden değişir

const PENS = ["sarı", "yeşil", "pembe", "turuncu", "mavi", "vişne"];
const root = document.documentElement;
const pensEl = document.getElementById("pens");
const penToggle = document.getElementById("pen-toggle");
const penList = document.getElementById("pen-list");

penList.innerHTML = PENS.map((name) =>
  `<button type="button" class="pen-swatch" data-pen="${name}" aria-label="${name} kalem" title="${name} kalem"></button>`).join("");

function setPen(name) {
  root.dataset.pen = name;
  penList.querySelectorAll(".pen-swatch").forEach((b) => b.setAttribute("aria-pressed", b.dataset.pen === name));
}
setPen(PENS.includes(root.dataset.pen) ? root.dataset.pen : "sarı");

// Telefonda kalemler açılır bir kutudadır; renk seçince, dışarı dokununca ya da Escape ile kapanır
function togglePens(open) {
  pensEl.classList.toggle("open", open);
  penToggle.setAttribute("aria-expanded", open);
}
penToggle.addEventListener("click", () => togglePens(!pensEl.classList.contains("open")));
penList.addEventListener("click", (e) => {
  const swatch = e.target.closest("[data-pen]");
  if (!swatch) return;
  setPen(swatch.dataset.pen);
  try { localStorage.setItem("pen", swatch.dataset.pen); } catch (err) {}
  if (pensEl.classList.contains("open")) {
    togglePens(false);
    penToggle.focus();
  }
});
document.addEventListener("pointerdown", (e) => { if (!pensEl.contains(e.target)) togglePens(false); });
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !pensEl.classList.contains("open")) return;
  togglePens(false);
  penToggle.focus();
});

// ===== Kitap sayfasındaki soru (çalışma ve deneme ortak kullanır) =====
// o.selected: işaretlenen şık, o.drawing: kalemi yeni çekilen şık (animasyon bir kez oynar),
// o.revealed: cevap gösterildi mi, o.action: şıkka tıklanınca çalışacak işlem, o.i: sayfa numarası,
// o.mixed: listede birden çok quiz var, soru nereden geldiğini yazsın
function questionHtml(q, o) {
  const tag = { mc: "Çoktan seçmeli", tf: "Doğru / yanlış", open: "Açık uçlu" }[q.type];
  let html = `<p class="q-meta">${o.mixed ? `${shortSource(q.quiz)} quiz ${q.quiz.no}` : tag}, soru ${q.no}</p>`;
  if (o.past) html += `<p class="past">Bu soruyu daha önce ${o.past.correct ? "doğru" : "yanlış"} yapmıştın.</p>`;
  html += `<p class="q-text">${esc(q.text)}</p>`;

  if (q.type === "open") {
    if (o.revealed) html += `<p class="label">Örnek cevap</p><p class="explanation">${esc(q.explanation)}</p>`;
  } else {
    html += `<ol class="options">${q.options.map((text, k) => {
      const chosen = k === o.selected;
      const correct = o.revealed && k === q.answer;
      const wrong = o.revealed && chosen && !correct;
      const cls = [chosen && "chosen", k === o.drawing && "draw", correct && "correct", wrong && "wrong"].filter(Boolean).join(" ");
      // ikonun yeri baştan ayrılır; cevap açılınca şık yeniden satırlara bölünmez
      const slot = correct ? icon("check") + srOnly(chosen ? "Doğru cevap, senin cevabın" : "Doğru cevap")
        : wrong ? icon("x") + srOnly("Senin cevabın") : "";
      return `
        <li><button type="button" class="option ${cls}" data-action="${o.action}" data-i="${o.i}" data-k="${k}"
          ${o.revealed ? "disabled" : `aria-pressed="${chosen}"`}>
          ${q.type === "mc" ? `<span class="letter">${LETTERS[k]})</span>` : ""}
          <span class="option-text"><span class="ink">${esc(text)}</span></span>
          <span class="slot">${slot}</span>
        </button></li>`;
    }).join("")}</ol>`;
    if (o.revealed && q.explanation) html += `<p class="explanation">${esc(q.explanation)}</p>`;
  }
  if (o.revealed) html += uncertainHtml(q);
  return html;
}

function uncertainHtml(q, text = esc) {
  if (!q.uncertain) return "";
  return `<p class="uncertain ans">${icon("alert-triangle")}Kontrol et: bu cevap kesin değil.${q.uncertainNote ? ` ${text(q.uncertainNote)}` : ""}</p>`;
}

// ===== Liste görünümündeki soru ("Tüm sorular" ve sonuç dökümü) =====
// .ans sınıfı "Cevapları gizle" açıkken gizlenen her şeydedir (yer kaplamaya devam eder)
// o.no: soldaki numara, o.choice: verilen cevap, o.review: sonuç dökümü mü, o.find: aranan metin
function qaHtml(q, o) {
  const text = o.find ? (t) => markMatches(t, o.find) : esc;
  // aramada bölümler tek listeye karışır; sorunun nereden geldiği üstünde yazar
  let body = o.find ? `<p class="qa-from">${shortSource(q.quiz)} ${q.quiz.no}. ${esc(q.quiz.title)}</p>` : "";
  body += `<p class="qa-q">${text(q.text)}</p>`;
  if (q.type === "open") {
    body += `<div class="model ans"><p class="label">Örnek cevap</p><p>${text(q.explanation)}</p></div>`;
  } else {
    body += `<ol class="qa-opts ${q.type === "tf" ? "tf" : ""}">${q.options.map((option, k) => {
      const right = k === q.answer;
      const picked = o.review && k === o.choice;
      const miss = picked && !right;
      const slot = right ? `<span class="slot ans">${icon("check")}${srOnly(picked ? "Doğru cevap, senin cevabın" : "Doğru cevap")}</span>`
        : miss ? `<span class="slot">${icon("x")}${srOnly("Senin cevabın")}</span>` : "";
      return `<li class="qa-opt${right ? " right" : ""}${picked ? " picked" : ""}${miss ? " miss" : ""}">${
        q.type === "mc" ? `<span class="letter">${LETTERS[k]})</span>` : ""}<span class="txt"><span>${text(option)}</span></span>${slot}</li>`;
    }).join("")}</ol>`;
    if (o.review && o.choice == null) body += `<p class="blank">Boş bıraktın.</p>`;
    if (q.explanation) body += `<p class="explanation ans">${text(q.explanation)}</p>`;
  }
  body += uncertainHtml(q, text);
  if (o.find && ![q.text, ...q.options].some((t) => searchCopy(t).includes(o.find))) body += `<p class="hit">Eşleşme cevapta</p>`;

  const side = o.review ? "" : `<button type="button" class="reveal" data-action="all-reveal" aria-expanded="false"
    aria-label="${o.no}. sorunun cevabını göster">${icon("eye")}</button>`;
  const bookmark = o.review ? "" : `<button type="button" class="bookmark" data-action="all-mark" data-id="${q.id}"
    aria-pressed="${!!store.marked[q.id]}" aria-label="${o.no}. soruyu işaretle" title="Soruyu işaretle">${icon("bookmark")}</button>`;
  return `<article class="qa${o.review ? "" : " can-mark"}"><div class="qa-side"><span class="qa-no">${o.no}</span>${side}</div><div>${body}</div>${bookmark}</article>`;
}

// Çok sütunlu kutu uzadıkça okuyan aşağı inip geri çıkmak zorunda kalır; o yüzden 12'şer soruluk parçalar
const CHUNK = 12;
function chunksHtml(blocks) {
  let html = "";
  for (let i = 0; i < blocks.length; i += CHUNK) html += `<div class="chunk">${blocks.slice(i, i + CHUNK).join("")}</div>`;
  return html;
}

// ===== Kitap (StPageFlip) =====
// Kitapta her soru bir sayfa. "Tüm sorular" 752 sayfa olduğu için sayfaların içi
// sadece açık sayfanın yakınındayken doldurulur (lazy rendering).

let book = null;

// Sayfa ölçüsü ekrana göre: genişlik en fazla 700px, yükseklik çizgi aralığının tam katı
function pageSize() {
  const phone = window.innerWidth < 600;
  const w = Math.min(700, root.clientWidth - (phone ? 24 : 48));
  const rows = Math.floor((window.innerHeight - 170) / 28);
  const maxRows = Math.floor((w * (phone ? 2 : 1.45)) / 28);
  return { w, h: Math.max(18, Math.min(rows, maxRows)) * 28 };
}

const flipShadow = () => (currentTheme() === "dark" ? 0.5 : 0.25);

// render(k): sayfanın şu anki hali, states(k): yazı boyutu seçilirken sığması gereken bütün halleri
function mountBook(shell, { count, start, render, states, onFlip }) {
  const { w, h } = pageSize();
  shell.style.width = w + "px";
  shell.style.height = h + "px";
  shell.innerHTML = `<div class="book">${Array.from({ length: count }, (_, i) =>
    `<div class="page paper" data-i="${i}" style="width:${w}px;height:${h}px"></div>`).join("")}</div>`;
  const pages = [...shell.querySelectorAll(".page")];
  book = { shell, pages, count, render, states, onFlip, w, h, rendered: new Set(), fits: new Map(), dir: 1 };
  ensurePages(start);

  const flip = new St.PageFlip(shell.firstElementChild, {
    width: w, height: h, size: "fixed", usePortrait: true, showCover: false,
    flippingTime: 620, maxShadowOpacity: flipShadow(), drawShadow: true,
    showPageCorners: false, useMouseEvents: false, startPage: start,
  });
  book.flip = flip;
  flip.loadFromHTML(pages);
  flip.on("flip", (e) => {
    // yıkılmış kitabın geç gelen olayını yok say (book artık başka bir örnek olabilir)
    if (!book || e.object !== book.flip || flip !== book.flip) return;
    ensurePages(e.data);
    onFlip(e.data);
  });

  // İleri çevrilen sayfanın arka yüzü için kütüphane sayfanın kopyasını ekler;
  // kopyadaki yazıları gizle ki arkada aynalı yazı görünmesin
  const originals = new Set(pages);
  book.observer = new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.classList?.contains("page") && !originals.has(n) && book?.dir > 0) n.classList.add("page-back");
  })));
  book.observer.observe(shell, { childList: true, subtree: true });

  bindTurnGestures(shell);
}

function unmountBook() {
  if (!book) return;
  book.observer.disconnect();
  const old = book;
  book = null; // önce null: animasyon biterken gelen "flip" olayı yok sayılır (eski sırayı kayda yazmasın)
  // çalışan çevirme animasyonunu bitir ki yarım kalıp sonradan tetiklenmesin
  try { old.flip.getRender().finishAnimation(); } catch (e) {}
  try { old.flip.destroy(); } catch (e) {}
}

function ensurePages(i) {
  for (let k = i - 1; k <= i + 2; k++) {
    if (k >= 0 && k < book.count && !book.rendered.has(k)) renderPage(k);
  }
}

function renderPage(k) {
  const page = book.pages[k];
  page.innerHTML = book.render(k);
  book.rendered.add(k);
  fit(page, k);
  // kütüphane sayfanın stilini her çizimde baştan yazıyor; açık sayfayı hemen yeniden çizdir
  if (book.flip && k === currentPage()) book.flip.update();
}

const currentPage = () => book.flip.getCurrentPageIndex();

function turn(dir) {
  if (!book) return;
  if (reducedMotion()) return stepPage(dir);
  book.dir = dir;
  dir > 0 ? book.flip.flipNext("bottom") : book.flip.flipPrev("bottom");
}

// Animasyonsuz bir sayfa ileri/geri (tuş basılı tutulunca ve hareket azaltılmışken)
function stepPage(dir) {
  if (book.flip.getState() !== "read") book.flip.getRender().finishAnimation();
  const n = currentPage() + dir;
  if (n >= 0 && n < book.count) goToPage(n);
}

function goToPage(n) {
  if (!book) return;
  // animasyon sürerken turnToPage çakışır; önce çevirmeyi bitir
  if (book.flip.getState() !== "read") book.flip.getRender().finishAnimation();
  ensurePages(n);
  book.flip.turnToPage(n);
  book.onFlip(n);
}

// Sayfa yeniden çizilince eski şık butonu DOM'dan gider; odağı aynı şıkka geri ver
function refocusOption(btn) {
  book.pages[Number(btn.dataset.i)].querySelector(`.option[data-k="${btn.dataset.k}"]`)?.focus({ preventScroll: true });
}

// Yazı boyutu merdiveni: önce şıkların arası bir satır boş, sığmazsa sıkışık düzen.
// Satır yüksekliği hep 28px kalır, çizgiler bozulmaz.
const FIT_STEPS = [["spaced", 18], ["spaced", 17], ["spaced", 16], ["compact", 18], ["compact", 17], ["compact", 16], ["compact", 15], ["compact tight", 15]];
const probe = document.getElementById("probe");

function probePages(list) {
  probe.innerHTML = list.map((html) => `<div class="page" style="width:${book.w}px;height:${book.h}px">${html}</div>`).join("");
  return [...probe.querySelectorAll(".page-inner")];
}

function applyFit(inner, [variant, size]) {
  inner.classList.remove("spaced", "compact", "tight");
  inner.classList.add(...variant.split(" "));
  // --fs iç kutuya yazılır: kütüphane sayfanın kendi style'ını her çizimde siler
  inner.style.setProperty("--fs", size + "px");
}

const overflows = (inner) => inner.scrollHeight > inner.clientHeight;

// Sorunun bütün hallerine (cevaptan önce ve sonra) sığan ilk basamak; cevap açılınca sayfa yeniden
// dizilmesin diye soru başına bir kez hesaplanır. Ölçüm ekran dışındaki kopya sayfalarda yapılır.
function chooseFit(k) {
  if (!book.fits.has(k)) {
    const inners = probePages(book.states(k));
    const steps = window.innerWidth < 600 ? FIT_STEPS.filter(([, size]) => size < 18) : FIT_STEPS;
    book.fits.set(k, steps.find((step) => {
      inners.forEach((inner) => applyFit(inner, step));
      return !inners.some(overflows);
    }) || steps[steps.length - 1]);
  }
  return book.fits.get(k);
}

function fit(page, k) {
  const step = chooseFit(k);
  applyFit(page.querySelector(".page-inner"), step);
  // şeritler sayfanın şu anki haline göre ölçülür
  const [inner] = probePages([page.innerHTML]);
  drawMarks(inner, page);
  // en küçük yazıyla da sığmıyorsa (telefonda çok uzun cevaplar) sayfanın içi kaydırılır
  page.classList.toggle("overflow", overflows(inner));
}

// Fontlar geç gelirse dolu sayfaların ölçüsü yanlış kalır; hepsini yeniden ölç
function refitBook() {
  if (!book) return;
  book.fits.clear();
  for (const k of book.rendered) renderPage(k);
}

// Fosforlu kalem şeritleri: işaretli şıkkın her satırı ölçülür (görünmez kopya sayfada),
// gerçek sayfaya hafif eğik, düzensiz uçlu bir şerit eklenir. Animasyon transform ile yapılır.
function drawMarks(inner, page) {
  const realOpts = page.querySelectorAll(".option");
  inner.querySelectorAll(".option").forEach((opt, j) => {
    if (!opt.classList.contains("chosen")) return;
    const box = opt.querySelector(".option-text").getBoundingClientRect();
    const rects = [...opt.querySelector(".ink").getClientRects()];
    const seed = [...realOpts[j].dataset.i + realOpts[j].dataset.k].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
    const rnd = (n) => ((Math.sin(seed + n) * 10000) % 1 + 1) % 1; // aynı şık hep aynı şekilde çizilsin
    const draw = realOpts[j].classList.contains("draw");
    realOpts[j].querySelector(".option-text").insertAdjacentHTML("afterbegin", rects.map((r, n) => `
      <span class="mark ${draw ? "draw" : ""}" style="
        left:${r.left - box.left - 5 + rnd(n) * 2}px; top:${r.top - box.top + r.height / 2 - 11 + rnd(n + 9)}px;
        width:${r.width + 8 + rnd(n + 3) * 5}px; --r:${(rnd(n + 5) - 0.5) * 1.2}deg;
        animation-delay:${Math.min(n * 90, 270)}ms"></span>`).join(""));
  });
}

// Tek seferlik animasyonlar bitince sınıfı kalkar: kütüphane sayfayı gizleyip gösterince baştan oynamasın
app.addEventListener("animationend", (e) => {
  e.target.classList.remove("draw", "enter");
  const inner = e.target.closest(".fresh");
  if (inner && !inner.getAnimations({ subtree: true }).some((a) => a.playState !== "finished")) inner.classList.remove("fresh");
});

// Sayfanın sağ %30'una dokununca ileri, sol %30'una dokununca geri; telefonda yatay kaydırma
function bindTurnGestures(el) {
  const zone = (e) => {
    if (e.target.closest("button, a, select, input")) return 0;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    return x > 0.7 ? 1 : x < 0.3 ? -1 : 0;
  };
  el.addEventListener("click", (e) => {
    const z = zone(e);
    if (z) turn(z);
  });
  el.addEventListener("mousemove", (e) => { el.style.cursor = zone(e) ? "pointer" : ""; });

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
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
  });
}

// ===== İçindekiler =====

// Süresi dolmuş denemeyi kapatır (cevapları kayda işlenir), verisi eskimiş denemeyi siler.
// Her sayfa açılışında ve yeni deneme yaratılmadan önce çağrılır.
let examExpired = false; // İçindekiler'de "süre doldu" satırı için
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

// İçindekiler'de yarım ya da süresi yeni dolmuş denemenin durumu
function unfinishedExamHtml() {
  const ex = store.exam;
  if (!ex) return "";
  if (ex.finishedAt) {
    return examExpired ? `<p class="exam-line">Denemenin süresi doldu. <a class="go" href="#/exam/result">Sonucu gör ${icon("arrow-right")}</a></p>` : "";
  }
  const left = ex.duration ? ex.duration - Math.floor((Date.now() - ex.startedAt) / 1000) : null;
  const answered = Object.keys(ex.choices).length;
  return `<p class="exam-line num"><span>Yarım deneme: ${answered}/${ex.ids.length} cevaplandı${left != null ? `, ${formatTime(left)} kaldı` : ""}</span>
    <a class="go" href="#/exam/run">Devam et ${icon("arrow-right")}</a></p>`;
}

const chapterCount = DATA.sources[0].quizzes.length;
const chapterOf = (source, chapter) => source.quizzes.find((quiz) => quiz.chapter === chapter);

// Bir bölümün satırı: iki kaynağın quizi yan yana iki düğme. Başlık aynı değilse eskisi alta yazılır.
function chapterRowHtml(chapter) {
  const quizzes = DATA.sources.map((source) => chapterOf(source, chapter));
  const [main, old] = quizzes;
  return `
    <li>
      <div class="toc-line"><span class="toc-no">${chapter}</span>
        <p class="toc-title">${esc(main.title)}${old.title !== main.title ? `<small>${shortSource(old)}de: ${esc(old.title)}</small>` : ""}</p></div>
      <div class="chips">${quizzes.map((quiz) => {
        const n = quiz.questions.length;
        const done = quiz.questions.filter((q) => store.answers[q.id]).length;
        return `<a class="chip" href="#/quiz/${quiz.id}" aria-label="${shortSource(quiz)} quiz ${quiz.no}, ${esc(quiz.title)}, ${done} / ${n} çözüldü">
          <i style="--p:${done / n}"></i><em>${shortSource(quiz)}</em><span>${done}/${n}</span>${done === n ? icon("check") : ""}</a>`;
      }).join("")}</div>
    </li>`;
}

// cover: "closed" kapak kapalı, "closing" kapak açıktan kapanarak gelir, "" kapak yok
function renderHome(cover = sessionGet("coverOpened") ? "" : "closed") {
  const solved = solvedCount();
  const total = idsOf(allQuizzes).length;
  app.innerHTML = `
    <section class="view home">
      <div class="scene ${cover === "closing" ? "closing opened" : cover}">
        <div class="clip">
          <div class="toc-paper paper" ${cover ? "inert" : ""}>
            <div class="leaf-l">
              <h1 tabindex="-1">İçindekiler</h1>
              <p class="muted num">${total} soru. ${solved ? `${solved} tanesini çözdün.` : "Bir bölüm seç ya da hepsini oku."}</p>
              ${unfinishedExamHtml()}
              <a class="big-link" href="#/all"><span><b>Tüm sorular ve cevaplar</b><span>${total} soru tek sayfada, aranabilir</span></span>${icon("list-details")}</a>
              <div class="row"><a href="#/exam">Deneme sınavı</a></div>
              <div class="row mix"><span id="mix-label">Karışık çöz</span>
                <div class="seg" role="group" aria-labelledby="mix-label">${DATA.sources.map((s) =>
                  `<a class="seg-link" href="#/mix/${s.id}">${s.title.split(" ")[0]}</a>`).join("")}<a class="seg-link" href="#/mix/all">Hepsi</a></div></div>
              <div class="row"><a href="#/wrong">Yanlışlarım <span class="n">${wrongIds().length}</span></a>
                <a href="#/marked">İşaretlediklerim <span class="n">${markedIds().length}</span></a></div>
              <div class="row toc-foot">
                ${solved ? `<button type="button" class="text-btn" data-action="reset-progress">İlerlemeyi sıfırla</button>` : ""}
                <button type="button" class="text-btn" data-action="close-cover">Defteri kapat</button></div>
            </div>
            <div class="leaf-r">
              <div class="toc-head"><h2>Bölümler</h2>${DATA.sources.map((s) => `<span aria-hidden="true">${s.title.split(" ")[0]}</span>`).join("")}</div>
              <ol class="toc">${Array.from({ length: chapterCount }, (_, c) => chapterRowHtml(c + 1)).join("")}</ol>
            </div>
          </div>
        </div>
        ${cover ? `
          <div class="cover" data-action="open-cover" role="button" tabindex="0" aria-label="Defteri aç">
            <div class="cover-face cover-front">
              <div class="name-label"><dl>
                <div><dt>Ders</dt><dd>BT Etiği</dd></div>
                <div><dt>Konu</dt><dd>${chapterCount} bölüm</dd></div>
                <div><dt>Soru</dt><dd>${total}</dd></div>
              </dl></div>
              <p class="cover-title"><span>Quiz</span><span>Defteri</span></p>
              <span class="band"></span>
              <span class="cover-open">Defteri aç</span>
            </div>
            <div class="cover-face cover-back"></div>
          </div>` : ""}
      </div>
    </section>`;

  // kapanış: kapak açık halde çizilir, bir kare sonra sınıf değişince kapanarak gelir
  if (cover === "closing") {
    const scene = app.querySelector(".scene");
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (scene.classList.contains("opening")) return;
      scene.classList.replace("opened", "closed");
      // kâğıt ancak kapak üstünü örtünce kapak boyuna kırpılır
      setTimeout(() => { if (!scene.classList.contains("opening")) scene.classList.remove("closing"); }, 720);
    }));
  }
  // içindekilerde sağdan sola kaydırınca kapak kapanır
  const sheet = app.querySelector(".toc-paper");
  let start = null;
  sheet.addEventListener("touchstart", (e) => { const t = e.touches[0]; start = { x: t.clientX, y: t.clientY }; }, { passive: true });
  sheet.addEventListener("touchend", (e) => {
    if (!start || app.querySelector(".cover")) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x, dy = t.clientY - start.y;
    start = null;
    if (dx < -70 && Math.abs(dx) > Math.abs(dy) * 1.5) closeCover();
  });
}

function closeCover() {
  try { sessionStorage.removeItem("coverOpened"); } catch (e) {}
  window.scrollTo(0, 0);
  renderHome("closing");
}

// Kapak oturum başına bir kez gösterilir
function sessionGet(key) {
  try { return sessionStorage.getItem(key); } catch (e) { return "1"; }
}

function openCover() {
  const scene = app.querySelector(".scene");
  const cover = scene?.querySelector(".cover");
  if (!cover || scene.classList.contains("opened")) return;
  const focused = cover === document.activeElement;
  scene.classList.remove("closed", "closing");
  scene.classList.add("opening", "opened");
  scene.querySelector(".toc-paper").removeAttribute("inert");
  try { sessionStorage.setItem("coverOpened", "1"); } catch (e) {}
  setTimeout(() => {
    cover.remove();
    scene.classList.remove("opening", "opened");
    if (focused) scene.querySelector("h1").focus({ preventScroll: true });
  }, reducedMotion() ? 160 : 1180);
}

// ===== Yaprak çevirme: İçindekiler'den bölüme geçiş =====
// Yeni ekran hemen altta çizilir; İçindekiler sayfasının kopyası üstünden bir yaprak gibi döner.
let leafTurned = false;
function turnLeaf() {
  const wide = matchMedia("(min-width: 1100px)").matches;
  const sheet = app.querySelector(wide ? ".leaf-r" : ".toc-paper");
  const r = sheet.getBoundingClientRect();
  const top = Math.max(r.top, 0);
  const leaf = document.createElement("div");
  leaf.className = "leaf-turn";
  leaf.setAttribute("aria-hidden", "true");
  leaf.inert = true;
  leaf.style.cssText = `left:${r.left}px;top:${top}px;width:${r.width}px;height:${Math.min(r.bottom, innerHeight) - top}px`;
  const copy = sheet.cloneNode(true);
  copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  copy.style.cssText = `position:absolute;left:0;top:${r.top - top}px;width:${r.width}px;height:${r.height}px`;
  leaf.append(document.createElement("div"));
  leaf.firstChild.append(copy);
  document.body.append(leaf);
  leafTurned = true;
  const timing = { duration: 360, fill: "forwards" };
  leaf.firstChild.animate({ transform: ["rotateY(0deg)", "rotateY(-105deg)"] }, { ...timing, easing: "cubic-bezier(.77, 0, .175, 1)" });
  leaf.firstChild.animate({ opacity: [1, 1, 0], offset: [0, 0.65, 1] }, timing);
  setTimeout(() => leaf.remove(), 370);
}

// klavyeyle, yeni sekmede ya da hareket azaltılmışken yaprak dönmez (detail 0: klavye)
app.addEventListener("click", (e) => {
  const link = e.target.closest('.home a[href^="#/"]');
  if (link && e.detail && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !reducedMotion()) turnLeaf();
});

// ===== Çalışma modu =====
// Bir "liste" hangi soruların hangi sırayla çözüleceğini tutar.
// Anahtarlar: "quiz:yeni-3", "mix:eski", "mix:all", "wrong", "marked"

function makeList(key) {
  const [kind, id] = key.split(":");
  if (kind === "quiz") {
    const quiz = quizById[id];
    if (!quiz) return null;
    return {
      title: quiz.title,
      subtitle: `${shortSource(quiz)}, quiz ${quiz.no}`,
      allHref: `#/all/${quiz.source.id}/${quiz.chapter}`,
      summary: quiz.summary,
      base: idsOf([quiz]),
      canShuffle: true,
    };
  }
  if (kind === "mix") {
    const source = DATA.sources.find((s) => s.id === id);
    if (id !== "all" && !source) return null;
    return {
      title: source ? `${source.title}, karışık` : "Tüm sorular, karışık",
      subtitle: "Rastgele sırayla",
      base: idsOf(source ? source.quizzes : allQuizzes),
      alwaysShuffled: true,
    };
  }
  if (kind === "wrong") {
    return { title: "Yanlışlarım", subtitle: "Doğru yaptığın soru listeden çıkar", base: wrongIds(),
      empty: { title: "Yanlışın yok", text: "Yanlış yaptığın sorular burada toplanır." } };
  }
  if (kind === "marked") {
    return { title: "İşaretlediklerim", subtitle: "Köşesini kıvırdığın sorular", base: markedIds(),
      empty: { title: "İşaretli soru yok", text: "Bir sorunun sağ üst köşesine dokunursan köşesi kıvrılır ve soru buraya gelir." } };
  }
  return null;
}

// içeriği çözdükçe değişen listeler: sıra ve kalınan yer kaydedilmez
const isFixedList = (key) => key === "wrong" || key === "marked";

let session = null; // açık olan çalışma listesi; sayfadan çıkınca sıfırlanır

function startStudy(key) {
  const list = makeList(key);
  if (!list) return renderNotFound();
  // kayıtlı sıra eskimiş olabilir (soru sayısı değişti ya da bir soru silindi)
  const inBase = new Set(list.base);
  const orderOk = (o) => Array.isArray(o) && o.length === inBase.size && new Set(o).size === o.length && o.every((id) => inBase.has(id));
  if (list.alwaysShuffled && !orderOk(store.order[key])) {
    store.order[key] = shuffle(list.base);
    save();
  }
  const saved = store.order[key];
  const ids = orderOk(saved) ? saved : list.base;
  const index = isFixedList(key) ? 0 : Math.min(store.pos[key] || 0, Math.max(ids.length - 1, 0));
  session = { ...list, key, kind: key.split(":")[0], ids, index, shuffled: ids === saved, selected: {}, revealed: {}, drawing: null, startedAt: Date.now() };
  renderStudyView();
}

function renderStudyView() {
  const s = session;
  if (!s.ids.length) return renderEmpty(s.empty);
  unmountBook();
  s.mixed = s.kind !== "quiz";
  const gradable = gradableIds(s.ids).length > 0;
  app.innerHTML = `
    <section class="view study">
      <div class="bar">${backLink()}<h1>${esc(s.title)}</h1></div>
      <div class="bench">
        <div class="bench-book"><div class="book-shell stack"></div>${pagerHtml()}</div>
        <aside class="panel" aria-label="Çalışma araçları">
          <div class="panel-box">
            <p class="sub">${esc(s.subtitle)}</p>
            <label class="field">Soruya git
              <select data-action="jump">${s.ids.map((_, i) => `<option value="${i}">${i + 1}</option>`).join("")}</select></label>
            ${s.canShuffle ? `<label class="switch">Karışık sıra <input type="checkbox" role="switch" data-action="toggle-shuffle" ${s.shuffled ? "checked" : ""}></label>` : ""}
            ${s.alwaysShuffled ? `<button type="button" class="text-btn" data-action="reshuffle">${icon("arrows-shuffle")}Yeniden karıştır</button>` : ""}
            ${s.summary ? `<details><summary>Konu özeti</summary><p>${esc(s.summary)}</p></details>` : ""}
            ${gradable ? `<button type="button" class="text-btn" data-action="quiz-mode">${icon("clock")}Deneme gibi çöz</button>` : ""}
            ${s.allHref ? `<a class="text-btn" href="${s.allHref}">${icon("list-details")}Cevaplarıyla oku</a>` : ""}
            ${gradable ? `<button type="button" class="text-btn" data-action="restart-list">${icon("refresh")}Baştan başla</button>
            <button type="button" class="btn primary" data-action="finish-study">Testi bitir</button>` : ""}
          </div>
          ${keyHintHtml(true)}
        </aside>
      </div>
    </section>`;

  mountBook(app.querySelector(".book-shell"), {
    count: s.ids.length,
    start: s.index,
    render: studyPageHtml,
    states: studyPageStates,
    onFlip: (i) => {
      s.index = i;
      if (!isFixedList(s.key)) {
        store.pos[s.key] = i;
        save();
      }
      updateStudyChrome();
    },
  });
  updateStudyChrome();
}

// çalışma ve deneme ekranlarının ortak parçaları
const backLink = () => `<a class="back" href="#/" aria-label="İçindekiler">${icon("arrow-left")}<span>İçindekiler</span></a>`;
const pagerHtml = () => `
  <nav class="pager" aria-label="Sayfalar">
    <button type="button" class="btn" data-action="prev">${icon("arrow-left")}Önceki</button>
    <span id="count"></span>
    <button type="button" class="btn" data-action="next">Sonraki${icon("arrow-right")}</button>
  </nav>`;
const keyHintHtml = (check) => `
  <p class="kbd-hint"><span>${icon("arrow-left")}${icon("arrow-right")} çevir</span><span>1–4 seç</span>${check ? "<span>Enter kontrol</span>" : ""}</p>`;

function updatePager(i, count) {
  app.querySelector("#count").textContent = `${i + 1} / ${count}`;
  app.querySelector('[data-action="prev"]').disabled = i === 0;
  app.querySelector('[data-action="next"]').disabled = i === count - 1;
}

function updateStudyChrome() {
  const s = session;
  updatePager(s.index, s.ids.length);
  app.querySelector('[data-action="jump"]').value = s.index;
}

function studyPageHtml(i) {
  const s = session;
  const q = questionById[s.ids[i]];
  const rev = s.revealed[q.id];
  return studyPage(q, i, {
    selected: s.selected[q.id],
    drawing: s.drawing === q.id ? s.selected[q.id] : null,
    rev,
    fresh: s.fresh === q.id,
    past: rev ? null : store.answers[q.id],
  });
}

// Yazı boyutu bu iki hale birden sığacak şekilde seçilir: cevaptan önce ve sonra
const studyPageStates = (i) => {
  const q = questionById[session.ids[i]];
  return [
    studyPage(q, i, { past: { correct: false } }),
    studyPage(q, i, { selected: 0, rev: {} }),
  ];
};

function studyPage(q, i, { selected, drawing, rev, fresh, past }) {
  let actions = "";
  if (q.type === "open") {
    if (!rev) {
      actions = `<button type="button" class="btn primary" data-action="show-open" data-i="${i}">Cevabı göster</button>`;
    } else if (!rev.result) {
      actions = `<span class="muted">Kendini değerlendir:</span>
        <button type="button" class="btn" data-action="open-known" data-i="${i}">Bildim</button>
        <button type="button" class="btn" data-action="open-unknown" data-i="${i}">Bilemedim</button>`;
    } else {
      actions = rev.result === "known"
        ? `<span class="ok">Bildim olarak işaretlendi.</span>`
        : `<span class="bad">Bilemedim olarak işaretlendi, yanlışlarına eklendi.</span>`;
    }
  } else if (!rev) {
    actions = `<button type="button" class="btn primary" data-action="check" data-i="${i}" ${selected == null ? "disabled" : ""}>Cevabı kontrol et</button>`;
  }

  return `
    <button type="button" class="dogear" data-action="mark" data-i="${i}" aria-pressed="${!!store.marked[q.id]}"
      title="Köşeyi kıvır: soruyu işaretle" aria-label="Soruyu işaretle"></button>
    <div class="page-inner ${fresh ? "fresh" : ""}">
      ${questionHtml(q, { selected, drawing, revealed: !!rev, past, mixed: session.mixed, action: "select", i })}
      ${actions ? `<div class="actions">${actions}</div>` : ""}
    </div>
    <div class="folio">${i + 1}</div>`;
}

// açık uçlu sorular puanlanmaz; quiz ve deneme sadece şıklı soruları alır
const gradableIds = (ids) => ids.filter((id) => questionById[id].type !== "open");

const pageQuestion = (btn) => questionById[(session ? session.ids : store.exam.ids)[Number(btn.dataset.i)]];

// ===== Deneme sınavı =====

function examScopes() {
  return [
    ["all", "Tüm sorular", allQuizzes],
    ...DATA.sources.map((s) => [`src:${s.id}`, `${s.title} (hepsi)`, s.quizzes]),
    ...allQuizzes.map((quiz) => [`quiz:${quiz.id}`, `${shortSource(quiz)} ${quiz.no}. ${quiz.title}`, [quiz]]),
  ];
}

const maxCount = (value) => gradableIds(idsOf(examScopes().find(([v]) => v === value)[2])).length;

function renderExamSetup() {
  const ex = store.exam;
  app.innerHTML = `
    <section class="view single">
      <div class="bar">${backLink()}</div>
      <div class="sheet paper stack">
        <h1>Deneme sınavı</h1>
        <p class="muted">Cevaplar sınav bitince gösterilir. Açık uçlu sorular denemeye girmez.</p>
        ${ex && !ex.finishedAt ? `<p><a class="go" href="#/exam/run">Yarım kalmış denemene devam et ${icon("arrow-right")}</a></p>` : ""}
        ${ex && ex.finishedAt ? `<p><a class="go" href="#/exam/result">Son denemenin sonucunu gör ${icon("arrow-right")}</a></p>` : ""}
        <form class="exam-form gap" data-action="start-exam" novalidate>
          <label>Kapsam
            <select name="scope" data-action="exam-scope">${examScopes().map(([value, label]) =>
              `<option value="${value}">${esc(label)}</option>`).join("")}</select></label>
          <div class="two">
            <div>
              <label>Soru sayısı <input name="count" type="number" inputmode="numeric" min="1" max="${maxCount("all")}" value="20"
                data-action="exam-check" aria-describedby="count-hint"></label>
              <p class="hint" id="count-hint"></p>
              <div class="quick" role="group" aria-label="Hazır soru sayıları">${[10, 20, 40].map((n) =>
                `<button type="button" class="btn" data-action="exam-count" data-n="${n}">${n}</button>`).join("")}</div>
            </div>
            <div>
              <label>Süre (dakika) <input name="minutes" type="number" inputmode="numeric" min="0" value="0" aria-describedby="time-hint"></label>
              <p class="hint" id="time-hint">0 yazarsan süre tutulmaz</p>
            </div>
          </div>
          <div class="actions"><button class="btn primary" type="submit">Denemeyi başlat</button></div>
        </form>
      </div>
    </section>`;
  checkExamCount();
}

// Soru sayısının altındaki yardım yazısını günceller; sayı kapsama uyuyorsa true
function checkExamCount() {
  const form = app.querySelector(".exam-form");
  const max = maxCount(form.scope.value);
  const n = Number(form.count.value);
  const valid = Number.isInteger(n) && n >= 1 && n <= max;
  form.count.max = max;
  form.count.setAttribute("aria-invalid", !valid);
  const hint = app.querySelector("#count-hint");
  hint.textContent = valid ? `Bu kapsamda en fazla ${max} soru var` : `1 ile ${max} arasında bir sayı yaz`;
  hint.classList.toggle("bad", !valid);
  form.querySelectorAll(".quick .btn").forEach((b) => { b.disabled = Number(b.dataset.n) > max; });
  return valid;
}

async function startExam(form) {
  if (!checkExamCount()) return form.count.focus();
  if (!(await mayReplaceExam())) return;
  const [, label, quizzes] = examScopes().find(([value]) => value === form.scope.value);
  const pool = gradableIds(idsOf(quizzes));
  const count = Math.max(1, Math.min(parseInt(form.count.value, 10) || 20, pool.length));
  store.exam = {
    title: label,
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
let examDrawing = null;
let examMixed = false;    // denemede birden çok quizden soru var mı
let lowTimeSaid = false;  // "Son 1 dakika" bir kez duyurulur

// kayıtlı denemedeki bir soru artık veride yoksa (soru dosyası güncellendi) deneme kullanılamaz
const examValid = (ex) => Array.isArray(ex.ids) && ex.ids.length > 0 && !!ex.choices && ex.ids.every((id) => questionById[id]);

function dropExam() {
  store.exam = null;
  save();
  location.replace("#/exam");
}

// telefonda başlık satırında, geniş ekranda yan panelde görünür; ikisini de tick() yazar
const timerHtml = () => `<span class="timer">${icon("clock")}<span class="time"></span><span class="timer-note">Son 1 dakika</span></span>`;

function renderExamRun() {
  const ex = store.exam;
  if (!ex || !examValid(ex)) return dropExam();
  if (ex.finishedAt) return location.replace("#/exam/result");

  unmountBook();
  examMixed = new Set(ex.ids.map((id) => questionById[id].quiz.id)).size > 1;
  app.innerHTML = `
    <section class="view study">
      <div class="bar">${backLink()}<h1>${esc(ex.title)}</h1>${timerHtml()}</div>
      <div class="bench">
        <div class="bench-book"><div class="book-shell stack"></div>${pagerHtml()}</div>
        <aside class="panel" aria-label="Deneme durumu">
          <div class="panel-box">
            ${timerHtml()}
            <p id="answered" class="num"></p>
            <div class="grid" id="grid">${ex.ids.map((id, k) =>
              `<button type="button" class="cell" data-action="exam-go" data-i="${k}">${k + 1}</button>`).join("")}</div>
            <button type="button" class="btn primary" data-action="finish-exam">Testi bitir</button>
          </div>
          ${keyHintHtml(false)}
        </aside>
      </div>
    </section>`;

  mountBook(app.querySelector(".book-shell"), {
    count: ex.ids.length,
    start: Math.min(ex.index, ex.ids.length - 1),
    render: (i) => {
      const q = questionById[store.exam.ids[i]];
      const choice = store.exam.choices[q.id];
      return examPage(q, i, choice, examDrawing === q.id ? choice : null);
    },
    states: (i) => [examPage(questionById[store.exam.ids[i]], i, 0, null)],
    onFlip: (i) => {
      ex.index = i;
      save();
      updateExamChrome();
    },
  });
  ex.ids.forEach((_, k) => paintCell(k));
  updateExamChrome();

  clearInterval(timer);
  lowTimeSaid = false;
  tick();
  timer = setInterval(tick, 1000);
}

function examPage(q, i, choice, drawing) {
  return `
    <div class="page-inner">
      ${questionHtml(q, { selected: choice, drawing, revealed: false, mixed: examMixed, action: "exam-select", i })}
      ${choice != null ? `<div class="actions"><button type="button" class="text-btn" data-action="exam-clear" data-i="${i}">Boş bırak</button></div>` : ""}
    </div>
    <div class="folio">${i + 1}</div>`;
}

function paintCell(k) {
  const ex = store.exam;
  const cell = app.querySelector("#grid").children[k];
  const done = ex.choices[ex.ids[k]] != null;
  cell.classList.toggle("done", done);
  cell.setAttribute("aria-label", `Soru ${k + 1}, ${done ? "cevaplandı" : "boş"}`);
}

function updateExamChrome() {
  const ex = store.exam;
  updatePager(ex.index, ex.ids.length);
  app.querySelector("#answered").textContent = `${Object.keys(ex.choices).length} / ${ex.ids.length} cevaplandı`;
  const grid = app.querySelector("#grid");
  paintCell(ex.index);
  grid.querySelector("[aria-current]")?.removeAttribute("aria-current");
  const cell = grid.children[ex.index];
  cell.setAttribute("aria-current", "true");
  // sadece ızgara kayar; scrollIntoView sayfayı da kaydırırdı
  const top = cell.offsetTop - grid.offsetTop;
  if (top < grid.scrollTop || top + cell.offsetHeight > grid.scrollTop + grid.clientHeight) {
    grid.scrollTop = top - (grid.clientHeight - cell.offsetHeight) / 2;
  }
  if (grid.contains(document.activeElement)) cell.focus({ preventScroll: true });
}

// Her saniye çalışır: geçen ya da kalan süreyi yazar, süre bitince sınavı kapatır
function tick() {
  const ex = store.exam;
  const timers = app.querySelectorAll(".timer");
  if (!ex || ex.finishedAt || !timers.length) return clearInterval(timer);
  const elapsed = Math.floor((Date.now() - ex.startedAt) / 1000);
  const left = ex.duration - elapsed;
  if (ex.duration && left <= 0) return finishExam(true);
  const low = !!ex.duration && left <= 60;
  timers.forEach((el) => {
    el.querySelector(".time").textContent = formatTime(ex.duration ? left : elapsed);
    el.classList.toggle("low", low);
  });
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
    if (!(await ask(blank ? `${blank} soru boş. Testi bitirmek istiyor musun?` : "Testi bitirmek istiyor musun?", "Testi bitir"))) return;
    if (store.exam !== ex || ex.finishedAt) return; // onay beklerken süre dolmuş olabilir
  }
  clearInterval(timer);
  closeExam(timeUp);
  location.replace("#/exam/result");
}

// Denemeyi kapatır ve cevapları kayda işler (yönlendirme yapmaz; İçindekiler de kullanır)
function closeExam(timeUp) {
  const ex = store.exam;
  ex.finishedAt = timeUp ? ex.startedAt + ex.duration * 1000 : Date.now();
  for (const [id, choice] of Object.entries(ex.choices)) {
    store.answers[id] = { correct: choice === questionById[id].answer, choice };
  }
  save();
}

const REVIEW_KINDS = [["all", "Hepsi"], ["ok", "Doğrular"], ["bad", "Yanlışlar"], ["blank", "Boşlar"]];
const reviewKind = (ex, id) => (ex.choices[id] == null ? "blank" : ex.choices[id] === questionById[id].answer ? "ok" : "bad");

function renderExamResult() {
  const ex = store.exam;
  if (!ex || !examValid(ex)) return dropExam();
  if (!ex.finishedAt) return location.replace("#/exam");
  examExpired = false; // sonuç görüldü; İçindekiler'deki "süre doldu" satırı kalksın

  const total = ex.ids.length;
  const n = { all: total, ok: 0, bad: 0, blank: 0 };
  for (const id of ex.ids) n[reviewKind(ex, id)]++;
  const pct = total ? Math.round((100 * n.ok) / total) : 0;
  const note = pct >= 85 ? "Aferin!" : pct >= 70 ? "İyi, devam." : pct >= 50 ? "Biraz daha çalış." : "Tekrar et.";
  const spent = Math.round((ex.finishedAt - ex.startedAt) / 1000);

  app.innerHTML = `
    <section class="view wide">
      <div class="bar">${backLink()}</div>
      <div class="stack">
        <div class="result-head paper">
          <div>
            <h1>Sonuç</h1>
            <p class="muted num">${esc(ex.title)}, ${total} soru, ${formatTime(spent)} sürdü</p>
            <ul class="score num gap">
              <li class="ok">${icon("check")}${n.ok} doğru</li>
              <li class="bad">${icon("x")}${n.bad} yanlış</li>
              <li>${n.blank} boş</li>
              <li>%${pct}</li>
            </ul>
          </div>
          <div class="verdict">
            <div class="grade" role="img" aria-label="${total} soruda ${n.ok} doğru">
              <svg viewBox="0 0 210 112" aria-hidden="true"><path d="M 150 14 C 205 22, 214 80, 140 98 C 80 110, 14 98, 8 60 C 2 22, 70 6, 128 10 C 150 12, 168 18, 176 24"/></svg>
              <div class="grade-text">${n.ok}/${total}</div>
            </div>
            <p class="teacher-note">${note}</p>
          </div>
          <div class="actions">
            <button type="button" class="btn primary" data-action="retry-test">Aynı testi tekrar çöz</button>
            <a class="btn" href="#/exam">Yeni deneme</a>
            ${n.bad ? `<a class="btn" href="#/wrong">Yanlışlarımı çöz</a>` : ""}
          </div>
        </div>
        <div class="review">
          <div class="review-filter num" role="group" aria-label="Soruları süz">${REVIEW_KINDS.map(([kind, label]) =>
            `<button type="button" class="btn filter" data-action="filter-review" data-kind="${kind}"
              aria-pressed="${kind === "all"}" ${n[kind] ? "" : "disabled"}>${label} (${n[kind]})</button>`).join("")}</div>
          <div id="review-list"></div>
        </div>
      </div>
    </section>`;
  renderReview("all");
}

function renderReview(kind) {
  const ex = store.exam;
  const blocks = ex.ids.flatMap((id, i) => (kind === "all" || reviewKind(ex, id) === kind
    ? qaHtml(questionById[id], { no: i + 1, choice: ex.choices[id], review: true }) : []));
  app.querySelector("#review-list").innerHTML = chunksHtml(blocks);
}

// ===== Tüm sorular (#/all) =====
// Süzgeçler adreste (#/all/yeni/3), arama ve "Cevapları gizle" sadece bellekte tutulur.

const ALL_ROUTE = /^#\/all(?:\/(yeni|eski))?(?:\/(10|[1-9]))?$/;
let allView = null;           // { source, chapter, query, hide }
const allBlocks = new Map();  // arama yokken soru başına hazır HTML

// Aramada büyük/küçük harf ve Türkçe harf farkı sayılmaz. Harfler bire bir çevrilir: kopyanın uzunluğu
// aslıyla aynıdır, bulunan yer asıl metinde de geçerlidir.
const FOLD = { ğ: "g", ü: "u", ş: "s", ı: "i", ö: "o", ç: "c", â: "a", î: "i", û: "u" };
const fold = (text) => text.toLocaleLowerCase("tr").replace(/[ğüşıöçâîû]/g, (c) => FOLD[c]);
const searchCopies = new Map();
function searchCopy(text) {
  let copy = searchCopies.get(text);
  if (copy == null) searchCopies.set(text, copy = fold(text.normalize("NFC")));
  return copy;
}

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

function renderAll(source, chapter) {
  allView = { source: source || "all", chapter: Number(chapter) || 0, query: "", hide: false };
  allBlocks.clear();
  const print = `<button type="button" class="icon-btn print-btn" data-action="all-print" aria-label="Yazdır" title="Yazdır">${icon("printer")}</button>`;
  app.innerHTML = `
    <section class="view all">
      <div class="all-head"><div><h1>Tüm sorular</h1><p>${idsOf(allQuizzes).length} soru, cevapları ve açıklamalarıyla.</p></div>${print}</div>
      <div id="all-top"></div>
      <div class="all-bar">
        <fieldset class="seg" aria-label="Kaynak">${[["all", "Hepsi"], ...DATA.sources.map((s) => [s.id, s.title.split(" ")[0]])].map(([value, label]) =>
          `<label><input type="radio" name="source" value="${value}" data-action="all-source">${label}</label>`).join("")}</fieldset>
        <select class="chapter" data-action="all-chapter" aria-label="Bölüm"></select>
        <div class="search">${icon("search")}
          <input type="search" id="all-q" aria-label="Sorularda ara" placeholder="Ara" autocomplete="off" enterkeyhint="search">
          <button type="button" class="icon-btn" data-action="all-clear" aria-label="Aramayı temizle" hidden>${icon("x")}</button></div>
        <span class="all-count" role="status"></span>
        <button type="button" class="btn hide-btn" data-action="all-hide" aria-pressed="false" title="Cevapları gizle">${icon("eye-off")}<span>Cevapları gizle</span></button>
        ${print}
      </div>
      <p class="all-count below" role="status"></p>
      <div class="all-list stack" id="all-list"></div>
    </section>`;
  // araç çubuğu üste yapışınca altında ince bir çizgi belirir
  const bar = app.querySelector(".all-bar");
  new IntersectionObserver(([e]) => bar.classList.toggle("stuck", !e.isIntersecting && e.boundingClientRect.top < 0))
    .observe(app.querySelector("#all-top"));
  updateAllList();
}

const allChapterTitle = (chapter) =>
  chapterOf(DATA.sources.find((s) => s.id === allView.source) || DATA.sources[0], chapter).title;

function updateAllList() {
  const v = allView;
  const typed = v.query.trim();
  const find = typed.length > 1 ? fold(typed.normalize("NFC")) : "";
  const hits = (q) => [q.text, ...q.options, q.explanation, q.uncertainNote || ""].some((t) => searchCopy(t).includes(find));

  const quizzes = DATA.sources.filter((s) => v.source === "all" || v.source === s.id)
    .flatMap((s) => s.quizzes).filter((quiz) => !v.chapter || v.chapter === quiz.chapter);
  let total, html;
  if (find) {
    // bölüm başlıkları olmadan tek liste: az sonuçta sütunlar boş kalmaz
    const list = quizzes.flatMap((quiz) => quiz.questions.filter(hits));
    total = list.length;
    html = `<section>${chunksHtml(list.map((q) => qaHtml(q, { no: q.no, find })))}</section>`;
  } else {
    total = idsOf(quizzes).length;
    html = quizzes.map((quiz) => `<section>
      <div class="sec-head"><h2>${shortSource(quiz)} ${quiz.no}. ${esc(quiz.title)}</h2><span>${quiz.questions.length} soru</span></div>
      ${chunksHtml(quiz.questions.map(allBlockHtml))}</section>`).join("");
  }
  if (!total) {
    html = `<div class="none"><h2>"${esc(typed)}" için soru bulunamadı</h2><p>Daha kısa bir kelime dene ya da filtreleri kaldır.</p>
      <button type="button" class="btn primary" data-action="all-reset">Filtreleri temizle</button></div>`;
  } else if (v.chapter && v.chapter < chapterCount) {
    html += `<div class="all-next"><button type="button" class="btn" data-action="all-next">Sonraki bölüm: ${v.chapter + 1}. ${esc(allChapterTitle(v.chapter + 1))}${icon("arrow-right")}</button></div>`;
  }
  app.querySelector("#all-list").innerHTML = html;
  app.querySelectorAll(".all-count").forEach((el) => { el.textContent = find ? `${total} soru bulundu` : `${total} soru`; });

  // araç çubuğu ve adres seçimi göstersin
  app.querySelector(`.all-bar [value="${v.source}"]`).checked = true;
  const select = app.querySelector(".chapter");
  select.innerHTML = `<option value="0">Bütün bölümler</option>` + Array.from({ length: chapterCount }, (_, c) =>
    `<option value="${c + 1}">${c + 1}. ${esc(allChapterTitle(c + 1))}</option>`).join("");
  select.value = v.chapter;
  app.querySelector('[data-action="all-clear"]').hidden = !v.query;
  const hash = "#/all" + (v.source !== "all" ? `/${v.source}` : "") + (v.chapter ? `/${v.chapter}` : "");
  if (location.hash !== hash) try { history.replaceState(null, "", hash); } catch (e) {}
}

function allBlockHtml(q) {
  if (!allBlocks.has(q.id)) allBlocks.set(q.id, qaHtml(q, { no: q.no }));
  return allBlocks.get(q.id);
}

// Süzgeç değişince liste baştan başlar; ekran aşağıdaysa listenin başına döner
function filterAll(change) {
  Object.assign(allView, change);
  updateAllList();
  const top = app.querySelector("#all-top").getBoundingClientRect().top + window.scrollY;
  if (window.scrollY > top) window.scrollTo(0, top);
}

let searchTimer;
function searchAll(value, wait = 150) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { if (allView) filterAll({ query: value }); }, wait);
}

// ===== Tıklamalar =====
// Her butonda data-action="..." yazar; tek bir dinleyici hangisine tıklandığına bakıp
// aşağıdaki listeden ilgili işlemi çalıştırır (event delegation).

// cevap yeni açıldı: ikon ve açıklama bir kez belirerek gelir
function renderFresh(btn, q) {
  session.fresh = q.id;
  renderPage(Number(btn.dataset.i));
  session.fresh = null;
}

const actions = {
  // çalışma
  select(btn) {
    const q = pageQuestion(btn);
    if (session.revealed[q.id]) return;
    session.selected[q.id] = Number(btn.dataset.k);
    session.drawing = q.id;
    renderPage(Number(btn.dataset.i));
    session.drawing = null;
    refocusOption(btn);
  },
  check(btn) {
    const q = pageQuestion(btn);
    const choice = session.selected[q.id];
    if (choice == null) return;
    session.revealed[q.id] = { choice };
    record(q.id, choice === q.answer, choice);
    renderFresh(btn, q);
  },
  "show-open"(btn) {
    const q = pageQuestion(btn);
    session.revealed[q.id] = {};
    renderFresh(btn, q);
  },
  "open-known"(btn) {
    const q = pageQuestion(btn);
    session.revealed[q.id].result = "known";
    record(q.id, true);
    renderPage(Number(btn.dataset.i));
  },
  "open-unknown"(btn) {
    const q = pageQuestion(btn);
    session.revealed[q.id].result = "unknown";
    record(q.id, false);
    renderPage(Number(btn.dataset.i));
  },
  mark(btn) {
    const q = pageQuestion(btn);
    if (store.marked[q.id]) delete store.marked[q.id];
    else store.marked[q.id] = true;
    save();
    btn.setAttribute("aria-pressed", !!store.marked[q.id]);
  },
  prev() { turn(-1); },
  next() { turn(1); },
  jump(select) { goToPage(Number(select.value)); },
  "toggle-shuffle"(input) {
    if (input.checked) store.order[session.key] = shuffle(session.base);
    else delete store.order[session.key];
    session.shuffled = input.checked;
    session.ids = store.order[session.key] || session.base;
    session.index = 0;
    store.pos[session.key] = 0;
    save();
    renderStudyView();
  },
  reshuffle() {
    store.order[session.key] = shuffle(session.base);
    session.ids = store.order[session.key];
    session.index = 0;
    store.pos[session.key] = 0;
    save();
    renderStudyView();
  },

  // deneme
  "exam-select"(btn) {
    const q = pageQuestion(btn);
    store.exam.choices[q.id] = Number(btn.dataset.k);
    save();
    examDrawing = q.id;
    renderPage(Number(btn.dataset.i));
    examDrawing = null;
    refocusOption(btn);
    updateExamChrome();
  },
  "exam-clear"(btn) {
    delete store.exam.choices[pageQuestion(btn).id];
    save();
    renderPage(Number(btn.dataset.i));
    updateExamChrome();
  },
  "exam-go"(btn) { goToPage(Number(btn.dataset.i)); },
  "finish-exam"() { finishExam(false); },
  // açık çalışma listesini süresiz bir teste çevir: cevaplar "Testi bitir" deyince görünür
  async "quiz-mode"() {
    const { title, ids: all } = session;
    const ids = gradableIds(all);
    if (!ids.length || !(await mayReplaceExam())) return;
    store.exam = { title, ids, choices: {}, index: 0, startedAt: Date.now(), duration: 0, finishedAt: null };
    save();
    location.hash = "#/exam/run";
  },

  // genel
  "open-cover"() { openCover(); },
  "close-cover"() { closeCover(); },
  // sonuç dökümünde sadece doğruları / yanlışları / boşları göster
  "filter-review"(btn) {
    app.querySelectorAll(".filter").forEach((b) => b.setAttribute("aria-pressed", b === btn));
    renderReview(btn.dataset.kind);
  },
  "exam-scope"(select) {
    const { count } = select.form;
    count.value = Math.min(count.value, maxCount(select.value)) || 1;
    checkExamCount();
  },
  "exam-check"() { checkExamCount(); },
  "exam-count"(btn) {
    btn.form.count.value = btn.dataset.n;
    checkExamCount();
  },

  // tüm sorular
  "all-source"(input) { filterAll({ source: input.value }); },
  "all-chapter"(select) { filterAll({ chapter: Number(select.value) }); },
  "all-next"() { filterAll({ chapter: allView.chapter + 1 }); },
  "all-clear"() {
    const input = app.querySelector("#all-q");
    input.value = "";
    searchAll("", 0);
    input.focus();
  },
  "all-reset"() {
    app.querySelector("#all-q").value = "";
    clearTimeout(searchTimer);
    filterAll({ source: "all", chapter: 0, query: "" });
  },
  // yanıtlar gizlenince yerleri korunur; soruya dokununca sadece onunki açılır
  "all-hide"(btn) {
    allView.hide = !allView.hide;
    btn.setAttribute("aria-pressed", allView.hide);
    const list = app.querySelector("#all-list");
    list.classList.toggle("hiding", allView.hide);
    list.querySelectorAll(".qa.open").forEach((qa) => {
      qa.classList.remove("open");
      qa.querySelector(".reveal").setAttribute("aria-expanded", false);
    });
  },
  "all-reveal"(btn) {
    btn.setAttribute("aria-expanded", btn.closest(".qa").classList.toggle("open"));
  },
  "all-mark"(btn) {
    const { id } = btn.dataset;
    if (store.marked[id]) delete store.marked[id];
    else store.marked[id] = true;
    save();
    allBlocks.delete(id);
    btn.setAttribute("aria-pressed", !!store.marked[id]);
  },
  "all-print"() { window.print(); },

  // çalışma modunda testi bitir: kontrol edilen cevaplardan sonuç sayfası oluşur
  async "finish-study"() {
    const s = session;
    const ids = gradableIds(s.ids);
    const choices = {};
    for (const id of ids) {
      const q = questionById[id];
      // yanlışlar/işaretliler listesinde eski cevap sayılmaz: dokunulmayan soru boş kalır
      const past = isFixedList(s.key) ? null : store.answers[id];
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
    const base = key && !isFixedList(key) ? makeList(key)?.base : null;
    if (base) {
      const n = base.filter((id) => store.answers[id]).length;
      if (n && !(await ask(`Bu listedeki ${n} cevabın silinip baştan başlanacak.`, "Baştan başla"))) return;
      for (const id of base) delete store.answers[id];
      delete store.pos[key];
      save();
      location.hash = "#/" + key.replace(":", "/");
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
    if (!isFixedList(s.key)) {
      if (!(await ask("Bu listedeki cevapların silinip baştan başlansın mı?", "Baştan başla")) || session !== s) return;
      for (const id of s.base) delete store.answers[id];
      delete store.pos[s.key];
      save();
    }
    startStudy(s.key);
  },
  async "reset-progress"() {
    if (!(await ask("Bütün ilerlemen (çözdüğün sorular, yanlışların, işaretlerin, denemeler) silinsin mi?", "Hepsini sil"))) return;
    Object.assign(store, { answers: {}, pos: {}, order: {}, exam: null, marked: {} });
    save();
    renderHome();
  },
};

app.addEventListener("click", (e) => {
  const el = e.target.closest("button[data-action], .cover[data-action]");
  if (el && actions[el.dataset.action]) actions[el.dataset.action](el);
});
app.addEventListener("change", (e) => {
  const el = e.target.closest("select[data-action], input[data-action]");
  if (el && actions[el.dataset.action]) actions[el.dataset.action](el);
});
app.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.dataset.action === "start-exam") startExam(e.target);
});
app.addEventListener("input", (e) => {
  if (e.target.id === "all-q") searchAll(e.target.value);
  else if (e.target.name === "count") checkExamCount();
});

// Klavye: ← → sayfa çevirir, 1-4 şık seçer, Enter cevabı kontrol eder
document.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  // kapak bir düğme gibi davranır: Enter ya da Boşluk ile açılır
  if (e.target.classList?.contains("cover") && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    openCover();
    return;
  }
  if (!book || openDialog || e.target.closest("input, select, textarea")) return;
  const page = book.pages[currentPage()];
  // sayfa çevrilirken 1-4 ve Enter yok sayılır; yoksa animasyondaki sayfa değişir
  const reading = book.flip.getState() === "read";
  // tuş basılı tutulunca sayfalar animasyonsuz geçer
  const go = e.repeat ? stepPage : turn;
  if (e.key === "ArrowLeft") go(-1);
  else if (e.key === "ArrowRight") go(1);
  else if (!reading) return;
  else if (e.key >= "1" && e.key <= "4") page.querySelectorAll(".option:not(:disabled)")[e.key - 1]?.click();
  else if (e.key === "Enter" && (!e.target.closest("a, summary, button") || e.target.matches(".option.chosen"))) {
    // şık seçilince odak o şıkta kalır; Enter orada da cevabı kontrol etmeli
    const btn = page.querySelector('[data-action="check"], [data-action="show-open"]');
    if (!btn) return;
    e.preventDefault();
    btn.click();
  }
});

// Ekran genişliği değişirse (telefon yan çevrilince) kitabı yeni ölçüyle yeniden kur
let lastWidth = window.innerWidth;
let resizeTimer;
window.addEventListener("resize", () => {
  if (window.innerWidth === lastWidth) return; // telefonda adres çubuğu açılıp kapanınca sadece yükseklik değişir
  lastWidth = window.innerWidth;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (book && session) renderStudyView();
    else if (book && location.hash === "#/exam/run") renderExamRun();
  }, 250);
});

// ===== Boş ve bulunamayan sayfalar =====

function renderEmpty({ title, text, button = "Bölüm seç" }) {
  document.body.dataset.route = "none"; // kitap yok: kalemler de gerekmez
  pensEl.hidden = true;
  app.innerHTML = `
    <section class="view single">
      <div class="sheet paper stack">
        <h1>${title}</h1>
        <p>${text}</p>
        <div class="actions"><a class="btn primary" href="#/">${button}</a></div>
      </div>
    </section>`;
}

const renderNotFound = () =>
  renderEmpty({ title: "Bu sayfa defterde yok", text: "Adres yanlış olabilir.", button: "İçindekiler'e dön" });

// Üçüncü alan body[data-route] olur: üst bardaki kalemler sadece çalışma ve denemede görünür
const routes = [
  [/^#\/?$/, () => renderHome(), "home"],
  [/^#\/quiz\/([\w-]+)$/, (m) => startStudy(`quiz:${m[1]}`), "study"],
  [/^#\/mix\/([\w-]+)$/, (m) => startStudy(`mix:${m[1]}`), "study"],
  [/^#\/wrong$/, () => startStudy("wrong"), "study"],
  [/^#\/marked$/, () => startStudy("marked"), "study"],
  [/^#\/exam$/, () => renderExamSetup(), "setup"],
  [/^#\/exam\/run$/, () => renderExamRun(), "run"],
  [/^#\/exam\/result$/, () => renderExamResult(), "result"],
  [ALL_ROUTE, (m) => renderAll(m[1], m[2]), "all"],
];

const allLink = document.getElementById("all-link");
let routed = false;

function router() {
  clearInterval(timer);
  unmountBook();
  session = null;
  allView = null;
  document.getElementById("live").textContent = "";
  openDialog?.close();
  settleExam();
  const hash = location.hash || "#/";
  const [pattern, render, name] = routes.find(([p]) => p.test(hash)) || [/^/, renderNotFound, "none"];
  document.body.dataset.route = name;
  pensEl.hidden = name !== "study" && name !== "run";
  togglePens(false);
  if (name === "all") allLink.setAttribute("aria-current", "page");
  else allLink.removeAttribute("aria-current");
  render(hash.match(pattern));
  window.scrollTo(0, 0);
  // yeni ekran kısa bir solmayla gelir; ilk açılışta ve yaprak dönerken gerekmez
  if (routed && !leafTurned) app.firstElementChild?.classList.add("enter");
  routed = true;
  leafTurned = false;
}

window.addEventListener("hashchange", router);

// Sayfa ölçümleri (fit) yazı tipine bağlı; fontlar gelmeden çizilirse sığdırma yanlış çıkar.
// Fontlar yüklenince ilk çizim yapılır, ama yavaş ağda sayfa boş kalmasın diye 1,5 sn sınır var;
// geç gelen fontlardan sonra kitap yeniden ölçülür.
const FONTS = ['400 16px "Atkinson Hyperlegible Next"', '600 16px "Atkinson Hyperlegible Next"', '700 16px Gabarito', '600 16px Caveat'];
const fontsLoaded = document.fonts
  ? Promise.all(FONTS.map((font) => document.fonts.load(font, "ağşıİ"))).catch(() => {})
  : Promise.resolve();
let fontsLate = true;
fontsLoaded.then(() => { fontsLate = false; });
Promise.race([fontsLoaded, new Promise((resolve) => setTimeout(resolve, 1500))]).then(() => {
  router();
  if (fontsLate) fontsLoaded.then(refitBook);
});

// ===== Tema (açık / koyu) =====

const themeButton = document.getElementById("theme-toggle");
const currentTheme = () => root.dataset.theme || "light";

function updateThemeButton() {
  const dark = currentTheme() === "dark";
  themeButton.innerHTML = icon(dark ? "sun" : "moon");
  themeButton.setAttribute("aria-label", dark ? "Açık temaya geç" : "Koyu temaya geç");
  themeButton.title = themeButton.getAttribute("aria-label");
}

themeButton.addEventListener("click", () => {
  root.dataset.theme = currentTheme() === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
  if (book) book.flip.getSettings().maxShadowOpacity = flipShadow();
  updateThemeButton();
});

updateThemeButton();
