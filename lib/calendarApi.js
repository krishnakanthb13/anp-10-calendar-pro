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
    isValidTag,
} from "./utils/index.js";
import { normalizeSettings } from "./utils/settingsUtils.js";
import { setFetchedJots } from "./calendarState.js";

export const SETTINGS_REPORT = {
    TAGS: "changed",
    FDOW: "configured",
    UPDATED: "updated",
    SAME: "unchanged",
    NONE: "canceled",
};

/** Max concurrent per-note enrichment calls (tasks/content). */
const ENRICH_CONCURRENCY = 8;

/**
 * A note UUID returned by createNote can be `local-` prefixed before it is
 * persisted; that UUID changes after sync, so it must never be stored.
 *
 * @param {*} uuid
 * @returns {boolean}
 */
export function isLocalUuid(uuid) {
    return String(uuid ?? "").startsWith("local-");
}

/**
 * Maps items through an async function with a bounded number of in-flight
 * calls, preserving input order.
 *
 * @template T, R
 * @param {T[]} items
 * @param {number} limit
 * @param {(item: T, index: number) => Promise<R>} fn
 * @returns {Promise<R[]>}
 */
async function mapWithConcurrency(items, limit, fn) {
    const results = new Array(items.length);
    let nextIndex = 0;
    const workers = Array.from(
        { length: Math.min(Math.max(limit, 1), items.length) },
        async () => {
            for (;;) {
                const index = nextIndex++;
                if (index >= items.length) return;
                results[index] = await fn(items[index], index);
            }
        },
    );
    await Promise.all(workers);
    return results;
}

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
 *   themeIndex }. Legacy report-note UUID fields are still read once for
 *   migration to the separate `Calendar Pro Report Notes` setting.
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
 * setting. Unknown fields and legacy report-note UUID fields already present
 * in the stored object are preserved (forward compatibility), but report-note
 * UUIDs are written through the separate `Calendar Pro Report Notes` key by
 * getOrCreateReportNote.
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
        ...raw,
        fdow: next.fdow,
        tags: next.tags,
        highlightWeekends: next.highlightWeekends,
        showWordCountDots: next.showWordCountDots,
        showTaskIndicators: next.showTaskIndicators,
        themeIndex: next.themeIndex,
    };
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
    const invalidTags = next.tags.filter((tag) => !isValidTag(tag));
    if (invalidTags.length) {
        await alertSafely(
            app,
            `Calendar Pro: these tags are not valid and were not saved: ${invalidTags.join(", ")}. Tags must be comma-separated strings without spaces or trailing commas.`,
        );
        return { status: SETTINGS_REPORT.NONE, settings: current };
    }
    const togglesChanged =
        next.highlightWeekends !== current.highlightWeekends ||
        next.showWordCountDots !== current.showWordCountDots ||
        next.showTaskIndicators !== current.showTaskIndicators;
    const status =
        next.tagsString !== current.tagsString
            ? SETTINGS_REPORT.TAGS
            : next.fdow !== current.fdow
              ? SETTINGS_REPORT.FDOW
              : togglesChanged
                ? SETTINGS_REPORT.UPDATED
                : SETTINGS_REPORT.SAME;
    await saveSettings(app, next);
    return { status, settings: next };
}

// ---------------------------------------------------------------------------
// Jot fetching (daily / weekly / monthly) for the embed viewers
// ---------------------------------------------------------------------------

/**
 * Drops notes without a UUID and duplicate UUIDs (first occurrence wins).
 * @param {Array<object>} notes - Note handles, possibly repeated across tags.
 * @returns {Array<object>} Deduped note handles in first-seen order.
 */
function dedupeByUuid(notes) {
    const seen = new Set();
    return notes.filter((note) => {
        if (!note?.uuid || seen.has(note.uuid)) return false;
        seen.add(note.uuid);
        return true;
    });
}

