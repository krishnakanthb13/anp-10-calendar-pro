(() => {
// anp-10-calendar-pro/lib/constants/settings.js
var SETTING_KEYS = {
  ALL: "Calendar Pro Settings",
  REPORT_NOTES: "Calendar Pro Report Notes"
};
var MAX_TAGS = 10;
var DEFAULT_FDOW = 1;
var DEFAULT_TAGS = ["daily-jots"];
var DEFAULT_HIGHLIGHT_WEEKENDS = true;
var DEFAULT_SHOW_WORD_COUNT_DOTS = false;
var DEFAULT_SHOW_TASK_INDICATORS = true;
var DEFAULT_THEME_INDEX = 0;
var FDOW_OPTIONS = [
  { label: "Monday", value: "1" },
  { label: "Tuesday", value: "2" },
  { label: "Wednesday", value: "3" },
  { label: "Thursday", value: "4" },
  { label: "Friday", value: "5" },
  { label: "Saturday", value: "6" },
  { label: "Sunday", value: "7" }
];
var CALENDAR_REPORT_NOTE_NAME = {
  monthly: "Calendar Pro: Monthly",
  quarterly: "Calendar Pro: Quarterly",
  yearly: "Calendar Pro: Yearly"
};
var CALENDAR_REPORT_TAGS = ["-reports/-calendar-pro"];

// anp-10-calendar-pro/lib/utils/dateUtils.js
var MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];
var JOT_TYPES = { MONTH: "monthly", WEEK: "weekly", DAY: "daily" };
var HAS_TASKS = { NONE: "none", SOME: "some", DONE: "done" };
function normalizeMonthName(token) {
  const raw = String(token ?? "").trim();
  const clean = raw.replace(/\.$/, "").toLowerCase();
  if (!clean) return "";
  const match = MONTH_NAMES.find(
    (name) => name.toLowerCase() === clean || name.slice(0, 3).toLowerCase() === clean || clean === "sept" && name === "September"
  );
  return match ?? raw;
}
function removeOrdinalSuffix(value) {
  return String(value).replace(/(st|nd|rd|th)\b/g, "");
}
var MONTH_TOKEN = "Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?";
var MONTH_DAY_YEAR_REGEX = new RegExp(
  `^(?<month>${MONTH_TOKEN})\\s+(?<day>\\d{1,2})(?:st|nd|rd|th)?\\s*,?\\s*(?<year>\\d{4})$`,
  "i"
);
var DAY_MONTH_YEAR_REGEX = new RegExp(
  `^(?<day>\\d{1,2})(?:st|nd|rd|th)?\\s+(?<month>${MONTH_TOKEN})\\s*,?\\s*(?<year>\\d{4})$`,
  "i"
);
var WEEK_NOTE_REGEX = /^Week (?<week>\b[1-9]\d?) of (?<year>\b\d{4}\b)/gm;
var MONTH_NOTE_REGEX = new RegExp(
  `^Month of (?<month>${MONTH_TOKEN}), (?<year>\\b\\d{4}\\b)`,
  "gm"
);
function getNotesWithDates(notes = []) {
  const datedNotes = [];
  for (const currentNote of notes) {
    const name = String(currentNote.name ?? "").trim();
    const match = name.match(MONTH_DAY_YEAR_REGEX) ?? name.match(DAY_MONTH_YEAR_REGEX);
    const groups = match?.groups;
    if (!groups?.day || !groups?.month || !groups?.year) continue;
    const month = normalizeMonthName(groups.month);
    if (!MONTH_NAMES.includes(month)) continue;
    datedNotes.push({
      uuid: currentNote.uuid,
      day: removeOrdinalSuffix(groups.day),
      month,
      year: groups.year,
      type: JOT_TYPES.DAY
    });
  }
  return datedNotes;
}
function getNotesWithWeeks(notes = []) {
  const datedNotes = [];
  for (const currentNote of notes) {
    const datedNote = { uuid: currentNote.uuid, type: JOT_TYPES.WEEK };
    [...String(currentNote.name ?? "").matchAll(WEEK_NOTE_REGEX)].forEach(
      ({ groups }) => {
        if (groups.week) datedNote.week = groups.week;
        if (groups.year) datedNote.year = groups.year;
      }
    );
    if (datedNote.week && datedNote.year) datedNotes.push(datedNote);
  }
  return datedNotes;
}
function getNotesWithMonths(notes = []) {
  const datedNotes = [];
  for (const currentNote of notes) {
    const datedNote = { uuid: currentNote.uuid, type: JOT_TYPES.MONTH };
    [...String(currentNote.name ?? "").matchAll(MONTH_NOTE_REGEX)].forEach(
      ({ groups }) => {
        if (groups.month) datedNote.month = groups.month;
        if (groups.year) datedNote.year = groups.year;
      }
    );
    if (datedNote.month && datedNote.year) {
      datedNote.month = normalizeMonthName(datedNote.month);
      datedNotes.push(datedNote);
    }
  }
  return datedNotes;
}
function formatDailyNoteName(date) {
  return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}
function formatWeeklyNoteName(weekNumber, year) {
  return `Week ${weekNumber} of ${year}`;
}
function formatMonthlyNoteName(date) {
  return `Month of ${MONTH_NAMES[date.getMonth()]}, ${date.getFullYear()}`;
}
var MS_PER_WEEK = 7 * 24 * 60 * 60 * 1e3;
function getWeekInfo(date, fdow = 1) {
  const startDow = (Number(fdow) % 7 + 7) % 7;
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (start.getDay() - startDow + 7) % 7;
  start.setDate(start.getDate() - offset);
  const pivot = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + 3
  );
  const weekYear = pivot.getFullYear();
  const jan4 = new Date(weekYear, 0, 4);
  const jan4Offset = (jan4.getDay() - startDow + 7) % 7;
  const week1Start = new Date(weekYear, 0, 4 - jan4Offset);
  const week = Math.round((start - week1Start) / MS_PER_WEEK) + 1;
  return { week, weekYear };
}
function formatMonthYear(month, year) {
  return `${month}-${year}`;
}
function getLastThreeMonths(now = /* @__PURE__ */ new Date()) {
  const months = [];
  let month = now.getMonth() + 1;
  let year = now.getFullYear();
  for (let i = 0; i < 3; i++) {
    months.push({ month, year });
    month -= 1;
    if (month <= 0) {
      month += 12;
      year -= 1;
    }
  }
  return months;
}
function formatGeneratedTimestamp(now = /* @__PURE__ */ new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  const yy = String(now.getFullYear()).slice(-2);
  return `${yy}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}
function countWords(content) {
  if (typeof content !== "string" || !content.trim()) return 0;
  const text = content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, " ").replace(/```[\s\S]*?```/g, " ").replace(/~~~[\s\S]*?~~~/g, " ").replace(/`[^`\n]*`/g, " ").replace(/<[^>\n]+>/g, " ").replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[#>*`~|]/g, " ");
  return text.split(/\s+/).filter(Boolean).length;
}

// anp-10-calendar-pro/lib/constants/themes.js
var CALENDAR_THEMES = [
  {
    name: "Light Default",
    mode: "light",
    vars: {
      "--cal-bg": "#FFFFFF",
      "--cal-surface": "#F7F7FB",
      "--cal-text": "#222222",
      "--cal-muted": "#6E6E77",
      "--cal-nojot": "#8B8B94",
      "--cal-border": "#E4E4EA",
      "--cal-accent": "#5985E1",
      "--cal-weekend": "#C0392B",
      "--cal-weekend-bg": "#FDECEA",
      "--cal-today-border": "#5985E1",
      "--cal-selected-bg": "#5985E1",
      "--cal-selected-text": "#FFFFFF",
      "--cal-on-accent": "#FFFFFF",
      "--cal-chip-bg": "#FFFFFF",
      "--cal-dot-1": "#7BA7E8",
      "--cal-dot-2": "#5DA65D",
      "--cal-dot-3": "#E8933A",
      "--cal-dot-4": "#D64545"
    }
  },
  {
    name: "Light Ocean",
    mode: "light",
    vars: {
      "--cal-bg": "#EFF6FB",
      "--cal-surface": "#E2EFF8",
      "--cal-text": "#16323F",
      "--cal-muted": "#4F6E7E",
      "--cal-nojot": "#6A8A9E",
      "--cal-border": "#CFE2EE",
      "--cal-accent": "#1F7FB8",
      "--cal-weekend": "#A34E1B",
      "--cal-weekend-bg": "#FDEEE1",
      "--cal-today-border": "#1F7FB8",
      "--cal-selected-bg": "#1F7FB8",
      "--cal-selected-text": "#FFFFFF",
      "--cal-on-accent": "#FFFFFF",
      "--cal-chip-bg": "#FFFFFF",
      "--cal-dot-1": "#6FB3D8",
      "--cal-dot-2": "#3FA37C",
      "--cal-dot-3": "#E2A03F",
      "--cal-dot-4": "#D64545"
    }
  },
  {
    name: "Light Sepia",
    mode: "light",
    vars: {
      "--cal-bg": "#FAF3E7",
      "--cal-surface": "#F3E7D3",
      "--cal-text": "#433422",
      "--cal-muted": "#71603F",
      "--cal-nojot": "#9A7F5E",
      "--cal-border": "#E7D9C3",
      "--cal-accent": "#A86A21",
      "--cal-weekend": "#9C3D1E",
      "--cal-weekend-bg": "#F9E8DC",
      "--cal-today-border": "#A86A21",
      "--cal-selected-bg": "#A86A21",
      "--cal-selected-text": "#FFF8EE",
      "--cal-on-accent": "#FFF8EE",
      "--cal-chip-bg": "#FFFDF7",
      "--cal-dot-1": "#D3A85E",
      "--cal-dot-2": "#7D9B57",
      "--cal-dot-3": "#D17F2E",
      "--cal-dot-4": "#B23A3A"
    }
  },
  {
    name: "Light Rose",
    mode: "light",
    vars: {
      "--cal-bg": "#FDF2F5",
      "--cal-surface": "#FAE5EC",
      "--cal-text": "#46252F",
      "--cal-muted": "#7E5864",
      "--cal-nojot": "#9E7A86",
      "--cal-border": "#F1D3DD",
      "--cal-accent": "#C24A72",
      "--cal-weekend": "#8E44AD",
      "--cal-weekend-bg": "#F3E5FA",
      "--cal-today-border": "#C24A72",
      "--cal-selected-bg": "#C24A72",
      "--cal-selected-text": "#FFFFFF",
      "--cal-on-accent": "#FFFFFF",
      "--cal-chip-bg": "#FFFFFF",
      "--cal-dot-1": "#E08CA9",
      "--cal-dot-2": "#5DA65D",
      "--cal-dot-3": "#E8933A",
      "--cal-dot-4": "#D64545"
    }
  },
  {
    name: "Dark Default",
    mode: "dark",
    vars: {
      "--cal-bg": "#1E1E24",
      "--cal-surface": "#272730",
      "--cal-text": "#ECECF1",
      "--cal-muted": "#9A9AA6",
      "--cal-nojot": "#7C7C8A",
      "--cal-border": "#3A3A44",
      "--cal-accent": "#7FA6F0",
      "--cal-weekend": "#F0958A",
      "--cal-weekend-bg": "#3D2A28",
      "--cal-today-border": "#7FA6F0",
      "--cal-selected-bg": "#5985E1",
      "--cal-selected-text": "#FFFFFF",
      "--cal-on-accent": "#1E1E24",
      "--cal-chip-bg": "#2E2E38",
      "--cal-dot-1": "#7BA7E8",
      "--cal-dot-2": "#7BC47B",
      "--cal-dot-3": "#EFB15E",
      "--cal-dot-4": "#F07A7A"
    }
  },
  {
    name: "Dark Ocean",
    mode: "dark",
    vars: {
      "--cal-bg": "#0F2233",
      "--cal-surface": "#16303F",
      "--cal-text": "#E3F0F7",
      "--cal-muted": "#8FB0C4",
      "--cal-nojot": "#6489A3",
      "--cal-border": "#234557",
      "--cal-accent": "#56B6E8",
      "--cal-weekend": "#F5B27A",
      "--cal-weekend-bg": "#3A2E22",
      "--cal-today-border": "#56B6E8",
      "--cal-selected-bg": "#1F7FB8",
      "--cal-selected-text": "#FFFFFF",
      "--cal-on-accent": "#0F2233",
      "--cal-chip-bg": "#1B3A4D",
      "--cal-dot-1": "#6FC3E8",
      "--cal-dot-2": "#63C49B",
      "--cal-dot-3": "#EFBE62",
      "--cal-dot-4": "#F07A7A"
    }
  },
  {
    name: "Dark Forest",
    mode: "dark",
    vars: {
      "--cal-bg": "#16241B",
      "--cal-surface": "#1E3327",
      "--cal-text": "#E4F2E7",
      "--cal-muted": "#93B39E",
      "--cal-nojot": "#6E9682",
      "--cal-border": "#2A4A38",
      "--cal-accent": "#6FCF97",
      "--cal-weekend": "#EFA88F",
      "--cal-weekend-bg": "#38291F",
      "--cal-today-border": "#6FCF97",
      "--cal-selected-bg": "#2E8B57",
      "--cal-selected-text": "#FFFFFF",
      "--cal-on-accent": "#16241B",
      "--cal-chip-bg": "#233B2E",
      "--cal-dot-1": "#7FC8A9",
      "--cal-dot-2": "#8ED081",
      "--cal-dot-3": "#EFB15E",
      "--cal-dot-4": "#F07A7A"
    }
  },
  {
    name: "Dark Midnight",
    mode: "dark",
    vars: {
      "--cal-bg": "#1B1633",
      "--cal-surface": "#251E45",
      "--cal-text": "#ECE6FA",
      "--cal-muted": "#A79BD1",
      "--cal-nojot": "#8578B5",
      "--cal-border": "#372E63",
      "--cal-accent": "#A68BF0",
      "--cal-weekend": "#F095C8",
      "--cal-weekend-bg": "#3A2140",
      "--cal-today-border": "#A68BF0",
      "--cal-selected-bg": "#7B5CD6",
      "--cal-selected-text": "#FFFFFF",
      "--cal-on-accent": "#1B1633",
      "--cal-chip-bg": "#2C2452",
      "--cal-dot-1": "#A68BF0",
      "--cal-dot-2": "#6FD3B4",
      "--cal-dot-3": "#EFB15E",
      "--cal-dot-4": "#F07A7A"
    }
  }
];
function getTheme(index) {
  const parsed = Number.parseInt(index, 10);
  const safeIndex = Number.isNaN(parsed) ? 0 : (parsed % CALENDAR_THEMES.length + CALENDAR_THEMES.length) % CALENDAR_THEMES.length;
  return CALENDAR_THEMES[safeIndex];
}
function nextTheme(index) {
  const current = getTheme(index);
  const nextIndex = (CALENDAR_THEMES.indexOf(current) + 1) % CALENDAR_THEMES.length;
  return { index: nextIndex, theme: CALENDAR_THEMES[nextIndex] };
}

// anp-10-calendar-pro/lib/utils/settingsUtils.js
function parseTagsList(input) {
  const tags = Array.isArray(input) ? input.map(
    (tag) => tag === null || tag === void 0 ? "" : String(tag).trim()
  ).filter(Boolean) : typeof input === "string" && input.trim() ? input.split(",").map((tag) => tag.trim()).filter(Boolean) : [];
  return tags.slice(0, MAX_TAGS);
}
function parseBoolSetting(value, fallback) {
  if (value === true || value === "true" || value === 1 || value === "1")
    return true;
  if (value === false || value === "false" || value === 0 || value === "0")
    return false;
  return fallback;
}
function normalizeFdow(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 7 ? parsed : DEFAULT_FDOW;
}
function normalizeThemeIndex(value) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return DEFAULT_THEME_INDEX;
  const len = CALENDAR_THEMES.length;
  return (parsed % len + len) % len;
}
function normalizeSettings(raw = {}) {
  const tags = parseTagsList(raw.tags);
  const effectiveTags = tags.length ? tags : [...DEFAULT_TAGS];
  return {
    fdow: normalizeFdow(raw.fdow),
    tags: effectiveTags,
    tagsString: effectiveTags.join(","),
    highlightWeekends: parseBoolSetting(
      raw.highlightWeekends,
      DEFAULT_HIGHLIGHT_WEEKENDS
    ),
    showWordCountDots: parseBoolSetting(
      raw.showWordCountDots,
      DEFAULT_SHOW_WORD_COUNT_DOTS
    ),
    showTaskIndicators: parseBoolSetting(
      raw.showTaskIndicators,
      DEFAULT_SHOW_TASK_INDICATORS
    ),
    themeIndex: normalizeThemeIndex(raw.themeIndex)
  };
}
var TAG_PATTERN = /^\^?[\w-]+(?:\/[\w-]+)*$/;
function isValidTag(tag) {
  return TAG_PATTERN.test(String(tag ?? ""));
}
function validateSettingsValues(settings = {}) {
  const fdowRaw = settings.fdow;
  const tagsRaw = settings.tags;
  const fdowVerdict = /^[1-7]$/.test(String(fdowRaw ?? "")) ? "" : "The first day of the week needs to be a number value between 1 and 7, where 1 = Monday, 2 = Tuesday etc.";
  const tags = parseTagsList(tagsRaw);
  const standaloneTags = typeof tagsRaw === "string" ? tagsRaw.split(",") : tags;
  const isValidTags = standaloneTags.every(isValidTag);
  const tagsVerdict = isValidTags ? "" : "The tags you have chosen are not valid. Please write the individual tags as strings, separated by a comma, without trailing spaces or commas.";
  return [fdowVerdict, tagsVerdict];
}
function validateStoredSettingsValue(rawValue) {
  if (typeof rawValue !== "string" || !rawValue.trim()) return null;
  const invalidJsonVerdict = "Calendar Pro Settings must be a valid JSON object (managed automatically by the plugin).";
  let parsed;
  try {
    parsed = JSON.parse(rawValue);
  } catch {
    return [invalidJsonVerdict];
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return [invalidJsonVerdict];
  }
  const verdicts = validateSettingsValues({
    fdow: parsed.fdow,
    tags: parsed.tags
  }).filter(Boolean);
  return verdicts.length ? verdicts : null;
}

