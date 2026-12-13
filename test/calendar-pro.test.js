import { jest } from "@jest/globals";
import { JSDOM } from "jsdom";
import plugin from "../calendar-pro.js";
import { buildYearHtml } from "../lib/embedHtml.js";
import { SETTING_KEYS } from "../lib/constants/settings.js";
import {
    CALENDAR_THEMES,
    getTheme,
    nextTheme,
} from "../lib/constants/themes.js";
import {
    checkForTasks,
    getEmbedCacheSignature,
    getOrCreateReportNote,
    isLocalUuid,
    loadSettings,
    promptSettings,
} from "../lib/calendarApi.js";
import { normalizeEmbedDate } from "../lib/features/embedHandlers.js";
import {
    resetCalendarState,
    calendarState,
    setFetchedJots,
} from "../lib/calendarState.js";
import {
    countWords,
    createMonthlyCalendarMarkdown,
    formatDailyNoteName,
    formatMonthlyNoteName,
    formatWeeklyNoteName,
    getLastThreeMonths,
    getMonthYearHeader,
    getNotesWithDates,
    getNotesWithMonths,
    getNotesWithWeeks,
    getWeekInfo,
    getWeekNumber,
    getWeekNumberForFdow,
    getWordCountBucket,
    normalizeMonthName,
    normalizeSettings,
    parseTagsList,
    validateSettingsValues,
    validateStoredSettingsValue,
} from "../lib/utils/index.js";

function createMockApp(overrides = {}) {
    const settings = {};
    let counter = 0;
    const app = {
        settings,
        setSetting: jest.fn(async (key, val) => {
            settings[key] = String(val);
        }),
        prompt: jest.fn().mockResolvedValue([true]),
        alert: jest.fn().mockResolvedValue(undefined),
        filterNotes: jest.fn(async () => []),
        getNoteTasks: jest.fn(async () => []),
        getNoteContent: jest.fn(async () => ""),
        createNote: jest.fn(async () => `uuid-${++counter}`),
        navigate: jest.fn(async () => undefined),
        replaceNoteContent: jest.fn(async () => undefined),
        openSidebarEmbed: jest.fn(async () => true),
        openEmbed: jest.fn(async () => undefined),
        context: {
            replaceSelection: jest.fn(async () => true),
        },
        ...overrides,
    };
    return app;
}

function seedStoredSettings(app, stored) {
    app.settings[SETTING_KEYS.ALL] = JSON.stringify(stored);
}

function readStoredSettings(app) {
    return JSON.parse(app.settings[SETTING_KEYS.ALL]);
}

beforeEach(() => {
    resetCalendarState();
    jest.clearAllMocks();
});

describe("entry structure — synced appOption order", () => {
    it("exposes old.js peek (1st), old.js full year (2nd), calendar-pro notes (3rd)", () => {
        expect(Object.keys(plugin.appOption)).toEqual([
            "Single Month (Peek Viewer)",
            "Full Year (Full-Screen Viewer)",
            "Month / Quarter / Year Notes",
        ]);
        expect(typeof plugin.insertText["Monthly"]).toBe("function");
        expect(typeof plugin.renderEmbed).toBe("function");
        expect(typeof plugin.onEmbedCall).toBe("function");
        expect(typeof plugin.validateSettings).toBe("function");
    });

    it("1st option opens the peek viewer, 2nd opens the full-screen year viewer", async () => {
        const app = createMockApp();
        await plugin.appOption["Single Month (Peek Viewer)"](app);
        expect(app.openSidebarEmbed).toHaveBeenCalledWith(1, "peek");

        // openEmbed alone only registers a sidebar section; the plugin
        // page navigate is what actually displays the full-screen embed.
        app.context.pluginUUID = "plugin-uuid-1";
        await plugin.appOption["Full Year (Full-Screen Viewer)"](app);
        expect(app.openEmbed).toHaveBeenCalledWith("year");
        expect(app.navigate).toHaveBeenCalledWith(
            "https://www.amplenote.com/notes/plugins/plugin-uuid-1",
        );
    });

    it("renderEmbed builds the peek single-month and full-year views, with no shift-click flow", () => {
        const app = createMockApp();
        const peek = plugin.renderEmbed(app);
        expect(peek).toContain("flatpickr@4.6.13");
        expect(peek).toContain("peek-topbar");
        expect(peek).toContain("task-dot");
        expect(peek).toContain("peekMonthlyBtn");
        // Monthly pill sits compactly beside the month/year selector in the
        // nav row (after Next), not as a full-width row under the calendar.
        expect(peek.indexOf('id="monthNextBtn"')).toBeLessThan(
            peek.indexOf('id="peekMonthlyBtn"'),
        );
        expect(peek.indexOf('id="peekMonthlyBtn"')).toBeLessThan(
            peek.indexOf('id="datepicker"'),
        );
        // Icon-only monthly button: no text label, no Open/New state pill.
        expect(peek).not.toContain("monthlyCtaLabel");
        expect(peek).not.toContain("monthlyCtaState");
        expect(peek).toContain("width: 38px; height: 38px;");
        expect(peek).not.toContain("width: 100%; margin-top: 8px;");
        expect(peek).toContain("monthTitleBtn");
        expect(peek).toContain("monthPicker");
        expect(peek).toContain("monthGrid");
        expect(peek).toContain("100dvh");
        expect(peek).toContain("overflow-y: auto");
        expect(peek).toContain("peekTags");
        expect(peek).toContain("hint-line");
        // Hint split into two point lines (no combined em-dash sentence).
        expect(peek).toContain(
            "Click a day, week number, or the monthly button to open it</p>",
        );
        expect(peek).toContain("Missing notes ask before creating</p>");
        expect(peek).not.toContain("to open it — missing notes");
        expect(peek).toContain("peekCacheInfo");
        expect(peek).toContain("peekCacheRefreshBtn");
        expect(peek).toContain("cache-dot");
        expect(peek).toContain("seed-cache");
        expect(peek).toContain("cal-modal-backdrop");
        expect(peek).toContain("Refresh calendar data?");
        expect(peek).toContain("Refreshed today");
        // Weekday headers must out-specify flatpickr's span.flatpickr-weekday
        // default (dark translucent text) so dark themes stay readable.
        expect(peek).toContain("span.flatpickr-weekday");
        expect(peek).toContain("--cal-on-accent");
        expect(peek).not.toContain("Last refreshed:");
        expect(peek).toContain("Theme: Light Default");
        expect(peek).not.toContain("shiftPressed");

        const year = plugin.renderEmbed(app, "year");
        expect(year).toContain("year-grid");
        expect(year).toContain("yearCacheInfo");
        expect(year).toContain("yearCacheRefreshBtn");
        expect(year).toContain("seed-cache");
        expect(year).toContain("yearTitle");
        expect(year).toContain("palette");
        expect(year).not.toContain("shiftPressed");
        // Root/page scrollbar is themed like the peek shell's inner scroller
        // (the year view scrolls on the root element, not inside a shell).
        expect(year).toContain(
            "scrollbar-color: var(--cal-border) transparent",
        );
        expect(year).toContain("::-webkit-scrollbar-thumb");
        expect(year).toContain("overscroll-behavior: contain");
        expect(year).toContain("color-scheme: light");
        const darkYear = buildYearHtml({
            settings: normalizeSettings({}),
            theme: getTheme(4),
        });
        expect(darkYear).toContain("color-scheme: dark");

        // Sidebar-section re-renders without args fall back via target.
        const sectionApp = createMockApp({
            context: { renderEmbedTarget: "section" },
        });
        expect(plugin.renderEmbed(sectionApp)).toContain("year-grid");
        const peekApp = createMockApp({
            context: { renderEmbedTarget: "peekViewer" },
        });
        expect(plugin.renderEmbed(peekApp)).toContain("flatpickr@4.6.13");
    });
});

