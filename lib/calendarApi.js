/**
 * All `app.*` calls for Calendar Pro. Pure modules (lib/utils/*,
 * lib/calendarState.js) never reference `app`; feature handlers go through
 * this file (plus direct app.prompt/navigate calls for one-off dialogs).
 */
import {
    CALENDAR_REPORT_NOTE_NAME,
    CALENDAR_REPORT_TAGS,
    FDOW_OPTIONS,
    MAX_TAGS,
    SETTING_KEYS,
} from "./constants/settings.js";
import {
    MONTH_NAMES,
    HAS_TASKS,
    countWords,
    getNotesWithDates,
    getNotesWithMonths,
    getNotesWithWeeks,
    parseMonthYear,
} from "./utils/index.js";
import { normalizeSettings } from "./utils/settingsUtils.js";
import { setFetchedJots } from "./calendarState.js";

export const SETTINGS_REPORT = {
    TAGS: "changed",
    FDOW: "configured",
    SAME: "unchanged",
    NONE: "canceled",
};

/**
 * Shows an alert when the host supports it, swallowing alert failures so
 * error reporting can never mask the original error.
 *
 * @param {object} app
 * @param {string} message
 * @returns {Promise<void>}
 */
export async function alertSafely(app, message) {
    if (typeof app?.alert !== "function") return;
    try {
        await app.alert(message);
    } catch (error) {
        console.error("Calendar Pro: failed to show alert:", error);
    }
}

// ---------------------------------------------------------------------------
// Settings (one shared general-settings object for all three views)
// ---------------------------------------------------------------------------

/**
 * Reads the single stored settings object ("Calendar Pro Settings", JSON).
 * Absent/invalid JSON simply yields {} (defaults apply after normalization).
 *
 * Stored shape: { fdow, tags, highlightWeekends, showWordCountDots, showTaskIndicators,
 *   themeIndex, monthlyNoteUUID?, quarterlyNoteUUID?, yearlyNoteUUID? }
 *
 * @param {object} app
 * @returns {object} Stored settings object (possibly sparse).
 */
export function readStoredSettingsObject(app) {
    const raw = app?.settings?.[SETTING_KEYS.ALL];
    if (typeof raw !== "string" || !raw.trim()) return {};
    try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? parsed
            : {};
    } catch (error) {
        console.warn(
            "Calendar Pro: stored settings JSON is invalid; using defaults.",
            error,
        );
        return {};
    }
}

/**
 * Persists a stored settings object as the single JSON setting.
 *
 * @param {object} app
 * @param {object} stored - Stored settings object (see readStoredSettingsObject).
 * @returns {Promise<object>} The object written.
 */
async function writeStoredSettingsObject(app, stored) {
    await app.setSetting(SETTING_KEYS.ALL, JSON.stringify(stored));
    return stored;
}

/** User-settings fields accepted by saveSettings partial updates. */
const USER_SETTING_FIELDS = [
    "fdow",
    "tags",
    "highlightWeekends",
    "showWordCountDots",
    "showTaskIndicators",
    "themeIndex",
];

/**
 * Loads and normalizes the shared user settings from the single stored
 * settings object.
 *
 * @param {object} app
 * @returns {object} Normalized settings (see normalizeSettings).
 */
export function loadSettings(app) {
    const raw = readStoredSettingsObject(app);
    return normalizeSettings({
        fdow: raw.fdow,
        tags: raw.tags,
        highlightWeekends: raw.highlightWeekends,
        showWordCountDots: raw.showWordCountDots,
        showTaskIndicators: raw.showTaskIndicators,
        themeIndex: raw.themeIndex,
    });
}

/**
 * Persists a partial update of the user settings into the single JSON
 * setting, preserving the other fields and the report-note UUIDs.
 *
 * @param {object} app
 * @param {object} partial - Any of { fdow, tags, highlightWeekends, showWordCountDots, showTaskIndicators, themeIndex }.
 * @returns {Promise<object>} The full stored settings object written.
 */