// anp-10-calendar-pro/lib/utils/markdownCalendar.js
var MONTH_HEADER_CELLS = [
  "J|A|N",
  "F|E|B",
  "M|A|R",
  "A|P|R",
  "M|A|Y",
  "J|U|N",
  "J|U|L",
  "A|U|G",
  "S|E|P",
  "O|C|T",
  "N|O|V",
  "D|E|C"
];
function getMonthYearHeader(monthYear) {
  const [monthRaw, yearRaw] = String(monthYear ?? "").split("-");
  const monthNumber = Number.parseInt(monthRaw, 10);
  const yearNumber = Number.parseInt(yearRaw, 10);
  const monthCells = MONTH_HEADER_CELLS[monthNumber - 1] ?? "?-?";
  const lastTwoDigits = Number.isInteger(yearNumber) ? String(Math.abs(yearNumber)).padStart(4, "0").slice(-2) : "??";
  const [firstDigit, secondDigit] = lastTwoDigits;
  return `|-|${monthCells}|-|${firstDigit}|${secondDigit}|-|`;
}
function createMonthlyCalendarMarkdown(dailyJots, monthYear, options = {}) {
  const { prefixWeek = "CW" } = options;
  const fdow = options.fdow ?? (options.weekStartsOnMonday ? 1 : 7);
  const fdowJs = fdow % 7;
  const [monthRaw, yearRaw] = String(monthYear ?? "").split("-");
  const monthNumber = Number.parseInt(monthRaw, 10);
  const year = Number.parseInt(yearRaw, 10);
  const monthIndex = monthNumber - 1;
  const monFirst = ["M", "T", "W", "T", "F", "S", "S"];
  const shift = (fdow + 6) % 7;
  const weekDays = monFirst.slice(shift).concat(monFirst.slice(0, shift));
  const header = `${getMonthYearHeader(monthYear)}
|-|-|-|-|-|-|-|-|-|
|${prefixWeek}#|${weekDays.join("|")}|
`;
  if (!Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11 || !Number.isInteger(year)) {
    return header;
  }
  const firstOfMonth = new Date(year, monthIndex, 1);
  const dayOfWeek = (firstOfMonth.getDay() - fdowJs + 7) % 7;
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();
  const rowCount = Math.ceil((dayOfWeek + totalDays) / 7);
  let table = header;
  for (let row = 0; row < rowCount; row++) {
    const rowStart = new Date(
      year,
      monthIndex,
      1 - dayOfWeek + row * 7
    );
    const { week } = getWeekInfo(rowStart, fdow);
    table += `|${prefixWeek}${week}`;
    for (let column = 0; column < 7; column++) {
      const dayNumber = row * 7 + column - dayOfWeek + 1;
      if (dayNumber < 1 || dayNumber > totalDays) {
        table += "| ";
        continue;
      }
      const day = String(dayNumber);
      const jot = dailyJots?.get(day);
      table += "|" + (jot ? `[${day}](https://www.amplenote.com/notes/${jot.uuid})` : day);
    }
    table += "|\n";
  }
  return table;
}

// anp-10-calendar-pro/lib/calendarState.js
var calendarState = {
  jots: [],
  weekJots: [],
  monthJots: [],
  /** Highest daily-jot word count in the current fetch (dot colour scale). */
  maxWordCount: 0,
  /** Epoch ms of the last full fetch that produced this data (null = never). */
  lastRefreshedAt: null,
  /** Settings signature the cached data was fetched/seeded with. */
  cacheSignature: "",
  /**
   * Fetch metadata year. All jot arrays cover all years; this is kept for
   * seed/no-op metadata only.
   */
  fetchedYear: null
};
var dailyIndex = /* @__PURE__ */ new Map();
var weeklyIndex = /* @__PURE__ */ new Map();
var monthlyIndex = /* @__PURE__ */ new Map();
var indexedCounts = { daily: -1, weekly: -1, monthly: -1 };
var dailyKey = (year, month, day) => `${year}-${month}-${day}`;
var weeklyKey = (year, week) => `${year}-${week}`;
var monthlyKey = (year, month) => `${year}-${month}`;
function indexDailyJot(jot) {
  if (jot && jot.year !== void 0 && jot.month !== void 0 && jot.day !== void 0) {
    dailyIndex.set(dailyKey(jot.year, jot.month, jot.day), jot);
  }
}
function indexWeeklyJot(jot) {
  if (jot && jot.year !== void 0 && jot.week !== void 0) {
    weeklyIndex.set(weeklyKey(jot.year, jot.week), jot);
  }
}
function indexMonthlyJot(jot) {
  if (jot && jot.year !== void 0 && jot.month !== void 0) {
    monthlyIndex.set(monthlyKey(jot.year, jot.month), jot);
  }
}
function rebuildIndexes() {
  dailyIndex.clear();
  weeklyIndex.clear();
  monthlyIndex.clear();
  calendarState.jots.forEach(indexDailyJot);
  calendarState.weekJots.forEach(indexWeeklyJot);
  calendarState.monthJots.forEach(indexMonthlyJot);
  indexedCounts = {
    daily: calendarState.jots.length,
    weekly: calendarState.weekJots.length,
    monthly: calendarState.monthJots.length
  };
}
function ensureIndexes() {
  if (indexedCounts.daily !== calendarState.jots.length || indexedCounts.weekly !== calendarState.weekJots.length || indexedCounts.monthly !== calendarState.monthJots.length) {
    rebuildIndexes();
  }
}
function setFetchedJots({ jots = [], weekJots = [], monthJots = [] } = {}, meta = {}) {
  calendarState.jots = jots;
  calendarState.weekJots = weekJots;
  calendarState.monthJots = monthJots;
  calendarState.maxWordCount = jots.reduce(
    (max, jot) => Math.max(max, Number(jot.wordCount) || 0),
    0
  );
  if (meta.refreshedAt !== void 0)
    calendarState.lastRefreshedAt = meta.refreshedAt;
  if (meta.signature !== void 0)
    calendarState.cacheSignature = meta.signature;
  if (meta.year !== void 0) calendarState.fetchedYear = meta.year;
  rebuildIndexes();
}
function addDailyJot(jot) {
  calendarState.jots.push(jot);
  indexDailyJot(jot);
  indexedCounts.daily = calendarState.jots.length;
}
function addWeeklyJot(jot) {
  calendarState.weekJots.push(jot);
  indexWeeklyJot(jot);
  indexedCounts.weekly = calendarState.weekJots.length;
}
function addMonthlyJot(jot) {
  calendarState.monthJots.push(jot);
  indexMonthlyJot(jot);
  indexedCounts.monthly = calendarState.monthJots.length;
}
function getCachedDailyJot(date) {
  ensureIndexes();
  return dailyIndex.get(
    dailyKey(
      date.getFullYear(),
      MONTH_NAMES[date.getMonth()],
      date.getDate()
    )
  );
}
function getCachedWeeklyJot(weekNumber, year) {
  ensureIndexes();
  return weeklyIndex.get(weeklyKey(year, weekNumber));
}
function getCachedMonthlyJot(date) {
  ensureIndexes();
  return monthlyIndex.get(
    monthlyKey(date.getFullYear(), MONTH_NAMES[date.getMonth()])
  );
}

// anp-10-calendar-pro/lib/calendarApi.js
var SETTINGS_REPORT = {
  TAGS: "changed",
  FDOW: "configured",
  UPDATED: "updated",
  SAME: "unchanged",
  NONE: "canceled"
};
var ENRICH_CONCURRENCY = 8;
function isLocalUuid(uuid) {
  return String(uuid ?? "").startsWith("local-");
}
async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const workers = Array.from(
    { length: Math.min(Math.max(limit, 1), items.length) },
    async () => {
      for (; ; ) {
        const index = nextIndex++;
        if (index >= items.length) return;
        results[index] = await fn(items[index], index);
      }
    }
  );
  await Promise.all(workers);
  return results;
}
async function alertSafely(app, message) {
  if (typeof app?.alert !== "function") return;
  try {
    await app.alert(message);
  } catch (error) {
    console.error("Calendar Pro: failed to show alert:", error);
  }
}
function readStoredSettingsObject(app) {
  const raw = app?.settings?.[SETTING_KEYS.ALL];
  if (typeof raw !== "string" || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    console.warn(
      "Calendar Pro: stored settings JSON is invalid; using defaults.",
      error
    );
    return {};
  }
}
async function writeStoredSettingsObject(app, stored) {
  await app.setSetting(SETTING_KEYS.ALL, JSON.stringify(stored));
  return stored;
}
var USER_SETTING_FIELDS = [
  "fdow",
  "tags",
  "highlightWeekends",
  "showWordCountDots",
  "showTaskIndicators",
  "themeIndex"
];
function loadSettings(app) {
  const raw = readStoredSettingsObject(app);
  return normalizeSettings({
    fdow: raw.fdow,
    tags: raw.tags,
    highlightWeekends: raw.highlightWeekends,
    showWordCountDots: raw.showWordCountDots,
    showTaskIndicators: raw.showTaskIndicators,
    themeIndex: raw.themeIndex
  });
}
async function saveSettings(app, partial = {}) {
  const current = loadSettings(app);
  const effectivePartial = {};
  for (const key of USER_SETTING_FIELDS) {
    if (partial[key] !== void 0) effectivePartial[key] = partial[key];
  }
  const next = normalizeSettings({ ...current, ...effectivePartial });
  const raw = readStoredSettingsObject(app);
  const stored = {
    ...raw,
    fdow: next.fdow,
    tags: next.tags,
    highlightWeekends: next.highlightWeekends,
    showWordCountDots: next.showWordCountDots,
    showTaskIndicators: next.showTaskIndicators,
    themeIndex: next.themeIndex
  };
  return writeStoredSettingsObject(app, stored);
}
function buildSettingsPromptInputs(current) {
  return [
    {
      label: "First day of the week",
      type: "select",
      value: String(current.fdow),
      options: FDOW_OPTIONS
    },
    {
      label: `Tags to filter jots by (max ${MAX_TAGS})`,
      type: "tags",
      limit: MAX_TAGS,
      value: current.tagsString
    },
    {
      label: "Highlight Saturday and Sunday in a different colour",
      type: "checkbox",
      value: Boolean(current.highlightWeekends)
    },
    {
      label: "Show word count as comparative coloured dots",
      type: "checkbox",
      value: Boolean(current.showWordCountDots)
    },
    {
      label: "Show a dot when a note has tasks",
      type: "checkbox",
      value: Boolean(current.showTaskIndicators)
    }
  ];
}
async function promptSettings(app) {
  const current = loadSettings(app);
  const result = await app.prompt("Settings", {
    inputs: buildSettingsPromptInputs(current)
  });
  if (!result) {
    return { status: SETTINGS_REPORT.NONE, settings: current };
  }
  const [
    fdow,
    tags,
    highlightWeekends,
    showWordCountDots,
    showTaskIndicators
  ] = result;
  const next = normalizeSettings({
    fdow,
    tags,
    highlightWeekends,
    showWordCountDots,
    showTaskIndicators,
    themeIndex: current.themeIndex
  });
  const invalidTags = next.tags.filter((tag) => !isValidTag(tag));
  if (invalidTags.length) {
    await alertSafely(
      app,
      `Calendar Pro: these tags are not valid and were not saved: ${invalidTags.join(", ")}. Tags must be comma-separated strings without spaces or trailing commas.`
    );
    return { status: SETTINGS_REPORT.NONE, settings: current };
  }
  const togglesChanged = next.highlightWeekends !== current.highlightWeekends || next.showWordCountDots !== current.showWordCountDots || next.showTaskIndicators !== current.showTaskIndicators;
  const status = next.tagsString !== current.tagsString ? SETTINGS_REPORT.TAGS : next.fdow !== current.fdow ? SETTINGS_REPORT.FDOW : togglesChanged ? SETTINGS_REPORT.UPDATED : SETTINGS_REPORT.SAME;
  await saveSettings(app, next);
  return { status, settings: next };
}
function dedupeByUuid(notes) {
  const seen = /* @__PURE__ */ new Set();
  return notes.filter((note) => {
    if (!note?.uuid || seen.has(note.uuid)) return false;
    seen.add(note.uuid);
    return true;
  });
}
async function fetchNotesForTags(app, tags, query) {
  const perTag = await Promise.all(
    tags.map(
      (tag) => query ? app.filterNotes({ query, tag }) : app.filterNotes({ tag })
    )
  );
  return dedupeByUuid(perTag.flat());
}
async function checkForTasks(app, notes) {
  return mapWithConcurrency(notes, ENRICH_CONCURRENCY, async (note) => {
    try {
      const taskList = await app.getNoteTasks(note, { includeDone: true }) ?? [];
      const activeTasks = taskList.filter((task) => !task.dismissedAt);
      const openTaskCount = activeTasks.filter(
        (task) => !task.completedAt
      ).length;
      const totalTaskCount = activeTasks.length;
      const hasTasks = totalTaskCount === 0 ? HAS_TASKS.NONE : openTaskCount > 0 ? HAS_TASKS.SOME : HAS_TASKS.DONE;
      return { ...note, hasTasks, openTaskCount, totalTaskCount };
    } catch (error) {
      console.warn(
        `Calendar Pro: could not read tasks for note ${note?.uuid ?? "(unknown)"}; treating as no tasks.`,
        error
      );
      return {
        ...note,
        hasTasks: HAS_TASKS.NONE,
        openTaskCount: 0,
        totalTaskCount: 0
      };
    }
  });
}
async function attachWordCounts(app, dailyJots) {
  return mapWithConcurrency(dailyJots, ENRICH_CONCURRENCY, async (jot) => {
    if (!jot?.uuid) return { ...jot, wordCount: 0 };
    try {
      const content = await app.getNoteContent({ uuid: jot.uuid });
      return { ...jot, wordCount: countWords(content) };
    } catch (error) {
      console.warn(
        `Calendar Pro: could not read content for note ${jot.uuid}; word count treated as 0.`,
        error
      );
      return { ...jot, wordCount: 0 };
    }
  });
}
function getEmbedCacheSignature(settings) {
  return [
    settings?.tagsString ?? "",
    settings?.showWordCountDots ? "1" : "0",
    settings?.showTaskIndicators ? "1" : "0"
  ].join("|");
}
async function fetchEmbedJots(app, settings, year) {
  const notes = await fetchNotesForTags(app, settings.tags);
  const enrichTasks = settings.showTaskIndicators ? (list) => checkForTasks(app, list) : async (list) => list;
  const dailyParsed = getNotesWithDates(notes);
  const dailyTasksPromise = enrichTasks(dailyParsed);
  const dailyCountsPromise = settings.showWordCountDots ? attachWordCounts(app, dailyParsed) : null;
  const [dailyWithTasks, weekly, monthly] = await Promise.all([
    dailyTasksPromise,
    enrichTasks(getNotesWithWeeks(notes)),
    enrichTasks(getNotesWithMonths(notes))
  ]);
  const dailyCounts = dailyCountsPromise ? await dailyCountsPromise : null;
  const jots = dailyCounts ? dailyWithTasks.map((jot, i) => ({
    ...jot,
    wordCount: dailyCounts[i]?.wordCount || 0
  })) : dailyWithTasks;
  const refreshedAt = Date.now();
  const signature = getEmbedCacheSignature(settings);
  setFetchedJots(
    { jots, weekJots: weekly, monthJots: monthly },
    { refreshedAt, signature, year }
  );
  return {
    jots,
    weekJots: weekly,
    monthJots: monthly,
    maxWordCount: jots.reduce(
      (max, jot) => Math.max(max, Number(jot.wordCount) || 0),
      0
    ),
    refreshedAt,
    signature,
    year
  };
}
async function fetchDailyJotMapsForMonths(app, tags, monthYears) {
  const maps = /* @__PURE__ */ new Map();
  for (const key of monthYears) maps.set(key, /* @__PURE__ */ new Map());
  if (!maps.size) return maps;
  const notes = await fetchNotesForTags(app, tags);
  getNotesWithDates(notes).forEach((jot) => {
    const monthNumber = MONTH_NAMES.indexOf(jot.month) + 1;
    const map = maps.get(`${monthNumber}-${jot.year}`);
    if (!map || map.has(jot.day)) return;
    map.set(jot.day, jot);
  });
  return maps;
}
async function fetchDailyJotsForMonth(app, monthYear, tags) {
  const maps = await fetchDailyJotMapsForMonths(app, tags, [monthYear]);
  return maps.get(monthYear) ?? /* @__PURE__ */ new Map();
}
async function confirmCreateNote(app, noteName, tags = []) {
  if (typeof app?.prompt !== "function") return true;
  const tagText = tags.length ? tags.join(", ") : "(no tags)";
  let result;
  try {
    result = await app.prompt(
      `Create note "${noteName}" with tag(s): ${tagText}?`,
      {
        inputs: [
          {
            label: `Create "${noteName}"?`,
            type: "checkbox",
            value: true
          }
        ]
      }
    );
  } catch (error) {
    console.error(
      "Calendar Pro: confirmation prompt failed; not creating note.",
      error
    );
    return false;
  }
  if (result === null || result === void 0) return false;
  const confirmed = Array.isArray(result) ? result[0] : result;
  return confirmed === true;
}
async function openOrCreateNote(app, { existingUuid, noteName, tags }) {
  if (existingUuid) {
    await app.navigate(`https://www.amplenote.com/notes/${existingUuid}`);
    return { uuid: existingUuid, created: false, cancelled: false };
  }
  if (!await confirmCreateNote(app, noteName, tags)) {
    return { created: false, cancelled: true };
  }
  const uuid = await app.createNote(noteName, tags);
  if (!uuid) {
    console.error(
      `Calendar Pro: createNote returned no UUID for "${noteName}".`
    );
    return { created: false, cancelled: true };
  }
  await app.navigate(`https://www.amplenote.com/notes/${uuid}`);
  return {
    uuid,
    created: true,
    cancelled: false,
    localUuid: isLocalUuid(uuid)
  };
}
var REPORT_UUID_FIELDS = {
  monthly: "monthlyNoteUUID",
  quarterly: "quarterlyNoteUUID",
  yearly: "yearlyNoteUUID"
};
function readReportNoteUUIDs(app) {
  const raw = app?.settings?.[SETTING_KEYS.REPORT_NOTES];
  if (typeof raw !== "string" || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    console.warn(
      "Calendar Pro: report-note UUID setting is invalid; resolving by name.",
      error
    );
    return {};
  }
}
async function writeReportNoteUUIDs(app, uuids) {
  await app.setSetting(SETTING_KEYS.REPORT_NOTES, JSON.stringify(uuids));
  return uuids;
}
async function writeReportNoteUUID(app, field, uuid) {
  const current = readReportNoteUUIDs(app);
  return writeReportNoteUUIDs(app, { ...current, [field]: uuid });
}
async function clearReportNoteUUID(app, kind) {
  const field = REPORT_UUID_FIELDS[kind];
  const current = readReportNoteUUIDs(app);
  if (!(field in current)) return;
  delete current[field];
  await writeReportNoteUUIDs(app, current);
}
async function findReportNote(app, kind) {
  if (typeof app?.filterNotes !== "function") return null;
  const name = CALENDAR_REPORT_NOTE_NAME[kind];
  try {
    const notes = await app.filterNotes({
      tag: CALENDAR_REPORT_TAGS[0],
      query: name
    });
    return (notes ?? []).find(
      (note) => note?.name === name && note?.uuid && !isLocalUuid(note.uuid)
    ) ?? null;
  } catch (error) {
    console.warn(
      `Calendar Pro: could not resolve the ${kind} report note by name:`,
      error
    );
    return null;
  }
}
async function getOrCreateReportNote(app, kind) {
  const field = REPORT_UUID_FIELDS[kind];
  const storedUUID = readReportNoteUUIDs(app)[field];
  if (storedUUID && !isLocalUuid(storedUUID)) return storedUUID;
  const legacyUUID = readStoredSettingsObject(app)[field];
  if (legacyUUID && !isLocalUuid(legacyUUID)) {
    await writeReportNoteUUID(app, field, legacyUUID);
    return legacyUUID;
  }
  const resolved = await findReportNote(app, kind);
  if (resolved) {
    await writeReportNoteUUID(app, field, resolved.uuid);
    return resolved.uuid;
  }
  const newUUID = await app.createNote(CALENDAR_REPORT_NOTE_NAME[kind], [
    ...CALENDAR_REPORT_TAGS
  ]);
  if (!newUUID) {
    throw new Error(
      `Calendar Pro: could not create the ${kind} report note.`
    );
  }
  if (!isLocalUuid(newUUID)) {
    await writeReportNoteUUID(app, field, newUUID);
  }
  return newUUID;
}
var MONTH_SELECT_OPTIONS = MONTH_NAMES.map((label, i) => ({
  label,
  value: String(i + 1)
}));
function yearSelectOptions(now = /* @__PURE__ */ new Date()) {
  const currentYear = now.getFullYear();
  return [
    currentYear,
    currentYear - 1,
    currentYear - 2,
    currentYear - 3,
    currentYear - 4
  ].map((year) => ({ label: String(year), value: String(year) }));
}

