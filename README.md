# Calendar Pro (anp-10-calendar-pro)

Two calendars in one plugin: interactive **peek/full-year embeds** plus generated **markdown calendar notes** — all sharing a single settings object, themes, and tags.

🎬 Watch the walkthrough: https://youtu.be/9dJ44AANfWM

## Installation

Install Calendar Pro from the Amplenote Plugin Marketplace: https://www.amplenote.com/plugins/36dwpzEP5QoAcJ6GDeHor1SS — or manually:

1. **Create a plugin note** — e.g. named "Calendar Pro Plugin".
2. **Add this metadata table** at the very top of the note:

| Field         | Value                                                                                              |
| :------------ | :------------------------------------------------------------------------------------------------- |
| `name`        | Calendar Pro                                                                                       |
| `description` | Peek/full-year calendar embeds plus Month/Quarter/Year markdown notes, sharing one settings object |
| `icon`        | `calendar_month`                                                                                   |
| `setting`     | Calendar Pro Settings                                                                              |
| `setting`     | Calendar Pro Report Notes                                                                          |

Both `setting` rows are needed: the plugin stores its JSON configuration under `Calendar Pro Settings` and report-note UUIDs under `Calendar Pro Report Notes` (internal — managed automatically; leave it untouched. See [Configuration](#configuration)). 3. **Insert a code block** below the table and set its type to `javascript`. 4. **Paste the compiled code** from [`build/calendar-pro.compiled.js`](./build/calendar-pro.compiled.js) into that block. 5. **Activate** — go to **Account Settings → Plugins** and select the note you just created.

## Quick Start

1. From the app menu, choose:
    - **Single Month (Peek Viewer)** — month calendar in the Peek Viewer, or
    - **Full Year (Full-Screen Viewer)** — all 12 months full-screen, or
    - **Month / Quarter / Year Notes** — generate a markdown calendar note.
2. First run: open **Month / Quarter / Year Notes → Settings** (or the gear button in either viewer) and confirm the **start day** and **tags** (defaults: Monday, `daily-jots`).

Developers:

```powershell
node esbuild.js 10   # from repo root -> build/calendar-pro.compiled.js
node --experimental-vm-modules node_modules/jest/bin/jest.js anp-10-calendar-pro/test/calendar-pro.test.js --runInBand
```

## Features

### Three views

| Option                             | What you get                                                                                                                                                                                                                                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Single Month (Peek Viewer)**     | One-month Flatpickr calendar in a scrollable card shell: brand topbar (Today / Refresh / Theme / Settings), custom month navigation + picker, week-number column, a compact Monthly-note icon button beside the month selector, then the tags + jot-count pill and a segmented cache footer pill |
| **Full Year (Full-Screen Viewer)** | Sticky glass header with big year title + note counts, 12 bento month cards (current month ringed with a **NOW** badge, ghost month numerals), a floating legend pill, and a floating segmented cache pill (freshness dot + time + Refresh)                                                      |
| **Month / Quarter / Year Notes**   | One prompt: **Current Month**, **Current Quarter** (last 3 months), **Current Year** markdown notes — or **Settings** — writing to cached report notes tagged `-reports/-calendar-pro`                                                                                                           |

`insertText` → **Monthly** also remains: pick a month/year (defaults to the current month) and insert that month's markdown calendar at the cursor, optionally without daily links.

### Month & year selection

- **Peek:** `‹ December 2026 ›` bar — chevrons step one month; clicking the title opens a picker panel with a year stepper and a 12-month grid (displayed month filled, today's month ringed, **Today** shortcut, Esc/Close to dismiss).
- **Full Year:** click the big year title to open a 12-year chip strip (selected filled, current year ringed, `‹ ›` paging by 12 years) — one click to any nearby year, plus Prev/Next/Today buttons.

### Clicking notes (single click, no modifiers)

Clicking a day, week number, or month title (or pressing **Enter/Space** on a focused year-view cell):

- **Existing note** → opens immediately.
- **Missing note** → a confirmation prompt shows the exact name and tags; confirm creates it, cancel/uncheck aborts.

Created names always carry the selected tags (up to 10): daily `February 3, 2026`, weekly `Week 12 of 2026`, monthly `Month of February, 2026`.

### Indicators (each independently toggleable)

- **Word-count dot** (top-left corner, comparative): bucketed against the longest fetched jot (short → longest), tooltip shows the exact count, legend in the year view. Off = note contents are not fetched.
- **Task dot** (bottom-left corner, stacked under the word-count dot in the same left column): blue = open tasks, green = all done. Hovering a date also shows its word count and task counts. Off = task data is not fetched.
- **Weekend highlighting**: Saturday/Sunday in a distinct colour in both viewers.

### Browser cache & Refresh

The first open fetches your tagged notes once and parses them into daily + weekly + monthly jot metadata (dates, UUIDs, word/task counts — never note content). Both viewers then open **instantly from a browser-localStorage cache**, including month/year navigation and close/reopen. The cache is now **all-years** (no per-year refetching), **namespaced by the installed plugin note UUID** so one Amplenote account cannot seed another in the same browser profile, and its settings signature is re-validated by the host before any seed is accepted. Temporary `local-` UUIDs returned by Amplenote before sync are never persisted.

The data is re-fetched **only** when you press **Refresh** (topbar button or the footer pill's button, in either viewer) — which first shows a pop-up explaining that the refresh may take a few moments depending on how many notes match your tags and on your device/connection speed — or when the cache no longer matches your settings (tags/dots/task toggles changed). A segmented footer pill at the bottom of each viewer shows a freshness dot (**green** = refreshed today, **red** = older than today, amber/pulsing = refreshing now), the refresh time, and its own small Refresh button. Notes created from a calendar click are folded straight back into the cache for the current session (their temporary UUID is not persisted), so a fresh fetch resolves them normally.

### Week numbers & year boundaries

Week numbers use a generic, non-recursive week calculation that works for **all seven first-day-of-week settings**, and weekly notes are keyed by **week-year** (the year containing the week's pivot day). That means December 29 2025 correctly opens/creates **“Week 1 of 2026”** (Monday start) instead of a bogus “Week 1 of 2025”, and January rows can resolve the previous year’s week 52/53. Weekly data is fetched for all years, so boundary rows resolve without a special refetch.

### Themes

The palette button in both viewers cycles **8 themes — 4 light, then 4 dark** (Light Default/Ocean/Sepia/Rose; Dark Default/Ocean/Forest/Midnight). One persisted choice shared by both viewers; text contrast is held to readable floors in every theme (muted ≥ 4.5:1, de-emphasized days ≥ 3:1). Keyboard users get a roving tabindex in the year grid (one tab stop, arrow keys move between days) and both month/year pickers move focus into the panel so Escape works immediately.

## Configuration

User settings live in **`Calendar Pro Settings`** (JSON), read/written only via `loadSettings`/`saveSettings` (`lib/calendarApi.js`):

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

| Field                | Meaning                                                                  | Default             |
| -------------------- | ------------------------------------------------------------------------ | ------------------- |
| `fdow`               | First day of week, 1 = Monday … 7 = Sunday (all views + markdown tables) | `1` (Monday)        |
| `tags`               | Up to 10 tags filtering jots and applied to created notes                | `["daily-jots"]`    |
| `highlightWeekends`  | Colour Sat/Sun differently                                               | `true`              |
| `showWordCountDots`  | Comparative word-count dots (top-left)                                   | `false`             |
| `showTaskIndicators` | Task dot (bottom-left)                                                   | `true`              |
| `themeIndex`         | 0–7 cycling theme                                                        | `0` (Light Default) |

Report-note UUIDs are cached in a **separate internal setting**, **`Calendar Pro Report Notes`** (`{ monthlyNoteUUID?, quarterlyNoteUUID?, yearlyNoteUUID? }`). Keeping them apart means persisting a report note can never overwrite user settings that were just saved — `app.settings` is not guaranteed to reflect a `setSetting` within the same invocation. Legacy UUID fields found in `Calendar Pro Settings` are migrated automatically. A cached UUID is healed if the report note was deleted (resolved by exact name + report tag, then recreated).

Edit settings via **Month / Quarter / Year Notes → Settings** or either viewer's gear button; changes apply everywhere immediately. An absent/invalid stored JSON falls back to the defaults above; invalid tag text is rejected with an alert rather than saved. `validateSettings` returns **falsy** when valid (the host contract), and the settings saver preserves unknown/forward-compatible fields. There are no environment variables; the only runtime network loads are the pinned Flatpickr 4.6.13 JS/CSS and the Material Symbols font CSS used by the embeds.

## API Reference / Documentation

- [CODE_DOCUMENTATION.md](./CODE_DOCUMENTATION.md) — architecture, embed protocol, data flow
- [DESIGN_PHILOSOPHY.md](./DESIGN_PHILOSOPHY.md) — why it is built this way
- [SECURITY.md](./SECURITY.md) — security audits (latest: 0 Critical / 0 Warning)
- [test/calendar-pro.test.md](./test/calendar-pro.test.md) — test report (53 tests)

## Technical Details

Source layout: slim entry `calendar-pro.js` composing `lib/` modules (constants, utils, state/API, embed HTML builders, features) — see [CODE_DOCUMENTATION.md](./CODE_DOCUMENTATION.md). Build with `node esbuild.js 10` from the repo root; run the Jest suite as shown in Quick Start.

Licensed under the GNU General Public License v3 — see [LICENSE](./LICENSE).
