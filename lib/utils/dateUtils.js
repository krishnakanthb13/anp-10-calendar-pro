/**
 * Pure date / note-name helpers for Calendar Pro (no `app.*` calls).
 * Ported from calendar-pro-old.js (jot parsing, week/month note matching)
 * and calendar-pro.js (month-year parsing, week numbers).
 */

export const MONTH_NAMES = [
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
    "December",
];

export const JOT_TYPES = { MONTH: "monthly", WEEK: "weekly", DAY: "daily" };
export const HAS_TASKS = { NONE: "none", SOME: "some", DONE: "done" };

/**
 * Normalizes a matched month token ("Feb", "February", "Sept") to the full name.
 *
 * @param {string} token - Month token from a note name.
 * @returns {string} Full month name, or the raw token when unrecognized.
 */
export function normalizeMonthName(token) {
    const raw = String(token ?? "").trim();
    const clean = raw.replace(/\.$/, "").toLowerCase();
    if (!clean) return "";
    const match = MONTH_NAMES.find(
        (name) =>
            name.toLowerCase() === clean ||
            name.slice(0, 3).toLowerCase() === clean ||
            (clean === "sept" && name === "September"),
    );
    return match ?? raw;
}

/**
 * Strips an ordinal suffix ("3rd" → "3").
 *
 * @param {string} value - Day string possibly carrying st/nd/rd/th.
 * @returns {string}
 */
export function removeOrdinalSuffix(value) {
    return String(value).replace(/(st|nd|rd|th)\b/g, "");
}

/**
 * Month-name alternation shared by every note-name regex. "Sept" is accepted
 * in addition to "Sep"/"September", and all tokens are matched with
 * word/sentence boundaries by the regexes that use them.
 */
const MONTH_TOKEN =
    "Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?";

// Daily jot names must be a *complete* date, matching the names this plugin
// creates ("February 3, 2026"). Requiring the whole name avoids false
// positives such as "Marketing plan 3 2026" or "Marathon 4 2026" and rejects
// multi-date titles.
const MONTH_DAY_YEAR_REGEX = new RegExp(
    `^(?<month>${MONTH_TOKEN})\\s+(?<day>\\d{1,2})(?:st|nd|rd|th)?\\s*,?\\s*(?<year>\\d{4})$`,
    "i",
);
const DAY_MONTH_YEAR_REGEX = new RegExp(
    `^(?<day>\\d{1,2})(?:st|nd|rd|th)?\\s+(?<month>${MONTH_TOKEN})\\s*,?\\s*(?<year>\\d{4})$`,
    "i",
);
const WEEK_NOTE_REGEX = /^Week (?<week>\b[1-9]\d?) of (?<year>\b\d{4}\b)/gm;
const MONTH_NOTE_REGEX = new RegExp(
    `^Month of (?<month>${MONTH_TOKEN}), (?<year>\\b\\d{4}\\b)`,
    "gm",
);

/**
 * Extracts { day, month, year, uuid, type:"daily" } entries from note handles
 * whose names are exactly a date (month/day/year or day/month/year).
 *
 * @param {Array<{uuid:string, name:string}>} notes
 * @returns {Array<object>}
 */
export function getNotesWithDates(notes = []) {
    const datedNotes = [];
    for (const currentNote of notes) {
        const name = String(currentNote.name ?? "").trim();
        const match =
            name.match(MONTH_DAY_YEAR_REGEX) ??
            name.match(DAY_MONTH_YEAR_REGEX);
        const groups = match?.groups;
        if (!groups?.day || !groups?.month || !groups?.year) continue;
        const month = normalizeMonthName(groups.month);
        if (!MONTH_NAMES.includes(month)) continue;
        datedNotes.push({
            uuid: currentNote.uuid,
            day: removeOrdinalSuffix(groups.day),
            month,
            year: groups.year,
            type: JOT_TYPES.DAY,
        });
    }
    return datedNotes;
}