// anp-10-calendar-pro/lib/embedHtml.js
var MATERIAL_ICONS_URL = "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,300,1,0..200&icon_names=calendar_month,chevron_left,chevron_right,description,expand_more,palette,priority,prompt_suggestion,refresh,settings,tag&display=block";
function escapeHtml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function scriptSafeJson(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
function sanitizeCssColor(value) {
  return /^#[0-9a-fA-F]{3,8}$/.test(String(value)) ? value : "#000000";
}
function themeRootCss(theme) {
  return Object.entries(theme.vars).filter(([name]) => /^--cal-[a-z0-9-]+$/.test(name)).map(([name, value]) => `      ${name}: ${sanitizeCssColor(value)};`).join("\n");
}
function buildConfigJson(settings, theme, cacheKey) {
  return scriptSafeJson({
    fdow: settings.fdow,
    fdowJs: settings.fdow % 7,
    tagsString: settings.tagsString || "",
    highlightWeekends: settings.highlightWeekends,
    showWordCountDots: settings.showWordCountDots,
    showTaskIndicators: settings.showTaskIndicators,
    themeName: theme.name,
    cacheKey: cacheKey || "calendarPro.cache.v2"
  });
}
function sharedCss(theme) {
  return `
    :root {
${themeRootCss(theme)}
      color-scheme: ${theme.mode === "dark" ? "dark" : "light"};
      --cal-hover: color-mix(in srgb, var(--cal-accent) 14%, var(--cal-surface));
      --cal-ring: color-mix(in srgb, var(--cal-accent) 45%, transparent);
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--cal-border) transparent; }
    body {
      margin: 0;
      min-height: 100vh;
      min-height: 100dvh;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      color: var(--cal-text);
      background-color: var(--cal-bg);
      background-image: radial-gradient(ellipse 90% 55% at 50% -12%, color-mix(in srgb, var(--cal-accent) 13%, transparent), transparent 70%);
      font-family: "Roboto", system-ui, -apple-system, "Segoe UI", sans-serif;
      -webkit-font-smoothing: antialiased;
      transition: background-color 0.2s ease, color 0.2s ease;
    }
    /* Themed root/page scrollbar: the full-year view scrolls on the root
       element (peek scrolls inside .peek-shell, which has its own rules
       below), so without this the year view shows the wide default OS
       scrollbar, which clashes with the theme \u2014 worst on dark themes. */
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: var(--cal-border); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: var(--cal-muted); }
    button { font: inherit; }
    button:focus-visible, .yr-day:focus-visible, .yr-week:focus-visible, .yr-month-head:focus-visible {
      outline: 2px solid var(--cal-accent); outline-offset: 2px;
    }
    .material-symbols-outlined { user-select: none; }

    /* ---------- shared states ---------- */
    .no-jot { color: var(--cal-nojot) !important; }
    .weekend { color: var(--cal-weekend) !important; background: var(--cal-weekend-bg); }
    .task-dot {
      position: absolute; bottom: 3px; left: 4px;
      width: 7px; height: 7px; border-radius: 50%;
      background: #5985E1; box-shadow: 0 0 0 2px var(--cal-surface);
      pointer-events: none;
    }
    .task-dot.done { background: #78A75A; }
    .wc-dot {
      position: absolute; top: 3px; left: 4px;
      width: 7px; height: 7px; border-radius: 50%;
      background: var(--cal-dot-1); box-shadow: 0 0 0 2px var(--cal-surface);
      pointer-events: none;
    }
    .wc-b1 { background: var(--cal-dot-1); }
    .wc-b2 { background: var(--cal-dot-2); }
    .wc-b3 { background: var(--cal-dot-3); }
    .wc-b4 { background: var(--cal-dot-4); }
    .wc-dot.legend-dot { position: static; transform: none; display: inline-block; box-shadow: none; }

    /* ---------- peek viewer shell ---------- */
    .peek-shell {
      width: min(392px, calc(100% - 20px));
      margin: 10px auto;
      max-height: calc(100vh - 20px);
      max-height: calc(100dvh - 20px);
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: var(--cal-border) transparent;
      background: var(--cal-surface);
      border: 1px solid var(--cal-border);
      border-radius: 20px;
      padding: 10px 12px 2px;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.18), 0 3px 10px rgba(0, 0, 0, 0.08);
    }
    .peek-shell::-webkit-scrollbar { width: 6px; }
    .peek-shell::-webkit-scrollbar-thumb { background: var(--cal-border); border-radius: 999px; }
    .peek-topbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-bottom: 6px; }
    .brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .brand-tile {
      width: 34px; height: 34px; flex: none;
      display: flex; align-items: center; justify-content: center;
      border-radius: 999px; color: var(--cal-on-accent);
      background: linear-gradient(135deg, var(--cal-accent), color-mix(in srgb, var(--cal-accent) 55%, var(--cal-dot-3)));
      box-shadow: 0 6px 16px var(--cal-ring);
    }
    .brand-tile .material-symbols-outlined { font-size: 22px; }
    .brand-text { display: flex; flex-direction: column; min-width: 0; }
    .brand-name { font-size: 15px; font-weight: 800; letter-spacing: -0.01em; line-height: 1.15; white-space: nowrap; }
    .brand-sub, .theme-caption { font-size: 10px; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; color: var(--cal-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .topbar-actions { display: flex; gap: 6px; flex: none; }
    .icon-btn {
      width: 30px; height: 30px; padding: 0;
      display: inline-flex; align-items: center; justify-content: center;
      border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg); color: var(--cal-text);
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.07);
      transition: transform 0.15s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
    }
    .icon-btn:hover { background: var(--cal-hover); color: var(--cal-accent); border-color: var(--cal-accent); transform: translateY(-1px); }
    .icon-btn:active { transform: translateY(0) scale(0.96); }
    .icon-btn.is-dim { opacity: 0.35; }
    .icon-btn .material-symbols-outlined { font-size: 19px; }
    .peek-filterbar {
      display: flex; align-items: center; gap: 8px;
      padding: 6px 10px; margin-top: 8px;
      background: color-mix(in srgb, var(--cal-text) 5%, transparent);
      border: 1px solid var(--cal-border); border-radius: 999px;
    }
    .peek-tags { display: flex; align-items: center; gap: 6px; overflow-x: auto; scrollbar-width: none; cursor: pointer; flex: 1; min-width: 0; padding: 1px; }
    .peek-tags::-webkit-scrollbar { display: none; }
    .tag-chip {
      display: inline-flex; align-items: center; gap: 4px; flex: none;
      height: 24px; padding: 0 9px; border-radius: 999px;
      background: var(--cal-chip-bg); border: 1px solid var(--cal-border);
      font-size: 12px; font-weight: 700; color: var(--cal-text); white-space: nowrap;
      transition: color 0.15s ease, border-color 0.15s ease;
    }
    .tag-chip .material-symbols-outlined { font-size: 15px; color: var(--cal-accent); }
    .peek-tags:hover .tag-chip { border-color: var(--cal-accent); }
    .jot-badge {
      flex: none; display: inline-flex; align-items: center;
      font-size: 11px; font-weight: 800; color: var(--cal-muted);
      font-variant-numeric: tabular-nums; white-space: nowrap;
    }
    .calendar-stage { padding: 0; }
    .monthly-cta {
      flex: none; width: 38px; height: 38px; margin: 0; padding: 0;
      display: inline-flex; align-items: center; justify-content: center;
      border-radius: 999px; cursor: pointer;
      border: 1.5px solid color-mix(in srgb, var(--cal-accent) 45%, var(--cal-border));
      background: linear-gradient(135deg, color-mix(in srgb, var(--cal-accent) 16%, var(--cal-surface)), var(--cal-surface));
      color: var(--cal-text);
      transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .monthly-cta:hover { border-color: var(--cal-accent); box-shadow: 0 4px 12px var(--cal-ring); }
    .monthly-cta:active { transform: scale(0.97); }
    .monthly-cta.no-jot { color: var(--cal-muted); border-style: dashed; background: var(--cal-surface); }
    .cta-icon {
      position: relative; flex: none;
      width: 24px; height: 24px; border-radius: 999px;
      display: flex; align-items: center; justify-content: center;
      background: var(--cal-accent); color: var(--cal-on-accent);
    }
    .cta-icon .material-symbols-outlined { font-size: 15px; }
    .monthly-cta.no-jot .cta-icon { background: var(--cal-chip-bg); color: var(--cal-muted); border: 1px solid var(--cal-border); }
    .hint-line { font-size: 10.5px; line-height: 1.45; color: var(--cal-muted); text-align: center; padding: 6px 6px 4px; margin: 0; }
    .hint-line-2 { padding-top: 0; }
    .cache-pill {
      display: flex; align-items: center; gap: 8px;
      margin: 2px 2px 10px; padding: 6px 8px 6px 12px;
      border: 1px solid var(--cal-border); border-radius: 999px;
      background: color-mix(in srgb, var(--cal-text) 4%, var(--cal-surface));
    }
    .cache-dot {
      flex: none; width: 8px; height: 8px; border-radius: 50%;
      background: var(--cal-muted);
    }
    .cache-dot.is-today { background: #78A75A; }
    .cache-dot.is-stale { background: #D64545; }
    .cache-dot.is-refreshing { background: #E0A100; animation: calDotPulse 1s ease-in-out infinite; }
    @keyframes calDotPulse { 50% { opacity: 0.35; } }
    .cache-info {
      flex: 1; min-width: 0;
      font-size: 11px; line-height: 1.45; color: var(--cal-muted);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      font-variant-numeric: tabular-nums;
    }
    .cache-sep { flex: none; width: 1px; height: 18px; background: var(--cal-border); }
    .cache-refresh {
      flex: none; display: inline-flex; align-items: center; gap: 5px;
      height: 26px; padding: 0 11px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg);
      color: var(--cal-text); font-size: 11px; font-weight: 800;
      transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }
    .cache-refresh:hover { border-color: var(--cal-accent); color: var(--cal-accent); background: var(--cal-hover); }
    .cache-refresh:active { transform: scale(0.96); }
    .cache-refresh .material-symbols-outlined { font-size: 15px; }
    .year-cache-note {
      position: fixed; left: 50%; bottom: 64px; transform: translateX(-50%); z-index: 19;
      width: max-content; max-width: calc(100% - 28px); margin: 0; padding: 6px 8px 6px 14px;
      background: color-mix(in srgb, var(--cal-surface) 88%, transparent);
      -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
      border: 1px solid var(--cal-border); box-shadow: 0 8px 22px rgba(0, 0, 0, 0.14);
    }

    /* refresh confirmation pop-up */
    .cal-modal-backdrop {
      position: fixed; inset: 0; z-index: 60;
      display: flex; align-items: center; justify-content: center; padding: 18px;
      background: rgba(15, 18, 25, 0.45);
      -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px);
    }
    .cal-modal-card {
      width: min(400px, 100%);
      background: var(--cal-surface); color: var(--cal-text);
      border: 1px solid var(--cal-border); border-radius: 20px;
      padding: 20px 20px 16px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.28);
    }
    .cal-modal-title { font-size: 16px; font-weight: 800; letter-spacing: -0.01em; margin: 0 0 8px; }
    .cal-modal-text { font-size: 13px; line-height: 1.55; color: var(--cal-muted); margin: 0 0 12px; }
    .cal-modal-status { font-size: 12.5px; font-weight: 700; color: var(--cal-accent); margin: 0 0 12px; }
    .cal-modal-actions { display: flex; gap: 8px; justify-content: flex-end; }
    .cal-modal-btn {
      height: 34px; padding: 0 16px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg);
      color: var(--cal-text); font-size: 12.5px; font-weight: 800;
      transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
    }
    .cal-modal-btn:hover { border-color: var(--cal-accent); color: var(--cal-accent); background: var(--cal-hover); }
    .cal-modal-btn.primary { background: var(--cal-accent); border-color: transparent; color: var(--cal-on-accent); }
    .cal-modal-btn.primary:hover { color: var(--cal-on-accent); filter: brightness(1.1); background: var(--cal-accent); }
    .cal-modal-btn[disabled] { opacity: 0.55; cursor: wait; transform: none; }

    /* custom month/year navigation (replaces flatpickr's built-in header) */
    .month-nav { display: flex; align-items: center; gap: 6px; padding: 4px 2px 2px; }
    #monthTitleText { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .month-title-btn {
      flex: 1; min-width: 0; height: 38px; padding: 0 10px;
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      border: 1px solid transparent; border-radius: 999px; background: transparent;
      color: var(--cal-text); font-size: 16px; font-weight: 800; letter-spacing: -0.01em;
      font-variant-numeric: tabular-nums; cursor: pointer;
      transition: background-color 0.15s ease, color 0.15s ease;
    }
    .month-title-btn:hover { background: var(--cal-hover); color: var(--cal-accent); }
    .month-title-btn .material-symbols-outlined { font-size: 20px; color: var(--cal-muted); transition: transform 0.18s ease; }
    .month-title-btn[aria-expanded="true"] .material-symbols-outlined { transform: rotate(180deg); }
    .month-picker {
      margin: 2px 2px 4px; padding: 12px;
      border: 1px solid var(--cal-border); border-radius: 20px;
      background: color-mix(in srgb, var(--cal-text) 4%, var(--cal-surface));
    }
    .month-picker[hidden] { display: none; }
    .picker-year-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
    .picker-year-label { font-size: 20px; font-weight: 800; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
    .month-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
    .month-cell {
      height: 36px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg);
      color: var(--cal-text); font-size: 12.5px; font-weight: 700;
      transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .month-cell:hover { border-color: var(--cal-accent); color: var(--cal-accent); background: var(--cal-hover); transform: translateY(-1px); }
    .month-cell:active { transform: scale(0.97); }
    .month-cell.is-active { background: var(--cal-accent); border-color: transparent; color: var(--cal-on-accent); box-shadow: 0 4px 12px var(--cal-ring); }
    .month-cell.is-today { box-shadow: inset 0 0 0 1.5px var(--cal-accent); }
    .month-cell.is-active.is-today { box-shadow: 0 4px 12px var(--cal-ring), inset 0 0 0 1.5px var(--cal-on-accent); }
    .picker-footer { display: flex; gap: 8px; margin-top: 10px; }
    .picker-action {
      flex: 1; height: 32px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg);
      color: var(--cal-text); font-size: 12px; font-weight: 800;
      transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
    }
    .picker-action:hover { border-color: var(--cal-accent); color: var(--cal-accent); background: var(--cal-hover); }
    .picker-action:active { transform: scale(0.97); }
    .picker-action.primary { background: var(--cal-accent); border-color: transparent; color: var(--cal-on-accent); }
    .picker-action.primary:hover { color: var(--cal-on-accent); filter: brightness(1.1); background: var(--cal-accent); }

    /* flatpickr restyle (peek) */
    .flatpickr-calendar { background: transparent; border: none; box-shadow: none; font-family: inherit; line-height: 1.5; }
    .flatpickr-calendar:before, .flatpickr-calendar:after { display: none; }
    .flatpickr-months { background: transparent; display: none; }
    .flatpickr-weekdays { background: transparent; }
    span.flatpickr-weekday { color: var(--cal-muted); font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    .flatpickr-current-month { color: var(--cal-text); font-weight: 700; }
    .flatpickr-monthDropdown-months { background: transparent; color: var(--cal-text); font-weight: 700; text-align: center; }
    .flatpickr-monthDropdown-month { text-align: center; }
    .flatpickr-prev-month, .flatpickr-next-month { color: var(--cal-muted); transition: color 0.15s ease; }
    .flatpickr-prev-month:hover, .flatpickr-next-month:hover { color: var(--cal-accent); }
    .flatpickr-day {
      position: relative; color: var(--cal-text); border-radius: 999px;
      height: 34px; line-height: 34px; font-size: 13px;
      font-variant-numeric: tabular-nums;
      transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
    }
    .flatpickr-day:hover { background: var(--cal-hover); transform: scale(1.1); z-index: 2; }
    .flatpickr-day.today { font-weight: 800; color: var(--cal-accent); border-color: var(--cal-today-border); box-shadow: inset 0 0 0 1.5px var(--cal-today-border); }
    .flatpickr-day.today:hover, .flatpickr-day.today:focus { background: var(--cal-hover); color: var(--cal-accent); border-color: var(--cal-today-border); }
    .flatpickr-day.selected, .flatpickr-day.selected:hover { background: var(--cal-selected-bg); color: var(--cal-selected-text); border-color: var(--cal-selected-bg); box-shadow: 0 4px 14px var(--cal-ring); transform: scale(1.06); }
    .flatpickr-day.weekend.selected { color: var(--cal-selected-text); }
    .flatpickr-day.selected.prevMonthDay, .flatpickr-day.selected.nextMonthDay { background: var(--cal-selected-bg); color: var(--cal-selected-text); border-color: var(--cal-selected-bg); }
    .flatpickr-day.weekend { font-weight: 600; }
    .flatpickr-day.prevMonthDay, .flatpickr-day.nextMonthDay, .flatpickr-day.flatpickr-disabled, .flatpickr-day.notAllowed { color: var(--cal-nojot); opacity: 0.55; }
    .flatpickr-day.prevMonthDay:hover, .flatpickr-day.nextMonthDay:hover, .flatpickr-day.prevMonthDay:focus, .flatpickr-day.nextMonthDay:focus { background: var(--cal-hover); }
    .flatpickr-day.flatpickr-disabled:hover { color: var(--cal-nojot); background: transparent; }
    .flatpickr-weekwrapper { width: 40px; }
    .flatpickr-weekwrapper .flatpickr-weeks { width: 40px; padding: 0 !important; box-shadow: 1px 0 0 var(--cal-border); }
    .flatpickr-weeks span.flatpickr-day, .flatpickr-weeks span.flatpickr-day:hover {
      color: var(--cal-muted); background: transparent; cursor: pointer;
      border-radius: 999px; font-size: 11px; font-weight: 700;
    }
    .flatpickr-weeks span.flatpickr-day:hover { color: var(--cal-accent); background: var(--cal-hover); transform: none; }

    /* ---------- full-year viewer ---------- */
    .year-toolbar {
      position: sticky; top: 0; z-index: 20;
      display: flex; align-items: center; flex-wrap: wrap; gap: 10px;
      padding: 16px 22px 14px;
      background: color-mix(in srgb, var(--cal-bg) 84%, transparent);
      -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--cal-border);
    }
    .year-headline { display: flex; flex-direction: column; margin-right: auto; min-width: 140px; }
    .year-title { font-size: 36px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.02; font-variant-numeric: tabular-nums; }
    .year-summary { font-size: 12.5px; color: var(--cal-muted); margin-top: 4px; font-variant-numeric: tabular-nums; }
    .year-title-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 0; border: none; background: none; cursor: pointer; color: var(--cal-text); text-align: left;
    }
    .year-title-btn .material-symbols-outlined { font-size: 22px; color: var(--cal-muted); transition: transform 0.18s ease; }
    .year-title-btn:hover .material-symbols-outlined { color: var(--cal-accent); }
    .year-title-btn[aria-expanded="true"] .material-symbols-outlined { transform: rotate(180deg); }
    .year-picker {
      order: 10; width: 100%;
      display: flex; align-items: center; gap: 8px;
      padding: 10px 12px; margin-top: 4px;
      border: 1px solid var(--cal-border); border-radius: 20px;
      background: color-mix(in srgb, var(--cal-text) 4%, var(--cal-surface));
    }
    .year-picker[hidden] { display: none; }
    .year-chips { display: flex; gap: 7px; flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; padding: 2px; }
    .year-chips::-webkit-scrollbar { display: none; }
    .year-chip {
      flex: none; height: 34px; padding: 0 15px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg); color: var(--cal-text);
      font-size: 13.5px; font-weight: 700; font-variant-numeric: tabular-nums;
      transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .year-chip:hover { border-color: var(--cal-accent); color: var(--cal-accent); background: var(--cal-hover); transform: translateY(-1px); }
    .year-chip:active { transform: scale(0.96); }
    .year-chip.is-selected { background: var(--cal-accent); border-color: transparent; color: var(--cal-on-accent); box-shadow: 0 4px 12px var(--cal-ring); }
    .year-chip.is-today { box-shadow: inset 0 0 0 1.5px var(--cal-accent); }
    .year-chip.is-selected.is-today { box-shadow: 0 4px 12px var(--cal-ring), inset 0 0 0 1.5px var(--cal-on-accent); }
    .tool-btn {
      display: inline-flex; align-items: center; gap: 5px;
      height: 36px; padding: 0 14px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg); color: var(--cal-text);
      font-size: 13px; font-weight: 700;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
      transition: transform 0.15s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, filter 0.15s ease;
    }
    .tool-btn:hover { transform: translateY(-1px); border-color: var(--cal-accent); color: var(--cal-accent); background: var(--cal-hover); }
    .tool-btn:active { transform: translateY(0) scale(0.97); }
    .tool-btn .material-symbols-outlined { font-size: 19px; }
    #todayBtn { background: var(--cal-accent); border-color: transparent; color: var(--cal-on-accent); }
    #todayBtn:hover { color: var(--cal-on-accent); filter: brightness(1.1); background: var(--cal-accent); }
    .year-toolbar .theme-caption { width: 100%; padding-top: 2px; }
    .year-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 18px; padding: 20px 22px 84px;
    }
    .yr-month {
      background: var(--cal-surface); border: 1px solid var(--cal-border); border-radius: 20px;
      padding: 14px 14px 16px;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.09);
      transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
    }
    .yr-month:hover { transform: translateY(-2px); box-shadow: 0 14px 30px rgba(0, 0, 0, 0.14); }
    .yr-month.current {
      border-color: var(--cal-accent);
      box-shadow: 0 0 0 1px var(--cal-accent), 0 12px 28px rgba(0, 0, 0, 0.13);
      background: linear-gradient(180deg, color-mix(in srgb, var(--cal-accent) 8%, var(--cal-surface)), var(--cal-surface) 42%);
    }
    .yr-month-head {
      position: relative; cursor: pointer;
      display: flex; align-items: center; gap: 2px;
      font-size: 15px; font-weight: 800; letter-spacing: 0.01em; color: var(--cal-text);
      padding: 4px 6px 10px; margin-bottom: 8px;
      border-bottom: 2px solid color-mix(in srgb, var(--cal-accent) 28%, var(--cal-border));
      border-radius: 10px 10px 0 0;
      transition: background-color 0.15s ease, color 0.15s ease;
    }
    .yr-month-head:hover { color: var(--cal-accent); background: var(--cal-hover); }
    .month-index {
      position: absolute; right: 4px; top: 50%; transform: translateY(-58%);
      font-size: 34px; font-weight: 800; line-height: 1; letter-spacing: -0.03em;
      color: color-mix(in srgb, var(--cal-accent) 17%, transparent);
      pointer-events: none; font-variant-numeric: tabular-nums;
    }
    .month-badge {
      display: inline-block; margin-left: 8px; flex: none;
      font-size: 9px; font-weight: 800; letter-spacing: 0.09em;
      padding: 3px 8px; border-radius: 999px;
      background: var(--cal-accent); color: var(--cal-on-accent);
    }
    .yr-row { display: grid; grid-template-columns: 28px repeat(7, 1fr); gap: 2px; }
    .yr-dow {
      font-size: 10.5px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase;
      color: var(--cal-muted); text-align: center; padding: 4px 0;
    }
    .yr-week {
      position: relative; align-self: center;
      height: 26px; display: flex; align-items: center; justify-content: center;
      border-radius: 999px; cursor: pointer; padding: 0;
      font-size: 10.5px; font-weight: 700; color: var(--cal-muted);
      background: color-mix(in srgb, var(--cal-text) 7%, transparent);
      font-variant-numeric: tabular-nums;
      transition: background-color 0.15s ease, color 0.15s ease, transform 0.12s ease;
    }
    .yr-week:hover { background: var(--cal-hover); color: var(--cal-accent); transform: scale(1.08); }
    .yr-day {
      position: relative; text-align: center; cursor: pointer;
      padding: 8px 0 11px; border-radius: 999px; color: var(--cal-text);
      font-variant-numeric: tabular-nums;
      transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
    }
    .yr-day:hover { background: var(--cal-hover); transform: scale(1.07); box-shadow: 0 3px 10px rgba(0, 0, 0, 0.12); z-index: 1; }
    .yr-day.today { background: var(--cal-accent); color: var(--cal-on-accent); font-weight: 800; box-shadow: 0 4px 12px var(--cal-ring); }
    .yr-day.weekend { font-weight: 600; }
    .year-legend {
      position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 20;
      display: flex; gap: 16px; flex-wrap: wrap; align-items: center; justify-content: center;
      width: max-content; max-width: calc(100% - 28px);
      padding: 10px 18px; border-radius: 999px;
      background: color-mix(in srgb, var(--cal-surface) 88%, transparent);
      -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
      border: 1px solid var(--cal-border);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.16);
      color: var(--cal-muted); font-size: 12px;
    }
    .legend-item { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
    .legend-weekend { color: var(--cal-weekend); background: var(--cal-weekend-bg); border-radius: 999px; padding: 2px 8px; font-weight: 700; }
    @media (max-width: 640px) {
      .year-toolbar { padding: 14px 16px 12px; }
      .year-title { font-size: 28px; }
      .year-grid { grid-template-columns: 1fr; padding: 14px 14px 84px; gap: 14px; }
      .year-legend { border-radius: 18px; }
      .year-cache-note { bottom: 88px; }
      .peek-shell { margin: 10px auto; }
    }
    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
      body, .flatpickr-day, .icon-btn, .tool-btn, .yr-month, .yr-day, .yr-week, .monthly-cta, .cache-refresh { transition: none; }
      .cache-dot.is-refreshing { animation: none; }
      .flatpickr-day:hover, .icon-btn:hover, .tool-btn:hover, .yr-month:hover, .yr-day:hover, .yr-week:hover, .monthly-cta:hover { transform: none; }
    }
`;
}
var COMMON_EMBED_JS = `
    var CFG = window.__CAL_CFG__;
    var MONTH_NAMES = window.__CAL_MONTH_NAMES__;
    var NEWLINE = String.fromCharCode(10);

    function getMaterialIcon(name, extraClass) {
      var el = document.createElement("span");
      el.setAttribute("class", "material-symbols-outlined" + (extraClass ? " " + extraClass : ""));
      el.textContent = name;
      return el;
    }

    var MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

    /* Generic week info (week + week-year) for any first day of week.
       Mirrors getWeekInfo() in lib/utils/dateUtils.js; keep the two in sync
       (the test suite cross-checks them). */
    function getWeekInfo(date) {
      var startDow = CFG.fdow % 7; /* 1..7 -> 1..6,0 */
      var start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      var offset = (start.getDay() - startDow + 7) % 7;
      start.setDate(start.getDate() - offset);
      var pivot = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 3);
      var weekYear = pivot.getFullYear();
      var jan4 = new Date(weekYear, 0, 4);
      var jan4Offset = (jan4.getDay() - startDow + 7) % 7;
      var week1Start = new Date(weekYear, 0, 4 - jan4Offset);
      return {
        week: Math.round((start - week1Start) / MS_PER_WEEK) + 1,
        weekYear: weekYear
      };
    }

    function getWeekCount(date) {
      return getWeekInfo(date).week;
    }

    /* Exposed for the Jest cross-checks against the server-side helpers. */
    window.__calGetWeekInfo = getWeekInfo;
    window.__calGetWeekCount = getWeekCount;

    function wordBucket(wordCount, maxWordCount) {
      var count = Number(wordCount) || 0;
      var max = Number(maxWordCount) || 0;
      if (count <= 0 || max <= 0) return 0;
      var ratio = count / max;
      if (ratio <= 0.25) return 1;
      if (ratio <= 0.5) return 2;
      if (ratio <= 0.75) return 3;
      return 4;
    }

    /* Exposed for the Jest cross-check against getWordCountBucket(). */
    window.__calWordBucket = wordBucket;

    function appendWordDot(container, wordCount, maxWordCount) {
      if (!CFG.showWordCountDots) return;
      var bucket = wordBucket(wordCount, maxWordCount);
      if (!bucket) return;
      var dot = document.createElement("span");
      dot.setAttribute("class", "wc-dot wc-b" + bucket);
      dot.setAttribute("title", (Number(wordCount) || 0) + " words");
      container.append(dot);
    }

    function applyTheme(result) {
      if (!result || !result.vars) return;
      var root = document.documentElement;
      Object.keys(result.vars).forEach(function (name) {
        root.style.setProperty(name, result.vars[name]);
      });
      root.style.colorScheme = result.mode === "dark" ? "dark" : "light";
      CFG.themeName = result.name;
      document.querySelectorAll(".theme-caption").forEach(function (el) {
        el.textContent = "Theme: " + result.name;
      });
      document.querySelectorAll(".theme-button").forEach(function (el) {
        el.setAttribute("title", "Theme: " + result.name + " \u2014 click to cycle (4 light / 4 dark)");
      });
    }

    function cycleTheme() {
      return window.callAmplenotePlugin("cycle-theme").then(function (result) {
        applyTheme(result);
        return result;
      });
    }

    function applySettings(settings) {
      if (!settings) return;
      /* tagsString drives the cache signature, so it must be updated or a
         tag-only change would keep serving the old cached jots. */
      CFG.tagsString = settings.tagsString || "";
      CFG.fdow = settings.fdow;
      CFG.fdowJs = settings.fdow % 7;
      CFG.highlightWeekends = settings.highlightWeekends;
      CFG.showWordCountDots = settings.showWordCountDots;
      CFG.showTaskIndicators = settings.showTaskIndicators;
    }

    function getTaskDot(hasTasks) {
      var dot = document.createElement("span");
      dot.setAttribute("class", "task-dot " + hasTasks);
      dot.setAttribute("title", hasTasks === "done" ? "All tasks done" : "Has open tasks");
      return dot;
    }

    function taskTooltipLine(hasTasks, openCount, totalCount) {
      var open = Number(openCount) || 0;
      var total = Number(totalCount) || 0;
      if (!hasTasks || hasTasks === "none") return "No tasks";
      if (hasTasks === "done") return "All " + total + " task" + (total === 1 ? "" : "s") + " done";
      return open + " open task" + (open === 1 ? "" : "s") + " \xB7 " + total + " total";
    }

    function dayTooltip(dateObj, drawResult) {
      var lines = [MONTH_NAMES[dateObj.getMonth()] + " " + dateObj.getDate() + ", " + dateObj.getFullYear()];
      if (drawResult && drawResult[0]) {
        if (CFG.showWordCountDots) lines.push((Number(drawResult[2]) || 0) + " words");
        if (CFG.showTaskIndicators) lines.push(taskTooltipLine(drawResult[1], drawResult[4], drawResult[5]));
      } else {
        lines.push("No note yet");
      }
      return lines.join(NEWLINE);
    }

    function decorateDay(dayElem, dateObj, drawResult) {
      var hasJot = drawResult && drawResult[0];
      var hasTasks = drawResult && drawResult[1];
      if (hasJot) {
        if (CFG.showTaskIndicators && hasTasks && hasTasks !== "none") dayElem.append(getTaskDot(hasTasks));
        appendWordDot(dayElem, drawResult[2], drawResult[3]);
      } else {
        dayElem.classList.add("no-jot");
      }
      dayElem.setAttribute("title", dayTooltip(dateObj, drawResult));
      if (CFG.highlightWeekends && (dateObj.getDay() === 0 || dateObj.getDay() === 6)) {
        dayElem.classList.add("weekend");
      }
    }

    /* ---------- browser cache (localStorage; jot metadata only) ----------
       Shape: { version: 2, signature, refreshedAt, maxWordCount,
                daily: [...all years...], weekly: [...], monthly: [...] }
       Data is all-years, so month/year navigation never needs a fetch. The
       host is seeded from this cache on open; only the Refresh button (or a
       signature miss) runs a real fetch and rewrites it. Temporary "local-"
       UUIDs (which change after sync) are never stored. */
    var CAL_CACHE_KEY = CFG.cacheKey || "calendarPro.cache.v2";
    var CAL_CACHE_VERSION = 2;
    var calCacheMemoryFallback = null;
    var calHostDataSignature = null;

    function calCacheSignature() {
      return (CFG.tagsString || "") + "|" + (CFG.showWordCountDots ? "1" : "0") + "|" + (CFG.showTaskIndicators ? "1" : "0");
    }

    /* Exposed for the Jest cross-check against getEmbedCacheSignature(). */
    window.__calCacheSignature = calCacheSignature;

    function calCacheRead() {
      try {
        var rawLocal = window.localStorage.getItem(CAL_CACHE_KEY);
        if (rawLocal) {
          var parsedLocal = JSON.parse(rawLocal);
          if (parsedLocal && typeof parsedLocal === "object") return parsedLocal;
        }
      } catch (e) { /* storage unavailable: fall through */ }
      try {
        var rawSession = window.sessionStorage.getItem(CAL_CACHE_KEY);
        if (rawSession) {
          var parsedSession = JSON.parse(rawSession);
          if (parsedSession && typeof parsedSession === "object") return parsedSession;
        }
      } catch (e) { /* storage unavailable: fall through */ }
      return calCacheMemoryFallback;
    }

    function calCacheWrite(data) {
      calCacheMemoryFallback = data;
      if (!data) return;
      var raw = "";
      try { raw = JSON.stringify(data); } catch (e) { return; }
      try { window.localStorage.setItem(CAL_CACHE_KEY, raw); return; } catch (e) { /* quota/blocked: try session storage */ }
      try { window.sessionStorage.setItem(CAL_CACHE_KEY, raw); } catch (e) { /* memory fallback already set */ }
    }

    function calSanitizeJotList(list) {
      if (!Array.isArray(list)) return [];
      return list.filter(function (jot) {
        return jot && typeof jot === "object"
          && typeof jot.uuid === "string" && jot.uuid.length > 0
          && jot.uuid.indexOf("local-") !== 0;
      });
    }

    function calCacheIsValid(cache) {
      return !!(cache && cache.version === CAL_CACHE_VERSION
        && Array.isArray(cache.daily)
        && Array.isArray(cache.weekly)
        && Array.isArray(cache.monthly)
        && cache.signature === calCacheSignature());
    }

    function calCacheMergeSnapshot(snapshot) {
      var cache = calCacheRead();
      if (!cache || cache.version !== CAL_CACHE_VERSION) {
        cache = { version: CAL_CACHE_VERSION, signature: calCacheSignature(), daily: [], weekly: [], monthly: [], refreshedAt: null, maxWordCount: 0 };
      }
      if (Array.isArray(snapshot.jots)) cache.daily = calSanitizeJotList(snapshot.jots);
      if (Array.isArray(snapshot.weekJots)) cache.weekly = calSanitizeJotList(snapshot.weekJots);
      if (Array.isArray(snapshot.monthJots)) cache.monthly = calSanitizeJotList(snapshot.monthJots);
      cache.signature = snapshot.signature || calCacheSignature();
      cache.maxWordCount = snapshot.maxWordCount || 0;
      if (snapshot.refreshedAt) cache.refreshedAt = snapshot.refreshedAt;
      calCacheWrite(cache);
      return cache;
    }

    function calCacheSeedPayload(cache) {
      return {
        jots: calSanitizeJotList(cache.daily),
        weekJots: calSanitizeJotList(cache.weekly),
        monthJots: calSanitizeJotList(cache.monthly),
        maxWordCount: cache.maxWordCount || 0,
        refreshedAt: cache.refreshedAt || null,
        signature: cache.signature,
        year: new Date().getFullYear()
      };
    }

    function cacheFreshness(refreshedAt, isRefreshing) {
      if (isRefreshing) return "refreshing";
      if (!refreshedAt) return "none";
      var d = new Date(refreshedAt);
      var now = new Date();
      var isToday = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
      return isToday ? "today" : "stale";
    }

    function updateCacheNote(refreshedAt, isRefreshing) {
      var state = cacheFreshness(refreshedAt, isRefreshing);
      var text;
      var tip;
      if (state === "refreshing") {
        text = "Refreshing\u2026";
        tip = "Refreshing calendar data \u2014 this may take a few moments";
      } else if (state === "today") {
        text = "Refreshed today, " + new Date(refreshedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        tip = "Cache refreshed today";
      } else if (state === "stale") {
        text = "Refreshed " + new Date(refreshedAt).toLocaleDateString() + ", " + new Date(refreshedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        tip = "Cache is older than today \u2014 press Refresh to update";
      } else {
        text = "Not refreshed yet";
        tip = "No refresh yet \u2014 press Refresh to fetch and cache";
      }
      document.querySelectorAll(".cache-info").forEach(function (el) { el.textContent = text; });
      document.querySelectorAll(".cache-dot").forEach(function (el) {
        el.setAttribute("class", "cache-dot is-" + state);
        el.setAttribute("data-state", state);
      });
      document.querySelectorAll(".cache-pill").forEach(function (el) { el.setAttribute("title", tip); });
    }

    function initCacheNote() {
      var cache = calCacheRead();
      updateCacheNote(cache && cache.refreshedAt, false);
      return cache;
    }

    /* Ensures the host holds data: seeds it from the browser cache when valid
       (no Amplenote fetch), otherwise fetches once and stores the fresh
       snapshot back into the cache. Data is all-years, so "year" is only
       passed through to the fetch call. forceRefresh always fetches.
       Resolves with the cache object (possibly null). */
    function fetchAndMergeCalendarData(year) {
      var currentCache = calCacheRead();
      updateCacheNote(currentCache && currentCache.refreshedAt, true);
      return window.callAmplenotePlugin("fetch", String(year) + "-01-01")
        .then(function () { return window.callAmplenotePlugin("cache-snapshot"); })
        .then(function (snapshot) {
          if (snapshot && Array.isArray(snapshot.jots)) calCacheMergeSnapshot(snapshot);
          var next = calCacheRead();
          calHostDataSignature = calCacheSignature();
          updateCacheNote(next && next.refreshedAt, false);
          return next;
        })
        .catch(function () {
          var current = calCacheRead();
          updateCacheNote(current && current.refreshedAt, false);
          return current;
        });
    }

    function ensureCalendarData(year, forceRefresh) {
      var cache = calCacheRead();
      if (!forceRefresh && calCacheIsValid(cache)) {
        updateCacheNote(cache.refreshedAt, false);
        if (calHostDataSignature === cache.signature) {
          return Promise.resolve(cache);
        }
        return window.callAmplenotePlugin("seed-cache", calCacheSeedPayload(cache)).then(function (result) {
          /* The host rejects seeds whose signature does not match its current
             settings (e.g. settings changed in another tab); fetch instead. */
          if (result && (result.rejected === true || (result.applied === false && result.signature !== cache.signature))) {
            return fetchAndMergeCalendarData(year);
          }
          calHostDataSignature = cache.signature;
          return cache;
        }, function () { return fetchAndMergeCalendarData(year); });
      }
      return fetchAndMergeCalendarData(year);
    }

    /* After a note is created from a click, fold the host's appended jot
       back into the browser cache (refreshedAt intentionally unchanged). */
    function syncCacheAfterCreate() {
      return window.callAmplenotePlugin("cache-snapshot").then(function (snapshot) {
        if (snapshot && Array.isArray(snapshot.jots)) {
          var merged = calCacheMergeSnapshot(snapshot);
          updateCacheNote(merged && merged.refreshedAt, false);
        }
      }, function () {});
    }

    /* Confirmation pop-up shown before a manual refresh. Framed as an
       alert: explains the re-fetch, that timing depends on how many notes
       match the tags and on device/connection speed, and that it may take
       a few moments. onConfirm must return a promise. */
    function showRefreshConfirm(onConfirm) {
      if (document.querySelector(".cal-modal-backdrop")) return;
      var busy = false;
      var backdrop = document.createElement("div");
      backdrop.setAttribute("class", "cal-modal-backdrop");
      var card = document.createElement("div");
      card.setAttribute("class", "cal-modal-card");
      card.setAttribute("role", "alertdialog");
      card.setAttribute("aria-modal", "true");
      card.setAttribute("aria-labelledby", "calModalTitle");
      card.setAttribute("aria-describedby", "calModalText");
      var title = document.createElement("h2");
      title.setAttribute("class", "cal-modal-title");
      title.setAttribute("id", "calModalTitle");
      title.textContent = "Refresh calendar data?";
      var text = document.createElement("p");
      text.setAttribute("class", "cal-modal-text");
      text.setAttribute("id", "calModalText");
      text.textContent = "Calendar Pro will re-fetch your daily, weekly and monthly notes from Amplenote and replace the copy cached in this browser. Depending on how many notes match your tags and on your device or connection speed, this may take a few moments \u2014 the calendar stays as it is until the refresh finishes.";
      var status = document.createElement("p");
      status.setAttribute("class", "cal-modal-status");
      status.setAttribute("role", "status");
      status.hidden = true;
      status.textContent = "Refreshing \u2014 please wait\u2026";
      var actions = document.createElement("div");
      actions.setAttribute("class", "cal-modal-actions");
      var cancelBtn = document.createElement("button");
      cancelBtn.setAttribute("type", "button");
      cancelBtn.setAttribute("class", "cal-modal-btn cal-modal-cancel");
      cancelBtn.textContent = "Not now";
      var confirmBtn = document.createElement("button");
      confirmBtn.setAttribute("type", "button");
      confirmBtn.setAttribute("class", "cal-modal-btn cal-modal-confirm primary");
      confirmBtn.textContent = "Refresh now";
      function close() { backdrop.remove(); }
      cancelBtn.addEventListener("click", function () { if (!busy) close(); });
      backdrop.addEventListener("click", function (event) { if (!busy && event.target === backdrop) close(); });
      backdrop.addEventListener("keydown", function (event) { if (!busy && event.key === "Escape") close(); });
      confirmBtn.addEventListener("click", function () {
        if (busy) return;
        busy = true;
        cancelBtn.disabled = true;
        confirmBtn.disabled = true;
        status.hidden = false;
        Promise.resolve().then(function () { return onConfirm(); }).then(function () { close(); }, function () { close(); });
      });
      actions.append(cancelBtn, confirmBtn);
      card.append(title, text, status, actions);
      backdrop.append(card);
      document.body.append(backdrop);
      cancelBtn.focus();
    }

    var calRefreshInFlight = false;

    /* Refresh-button flow: warn first (pop-up), then force a re-fetch and
       done callback (a redraw) once the cache has been replaced. */
    function runCalendarRefresh(year, done) {
      if (calRefreshInFlight) return;
      showRefreshConfirm(function () {
        calRefreshInFlight = true;
        return ensureCalendarData(year, true).then(function () {
          calRefreshInFlight = false;
          if (done) done();
        }, function () {
          calRefreshInFlight = false;
          if (done) done();
        });
      });
    }
`;
function buildPeekHtml({ settings, theme, cacheKey }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>${sharedCss(theme)}
  </style>
</head>
<body>
  <main class="peek-shell">
    <header class="peek-topbar">
      <div class="brand">
        <span class="brand-tile" id="brandTile" aria-hidden="true"></span>
        <span class="brand-text">
          <span class="brand-name">Calendar Pro</span>
          <span class="brand-sub theme-caption">Theme: ${escapeHtml(theme.name)}</span>
        </span>
      </div>
      <div class="topbar-actions">
        <button type="button" class="icon-btn" id="peekTodayBtn" title="Jump to today" aria-label="Jump to today"></button>
        <button type="button" class="icon-btn" id="peekRefreshBtn" title="Refresh jots" aria-label="Refresh jots"></button>
        <button type="button" class="icon-btn theme-button" id="peekThemeBtn" title="Theme: ${escapeHtml(theme.name)} \u2014 click to cycle (4 light / 4 dark)" aria-label="Cycle theme"></button>
        <button type="button" class="icon-btn" id="peekSettingsBtn" title="Calendar settings" aria-label="Calendar settings"></button>
      </div>
    </header>
    <nav class="month-nav" aria-label="Month navigation">
      <button type="button" class="icon-btn" id="monthPrevBtn" title="Previous month" aria-label="Previous month"></button>
      <button type="button" class="month-title-btn" id="monthTitleBtn" title="Choose month and year" aria-label="Choose month and year" aria-expanded="false" aria-haspopup="true"><span id="monthTitleText">\u2026</span><span id="monthTitleChevron" aria-hidden="true"></span></button>
      <button type="button" class="icon-btn" id="monthNextBtn" title="Next month" aria-label="Next month"></button>
      <button type="button" class="monthly-cta" id="peekMonthlyBtn" title="Monthly jot for this month" aria-label="Monthly note">
        <span class="cta-icon" id="monthlyCtaIcon"></span>
      </button>
    </nav>
    <div class="month-picker" id="monthPicker" hidden>
      <div class="picker-year-row">
        <button type="button" class="icon-btn" id="pickerPrevYear" title="Previous year" aria-label="Previous year"></button>
        <span class="picker-year-label" id="pickerYearLabel"></span>
        <button type="button" class="icon-btn" id="pickerNextYear" title="Next year" aria-label="Next year"></button>
      </div>
      <div class="month-grid" id="monthGrid"></div>
      <div class="picker-footer">
        <button type="button" class="picker-action primary" id="pickerTodayBtn">Today</button>
        <button type="button" class="picker-action" id="pickerCloseBtn">Close</button>
      </div>
    </div>
    <div class="calendar-stage">
      <div class="datepicker-root" id="datepicker"></div>
    </div>
    <div class="peek-filterbar">
      <div class="peek-tags" id="peekTags" title="Tag settings" role="button" tabindex="0" aria-label="Tag settings"></div>
      <span class="jot-badge" id="jotBadge"></span>
    </div>
    <p class="hint-line">\u2022 Click a day, week number, or the monthly button to open it</p>
    <p class="hint-line hint-line-2">\u2022 Missing notes ask before creating</p>
    <div class="cache-pill" id="peekCachePill">
      <span class="cache-dot" aria-hidden="true"></span>
      <span class="cache-info" id="peekCacheInfo" role="status" aria-live="polite"></span>
      <span class="cache-sep" aria-hidden="true"></span>
      <button type="button" class="cache-refresh" id="peekCacheRefreshBtn" title="Refresh calendar data" aria-label="Refresh calendar data"></button>
    </div>
  </main>
  <script>
    window.__CAL_CFG__ = ${buildConfigJson(settings, theme, cacheKey)};
    window.__CAL_MONTH_NAMES__ = ${scriptSafeJson(MONTH_NAMES)};
${COMMON_EMBED_JS}
    var fpInstance = null;

    var LOAD_TIMEOUT_MS = 8000;

    function _loadAsset(el, url, label) {
      return new Promise(function (resolve) {
        var settled = false;
        var timer = setTimeout(function () {
          if (settled) return;
          settled = true;
          console.warn("Calendar Pro: timed out loading " + label, url);
          resolve(false);
        }, LOAD_TIMEOUT_MS);
        function finish(ok) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(ok);
        }
        el.addEventListener("load", function () { finish(true); });
        el.addEventListener("error", function () {
          console.warn("Calendar Pro: failed to load " + label, url);
          finish(false);
        });
        document.head.prepend(el);
      });
    }

    function _loadLibrary(url) {
      var script = document.createElement("script");
      script.setAttribute("type", "text/javascript");
      script.setAttribute("src", url);
      return _loadAsset(script, url, "script");
    }

    function _loadStyles(url) {
      var sheet = document.createElement("link");
      sheet.setAttribute("rel", "stylesheet");
      sheet.setAttribute("href", url);
      return _loadAsset(sheet, url, "stylesheet");
    }

    function handleSettings(fpInst) {
      window.callAmplenotePlugin("settings").then(function (result) {
        if (!result || result.status === "canceled") return;
        applySettings(result.settings);
        fpInst.set("locale", { firstDayOfWeek: CFG.fdowJs });
        // Signature changed (tags/toggles) -> ensureCalendarData re-fetches;
        // render-only changes (start day) reuse the cache.
        fetchNotes(false, fpInst);
      });
    }

    var pickerYear = null;

    function setMonthTitle(fpInst) {
      document.getElementById("monthTitleText").textContent = MONTH_NAMES[fpInst.currentMonth] + " " + fpInst.currentYear;
    }

    function renderMonthPicker() {
      var grid = document.getElementById("monthGrid");
      grid.replaceChildren();
      document.getElementById("pickerYearLabel").textContent = String(pickerYear);
      var today = new Date();
      MONTH_NAMES.forEach(function (name, idx) {
        var cell = document.createElement("button");
        cell.setAttribute("type", "button");
        var isActive = fpInstance && pickerYear === fpInstance.currentYear && idx === fpInstance.currentMonth;
        var isToday = pickerYear === today.getFullYear() && idx === today.getMonth();
        cell.setAttribute("class", "month-cell" + (isActive ? " is-active" : "") + (isToday ? " is-today" : ""));
        cell.textContent = name.slice(0, 3);
        cell.setAttribute("title", name + " " + pickerYear);
        cell.setAttribute("aria-label", name + " " + pickerYear);
        if (isActive) cell.setAttribute("aria-current", "true");
        cell.addEventListener("click", function () { jumpToMonth(pickerYear, idx); });
        grid.append(cell);
      });
    }

    function jumpToMonth(year, monthIdx) {
      if (!fpInstance) return;
      fpInstance.jumpToDate(new Date(year, monthIdx, 1), true);
      closeMonthPicker();
    }

    function openMonthPicker() {
      if (!fpInstance) return;
      pickerYear = fpInstance.currentYear;
      renderMonthPicker();
      document.getElementById("monthPicker").hidden = false;
      document.getElementById("monthTitleBtn").setAttribute("aria-expanded", "true");
      // Move focus into the panel so Escape/arrow keys work immediately.
      var active = document.querySelector(".month-cell.is-active") || document.querySelector(".month-cell");
      if (active) active.focus();
    }

    function closeMonthPicker() {
      var picker = document.getElementById("monthPicker");
      var hadFocus = picker.contains(document.activeElement);
      picker.hidden = true;
      document.getElementById("monthTitleBtn").setAttribute("aria-expanded", "false");
      if (hadFocus) document.getElementById("monthTitleBtn").focus();
    }

    function wirePeekChrome() {
      initCacheNote();
      document.getElementById("brandTile").append(getMaterialIcon("calendar_month"));
      document.getElementById("peekTodayBtn").append(getMaterialIcon("prompt_suggestion"));
      document.getElementById("peekRefreshBtn").append(getMaterialIcon("refresh"));
      document.getElementById("peekCacheRefreshBtn").append(getMaterialIcon("refresh"), document.createTextNode("Refresh"));
      document.getElementById("peekThemeBtn").append(getMaterialIcon("palette"));
      document.getElementById("peekSettingsBtn").append(getMaterialIcon("settings"));
      document.getElementById("monthlyCtaIcon").append(getMaterialIcon("description"));
      document.getElementById("monthPrevBtn").append(getMaterialIcon("chevron_left"));
      document.getElementById("monthNextBtn").append(getMaterialIcon("chevron_right"));
      document.getElementById("monthTitleChevron").append(getMaterialIcon("expand_more"));
      document.getElementById("pickerPrevYear").append(getMaterialIcon("chevron_left"));
      document.getElementById("pickerNextYear").append(getMaterialIcon("chevron_right"));
      document.getElementById("peekTodayBtn").addEventListener("click", function () {
        if (!fpInstance) return;
        fpInstance.jumpToDate(new Date(), true);
        redrawCalendar(fpInstance);
      });
      document.getElementById("peekRefreshBtn").addEventListener("click", function () {
        if (fpInstance) runCalendarRefresh(fpInstance.currentYear, function () { redrawCalendar(fpInstance); });
      });
      document.getElementById("peekCacheRefreshBtn").addEventListener("click", function () {
        if (fpInstance) runCalendarRefresh(fpInstance.currentYear, function () { redrawCalendar(fpInstance); });
      });
      document.getElementById("peekThemeBtn").addEventListener("click", function () {
        cycleTheme();
      });
      document.getElementById("peekSettingsBtn").addEventListener("click", function () {
        if (fpInstance) handleSettings(fpInstance);
      });
      var tagsEl = document.getElementById("peekTags");
      tagsEl.addEventListener("click", function () {
        if (fpInstance) handleSettings(fpInstance);
      });
      tagsEl.addEventListener("keydown", function (event) {
        if (fpInstance && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          handleSettings(fpInstance);
        }
      });
      document.getElementById("peekMonthlyBtn").addEventListener("click", function () {
        if (!fpInstance) return;
        var currentDate = new Date(fpInstance.currentYear, fpInstance.currentMonth);
        window.callAmplenotePlugin("navigate-month", currentDate, false).then(function (result) {
          fpInstance.selectedDates = [];
          if (result && result.created) {
            syncCacheAfterCreate().then(function () { redrawCalendar(fpInstance); });
          } else {
            redrawCalendar(fpInstance);
          }
        });
      });
      document.getElementById("monthPrevBtn").addEventListener("click", function () {
        if (fpInstance) fpInstance.jumpToDate(new Date(fpInstance.currentYear, fpInstance.currentMonth - 1, 1), true);
      });
      document.getElementById("monthNextBtn").addEventListener("click", function () {
        if (fpInstance) fpInstance.jumpToDate(new Date(fpInstance.currentYear, fpInstance.currentMonth + 1, 1), true);
      });
      document.getElementById("monthTitleBtn").addEventListener("click", function () {
        if (document.getElementById("monthPicker").hidden) openMonthPicker();
        else closeMonthPicker();
      });
      document.getElementById("pickerPrevYear").addEventListener("click", function () {
        pickerYear -= 1;
        renderMonthPicker();
      });
      document.getElementById("pickerNextYear").addEventListener("click", function () {
        pickerYear += 1;
        renderMonthPicker();
      });
      document.getElementById("pickerTodayBtn").addEventListener("click", function () {
        var today = new Date();
        pickerYear = today.getFullYear();
        jumpToMonth(today.getFullYear(), today.getMonth());
      });
      document.getElementById("pickerCloseBtn").addEventListener("click", function () {
        closeMonthPicker();
        document.getElementById("monthTitleBtn").focus();
      });
      document.getElementById("monthPicker").addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
          closeMonthPicker();
          document.getElementById("monthTitleBtn").focus();
        }
      });
    }

    function updateTopbarState(fpInst) {
      var today = new Date();
      var isCurrentMonth = fpInst.currentMonth === today.getMonth() && fpInst.currentYear === today.getFullYear();
      document.getElementById("peekTodayBtn").classList.toggle("is-dim", isCurrentMonth);
    }

    function fetchNotes(forceRefresh, fpInst) {
      return ensureCalendarData(fpInst.currentYear, forceRefresh).then(function () {
        redrawCalendar(fpInst);
      });
    }

    function drawWeeklyNotes(fpInst) {
      /* Pass the actual row date (not the first of the month) so the host can
         derive the correct week + week-year, including boundary weeks that
         belong to the previous/next year. */
      var firstOfMonth = new Date(fpInst.currentYear, fpInst.currentMonth, 1);
      var offset = (firstOfMonth.getDay() - CFG.fdowJs + 7) % 7;
      var weeks = document.querySelectorAll(".flatpickr-weeks .flatpickr-day");
      weeks.forEach(function (element, row) {
        var rowDate = new Date(fpInst.currentYear, fpInst.currentMonth, 1 - offset + row * 7);
        var weekNumber = String(getWeekInfo(rowDate).week);
        window.callAmplenotePlugin("draw-week", rowDate, false, weekNumber).then(function (drawResult) {
          if (drawResult && drawResult[0]) {
            if (CFG.showTaskIndicators && drawResult[1] && drawResult[1] !== "none") element.append(getTaskDot(drawResult[1]));
            if (CFG.showTaskIndicators) element.setAttribute("title", "Week " + weekNumber + NEWLINE + taskTooltipLine(drawResult[1], drawResult[2], drawResult[3]));
          } else {
            element.classList.add("no-jot");
          }
        });
        element.addEventListener("click", function () {
          window.callAmplenotePlugin("navigate-week", rowDate, false, weekNumber).then(function (result) {
            fpInst.selectedDates = [];
            if (result && result.created) {
              syncCacheAfterCreate().then(function () { redrawCalendar(fpInst); });
            } else {
              redrawCalendar(fpInst);
            }
          });
        });
      });
    }

    function updateMonthlyCta(fpInst) {
      var btn = document.getElementById("peekMonthlyBtn");
      if (!btn || !fpInst) return;
      var currentDate = new Date(fpInst.currentYear, fpInst.currentMonth);
      btn.setAttribute("aria-label", "Monthly note for " + MONTH_NAMES[fpInst.currentMonth] + " " + fpInst.currentYear);
      window.callAmplenotePlugin("draw-month", currentDate, false).then(function (drawResult) {
        var hasJot = drawResult && drawResult[0];
        btn.classList.toggle("no-jot", !hasJot);
        var iconWrap = document.getElementById("monthlyCtaIcon");
        iconWrap.querySelectorAll(".task-dot").forEach(function (el) { el.remove(); });
        if (CFG.showTaskIndicators && hasJot && drawResult[1] && drawResult[1] !== "none") iconWrap.append(getTaskDot(drawResult[1]));
        btn.setAttribute("title", "Monthly note: Month of " + MONTH_NAMES[fpInst.currentMonth] + ", " + fpInst.currentYear + (hasJot ? (CFG.showTaskIndicators ? NEWLINE + taskTooltipLine(drawResult[1], drawResult[2], drawResult[3]) : "") : NEWLINE + "No monthly note yet"));
      });
    }

    function redrawCalendar(fpInst) {
      fpInst.redraw();
      setMonthTitle(fpInst);
      updateTopbarState(fpInst);
      updateMonthlyCta(fpInst);
      drawWeeklyNotes(fpInst);
      refreshFilterBar(fpInst);
    }

    function refreshFilterBar(fpInst) {
      window.callAmplenotePlugin("refresh").then(function (args) {
        if (args) drawFilterBar(args[0], args[1]);
      });
    }

    function drawFilterBar(userTags, jotsCount) {
      var tagsEl = document.getElementById("peekTags");
      tagsEl.replaceChildren();
      String(userTags || "").split(",").filter(Boolean).forEach(function (tag) {
        var chip = document.createElement("span");
        chip.setAttribute("class", "tag-chip");
        chip.append(getMaterialIcon("tag"), document.createTextNode(tag));
        tagsEl.append(chip);
      });
      document.getElementById("jotBadge").textContent = String(jotsCount) + (Number(jotsCount) === 1 ? " jot" : " jots");
    }

    Promise.all([
      _loadLibrary("https://cdn.jsdelivr.net/npm/flatpickr@4.6.13/dist/flatpickr.min.js"),
      _loadStyles("https://cdn.jsdelivr.net/npm/flatpickr@4.6.13/dist/flatpickr.min.css"),
      _loadStyles("${MATERIAL_ICONS_URL}")
    ]).then(function () {
      wirePeekChrome();
      if (typeof flatpickr !== "function") {
        console.error("Calendar Pro: Flatpickr failed to load; calendar unavailable.");
        return;
      }
      fpInstance = flatpickr("#datepicker", {
        dateFormat: "F J, Y",
        weekNumbers: true,
        clickOpens: false,
        inline: true,
        static: true,
        locale: { firstDayOfWeek: CFG.fdowJs },
        getWeek: function (date) { return getWeekCount(date); },
        onReady: function (selectedDates, dateStr, fp) { fetchNotes(false, fp); },
        onMonthChange: function (selectedDates, dateStr, fp) { ensureCalendarData(fp.currentYear, false).then(function () { redrawCalendar(fp); }); },
        onYearChange: function (selectedDates, dateStr, fp) { ensureCalendarData(fp.currentYear, false).then(function () { redrawCalendar(fp); }); },
        onChange: function (selectedDates, dateStr, fp) {
          window.callAmplenotePlugin("navigate", selectedDates[0], false, dateStr).then(function (result) {
            fp.selectedDates = [];
            if (result && result.created) {
              syncCacheAfterCreate().then(function () { redrawCalendar(fp); });
            } else {
              redrawCalendar(fp);
            }
          });
          drawWeeklyNotes(fp);
        },
        onDayCreate: function (dObj, dStr, fp, dayElem) {
          window.callAmplenotePlugin("draw", dayElem.dateObj).then(function (drawResult) {
            decorateDay(dayElem, dayElem.dateObj, drawResult);
          });
        }
      });
    });
  </script>
