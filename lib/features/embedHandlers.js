/**
 * Embed entry points: the two old.js viewers plus the onEmbedCall host
 * protocol they share. Day/week/month clicks are single-click:
 * existing notes navigate immediately, missing notes are created with the
 * selected tags (and a date-appropriate name) only after a confirmation
 * prompt — replacing the legacy Shift/Ctrl-click creation flow.
 */
import {
    alertSafely,
    fetchEmbedJots,
    getEmbedCacheSignature,
    loadSettings,
    openOrCreateNote,
    promptSettings,
    saveSettings,
} from "../calendarApi.js";
import {
    addDailyJot,
    addMonthlyJot,
    addWeeklyJot,
    calendarState,
    getCachedDailyJot,
    getCachedMonthlyJot,
    getCachedWeeklyJot,
    setFetchedJots,
} from "../calendarState.js";
import { buildPeekHtml, buildYearHtml } from "../embedHtml.js";
import { getTheme, nextTheme } from "../constants/themes.js";
import {
    HAS_TASKS,
    JOT_TYPES,
    MONTH_NAMES,
    formatDailyNoteName,
    formatMonthlyNoteName,
    formatWeeklyNoteName,
    getWeekInfo,
} from "../utils/index.js";

/**
 * 1st appOption: old.js as a Peek Viewer showing a single month.
 *
 * @param {object} app
 * @returns {Promise<void>}
 */
export async function openPeekViewer(app) {
    try {
        await app.openSidebarEmbed(1, "peek");
    } catch (error) {
        console.error("Calendar Pro: could not open the Peek Viewer:", error);
        await alertSafely(
            app,
            `Calendar Pro: could not open the Peek Viewer (${error?.message || error})`,
        );
    }
}

/**
 * 2nd appOption: old.js full-screen showing the full year.
 *
 * `app.openEmbed()` only registers a sidebar section — per the Amplenote
 * docs (and sibling plugins anp-18/anp-22) it must be followed by
 * navigating to the plugin page, which is what actually displays the
 * full-screen embed. Without the navigate, clicking the option appears
 * to do nothing.
 *
 * @param {object} app
 * @returns {Promise<void>}
 */
export async function openFullYearViewer(app) {
    try {
        await app.openEmbed("year");
        const pluginUUID = app.context?.pluginUUID;
        if (pluginUUID) {
            try {
                await app.navigate(
                    `https://www.amplenote.com/notes/plugins/${pluginUUID}`,
                );
            } catch (navError) {
                console.warn(
                    "Calendar Pro: navigation to the full-screen viewer failed:",
                    navError,
                );
            }
        } else {
            console.warn(
                "Calendar Pro: pluginUUID unavailable; openEmbed section was added to the sidebar only.",
            );
        }
    } catch (error) {
        console.error(
            "Calendar Pro: could not open the full-screen viewer:",
            error,
        );
        await alertSafely(
            app,
            `Calendar Pro: could not open the full-screen viewer (${error?.message || error})`,
        );
    }
}

/**
 * Resolves the embed view mode from explicit args, falling back to the
 * render target for args-less sidebar-section re-renders.
 *
 * @param {object} app
 * @param {Array<*>} args - renderEmbed args.
 * @returns {"peek"|"year"}
 */
function normalizeViewMode(app, args) {
    const [first] = args;
    if (first === "year" || first?.view === "year" || first?.mode === "year")
        return "year";
    if (first === "peek" || first?.view === "peek" || first?.mode === "peek")
        return "peek";
    // Sidebar-section re-renders may arrive without args; the embed
    // target distinguishes them ("section" = openEmbed, "peekViewer" =
    // openSidebarEmbed).
    if (app?.context?.renderEmbedTarget === "section") return "year";
    return "peek";
}

/**
 * renderEmbed(app, ...args) — "peek" (default) builds the single-month
 * Flatpickr view; "year" builds the full-year grid.
 *
 * @param {object} app
 * @param {...*} args - First arg selects the view ("peek" | "year", or { view }).
 * @returns {string} HTML document for the embed.
 */
export function renderCalendarEmbed(app, ...args) {
    const settings = loadSettings(app);
    const theme = getTheme(settings.themeIndex);
    // Namespacing the browser cache by the plugin note UUID keeps one
    // Amplenote account's cached jot metadata from seeding another account
    // that uses the same browser profile.
    const pluginUUID = app?.context?.pluginUUID;
    const cacheKey = pluginUUID
        ? `calendarPro.cache.v2:${pluginUUID}`
        : "calendarPro.cache.v2";
    return normalizeViewMode(app, args) === "year"
        ? buildYearHtml({ settings, theme, cacheKey })
        : buildPeekHtml({ settings, theme, cacheKey });
}