/**
 * Extracts { week, year, uuid, type:"weekly" } entries from "Week N of YYYY" notes.
 *
 * @param {Array<{uuid:string, name:string}>} notes
 * @returns {Array<object>}
 */
export function getNotesWithWeeks(notes = []) {
    const datedNotes = [];
    for (const currentNote of notes) {
        const datedNote = { uuid: currentNote.uuid, type: JOT_TYPES.WEEK };
        [...String(currentNote.name ?? "").matchAll(WEEK_NOTE_REGEX)].forEach(
            ({ groups }) => {
                if (groups.week) datedNote.week = groups.week;
                if (groups.year) datedNote.year = groups.year;
            },
        );
        if (datedNote.week && datedNote.year) datedNotes.push(datedNote);
    }
    return datedNotes;
}

/**
 * Extracts { month, year, uuid, type:"monthly" } entries from "Month of Month, YYYY" notes.
 *
 * @param {Array<{uuid:string, name:string}>} notes
 * @returns {Array<object>}
 */
export function getNotesWithMonths(notes = []) {
    const datedNotes = [];
    for (const currentNote of notes) {
        const datedNote = { uuid: currentNote.uuid, type: JOT_TYPES.MONTH };
        [...String(currentNote.name ?? "").matchAll(MONTH_NOTE_REGEX)].forEach(
            ({ groups }) => {
                if (groups.month) datedNote.month = groups.month;
                if (groups.year) datedNote.year = groups.year;
            },
        );
        if (datedNote.month && datedNote.year) {
            datedNote.month = normalizeMonthName(datedNote.month);
            datedNotes.push(datedNote);
        }
    }
    return datedNotes;
}

/**
 * Daily jot note name, matching Flatpickr's "F J, Y" (e.g. "February 3, 2026").
 *
 * @param {Date} date
 * @returns {string}
 */
export function formatDailyNoteName(date) {
    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/**
 * Weekly jot note name (e.g. "Week 12 of 2026").
 *
 * @param {number|string} weekNumber
 * @param {number} year
 * @returns {string}
 */
export function formatWeeklyNoteName(weekNumber, year) {
    return `Week ${weekNumber} of ${year}`;
}

/**
 * Monthly jot note name (e.g. "Month of February, 2026").
 *
 * @param {Date} date - Any date inside the target month.
 * @returns {string}
 */
export function formatMonthlyNoteName(date) {
    return `Month of ${MONTH_NAMES[date.getMonth()]}, ${date.getFullYear()}`;
}

const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

/**
 * Week number + week-year for a date, honoring any first-day-of-week.
 *
 * Week 1 is the week containing January 4 (equivalently the first "pivot"
 * day — week start + 3 — of the year). The week-year is the calendar year of
 * that pivot day, which is why the week containing Dec 29 2025 is
 * "Week 1 of 2026" for a Monday start. This generalizes the ISO-8601 rule to
 * any start day and never recurses.
 *
 * @param {Date} date
 * @param {number} fdow - 1 = Monday … 7 = Sunday.
 * @returns {{ week: number, weekYear: number }}
 */
export function getWeekInfo(date, fdow = 1) {
    const startDow = ((Number(fdow) % 7) + 7) % 7; // 1..7 -> 1..6,0
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const offset = (start.getDay() - startDow + 7) % 7;
    start.setDate(start.getDate() - offset);

    const pivot = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + 3,
    );
    const weekYear = pivot.getFullYear();

    const jan4 = new Date(weekYear, 0, 4);
    const jan4Offset = (jan4.getDay() - startDow + 7) % 7;
    const week1Start = new Date(weekYear, 0, 4 - jan4Offset);

    const week = Math.round((start - week1Start) / MS_PER_WEEK) + 1;
    return { week, weekYear };
}

/**
 * Week number for a date. Monday-start uses ISO-8601 (verified against a
 * reference implementation); Sunday-start uses the same generic rule.
 *
 * @param {Date} date
 * @param {boolean} weekStartsOnMonday
 * @returns {number} Week number (1–53).
 */