</body>
</html>`;
}
function buildYearHtml({ settings, theme, cacheKey }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>${sharedCss(theme)}
  </style>
</head>
<body>
  <div class="year-toolbar">
    <div class="year-headline">
      <button type="button" class="year-title-btn" id="yearTitleBtn" title="Choose year" aria-label="Choose year" aria-expanded="false"><span class="year-title" id="yearTitle"></span><span id="yearTitleChevron" aria-hidden="true"></span></button>
      <span class="year-summary" id="yearSummary"></span>
    </div>
    <button type="button" class="tool-btn" id="prevYearBtn" title="Previous year"></button>
    <button type="button" class="tool-btn" id="nextYearBtn" title="Next year"></button>
    <button type="button" class="tool-btn" id="todayBtn">Today</button>
    <button type="button" class="tool-btn" id="refreshBtn" title="Refresh jots"></button>
    <button type="button" class="tool-btn theme-button" id="themeBtn" title="Theme: ${escapeHtml(theme.name)} \u2014 click to cycle (4 light / 4 dark)"></button>
    <button type="button" class="tool-btn" id="settingsBtn" title="Calendar settings"></button>
    <span class="theme-caption" style="text-align:left"></span>
    <div class="year-picker" id="yearPicker" hidden>
      <button type="button" class="icon-btn" id="yearWindowPrev" title="Earlier years" aria-label="Earlier years"></button>
      <div class="year-chips" id="yearChips"></div>
      <button type="button" class="icon-btn" id="yearWindowNext" title="Later years" aria-label="Later years"></button>
    </div>
  </div>
  <div class="year-grid" id="yearGrid"></div>
  <div class="cache-pill year-cache-note" id="yearCachePill">
    <span class="cache-dot" aria-hidden="true"></span>
    <span class="cache-info" id="yearCacheInfo" role="status" aria-live="polite"></span>
    <span class="cache-sep" aria-hidden="true"></span>
    <button type="button" class="cache-refresh" id="yearCacheRefreshBtn" title="Refresh calendar data" aria-label="Refresh calendar data"></button>
  </div>
  <div class="year-legend" id="yearLegend"></div>
  <script>
    window.__CAL_CFG__ = ${buildConfigJson(settings, theme, cacheKey)};
    window.__CAL_MONTH_NAMES__ = ${scriptSafeJson(MONTH_NAMES)};
${COMMON_EMBED_JS}
    var displayYear = new Date().getFullYear();
    var WEEKDAY_LETTERS_MON_FIRST = ["M", "T", "W", "T", "F", "S", "S"];

    function isoDate(year, monthIndex, day) {
      var dateObj = new Date(year, monthIndex, day);
      var pad = function (value) { return String(value).padStart(2, "0"); };
      return dateObj.getFullYear() + "-" + pad(dateObj.getMonth() + 1) + "-" + pad(dateObj.getDate());
    }

    var EMPTY_YEAR_PATCH = { daily: [], weekly: [], monthly: [], maxWordCount: 0 };

    function fetchYearPatch(year) {
      return window.callAmplenotePlugin("draw-year", isoDate(year, 0, 1));
    }

    function indexYearPatch(patch) {
      var dailyByDay = {};
      ((patch && patch.daily) || []).forEach(function (j) { dailyByDay[j.year + "-" + j.month + "-" + j.day] = j; });
      var weeklyByWeek = {};
      ((patch && patch.weekly) || []).forEach(function (j) { weeklyByWeek[j.year + "-" + j.week] = j; });
      var monthlyByMonth = {};
      ((patch && patch.monthly) || []).forEach(function (j) { monthlyByMonth[j.year + "-" + j.month] = j; });
      return {
        dailyByDay: dailyByDay,
        weeklyByWeek: weeklyByWeek,
        monthlyByMonth: monthlyByMonth,
        maxWordCount: (patch && patch.maxWordCount) || 0
      };
    }

    function weekdayLetters() {
      var shift = (CFG.fdow + 6) % 7;
      return WEEKDAY_LETTERS_MON_FIRST.slice(shift).concat(WEEKDAY_LETTERS_MON_FIRST.slice(0, shift));
    }

    function renderLegend() {
      var legend = document.getElementById("yearLegend");
      legend.replaceChildren();
      if (CFG.highlightWeekends) {
        var item = document.createElement("span");
        item.setAttribute("class", "legend-item");
        var swatch = document.createElement("span");
        swatch.setAttribute("class", "legend-weekend");
        swatch.textContent = "Sat/Sun";
        item.append(swatch, document.createTextNode("weekend"));
        legend.append(item);
      }
      if (CFG.showWordCountDots) {
        var labels = ["fewest words", "short", "medium", "longest"];
        for (var b = 1; b <= 4; b++) {
          var dotItem = document.createElement("span");
          dotItem.setAttribute("class", "legend-item");
          var dot = document.createElement("span");
          dot.setAttribute("class", "wc-dot legend-dot wc-b" + b);
          dotItem.append(dot, document.createTextNode(labels[b - 1]));
          legend.append(dotItem);
        }
        var note = document.createElement("span");
        note.textContent = "Dot colour is comparative to the longest fetched jot.";
        legend.append(note);
      }
    }

    function renderYear() {
      ensureCalendarData(displayYear, false)
        .then(function () { return fetchYearPatch(displayYear); })
        .then(function (patch) { buildYearGrid(patch || EMPTY_YEAR_PATCH); })
        .catch(function (error) {
          console.error("Calendar Pro year view failed:", error);
          buildYearGrid(EMPTY_YEAR_PATCH);
        });
    }

    function renderYearAfterNavigate(result) {
      if (result && result.created) {
        syncCacheAfterCreate().then(function () { renderYear(); });
      } else {
        renderYear();
      }
    }

    function makeActivatable(el, tabIndex) {
      el.setAttribute("tabindex", tabIndex === undefined ? "0" : String(tabIndex));
      el.setAttribute("role", "button");
      el.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          el.click();
        }
      });
    }

    function buildYearGrid(patch) {
      var yearIndex = indexYearPatch(patch);
      document.getElementById("yearTitle").textContent = String(displayYear);
      var summaryEl = document.getElementById("yearSummary");
      if (summaryEl) {
        var weeklyCount = ((patch && patch.weekly) || []).filter(function (j) { return Number(j.year) === displayYear; }).length;
        var monthlyCount = ((patch && patch.monthly) || []).filter(function (j) { return Number(j.year) === displayYear; }).length;
        summaryEl.textContent = ((patch && patch.daily) || []).length + " daily \xB7 " + weeklyCount + " weekly \xB7 " + monthlyCount + " monthly notes in " + displayYear;
      }
      document.querySelector(".theme-caption").textContent = "Theme: " + CFG.themeName;
      var grid = document.getElementById("yearGrid");
      grid.replaceChildren();
      var letters = weekdayLetters();
      var today = new Date();
      var dayCells = [];

      for (var m = 0; m < 12; m++) {
        (function (monthIndex) {
          var section = document.createElement("div");
          section.setAttribute("class", "yr-month");
          var head = document.createElement("div");
          head.setAttribute("class", "yr-month-head");
          head.setAttribute("title", "Monthly note: Month of " + MONTH_NAMES[monthIndex] + ", " + displayYear);
          head.setAttribute("aria-label", "Monthly note: Month of " + MONTH_NAMES[monthIndex] + ", " + displayYear);
          head.textContent = MONTH_NAMES[monthIndex] + " " + displayYear;
          var monthJot = yearIndex.monthlyByMonth[displayYear + "-" + MONTH_NAMES[monthIndex]];
          if (monthJot) {
            if (CFG.showTaskIndicators && monthJot.hasTasks && monthJot.hasTasks !== "none") head.append(getTaskDot(monthJot.hasTasks));
            if (CFG.showTaskIndicators) head.setAttribute("title", head.getAttribute("title") + NEWLINE + taskTooltipLine(monthJot.hasTasks, monthJot.openTaskCount, monthJot.totalTaskCount));
          } else {
            head.classList.add("no-jot");
          }
          if (displayYear === today.getFullYear() && monthIndex === today.getMonth()) {
            section.classList.add("current");
            var badge = document.createElement("span");
            badge.setAttribute("class", "month-badge");
            badge.textContent = "NOW";
            head.append(document.createTextNode(" "), badge);
          }
          var ghostIndex = document.createElement("span");
          ghostIndex.setAttribute("class", "month-index");
          ghostIndex.setAttribute("aria-hidden", "true");
          ghostIndex.textContent = String(monthIndex + 1).padStart(2, "0");
          head.append(ghostIndex);
          makeActivatable(head);
          head.addEventListener("click", function () {
            window.callAmplenotePlugin("navigate-month", isoDate(displayYear, monthIndex, 1), false)
              .then(function (result) { renderYearAfterNavigate(result); });
          });
          section.append(head);

          var headRow = document.createElement("div");
          headRow.setAttribute("class", "yr-row");
          headRow.append(document.createElement("div"));
          letters.forEach(function (letter) {
            var cell = document.createElement("div");
            cell.setAttribute("class", "yr-dow");
            cell.textContent = letter;
            headRow.append(cell);
          });
          section.append(headRow);

          var firstOfMonth = new Date(displayYear, monthIndex, 1);
          var offset = (firstOfMonth.getDay() - CFG.fdowJs + 7) % 7;
          var daysInMonth = new Date(displayYear, monthIndex + 1, 0).getDate();
          var rowCount = Math.ceil((offset + daysInMonth) / 7);

          for (var r = 0; r < rowCount; r++) {
            var row = document.createElement("div");
            row.setAttribute("class", "yr-row");
            var rowFirstDate = new Date(displayYear, monthIndex, 1 - offset + r * 7);
            var weekInfo = getWeekInfo(rowFirstDate);
            var weekNumber = weekInfo.week;
            var weekYear = weekInfo.weekYear;
            var weekCell = document.createElement("div");
            weekCell.setAttribute("class", "yr-week");
            weekCell.setAttribute("title", "Weekly note: Week " + weekNumber + " of " + weekYear);
            weekCell.setAttribute("aria-label", "Weekly note: Week " + weekNumber + " of " + weekYear);
            weekCell.textContent = "W" + weekNumber;
            var weekJot = yearIndex.weeklyByWeek[weekYear + "-" + weekNumber];
            if (weekJot) {
              if (CFG.showTaskIndicators && weekJot.hasTasks && weekJot.hasTasks !== "none") weekCell.append(getTaskDot(weekJot.hasTasks));
              if (CFG.showTaskIndicators) weekCell.setAttribute("title", weekCell.getAttribute("title") + NEWLINE + taskTooltipLine(weekJot.hasTasks, weekJot.openTaskCount, weekJot.totalTaskCount));
            } else {
              weekCell.classList.add("no-jot");
            }
            (function (rowDate, wn) {
              makeActivatable(weekCell);
              weekCell.addEventListener("click", function () {
                window.callAmplenotePlugin(
                  "navigate-week",
                  isoDate(rowDate.getFullYear(), rowDate.getMonth(), rowDate.getDate()),
                  false,
                  String(wn)
                ).then(function (result) { renderYearAfterNavigate(result); });
              });
            })(rowFirstDate, weekNumber);
            row.append(weekCell);

            for (var c = 0; c < 7; c++) {
              var dayNumber = r * 7 + c - offset + 1;
              var dayCell = document.createElement("div");
              if (dayNumber < 1 || dayNumber > daysInMonth) {
                dayCell.setAttribute("class", "yr-day yr-blank");
                row.append(dayCell);
                continue;
              }
              var cellDate = new Date(displayYear, monthIndex, dayNumber);
              dayCell.setAttribute("class", "yr-day");
              dayCell.setAttribute("title", MONTH_NAMES[monthIndex] + " " + dayNumber + ", " + displayYear);
              dayCell.setAttribute("aria-label", MONTH_NAMES[monthIndex] + " " + dayNumber + ", " + displayYear);
              dayCell.append(document.createTextNode(String(dayNumber)));
              if (cellDate.getFullYear() === today.getFullYear() && cellDate.getMonth() === today.getMonth() && cellDate.getDate() === today.getDate()) {
                dayCell.classList.add("today");
              }
              var dayJot = yearIndex.dailyByDay[displayYear + "-" + MONTH_NAMES[monthIndex] + "-" + dayNumber];
              decorateDay(dayCell, cellDate, [
                Boolean(dayJot),
                dayJot && dayJot.hasTasks,
                dayJot ? (dayJot.wordCount || 0) : 0,
                yearIndex.maxWordCount,
                dayJot ? (dayJot.openTaskCount || 0) : 0,
                dayJot ? (dayJot.totalTaskCount || 0) : 0
              ]);
              (function (cell, dn) {
                makeActivatable(cell, "-1");
                dayCells.push(cell);
                cell.addEventListener("click", function () {
                  var dateStr = MONTH_NAMES[monthIndex] + " " + dn + ", " + displayYear;
                  window.callAmplenotePlugin("navigate", isoDate(displayYear, monthIndex, dn), false, dateStr)
                    .then(function (result) { renderYearAfterNavigate(result); });
                });
              })(dayCell, dayNumber);
              row.append(dayCell);
            }
            section.append(row);
          }
          grid.append(section);
        })(m);
      }

      /* Roving tabindex for day cells: only one day is in the tab order, and
         arrow keys move focus between days (avoids ~365 tab stops). */
      if (dayCells.length) {
        var startCell = dayCells.filter(function (cell) {
          return cell.classList.contains("today");
        })[0] || dayCells[0];
        startCell.setAttribute("tabindex", "0");
        grid.onkeydown = function (event) {
          var index = dayCells.indexOf(event.target);
          if (index < 0) return;
          var delta = event.key === "ArrowRight" ? 1
            : event.key === "ArrowLeft" ? -1
              : event.key === "ArrowDown" ? 7
                : event.key === "ArrowUp" ? -7
                  : 0;
          if (!delta) return;
          var next = dayCells[index + delta];
          if (!next) return;
          event.preventDefault();
          event.target.setAttribute("tabindex", "-1");
          next.setAttribute("tabindex", "0");
          next.focus();
        };
      }
      renderLegend();
    }

    function refreshAndRender() {
      runCalendarRefresh(displayYear, function () { renderYear(); });
    }

    var yearWindowStart = null;

    function renderYearChips() {
      var chips = document.getElementById("yearChips");
      chips.replaceChildren();
      var todayYear = new Date().getFullYear();
      for (var y = yearWindowStart; y < yearWindowStart + 12; y++) {
        (function (yearVal) {
          var chip = document.createElement("button");
          chip.setAttribute("type", "button");
          chip.setAttribute("class", "year-chip" + (yearVal === displayYear ? " is-selected" : "") + (yearVal === todayYear ? " is-today" : ""));
          chip.textContent = String(yearVal);
          if (yearVal === displayYear) chip.setAttribute("aria-current", "true");
          chip.addEventListener("click", function () {
            displayYear = yearVal;
            closeYearPicker();
            renderYear();
          });
          chips.append(chip);
        })(y);
      }
    }

    function openYearPicker() {
      if (yearWindowStart === null || displayYear < yearWindowStart || displayYear >= yearWindowStart + 12) {
        yearWindowStart = displayYear - 1;
      }
      renderYearChips();
      document.getElementById("yearPicker").hidden = false;
      document.getElementById("yearTitleBtn").setAttribute("aria-expanded", "true");
      // Move focus into the panel so Escape works immediately.
      var selectedChip = document.querySelector(".year-chip.is-selected") || document.querySelector(".year-chip");
      if (selectedChip) selectedChip.focus();
    }

    function closeYearPicker() {
      var picker = document.getElementById("yearPicker");
      var hadFocus = picker.contains(document.activeElement);
      picker.hidden = true;
      document.getElementById("yearTitleBtn").setAttribute("aria-expanded", "false");
      if (hadFocus) document.getElementById("yearTitleBtn").focus();
    }

    document.getElementById("prevYearBtn").append(getMaterialIcon("chevron_left"), document.createTextNode("Prev"));
    document.getElementById("nextYearBtn").append(document.createTextNode("Next"), getMaterialIcon("chevron_right"));
    document.getElementById("refreshBtn").append(getMaterialIcon("refresh"));
    document.getElementById("yearCacheRefreshBtn").append(getMaterialIcon("refresh"), document.createTextNode("Refresh"));
    document.getElementById("themeBtn").append(getMaterialIcon("palette"));
    document.getElementById("settingsBtn").append(getMaterialIcon("settings"));
    document.getElementById("yearTitleChevron").append(getMaterialIcon("expand_more"));
    document.getElementById("yearWindowPrev").append(getMaterialIcon("chevron_left"));
    document.getElementById("yearWindowNext").append(getMaterialIcon("chevron_right"));
    document.getElementById("prevYearBtn").addEventListener("click", function () { displayYear -= 1; renderYear(); });
    document.getElementById("nextYearBtn").addEventListener("click", function () { displayYear += 1; renderYear(); });
    document.getElementById("todayBtn").addEventListener("click", function () { displayYear = new Date().getFullYear(); renderYear(); });
    document.getElementById("refreshBtn").addEventListener("click", refreshAndRender);
    document.getElementById("yearCacheRefreshBtn").addEventListener("click", refreshAndRender);
    document.getElementById("themeBtn").addEventListener("click", function () { cycleTheme(); });
    document.getElementById("settingsBtn").addEventListener("click", function () {
      window.callAmplenotePlugin("settings").then(function (result) {
        if (!result || result.status === "canceled") return;
        applySettings(result.settings);
        renderYear();
      });
    });
    document.getElementById("yearTitleBtn").addEventListener("click", function () {
      if (document.getElementById("yearPicker").hidden) openYearPicker();
      else closeYearPicker();
    });
    document.getElementById("yearWindowPrev").addEventListener("click", function () {
      yearWindowStart -= 12;
      renderYearChips();
    });
    document.getElementById("yearWindowNext").addEventListener("click", function () {
      yearWindowStart += 12;
      renderYearChips();
    });
    document.getElementById("yearPicker").addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeYearPicker();
        document.getElementById("yearTitleBtn").focus();
      }
    });

    initCacheNote();
    _loadIconsAndRender();
    function _loadIconsAndRender() {
      var link = document.createElement("link");
      link.setAttribute("rel", "stylesheet");
      link.setAttribute("href", "${MATERIAL_ICONS_URL}");
      document.head.prepend(link);
      renderYear();
    }
  </script>
</body>
</html>`;
}

