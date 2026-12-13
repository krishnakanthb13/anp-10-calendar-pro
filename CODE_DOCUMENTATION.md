# Code Documentation — Calendar Pro

Concise implementation reference. For usage see [README.md](./README.md); for rationale see [DESIGN_PHILOSOPHY.md](./DESIGN_PHILOSOPHY.md).

## Entry composition

`calendar-pro.js` (43 lines) only wires hooks to feature modules:

| Hook                        | Handler                                                          | Module                                                           |
| --------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| `appOption` ×3              | `openPeekViewer` / `openFullYearViewer` / `openMarkdownCalendar` | `lib/features/embedHandlers.js`, `lib/features/markdownNotes.js` |
| `insertText.Monthly`        | `insertMonthlyCalendar`                                          | `markdownNotes.js`                                               |
| `renderEmbed(app, ...args)` | `renderCalendarEmbed`                                            | `embedHandlers.js` → `lib/embedHtml.js` builders                 |
| `onEmbedCall(app, ...args)` | `handleEmbedCall`                                                | `embedHandlers.js`                                               |
| `validateSettings`          | `validateStoredSettingsValue(settings?.[SETTING_KEYS.ALL])`      | `lib/utils/settingsUtils.js`                                     |

## Module map

| File                            | Responsibility                                                                                                                                    | Key exports                                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `lib/constants/settings.js`     | Single setting key (`ALL: "Calendar Pro Settings"`), defaults, FDOW options, `MAX_TAGS = 10`, report-note names/tags                              | `SETTING_KEYS`, `DEFAULT_*`, `FDOW_OPTIONS`                                                                             |
| `lib/constants/themes.js`       | 8 themes (4 light + 4 dark CSS-variable sets), index normalization                                                                                | `CALENDAR_THEMES`, `getTheme`, `nextTheme`                                                                              |
| `lib/utils/dateUtils.js`        | Pure note-name parsing/formatting (daily/weekly/monthly), week numbers, word counting + comparative buckets                                       | `getNotesWithDates/Weeks/Months`, `format*NoteName`, `countWords`, `getWordCountBucket`                                 |
| `lib/utils/settingsUtils.js`    | Tag/bool/FDOW/theme normalization, settings validation verdicts                                                                                   | `parseTagsList`, `normalizeSettings`, `validateStoredSettingsValue`                                                     |
| `lib/utils/markdownCalendar.js` | Pure markdown month-table builder (week-number column, daily links)                                                                               | `createMonthlyCalendarMarkdown`                                                                                         |
| `lib/calendarState.js`          | Cached parsed jots + O(1) Map indexes (daily/weekly/monthly), `maxWordCount`, cache metadata (`lastRefreshedAt`, `cacheSignature`, `fetchedYear`) | `calendarState`, `setFetchedJots`, `add*Jot`, `getCached*Jot`                                                           |
| `lib/calendarApi.js`            | **All `app.*` calls**: single-JSON settings I/O, settings/choice prompts, jot fetching, confirm-or-create, report-note cache, safe alerts         | `loadSettings`, `saveSettings`, `fetchEmbedJots`, `getEmbedCacheSignature`, `openOrCreateNote`, `getOrCreateReportNote` |
| `lib/embedHtml.js`              | Peek + year HTML/CSS/inline-script builders (no `app.*`)                                                                                          | `buildPeekHtml`, `buildYearHtml`                                                                                        |
| `lib/features/embedHandlers.js` | View openers, `renderEmbed` dispatch, `onEmbedCall` protocol                                                                                      | `openPeekViewer`, `openFullYearViewer`, `renderCalendarEmbed`, `handleEmbedCall`, `normalizeEmbedDate`                  |
| `lib/features/markdownNotes.js` | Month/Quarter/Year prompt (+Settings loop), report generation, insertText                                                                         | `openMarkdownCalendar`, `insertMonthlyCalendar`                                                                         |

Pure modules (`utils/`, `constants/`, `calendarState.js`) never reference `app`; host calls are isolated in `calendarApi.js` plus thin feature glue.

## Settings storage (single JSON)

One Amplenote setting (`Calendar Pro Settings`, JSON string):

```json
{
    "fdow": 1,
    "tags": ["daily-jots"],
    "highlightWeekends": true,
    "showWordCountDots": false,
    "showTaskIndicators": true,
    "themeIndex": 0,
    "monthlyNoteUUID": "…",
    "quarterlyNoteUUID": "…",
    "yearlyNoteUUID": "…"
}
```