export async function saveSettings(app, partial = {}) {
    const current = loadSettings(app);
    const effectivePartial = {};
    for (const key of USER_SETTING_FIELDS) {
        if (partial[key] !== undefined) effectivePartial[key] = partial[key];
    }
    const next = normalizeSettings({ ...current, ...effectivePartial });
    const raw = readStoredSettingsObject(app);
    const stored = {
        fdow: next.fdow,
        tags: next.tags,
        highlightWeekends: next.highlightWeekends,
        showWordCountDots: next.showWordCountDots,
        showTaskIndicators: next.showTaskIndicators,
        themeIndex: next.themeIndex,
    };
    for (const field of [
        "monthlyNoteUUID",
        "quarterlyNoteUUID",
        "yearlyNoteUUID",
    ]) {
        if (raw[field]) stored[field] = raw[field];
    }
    return writeStoredSettingsObject(app, stored);
}

/**
 * Builds the shared Settings prompt inputs (start day, up to 10 tags,
 * weekend highlight, word-count dots, and task indicator toggles).
 *
 * @param {object} current - Normalized current settings.
 * @returns {Array<object>} app.prompt inputs.
 */
export function buildSettingsPromptInputs(current) {
    return [
        {
            label: "First day of the week",
            type: "select",
            value: String(current.fdow),
            options: FDOW_OPTIONS,
        },
        {
            label: `Tags to filter jots by (max ${MAX_TAGS})`,
            type: "tags",
            limit: MAX_TAGS,
            value: current.tagsString,
        },
        {
            label: "Highlight Saturday and Sunday in a different colour",
            type: "checkbox",
            value: Boolean(current.highlightWeekends),
        },
        {
            label: "Show word count as comparative coloured dots",
            type: "checkbox",
            value: Boolean(current.showWordCountDots),
        },
        {
            label: "Show a dot when a note has tasks",
            type: "checkbox",
            value: Boolean(current.showTaskIndicators),
        },
    ];
}

/**
 * Prompts for the general settings, saves them, and reports what changed
 * (legacy calendar-pro-old.js status strings kept for the embed handler).
 *
 * @param {object} app
 * @returns {Promise<{status:string, settings:object}>} New (or unchanged) settings.
 */
export async function promptSettings(app) {
    const current = loadSettings(app);
    const result = await app.prompt("Settings", {
        inputs: buildSettingsPromptInputs(current),
    });
    if (!result) {
        return { status: SETTINGS_REPORT.NONE, settings: current };
    }
    const [
        fdow,
        tags,
        highlightWeekends,
        showWordCountDots,
        showTaskIndicators,
    ] = result;
    const next = normalizeSettings({
        fdow,
        tags,
        highlightWeekends,
        showWordCountDots,
        showTaskIndicators,
        themeIndex: current.themeIndex,
    });
    const status =
        next.tagsString !== current.tagsString
            ? SETTINGS_REPORT.TAGS
            : next.fdow !== current.fdow
              ? SETTINGS_REPORT.FDOW
              : SETTINGS_REPORT.SAME;
    await saveSettings(app, next);
    return { status, settings: next };
}

// ---------------------------------------------------------------------------
// Jot fetching (daily / weekly / monthly) for the embed viewers
// ---------------------------------------------------------------------------

function dedupeByUuid(notes) {
    const seen = new Set();
    return notes.filter((note) => {
        if (!note?.uuid || seen.has(note.uuid)) return false;
        seen.add(note.uuid);
        return true;
    });
}

async function fetchNotesForTags(app, tags, query) {
    const perTag = await Promise.all(
        tags.map((tag) =>
            query ? app.filterNotes({ query, tag }) : app.filterNotes({ tag }),
        ),
    );
    return dedupeByUuid(perTag.flat());
}

/**
 * Annotates notes with hasTasks ("none" | "some" | "done") plus open/total
 * task counts for hover tooltips.
 *
 * @param {object} app
 * @param {Array<object>} notes
 * @returns {Promise<Array<object>>}
 */
export async function checkForTasks(app, notes) {
    return Promise.all(
        notes.map(async (note) => {
            try {
                const taskList =
                    (await app.getNoteTasks(note, { includeDone: true })) ?? [];
                const openTaskCount = taskList.filter(
                    (task) => !task.completedAt && !task.dismissedAt,
                ).length;
                const totalTaskCount = taskList.length;
                const hasTasks =
                    totalTaskCount === 0
                        ? HAS_TASKS.NONE
                        : openTaskCount > 0
                          ? HAS_TASKS.SOME
                          : HAS_TASKS.DONE;
                return { ...note, hasTasks, openTaskCount, totalTaskCount };
            } catch (error) {
                console.warn(
                    `Calendar Pro: could not read tasks for note ${note?.uuid ?? "(unknown)"}; treating as no tasks.`,
                    error,
                );
                return {
                    ...note,
                    hasTasks: HAS_TASKS.NONE,
                    openTaskCount: 0,
                    totalTaskCount: 0,
                };
            }
        }),
    );
}