// anp-10-calendar-pro/lib/features/embedHandlers.js
async function openPeekViewer(app) {
  try {
    await app.openSidebarEmbed(1, "peek");
  } catch (error) {
    console.error("Calendar Pro: could not open the Peek Viewer:", error);
    await alertSafely(
      app,
      `Calendar Pro: could not open the Peek Viewer (${error?.message || error})`
    );
  }
}
async function openFullYearViewer(app) {
  try {
    await app.openEmbed("year");
    const pluginUUID = app.context?.pluginUUID;
    if (pluginUUID) {
      try {
        await app.navigate(
          `https://www.amplenote.com/notes/plugins/${pluginUUID}`
        );
      } catch (navError) {
        console.warn(
          "Calendar Pro: navigation to the full-screen viewer failed:",
          navError
        );
      }
    } else {
      console.warn(
        "Calendar Pro: pluginUUID unavailable; openEmbed section was added to the sidebar only."
      );
    }
  } catch (error) {
    console.error(
      "Calendar Pro: could not open the full-screen viewer:",
      error
    );
    await alertSafely(
      app,
      `Calendar Pro: could not open the full-screen viewer (${error?.message || error})`
    );
  }
}
function normalizeViewMode(app, args) {
  const [first] = args;
  if (first === "year" || first?.view === "year" || first?.mode === "year")
    return "year";
  if (first === "peek" || first?.view === "peek" || first?.mode === "peek")
    return "peek";
  if (app?.context?.renderEmbedTarget === "section") return "year";
  return "peek";
}
function renderCalendarEmbed(app, ...args) {
  const settings = loadSettings(app);
  const theme = getTheme(settings.themeIndex);
  const pluginUUID = app?.context?.pluginUUID;
  const cacheKey = pluginUUID ? `calendarPro.cache.v2:${pluginUUID}` : "calendarPro.cache.v2";
  return normalizeViewMode(app, args) === "year" ? buildYearHtml({ settings, theme, cacheKey }) : buildPeekHtml({ settings, theme, cacheKey });
}
function normalizeEmbedDate(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== "string") return null;
  const text = value.trim();
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const parsed = new Date(year, month - 1, day);
    if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) {
      return null;
    }
    return parsed;
  }
  return null;
}
async function openJot(app, settings, { existingUuid, noteName, makeJot, addJot }) {
  const result = await openOrCreateNote(app, {
    existingUuid,
    noteName,
    tags: settings.tags
  });
  if (result.created) addJot(makeJot(result.uuid));
  return result;
}
async function navigateDaily(app, settings, date) {
  return openJot(app, settings, {
    existingUuid: getCachedDailyJot(date)?.uuid,
    noteName: formatDailyNoteName(date),
    makeJot: (uuid) => ({
      day: date.getDate(),
      month: MONTH_NAMES[date.getMonth()],
      year: date.getFullYear(),
      uuid,
      hasTasks: HAS_TASKS.NONE,
      openTaskCount: 0,
      totalTaskCount: 0,
      wordCount: 0,
      type: JOT_TYPES.DAY
    }),
    addJot: addDailyJot
  });
}
async function navigateWeekly(app, settings, date) {
  const { week, weekYear } = getWeekInfo(date, settings.fdow);
  return openJot(app, settings, {
    existingUuid: getCachedWeeklyJot(week, weekYear)?.uuid,
    noteName: formatWeeklyNoteName(week, weekYear),
    makeJot: (uuid) => ({
      week: String(week),
      year: weekYear,
      uuid,
      hasTasks: HAS_TASKS.NONE,
      openTaskCount: 0,
      totalTaskCount: 0,
      type: JOT_TYPES.WEEK
    }),
    addJot: addWeeklyJot
  });
}
async function navigateMonthly(app, settings, date) {
  return openJot(app, settings, {
    existingUuid: getCachedMonthlyJot(date)?.uuid,
    noteName: formatMonthlyNoteName(date),
    makeJot: (uuid) => ({
      month: MONTH_NAMES[date.getMonth()],
      year: date.getFullYear(),
      uuid,
      hasTasks: HAS_TASKS.NONE,
      openTaskCount: 0,
      totalTaskCount: 0,
      type: JOT_TYPES.MONTH
    }),
    addJot: addMonthlyJot
  });
}
function fetchCounts(settings) {
  return {
    jotsCount: calendarState.jots.length,
    weekJotsCount: calendarState.weekJots.length,
    monthJotsCount: calendarState.monthJots.length,
    maxWordCount: calendarState.maxWordCount || 0,
    refreshedAt: calendarState.lastRefreshedAt,
    signature: calendarState.cacheSignature || (settings ? getEmbedCacheSignature(settings) : ""),
    year: calendarState.fetchedYear
  };
}
function buildCacheSnapshot() {
  return {
    jots: calendarState.jots,
    weekJots: calendarState.weekJots,
    monthJots: calendarState.monthJots,
    maxWordCount: calendarState.maxWordCount || 0,
    refreshedAt: calendarState.lastRefreshedAt,
    signature: calendarState.cacheSignature,
    year: calendarState.fetchedYear
  };
}
function sanitizeJotArray(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item) => item && typeof item === "object" && typeof item.uuid === "string" && item.uuid.length > 0 && !item.uuid.startsWith("local-")
  );
}
function seedCacheFromPayload(app, payload) {
  const settings = loadSettings(app);
  if (!payload || !Array.isArray(payload.jots)) {
    return { ...fetchCounts(settings), applied: false };
  }
  const signature = typeof payload.signature === "string" ? payload.signature : "";
  const expectedSignature = getEmbedCacheSignature(settings);
  if (signature !== expectedSignature) {
    console.warn(
      "Calendar Pro: ignored a seed-cache payload with a stale settings signature."
    );
    return {
      ...fetchCounts(settings),
      applied: false,
      rejected: true,
      signature: expectedSignature
    };
  }
  const jots = sanitizeJotArray(payload.jots);
  const weekJots = sanitizeJotArray(payload.weekJots);
  const monthJots = sanitizeJotArray(payload.monthJots);
  const year = payload.year === null || payload.year === void 0 || Number.isNaN(Number(payload.year)) ? null : Number(payload.year);
  const alreadySeeded = calendarState.cacheSignature === signature && calendarState.fetchedYear === year && calendarState.lastRefreshedAt === (payload.refreshedAt ?? null) && calendarState.jots.length === jots.length && calendarState.jots.length > 0;
  if (alreadySeeded) return { ...fetchCounts(settings), applied: false };
  setFetchedJots(
    { jots, weekJots, monthJots },
    { refreshedAt: payload.refreshedAt ?? null, signature, year }
  );
  return { ...fetchCounts(settings), applied: true };
}
function buildYearPatch(year) {
  const targetYear = Number(year);
  const dailyOfYear = (jot) => Number(jot.year) === targetYear;
  const weeklyNearYear = (jot) => {
    const jotYear = Number(jot.year);
    return jotYear === targetYear - 1 || jotYear === targetYear || jotYear === targetYear + 1;
  };
  return {
    year: targetYear,
    maxWordCount: calendarState.maxWordCount || 0,
    daily: calendarState.jots.filter(dailyOfYear).map((jot) => ({
      day: Number(jot.day),
      month: jot.month,
      year: Number(jot.year),
      hasTasks: jot.hasTasks,
      openTaskCount: jot.openTaskCount || 0,
      totalTaskCount: jot.totalTaskCount || 0,
      wordCount: jot.wordCount || 0
    })),
    weekly: calendarState.weekJots.filter(weeklyNearYear).map((jot) => ({
      week: String(jot.week),
      year: Number(jot.year),
      hasTasks: jot.hasTasks,
      openTaskCount: jot.openTaskCount || 0,
      totalTaskCount: jot.totalTaskCount || 0
    })),
    monthly: calendarState.monthJots.filter(dailyOfYear).map((jot) => ({
      month: jot.month,
      year: Number(jot.year),
      hasTasks: jot.hasTasks,
      openTaskCount: jot.openTaskCount || 0,
      totalTaskCount: jot.totalTaskCount || 0
    }))
  };
}
function embedCallFallback(callType, settings, date) {
  switch (callType) {
    case "fetch":
      return fetchCounts(settings);
    case "seed-cache":
      return {
        ...fetchCounts(settings),
        applied: false,
        rejected: true,
        signature: settings ? getEmbedCacheSignature(settings) : ""
      };
    case "cache-snapshot":
      return buildCacheSnapshot();
    case "refresh":
      return [settings?.tagsString ?? "", calendarState.jots.length];
    case "draw":
      return [false, void 0, 0, calendarState.maxWordCount || 0, 0, 0];
    case "draw-week":
    case "draw-month":
      return [false, void 0, 0, 0];
    case "draw-year":
      return buildYearPatch(
        date ? date.getFullYear() : (/* @__PURE__ */ new Date()).getFullYear()
      );
    case "navigate":
    case "navigate-week":
    case "navigate-month":
      return { created: false, cancelled: true };
    default:
      return null;
  }
}
async function handleEmbedCall(app, callType, dateArg, _modifierIgnored, _weekNumberIgnored) {
  const settings = loadSettings(app);
  const date = normalizeEmbedDate(dateArg);
  try {
    switch (callType) {
      case "settings":
        return await promptSettings(app);
      case "cycle-theme": {
        const { index, theme } = nextTheme(settings.themeIndex);
        await saveSettings(app, { themeIndex: index });
        return {
          index,
          name: theme.name,
          mode: theme.mode,
          vars: theme.vars
        };
      }
      case "fetch": {
        if (!date) return fetchCounts(settings);
        const fetched = await fetchEmbedJots(
          app,
          settings,
          date.getFullYear()
        );
        return {
          jotsCount: fetched.jots.length,
          weekJotsCount: fetched.weekJots.length,
          monthJotsCount: fetched.monthJots.length,
          maxWordCount: fetched.maxWordCount,
          refreshedAt: fetched.refreshedAt,
          signature: fetched.signature,
          year: fetched.year
        };
      }
      case "seed-cache":
        return seedCacheFromPayload(app, dateArg);
      case "cache-snapshot":
        return buildCacheSnapshot();
      case "refresh":
        return [settings.tagsString, calendarState.jots.length];
      case "draw": {
        if (!date) return embedCallFallback("draw", settings);
        const jot = getCachedDailyJot(date);
        return [
          Boolean(jot),
          jot?.hasTasks,
          jot?.wordCount || 0,
          calendarState.maxWordCount || 0,
          jot?.openTaskCount || 0,
          jot?.totalTaskCount || 0
        ];
      }
      case "draw-year":
        return buildYearPatch(
          date ? date.getFullYear() : (/* @__PURE__ */ new Date()).getFullYear()
        );
      case "navigate":
        return date ? await navigateDaily(app, settings, date) : { created: false, cancelled: true };
      case "draw-week": {
        if (!date) return [false, void 0, 0, 0];
        const { week, weekYear } = getWeekInfo(date, settings.fdow);
        const weekJot = getCachedWeeklyJot(week, weekYear);
        return [
          Boolean(weekJot),
          weekJot?.hasTasks,
          weekJot?.openTaskCount || 0,
          weekJot?.totalTaskCount || 0
        ];
      }
      case "navigate-week":
        return date ? await navigateWeekly(app, settings, date) : { created: false, cancelled: true };
      case "draw-month": {
        if (!date) return [false, void 0];
        const monthJot = getCachedMonthlyJot(date);
        return [
          Boolean(monthJot),
          monthJot?.hasTasks,
          monthJot?.openTaskCount || 0,
          monthJot?.totalTaskCount || 0
        ];
      }
      case "navigate-month":
        return date ? await navigateMonthly(app, settings, date) : { created: false, cancelled: true };
      default:
        console.log("Warning! Wrong call type provided!");
        return null;
    }
  } catch (error) {
    console.error(`Calendar Pro embed call "${callType}" failed:`, error);
    return embedCallFallback(callType, settings, date);
  }
}

