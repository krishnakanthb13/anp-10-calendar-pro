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

## Settings storage (user JSON + internal report-note JSON)

Two Amplenote settings, both JSON strings:

`Calendar Pro Settings` — user configuration:

```json
{
    "fdow": 1,
    "tags": ["daily-jots"],
    "highlightWeekends": true,
    "showWordCountDots": false,
    "showTaskIndicators": true,
    "themeIndex": 0
}
```

`Calendar Pro Report Notes` — internal report-note UUID cache:

```json
{ "monthlyNoteUUID": "…", "quarterlyNoteUUID": "…", "yearlyNoteUUID": "…" }
```

- `readStoredSettingsObject(app)` — parse the user object; absent/invalid/non-object → `{}` (defaults after normalization).
- `loadSettings(app)` — `normalizeSettings(...)`: fdow clamped 1–7, tags trimmed/non-empty/capped at 10 (empty → `["daily-jots"]`), booleans whitelist-parsed with per-field defaults, theme index modulo 8.
- `saveSettings(app, partial)` — merges a partial update over current normalized settings and **preserves unknown fields**, writing the whole user JSON via one `setSetting` call. It no longer writes report-note UUIDs.
- `validateStoredSettingsValue(raw)` — returns the host contract's **falsy** value (`null`) when valid; malformed/non-object JSON or invalid fdow/tags return an array of non-empty error strings.
- Report-note UUIDs live only in `Calendar Pro Report Notes` (`readReportNoteUUIDs` / `writeReportNoteUUID` / `clearReportNoteUUID`). `getOrCreateReportNote` ignores `local-` UUIDs, migrates legacy UUID fields from the user object once, resolves an existing note by exact name + `-reports/-calendar-pro` tag, and creates+caches a new note otherwise. `openCalendarReport` retries once after clearing the cache when `replaceNoteContent` fails, healing deleted-note UUIDs. Keeping the two settings separate avoids the `app.settings` read-after-write staleness documented by the host (“not guaranteed to be updated … before the next invocation”).

## Embed protocol (`onEmbedCall`)

Settings are read **once** per call in `handleEmbedCall`; every call is wrapped so failures return per-type fallbacks instead of rejecting into the iframe. Invalid dates normalize to `null` (never “today”) and short-circuit to fallbacks/cancelled.