/**
 * Dates reach the host either as JS Date objects (peek Flatpickr) or as
 * "YYYY-MM-DD" strings (year grid). Parse the string form as a local date
 * so the day never shifts across timezones. Unparseable input returns null
 * (handlers must not fall back to "today" — that could create/open the
 * wrong day's note).
 *
 * @param {*} value - Date object or date string from the embed.
 * @returns {Date|null} Parsed local date, or null when invalid.
 */
export function normalizeEmbedDate(value) {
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
        // Reject roll-over values such as 2026-02-30 or 2026-13-01.
        if (
            parsed.getFullYear() !== year ||
            parsed.getMonth() !== month - 1 ||
            parsed.getDate() !== day
        ) {
            return null;
        }
        return parsed;
    }
    // Only Date objects and ISO-like strings are accepted. Rejecting the
    // locale-dependent `new Date(value)` fallback avoids ambiguity such as
    // "03/04/2026" (March 4 vs April 3).
    return null;
}

/**
 * Shared single-click jot opening: navigate to the existing jot, or create
 * (after confirmation, via openOrCreateNote) and cache the new jot.
 *
 * @param {object} app
 * @param {object} settings - Normalized shared settings (read once by the caller).
 * @param {{ existingUuid?: string, noteName: string, makeJot: Function, addJot: Function }} target
 * @returns {Promise<{uuid?: string, created: boolean, cancelled: boolean}>}
 */
async function openJot(
    app,
    settings,
    { existingUuid, noteName, makeJot, addJot },
) {
    const result = await openOrCreateNote(app, {
        existingUuid,
        noteName,
        tags: settings.tags,
    });
    if (result.created) addJot(makeJot(result.uuid));
    return result;
}

/**
 * Opens (or confirm-creates) the daily jot for a date.
 * @param {object} app - Amplenote app handle.
 * @param {object} settings - Normalized shared settings.
 * @param {Date} date - Target day.
 * @returns {Promise<{uuid?: string, created: boolean, cancelled: boolean}>}
 */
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
            type: JOT_TYPES.DAY,
        }),
        addJot: addDailyJot,
    });
}

/**
 * Opens (or confirm-creates) the weekly jot for the week containing a date.
 * @param {object} app - Amplenote app handle.
 * @param {object} settings - Normalized shared settings (fdow drives the week math).
 * @param {Date} date - Any date inside the target week.
 * @returns {Promise<{uuid?: string, created: boolean, cancelled: boolean}>}
 */
async function navigateWeekly(app, settings, date) {
    // The week-year (ISO-style pivot year) is not always the calendar year:
    // Dec 29 2025 belongs to "Week 1 of 2026" for a Monday start.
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
            type: JOT_TYPES.WEEK,
        }),
        addJot: addWeeklyJot,
    });
}

/**
 * Opens (or confirm-creates) the monthly jot for the month containing a date.
 * @param {object} app - Amplenote app handle.
 * @param {object} settings - Normalized shared settings.
 * @param {Date} date - Any date inside the target month.
 * @returns {Promise<{uuid?: string, created: boolean, cancelled: boolean}>}
 */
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
            type: JOT_TYPES.MONTH,
        }),
        addJot: addMonthlyJot,
    });
}

/**
 * Counts payload for "fetch" results/fallbacks from cached state, plus the
 * cache metadata the embeds use to validate their browser-localStorage
 * cache (signature + refreshedAt + fetched year).
 *
 * @param {object} [settings] - Normalized settings (signature fallback when state is empty).
 * @returns {{jotsCount:number, weekJotsCount:number, monthJotsCount:number, maxWordCount:number, refreshedAt:number|null, signature:string, year:number|null}}
 */
function fetchCounts(settings) {
    return {
        jotsCount: calendarState.jots.length,
        weekJotsCount: calendarState.weekJots.length,
        monthJotsCount: calendarState.monthJots.length,
        maxWordCount: calendarState.maxWordCount || 0,
        refreshedAt: calendarState.lastRefreshedAt,
        signature:
            calendarState.cacheSignature ||
            (settings ? getEmbedCacheSignature(settings) : ""),
        year: calendarState.fetchedYear,
    };
}

/**
 * Full cached dataset for the embeds' browser-localStorage cache
 * ("cache-snapshot" call). Metadata only — note names are re-parsed into
 * dates by then; no note content is included.
 *
 * @returns {{jots:Array, weekJots:Array, monthJots:Array, maxWordCount:number, refreshedAt:number|null, signature:string, year:number|null}}
 */
