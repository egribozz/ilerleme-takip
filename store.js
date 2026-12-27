// Veri katmanı: tarihler, programlar ve bu cihazdaki kayıtlar.
window.Store = (() => {
  "use strict";

  const KEY = "ilerleme-v1";
  const BUILTIN_ID = "ai";
  const COLORS = ["violet", "pink", "teal", "orange", "blue"];
  const MAX_DAYS = 100;

  const pad = (n) => String(n).padStart(2, "0");
  const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (key) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

  // Kişisel plan sonradan yüklenir (bkz. plan.js).
  let builtin = null;

  function setPlan(plan) {
    builtin = {
      id: BUILTIN_ID,
      name: plan.name,
      emoji: plan.emoji,
      color: "violet",
      start: plan.start,
      count: plan.days.length,
      content: plan.days,
    };
  }

  const isValidProgram = (p) =>
    isObject(p) && /^p[a-z0-9]+$/.test(p.id) && typeof p.name === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(p.start) && Number.isInteger(p.count) && p.count >= 1 && p.count <= MAX_DAYS;

  // Kayıtlı ya da yedekten gelen veriyi bilinen şekle getirir. Tanınmazsa null döner.
  function sanitize(data) {
    if (!isObject(data) || !isObject(data.days)) return null;
    // İlk sürümde tek program vardı: days doğrudan tarih -> kayıt idi.
    if (!Array.isArray(data.programs)) return { programs: [], days: { [BUILTIN_ID]: data.days } };
    const programs = data.programs.filter(isValidProgram).map((p) => ({
      id: p.id,
      name: p.name,
      emoji: String(p.emoji || "⭐").slice(0, 4),
      color: COLORS.includes(p.color) ? p.color : COLORS[0],
      start: p.start,
      count: p.count,
    }));
    return { programs, days: data.days };
  }

  function load() {
    try {
      const saved = sanitize(JSON.parse(localStorage.getItem(KEY)));
      if (saved) return saved;
    } catch (_) { /* bozuk kayıt: boş başla */ }
    return { programs: [], days: {} };
  }

  let state = load();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (_) {
      return false;
    }
  }

  const programs = () => [builtin, ...state.programs].filter(Boolean);
  const find = (id) => programs().find((p) => p.id === id);
  const datesOf = (p) => Array.from({ length: p.count }, (_, i) => toKey(addDays(fromKey(p.start), i)));
  const contentOf = (p, date) => p.content && p.content[datesOf(p).indexOf(date)];

  // Kaydı okur; henüz yoksa boş bir kayıt döner ama saklamaz.
  function read(pid, date) {
    const e = (isObject(state.days[pid]) && state.days[pid][date]) || {};
    return {
      title: typeof e.title === "string" ? e.title : "",
      note: typeof e.note === "string" ? e.note : "",
      checks: isObject(e.checks) ? e.checks : {},
      extra: Array.isArray(e.extra) ? e.extra.filter(isObject) : [],
    };
  }

  function update(pid, date, change) {
    const entry = read(pid, date);
    change(entry);
    if (!isObject(state.days[pid])) state.days[pid] = {};
    state.days[pid][date] = entry;
    return save();
  }

  function tasks(p, date) {
    const day = contentOf(p, date);
    const entry = read(p.id, date);
    const fixed = (day ? day.tasks : []).map((text, i) => ({
      text,
      done: entry.checks[i] ?? Boolean(day.doneByDefault),
      set: (value) => update(p.id, date, (e) => { e.checks[i] = value; }),
    }));
    const own = entry.extra.map((item, i) => ({
      text: String(item.text),
      done: Boolean(item.done),
      set: (value) => update(p.id, date, (e) => { e.extra[i].done = value; }),
      remove: () => update(p.id, date, (e) => { e.extra.splice(i, 1); }),
    }));
    return fixed.concat(own);
  }

  function dayRatio(p, date) {
    const list = tasks(p, date);
    return list.length ? list.filter((t) => t.done).length / list.length : 0;
  }

  function stats(p) {
    const ratios = datesOf(p).map((date) => dayRatio(p, date));
    return {
      percent: Math.round((ratios.reduce((a, b) => a + b, 0) / p.count) * 100),
      full: ratios.filter((r) => r === 1).length,
    };
  }

  function addProgram({ name, emoji, color, start, count }) {
    const program = { id: `p${Date.now().toString(36)}`, name, emoji, color, start, count };
    if (!isValidProgram(program)) return null;
    state.programs.push(program);
    save();
    return program;
  }

  function removeProgram(id) {
    state.programs = state.programs.filter((p) => p.id !== id);
    delete state.days[id];
    save();
  }

  function replace(data) {
    const next = sanitize(data);
    if (!next) return false;
    state = next;
    save();
    return true;
  }

  return {
    BUILTIN_ID, COLORS, MAX_DAYS, toKey, fromKey, setPlan,
    programs, find, datesOf, contentOf, read, update, tasks, dayRatio, stats,
    addProgram, removeProgram, replace,
    export: () => JSON.stringify(state, null, 2),
  };
})();