async function attachWordCounts(app, dailyJots) {
    return Promise.all(
        dailyJots.map(async (jot) => {
            if (!jot?.uuid) return { ...jot, wordCount: 0 };
            try {
                const content = await app.getNoteContent({ uuid: jot.uuid });
                return { ...jot, wordCount: countWords(content) };
            } catch (error) {
                console.warn(
                    `Calendar Pro: could not read content for note ${jot.uuid}; word count treated as 0.`,
                    error,
                );
                return { ...jot, wordCount: 0 };
            }
        }),
    );
}

/**
 * Signature identifying the settings a fetched/seeded jot dataset belongs
 * to. The embeds compute the same string from their CFG (tagsString +
 * enrichment toggles) to validate their browser-localStorage cache; any
 * mismatch means the cache is stale and a real fetch is required. First
 * day of week / weekend highlight / theme are render-only and excluded.
 *
 * @param {object} settings - Normalized settings.
 * @returns {string} e.g. "daily-jots|1|1".
 */
export function getEmbedCacheSignature(settings) {
    return [
        settings?.tagsString ?? "",
        settings?.showWordCountDots ? "1" : "0",
        settings?.showTaskIndicators ? "1" : "0",
    ].join("|");
}

/**
 * Fetches daily, weekly ("Week of YYYY"), and monthly ("Month of Month, YYYY")
 * jots for the selected tags, enriches them with task status (skipped
 * entirely when the task-indicator setting is off; word counts likewise
 * when the dots setting is off), and caches them in calendarState.
 *
 * @param {object} app
 * @param {object} settings - Normalized settings.
 * @param {number} year - Year for the weekly/monthly queries.
 * @returns {Promise<{jots:Array, weekJots:Array, monthJots:Array, maxWordCount:number, refreshedAt:number, signature:string, year:number}>}
 */
export async function fetchEmbedJots(app, settings, year) {
    const [dailyNotes, weekNotes, monthNotes] = await Promise.all([
        fetchNotesForTags(app, settings.tags),
        fetchNotesForTags(app, settings.tags, `Week of ${year}`),
        fetchNotesForTags(app, settings.tags, `Month of ${year}`),
    ]);

    const enrichTasks = settings.showTaskIndicators
        ? (notes) => checkForTasks(app, notes)
        : async (notes) => notes;
    // Daily task enrichment and word counting run concurrently (both map
    // the same parsed list in order, so results merge by index) instead
    // of two sequential per-note API rounds.
    const dailyParsed = getNotesWithDates(dailyNotes);
    const dailyTasksPromise = enrichTasks(dailyParsed);
    const dailyCountsPromise = settings.showWordCountDots
        ? attachWordCounts(app, dailyParsed)
        : null;
    const [dailyWithTasks, weekly, monthly] = await Promise.all([
        dailyTasksPromise,
        enrichTasks(getNotesWithWeeks(weekNotes)),
        enrichTasks(getNotesWithMonths(monthNotes)),
    ]);
    const dailyCounts = dailyCountsPromise ? await dailyCountsPromise : null;
    const jots = dailyCounts
        ? dailyWithTasks.map((jot, i) => ({
              ...jot,
              wordCount: dailyCounts[i].wordCount || 0,
          }))
        : dailyWithTasks;
    const refreshedAt = Date.now();
    const signature = getEmbedCacheSignature(settings);
    setFetchedJots(
        { jots, weekJots: weekly, monthJots: monthly },
        { refreshedAt, signature, year },
    );
    return {
        jots,
        weekJots: weekly,
        monthJots: monthly,
        maxWordCount: jots.reduce(
            (max, jot) => Math.max(max, Number(jot.wordCount) || 0),
            0,
        ),
        refreshedAt,
        signature,
        year,
    };
}