function buildCacheSnapshot() {
    return {
        jots: calendarState.jots,
        weekJots: calendarState.weekJots,
        monthJots: calendarState.monthJots,
        maxWordCount: calendarState.maxWordCount || 0,
        refreshedAt: calendarState.lastRefreshedAt,
        signature: calendarState.cacheSignature,
        year: calendarState.fetchedYear,
    };
}

/**
 * Keeps only well-formed jot metadata entries. Temporary `local-` UUIDs are
 * never seeded back (they change after sync), and entries without a UUID are
 * dropped.
 *
 * @param {*} value
 * @returns {Array<object>}
 */
function sanitizeJotArray(value) {
    if (!Array.isArray(value)) return [];
    return value.filter(
        (item) =>
            item &&
            typeof item === "object" &&
            typeof item.uuid === "string" &&
            item.uuid.length > 0 &&
            !item.uuid.startsWith("local-"),
    );
}

/**
 * Handles the "seed-cache" embed call: repopulates host state from the
 * embed's browser cache so reopening a viewer needs no Amplenote fetching.
 *
 * The payload signature must match the host's current settings (a viewer
 * whose settings are stale must not inject data fetched under other tags or
 * toggles), and a payload identical to the current state is a no-op
 * (`applied: false`).
 *
 * @param {object} app
 * @param {*} payload - { jots, weekJots, monthJots, refreshedAt, signature, year }.
 * @returns {object} fetchCounts() plus { applied:boolean }.
 */
function seedCacheFromPayload(app, payload) {
    const settings = loadSettings(app);
    if (!payload || !Array.isArray(payload.jots)) {
        return { ...fetchCounts(settings), applied: false };
    }
    const signature =
        typeof payload.signature === "string" ? payload.signature : "";
    const expectedSignature = getEmbedCacheSignature(settings);
    if (signature !== expectedSignature) {
        console.warn(
            "Calendar Pro: ignored a seed-cache payload with a stale settings signature.",
        );
        // Return the host's expected signature (not the stale state's) so the
        // embed can distinguish "already seeded" from "rejected".
        return {
            ...fetchCounts(settings),
            applied: false,
            rejected: true,
            signature: expectedSignature,
        };
    }
    const jots = sanitizeJotArray(payload.jots);
    const weekJots = sanitizeJotArray(payload.weekJots);
    const monthJots = sanitizeJotArray(payload.monthJots);
    const year =
        payload.year === null ||
        payload.year === undefined ||
        Number.isNaN(Number(payload.year))
            ? null
            : Number(payload.year);
    const alreadySeeded =
        calendarState.cacheSignature === signature &&
        calendarState.fetchedYear === year &&
        calendarState.lastRefreshedAt === (payload.refreshedAt ?? null) &&
        calendarState.jots.length === jots.length &&
        calendarState.jots.length > 0;
    if (alreadySeeded) return { ...fetchCounts(settings), applied: false };
    setFetchedJots(
        { jots, weekJots, monthJots },
        { refreshedAt: payload.refreshedAt ?? null, signature, year },
    );
    return { ...fetchCounts(settings), applied: true };
}

/**
 * Batched year-view payload: every jot decoration for one year in a single
 * embed call (replaces 365 per-cell "draw" round-trips). Cached navigations
 * still resolve through the same state.
 *
 * @param {number} year
 * @returns {object} JSON-serializable { year, maxWordCount, daily, weekly, monthly }.
 */
function buildYearPatch(year) {
    const targetYear = Number(year);
    /**
     * @param {object} jot - Cached jot ({ year }).
     * @returns {boolean} True when the jot belongs to the displayed year.
     */
    const dailyOfYear = (jot) => Number(jot.year) === targetYear;
    // Adjacent week-years are included so boundary rows resolve: a December
    // row can belong to "Week 1 of <year+1>" and a January row to
    // "Week 52/53 of <year-1>".
    /**
     * @param {object} jot - Cached weekly jot ({ year }).
     * @returns {boolean} True when its week-year is the displayed year or an adjacent one.
     */
    const weeklyNearYear = (jot) => {
        const jotYear = Number(jot.year);
        return (
            jotYear === targetYear - 1 ||
            jotYear === targetYear ||
            jotYear === targetYear + 1
        );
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
            wordCount: jot.wordCount || 0,
        })),
        weekly: calendarState.weekJots.filter(weeklyNearYear).map((jot) => ({
            week: String(jot.week),
            year: Number(jot.year),
            hasTasks: jot.hasTasks,
            openTaskCount: jot.openTaskCount || 0,
            totalTaskCount: jot.totalTaskCount || 0,
        })),
        monthly: calendarState.monthJots.filter(dailyOfYear).map((jot) => ({
            month: jot.month,
            year: Number(jot.year),
            hasTasks: jot.hasTasks,
            openTaskCount: jot.openTaskCount || 0,
            totalTaskCount: jot.totalTaskCount || 0,
        })),
    };
}