// anp-10-calendar-pro/lib/features/markdownNotes.js
var CALENDAR_CHOICE_OPTIONS = [
  { label: "Current Month", value: "month" },
  { label: "Current Quarter (last 3 months)", value: "quarter" },
  { label: "Current Year", value: "year" },
  { label: "Settings", value: "settings" }
];
var KIND_BY_CHOICE = {
  month: "monthly",
  monthly: "monthly",
  quarter: "quarterly",
  quarterly: "quarterly",
  year: "yearly",
  yearly: "yearly"
};
var REPORT_KINDS = {
  monthly: {
    color: "#3CC07D",
    cycleColor: "27",
    kindLabel: "Monthly",
    months: (now) => [
      { month: now.getMonth() + 1, year: now.getFullYear() }
    ]
  },
  quarterly: {
    color: "#F3DE6C",
    cycleColor: "36",
    kindLabel: "Quarterly",
    months: (now) => getLastThreeMonths(now)
  },
  yearly: {
    color: "#F8914D",
    cycleColor: "24",
    kindLabel: "Yearly",
    months: (now) => Array.from({ length: 12 }, (_unused, i) => ({
      month: i + 1,
      year: now.getFullYear()
    }))
  }
};
async function buildCalendarSection(app, settings, month, year, style, providedJots) {
  const monthYear = formatMonthYear(month, year);
  const dailyJots = providedJots ?? (style.withLinks === false ? /* @__PURE__ */ new Map() : await fetchDailyJotsForMonth(app, monthYear, settings.tags));
  const headerName = `Calendar (${MONTH_NAMES[month - 1]}-${year}):`;
  const table = createMonthlyCalendarMarkdown(dailyJots, monthYear, {
    fdow: settings.fdow,
    weekStartsOnMonday: settings.fdow === 1
  });
  return `
> <mark style="color:${style.color};">**${headerName} ${style.kindLabel}**<!-- {"cycleColor":"${style.cycleColor}"} --></mark>
> **Generated on:** ${style.timestamp ?? formatGeneratedTimestamp()}


${table}


`;
}
async function openCalendarReport(app, kind, settings) {
  const now = /* @__PURE__ */ new Date();
  const timestamp = formatGeneratedTimestamp(now);
  const { months, ...style } = REPORT_KINDS[kind];
  const monthList = months(now);
  const monthYears = monthList.map(
    ({ month, year }) => formatMonthYear(month, year)
  );
  const jotMaps = await fetchDailyJotMapsForMonths(
    app,
    settings.tags,
    monthYears
  );
  const sections = await Promise.all(
    monthList.map(
      ({ month, year }) => buildCalendarSection(
        app,
        settings,
        month,
        year,
        { ...style, timestamp },
        jotMaps.get(formatMonthYear(month, year))
      )
    )
  );
  const finalContent = sections.join("");
  let noteUUID = await getOrCreateReportNote(app, kind);
  try {
    await app.replaceNoteContent({ uuid: noteUUID }, finalContent);
  } catch (error) {
    console.warn(
      `Calendar Pro: could not replace the ${kind} report note; resolving it by name and retrying.`,
      error
    );
    await clearReportNoteUUID(app, kind);
    noteUUID = await getOrCreateReportNote(app, kind);
    await app.replaceNoteContent({ uuid: noteUUID }, finalContent);
  }
  await app.navigate(`https://www.amplenote.com/notes/${noteUUID}`);
  return noteUUID;
}
async function openMarkdownCalendar(app) {
  try {
    let currentSettings = loadSettings(app);
    for (; ; ) {
      const result = await app.prompt(
        "Open a Calendar Pro note (or change Settings)",
        {
          inputs: [
            {
              label: "Calendar note",
              type: "select",
              value: "month",
              options: CALENDAR_CHOICE_OPTIONS
            }
          ]
        }
      );
      if (!result) return void 0;
      const choice = Array.isArray(result) ? result[0] : result;
      if (choice === "settings") {
        const settingsResult = await promptSettings(app);
        if (settingsResult?.settings) {
          currentSettings = settingsResult.settings;
        }
        continue;
      }
      const kind = KIND_BY_CHOICE[choice];
      if (!kind) return void 0;
      return await openCalendarReport(app, kind, currentSettings);
    }
  } catch (error) {
    console.error("Calendar Pro failed:", error);
    await alertSafely(
      app,
      `Calendar Pro failed: ${error?.message || error}`
    );
    return void 0;
  }
}
async function insertMonthlyCalendar(app) {
  try {
    const now = /* @__PURE__ */ new Date();
    const result = await app.prompt(
      "Insert a monthly calendar (tags and week start come from Calendar Pro Settings)",
      {
        inputs: [
          {
            label: "Month",
            type: "select",
            value: String(now.getMonth() + 1),
            options: MONTH_SELECT_OPTIONS
          },
          {
            label: "Year",
            type: "select",
            value: String(now.getFullYear()),
            options: yearSelectOptions(now)
          },
          {
            label: "Insert calendar without links (Unchecked - Link to Daily Jot)",
            type: "checkbox"
          }
        ]
      }
    );
    if (!result) return "";
    const [monthNum, yearNum, withoutLinks] = result;
    const month = Number.parseInt(monthNum, 10) || now.getMonth() + 1;
    const year = Number.parseInt(yearNum, 10) || now.getFullYear();
    const settings = loadSettings(app);
    const finalContent = await buildCalendarSection(
      app,
      settings,
      month,
      year,
      {
        color: "#CE60D7",
        cycleColor: "31",
        kindLabel: "Monthly",
        withLinks: !withoutLinks
      }
    );
    await app.context.replaceSelection(finalContent);
    return "";
  } catch (error) {
    console.error("Calendar Pro insert failed:", error);
    await alertSafely(
      app,
      `Calendar Pro insert failed: ${error?.message || error}`
    );
    return "";
  }
}