- `readStoredSettingsObject(app)` — parse; absent/invalid/non-object → `{}` (defaults after normalization). No legacy-key migration (first-rollout simplification).
- `loadSettings(app)` — `normalizeSettings(...)`: fdow clamped 1–7, tags trimmed/non-empty/capped at 10 (empty → `["daily-jots"]`), booleans whitelist-parsed with per-field defaults, theme index modulo 8.
- `saveSettings(app, partial)` — merges a partial update over current normalized settings, preserves report-note UUID fields, writes the whole JSON via one `setSetting` call.
- `validateStoredSettingsValue(raw)` — empty/unset is valid (defaults); malformed/non-object JSON yields verdicts; otherwise fdow/tag verdicts as in `validateSettingsValues`.
- Report-note UUIDs are fields in the same object (`REPORT_UUID_FIELDS`), read/written by `getOrCreateReportNote` via the same read/write helpers.

## Embed protocol (`onEmbedCall`)

Settings are read **once** per call in `handleEmbedCall`; every call is wrapped so failures return per-type fallbacks instead of rejecting into the iframe. Invalid dates normalize to `null` (never “today”) and short-circuit to fallbacks/cancelled.

| Call                                            | Args                                                        | Returns                                                                                                                                                                       |
| ----------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings`                                      | —                                                           | `promptSettings` result `{status, settings}` (status: `changed`/`configured`/`unchanged`/`canceled`)                                                                          |
| `cycle-theme`                                   | —                                                           | `{index, name, mode, vars}` for the next persisted theme                                                                                                                      |
| `fetch`                                         | date                                                        | `{jotsCount, weekJotsCount, monthJotsCount, maxWordCount, refreshedAt, signature, year}` after refreshing cached state (embeds call this only on cache miss / manual Refresh) |
| `seed-cache`                                    | `{jots, weekJots, monthJots, refreshedAt, signature, year}` | fetchCounts + `{applied}` — repopulates host state from the embed's browser cache with no Amplenote fetching; identical re-seed is a no-op                                    |
| `cache-snapshot`                                | —                                                           | `{jots, weekJots, monthJots, maxWordCount, refreshedAt, signature, year}` — current host dataset, for the embed to store/refresh its browser cache                            |
| `refresh`                                       | —                                                           | `[tagsString, jotsCount]` for the peek filter bar                                                                                                                             |
| `draw`                                          | date                                                        | `[hasJot, hasTasks, wordCount, maxWordCount, openTaskCount, totalTaskCount]` (peek day decoration + hover tooltip counts)                                                     |
| `draw-year`                                     | date (year)                                                 | `{year, maxWordCount, daily[], weekly[], monthly[]}` — one batched patch per year render                                                                                      |
| `draw-week` / `draw-month`                      | date, weekNumber                                            | `[hasJot, hasTasks, openTaskCount, totalTaskCount]`                                                                                                                           |
| `navigate` / `navigate-week` / `navigate-month` | date, (ignored legacy modifier), weekNumber                 | `{uuid, created, cancelled}` — existing note navigates; missing note creates only after `confirmCreateNote`                                                                   |

`renderEmbed` dispatch: explicit `"year"`/`{view:"year"}` args, else `app.context.renderEmbedTarget === "section"` → year, otherwise peek.

Full-screen opening note: `app.openEmbed("year")` only registers a sidebar section; `openFullYearViewer` then navigates to `notes/plugins/<pluginUUID>` (documented Amplenote pattern) to actually display it.

## Data flow (fetch pipeline)

`fetchEmbedJots(app, settings, year)`:

1. Per-tag `filterNotes` (daily: by tag; weekly: `Week of YYYY`; monthly: `Month of YYYY`), combined across tags in parallel, deduped by UUID.
2. Pure parsers extract `{day, month, year}` / `{week, year}` / `{month, year}` (ordinal suffixes and abbreviated months normalized).
3. Task enrichment via `getNoteTasks` — **skipped entirely** when `showTaskIndicators` is off (per-note failures degrade to `hasTasks: "none"` with a warning).
4. Word counts via `getNoteContent` — only when `showWordCountDots` is on; runs **concurrently** with daily task enrichment and merges by index (per-note failures → 0 with a warning; UUID-less jots short-circuit to 0).
5. `setFetchedJots` caches arrays, rebuilds Map indexes, computes `maxWordCount` (the comparative dot scale), and stamps cache metadata (`refreshedAt = Date.now()`, `signature` via `getEmbedCacheSignature`, fetched `year`) on `calendarState`.

Peek decorates Flatpickr days via `draw` in `onDayCreate`; the year view decorates synchronously from one `draw-year` patch (`indexYearPatch`), avoiding ~365 bridge calls.

## Browser cache (embed-side localStorage)

Both embeds share one cache under `calendarPro.cache.v1` (localStorage → sessionStorage → in-memory fallbacks, all accesses guarded): `{version, signature, refreshedAt, maxWordCount, daily[] (all years), years{ "YYYY": {weekly[], monthly[]} }}`. The `signature` (`tagsString|dots|tasks`, computed identically host- and embed-side) invalidates the cache when tags or enrichment toggles change; render-only settings (start day, weekends, theme) deliberately do not. `ensureCalendarData(year, force)` seeds the host via `seed-cache` on a valid hit (skipped when the host already holds that year/signature), otherwise runs one `fetch` + `cache-snapshot` and merges the result in. The **Refresh** buttons (topbar + footer pill, both viewers) are the only forced path and sit behind `showRefreshConfirm` — a themed alert pop-up warning the re-fetch may take a few moments depending on note count and device/connection speed. After a click-created note, `syncCacheAfterCreate` folds the host's appended jot back into the cache without touching `refreshedAt`. Each viewer shows a segmented `.cache-pill` footer — freshness dot (green = refreshed today, red = older than today, amber/pulsing while refreshing, grey = never), info text ("Refreshed today, …"), divider, and its own Refresh button running the same gated flow.

## Views

**Peek** (`buildPeekHtml`): brand topbar (Today/Refresh/Theme/Settings), custom month navigation — Flatpickr’s own `.flatpickr-months` header is hidden in favour of `‹ Month Year ›` + a picker panel (year stepper, 12-month grid with active/today states, Today/Close, Esc-to-close) driven by `fp.jumpToDate`, with a compact Monthly icon button beside the selector (icon only, task dot; exists/new conveyed by filled vs dashed styling and the tooltip) — calendar stage, tags/jot-count pill, two-line hint points, segmented cache footer pill (dot + time + Refresh). Shell is capped at `100dvh` with internal scrolling so it always fits the Peek box. Flatpickr is pinned to `4.6.13` (JS+CSS, jsDelivr).

**Full Year** (`buildYearHtml`): sticky glass toolbar (clickable year title → 12-year chip picker with ±12-year paging, Prev/Next/Today/Refresh/Theme/Settings), summary counts, 12 bento month cards (ghost month numerals, NOW badge + accent ring for the current month), floating legend pill, floating segmented cache pill above it (freshness dot + time + Refresh). Day/week/month cells are keyboard-activatable (`tabindex=0`, Enter/Space) with ARIA labels.

Styling is one shared stylesheet driven by per-theme CSS variables (`--cal-*`) plus `color-mix` derivations. Corner semantics are fixed by convention: word-count dot top-left, task dot bottom-left directly beneath it in the same left column (same 3–4px offsets, identical 7px footprint and ring; task dot blue = open tasks, green = all done). Hovering a day/week/month shows its available word count and open/total task counts via native `title` tooltips (lines gated by the same settings that fetch the data); `draw`/`draw-week`/`draw-month`/`draw-year` payloads carry `openTaskCount`/`totalTaskCount` for this.

## Markdown generation

`REPORT_KINDS` config (color, `cycleColor`, label, months function) drives monthly (current month), quarterly (`getLastThreeMonths`, newest first), and yearly (Jan–Dec) generation. Sections are built concurrently with `Promise.all` (order preserved) using settings tags/start-day, then written to the cached report note (`Calendar Pro: Monthly|Quarterly|Yearly`, tag `-reports/-calendar-pro`) and navigated to. `insertText.Monthly` prompts for month/year (defaulting to current) plus a no-links option and inserts at the cursor.

## Security-by-design pointers

Pinned CDN versions; `escapeHtml`/`scriptSafeJson`/hex-whitelist CSS sanitization for every interpolation into HTML/`<style>`/`<script>`; DOM built with `textContent`/`createTextNode`; fail-closed note creation (prompt errors cancel); per-call host fallbacks. The browser cache stores parsed jot metadata only (dates, UUIDs, counts — never note content or task text), its shape is validated on read, and storage failures degrade to in-memory caching. Details and history: [SECURITY.md](./SECURITY.md).

## Testing map

Single suite `test/calendar-pro.test.js` (34 tests, mock-app factory + jsdom year-view runtime). Section → module mapping is in [test/calendar-pro.test.md](./test/calendar-pro.test.md); raw output in `test/calendar-pro.test.log`.

## Build

From the repo root: `node esbuild.js 10` → `build/calendar-pro.compiled.js` (standalone IIFE bundle, zero npm runtime dependencies).