/**
 * Safe per-call fallbacks when a host call fails, so the embed always
 * receives a well-formed answer instead of an unhandled rejection.
 *
 * @param {string} callType
 * @param {object} settings
 * @param {Date|null} [date] - Parsed call date (used by draw-year).
 * @returns {*}
 */
function embedCallFallback(callType, settings, date) {
    switch (callType) {
        case "fetch":
            return fetchCounts(settings);
        case "seed-cache":
            // The seed call itself failed; tell the embed to fetch instead of
            // trusting an empty host state.
            return {
                ...fetchCounts(settings),
                applied: false,
                rejected: true,
                signature: settings ? getEmbedCacheSignature(settings) : "",
            };
        case "cache-snapshot":
            return buildCacheSnapshot();
        case "refresh":
            return [settings?.tagsString ?? "", calendarState.jots.length];
        case "draw":
            return [false, undefined, 0, calendarState.maxWordCount || 0, 0, 0];
        case "draw-week":
        case "draw-month":
            return [false, undefined, 0, 0];
        case "draw-year":
            return buildYearPatch(
                date ? date.getFullYear() : new Date().getFullYear(),
            );
        case "navigate":
        case "navigate-week":
        case "navigate-month":
            return { created: false, cancelled: true };
        default:
            return null;
    }
}

/**
 * Host side of window.callAmplenotePlugin for both viewers.
 * Legacy call names preserved; the old modifier-click argument is accepted
 * and ignored (creation is now single-click + confirmation).
 *
 * @param {object} app
 * @param {string} callType
 * @param {*} dateArg - Date object or "YYYY-MM-DD" string.
 * @param {*} _modifierIgnored - Legacy shiftPressed flag (unused).
 * @param {*} _weekNumberIgnored - Legacy week number for *-week calls (the
 *   week + week-year are now derived from the row date).
 * @returns {Promise<*>} JSON-serializable result for the embed.
 */
export async function handleEmbedCall(
    app,
    callType,
    dateArg,
    _modifierIgnored,
    _weekNumberIgnored,
) {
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
                    vars: theme.vars,
                };
            }

            case "fetch": {
                if (!date) return fetchCounts(settings);
                const fetched = await fetchEmbedJots(
                    app,
                    settings,
                    date.getFullYear(),
                );
                return {
                    jotsCount: fetched.jots.length,
                    weekJotsCount: fetched.weekJots.length,
                    monthJotsCount: fetched.monthJots.length,
                    maxWordCount: fetched.maxWordCount,
                    refreshedAt: fetched.refreshedAt,
                    signature: fetched.signature,
                    year: fetched.year,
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
                    jot?.totalTaskCount || 0,
                ];
            }

            case "draw-year":
                return buildYearPatch(
                    date ? date.getFullYear() : new Date().getFullYear(),
                );

            case "navigate":
                return date
                    ? await navigateDaily(app, settings, date)
                    : { created: false, cancelled: true };

            case "draw-week": {
                if (!date) return [false, undefined, 0, 0];
                const { week, weekYear } = getWeekInfo(date, settings.fdow);
                const weekJot = getCachedWeeklyJot(week, weekYear);
                return [
                    Boolean(weekJot),
                    weekJot?.hasTasks,
                    weekJot?.openTaskCount || 0,
                    weekJot?.totalTaskCount || 0,
                ];
            }

            case "navigate-week":
                return date
                    ? await navigateWeekly(app, settings, date)
                    : { created: false, cancelled: true };

            case "draw-month": {
                if (!date) return [false, undefined];
                const monthJot = getCachedMonthlyJot(date);
                return [
                    Boolean(monthJot),
                    monthJot?.hasTasks,
                    monthJot?.openTaskCount || 0,
                    monthJot?.totalTaskCount || 0,
                ];
            }

            case "navigate-month":
                return date
                    ? await navigateMonthly(app, settings, date)
                    : { created: false, cancelled: true };

            default:
                console.log("Warning! Wrong call type provided!");
                return null;
        }
    } catch (error) {
        console.error(`Calendar Pro embed call "${callType}" failed:`, error);
        return embedCallFallback(callType, settings, date);
    }
}