// anp-10-calendar-pro/calendar-pro.js
var calendar_pro_default = {
  appOption: {
    "Single Month (Peek Viewer)": openPeekViewer,
    "Full Year (Full-Screen Viewer)": openFullYearViewer,
    "Month / Quarter / Year Notes": openMarkdownCalendar
  },
  insertText: {
    Monthly: insertMonthlyCalendar
  },
  /**
   * Builds the peek or full-year embed HTML document.
   * @param {object} app - Amplenote app handle.
   * @param {...*} args - Host render args (view target / seed data).
   * @returns {string} Complete HTML document for the embed iframe.
   */
  renderEmbed: (app, ...args) => renderCalendarEmbed(app, ...args),
  /**
   * Handles embed -> host calls (fetch, draw, navigate, seed-cache, ...).
   * @param {object} app - Amplenote app handle.
   * @param {...*} args - Call type plus embed-supplied arguments.
   * @returns {Promise<*>} JSON-serializable result for the embed.
   */
  onEmbedCall: (app, ...args) => handleEmbedCall(app, ...args),
  /**
   * Validates the single stored settings value before the host saves it.
   * @param {object} app - Amplenote app handle.
   * @param {object} settings - Candidate settings map (host-supplied).
   * @returns {string[]|null} Error verdicts, or null when valid (host falsy contract).
   */
  validateSettings: (app, settings) => validateStoredSettingsValue(settings?.[SETTING_KEYS.ALL])
};


return calendar_pro_default;
})()