export function getWeekNumber(date, weekStartsOnMonday) {
    return getWeekInfo(date, weekStartsOnMonday ? 1 : 7).week;
}

/**
 * Week number honoring a general first-day-of-week (1 = Monday … 7 = Sunday).
 *
 * @param {Date} date
 * @param {number} fdow - 1..7
 * @returns {number}
 */
export function getWeekNumberForFdow(date, fdow) {
    return getWeekInfo(date, fdow).week;
}

/**
 * Week-year honoring a general first-day-of-week (the year containing the
 * week's pivot day). Used to pair weekly notes with the correct year.
 *
 * @param {Date} date
 * @param {number} fdow - 1..7
 * @returns {number}
 */
export function getWeekYearForFdow(date, fdow) {
    return getWeekInfo(date, fdow).weekYear;
}

/**
 * Parses a "Month-Year" string ("3-2026") into [monthName, year].
 * Invalid input yields `[undefined, NaN]` so callers can guard.
 *
 * @param {string} monthYear
 * @returns {[string|undefined, number]}
 */
export function parseMonthYear(monthYear) {
    const [month, year] = String(monthYear).split("-").map(Number);
    const monthIndex = Number.isInteger(month) ? month - 1 : -1;
    return [MONTH_NAMES[monthIndex], Number.isInteger(year) ? year : NaN];
}

/**
 * Formats a (month 1–12, year) pair as "M-YYYY".
 *
 * @param {number} month
 * @param {number} year
 * @returns {string}
 */
export function formatMonthYear(month, year) {
    return `${month}-${year}`;
}

/**
 * The last three months including the current month, newest first
 * (calendar-pro.js "Quarterly" semantics), as { month, year } objects.
 *
 * @param {Date} [now=new Date()]
 * @returns {Array<{month:number, year:number}>}
 */
export function getLastThreeMonths(now = new Date()) {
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

/**
 * Deterministic "YYMMDD_HHMMSS" stamp (calendar-pro.js generated-on header).
 * Uses local date parts instead of locale-dependent string reversal.
 *
 * @param {Date} [now=new Date()]
 * @returns {string}
 */
export function formatGeneratedTimestamp(now = new Date()) {
    /**
     * @param {number} value - Number to zero-pad.
     * @returns {string} Two-digit string.
     */
    const pad = (value) => String(value).padStart(2, "0");
    const yy = String(now.getFullYear()).slice(-2);
    return `${yy}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

/**
 * Approximates a note's word count from its markdown content. Front matter,
 * fenced/inline code, HTML tags, images, link targets, and structural
 * markdown characters are excluded; link text is kept.
 *
 * @param {string} content - Markdown source.
 * @returns {number} Word count (0 for empty/non-string input).
 */
export function countWords(content) {
    if (typeof content !== "string" || !content.trim()) return 0;
    const text = content
        .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, " ")
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/~~~[\s\S]*?~~~/g, " ")
        .replace(/`[^`\n]*`/g, " ")
        .replace(/<[^>\n]+>/g, " ")
        .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/[#>*`~|]/g, " ");
    return text.split(/\s+/).filter(Boolean).length;
}

/**
 * Comparative bucket (0–4) for a word count against the maximum in the set.
 * Bucket 0 = no/unknown words; 1–4 = low … highest relative to the max, so
 * dot colours are comparable across the visible month/year.
 *
 * @param {number} wordCount
 * @param {number} maxWordCount
 * @returns {number} 0..4
 */
export function getWordCountBucket(wordCount, maxWordCount) {
    const count = Number(wordCount) || 0;
    const max = Number(maxWordCount) || 0;
    if (count <= 0 || max <= 0) return 0;
    const ratio = count / max;
    if (ratio <= 0.25) return 1;
    if (ratio <= 0.5) return 2;
    if (ratio <= 0.75) return 3;
    return 4;
}
