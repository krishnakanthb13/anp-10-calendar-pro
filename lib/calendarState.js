/**
 * In-memory cache of parsed daily/weekly/monthly jots for the embed viewers.
 * Replaces calendar-pro-old.js `plugin._state`; refreshed by explicit
 * "fetch" embed calls (the embeds gate this behind their Refresh button,
 * serving reopenings from the browser-localStorage cache via "seed-cache")
 * and appended to when a new jot is created from a day click.
 *
 * Map indexes (rebuilt whenever the arrays change outside add*) keep
 * per-day lookups O(1) instead of scanning the whole jot list for every
 * calendar cell (365 draw calls in the year view).
 */
import { MONTH_NAMES } from "./utils/dateUtils.js";

export const calendarState = {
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
    fetchedYear: null,
};

const dailyIndex = new Map();
const weeklyIndex = new Map();
const monthlyIndex = new Map();
let indexedCounts = { daily: -1, weekly: -1, monthly: -1 };

/**
 * Map key for a daily jot.
 * @param {number} year - Calendar year.
 * @param {string} month - Full month name.
 * @param {number} day - Day of month.
 * @returns {string} `${year}-${month}-${day}` lookup key.
 */
const dailyKey = (year, month, day) => `${year}-${month}-${day}`;

/**
 * Map key for a weekly jot.
 * @param {number} year - Week-year.
 * @param {number|string} week - Week number.
 * @returns {string} `${year}-${week}` lookup key.
 */
const weeklyKey = (year, week) => `${year}-${week}`;

/**
 * Map key for a monthly jot.
 * @param {number} year - Calendar year.
 * @param {string} month - Full month name.
 * @returns {string} `${year}-${month}` lookup key.
 */
const monthlyKey = (year, month) => `${year}-${month}`;

/**
 * Indexes one daily jot under its date key (no-op for incomplete entries).
 * @param {object} jot - Parsed daily jot ({ day, month, year, ... }).
 * @returns {void}
 */
function indexDailyJot(jot) {
    if (
        jot &&
        jot.year !== undefined &&
        jot.month !== undefined &&
        jot.day !== undefined
    ) {
        dailyIndex.set(dailyKey(jot.year, jot.month, jot.day), jot);
    }
}

/**
 * Indexes one weekly jot under its week-year/week key (no-op if incomplete).
 * @param {object} jot - Parsed weekly jot ({ week, year, ... }).
 * @returns {void}
 */
function indexWeeklyJot(jot) {
    if (jot && jot.year !== undefined && jot.week !== undefined) {
        weeklyIndex.set(weeklyKey(jot.year, jot.week), jot);
    }
}

/**
 * Indexes one monthly jot under its year/month key (no-op if incomplete).
 * @param {object} jot - Parsed monthly jot ({ month, year, ... }).
 * @returns {void}
 */
function indexMonthlyJot(jot) {
    if (jot && jot.year !== undefined && jot.month !== undefined) {
        monthlyIndex.set(monthlyKey(jot.year, jot.month), jot);
    }
}

/**
 * Rebuilds all three Map indexes from the current jot arrays.
 * @returns {void}
 */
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
        monthly: calendarState.monthJots.length,
    };
}

/**
 * Rebuilds indexes if the arrays were mutated directly (push/splice).
 * @returns {void}
 */
function ensureIndexes() {
    if (
        indexedCounts.daily !== calendarState.jots.length ||
        indexedCounts.weekly !== calendarState.weekJots.length ||
        indexedCounts.monthly !== calendarState.monthJots.length
    ) {
        rebuildIndexes();
    }
}

/**
 * Replaces the cached jot lists after a fresh fetch or a browser-cache seed.
 *
 * @param {{ jots?: Array<object>, weekJots?: Array<object>, monthJots?: Array<object> }} next
 * @param {{ refreshedAt?: number|null, signature?: string, year?: number|null }} [meta]
 *   Cache metadata; fields left undefined keep their previous values.
 * @returns {void}
 */
export function setFetchedJots(
    { jots = [], weekJots = [], monthJots = [] } = {},
    meta = {},
) {
    calendarState.jots = jots;
    calendarState.weekJots = weekJots;
    calendarState.monthJots = monthJots;
    calendarState.maxWordCount = jots.reduce(
        (max, jot) => Math.max(max, Number(jot.wordCount) || 0),
        0,
    );
    if (meta.refreshedAt !== undefined)
        calendarState.lastRefreshedAt = meta.refreshedAt;
    if (meta.signature !== undefined)
        calendarState.cacheSignature = meta.signature;
    if (meta.year !== undefined) calendarState.fetchedYear = meta.year;
    rebuildIndexes();
}

/**
 * Clears the jot caches (e.g. before tests / refetches).
 * @returns {void}
 */
export function resetCalendarState() {
    calendarState.jots = [];
    calendarState.weekJots = [];
    calendarState.monthJots = [];
    calendarState.maxWordCount = 0;
    calendarState.lastRefreshedAt = null;
    calendarState.cacheSignature = "";
    calendarState.fetchedYear = null;
    rebuildIndexes();
}

/**
 * Appends a daily jot and indexes it.
 * @param {object} jot - Parsed daily jot ({ day, month, year, uuid, ... }).
 * @returns {void}
 */
export function addDailyJot(jot) {
    calendarState.jots.push(jot);
    indexDailyJot(jot);
    indexedCounts.daily = calendarState.jots.length;
}

/**
 * Appends a weekly jot and indexes it.
 * @param {object} jot - Parsed weekly jot ({ week, year, uuid, ... }).
 * @returns {void}
 */
export function addWeeklyJot(jot) {
    calendarState.weekJots.push(jot);
    indexWeeklyJot(jot);
    indexedCounts.weekly = calendarState.weekJots.length;
}

/**
 * Appends a monthly jot and indexes it.
 * @param {object} jot - Parsed monthly jot ({ month, year, uuid, ... }).
 * @returns {void}
 */
export function addMonthlyJot(jot) {
    calendarState.monthJots.push(jot);
    indexMonthlyJot(jot);
    indexedCounts.monthly = calendarState.monthJots.length;
}

/**
 * O(1) cached daily-jot lookup for a date.
 * @param {Date} date
 * @returns {object|undefined}
 */
export function getCachedDailyJot(date) {
    ensureIndexes();
    return dailyIndex.get(
        dailyKey(
            date.getFullYear(),
            MONTH_NAMES[date.getMonth()],
            date.getDate(),
        ),
    );
}

/**
 * O(1) cached weekly-jot lookup for a week number/year.
 * @param {number|string} weekNumber
 * @param {number} year
 * @returns {object|undefined}
 */
export function getCachedWeeklyJot(weekNumber, year) {
    ensureIndexes();
    return weeklyIndex.get(weeklyKey(year, weekNumber));
}

/**
 * O(1) cached monthly-jot lookup for the month containing a date.
 * @param {Date} date
 * @returns {object|undefined}
 */
export function getCachedMonthlyJot(date) {
    ensureIndexes();
    return monthlyIndex.get(
        monthlyKey(date.getFullYear(), MONTH_NAMES[date.getMonth()]),
    );
}
