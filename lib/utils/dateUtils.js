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
    const clean = String(token ?? "").trim();
    const match = MONTH_NAMES.find(
        (name) =>
            name.toLowerCase() === clean.toLowerCase() ||
            name.slice(0, 3).toLowerCase() === clean.toLowerCase(),
    );
    return match ?? clean;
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

const DATED_NOTE_REGEX =
    /(?<day>\b\d{1,2}(?:st|nd|rd|th)?\b)|(?<month>Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)|(?<year>\b\d{4}\b)/g;
const WEEK_NOTE_REGEX = /^Week (?<week>\b[1-9]\d?) of (?<year>\b\d{4}\b)/gm;
const MONTH_NOTE_REGEX =
    /^Month of (?<month>Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?), (?<year>\b\d{4}\b)/gm;

/**
 * Extracts { day, month, year, uuid, type:"daily" } entries from note handles
 * whose names contain a day, month, and four-digit year in any order.
 *
 * @param {Array<{uuid:string, name:string}>} notes
 * @returns {Array<object>}
 */
export function getNotesWithDates(notes = []) {
    const datedNotes = [];
    for (const currentNote of notes) {
        const datedNote = { uuid: currentNote.uuid };
        [...String(currentNote.name ?? "").matchAll(DATED_NOTE_REGEX)].forEach(
            ({ groups }) => {
                ["day", "month", "year"].forEach((field) => {
                    if (groups[field]) datedNote[field] = groups[field];
                });
            },
        );
        const isEligible = ["day", "month", "year"].every(
            (field) => datedNote[field],
        );
        if (!isEligible) continue;
        datedNote.day = removeOrdinalSuffix(datedNote.day);
        datedNote.month = normalizeMonthName(datedNote.month);
        datedNote.type = JOT_TYPES.DAY;
        datedNotes.push(datedNote);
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

/**
 * Week number for a date, ported from calendar-pro.js `_getWeekNumber`.
 * Monday-start uses the ISO-8601 Thursday rule; Sunday-start keeps the
 * legacy Sunday-based adjustment. Other week starts fall back to ISO.
 *
 * @param {Date} date
 * @param {boolean} weekStartsOnMonday
 * @returns {number} Week number (1–53).
 */
const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

export function getWeekNumber(date, weekStartsOnMonday) {
    const target = new Date(date.valueOf());
    const dayNr = weekStartsOnMonday
        ? target.getDay() === 0
            ? 7
            : target.getDay()
        : target.getDay();
    target.setDate(target.getDate() - dayNr + 4);

    const yearStart = new Date(target.getFullYear(), 0, 4);
    const yearStartDayNr = weekStartsOnMonday
        ? yearStart.getDay() === 0
            ? 7
            : yearStart.getDay()
        : yearStart.getDay();
    yearStart.setDate(yearStart.getDate() - yearStartDayNr + 4);

    const weekNumber = Math.floor((target - yearStart) / MS_PER_WEEK) + 1;
    if (
        weekNumber === 53 &&
        new Date(target.getFullYear(), 11, 31).getDay() < 4
    ) {
        return 1;
    }
    if (weekNumber === 0) {
        return getWeekNumber(
            new Date(target.getFullYear() - 1, 11, 31),
            weekStartsOnMonday,
        );
    }
    return weekNumber;
}

/**
 * Week number honoring a general first-day-of-week (1 = Monday … 7 = Sunday).
 * Only Monday/Sunday starts have dedicated legacy algorithms; other starts
 * use the ISO (Monday) calculation.
 *
 * @param {Date} date
 * @param {number} fdow - 1..7
 * @returns {number}
 */
export function getWeekNumberForFdow(date, fdow) {
    if (fdow === 7) return getWeekNumber(date, false);
    return getWeekNumber(date, true);
}

/**
 * Parses a "Month-Year" string ("3-2026") into [monthName, year].
 *
 * @param {string} monthYear
 * @returns {[string, number]}
 */
export function parseMonthYear(monthYear) {
    const [month, year] = String(monthYear).split("-").map(Number);
    return [MONTH_NAMES[month - 1], year];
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
    const pad = (value) => String(value).padStart(2, "0");
    const yy = String(now.getFullYear()).slice(-2);
    return `${yy}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

/**
 * Approximates a note's word count from its markdown content.
 *
 * @param {string} content - Markdown source.
 * @returns {number} Word count (0 for empty/non-string input).
 */
export function countWords(content) {
    if (typeof content !== "string" || !content.trim()) return 0;
    const text = content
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