/**
 * Daily jots for one month as a Map of day-number string → note
 * (markdown calendar builder input). Merges all selected tags.
 *
 * @param {object} app
 * @param {string} monthYear - "M-YYYY"
 * @param {string[]} tags
 * @returns {Promise<Map<string, object>>}
 */
export async function fetchDailyJotsForMonth(app, monthYear, tags) {
    const [monthName, year] = parseMonthYear(monthYear);
    const notes = await fetchNotesForTags(app, tags, `${monthName} ${year}`);
    const map = new Map();
    getNotesWithDates(notes).forEach((jot) => {
        if (
            jot.month === monthName &&
            Number(jot.year) === year &&
            !map.has(jot.day)
        ) {
            map.set(jot.day, jot);
        }
    });
    return map;
}

// ---------------------------------------------------------------------------
// Note creation (single click + confirmation) and markdown report notes
// ---------------------------------------------------------------------------

/**
 * Confirmation prompt shown before creating a note from a calendar click.
 * Single click replaces the legacy Shift/Ctrl-click: existing notes just
 * navigate; missing notes ask first and only create on confirm.
 *
 * @param {object} app
 * @param {string} noteName
 * @param {string[]} tags
 * @returns {Promise<boolean>} True when the user confirmed creation.
 */
export async function confirmCreateNote(app, noteName, tags = []) {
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
                        value: true,
                    },
                ],
            },
        );
    } catch (error) {
        // Never create a note when confirmation itself failed to show.
        console.error(
            "Calendar Pro: confirmation prompt failed; not creating note.",
            error,
        );
        return false;
    }
    if (result === null || result === undefined) return false;
    const confirmed = Array.isArray(result) ? result[0] : result;
    return confirmed !== false;
}

/**
 * Navigates to an existing note, or (after confirmation) creates it with the
 * selected tags, navigates to it, and returns its UUID.
 *
 * @param {object} app
 * @param {{ existingUuid?: string, noteName: string, tags: string[] }} target
 * @returns {Promise<{uuid?: string, created: boolean, cancelled: boolean}>}
 */
export async function openOrCreateNote(app, { existingUuid, noteName, tags }) {
    if (existingUuid) {
        await app.navigate(`https://www.amplenote.com/notes/${existingUuid}`);
        return { uuid: existingUuid, created: false, cancelled: false };
    }
    if (!(await confirmCreateNote(app, noteName, tags))) {
        return { created: false, cancelled: true };
    }
    const uuid = await app.createNote(noteName, tags);
    await app.navigate(`https://www.amplenote.com/notes/${uuid}`);
    return { uuid, created: true, cancelled: false };
}

/** Report-note cache fields inside the single stored settings object. */
const REPORT_UUID_FIELDS = {
    monthly: "monthlyNoteUUID",
    quarterly: "quarterlyNoteUUID",
    yearly: "yearlyNoteUUID",
};

/**
 * Returns the cached markdown report note UUID for a kind (a field in
 * the single settings object), creating and caching it on first use.
 *
 * @param {object} app
 * @param {"monthly"|"quarterly"|"yearly"} kind
 * @returns {Promise<string>}
 */
export async function getOrCreateReportNote(app, kind) {
    const field = REPORT_UUID_FIELDS[kind];
    const existingUUID = readStoredSettingsObject(app)[field];
    if (existingUUID) return existingUUID;
    const newUUID = await app.createNote(CALENDAR_REPORT_NOTE_NAME[kind], [
        ...CALENDAR_REPORT_TAGS,
    ]);
    const stored = { ...readStoredSettingsObject(app), [field]: newUUID };
    await writeStoredSettingsObject(app, stored);
    return newUUID;
}

/** Month select options for the markdown insert prompt. */
export const MONTH_SELECT_OPTIONS = MONTH_NAMES.map((label, i) => ({
    label,
    value: String(i + 1),
}));

/**
 * Five-year select options (current year first, then the four before it).
 *
 * @param {Date} [now=new Date()]
 * @returns {Array<{label:string, value:string}>}
 */
export function yearSelectOptions(now = new Date()) {
    const currentYear = now.getFullYear();
    return [
        currentYear,
        currentYear - 1,
        currentYear - 2,
        currentYear - 3,
        currentYear - 4,
    ].map((year) => ({ label: String(year), value: String(year) }));
}