| Call                                            | Args                                                         | Returns                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings`                                      | —                                                            | `promptSettings` result `{status, settings}` (status: `changed`/`configured`/`updated`/`unchanged`/`canceled`; invalid tags alert and save nothing)                                                                                                                                                                                                        |
| `cycle-theme`                                   | —                                                            | `{index, name, mode, vars}` for the next persisted theme                                                                                                                                                                                                                                                                                                   |
| `fetch`                                         | date                                                         | `{jotsCount, weekJotsCount, monthJotsCount, maxWordCount, refreshedAt, signature, year}` after refreshing all-years cached state (embeds call this only on cache miss / manual Refresh)                                                                                                                                                                    |
| `seed-cache`                                    | `{jots, weekJots, monthJots, refreshedAt, signature, year}`  | fetchCounts + `{applied}` — repopulates host state from the embed's browser cache with no Amplenote fetching. Rejected (`applied: false, rejected: true`, with the host's expected signature) when the payload signature differs from current settings; entries with temporary `local-` UUIDs are dropped; identical re-seed is a no-op (`applied: false`) |
| `cache-snapshot`                                | —                                                            | `{jots, weekJots, monthJots, maxWordCount, refreshedAt, signature, year}` — current host dataset, for the embed to store/refresh its browser cache                                                                                                                                                                                                         |
| `refresh`                                       | —                                                            | `[tagsString, jotsCount]` for the peek filter bar                                                                                                                                                                                                                                                                                                          |
| `draw`                                          | date                                                         | `[hasJot, hasTasks, wordCount, maxWordCount, openTaskCount, totalTaskCount]` (peek day decoration + hover tooltip counts)                                                                                                                                                                                                                                  |
| `draw-year`                                     | date (year)                                                  | `{year, maxWordCount, daily[], weekly[], monthly[]}` — one batched patch per year render; weekly includes adjacent week-years so boundary rows resolve                                                                                                                                                                                                     |
| `draw-week` / `draw-month`                      | date, (legacy weekNumber ignored)                            | `[hasJot, hasTasks, openTaskCount, totalTaskCount]` — week + week-year are derived from the row date via `getWeekInfo`                                                                                                                                                                                                                                     |
| `navigate` / `navigate-week` / `navigate-month` | date, (ignored legacy modifier), (legacy weekNumber ignored) | `{uuid, created, cancelled}` — existing note navigates; missing note creates only after an explicit `true` confirmation; `local-` UUID results are flagged (`localUuid`) and never persisted                                                                                                                                                               |

`renderEmbed` dispatch: explicit `"year"`/`{view:"year"}` args, else `app.context.renderEmbedTarget === "section"` → year, otherwise peek.

Full-screen opening note: `app.openEmbed("year")` only registers a sidebar section; `openFullYearViewer` then navigates to `notes/plugins/<pluginUUID>` (documented Amplenote pattern) to actually display it.

## Data flow (fetch pipeline)

`fetchEmbedJots(app, settings, year)`:

1. One per-tag `filterNotes` pass (parallel across tags, deduped by UUID) returns every tagged note.
2. Pure parsers run over the same set: daily names must be **complete** dates (`February 3, 2026` / `Feb 3 2026` / `3 February 2026`), which avoids phantom jots from titles such as “Marketing plan 3 2026”; weekly/monthly names are anchored to `Week N of YYYY` / `Month of Month, YYYY`. All years are kept.
3. Task enrichment via `getNoteTasks` — **skipped entirely** when `showTaskIndicators` is off (per-note failures degrade to `hasTasks: "none"` with a warning). Dismissed tasks are excluded from open/total counts.
4. Word counts via `getNoteContent` — only when `showWordCountDots` is on; runs concurrently with daily task enrichment and merges by index (per-note failures → 0 with a warning; UUID-less jots short-circuit to 0).
5. Per-note enrichment is bounded to `ENRICH_CONCURRENCY` (8) in-flight calls, so large histories do not burst the host API.
6. `setFetchedJots` caches arrays, rebuilds Map indexes, computes `maxWordCount` (the comparative dot scale), and stamps cache metadata (`refreshedAt = Date.now()`, `signature` via `getEmbedCacheSignature`, fetched `year`) on `calendarState`.

`getWeekInfo(date, fdow)` returns `{week, weekYear}` for **any** first day of week using a non-recursive “week containing Jan 4 / pivot day + 3” rule. Weekly note names and lookups use `weekYear` (e.g. Dec 29 2025 → `Week 1 of 2026` for a Monday start), and the embed copy is cross-checked against the server helper in the Jest suite.

Peek decorates Flatpickr days via `draw` in `onDayCreate`; the year view decorates synchronously from one `draw-year` patch (`indexYearPatch`), avoiding ~365 bridge calls.

## Browser cache (embed-side localStorage)

Both embeds share one **v2** cache under a key namespaced by the installed plugin note UUID (`calendarPro.cache.v2[:<pluginUUID>]`, with localStorage → sessionStorage → in-memory fallbacks, all accesses guarded): `{version: 2, signature, refreshedAt, maxWordCount, daily[] (all years), weekly[] (all years), monthly[] (all years)}`. The all-years shape removes the old per-year staleness bug: a settings change simply replaces the whole dataset. The `signature` (`tagsString|dots|tasks`, computed identically host- and embed-side) invalidates the cache when tags or enrichment toggles change; render-only settings (start day, weekends, theme) deliberately do not.

`ensureCalendarData(year, force)` seeds the host via `seed-cache` on a valid signature hit (skipped when the host already holds that signature). If the host rejects the seed because its current settings signature differs (e.g. settings changed in another tab), the embed falls back to a real `fetch` + `cache-snapshot` instead of trusting stale state. Payloads are shape-checked and temporary `local-` UUIDs are filtered out before storage/seed. The **Refresh** buttons (topbar + footer pill, both viewers) are the only forced path and sit behind `showRefreshConfirm` — a themed alert pop-up warning the re-fetch may take a few moments depending on note count and device/connection speed. After a click-created note, `syncCacheAfterCreate` folds the host's appended jot back into the cache without touching `refreshedAt` (its temporary UUID is dropped). Each viewer shows a segmented `.cache-pill` footer — freshness dot (green = refreshed today, red = older than today, amber/pulsing while refreshing, grey = never), info text ("Refreshed today, …"), divider, and its own Refresh button running the same gated flow.

## Views

**Peek** (`buildPeekHtml`): brand topbar (Today/Refresh/Theme/Settings), custom month navigation — Flatpickr’s own `.flatpickr-months` header is hidden in favour of `‹ Month Year ›` + a picker panel (year stepper, 12-month grid with active/today states, Today/Close, Esc-to-close) driven by `fp.jumpToDate`, with a compact Monthly icon button beside the selector (icon only, task dot; exists/new conveyed by filled vs dashed styling and the tooltip) — calendar stage, tags/jot-count pill, two-line hint points, segmented cache footer pill (dot + time + Refresh). Shell is capped at `100dvh` with internal scrolling so it always fits the Peek box. Flatpickr is pinned to `4.6.13` (JS+CSS, jsDelivr).

**Full Year** (`buildYearHtml`): sticky glass toolbar (clickable year title → 12-year chip picker with ±12-year paging, Prev/Next/Today/Refresh/Theme/Settings), summary counts (daily + weekly/monthly for the displayed year), 12 bento month cards (ghost month numerals, NOW badge + accent ring for the current month), floating legend pill, floating segmented cache pill above it (freshness dot + time + Refresh). Unlike Peek (internal shell scroller), the year view scrolls on the root element, so the shared stylesheet themes the root/page scrollbar to match (thin `scrollbar-color` + themed WebKit thumb/track, `color-scheme` from the theme mode, `overscroll-behavior: contain`). Day cells use a **roving tabindex** (one tab stop; Arrow keys move focus; Enter/Space activates) with ARIA labels instead of ~365 tab stops; month heads and week cells are keyboard-activatable. Week cells derive `{week, weekYear}` from their row date, so December rows can point at “Week 1 of next year” and January rows at “Week 52/53 of the previous year”. Both pickers move focus into the panel on open and restore it on close.

Styling is one shared stylesheet driven by per-theme CSS variables (`--cal-*`) plus `color-mix` derivations. Corner semantics are fixed by convention: word-count dot top-left, task dot bottom-left directly beneath it in the same left column (same 3–4px offsets, identical 7px footprint and ring; task dot blue = open tasks, green = all done). Hovering a day/week/month shows its available word count and open/total task counts via native `title` tooltips (lines gated by the same settings that fetch the data); `draw`/`draw-week`/`draw-month`/`draw-year` payloads carry `openTaskCount`/`totalTaskCount` for this.

## Markdown generation

`REPORT_KINDS` config (color, `cycleColor`, label, months function) drives monthly (current month), quarterly (`getLastThreeMonths`, newest first), and yearly (Jan–Dec) generation. **One** tagged-notes fetch (`fetchDailyJotMapsForMonths`) builds the day→jot maps for every requested month (no more 12 × tags `filterNotes` calls); sections are then assembled in order using settings tags/start-day. `openMarkdownCalendar` threads the settings returned by the Settings prompt into generation instead of re-reading `app.settings` (which may be stale within the same invocation), and `await`s report generation so failures reach its alert handler. The cached report note (`Calendar Pro: Monthly|Quarterly|Yearly`, tag `-reports/-calendar-pro`) is resolved by name when a UUID is stale or deleted, then written and navigated to. `insertText.Monthly` prompts for month/year (defaulting to current) plus a no-links option and inserts at the cursor.

## Security-by-design pointers

Pinned CDN versions; `escapeHtml`/`scriptSafeJson`/hex-whitelist CSS sanitization for every interpolation into HTML/`<style>`/`<script>`; DOM built with `textContent`/`createTextNode`; fail-closed note creation (prompt errors cancel); per-call host fallbacks. The browser cache stores parsed jot metadata only (dates, UUIDs, counts — never note content or task text), is namespaced per installed plugin, validates the settings signature before seeding, drops malformed/`local-` entries, and degrades to in-memory caching when storage is unavailable. Details and history: [SECURITY.md](./SECURITY.md).

## Testing map

Single suite `test/calendar-pro.test.js` (53 tests, mock-app factory + jsdom year-view runtime). It covers the week engine for all seven start days, markdown row labels, week-year boundaries, tag-change cache invalidation, v1→v2 cache migration, seed signature/local-UUID rejection, report-note healing, stale-settings threading, bounded enrichment concurrency, strict date parsing, and client/server algorithm cross-checks. Section → module mapping is in [test/calendar-pro.test.md](./test/calendar-pro.test.md); raw output in `test/calendar-pro.test.log`.

## Build

From the repo root: `node esbuild.js 10` → `build/calendar-pro.compiled.js` (standalone IIFE bundle, zero npm runtime dependencies).
