/**
 * calendar-pro.js lineage, merged into one appOption: a single prompt
 * offers the current month / quarter (last 3 months) / year markdown
 * calendar notes, plus a Settings choice that edits the shared general
 * settings (start day + up to 10 tags, weekend highlight, word-count dots)
 * and returns to the choice prompt.
 */
import {
    alertSafely,
    clearReportNoteUUID,
    fetchDailyJotMapsForMonths,
    fetchDailyJotsForMonth,
    getOrCreateReportNote,
    loadSettings,
    promptSettings,
    yearSelectOptions,
    MONTH_SELECT_OPTIONS,
} from "../calendarApi.js";
import {
    MONTH_NAMES,
    createMonthlyCalendarMarkdown,
    formatGeneratedTimestamp,
    formatMonthYear,
    getLastThreeMonths,
} from "../utils/index.js";

const CALENDAR_CHOICE_OPTIONS = [
    { label: "Current Month", value: "month" },
    { label: "Current Quarter (last 3 months)", value: "quarter" },
    { label: "Current Year", value: "year" },
    { label: "Settings", value: "settings" },
];

const KIND_BY_CHOICE = {
    month: "monthly",
    monthly: "monthly",
    quarter: "quarterly",
    quarterly: "quarterly",
    year: "yearly",
    yearly: "yearly",
};

/** Per-kind header styling (legacy calendar-pro.js colours) and month list. */
const REPORT_KINDS = {
    monthly: {
        color: "#3CC07D",
        cycleColor: "27",
        kindLabel: "Monthly",
        months: (now) => [
            { month: now.getMonth() + 1, year: now.getFullYear() },
        ],
    },
    quarterly: {
        color: "#F3DE6C",
        cycleColor: "36",
        kindLabel: "Quarterly",
        months: (now) => getLastThreeMonths(now),
    },
    yearly: {
        color: "#F8914D",
        cycleColor: "24",
        kindLabel: "Yearly",
        months: (now) =>
            Array.from({ length: 12 }, (_unused, i) => ({
                month: i + 1,
                year: now.getFullYear(),
            })),
    },
};

/**
 * Builds one "Calendar (Month-Year): Kind" markdown section.
 *
 * @param {object} app
 * @param {object} settings - Shared normalized settings.
 * @param {number} month - 1–12
 * @param {number} year
 * @param {{ color: string, cycleColor: string, kindLabel: string, withLinks?: boolean, timestamp?: string }} style
 * @param {Map<string, object>} [providedJots] - Pre-fetched day→jot map (skips the fetch).
 * @returns {Promise<string>}
 */
async function buildCalendarSection(
    app,
    settings,
    month,
    year,
    style,
    providedJots,
) {
    const monthYear = formatMonthYear(month, year);
    const dailyJots =
        providedJots ??
        (style.withLinks === false
            ? new Map()
            : await fetchDailyJotsForMonth(app, monthYear, settings.tags));
    const headerName = `Calendar (${MONTH_NAMES[month - 1]}-${year}):`;
    const table = createMonthlyCalendarMarkdown(dailyJots, monthYear, {
        fdow: settings.fdow,
        weekStartsOnMonday: settings.fdow === 1,
    });
    return `
> <mark style="color:${style.color};">**${headerName} ${style.kindLabel}**<!-- {"cycleColor":"${style.cycleColor}"} --></mark>
> **Generated on:** ${style.timestamp ?? formatGeneratedTimestamp()}


${table}


`;
}

/**
 * Generates the requested markdown calendar note and navigates to it.
 *
 * @param {object} app
 * @param {"monthly"|"quarterly"|"yearly"} kind
 * @param {object} settings
 * @returns {Promise<string>} Report note UUID.
 */
