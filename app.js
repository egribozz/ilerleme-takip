// Arayüz: program listesi, program ekranı ve yeni program penceresi.
(() => {
  "use strict";

  const Store = window.Store;
  const $ = (id) => document.getElementById(id);
  const todayKey = Store.toKey(new Date());
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const EMOJIS = ["⭐", "📚", "💪", "🧠", "🎯", "🌱", "🎸", "🗣️"];

  const THEME_KEY = "ilerleme-tema";
  let locked = false; // şifreli plan var ama henüz açılmadı

  // Açık olan programın ekran durumu
  const ui = { program: null, selected: todayKey, month: new Date(), tab: "calendar" };

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
  }

  function button(text, onClick, className = "btn") {
    const node = el("button", { type: "button", className, textContent: text });
    node.addEventListener("click", onClick);
    return node;
  }

  let toastTimer;
  function toast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2500);
  }

  const saved = (ok) => { if (!ok) toast("Kaydedilemedi: tarayıcı depolamaya izin vermiyor."); };

  // ---- Tema ----
  const theme = () => (localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark");

  function applyTheme() {
    document.documentElement.dataset.theme = theme();
    document.querySelector("meta[name=theme-color]").content = theme() === "light" ? "#ffd6e8" : "#14121d";
  }

  function themeButton() {
    const node = button("", () => {
      localStorage.setItem(THEME_KEY, theme() === "light" ? "dark" : "light");
      applyTheme();
      label();
    }, "theme");
    const label = () => {
      node.textContent = theme() === "light" ? "🌙" : "☀️";
      node.ariaLabel = theme() === "light" ? "Koyu moda geç" : "Açık moda geç";
    };
    label();
    return node;
  }

  // ---- Kilitli plan ----
  function lockCard() {
    const input = el("input", { type: "password", required: true, placeholder: "Parola", ariaLabel: "Plan parolası", autocomplete: "current-password" });
    const submit = el("button", { type: "submit", className: "btn primary", textContent: "Aç" });
    const form = el("form", { className: "row" }, input, submit);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      submit.disabled = true;
      try {
        showPlan(await window.Plan.unlock(input.value));
        render();
        toast("Planın açıldı 🎉");
      } catch (_) {
        submit.disabled = false;
        toast("Parola yanlış.");
      }
    });
    return el("div", { className: "card" }, el("strong", { textContent: "🔒 Kişisel plan" }), form);
  }

  // ---- Halka göstergesi ----
  function ring(percent) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    for (const name of ["track", "value"]) {
      const circle = document.createElementNS(NS, "circle");
      const attrs = { cx: 32, cy: 32, r: 27, pathLength: 100, class: name };
      Object.entries(attrs).forEach(([k, v]) => circle.setAttribute(k, v));
      svg.append(circle);
    }
    const box = el("div", { className: "ring" }, svg, el("b"));
    setRing(box, 0);
    setTimeout(() => setRing(box, percent), 40); // 0'dan dolarak gelsin
    return box;
  }

  function setRing(box, percent) {
    const value = box.querySelector(".value");
    value.style.strokeDashoffset = 100 - percent;
    value.style.opacity = percent ? 1 : 0;
    box.querySelector("b").textContent = `%${percent}`;
  }

  function celebrate() {
    if (calm.matches) return;
    const colors = ["#6c5ce7", "#d6487a", "#0f8a7e", "#f2a33a", "#2f6fe0"];
    for (let i = 0; i < 28; i++) {
      const bit = el("span", { className: "confetti" });
      bit.style.left = `${Math.random() * 100}%`;
      bit.style.background = colors[i % colors.length];
      bit.style.animationDelay = `${Math.random() * 0.25}s`;
      document.body.append(bit);
      setTimeout(() => bit.remove(), 1700);
    }
  }

  // ---- Ana ekran ----
  const shortDate = (key) => Store.fromKey(key).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });

  function statusText(p) {
    const dates = Store.datesOf(p);
    const index = dates.indexOf(todayKey);
    if (index >= 0) return `Bugün ${index + 1}. gün / ${p.count}`;
    if (todayKey < dates[0]) return `${shortDate(dates[0])} tarihinde başlıyor`;
    return `${shortDate(dates[dates.length - 1])} tarihinde bitti`;
  }

  function programCard(p, order) {
    const card = el("a", { className: "card program", href: `#/p/${p.id}` },
      el("span", { className: "emoji", textContent: p.emoji }),
      el("span", { className: "grow" },
        el("strong", { textContent: p.name }),
        el("small", { textContent: statusText(p) })),
      ring(Store.stats(p).percent));
    card.dataset.color = p.color;
    card.style.animationDelay = `${order * 70}ms`;
    return card;
  }

  function homeView() {
    const hour = new Date().getHours();
    const hello = hour < 12 ? "Günaydın" : hour < 18 ? "İyi günler" : "İyi akşamlar";
    const importInput = el("input", { type: "file", accept: ".json,application/json", hidden: true });
    importInput.addEventListener("change", () => importBackup(importInput));
    return [
      el("header", { className: "top" },
        el("div", { className: "grow" },
          el("p", { className: "muted", textContent: new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" }) }),
          el("h1", { textContent: `${hello} 👋` })),
        themeButton()),
      locked && lockCard(),
      el("div", { className: "list" }, ...Store.programs().map(programCard)),
      button("＋  Yeni program", openDialog, "add"),
      el("footer", {},
        el("p", { className: "muted", textContent: "Notların yalnızca bu cihazda durur." }),
        el("div", { className: "row center" },
          button("Yedek indir", () => download(`ilerleme-yedek-${todayKey}.json`, Store.export(), "application/json"), "link"),
          button("Yedekten yükle", () => importInput.click(), "link"),
          importInput)),
    ];
  }

  async function importBackup(input) {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!confirm("Bu cihazdaki kayıtlar yedektekilerle değiştirilsin mi?")) return;
      if (!Store.replace(data)) throw new Error("format");
      render();
      toast("Yedek yüklendi.");
    } catch (_) {
      toast("Bu dosya geçerli bir yedek değil.");
    }
  }

  // ---- Program ekranı ----
  function openProgram(p) {
    const dates = Store.datesOf(p);
    ui.program = p;
    ui.selected = dates.includes(todayKey) ? todayKey : todayKey < dates[0] ? dates[0] : dates[dates.length - 1];
    const d = Store.fromKey(ui.selected);
    ui.month = new Date(d.getFullYear(), d.getMonth(), 1);
    ui.tab = "calendar";
  }

  function hero() {
    const p = ui.program;
    const { percent, full } = Store.stats(p);
    return el("div", { className: "hero", id: "hero" },
      el("span", { className: "emoji", textContent: p.emoji }),
      el("span", { className: "grow" },
        el("strong", { textContent: p.name }),
        el("small", { textContent: `${full} / ${p.count} gün bitti` })),
      ring(percent));
  }

  // Görev işaretlenince ekranı baştan çizmeden yalnızca göstergeleri günceller.
  function refreshProgress() {
    const { percent, full } = Store.stats(ui.program);
    setRing($("hero").querySelector(".ring"), percent);
    $("hero").querySelector("small").textContent = `${full} / ${ui.program.count} gün bitti`;
    refreshPicker();
  }

  function selectDay(key, scroll) {
    ui.selected = key;
    refreshPicker();
    $("detail").replaceChildren(dayCard());
    if (scroll) $("detail").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" });
  }

  function calendar() {
    const dates = Store.datesOf(ui.program);
    const { month } = ui;
    const move = (step) => {
      ui.month = new Date(month.getFullYear(), month.getMonth() + step, 1);
      refreshPicker();
    };
    const cells = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"].map((n) => el("div", { className: "weekday", textContent: n }));
    for (let i = 0; i < (month.getDay() + 6) % 7; i++) cells.push(el("div"));
    const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    for (let n = 1; n <= length; n++) {
      const key = Store.toKey(new Date(month.getFullYear(), month.getMonth(), n));
      const cell = button(String(n), () => selectDay(key), "day");
      if (dates.includes(key)) cell.classList.add("in");
      if (dates.includes(key) && Store.dayRatio(ui.program, key) === 1) cell.classList.add("done");
      if (key === todayKey) cell.classList.add("today");
      if (key === ui.selected) cell.classList.add("selected");
      if (Store.read(ui.program.id, key).note) cell.classList.add("noted");
      cells.push(cell);
    }
    const prev = button("‹", () => move(-1), "arrow");
    const next = button("›", () => move(1), "arrow");
    prev.ariaLabel = "Önceki ay";
    next.ariaLabel = "Sonraki ay";
    return [
      el("div", { className: "monthnav" }, prev,
        el("h2", { textContent: month.toLocaleDateString("tr-TR", { month: "long", year: "numeric" }) }), next),
      el("div", { className: "calendar" }, ...cells),
    ];
  }

  function dayList() {
    return Store.datesOf(ui.program).map((key, i) => {
      const day = Store.contentOf(ui.program, key);
      const title = (day ? day.title : Store.read(ui.program.id, key).title) || "Henüz plan yok";
      const ratio = Store.dayRatio(ui.program, key);
      const row = button("", () => selectDay(key, true), "dayrow");
      if (key === ui.selected) row.classList.add("selected");
      row.append(
        el("span", { className: "badge", textContent: ratio === 1 ? "✓" : String(i + 1) }),
        el("span", { className: "grow" }, el("strong", { textContent: title }), el("small", { textContent: shortDate(key) })),
        el("small", { textContent: ratio ? `%${Math.round(ratio * 100)}` : "" }));
      return row;
    });
  }

  function refreshPicker() {
    const tabs = [["calendar", "Takvim"], ["list", "Gün listesi"]].map(([id, text]) =>
      button(text, () => { ui.tab = id; refreshPicker(); }, ui.tab === id ? "tab active" : "tab"));
    const body = ui.tab === "calendar" ? calendar() : dayList();
    $("picker").replaceChildren(el("div", { className: "tabs" }, ...tabs), ...body);
  }

  // ---- Gün kartı ----
  function taskList() {
    const list = Store.tasks(ui.program, ui.selected);
    if (!list.length) return el("p", { className: "muted", textContent: "Henüz görev yok. Aşağıdan ekle ✨" });
    return el("ul", { className: "tasks" }, ...list.map((task) => {
      const box = el("input", { type: "checkbox", checked: task.done });
      box.addEventListener("change", () => {
        saved(task.set(box.checked));
        refreshProgress();
        if (box.checked && Store.dayRatio(ui.program, ui.selected) === 1) {
          celebrate();
          toast("Bu günü bitirdin! 🎉");
        }
      });
      const item = el("li", {}, el("label", {}, box, el("span", { textContent: task.text })));
      if (task.remove) {
        const del = button("✕", () => { saved(task.remove()); selectDay(ui.selected); refreshProgress(); }, "del");
        del.ariaLabel = `Sil: ${task.text}`;
        item.append(del);
      }
      return item;
    }));
  }

  function addTaskForm() {
    const input = el("input", { type: "text", placeholder: "Yeni görev yaz", ariaLabel: "Yeni görev", maxLength: 200 });
    const form = el("form", { className: "row" }, input, el("button", { type: "submit", className: "btn primary", textContent: "Ekle" }));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      saved(Store.update(ui.program.id, ui.selected, (e) => e.extra.push({ text, done: false })));
      selectDay(ui.selected);
      refreshProgress();
    });
    return form;
  }

  function field(tag, key, props) {
    const node = el(tag, { ...props, value: Store.read(ui.program.id, ui.selected)[key] });
    const date = ui.selected;
    node.addEventListener("input", () => saved(Store.update(ui.program.id, date, (e) => { e[key] = node.value; })));
    node.addEventListener("change", refreshPicker); // not noktası ve gün listesi güncellensin
    return node;
  }

  const section = (title, open, ...children) =>
    el("details", { open }, el("summary", { textContent: title }), ...children);

  function reminder(defaultTitle) {
    const date = el("input", { type: "date", value: ui.selected, required: true, ariaLabel: "Hatırlatma tarihi" });
    const time = el("input", { type: "time", value: "09:00", required: true, ariaLabel: "Hatırlatma saati" });
    const title = el("input", { type: "text", value: defaultTitle, required: true, ariaLabel: "Hatırlatma adı" });
    const form = el("form", { className: "row remind" }, date, time, title, el("button", { type: "submit", className: "btn", textContent: "Takvime ekle" }));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (new Date(`${date.value}T${time.value}`) <= new Date()) return toast("İleri bir tarih ve saat seç.");
      download(`hatirlatma-${date.value}.ics`, buildIcs(date.value, time.value, title.value), "text/calendar");
    });
    return section("⏰ Hatırlatma", false, form,
      el("p", { className: "muted", textContent: "Telefonun Takvim uygulamasına, o saatte bildirim veren bir etkinlik ekler." }));
  }

  function dayCard() {
    const p = ui.program;
    const date = ui.selected;
    const index = Store.datesOf(p).indexOf(date);
    const day = Store.contentOf(p, date);
    const dateText = Store.fromKey(date).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });
    const card = el("article", { className: "card day-card" },
      el("span", { className: "chip", textContent: index >= 0 ? `Gün ${index + 1} · ${dateText}` : `${dateText} · program dışı` }));

    if (day) {
      card.append(el("h2", { textContent: day.title }), el("p", { className: "muted", textContent: day.goal }));
    } else {
      card.append(field("input", "title", { type: "text", className: "title-input", placeholder: "Bu gün ne yapacağım?", ariaLabel: "Günün planı", maxLength: 120 }));
    }
    card.append(el("h3", { textContent: "Görevler" }), taskList(), addTaskForm(),
      el("h3", { textContent: "Notlarım" }),
      field("textarea", "note", { placeholder: "Aklında kalanlar, öğrendiklerin...", ariaLabel: "Notlar" }));
    if (day && day.summary) {
      card.append(section("📝 Bu gün neler yaptım", false, el("ul", {}, ...day.summary.map((s) => el("li", { textContent: s })))));
    }
    if (day) {
      const terms = day.terms.flatMap(([term, meaning]) => [el("dt", { textContent: term }), el("dd", { textContent: meaning })]);
      card.append(section(day.summary ? "💡 Öğrendiklerim" : "💡 Öğreneceklerim", false, el("dl", {}, ...terms)));
    }
    card.append(reminder(`${p.name}${index >= 0 ? ` - Gün ${index + 1}` : ""}`));
    return card;
  }

  function programView() {
    const p = ui.program;
    const remove = p.id === Store.BUILTIN_ID ? null : button("Bu programı sil", () => {
      if (!confirm(`"${p.name}" ve içindeki tüm notlar silinsin mi? Geri alınamaz.`)) return;
      Store.removeProgram(p.id);
      location.hash = "";
    }, "link danger");
    return [
      el("nav", {}, el("a", { className: "back", href: "#/", textContent: "‹ Programlarım" }), themeButton()),
      hero(),
      el("section", { className: "card", id: "picker" }),
      el("section", { id: "detail" }),
      remove && el("footer", {}, remove),
    ];
  }

  // ---- Yeni program ----
  function choices(name, values, decorate) {
    return values.map((value, i) => {
      const input = el("input", { type: "radio", name, value, checked: i === 0 });
      const face = el("span");
      decorate(face, value);
      return el("label", { className: "choice" }, input, face);
    });
  }

  function openDialog() {
    $("newForm").reset();
    $("newForm").elements.start.value = todayKey;
    $("newDialog").showModal();
  }

  $("emojiChoices").append(...choices("emoji", EMOJIS, (face, v) => { face.textContent = v; }));
  $("colorChoices").append(...choices("color", Store.COLORS, (face, v) => { face.dataset.color = v; face.className = "swatch"; }));
  $("cancelNew").addEventListener("click", () => $("newDialog").close());
  $("newForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const program = Store.addProgram({
      name: String(form.get("name")).trim(),
      emoji: form.get("emoji"),
      color: form.get("color"),
      start: form.get("start"),
      count: Number(form.get("count")),
    });
    if (!program || !program.name) return toast("Bilgileri kontrol et.");
    $("newDialog").close();
    location.hash = `#/p/${program.id}`;
  });

  // ---- İndirme ve takvim dosyası (.ics) ----
  const icsText = (s) => s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");

  function buildIcs(key, time, title) {
    const start = `${key.replaceAll("-", "")}T${time.replace(":", "")}00`;
    const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    return [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ilerleme-takip//TR",
      "BEGIN:VEVENT", `UID:${key}-${time.replace(":", "")}@ilerleme-takip`, `DTSTAMP:${stamp}`,
      `DTSTART:${start}`, "DURATION:PT30M", `SUMMARY:${icsText(title)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(title)}`, "TRIGGER:PT0M", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR", "",
    ].join("\r\n");
  }

  function download(name, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = el("a", { href: url, download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  // ---- Yönlendirme ----
  function render() {
    const match = location.hash.match(/^#\/p\/(\w+)$/);
    const program = match && Store.find(match[1]);
    if (program) openProgram(program);
    document.body.dataset.color = program ? program.color : "violet";
    const view = $("view");
    view.replaceChildren(...(program ? programView() : homeView()).filter(Boolean));
    if (program) {
      refreshPicker();
      $("detail").replaceChildren(dayCard());
    }
    view.classList.remove("enter");
    void view.offsetWidth; // animasyonu yeniden başlat
    view.classList.add("enter");
    window.scrollTo(0, 0);
  }

  let planText = ""; // ekrandaki planın hâli; yenisi geldi mi anlamak için

  function showPlan(plan) {
    planText = JSON.stringify(plan);
    Store.setPlan(plan);
    locked = false;
  }

  // Uygulama yeniden öne gelince yeni plan yayınlanmış mı diye bakar.
  async function refreshPlan() {
    if (document.visibilityState !== "visible") return;
    const { plan } = await window.Plan.load();
    if (!plan || JSON.stringify(plan) === planText) return;
    showPlan(plan);
    render();
    toast("Plan güncellendi ✨");
  }

  async function start() {
    applyTheme();
    const result = await window.Plan.load();
    if (result.plan) showPlan(result.plan);
    locked = result.locked;
    document.addEventListener("visibilitychange", refreshPlan);
    window.addEventListener("hashchange", render);
    render();
  }
  start();

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