describe("general settings — start day, up to 10 tags, toggles, theme", () => {
    it("parseTagsList accepts string/array and caps at 10", () => {
        expect(parseTagsList("daily-jots, health")).toEqual([
            "daily-jots",
            "health",
        ]);
        expect(parseTagsList(["a", " b ", ""])).toEqual(["a", "b"]);
        const twelve = Array.from({ length: 12 }, (_, i) => `tag-${i}`);
        expect(parseTagsList(twelve)).toHaveLength(10);
        expect(parseTagsList(undefined)).toEqual([]);
        expect(parseTagsList(null)).toEqual([]);
        expect(parseTagsList(42)).toEqual([]);
        expect(parseTagsList("   ")).toEqual([]);
    });

    it("normalizeSettings defaults invalid fdow/theme and applies toggle defaults", () => {
        const s = normalizeSettings({ fdow: "9", tags: "", themeIndex: "99" });
        expect(s.fdow).toBe(1);
        expect(s.tags).toEqual(["daily-jots"]);
        expect(s.highlightWeekends).toBe(true);
        expect(s.showWordCountDots).toBe(false);
        expect(s.showTaskIndicators).toBe(true);
        expect(s.themeIndex).toBe(3); // 99 % 8
    });

    it("loadSettings reads the single JSON setting, defaults when absent/invalid", () => {
        const app = createMockApp();
        seedStoredSettings(app, { fdow: 7, tags: ["-daily"] });
        expect(loadSettings(app).fdow).toBe(7);
        expect(loadSettings(app).tags).toEqual(["-daily"]);

        app.settings[SETTING_KEYS.ALL] = "{broken";
        expect(loadSettings(app).tags).toEqual(["daily-jots"]);
    });

    it("promptSettings saves fdow + max-10 tags + all toggles and reports changes", async () => {
        const app = createMockApp();
        const manyTags = Array.from({ length: 12 }, (_, i) => `tag-${i}`).join(
            ",",
        );
        app.prompt.mockResolvedValue(["7", manyTags, false, true, false]);

        const { status, settings } = await promptSettings(app);
        expect(status).toBe("changed");
        expect(settings.fdow).toBe(7);
        expect(settings.tags).toHaveLength(10);
        expect(settings.highlightWeekends).toBe(false);
        expect(settings.showWordCountDots).toBe(true);
        expect(settings.showTaskIndicators).toBe(false);
        const stored = readStoredSettings(app);
        expect(Object.keys(app.settings)).toEqual([SETTING_KEYS.ALL]);
        expect(stored.tags).toHaveLength(10);
        expect(stored.highlightWeekends).toBe(false);
        expect(stored.showWordCountDots).toBe(true);
        expect(stored.showTaskIndicators).toBe(false);

        const inputs = app.prompt.mock.calls[0][1].inputs;
        expect(inputs[1].limit).toBe(10);
        expect(inputs[2].type).toBe("checkbox");
        expect(inputs[3].type).toBe("checkbox");
        expect(inputs[4].type).toBe("checkbox");
    });

    it("validateSettings validates the single JSON setting value", () => {
        expect(
            plugin.validateSettings(
                {},
                {
                    [SETTING_KEYS.ALL]: JSON.stringify({
                        fdow: 1,
                        tags: ["daily-jots"],
                    }),
                },
            ),
        ).toBeNull();
        expect(
            plugin.validateSettings({}, { [SETTING_KEYS.ALL]: "{broken" })[0],
        ).toMatch(/valid JSON/);
        const [fdowVerdict] = validateSettingsValues({
            fdow: "9",
            tags: "daily-jots",
        });
        expect(fdowVerdict).toMatch(/between 1 and 7/);
    });

    it("validateStoredSettingsValue handles empty and non-object JSON", () => {
        expect(validateStoredSettingsValue("")).toBeNull();
        expect(validateStoredSettingsValue(undefined)).toBeNull();
        expect(validateStoredSettingsValue("[]")[0]).toMatch(/valid JSON/);
        expect(validateStoredSettingsValue('"just a string"')[0]).toMatch(
            /valid JSON/,
        );
        expect(
            validateStoredSettingsValue(
                JSON.stringify({ fdow: 9, tags: ["daily-jots"] }),
            )[0],
        ).toMatch(/between 1 and 7/);
    });

    it("has 4 light then 4 dark themes and cycles with wrap-around", () => {
        expect(CALENDAR_THEMES).toHaveLength(8);
        expect(
            CALENDAR_THEMES.slice(0, 4).every((t) => t.mode === "light"),
        ).toBe(true);
        expect(CALENDAR_THEMES.slice(4).every((t) => t.mode === "dark")).toBe(
            true,
        );
        expect(nextTheme(0)).toMatchObject({ index: 1 });
        expect(nextTheme(7)).toMatchObject({
            index: 0,
            theme: { name: "Light Default" },
        });
        expect(getTheme("bogus").name).toBe("Light Default");
    });

    it("every theme keeps text contrast readable (regression: barely-visible muted/no-jot)", () => {
        const luminance = (hex) => {
            const channels = [1, 3, 5].map(
                (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
            );
            const [r, g, b] = channels.map((v) =>
                v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4),
            );
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const contrast = (a, b) => {
            const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
            return (hi + 0.05) / (lo + 0.05);
        };
        for (const theme of CALENDAR_THEMES) {
            const v = theme.vars;
            expect(
                contrast(v["--cal-muted"], v["--cal-surface"]),
            ).toBeGreaterThanOrEqual(4.5);
            expect(
                contrast(v["--cal-nojot"], v["--cal-surface"]),
            ).toBeGreaterThanOrEqual(3.0);
            expect(
                contrast(v["--cal-weekend"], v["--cal-weekend-bg"]),
            ).toBeGreaterThanOrEqual(4.5);
            expect(
                contrast(v["--cal-text"], v["--cal-bg"]),
            ).toBeGreaterThanOrEqual(7);
            // Text sitting on accent/selected backgrounds (bold, large-ish
            // controls): dark themes use dark text on their light accents.
            expect(
                contrast(v["--cal-on-accent"], v["--cal-accent"]),
            ).toBeGreaterThanOrEqual(3);
            expect(
                contrast(v["--cal-selected-text"], v["--cal-selected-bg"]),
            ).toBeGreaterThanOrEqual(3);
        }
    });
});

describe("pure date/note-name utilities", () => {
    it("parses daily, weekly, and monthly jot names (ordinals and abbreviations)", () => {
        expect(
            getNotesWithDates([{ uuid: "a", name: "February 3rd, 2026" }])[0],
        ).toMatchObject({
            day: "3",
            month: "February",
            year: "2026",
            type: "daily",
        });
        expect(
            getNotesWithDates([{ uuid: "b", name: "Feb 3 2026" }])[0].month,
        ).toBe("February");
        expect(
            getNotesWithWeeks([{ uuid: "w", name: "Week 12 of 2026" }])[0],
        ).toMatchObject({ week: "12", year: "2026", type: "weekly" });
        expect(
            getNotesWithMonths([
                { uuid: "m", name: "Month of February, 2026" },
            ])[0],
        ).toMatchObject({ month: "February", year: "2026", type: "monthly" });
    });

    it("formats creation names and counts words comparatively", () => {
        const d = new Date(2026, 1, 3);
        expect(formatDailyNoteName(d)).toBe("February 3, 2026");
        expect(formatWeeklyNoteName(12, 2026)).toBe("Week 12 of 2026");
        expect(formatMonthlyNoteName(d)).toBe("Month of February, 2026");
        expect(
            countWords("# Title\n\nHello **bold** [link](https://x) world"),
        ).toBe(5);
        expect(countWords(null)).toBe(0);
        expect(countWords("")).toBe(0);
        expect(countWords(42)).toBe(0);
        expect(getWordCountBucket(0, 100)).toBe(0);
        expect(getWordCountBucket(10, 100)).toBe(1);
        expect(getWordCountBucket(100, 100)).toBe(4);
    });

    it("computes last-three-months across year boundaries and week numbers", () => {
        expect(getLastThreeMonths(new Date(2026, 0, 15))).toEqual([
            { month: 1, year: 2026 },
            { month: 12, year: 2025 },
            { month: 11, year: 2025 },
        ]);
        expect(getWeekNumber(new Date(2026, 0, 1), true)).toBe(1);
        expect(
            getWeekNumberForFdow(new Date(2026, 0, 4), 7),
        ).toBeGreaterThanOrEqual(1);
    });

    it("builds the markdown month table with week numbers and daily links", () => {
        const jots = new Map([["3", { uuid: "u1" }]]);
        const sundayStart = createMonthlyCalendarMarkdown(jots, "2-2026", {
            fdow: 7,
        });
        expect(sundayStart).toContain("CW");
        expect(sundayStart).toContain(
            "[3](https://www.amplenote.com/notes/u1)",
        );
        expect(sundayStart).toContain("|S|M|T|W|T|F|S|");

        const mondayStart = createMonthlyCalendarMarkdown(new Map(), "2-2026", {
            fdow: 1,
        });
        expect(mondayStart).toContain("|M|T|W|T|F|S|S|");
    });
});

describe("embed fetch/draw — word-count dots data", () => {
    async function fetchWithDots(app) {
        seedStoredSettings(app, {
            tags: ["daily-jots"],
            showWordCountDots: true,
        });
        app.filterNotes.mockImplementation(async ({ query }) => {
            if (query) return [];
            return [
                { uuid: "u-long", name: "February 3, 2026" },
                { uuid: "u-short", name: "February 4, 2026" },
            ];
        });
        app.getNoteContent.mockImplementation(async ({ uuid }) =>
            uuid === "u-long" ? "word ".repeat(100) : "word ".repeat(10),
        );
        return plugin.onEmbedCall(app, "fetch", "2026-02-01");
    }

    it("fetches jots with word counts and reports the comparative max in draw", async () => {
        const app = createMockApp();
        const fetched = await fetchWithDots(app);
        expect(fetched).toMatchObject({ jotsCount: 2, maxWordCount: 100 });

        expect(
            await plugin.onEmbedCall(app, "draw", new Date(2026, 1, 3)),
        ).toEqual([true, "none", 100, 100, 0, 0]);
        expect(
            await plugin.onEmbedCall(app, "draw", new Date(2026, 1, 4)),
        ).toEqual([true, "none", 10, 100, 0, 0]);
        const missing = await plugin.onEmbedCall(
            app,
            "draw",
            new Date(2026, 1, 5),
        );
        expect(missing[0]).toBe(false);
    });

    it("cycle-theme advances and persists the shared theme index", async () => {
        const app = createMockApp();
        seedStoredSettings(app, { themeIndex: 7 });
        const result = await plugin.onEmbedCall(app, "cycle-theme");
        expect(result).toMatchObject({ index: 0, name: "Light Default" });
        expect(readStoredSettings(app).themeIndex).toBe(0);
    });

    it("showTaskIndicators off skips getNoteTasks entirely", async () => {
        const app = createMockApp();
        seedStoredSettings(app, {
            tags: ["daily-jots"],
            showTaskIndicators: false,
        });
        app.filterNotes.mockImplementation(async ({ query }) =>
            query ? [] : [{ uuid: "u1", name: "February 3, 2026" }],
        );

        await plugin.onEmbedCall(app, "fetch", "2026-02-01");
        expect(app.getNoteTasks).not.toHaveBeenCalled();

        const drawn = await plugin.onEmbedCall(
            app,
            "draw",
            new Date(2026, 1, 3),
        );
        expect(drawn[0]).toBe(true);
        expect(drawn[1]).toBeUndefined();
    });

    it("draw reports open/total task counts for hover tooltips", async () => {
        const app = createMockApp();
        seedStoredSettings(app, { tags: ["daily-jots"] });
        app.filterNotes.mockImplementation(async ({ query }) =>
            query ? [] : [{ uuid: "u1", name: "February 3, 2026" }],
        );
        app.getNoteTasks.mockResolvedValue([
            {},
            { completedAt: 1 },
            { dismissedAt: 1 },
            {},
        ]);

        await plugin.onEmbedCall(app, "fetch", "2026-02-01");
        const drawn = await plugin.onEmbedCall(
            app,
            "draw",
            new Date(2026, 1, 3),
        );
        // Dismissed tasks are excluded from the total: 4 tasks - 1 dismissed.
        expect(drawn).toEqual([true, "some", 0, 0, 2, 3]);
    });

    it("fetch stamps cache metadata and cache-snapshot echoes the same refresh", async () => {
        const app = createMockApp();
        const fetched = await fetchWithDots(app);
        expect(fetched.refreshedAt).toEqual(expect.any(Number));
        expect(fetched.signature).toBe("daily-jots|1|1");
        expect(fetched.year).toBe(2026);

        const snapshot = await plugin.onEmbedCall(app, "cache-snapshot");
        expect(snapshot.refreshedAt).toBe(fetched.refreshedAt);
        expect(snapshot.signature).toBe("daily-jots|1|1");
        expect(snapshot.year).toBe(2026);
        expect(snapshot.jots).toHaveLength(2);
        expect(snapshot.maxWordCount).toBe(100);
    });

    it("seed-cache populates host state from the browser cache without fetching; identical re-seed is a no-op", async () => {
        const app = createMockApp();
        // The host only accepts a payload whose signature matches its settings.
        seedStoredSettings(app, {
            tags: ["daily-jots"],
            showWordCountDots: true,
        });
        const payload = {
            jots: [
                {
                    day: 3,
                    month: "February",
                    year: 2026,
                    uuid: "u-cached",
                    hasTasks: "some",
                    openTaskCount: 1,
                    totalTaskCount: 4,
                    wordCount: 42,
                },
            ],
            weekJots: [],
            monthJots: [],
            refreshedAt: 123456789,
            signature: "daily-jots|1|1",
            year: 2026,
        };

        const seeded = await plugin.onEmbedCall(app, "seed-cache", payload);
        expect(seeded).toMatchObject({
            applied: true,
            jotsCount: 1,
            maxWordCount: 42,
            refreshedAt: 123456789,
            signature: "daily-jots|1|1",
            year: 2026,
        });
        expect(app.filterNotes).not.toHaveBeenCalled();

        // Draw/navigation data resolves from the seeded state alone.
        expect(
            await plugin.onEmbedCall(app, "draw", new Date(2026, 1, 3)),
        ).toEqual([true, "some", 42, 42, 1, 4]);

        const again = await plugin.onEmbedCall(app, "seed-cache", payload);
        expect(again.applied).toBe(false);
    });
});

describe("single-click navigate/create with confirmation", () => {
    it("navigates to an existing daily note without prompting or creating", async () => {
        const app = createMockApp();
        calendarState.jots.push({
            day: 3,
            month: "February",
            year: 2026,
            uuid: "u1",
            hasTasks: "none",
            type: "daily",
        });

        const result = await plugin.onEmbedCall(
            app,
            "navigate",
            new Date(2026, 1, 3),
            false,
            "February 3, 2026",
        );
        expect(result).toMatchObject({ uuid: "u1", created: false });
        expect(app.createNote).not.toHaveBeenCalled();
        expect(app.prompt).not.toHaveBeenCalled();
        expect(app.navigate).toHaveBeenCalledWith(
            "https://www.amplenote.com/notes/u1",
        );
    });

    it("creates a missing daily note (date name + selected tags) only after confirmation", async () => {
        const app = createMockApp();
        seedStoredSettings(app, { tags: ["daily-jots", "health"] });
        app.prompt.mockResolvedValue([true]);

        const result = await plugin.onEmbedCall(
            app,
            "navigate",
            "2026-02-05",
            false,
            "February 5, 2026",
        );
        expect(result.created).toBe(true);
        expect(app.createNote).toHaveBeenCalledWith("February 5, 2026", [
            "daily-jots",
            "health",
        ]);
        expect(calendarState.jots).toHaveLength(1);
    });

    it("does not create when the confirmation prompt is declined or cancelled", async () => {
        const app = createMockApp();
        app.prompt.mockResolvedValue([false]);
        expect(
            await plugin.onEmbedCall(app, "navigate", "2026-02-05", false, ""),
        ).toMatchObject({ cancelled: true });

        app.prompt.mockResolvedValue(null);
        expect(
            await plugin.onEmbedCall(app, "navigate", "2026-02-06", false, ""),
        ).toMatchObject({ cancelled: true });
        expect(app.createNote).not.toHaveBeenCalled();
    });

    it("creates weekly and monthly notes with appropriate names and selected tags", async () => {
        const app = createMockApp();
        seedStoredSettings(app, { tags: ["daily-jots"] });
        app.prompt.mockResolvedValue([true]);

        await plugin.onEmbedCall(
            app,
            "navigate-week",
            new Date(2026, 1, 1),
            false,
            "7",
        );
        // The week + week-year are derived from the row date; the legacy
        // week-number argument is ignored.
        const weekInfo = getWeekInfo(new Date(2026, 1, 1), 1);
        expect(app.createNote).toHaveBeenCalledWith(
            `Week ${weekInfo.week} of ${weekInfo.weekYear}`,
            ["daily-jots"],
        );

        await plugin.onEmbedCall(
            app,
            "navigate-month",
            new Date(2026, 1, 1),
            false,
        );
        expect(app.createNote).toHaveBeenCalledWith("Month of February, 2026", [
            "daily-jots",
        ]);
    });
});

describe("markdown Calendar Pro notes (single appOption prompt)", () => {
    it("choice prompt offers month/quarter/year/settings; month opens the cached report note", async () => {
        const app = createMockApp();
        const now = new Date();
        const monthName = [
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
        ][now.getMonth()];
        app.prompt.mockResolvedValue(["month"]);
        // Tag-only fetches (undefined query) return the daily jots; the
        // report-note lookup (a different query) returns nothing.
        app.filterNotes.mockImplementation(async ({ query }) =>
            !query || query.includes(monthName)
                ? [
                      {
                          uuid: "u-today",
                          name: `${monthName} 3, ${now.getFullYear()}`,
                      },
                  ]
                : [],
        );

        const uuid =
            await plugin.appOption["Month / Quarter / Year Notes"](app);
        expect(typeof uuid).toBe("string");

        const choiceInputs = app.prompt.mock.calls[0][1].inputs;
        expect(choiceInputs[0].options.map((o) => o.value)).toEqual([
            "month",
            "quarter",
            "year",
            "settings",
        ]);

        expect(app.createNote).toHaveBeenCalledWith("Calendar Pro: Monthly", [
            "-reports/-calendar-pro",
        ]);
        const content = app.replaceNoteContent.mock.calls[0][1];
        expect(content).toContain("Monthly");
        expect(content).toContain(
            `[3](https://www.amplenote.com/notes/u-today)`,
        );
        expect(app.navigate).toHaveBeenCalledWith(
            `https://www.amplenote.com/notes/${uuid}`,
        );
    });

    it("Settings choice edits general settings, then returns to the choice prompt", async () => {
        const app = createMockApp();
        const promptQueue = [
            ["settings"],
            ["1", "daily-jots", true, false, true],
            ["year"],
        ];
        app.prompt.mockImplementation(async () => promptQueue.shift());

        await plugin.appOption["Month / Quarter / Year Notes"](app);
        expect(app.prompt).toHaveBeenCalledTimes(3);
        expect(readStoredSettings(app).tags).toEqual(["daily-jots"]);
        const yearlyContent = app.replaceNoteContent.mock.calls[0][1];
        expect(yearlyContent.match(/Yearly/g)).toHaveLength(12);
    });

    it("insertText Monthly inserts the chosen month at the cursor using shared settings", async () => {
        const app = createMockApp();
        app.prompt.mockResolvedValue(["2", "2026", false]);

        await plugin.insertText["Monthly"](app);
        const inserted = app.context.replaceSelection.mock.calls[0][0];
        expect(inserted).toContain("Calendar (February-2026): Monthly");
        expect(inserted).toContain('"cycleColor":"31"');
    });
});

describe("refactor hardening — invalid dates, failed calls, prompt errors", () => {
    it("invalid embed dates never fall back to today (no wrong-note creation)", async () => {
        const app = createMockApp();
        const drawResult = await plugin.onEmbedCall(app, "draw", "not-a-date");
        expect(drawResult[0]).toBe(false);

        expect(
            await plugin.onEmbedCall(app, "navigate", "not-a-date", false, ""),
        ).toMatchObject({ cancelled: true });
        // The legacy empty week-number no longer cancels: the week is derived
        // from the date. An invalid date still cancels.
        expect(
            await plugin.onEmbedCall(
                app,
                "navigate-week",
                "not-a-date",
                false,
                "",
            ),
        ).toMatchObject({ cancelled: true });
        expect(app.createNote).not.toHaveBeenCalled();
    });

    it("a failing fetch returns cached counts instead of rejecting to the embed", async () => {
        const app = createMockApp();
        app.filterNotes.mockRejectedValue(new Error("network down"));
        const consoleSpy = jest
            .spyOn(console, "error")
            .mockImplementation(() => {});
        try {
            const result = await plugin.onEmbedCall(app, "fetch", "2026-02-01");
            expect(result).toMatchObject({
                jotsCount: 0,
                weekJotsCount: 0,
                monthJotsCount: 0,
            });
        } finally {
            consoleSpy.mockRestore();
        }
    });

    it("a throwing confirmation prompt cancels creation instead of propagating", async () => {
        const app = createMockApp();
        app.prompt.mockRejectedValue(new Error("prompt exploded"));
        const consoleSpy = jest
            .spyOn(console, "error")
            .mockImplementation(() => {});
        try {
            const result = await plugin.onEmbedCall(
                app,
                "navigate",
                "2026-02-05",
                false,
                "",
            );
            expect(result).toMatchObject({ cancelled: true });
        } finally {
            consoleSpy.mockRestore();
        }
        expect(app.createNote).not.toHaveBeenCalled();
    });

    it("draw-year returns one batched, year-filtered patch for the year view", async () => {
        const app = createMockApp();
        setFetchedJots({
            jots: [
                {
                    day: "3",
                    month: "February",
                    year: "2026",
                    uuid: "u1",
                    hasTasks: "some",
                    wordCount: 50,
                    type: "daily",
                },
                {
                    day: "4",
                    month: "March",
                    year: "2025",
                    uuid: "u2",
                    hasTasks: "none",
                    wordCount: 10,
                    type: "daily",
                },
            ],
            weekJots: [
                {
                    week: "7",
                    year: "2026",
                    uuid: "w1",
                    hasTasks: "none",
                    type: "weekly",
                },
            ],
            monthJots: [
                {
                    month: "February",
                    year: "2026",
                    uuid: "m1",
                    hasTasks: "done",
                    type: "monthly",
                },
            ],
        });

        const patch = await plugin.onEmbedCall(app, "draw-year", "2026-06-01");
        expect(patch.year).toBe(2026);
        expect(patch.maxWordCount).toBe(50);
        expect(patch.daily).toEqual([
            {
                day: 3,
                month: "February",
                year: 2026,
                hasTasks: "some",
                openTaskCount: 0,
                totalTaskCount: 0,
                wordCount: 50,
            },
        ]);
        expect(patch.weekly).toHaveLength(1);
        expect(patch.monthly).toEqual([
            {
                month: "February",
                year: 2026,
                hasTasks: "done",
                openTaskCount: 0,
                totalTaskCount: 0,
            },
        ]);
    });
});

describe("year view runtime — batched patch rendering (jsdom)", () => {
    it("renders 12 months from a single draw-year call with weekends, dots, and click navigation", async () => {
        const year = new Date().getFullYear();
        const calls = [];
        const html = buildYearHtml({
            settings: normalizeSettings({
                fdow: "1",
                highlightWeekends: "true",
                showWordCountDots: "true",
            }),
            theme: getTheme(0),
        });
        const dom = new JSDOM(html, {
            runScripts: "dangerously",
            url: "https://www.amplenote.com",
            beforeParse(window) {
                window.callAmplenotePlugin = async (name, ...args) => {
                    calls.push([name, ...args]);
                    if (name === "fetch") return {};
                    if (name === "draw-year") {
                        return {
                            year,
                            maxWordCount: 100,
                            daily: [
                                {
                                    day: 3,
                                    month: "February",
                                    year,
                                    hasTasks: "some",
                                    openTaskCount: 2,
                                    totalTaskCount: 5,
                                    wordCount: 50,
                                },
                                {
                                    day: 4,
                                    month: "February",
                                    year,
                                    hasTasks: "none",
                                    openTaskCount: 0,
                                    totalTaskCount: 0,
                                    wordCount: 10,
                                },
                            ],
                            weekly: [
                                {
                                    week: "7",
                                    year,
                                    hasTasks: "none",
                                    openTaskCount: 0,
                                    totalTaskCount: 0,
                                },
                            ],
                            monthly: [
                                {
                                    month: "February",
                                    year,
                                    hasTasks: "done",
                                    openTaskCount: 0,
                                    totalTaskCount: 3,
                                },
                            ],
                        };
                    }
                    return null;
                };
            },
        });

        try {
            await new Promise((resolve) => setTimeout(resolve, 150));
            const doc = dom.window.document;
            expect(doc.querySelectorAll(".yr-month")).toHaveLength(12);
            expect(doc.querySelectorAll(".yr-month.current")).toHaveLength(1);
            expect(doc.querySelector(".month-badge")?.textContent).toBe("NOW");
            expect(doc.querySelectorAll(".month-index")).toHaveLength(12);
            expect(doc.querySelector(".month-index")?.textContent).toBe("01");
            expect(doc.querySelector("#yearSummary")?.textContent).toBe(
                `2 daily · 1 weekly · 1 monthly notes in ${year}`,
            );
            expect(doc.querySelectorAll(".yr-day .wc-dot")).toHaveLength(2);
            expect(doc.querySelectorAll(".task-dot")).toHaveLength(2);
            const feb3ForTooltip = doc.querySelector(
                `.yr-day[title^="February 3, ${year}"]`,
            );
            expect(feb3ForTooltip.getAttribute("title")).toContain("50 words");
            expect(feb3ForTooltip.getAttribute("title")).toContain(
                "2 open tasks · 5 total",
            );
            expect(calls.filter((c) => c[0] === "draw")).toHaveLength(0);
            expect(calls.filter((c) => c[0] === "draw-year")).toHaveLength(1);

            let expectedWeekends = 0;
            for (let m = 0; m < 12; m++) {
                const days = new Date(year, m + 1, 0).getDate();
                for (let d = 1; d <= days; d++) {
                    const dow = new Date(year, m, d).getDay();
                    if (dow === 0 || dow === 6) expectedWeekends += 1;
                }
            }
            expect(doc.querySelectorAll(".yr-day.weekend")).toHaveLength(
                expectedWeekends,
            );

            calls.length = 0;
            const feb3 = doc.querySelector(
                `.yr-day[title^="February 3, ${year}"]`,
            );
            expect(feb3).not.toBeNull();
            feb3.dispatchEvent(
                new dom.window.MouseEvent("click", { bubbles: true }),
            );
            await new Promise((resolve) => setTimeout(resolve, 50));
            expect(calls[0]).toEqual([
                "navigate",
                `${year}-02-03`,
                false,
                `February 3, ${year}`,
            ]);

            // Keyboard activation: Enter on any day cell clicks it, but the
            // grid uses a roving tabindex (one tab stop, arrows move focus).
            expect(feb3.getAttribute("tabindex")).toBe("-1");
            expect(feb3.getAttribute("role")).toBe("button");
            const focusedDay = doc.querySelector('.yr-day[tabindex="0"]');
            expect(focusedDay).not.toBeNull();
            expect(doc.querySelectorAll('.yr-day[tabindex="0"]')).toHaveLength(
                1,
            );
            focusedDay.focus();
            focusedDay.dispatchEvent(
                new dom.window.KeyboardEvent("keydown", {
                    key: "ArrowRight",
                    bubbles: true,
                }),
            );
            expect(doc.activeElement.getAttribute("tabindex")).toBe("0");
            expect(focusedDay.getAttribute("tabindex")).toBe("-1");
            calls.length = 0;
            feb3.dispatchEvent(
                new dom.window.KeyboardEvent("keydown", {
                    key: "Enter",
                    bubbles: true,
                }),
            );
            await new Promise((resolve) => setTimeout(resolve, 50));
            expect(calls[0][0]).toBe("navigate");

            // Year picker: title toggles a 12-year chip strip; picking a
            // chip jumps straight to that year in one click.
            doc.querySelector("#yearTitleBtn").dispatchEvent(
                new dom.window.MouseEvent("click", { bubbles: true }),
            );
            await new Promise((resolve) => setTimeout(resolve, 20));
            expect(doc.querySelector("#yearPicker").hidden).toBe(false);
            // Focus moves into the panel so Escape works immediately.
            expect(doc.activeElement.classList.contains("year-chip")).toBe(
                true,
            );
            const chips = [...doc.querySelectorAll(".year-chip")];
            expect(chips).toHaveLength(12);
            calls.length = 0;
            chips
                .find((c) => c.textContent === String(year + 2))
                .dispatchEvent(
                    new dom.window.MouseEvent("click", { bubbles: true }),
                );
            await new Promise((resolve) => setTimeout(resolve, 80));
            expect(doc.querySelector("#yearTitle").textContent).toBe(
                String(year + 2),
            );
            expect(doc.querySelector("#yearPicker").hidden).toBe(true);
            expect(
                calls.some(
                    (c) => c[0] === "draw-year" && c[1] === `${year + 2}-01-01`,
                ),
            ).toBe(true);
        } finally {
            dom.window.close();
        }
    });

    it("serves the year view from the browser cache (no fetch on open) and gates Refresh behind a warning pop-up", async () => {
        const year = new Date().getFullYear();
        const settings = normalizeSettings({
            fdow: "1",
            highlightWeekends: "true",
            showWordCountDots: "true",
        });
        const signature = getEmbedCacheSignature(settings);
        const refreshedAt = Date.now(); // today -> green freshness dot
        const seededCache = {
            version: 2,
            signature,
            refreshedAt,
            maxWordCount: 100,
            daily: [
                {
                    day: 3,
                    month: "February",
                    year,
                    uuid: "u-cached",
                    hasTasks: "some",
                    openTaskCount: 2,
                    totalTaskCount: 5,
                    wordCount: 50,
                },
            ],
            weekly: [
                {
                    week: "7",
                    year,
                    hasTasks: "done",
                    openTaskCount: 0,
                    totalTaskCount: 3,
                },
            ],
            monthly: [
                {
                    month: "February",
                    year,
                    hasTasks: "done",
                    openTaskCount: 0,
                    totalTaskCount: 3,
                },
            ],
        };
        const calls = [];
        const html = buildYearHtml({ settings, theme: getTheme(0) });
        const dom = new JSDOM(html, {
            runScripts: "dangerously",
            url: "https://www.amplenote.com",
            beforeParse(window) {
                window.localStorage.setItem(
                    "calendarPro.cache.v2",
                    JSON.stringify(seededCache),
                );
                window.callAmplenotePlugin = async (name, ...args) => {
                    calls.push([name, ...args]);
                    if (name === "draw-year") {
                        return {
                            year,
                            maxWordCount: 100,
                            daily: seededCache.daily,
                            weekly: seededCache.weekly,
                            monthly: seededCache.monthly,
                        };
                    }
                    return null;
                };
            },
        });

        try {
            await new Promise((resolve) => setTimeout(resolve, 150));
            const doc = dom.window.document;
            expect(doc.querySelectorAll(".yr-month")).toHaveLength(12);
            // Cache hit: seeded once, never fetched from Amplenote.
            expect(calls.filter((c) => c[0] === "fetch")).toHaveLength(0);
            const seedCalls = calls.filter((c) => c[0] === "seed-cache");
            expect(seedCalls).toHaveLength(1);
            expect(seedCalls[0][1]).toMatchObject({
                signature,
                refreshedAt,
                year,
            });
            expect(seedCalls[0][1].jots).toHaveLength(1);
            expect(doc.querySelector("#yearCacheInfo").textContent).toContain(
                "Refreshed today",
            );
            expect(
                doc.querySelector(".cache-dot").classList.contains("is-today"),
            ).toBe(true);

            // Refresh is gated behind the warning pop-up; cancelling is a no-op.
            doc.querySelector("#refreshBtn").dispatchEvent(
                new dom.window.MouseEvent("click", { bubbles: true }),
            );
            await new Promise((resolve) => setTimeout(resolve, 30));
            const backdrop = doc.querySelector(".cal-modal-backdrop");
            expect(backdrop).not.toBeNull();
            expect(backdrop.textContent).toContain("may take a few moments");
            expect(backdrop.textContent).toContain(
                "how many notes match your tags",
            );
            doc.querySelector(".cal-modal-cancel").dispatchEvent(
                new dom.window.MouseEvent("click", { bubbles: true }),
            );
            await new Promise((resolve) => setTimeout(resolve, 30));
            expect(doc.querySelector(".cal-modal-backdrop")).toBeNull();
            expect(calls.filter((c) => c[0] === "fetch")).toHaveLength(0);

            // Confirming (via the footer pill's own Refresh button) runs
            // exactly one fetch, then the pop-up closes.
            doc.querySelector("#yearCacheRefreshBtn").dispatchEvent(
                new dom.window.MouseEvent("click", { bubbles: true }),
            );
            await new Promise((resolve) => setTimeout(resolve, 30));
            doc.querySelector(".cal-modal-confirm").dispatchEvent(
                new dom.window.MouseEvent("click", { bubbles: true }),
            );
            await new Promise((resolve) => setTimeout(resolve, 150));
            expect(calls.filter((c) => c[0] === "fetch")).toHaveLength(1);
            expect(doc.querySelector(".cal-modal-backdrop")).toBeNull();
        } finally {
            dom.window.close();
        }
    });
});

describe("audit fixes — regressions", () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const readReportNotes = (app) =>
        JSON.parse(app.settings[SETTING_KEYS.REPORT_NOTES] || "{}");

    it("week info never crashes and pairs boundary weeks with the correct week-year", () => {
        expect(getWeekInfo(new Date(2025, 11, 29), 1)).toEqual({
            week: 1,
            weekYear: 2026,
        });
        expect(getWeekInfo(new Date(2025, 11, 29), 7)).toEqual({
            week: 53,
            weekYear: 2025,
        });
        expect(getWeekInfo(new Date(2026, 0, 4), 7)).toEqual({
            week: 1,
            weekYear: 2026,
        });
        expect(getWeekInfo(new Date(2026, 1, 4), 3)).toEqual({
            week: 6,
            weekYear: 2026,
        });

        for (let fdow = 1; fdow <= 7; fdow += 1) {
            [
                new Date(2015, 0, 1),
                new Date(2020, 11, 31),
                new Date(2025, 11, 28),
                new Date(2026, 0, 1),
                new Date(2031, 11, 29),
            ].forEach((date) => {
                let info;
                expect(() => {
                    info = getWeekInfo(date, fdow);
                }).not.toThrow();
                expect(info.week).toBeGreaterThanOrEqual(1);
                expect(info.week).toBeLessThanOrEqual(53);
            });
        }
    });

    it("markdown week labels follow each row, including a mid-week month start", () => {
        const labels = (monthYear) =>
            createMonthlyCalendarMarkdown(new Map(), monthYear, { fdow: 1 })
                .trim()
                .split("\n")
                .slice(3)
                .map((line) => line.split("|")[1]);
        // Feb 2026 starts Sunday (6 leading blanks): the second row must be
        // CW6, not a repeat of CW5.
        expect(labels("2-2026")).toEqual(["CW5", "CW6", "CW7", "CW8", "CW9"]);
        expect(labels("9-2026")).toEqual([
            "CW36",
            "CW37",
            "CW38",
            "CW39",
            "CW40",
        ]);
    });

    it("weekly boundary navigation and drawing use the week-year", async () => {
        const app = createMockApp();
        seedStoredSettings(app, { tags: ["daily-jots"], fdow: 1 });
        app.prompt.mockResolvedValue([true]);

        const result = await plugin.onEmbedCall(
            app,
            "navigate-week",
            new Date(2025, 11, 29),
            false,
            "53",
        );
        expect(result.created).toBe(true);
        expect(app.createNote).toHaveBeenCalledWith("Week 1 of 2026", [
            "daily-jots",
        ]);

        setFetchedJots({
            weekJots: [
                {
                    week: "1",
                    year: 2026,
                    uuid: "w1",
                    hasTasks: "some",
                    openTaskCount: 1,
                    totalTaskCount: 2,
                },
            ],
        });
        expect(
            await plugin.onEmbedCall(
                app,
                "draw-week",
                new Date(2025, 11, 29),
                false,
                "53",
            ),
        ).toEqual([true, "some", 1, 2]);
    });

    it("invalid ISO dates are rejected instead of rolling over", () => {
        expect(normalizeEmbedDate("2026-02-30")).toBeNull();
        expect(normalizeEmbedDate("2026-13-01")).toBeNull();
        expect(normalizeEmbedDate("2026-00-10")).toBeNull();
        expect(normalizeEmbedDate("2026-02-03")).toEqual(new Date(2026, 1, 3));
    });

    it("date-name parsing ignores month-prefixed words and multi-date titles", () => {
        [
            "Marketing plan 3 2026",
            "Janitor training 5 2026",
            "Marathon 4 2026",
            "February 3, 2026 to March 5, 2026",
        ].forEach((name) => {
            expect(getNotesWithDates([{ uuid: "x", name }])).toEqual([]);
        });
        expect(
            getNotesWithDates([{ uuid: "y", name: "Sept 5, 2026" }])[0],
        ).toMatchObject({ month: "September", day: "5", year: "2026" });
        expect(normalizeMonthName("Sept")).toBe("September");
    });

    it("promptSettings rejects invalid tags, reports toggle changes, and preserves unknown fields", async () => {
        const app = createMockApp();
        seedStoredSettings(app, {
            fdow: 1,
            tags: ["daily-jots"],
            highlightWeekends: true,
            showWordCountDots: false,
            showTaskIndicators: true,
            customField: "keep",
        });

        app.prompt.mockResolvedValue(["1", "bad tag", true, false, true]);
        const rejected = await promptSettings(app);
        expect(rejected.status).toBe("canceled");
        expect(app.alert).toHaveBeenCalled();
        expect(loadSettings(app).tags).toEqual(["daily-jots"]);

        app.prompt.mockResolvedValue(["1", "daily-jots", false, true, true]);
        const toggled = await promptSettings(app);
        expect(toggled.status).toBe("updated");
        expect(loadSettings(app).showWordCountDots).toBe(true);
        expect(readStoredSettings(app).customField).toBe("keep");
    });

    it("creation requires an explicit true confirmation", async () => {
        const app = createMockApp();
        for (const value of [[], 0, [false], "true"]) {
            app.prompt.mockResolvedValue(value);
            expect(
                await plugin.onEmbedCall(
                    app,
                    "navigate",
                    "2026-02-05",
                    false,
                    "",
                ),
            ).toMatchObject({ cancelled: true });
        }
        expect(app.createNote).not.toHaveBeenCalled();
    });

    it("seed-cache rejects stale signatures and drops temporary local UUIDs", async () => {
        const app = createMockApp();
        seedStoredSettings(app, { tags: ["daily-jots"] });
        const payload = {
            jots: [
                {
                    day: 3,
                    month: "February",
                    year: 2026,
                    uuid: "local-abc",
                    wordCount: 10,
                },
            ],
            weekJots: [],
            monthJots: [],
            refreshedAt: 1,
            signature: "other|0|1",
            year: 2026,
        };

        const rejectedSeed = await plugin.onEmbedCall(
            app,
            "seed-cache",
            payload,
        );
        expect(rejectedSeed.applied).toBe(false);
        expect(rejectedSeed.rejected).toBe(true);
        expect(calendarState.jots).toHaveLength(0);

        const accepted = await plugin.onEmbedCall(app, "seed-cache", {
            ...payload,
            signature: "daily-jots|0|1",
        });
        expect(accepted.applied).toBe(true);
        expect(accepted.jotsCount).toBe(0);
    });

    it("report-note creation never persists a local UUID", async () => {
        const app = createMockApp();
        app.createNote.mockResolvedValue("local-report");
        const uuid = await getOrCreateReportNote(app, "monthly");
        expect(uuid).toBe("local-report");
        expect(isLocalUuid(uuid)).toBe(true);
        expect(app.settings[SETTING_KEYS.REPORT_NOTES]).toBeUndefined();
    });

    it("report generation heals a stale cached UUID", async () => {
        const app = createMockApp();
        seedStoredSettings(app, { tags: ["daily-jots"] });
        app.settings[SETTING_KEYS.REPORT_NOTES] = JSON.stringify({
            monthlyNoteUUID: "stale-uuid",
        });
        app.prompt.mockResolvedValue(["month"]);
        app.createNote.mockResolvedValue("fresh-report");
        app.replaceNoteContent
            .mockRejectedValueOnce(new Error("note not found"))
            .mockResolvedValueOnce(undefined);

        await plugin.appOption["Month / Quarter / Year Notes"](app);

        expect(app.replaceNoteContent).toHaveBeenCalledTimes(2);
        expect(app.replaceNoteContent.mock.calls[1][0]).toEqual({
            uuid: "fresh-report",
        });
        expect(readReportNotes(app).monthlyNoteUUID).toBe("fresh-report");
        expect(readStoredSettings(app).monthlyNoteUUID).toBeUndefined();
        expect(app.navigate).toHaveBeenCalledWith(
            "https://www.amplenote.com/notes/fresh-report",
        );
    });

    it("report generation errors are surfaced instead of becoming unhandled rejections", async () => {
        const app = createMockApp();
        seedStoredSettings(app, { tags: ["daily-jots"] });
        app.prompt.mockResolvedValue(["month"]);
        app.createNote.mockResolvedValue("fresh-report");
        app.replaceNoteContent.mockRejectedValue(new Error("boom"));
        const consoleSpy = jest
            .spyOn(console, "error")
            .mockImplementation(() => {});
        try {
            const result =
                await plugin.appOption["Month / Quarter / Year Notes"](app);
            expect(result).toBeUndefined();
            expect(app.alert).toHaveBeenCalled();
        } finally {
            consoleSpy.mockRestore();
        }
    });

    it("threads newly saved settings into the report and fetches jots once", async () => {
        const app = createMockApp();
        const promptQueue = [
            ["settings"],
            ["1", "health", true, false, true],
            ["month"],
        ];
        app.prompt.mockImplementation(async () => promptQueue.shift());
        app.filterNotes.mockResolvedValue([]);

        await plugin.appOption["Month / Quarter / Year Notes"](app);

        const tagCalls = app.filterNotes.mock.calls.filter(
            ([args]) => args.tag === "health" && !args.query,
        );
        expect(tagCalls).toHaveLength(1);
        expect(loadSettings(app).tags).toEqual(["health"]);
    });

    it("bounds per-note enrichment concurrency", async () => {
        const app = createMockApp();
        let inFlight = 0;
        let maxInFlight = 0;
        app.getNoteTasks.mockImplementation(async () => {
            inFlight += 1;
            maxInFlight = Math.max(maxInFlight, inFlight);
            await new Promise((resolve) => setTimeout(resolve, 2));
            inFlight -= 1;
            return [];
        });
        await checkForTasks(
            app,
            Array.from({ length: 30 }, (_unused, i) => ({ uuid: `u${i}` })),
        );
        expect(maxInFlight).toBeGreaterThan(1);
        expect(maxInFlight).toBeLessThanOrEqual(8);
    });

    it("namespaces the browser cache by plugin UUID", () => {
        const app = createMockApp({
            context: { pluginUUID: "plug-uuid-1" },
        });
        expect(plugin.renderEmbed(app)).toContain(
            "calendarPro.cache.v2:plug-uuid-1",
        );
    });

    it("countWords excludes front matter, code, and HTML", () => {
        expect(
            countWords(
                "---\ntitle: x\n---\nHello `inline` <b>world</b>\n```js\nconst n = 1;\n```",
            ),
        ).toBe(2);
    });

    it("malformed month/year input does not throw", () => {
        expect(getMonthYearHeader("bogus")).toBe("|-|?-?|-|?|?|-|");
        expect(() =>
            createMonthlyCalendarMarkdown(new Map(), "bogus", { fdow: 1 }),
        ).not.toThrow();
    });

    it("client week info and cache signature match the server helpers", async () => {
        for (const fdow of [1, 3, 7]) {
            const settings = normalizeSettings({ fdow: String(fdow) });
            const html = buildYearHtml({ settings, theme: getTheme(0) });
            const dom = new JSDOM(html, {
                runScripts: "dangerously",
                url: "https://www.amplenote.com",
                beforeParse(window) {
                    window.callAmplenotePlugin = async () => null;
                },
            });
            try {
                const clientWeekInfo = dom.window.__calGetWeekInfo;
                [
                    new Date(2025, 11, 28),
                    new Date(2025, 11, 29),
                    new Date(2026, 0, 1),
                    new Date(2026, 1, 3),
                ].forEach((date) => {
                    const client = clientWeekInfo(
                        new dom.window.Date(
                            date.getFullYear(),
                            date.getMonth(),
                            date.getDate(),
                        ),
                    );
                    expect({
                        week: client.week,
                        weekYear: client.weekYear,
                    }).toEqual(getWeekInfo(date, fdow));
                });
                expect(dom.window.__calCacheSignature()).toBe(
                    getEmbedCacheSignature(settings),
                );
                [
                    [0, 100],
                    [10, 100],
                    [50, 100],
                    [75, 100],
                    [100, 100],
                    [200, 100],
                ].forEach(([count, max]) => {
                    expect(dom.window.__calWordBucket(count, max)).toBe(
                        getWordCountBucket(count, max),
                    );
                });
            } finally {
                // Let the embed's initial render chain settle before closing
                // the window (pending timers must not hit a destroyed DOM).
                await wait(20);
                dom.window.close();
            }
        }
    });

    it("a tag-only settings change invalidates the cache and triggers a fetch", async () => {
        const year = new Date().getFullYear();
        const settings = normalizeSettings({ tags: "daily-jots" });
        const signature = getEmbedCacheSignature(settings);
        const seededCache = {
            version: 2,
            signature,
            refreshedAt: Date.now(),
            maxWordCount: 0,
            daily: [],
            weekly: [],
            monthly: [],
        };
        const calls = [];
        const html = buildYearHtml({ settings, theme: getTheme(0) });
        const dom = new JSDOM(html, {
            runScripts: "dangerously",
            url: "https://www.amplenote.com",
            beforeParse(window) {
                window.localStorage.setItem(
                    "calendarPro.cache.v2",
                    JSON.stringify(seededCache),
                );
                window.callAmplenotePlugin = async (name, ...args) => {
                    calls.push([name, ...args]);
                    if (name === "seed-cache") {
                        return { applied: true, signature };
                    }
                    if (name === "settings") {
                        return {
                            status: "changed",
                            settings: normalizeSettings({ tags: "health" }),
                        };
                    }
                    if (name === "fetch") return {};
                    if (name === "draw-year") {
                        return {
                            year,
                            daily: [],
                            weekly: [],
                            monthly: [],
                            maxWordCount: 0,
                        };
                    }
                    return null;
                };
            },
        });
        try {
            await wait(120);
            expect(calls.filter((c) => c[0] === "fetch")).toHaveLength(0);
            dom.window.document
                .querySelector("#settingsBtn")
                .dispatchEvent(
                    new dom.window.MouseEvent("click", { bubbles: true }),
                );
            await wait(150);
            expect(
                calls.filter((c) => c[0] === "fetch").length,
            ).toBeGreaterThan(0);
        } finally {
            dom.window.close();
        }
    });

    it("ignores a legacy v1 browser cache and fetches fresh data", async () => {
        const year = new Date().getFullYear();
        const settings = normalizeSettings({ tags: "daily-jots" });
        const calls = [];
        const html = buildYearHtml({ settings, theme: getTheme(0) });
        const dom = new JSDOM(html, {
            runScripts: "dangerously",
            url: "https://www.amplenote.com",
            beforeParse(window) {
                window.localStorage.setItem(
                    "calendarPro.cache.v2",
                    JSON.stringify({
                        version: 1,
                        signature: getEmbedCacheSignature(settings),
                        daily: [],
                        years: {},
                    }),
                );
                window.callAmplenotePlugin = async (name, ...args) => {
                    calls.push([name, ...args]);
                    if (name === "fetch") return {};
                    if (name === "draw-year") {
                        return {
                            year,
                            daily: [],
                            weekly: [],
                            monthly: [],
                            maxWordCount: 0,
                        };
                    }
                    return null;
                };
            },
        });
        try {
            await wait(120);
            expect(
                calls.filter((c) => c[0] === "fetch").length,
            ).toBeGreaterThan(0);
        } finally {
            dom.window.close();
        }
    });
});