async function openCalendarReport(app, kind, settings) {
    const now = new Date();
    const timestamp = formatGeneratedTimestamp(now);
    const { months, ...style } = REPORT_KINDS[kind];
    const monthList = months(now);
    const monthYears = monthList.map(({ month, year }) =>
        formatMonthYear(month, year),
    );
    // One tagged-notes fetch for the whole report instead of one per month.
    const jotMaps = await fetchDailyJotMapsForMonths(
        app,
        settings.tags,
        monthYears,
    );
    const sections = await Promise.all(
        monthList.map(({ month, year }) =>
            buildCalendarSection(
                app,
                settings,
                month,
                year,
                { ...style, timestamp },
                jotMaps.get(formatMonthYear(month, year)),
            ),
        ),
    );
    const finalContent = sections.join("");

    let noteUUID = await getOrCreateReportNote(app, kind);
    try {
        await app.replaceNoteContent({ uuid: noteUUID }, finalContent);
    } catch (error) {
        // A cached UUID can point at a deleted note (or a stale local UUID).
        // Resolve by name and retry once so the report heals itself.
        console.warn(
            `Calendar Pro: could not replace the ${kind} report note; resolving it by name and retrying.`,
            error,
        );
        await clearReportNoteUUID(app, kind);
        noteUUID = await getOrCreateReportNote(app, kind);
        await app.replaceNoteContent({ uuid: noteUUID }, finalContent);
    }
    await app.navigate(`https://www.amplenote.com/notes/${noteUUID}`);
    return noteUUID;
}

/**
 * The single calendar-pro appOption ("Month / Quarter / Year Notes"):
 * prompt → current month | quarter | year note, or Settings
 * (start day + tag selection from the shared general settings, max 10 tags)
 * after which the choice prompt reopens.
 *
 * @param {object} app
 * @returns {Promise<string|undefined>} Report note UUID, or undefined when cancelled.
 */
export async function openMarkdownCalendar(app) {
    try {
        // app.settings is not guaranteed to reflect a setSetting from this
        // same invocation, so keep the settings returned by promptSettings
        // and use them for report generation instead of re-reading.
        let currentSettings = loadSettings(app);
        for (;;) {
            const result = await app.prompt(
                "Open a Calendar Pro note (or change Settings)",
                {
                    inputs: [
                        {
                            label: "Calendar note",
                            type: "select",
                            value: "month",
                            options: CALENDAR_CHOICE_OPTIONS,
                        },
                    ],
                },
            );
            if (!result) return undefined;

            const choice = Array.isArray(result) ? result[0] : result;
            if (choice === "settings") {
                const settingsResult = await promptSettings(app);
                if (settingsResult?.settings) {
                    currentSettings = settingsResult.settings;
                }
                continue;
            }
            const kind = KIND_BY_CHOICE[choice];
            if (!kind) return undefined;
            // `await` so failures reach the try/catch below.
            return await openCalendarReport(app, kind, currentSettings);
        }
    } catch (error) {
        console.error("Calendar Pro failed:", error);
        await alertSafely(
            app,
            `Calendar Pro failed: ${error?.message || error}`,
        );
        return undefined;
    }
}

/**
 * insertText "Monthly" (legacy calendar-pro.js): prompts for month/year
 * and inserts that month's markdown calendar at the cursor, linking daily
 * jots for the tags/first-day from the shared general settings.
 *
 * @param {object} app
 * @returns {Promise<string>} Empty string after insertion or cancellation.
 */
export async function insertMonthlyCalendar(app) {
    try {
        const now = new Date();
        const result = await app.prompt(
            "Insert a monthly calendar (tags and week start come from Calendar Pro Settings)",
            {
                inputs: [
                    {
                        label: "Month",
                        type: "select",
                        value: String(now.getMonth() + 1),
                        options: MONTH_SELECT_OPTIONS,
                    },
                    {
                        label: "Year",
                        type: "select",
                        value: String(now.getFullYear()),
                        options: yearSelectOptions(now),
                    },
                    {
                        label: "Insert calendar without links (Unchecked - Link to Daily Jot)",
                        type: "checkbox",
                    },
                ],
            },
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
                withLinks: !withoutLinks,
            },
        );
        await app.context.replaceSelection(finalContent);
        return "";
    } catch (error) {
        console.error("Calendar Pro insert failed:", error);
        await alertSafely(
            app,
            `Calendar Pro insert failed: ${error?.message || error}`,
        );
        return "";
    }
}