/**
 * Fetches notes for every tag in parallel and dedupes by UUID.
 * @param {object} app - Amplenote app handle.
 * @param {Array<string>} tags - Tags to filter by.
 * @param {string} [query] - Optional name search passed to filterNotes.
 * @returns {Promise<Array<object>>} Deduped note handles across all tags.
 */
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
    return mapWithConcurrency(notes, ENRICH_CONCURRENCY, async (note) => {
        try {
            const taskList =
                (await app.getNoteTasks(note, { includeDone: true })) ?? [];
            // Dismissed tasks are not "done" tasks: exclude them from both
            // counts so a note with only dismissed tasks reads as no tasks.
            const activeTasks = taskList.filter((task) => !task.dismissedAt);
            const openTaskCount = activeTasks.filter(
                (task) => !task.completedAt,
            ).length;
            const totalTaskCount = activeTasks.length;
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
    });
}

/**
 * Annotates daily jots with word counts (bounded concurrency; failures read as 0).
 * @param {object} app - Amplenote app handle.
 * @param {Array<object>} dailyJots - Parsed daily jots ({ uuid, ... }).
 * @returns {Promise<Array<object>>} Jots with a `wordCount` field attached.
 */
async function attachWordCounts(app, dailyJots) {
    return mapWithConcurrency(dailyJots, ENRICH_CONCURRENCY, async (jot) => {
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
    });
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
 * Fetches every tagged note once and parses it as daily, weekly, and monthly
 * jots. Weekly and monthly notes for *all* years are kept so year-boundary
 * weeks (e.g. "Week 1 of 2026" appearing in a December 2025 grid) resolve
 * correctly. Task status and word counts are enriched with bounded
 * concurrency and skipped entirely when the corresponding setting is off.
 *
 * @param {object} app
 * @param {object} settings - Normalized settings.
 * @param {number} year - Year metadata for the cache stamp (data is all-years).
 * @returns {Promise<{jots:Array, weekJots:Array, monthJots:Array, maxWordCount:number, refreshedAt:number, signature:string, year:number}>}
 */
export async function fetchEmbedJots(app, settings, year) {
    const notes = await fetchNotesForTags(app, settings.tags);

    const enrichTasks = settings.showTaskIndicators
        ? (list) => checkForTasks(app, list)
        : async (list) => list;
    // Daily task enrichment and word counting run concurrently (both map
    // the same parsed list in order, so results merge by index) instead
    // of two sequential per-note API rounds.
    const dailyParsed = getNotesWithDates(notes);
    const dailyTasksPromise = enrichTasks(dailyParsed);
    const dailyCountsPromise = settings.showWordCountDots
        ? attachWordCounts(app, dailyParsed)
        : null;
    const [dailyWithTasks, weekly, monthly] = await Promise.all([
        dailyTasksPromise,
        enrichTasks(getNotesWithWeeks(notes)),
        enrichTasks(getNotesWithMonths(notes)),
    ]);
    const dailyCounts = dailyCountsPromise ? await dailyCountsPromise : null;
    const jots = dailyCounts
        ? dailyWithTasks.map((jot, i) => ({
              ...jot,
              wordCount: dailyCounts[i]?.wordCount || 0,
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
 * Daily jots for several months as a Map of "M-YYYY" → Map(day → note),
 * using one tagged-notes fetch (markdown report generation).
 *
 * @param {object} app
 * @param {string[]} tags
 * @param {string[]} monthYears - "M-YYYY" keys.
 * @returns {Promise<Map<string, Map<string, object>>>}
 */
export async function fetchDailyJotMapsForMonths(app, tags, monthYears) {
    const maps = new Map();
    for (const key of monthYears) maps.set(key, new Map());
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
    const maps = await fetchDailyJotMapsForMonths(app, tags, [monthYear]);
    return maps.get(monthYear) ?? new Map();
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
    // Fail closed: only an explicit `true` creates a note.
    return confirmed === true;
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
    if (!uuid) {
        console.error(
            `Calendar Pro: createNote returned no UUID for "${noteName}".`,
        );
        return { created: false, cancelled: true };
    }
    await app.navigate(`https://www.amplenote.com/notes/${uuid}`);
    // `local-` UUIDs change after sync, so callers must not persist them.
    return {
        uuid,
        created: true,
        cancelled: false,
        localUuid: isLocalUuid(uuid),
    };
}

/** Report-note cache fields inside the `Calendar Pro Report Notes` setting. */
const REPORT_UUID_FIELDS = {
    monthly: "monthlyNoteUUID",
    quarterly: "quarterlyNoteUUID",
    yearly: "yearlyNoteUUID",
};

/**
 * Reads the report-note UUID cache (`Calendar Pro Report Notes` JSON).
 *
 * @param {object} app
 * @returns {object} Possibly sparse { monthlyNoteUUID?, quarterlyNoteUUID?, yearlyNoteUUID? }.
 */
export function readReportNoteUUIDs(app) {
    const raw = app?.settings?.[SETTING_KEYS.REPORT_NOTES];
    if (typeof raw !== "string" || !raw.trim()) return {};
    try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? parsed
            : {};
    } catch (error) {
        console.warn(
            "Calendar Pro: report-note UUID setting is invalid; resolving by name.",
            error,
        );
        return {};
    }
}

/**
 * Persists the whole report-note UUID cache object.
 * @param {object} app - Amplenote app handle.
 * @param {object} uuids - { monthlyNoteUUID?, quarterlyNoteUUID?, yearlyNoteUUID? }.
 * @returns {Promise<object>} The object that was written.
 */
async function writeReportNoteUUIDs(app, uuids) {
    await app.setSetting(SETTING_KEYS.REPORT_NOTES, JSON.stringify(uuids));
    return uuids;
}

/**
 * Persists one report-note UUID field, preserving the other cached fields.
 * @param {object} app - Amplenote app handle.
 * @param {string} field - UUID field name (e.g. "monthlyNoteUUID").
 * @param {string} uuid - Note UUID to cache.
 * @returns {Promise<object>} The full cache object after the write.
 */
async function writeReportNoteUUID(app, field, uuid) {
    const current = readReportNoteUUIDs(app);
    return writeReportNoteUUIDs(app, { ...current, [field]: uuid });
}

/**
 * Removes a cached report-note UUID (used when the note has been deleted or
 * its UUID is no longer resolvable).
 *
 * @param {object} app
 * @param {"monthly"|"quarterly"|"yearly"} kind
 * @returns {Promise<void>}
 */
export async function clearReportNoteUUID(app, kind) {
    const field = REPORT_UUID_FIELDS[kind];
    const current = readReportNoteUUIDs(app);
    if (!(field in current)) return;
    delete current[field];
    await writeReportNoteUUIDs(app, current);
}

/**
 * Finds an existing report note by exact name + report tag.
 * @param {object} app - Amplenote app handle.
 * @param {"monthly"|"quarterly"|"yearly"} kind - Report kind.
 * @returns {Promise<object|null>} Matching note handle (non-local UUID), or null.
 */
async function findReportNote(app, kind) {
    if (typeof app?.filterNotes !== "function") return null;
    const name = CALENDAR_REPORT_NOTE_NAME[kind];
    try {
        const notes = await app.filterNotes({
            tag: CALENDAR_REPORT_TAGS[0],
            query: name,
        });
        return (
            (notes ?? []).find(
                (note) =>
                    note?.name === name &&
                    note?.uuid &&
                    !isLocalUuid(note.uuid),
            ) ?? null
        );
    } catch (error) {
        console.warn(
            `Calendar Pro: could not resolve the ${kind} report note by name:`,
            error,
        );
        return null;
    }
}

/**
 * Returns the markdown report note UUID for a kind, self-healing stale or
 * `local-` cached UUIDs by resolving the note by name/tag (or creating it).
 * Never persists temporary `local-` UUIDs.
 *
 * @param {object} app
 * @param {"monthly"|"quarterly"|"yearly"} kind
 * @returns {Promise<string>}
 */
export async function getOrCreateReportNote(app, kind) {
    const field = REPORT_UUID_FIELDS[kind];

    const storedUUID = readReportNoteUUIDs(app)[field];
    if (storedUUID && !isLocalUuid(storedUUID)) return storedUUID;

    // One-time migration from the legacy combined settings object.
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
        ...CALENDAR_REPORT_TAGS,
    ]);
    if (!newUUID) {
        throw new Error(
            `Calendar Pro: could not create the ${kind} report note.`,
        );
    }
    if (!isLocalUuid(newUUID)) {
        await writeReportNoteUUID(app, field, newUUID);
    }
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
