/**
 * HTML builders for the two embed viewers (no `app.*` calls):
 *  - buildPeekHtml: calendar-pro-old.js single-month Flatpickr embed
 *    (Peek Viewer via app.openSidebarEmbed).
 *  - buildYearHtml: full-year grid of 12 mini months
 *    (full-screen via app.openEmbed).
 *
 * Both share the theme CSS variables, weekend highlighting, comparative
 * word-count dots, the palette theme-cycling button, and the host
 * onEmbedCall protocol ("fetch", "draw", "navigate", "draw-week",
 * "navigate-week", "draw-month", "navigate-month", "refresh",
 * "settings", "cycle-theme"). The year view additionally uses one batched
 * "draw-year" call per render instead of a "draw" call per day cell.
 * Single day/week/month clicks navigate to
 * existing notes or ask the host to confirm creation — no Shift/Ctrl-click.
 *
 * Fetched jot metadata is cached in the browser (localStorage) by the
 * embeds: reopening, month/year navigation, and redraws seed the host
 * from that cache ("seed-cache") instead of re-fetching; only the Refresh
 * button (behind a confirmation pop-up) or a settings/year cache miss runs
 * a real "fetch", whose "cache-snapshot" replaces the stored copy.
 *
 * NOTE: the inline <script> code below deliberately avoids template
 * literals/backticks so it can live inside this module's template strings.
 */
import { MONTH_NAMES } from "./utils/dateUtils.js";

const MATERIAL_ICONS_URL =
    "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,300,1,0..200&icon_names=calendar_month,chevron_left,chevron_right,description,expand_more,palette,priority,prompt_suggestion,refresh,settings,tag&display=block";

/**
 * Escapes a value for safe interpolation into HTML text/attributes.
 * @param {*} value - Value to escape (coerced via String()).
 * @returns {string} HTML-escaped text.
 */
function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/**
 * JSON.stringify made safe to inline in a <script> block (no `</script>` breakout).
 * @param {*} value - JSON-serializable value.
 * @returns {string} Script-safe JSON text.
 */
function scriptSafeJson(value) {
    return JSON.stringify(value)
        .replace(/</g, "\\u003c")
        .replace(/>/g, "\\u003e")
        .replace(/&/g, "\\u0026");
}

/**
 * Theme CSS variables are hex colors by construction; anything else is dropped to a safe default.
 * @param {*} value - Candidate CSS color value.
 * @returns {string} The value when it is a hex color, otherwise "#000000".
 */
function sanitizeCssColor(value) {
    return /^#[0-9a-fA-F]{3,8}$/.test(String(value)) ? value : "#000000";
}

/**
 * Renders a theme's `--cal-*` variables as `:root` declarations (hex-sanitized).
 * @param {object} theme - Theme object ({ vars: { "--cal-*": "#hex" } }).
 * @returns {string} CSS custom-property declarations, one per line.
 */
function themeRootCss(theme) {
    return Object.entries(theme.vars)
        .filter(([name]) => /^--cal-[a-z0-9-]+$/.test(name))
        .map(([name, value]) => `      ${name}: ${sanitizeCssColor(value)};`)
        .join("\n");
}

/**
 * Builds the embed's `window.__CAL_CFG__` JSON (script-safe) from settings + theme.
 * @param {object} settings - Normalized shared settings.
 * @param {object} theme - Active theme ({ name }).
 * @param {string} [cacheKey] - Browser-cache storage key (defaults to the v2 key).
 * @returns {string} JSON text safe to inline in a <script> block.
 */
function buildConfigJson(settings, theme, cacheKey) {
    return scriptSafeJson({
        fdow: settings.fdow,
        fdowJs: settings.fdow % 7,
        tagsString: settings.tagsString || "",
        highlightWeekends: settings.highlightWeekends,
        showWordCountDots: settings.showWordCountDots,
        showTaskIndicators: settings.showTaskIndicators,
        themeName: theme.name,
        cacheKey: cacheKey || "calendarPro.cache.v2",
    });
}

/**
 * The stylesheet shared by both embed viewers, driven by the theme's CSS variables.
 * @param {object} theme - Active theme ({ vars, mode }).
 * @returns {string} CSS text for the embed <style> block.
 */
function sharedCss(theme) {
    return `
    :root {
${themeRootCss(theme)}
      color-scheme: ${theme.mode === "dark" ? "dark" : "light"};
      --cal-hover: color-mix(in srgb, var(--cal-accent) 14%, var(--cal-surface));
      --cal-ring: color-mix(in srgb, var(--cal-accent) 45%, transparent);
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--cal-border) transparent; }
    body {
      margin: 0;
      min-height: 100vh;
      min-height: 100dvh;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      color: var(--cal-text);
      background-color: var(--cal-bg);
      background-image: radial-gradient(ellipse 90% 55% at 50% -12%, color-mix(in srgb, var(--cal-accent) 13%, transparent), transparent 70%);
      font-family: "Roboto", system-ui, -apple-system, "Segoe UI", sans-serif;
      -webkit-font-smoothing: antialiased;
      transition: background-color 0.2s ease, color 0.2s ease;
    }
    /* Themed root/page scrollbar: the full-year view scrolls on the root
       element (peek scrolls inside .peek-shell, which has its own rules
       below), so without this the year view shows the wide default OS
       scrollbar, which clashes with the theme — worst on dark themes. */
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: var(--cal-border); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: var(--cal-muted); }
    button { font: inherit; }
    button:focus-visible, .yr-day:focus-visible, .yr-week:focus-visible, .yr-month-head:focus-visible {
      outline: 2px solid var(--cal-accent); outline-offset: 2px;
    }
    .material-symbols-outlined { user-select: none; }

    /* ---------- shared states ---------- */
    .no-jot { color: var(--cal-nojot) !important; }
    .weekend { color: var(--cal-weekend) !important; background: var(--cal-weekend-bg); }
    .task-dot {
      position: absolute; bottom: 3px; left: 4px;
      width: 7px; height: 7px; border-radius: 50%;
      background: #5985E1; box-shadow: 0 0 0 2px var(--cal-surface);
      pointer-events: none;
    }
    .task-dot.done { background: #78A75A; }
    .wc-dot {
      position: absolute; top: 3px; left: 4px;
      width: 7px; height: 7px; border-radius: 50%;
      background: var(--cal-dot-1); box-shadow: 0 0 0 2px var(--cal-surface);
      pointer-events: none;
    }
    .wc-b1 { background: var(--cal-dot-1); }
    .wc-b2 { background: var(--cal-dot-2); }
    .wc-b3 { background: var(--cal-dot-3); }
    .wc-b4 { background: var(--cal-dot-4); }
    .wc-dot.legend-dot { position: static; transform: none; display: inline-block; box-shadow: none; }

    /* ---------- peek viewer shell ---------- */
    .peek-shell {
      width: min(392px, calc(100% - 20px));
      margin: 10px auto;
      max-height: calc(100vh - 20px);
      max-height: calc(100dvh - 20px);
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: var(--cal-border) transparent;
      background: var(--cal-surface);
      border: 1px solid var(--cal-border);
      border-radius: 20px;
      padding: 10px 12px 2px;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.18), 0 3px 10px rgba(0, 0, 0, 0.08);
    }
    .peek-shell::-webkit-scrollbar { width: 6px; }
    .peek-shell::-webkit-scrollbar-thumb { background: var(--cal-border); border-radius: 999px; }
    .peek-topbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-bottom: 6px; }
    .brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .brand-tile {
      width: 34px; height: 34px; flex: none;
      display: flex; align-items: center; justify-content: center;
      border-radius: 999px; color: var(--cal-on-accent);
      background: linear-gradient(135deg, var(--cal-accent), color-mix(in srgb, var(--cal-accent) 55%, var(--cal-dot-3)));
      box-shadow: 0 6px 16px var(--cal-ring);
    }
    .brand-tile .material-symbols-outlined { font-size: 22px; }
    .brand-text { display: flex; flex-direction: column; min-width: 0; }
    .brand-name { font-size: 15px; font-weight: 800; letter-spacing: -0.01em; line-height: 1.15; white-space: nowrap; }
    .brand-sub, .theme-caption { font-size: 10px; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; color: var(--cal-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .topbar-actions { display: flex; gap: 6px; flex: none; }
    .icon-btn {
      width: 30px; height: 30px; padding: 0;
      display: inline-flex; align-items: center; justify-content: center;
      border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg); color: var(--cal-text);
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.07);
      transition: transform 0.15s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
    }
    .icon-btn:hover { background: var(--cal-hover); color: var(--cal-accent); border-color: var(--cal-accent); transform: translateY(-1px); }
    .icon-btn:active { transform: translateY(0) scale(0.96); }
    .icon-btn.is-dim { opacity: 0.35; }
    .icon-btn .material-symbols-outlined { font-size: 19px; }
    .peek-filterbar {
      display: flex; align-items: center; gap: 8px;
      padding: 6px 10px; margin-top: 8px;
      background: color-mix(in srgb, var(--cal-text) 5%, transparent);
      border: 1px solid var(--cal-border); border-radius: 999px;
    }
    .peek-tags { display: flex; align-items: center; gap: 6px; overflow-x: auto; scrollbar-width: none; cursor: pointer; flex: 1; min-width: 0; padding: 1px; }
    .peek-tags::-webkit-scrollbar { display: none; }
    .tag-chip {
      display: inline-flex; align-items: center; gap: 4px; flex: none;
      height: 24px; padding: 0 9px; border-radius: 999px;
      background: var(--cal-chip-bg); border: 1px solid var(--cal-border);
      font-size: 12px; font-weight: 700; color: var(--cal-text); white-space: nowrap;
      transition: color 0.15s ease, border-color 0.15s ease;
    }
    .tag-chip .material-symbols-outlined { font-size: 15px; color: var(--cal-accent); }
    .peek-tags:hover .tag-chip { border-color: var(--cal-accent); }
    .jot-badge {
      flex: none; display: inline-flex; align-items: center;
      font-size: 11px; font-weight: 800; color: var(--cal-muted);
      font-variant-numeric: tabular-nums; white-space: nowrap;
    }
    .calendar-stage { padding: 0; }
    .monthly-cta {
      flex: none; width: 38px; height: 38px; margin: 0; padding: 0;
      display: inline-flex; align-items: center; justify-content: center;
      border-radius: 999px; cursor: pointer;
      border: 1.5px solid color-mix(in srgb, var(--cal-accent) 45%, var(--cal-border));
      background: linear-gradient(135deg, color-mix(in srgb, var(--cal-accent) 16%, var(--cal-surface)), var(--cal-surface));
      color: var(--cal-text);
      transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .monthly-cta:hover { border-color: var(--cal-accent); box-shadow: 0 4px 12px var(--cal-ring); }
    .monthly-cta:active { transform: scale(0.97); }
    .monthly-cta.no-jot { color: var(--cal-muted); border-style: dashed; background: var(--cal-surface); }
    .cta-icon {
      position: relative; flex: none;
      width: 24px; height: 24px; border-radius: 999px;
      display: flex; align-items: center; justify-content: center;
      background: var(--cal-accent); color: var(--cal-on-accent);
    }
    .cta-icon .material-symbols-outlined { font-size: 15px; }
    .monthly-cta.no-jot .cta-icon { background: var(--cal-chip-bg); color: var(--cal-muted); border: 1px solid var(--cal-border); }
    .hint-line { font-size: 10.5px; line-height: 1.45; color: var(--cal-muted); text-align: center; padding: 6px 6px 4px; margin: 0; }
    .hint-line-2 { padding-top: 0; }
    .cache-pill {
      display: flex; align-items: center; gap: 8px;
      margin: 2px 2px 10px; padding: 6px 8px 6px 12px;
      border: 1px solid var(--cal-border); border-radius: 999px;
      background: color-mix(in srgb, var(--cal-text) 4%, var(--cal-surface));
    }
    .cache-dot {
      flex: none; width: 8px; height: 8px; border-radius: 50%;
      background: var(--cal-muted);
    }
    .cache-dot.is-today { background: #78A75A; }
    .cache-dot.is-stale { background: #D64545; }
    .cache-dot.is-refreshing { background: #E0A100; animation: calDotPulse 1s ease-in-out infinite; }
    @keyframes calDotPulse { 50% { opacity: 0.35; } }
    .cache-info {
      flex: 1; min-width: 0;
      font-size: 11px; line-height: 1.45; color: var(--cal-muted);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      font-variant-numeric: tabular-nums;
    }
    .cache-sep { flex: none; width: 1px; height: 18px; background: var(--cal-border); }
    .cache-refresh {
      flex: none; display: inline-flex; align-items: center; gap: 5px;
      height: 26px; padding: 0 11px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg);
      color: var(--cal-text); font-size: 11px; font-weight: 800;
      transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }
    .cache-refresh:hover { border-color: var(--cal-accent); color: var(--cal-accent); background: var(--cal-hover); }
    .cache-refresh:active { transform: scale(0.96); }
    .cache-refresh .material-symbols-outlined { font-size: 15px; }
    .year-cache-note {
      position: fixed; left: 50%; bottom: 64px; transform: translateX(-50%); z-index: 19;
      width: max-content; max-width: calc(100% - 28px); margin: 0; padding: 6px 8px 6px 14px;
      background: color-mix(in srgb, var(--cal-surface) 88%, transparent);
      -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
      border: 1px solid var(--cal-border); box-shadow: 0 8px 22px rgba(0, 0, 0, 0.14);
    }

    /* refresh confirmation pop-up */
    .cal-modal-backdrop {
      position: fixed; inset: 0; z-index: 60;
      display: flex; align-items: center; justify-content: center; padding: 18px;
      background: rgba(15, 18, 25, 0.45);
      -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px);
    }
    .cal-modal-card {
      width: min(400px, 100%);
      background: var(--cal-surface); color: var(--cal-text);
      border: 1px solid var(--cal-border); border-radius: 20px;
      padding: 20px 20px 16px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.28);
    }
    .cal-modal-title { font-size: 16px; font-weight: 800; letter-spacing: -0.01em; margin: 0 0 8px; }
    .cal-modal-text { font-size: 13px; line-height: 1.55; color: var(--cal-muted); margin: 0 0 12px; }
    .cal-modal-status { font-size: 12.5px; font-weight: 700; color: var(--cal-accent); margin: 0 0 12px; }
    .cal-modal-actions { display: flex; gap: 8px; justify-content: flex-end; }
    .cal-modal-btn {
      height: 34px; padding: 0 16px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg);
      color: var(--cal-text); font-size: 12.5px; font-weight: 800;
      transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
    }
    .cal-modal-btn:hover { border-color: var(--cal-accent); color: var(--cal-accent); background: var(--cal-hover); }
    .cal-modal-btn.primary { background: var(--cal-accent); border-color: transparent; color: var(--cal-on-accent); }
    .cal-modal-btn.primary:hover { color: var(--cal-on-accent); filter: brightness(1.1); background: var(--cal-accent); }
    .cal-modal-btn[disabled] { opacity: 0.55; cursor: wait; transform: none; }

    /* custom month/year navigation (replaces flatpickr's built-in header) */
    .month-nav { display: flex; align-items: center; gap: 6px; padding: 4px 2px 2px; }
    #monthTitleText { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .month-title-btn {
      flex: 1; min-width: 0; height: 38px; padding: 0 10px;
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      border: 1px solid transparent; border-radius: 999px; background: transparent;
      color: var(--cal-text); font-size: 16px; font-weight: 800; letter-spacing: -0.01em;
      font-variant-numeric: tabular-nums; cursor: pointer;
      transition: background-color 0.15s ease, color 0.15s ease;
    }
    .month-title-btn:hover { background: var(--cal-hover); color: var(--cal-accent); }
    .month-title-btn .material-symbols-outlined { font-size: 20px; color: var(--cal-muted); transition: transform 0.18s ease; }
    .month-title-btn[aria-expanded="true"] .material-symbols-outlined { transform: rotate(180deg); }
    .month-picker {
      margin: 2px 2px 4px; padding: 12px;
      border: 1px solid var(--cal-border); border-radius: 20px;
      background: color-mix(in srgb, var(--cal-text) 4%, var(--cal-surface));
    }
    .month-picker[hidden] { display: none; }
    .picker-year-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
    .picker-year-label { font-size: 20px; font-weight: 800; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
    .month-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
    .month-cell {
      height: 36px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg);
      color: var(--cal-text); font-size: 12.5px; font-weight: 700;
      transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .month-cell:hover { border-color: var(--cal-accent); color: var(--cal-accent); background: var(--cal-hover); transform: translateY(-1px); }
    .month-cell:active { transform: scale(0.97); }
    .month-cell.is-active { background: var(--cal-accent); border-color: transparent; color: var(--cal-on-accent); box-shadow: 0 4px 12px var(--cal-ring); }
    .month-cell.is-today { box-shadow: inset 0 0 0 1.5px var(--cal-accent); }
    .month-cell.is-active.is-today { box-shadow: 0 4px 12px var(--cal-ring), inset 0 0 0 1.5px var(--cal-on-accent); }
    .picker-footer { display: flex; gap: 8px; margin-top: 10px; }
    .picker-action {
      flex: 1; height: 32px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg);
      color: var(--cal-text); font-size: 12px; font-weight: 800;
      transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
    }
    .picker-action:hover { border-color: var(--cal-accent); color: var(--cal-accent); background: var(--cal-hover); }
    .picker-action:active { transform: scale(0.97); }
    .picker-action.primary { background: var(--cal-accent); border-color: transparent; color: var(--cal-on-accent); }
    .picker-action.primary:hover { color: var(--cal-on-accent); filter: brightness(1.1); background: var(--cal-accent); }

    /* flatpickr restyle (peek) */
    .flatpickr-calendar { background: transparent; border: none; box-shadow: none; font-family: inherit; line-height: 1.5; }
    .flatpickr-calendar:before, .flatpickr-calendar:after { display: none; }
    .flatpickr-months { background: transparent; display: none; }
    .flatpickr-weekdays { background: transparent; }
    span.flatpickr-weekday { color: var(--cal-muted); font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    .flatpickr-current-month { color: var(--cal-text); font-weight: 700; }
    .flatpickr-monthDropdown-months { background: transparent; color: var(--cal-text); font-weight: 700; text-align: center; }
    .flatpickr-monthDropdown-month { text-align: center; }
    .flatpickr-prev-month, .flatpickr-next-month { color: var(--cal-muted); transition: color 0.15s ease; }
    .flatpickr-prev-month:hover, .flatpickr-next-month:hover { color: var(--cal-accent); }
    .flatpickr-day {
      position: relative; color: var(--cal-text); border-radius: 999px;
      height: 34px; line-height: 34px; font-size: 13px;
      font-variant-numeric: tabular-nums;
      transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
    }
    .flatpickr-day:hover { background: var(--cal-hover); transform: scale(1.1); z-index: 2; }
    .flatpickr-day.today { font-weight: 800; color: var(--cal-accent); border-color: var(--cal-today-border); box-shadow: inset 0 0 0 1.5px var(--cal-today-border); }
    .flatpickr-day.today:hover, .flatpickr-day.today:focus { background: var(--cal-hover); color: var(--cal-accent); border-color: var(--cal-today-border); }
    .flatpickr-day.selected, .flatpickr-day.selected:hover { background: var(--cal-selected-bg); color: var(--cal-selected-text); border-color: var(--cal-selected-bg); box-shadow: 0 4px 14px var(--cal-ring); transform: scale(1.06); }
    .flatpickr-day.weekend.selected { color: var(--cal-selected-text); }
    .flatpickr-day.selected.prevMonthDay, .flatpickr-day.selected.nextMonthDay { background: var(--cal-selected-bg); color: var(--cal-selected-text); border-color: var(--cal-selected-bg); }
    .flatpickr-day.weekend { font-weight: 600; }
    .flatpickr-day.prevMonthDay, .flatpickr-day.nextMonthDay, .flatpickr-day.flatpickr-disabled, .flatpickr-day.notAllowed { color: var(--cal-nojot); opacity: 0.55; }
    .flatpickr-day.prevMonthDay:hover, .flatpickr-day.nextMonthDay:hover, .flatpickr-day.prevMonthDay:focus, .flatpickr-day.nextMonthDay:focus { background: var(--cal-hover); }
    .flatpickr-day.flatpickr-disabled:hover { color: var(--cal-nojot); background: transparent; }
    .flatpickr-weekwrapper { width: 40px; }
    .flatpickr-weekwrapper .flatpickr-weeks { width: 40px; padding: 0 !important; box-shadow: 1px 0 0 var(--cal-border); }
    .flatpickr-weeks span.flatpickr-day, .flatpickr-weeks span.flatpickr-day:hover {
      color: var(--cal-muted); background: transparent; cursor: pointer;
      border-radius: 999px; font-size: 11px; font-weight: 700;
    }
    .flatpickr-weeks span.flatpickr-day:hover { color: var(--cal-accent); background: var(--cal-hover); transform: none; }

    /* ---------- full-year viewer ---------- */
    .year-toolbar {
      position: sticky; top: 0; z-index: 20;
      display: flex; align-items: center; flex-wrap: wrap; gap: 10px;
      padding: 16px 22px 14px;
      background: color-mix(in srgb, var(--cal-bg) 84%, transparent);
      -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--cal-border);
    }
    .year-headline { display: flex; flex-direction: column; margin-right: auto; min-width: 140px; }
    .year-title { font-size: 36px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.02; font-variant-numeric: tabular-nums; }
    .year-summary { font-size: 12.5px; color: var(--cal-muted); margin-top: 4px; font-variant-numeric: tabular-nums; }
    .year-title-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 0; border: none; background: none; cursor: pointer; color: var(--cal-text); text-align: left;
    }
    .year-title-btn .material-symbols-outlined { font-size: 22px; color: var(--cal-muted); transition: transform 0.18s ease; }
    .year-title-btn:hover .material-symbols-outlined { color: var(--cal-accent); }
    .year-title-btn[aria-expanded="true"] .material-symbols-outlined { transform: rotate(180deg); }
    .year-picker {
      order: 10; width: 100%;
      display: flex; align-items: center; gap: 8px;
      padding: 10px 12px; margin-top: 4px;
      border: 1px solid var(--cal-border); border-radius: 20px;
      background: color-mix(in srgb, var(--cal-text) 4%, var(--cal-surface));
    }
    .year-picker[hidden] { display: none; }
    .year-chips { display: flex; gap: 7px; flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; padding: 2px; }
    .year-chips::-webkit-scrollbar { display: none; }
    .year-chip {
      flex: none; height: 34px; padding: 0 15px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg); color: var(--cal-text);
      font-size: 13.5px; font-weight: 700; font-variant-numeric: tabular-nums;
      transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .year-chip:hover { border-color: var(--cal-accent); color: var(--cal-accent); background: var(--cal-hover); transform: translateY(-1px); }
    .year-chip:active { transform: scale(0.96); }
    .year-chip.is-selected { background: var(--cal-accent); border-color: transparent; color: var(--cal-on-accent); box-shadow: 0 4px 12px var(--cal-ring); }
    .year-chip.is-today { box-shadow: inset 0 0 0 1.5px var(--cal-accent); }
    .year-chip.is-selected.is-today { box-shadow: 0 4px 12px var(--cal-ring), inset 0 0 0 1.5px var(--cal-on-accent); }
    .tool-btn {
      display: inline-flex; align-items: center; gap: 5px;
      height: 36px; padding: 0 14px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--cal-border); background: var(--cal-chip-bg); color: var(--cal-text);
      font-size: 13px; font-weight: 700;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
      transition: transform 0.15s ease, background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease, filter 0.15s ease;
    }
    .tool-btn:hover { transform: translateY(-1px); border-color: var(--cal-accent); color: var(--cal-accent); background: var(--cal-hover); }
    .tool-btn:active { transform: translateY(0) scale(0.97); }
    .tool-btn .material-symbols-outlined { font-size: 19px; }
    #todayBtn { background: var(--cal-accent); border-color: transparent; color: var(--cal-on-accent); }
    #todayBtn:hover { color: var(--cal-on-accent); filter: brightness(1.1); background: var(--cal-accent); }
    .year-toolbar .theme-caption { width: 100%; padding-top: 2px; }
    .year-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 18px; padding: 20px 22px 84px;
    }
    .yr-month {
      background: var(--cal-surface); border: 1px solid var(--cal-border); border-radius: 20px;
      padding: 14px 14px 16px;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.09);
      transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
    }
    .yr-month:hover { transform: translateY(-2px); box-shadow: 0 14px 30px rgba(0, 0, 0, 0.14); }
    .yr-month.current {
      border-color: var(--cal-accent);
      box-shadow: 0 0 0 1px var(--cal-accent), 0 12px 28px rgba(0, 0, 0, 0.13);
      background: linear-gradient(180deg, color-mix(in srgb, var(--cal-accent) 8%, var(--cal-surface)), var(--cal-surface) 42%);
    }
    .yr-month-head {
      position: relative; cursor: pointer;
      display: flex; align-items: center; gap: 2px;
      font-size: 15px; font-weight: 800; letter-spacing: 0.01em; color: var(--cal-text);
      padding: 4px 6px 10px; margin-bottom: 8px;
      border-bottom: 2px solid color-mix(in srgb, var(--cal-accent) 28%, var(--cal-border));
      border-radius: 10px 10px 0 0;
      transition: background-color 0.15s ease, color 0.15s ease;
    }
    .yr-month-head:hover { color: var(--cal-accent); background: var(--cal-hover); }
    .month-index {
      position: absolute; right: 4px; top: 50%; transform: translateY(-58%);
      font-size: 34px; font-weight: 800; line-height: 1; letter-spacing: -0.03em;
      color: color-mix(in srgb, var(--cal-accent) 17%, transparent);
      pointer-events: none; font-variant-numeric: tabular-nums;
    }
    .month-badge {
      display: inline-block; margin-left: 8px; flex: none;
      font-size: 9px; font-weight: 800; letter-spacing: 0.09em;
      padding: 3px 8px; border-radius: 999px;
      background: var(--cal-accent); color: var(--cal-on-accent);
    }
    .yr-row { display: grid; grid-template-columns: 28px repeat(7, 1fr); gap: 2px; }
    .yr-dow {
      font-size: 10.5px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase;
      color: var(--cal-muted); text-align: center; padding: 4px 0;
    }
    .yr-week {
      position: relative; align-self: center;
      height: 26px; display: flex; align-items: center; justify-content: center;
      border-radius: 999px; cursor: pointer; padding: 0;
      font-size: 10.5px; font-weight: 700; color: var(--cal-muted);
      background: color-mix(in srgb, var(--cal-text) 7%, transparent);
      font-variant-numeric: tabular-nums;
      transition: background-color 0.15s ease, color 0.15s ease, transform 0.12s ease;
    }
    .yr-week:hover { background: var(--cal-hover); color: var(--cal-accent); transform: scale(1.08); }
    .yr-day {
      position: relative; text-align: center; cursor: pointer;
      padding: 8px 0 11px; border-radius: 999px; color: var(--cal-text);
      font-variant-numeric: tabular-nums;
      transition: transform 0.12s ease, background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
    }
    .yr-day:hover { background: var(--cal-hover); transform: scale(1.07); box-shadow: 0 3px 10px rgba(0, 0, 0, 0.12); z-index: 1; }
    .yr-day.today { background: var(--cal-accent); color: var(--cal-on-accent); font-weight: 800; box-shadow: 0 4px 12px var(--cal-ring); }
    .yr-day.weekend { font-weight: 600; }
    .year-legend {
      position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 20;
      display: flex; gap: 16px; flex-wrap: wrap; align-items: center; justify-content: center;
      width: max-content; max-width: calc(100% - 28px);
      padding: 10px 18px; border-radius: 999px;
      background: color-mix(in srgb, var(--cal-surface) 88%, transparent);
      -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
      border: 1px solid var(--cal-border);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.16);
      color: var(--cal-muted); font-size: 12px;
    }
    .legend-item { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
    .legend-weekend { color: var(--cal-weekend); background: var(--cal-weekend-bg); border-radius: 999px; padding: 2px 8px; font-weight: 700; }
    @media (max-width: 640px) {
      .year-toolbar { padding: 14px 16px 12px; }
      .year-title { font-size: 28px; }
      .year-grid { grid-template-columns: 1fr; padding: 14px 14px 84px; gap: 14px; }
      .year-legend { border-radius: 18px; }
      .year-cache-note { bottom: 88px; }
      .peek-shell { margin: 10px auto; }
    }
    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
      body, .flatpickr-day, .icon-btn, .tool-btn, .yr-month, .yr-day, .yr-week, .monthly-cta, .cache-refresh { transition: none; }
      .cache-dot.is-refreshing { animation: none; }
      .flatpickr-day:hover, .icon-btn:hover, .tool-btn:hover, .yr-month:hover, .yr-day:hover, .yr-week:hover, .monthly-cta:hover { transform: none; }
    }
`;
}

const COMMON_EMBED_JS = `
    var CFG = window.__CAL_CFG__;
    var MONTH_NAMES = window.__CAL_MONTH_NAMES__;
    var NEWLINE = String.fromCharCode(10);

    function getMaterialIcon(name, extraClass) {
      var el = document.createElement("span");
      el.setAttribute("class", "material-symbols-outlined" + (extraClass ? " " + extraClass : ""));
      el.textContent = name;
      return el;
    }

    var MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

    /* Generic week info (week + week-year) for any first day of week.
       Mirrors getWeekInfo() in lib/utils/dateUtils.js; keep the two in sync
       (the test suite cross-checks them). */
    function getWeekInfo(date) {
      var startDow = CFG.fdow % 7; /* 1..7 -> 1..6,0 */
      var start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      var offset = (start.getDay() - startDow + 7) % 7;
      start.setDate(start.getDate() - offset);
      var pivot = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 3);
      var weekYear = pivot.getFullYear();
      var jan4 = new Date(weekYear, 0, 4);
      var jan4Offset = (jan4.getDay() - startDow + 7) % 7;
      var week1Start = new Date(weekYear, 0, 4 - jan4Offset);
      return {
        week: Math.round((start - week1Start) / MS_PER_WEEK) + 1,
        weekYear: weekYear
      };
    }

    function getWeekCount(date) {
      return getWeekInfo(date).week;
    }

    /* Exposed for the Jest cross-checks against the server-side helpers. */
    window.__calGetWeekInfo = getWeekInfo;
    window.__calGetWeekCount = getWeekCount;

    function wordBucket(wordCount, maxWordCount) {
      var count = Number(wordCount) || 0;
      var max = Number(maxWordCount) || 0;
      if (count <= 0 || max <= 0) return 0;
      var ratio = count / max;
      if (ratio <= 0.25) return 1;
      if (ratio <= 0.5) return 2;
      if (ratio <= 0.75) return 3;
      return 4;
    }

    /* Exposed for the Jest cross-check against getWordCountBucket(). */
    window.__calWordBucket = wordBucket;

    function appendWordDot(container, wordCount, maxWordCount) {
      if (!CFG.showWordCountDots) return;
      var bucket = wordBucket(wordCount, maxWordCount);
      if (!bucket) return;
      var dot = document.createElement("span");
      dot.setAttribute("class", "wc-dot wc-b" + bucket);
      dot.setAttribute("title", (Number(wordCount) || 0) + " words");
      container.append(dot);
    }

    function applyTheme(result) {
      if (!result || !result.vars) return;
      var root = document.documentElement;
      Object.keys(result.vars).forEach(function (name) {
        root.style.setProperty(name, result.vars[name]);
      });
      root.style.colorScheme = result.mode === "dark" ? "dark" : "light";
      CFG.themeName = result.name;
      document.querySelectorAll(".theme-caption").forEach(function (el) {
        el.textContent = "Theme: " + result.name;
      });
      document.querySelectorAll(".theme-button").forEach(function (el) {
        el.setAttribute("title", "Theme: " + result.name + " — click to cycle (4 light / 4 dark)");
      });
    }

    function cycleTheme() {
      return window.callAmplenotePlugin("cycle-theme").then(function (result) {
        applyTheme(result);
        return result;
      });
    }

    function applySettings(settings) {
      if (!settings) return;
      /* tagsString drives the cache signature, so it must be updated or a
         tag-only change would keep serving the old cached jots. */
      CFG.tagsString = settings.tagsString || "";
      CFG.fdow = settings.fdow;
      CFG.fdowJs = settings.fdow % 7;
      CFG.highlightWeekends = settings.highlightWeekends;
      CFG.showWordCountDots = settings.showWordCountDots;
      CFG.showTaskIndicators = settings.showTaskIndicators;
    }

    function getTaskDot(hasTasks) {
      var dot = document.createElement("span");
      dot.setAttribute("class", "task-dot " + hasTasks);
      dot.setAttribute("title", hasTasks === "done" ? "All tasks done" : "Has open tasks");
      return dot;
    }

    function taskTooltipLine(hasTasks, openCount, totalCount) {
      var open = Number(openCount) || 0;
      var total = Number(totalCount) || 0;
      if (!hasTasks || hasTasks === "none") return "No tasks";
      if (hasTasks === "done") return "All " + total + " task" + (total === 1 ? "" : "s") + " done";
      return open + " open task" + (open === 1 ? "" : "s") + " · " + total + " total";
    }

    function dayTooltip(dateObj, drawResult) {
      var lines = [MONTH_NAMES[dateObj.getMonth()] + " " + dateObj.getDate() + ", " + dateObj.getFullYear()];
      if (drawResult && drawResult[0]) {
        if (CFG.showWordCountDots) lines.push((Number(drawResult[2]) || 0) + " words");
        if (CFG.showTaskIndicators) lines.push(taskTooltipLine(drawResult[1], drawResult[4], drawResult[5]));
      } else {
        lines.push("No note yet");
      }
      return lines.join(NEWLINE);
    }

    function decorateDay(dayElem, dateObj, drawResult) {
      var hasJot = drawResult && drawResult[0];
      var hasTasks = drawResult && drawResult[1];
      if (hasJot) {
        if (CFG.showTaskIndicators && hasTasks && hasTasks !== "none") dayElem.append(getTaskDot(hasTasks));
        appendWordDot(dayElem, drawResult[2], drawResult[3]);
      } else {
        dayElem.classList.add("no-jot");
      }
      dayElem.setAttribute("title", dayTooltip(dateObj, drawResult));
      if (CFG.highlightWeekends && (dateObj.getDay() === 0 || dateObj.getDay() === 6)) {
        dayElem.classList.add("weekend");
      }
    }

    /* ---------- browser cache (localStorage; jot metadata only) ----------
       Shape: { version: 2, signature, refreshedAt, maxWordCount,
                daily: [...all years...], weekly: [...], monthly: [...] }
       Data is all-years, so month/year navigation never needs a fetch. The
       host is seeded from this cache on open; only the Refresh button (or a
       signature miss) runs a real fetch and rewrites it. Temporary "local-"
       UUIDs (which change after sync) are never stored. */
    var CAL_CACHE_KEY = CFG.cacheKey || "calendarPro.cache.v2";
    var CAL_CACHE_VERSION = 2;
    var calCacheMemoryFallback = null;
    var calHostDataSignature = null;

    function calCacheSignature() {
      return (CFG.tagsString || "") + "|" + (CFG.showWordCountDots ? "1" : "0") + "|" + (CFG.showTaskIndicators ? "1" : "0");
    }

    /* Exposed for the Jest cross-check against getEmbedCacheSignature(). */
    window.__calCacheSignature = calCacheSignature;

    function calCacheRead() {
      try {
        var rawLocal = window.localStorage.getItem(CAL_CACHE_KEY);
        if (rawLocal) {
          var parsedLocal = JSON.parse(rawLocal);
          if (parsedLocal && typeof parsedLocal === "object") return parsedLocal;
        }
      } catch (e) { /* storage unavailable: fall through */ }
      try {
        var rawSession = window.sessionStorage.getItem(CAL_CACHE_KEY);
        if (rawSession) {
          var parsedSession = JSON.parse(rawSession);
          if (parsedSession && typeof parsedSession === "object") return parsedSession;
        }
      } catch (e) { /* storage unavailable: fall through */ }
      return calCacheMemoryFallback;
    }

    function calCacheWrite(data) {
      calCacheMemoryFallback = data;
      if (!data) return;
      var raw = "";
      try { raw = JSON.stringify(data); } catch (e) { return; }
      try { window.localStorage.setItem(CAL_CACHE_KEY, raw); return; } catch (e) { /* quota/blocked: try session storage */ }
      try { window.sessionStorage.setItem(CAL_CACHE_KEY, raw); } catch (e) { /* memory fallback already set */ }
    }

    function calSanitizeJotList(list) {
      if (!Array.isArray(list)) return [];
      return list.filter(function (jot) {
        return jot && typeof jot === "object"
          && typeof jot.uuid === "string" && jot.uuid.length > 0
          && jot.uuid.indexOf("local-") !== 0;
      });
    }

    function calCacheIsValid(cache) {
      return !!(cache && cache.version === CAL_CACHE_VERSION
        && Array.isArray(cache.daily)
        && Array.isArray(cache.weekly)
        && Array.isArray(cache.monthly)
        && cache.signature === calCacheSignature());
    }

    function calCacheMergeSnapshot(snapshot) {
      var cache = calCacheRead();
      if (!cache || cache.version !== CAL_CACHE_VERSION) {
        cache = { version: CAL_CACHE_VERSION, signature: calCacheSignature(), daily: [], weekly: [], monthly: [], refreshedAt: null, maxWordCount: 0 };
      }
      if (Array.isArray(snapshot.jots)) cache.daily = calSanitizeJotList(snapshot.jots);
      if (Array.isArray(snapshot.weekJots)) cache.weekly = calSanitizeJotList(snapshot.weekJots);
      if (Array.isArray(snapshot.monthJots)) cache.monthly = calSanitizeJotList(snapshot.monthJots);
      cache.signature = snapshot.signature || calCacheSignature();
      cache.maxWordCount = snapshot.maxWordCount || 0;
      if (snapshot.refreshedAt) cache.refreshedAt = snapshot.refreshedAt;
      calCacheWrite(cache);
      return cache;
    }

    function calCacheSeedPayload(cache) {
      return {
        jots: calSanitizeJotList(cache.daily),
        weekJots: calSanitizeJotList(cache.weekly),
        monthJots: calSanitizeJotList(cache.monthly),
        maxWordCount: cache.maxWordCount || 0,
        refreshedAt: cache.refreshedAt || null,
        signature: cache.signature,
        year: new Date().getFullYear()
      };
    }

    function cacheFreshness(refreshedAt, isRefreshing) {
      if (isRefreshing) return "refreshing";
      if (!refreshedAt) return "none";
      var d = new Date(refreshedAt);
      var now = new Date();
      var isToday = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
      return isToday ? "today" : "stale";
    }

    function updateCacheNote(refreshedAt, isRefreshing) {
      var state = cacheFreshness(refreshedAt, isRefreshing);
      var text;
      var tip;
      if (state === "refreshing") {
        text = "Refreshing…";
        tip = "Refreshing calendar data — this may take a few moments";
      } else if (state === "today") {
        text = "Refreshed today, " + new Date(refreshedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        tip = "Cache refreshed today";
      } else if (state === "stale") {
        text = "Refreshed " + new Date(refreshedAt).toLocaleDateString() + ", " + new Date(refreshedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        tip = "Cache is older than today — press Refresh to update";
      } else {
        text = "Not refreshed yet";
        tip = "No refresh yet — press Refresh to fetch and cache";
      }
      document.querySelectorAll(".cache-info").forEach(function (el) { el.textContent = text; });
      document.querySelectorAll(".cache-dot").forEach(function (el) {
        el.setAttribute("class", "cache-dot is-" + state);
        el.setAttribute("data-state", state);
      });
      document.querySelectorAll(".cache-pill").forEach(function (el) { el.setAttribute("title", tip); });
    }

    function initCacheNote() {
      var cache = calCacheRead();
      updateCacheNote(cache && cache.refreshedAt, false);
      return cache;
    }

    /* Ensures the host holds data: seeds it from the browser cache when valid
       (no Amplenote fetch), otherwise fetches once and stores the fresh
       snapshot back into the cache. Data is all-years, so "year" is only
       passed through to the fetch call. forceRefresh always fetches.
       Resolves with the cache object (possibly null). */
    function fetchAndMergeCalendarData(year) {
      var currentCache = calCacheRead();
      updateCacheNote(currentCache && currentCache.refreshedAt, true);
      return window.callAmplenotePlugin("fetch", String(year) + "-01-01")
        .then(function () { return window.callAmplenotePlugin("cache-snapshot"); })
        .then(function (snapshot) {
          if (snapshot && Array.isArray(snapshot.jots)) calCacheMergeSnapshot(snapshot);
          var next = calCacheRead();
          calHostDataSignature = calCacheSignature();
          updateCacheNote(next && next.refreshedAt, false);
          return next;
        })
        .catch(function () {
          var current = calCacheRead();
          updateCacheNote(current && current.refreshedAt, false);
          return current;
        });
    }

    function ensureCalendarData(year, forceRefresh) {
      var cache = calCacheRead();
      if (!forceRefresh && calCacheIsValid(cache)) {
        updateCacheNote(cache.refreshedAt, false);
        if (calHostDataSignature === cache.signature) {
          return Promise.resolve(cache);
        }
        return window.callAmplenotePlugin("seed-cache", calCacheSeedPayload(cache)).then(function (result) {
          /* The host rejects seeds whose signature does not match its current
             settings (e.g. settings changed in another tab); fetch instead. */
          if (result && (result.rejected === true || (result.applied === false && result.signature !== cache.signature))) {
            return fetchAndMergeCalendarData(year);
          }
          calHostDataSignature = cache.signature;
          return cache;
        }, function () { return fetchAndMergeCalendarData(year); });
      }
      return fetchAndMergeCalendarData(year);
    }

    /* After a note is created from a click, fold the host's appended jot
       back into the browser cache (refreshedAt intentionally unchanged). */
    function syncCacheAfterCreate() {
      return window.callAmplenotePlugin("cache-snapshot").then(function (snapshot) {
        if (snapshot && Array.isArray(snapshot.jots)) {
          var merged = calCacheMergeSnapshot(snapshot);
          updateCacheNote(merged && merged.refreshedAt, false);
        }
      }, function () {});
    }

    /* Confirmation pop-up shown before a manual refresh. Framed as an
       alert: explains the re-fetch, that timing depends on how many notes
       match the tags and on device/connection speed, and that it may take
       a few moments. onConfirm must return a promise. */
    function showRefreshConfirm(onConfirm) {
      if (document.querySelector(".cal-modal-backdrop")) return;
      var busy = false;
      var backdrop = document.createElement("div");
      backdrop.setAttribute("class", "cal-modal-backdrop");
      var card = document.createElement("div");
      card.setAttribute("class", "cal-modal-card");
      card.setAttribute("role", "alertdialog");
      card.setAttribute("aria-modal", "true");
      card.setAttribute("aria-labelledby", "calModalTitle");
      card.setAttribute("aria-describedby", "calModalText");
      var title = document.createElement("h2");
      title.setAttribute("class", "cal-modal-title");
      title.setAttribute("id", "calModalTitle");
      title.textContent = "Refresh calendar data?";
      var text = document.createElement("p");
      text.setAttribute("class", "cal-modal-text");
      text.setAttribute("id", "calModalText");
      text.textContent = "Calendar Pro will re-fetch your daily, weekly and monthly notes from Amplenote and replace the copy cached in this browser. Depending on how many notes match your tags and on your device or connection speed, this may take a few moments — the calendar stays as it is until the refresh finishes.";
      var status = document.createElement("p");
      status.setAttribute("class", "cal-modal-status");
      status.setAttribute("role", "status");
      status.hidden = true;
      status.textContent = "Refreshing — please wait…";
      var actions = document.createElement("div");
      actions.setAttribute("class", "cal-modal-actions");
      var cancelBtn = document.createElement("button");
      cancelBtn.setAttribute("type", "button");
      cancelBtn.setAttribute("class", "cal-modal-btn cal-modal-cancel");
      cancelBtn.textContent = "Not now";
      var confirmBtn = document.createElement("button");
      confirmBtn.setAttribute("type", "button");
      confirmBtn.setAttribute("class", "cal-modal-btn cal-modal-confirm primary");
      confirmBtn.textContent = "Refresh now";
      function close() { backdrop.remove(); }
      cancelBtn.addEventListener("click", function () { if (!busy) close(); });
      backdrop.addEventListener("click", function (event) { if (!busy && event.target === backdrop) close(); });
      backdrop.addEventListener("keydown", function (event) { if (!busy && event.key === "Escape") close(); });
      confirmBtn.addEventListener("click", function () {
        if (busy) return;
        busy = true;
        cancelBtn.disabled = true;
        confirmBtn.disabled = true;
        status.hidden = false;
        Promise.resolve().then(function () { return onConfirm(); }).then(function () { close(); }, function () { close(); });
      });
      actions.append(cancelBtn, confirmBtn);
      card.append(title, text, status, actions);
      backdrop.append(card);
      document.body.append(backdrop);
      cancelBtn.focus();
    }

    var calRefreshInFlight = false;

    /* Refresh-button flow: warn first (pop-up), then force a re-fetch and
       done callback (a redraw) once the cache has been replaced. */
    function runCalendarRefresh(year, done) {
      if (calRefreshInFlight) return;
      showRefreshConfirm(function () {
        calRefreshInFlight = true;
        return ensureCalendarData(year, true).then(function () {
          calRefreshInFlight = false;
          if (done) done();
        }, function () {
          calRefreshInFlight = false;
          if (done) done();
        });
      });
    }
`;

/**
 * Peek Viewer HTML — single-month Flatpickr calendar (calendar-pro-old.js).
 *
 * @param {{ settings: object, theme: object, cacheKey?: string }} args
 * @returns {string} Full HTML document for renderEmbed.
 */
export function buildPeekHtml({ settings, theme, cacheKey }) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>${sharedCss(theme)}
  </style>
</head>
<body>
  <main class="peek-shell">
    <header class="peek-topbar">
      <div class="brand">
        <span class="brand-tile" id="brandTile" aria-hidden="true"></span>
        <span class="brand-text">
          <span class="brand-name">Calendar Pro</span>
          <span class="brand-sub theme-caption">Theme: ${escapeHtml(theme.name)}</span>
        </span>
      </div>
      <div class="topbar-actions">
        <button type="button" class="icon-btn" id="peekTodayBtn" title="Jump to today" aria-label="Jump to today"></button>
        <button type="button" class="icon-btn" id="peekRefreshBtn" title="Refresh jots" aria-label="Refresh jots"></button>
        <button type="button" class="icon-btn theme-button" id="peekThemeBtn" title="Theme: ${escapeHtml(theme.name)} — click to cycle (4 light / 4 dark)" aria-label="Cycle theme"></button>
        <button type="button" class="icon-btn" id="peekSettingsBtn" title="Calendar settings" aria-label="Calendar settings"></button>
      </div>
    </header>
    <nav class="month-nav" aria-label="Month navigation">
      <button type="button" class="icon-btn" id="monthPrevBtn" title="Previous month" aria-label="Previous month"></button>
      <button type="button" class="month-title-btn" id="monthTitleBtn" title="Choose month and year" aria-label="Choose month and year" aria-expanded="false" aria-haspopup="true"><span id="monthTitleText">…</span><span id="monthTitleChevron" aria-hidden="true"></span></button>
      <button type="button" class="icon-btn" id="monthNextBtn" title="Next month" aria-label="Next month"></button>
      <button type="button" class="monthly-cta" id="peekMonthlyBtn" title="Monthly jot for this month" aria-label="Monthly note">
        <span class="cta-icon" id="monthlyCtaIcon"></span>
      </button>
    </nav>
    <div class="month-picker" id="monthPicker" hidden>
      <div class="picker-year-row">
        <button type="button" class="icon-btn" id="pickerPrevYear" title="Previous year" aria-label="Previous year"></button>
        <span class="picker-year-label" id="pickerYearLabel"></span>
        <button type="button" class="icon-btn" id="pickerNextYear" title="Next year" aria-label="Next year"></button>
      </div>
      <div class="month-grid" id="monthGrid"></div>
      <div class="picker-footer">
        <button type="button" class="picker-action primary" id="pickerTodayBtn">Today</button>
        <button type="button" class="picker-action" id="pickerCloseBtn">Close</button>
      </div>
    </div>
    <div class="calendar-stage">
      <div class="datepicker-root" id="datepicker"></div>
    </div>
    <div class="peek-filterbar">
      <div class="peek-tags" id="peekTags" title="Tag settings" role="button" tabindex="0" aria-label="Tag settings"></div>
      <span class="jot-badge" id="jotBadge"></span>
    </div>
    <p class="hint-line">• Click a day, week number, or the monthly button to open it</p>
    <p class="hint-line hint-line-2">• Missing notes ask before creating</p>
    <div class="cache-pill" id="peekCachePill">
      <span class="cache-dot" aria-hidden="true"></span>
      <span class="cache-info" id="peekCacheInfo" role="status" aria-live="polite"></span>
      <span class="cache-sep" aria-hidden="true"></span>
      <button type="button" class="cache-refresh" id="peekCacheRefreshBtn" title="Refresh calendar data" aria-label="Refresh calendar data"></button>
    </div>
  </main>
  <script>
    window.__CAL_CFG__ = ${buildConfigJson(settings, theme, cacheKey)};
    window.__CAL_MONTH_NAMES__ = ${scriptSafeJson(MONTH_NAMES)};
${COMMON_EMBED_JS}
    var fpInstance = null;

    var LOAD_TIMEOUT_MS = 8000;

    function _loadAsset(el, url, label) {
      return new Promise(function (resolve) {
        var settled = false;
        var timer = setTimeout(function () {
          if (settled) return;
          settled = true;
          console.warn("Calendar Pro: timed out loading " + label, url);
          resolve(false);
        }, LOAD_TIMEOUT_MS);
        function finish(ok) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(ok);
        }
        el.addEventListener("load", function () { finish(true); });
        el.addEventListener("error", function () {
          console.warn("Calendar Pro: failed to load " + label, url);
          finish(false);
        });
        document.head.prepend(el);
      });
    }

    function _loadLibrary(url) {
      var script = document.createElement("script");
      script.setAttribute("type", "text/javascript");
      script.setAttribute("src", url);
      return _loadAsset(script, url, "script");
    }

    function _loadStyles(url) {
      var sheet = document.createElement("link");
      sheet.setAttribute("rel", "stylesheet");
      sheet.setAttribute("href", url);
      return _loadAsset(sheet, url, "stylesheet");
    }

    function handleSettings(fpInst) {
      window.callAmplenotePlugin("settings").then(function (result) {
        if (!result || result.status === "canceled") return;
        applySettings(result.settings);
        fpInst.set("locale", { firstDayOfWeek: CFG.fdowJs });
        // Signature changed (tags/toggles) -> ensureCalendarData re-fetches;
        // render-only changes (start day) reuse the cache.
        fetchNotes(false, fpInst);
      });
    }

    var pickerYear = null;

    function setMonthTitle(fpInst) {
      document.getElementById("monthTitleText").textContent = MONTH_NAMES[fpInst.currentMonth] + " " + fpInst.currentYear;
    }

    function renderMonthPicker() {
      var grid = document.getElementById("monthGrid");
      grid.replaceChildren();
      document.getElementById("pickerYearLabel").textContent = String(pickerYear);
      var today = new Date();
      MONTH_NAMES.forEach(function (name, idx) {
        var cell = document.createElement("button");
        cell.setAttribute("type", "button");
        var isActive = fpInstance && pickerYear === fpInstance.currentYear && idx === fpInstance.currentMonth;
        var isToday = pickerYear === today.getFullYear() && idx === today.getMonth();
        cell.setAttribute("class", "month-cell" + (isActive ? " is-active" : "") + (isToday ? " is-today" : ""));
        cell.textContent = name.slice(0, 3);
        cell.setAttribute("title", name + " " + pickerYear);
        cell.setAttribute("aria-label", name + " " + pickerYear);
        if (isActive) cell.setAttribute("aria-current", "true");
        cell.addEventListener("click", function () { jumpToMonth(pickerYear, idx); });
        grid.append(cell);
      });
    }

    function jumpToMonth(year, monthIdx) {
      if (!fpInstance) return;
      fpInstance.jumpToDate(new Date(year, monthIdx, 1), true);
      closeMonthPicker();
    }

    function openMonthPicker() {
      if (!fpInstance) return;
      pickerYear = fpInstance.currentYear;
      renderMonthPicker();
      document.getElementById("monthPicker").hidden = false;
      document.getElementById("monthTitleBtn").setAttribute("aria-expanded", "true");
      // Move focus into the panel so Escape/arrow keys work immediately.
      var active = document.querySelector(".month-cell.is-active") || document.querySelector(".month-cell");
      if (active) active.focus();
    }

    function closeMonthPicker() {
      var picker = document.getElementById("monthPicker");
      var hadFocus = picker.contains(document.activeElement);
      picker.hidden = true;
      document.getElementById("monthTitleBtn").setAttribute("aria-expanded", "false");
      if (hadFocus) document.getElementById("monthTitleBtn").focus();
    }

    function wirePeekChrome() {
      initCacheNote();
      document.getElementById("brandTile").append(getMaterialIcon("calendar_month"));
      document.getElementById("peekTodayBtn").append(getMaterialIcon("prompt_suggestion"));
      document.getElementById("peekRefreshBtn").append(getMaterialIcon("refresh"));
      document.getElementById("peekCacheRefreshBtn").append(getMaterialIcon("refresh"), document.createTextNode("Refresh"));
      document.getElementById("peekThemeBtn").append(getMaterialIcon("palette"));
      document.getElementById("peekSettingsBtn").append(getMaterialIcon("settings"));
      document.getElementById("monthlyCtaIcon").append(getMaterialIcon("description"));
      document.getElementById("monthPrevBtn").append(getMaterialIcon("chevron_left"));
      document.getElementById("monthNextBtn").append(getMaterialIcon("chevron_right"));
      document.getElementById("monthTitleChevron").append(getMaterialIcon("expand_more"));
      document.getElementById("pickerPrevYear").append(getMaterialIcon("chevron_left"));
      document.getElementById("pickerNextYear").append(getMaterialIcon("chevron_right"));
      document.getElementById("peekTodayBtn").addEventListener("click", function () {
        if (!fpInstance) return;
        fpInstance.jumpToDate(new Date(), true);
        redrawCalendar(fpInstance);
      });
      document.getElementById("peekRefreshBtn").addEventListener("click", function () {
        if (fpInstance) runCalendarRefresh(fpInstance.currentYear, function () { redrawCalendar(fpInstance); });
      });
      document.getElementById("peekCacheRefreshBtn").addEventListener("click", function () {
        if (fpInstance) runCalendarRefresh(fpInstance.currentYear, function () { redrawCalendar(fpInstance); });
      });
      document.getElementById("peekThemeBtn").addEventListener("click", function () {
        cycleTheme();
      });
      document.getElementById("peekSettingsBtn").addEventListener("click", function () {
        if (fpInstance) handleSettings(fpInstance);
      });
      var tagsEl = document.getElementById("peekTags");
      tagsEl.addEventListener("click", function () {
        if (fpInstance) handleSettings(fpInstance);
      });
      tagsEl.addEventListener("keydown", function (event) {
        if (fpInstance && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          handleSettings(fpInstance);
        }
      });
      document.getElementById("peekMonthlyBtn").addEventListener("click", function () {
        if (!fpInstance) return;
        var currentDate = new Date(fpInstance.currentYear, fpInstance.currentMonth);
        window.callAmplenotePlugin("navigate-month", currentDate, false).then(function (result) {
          fpInstance.selectedDates = [];
          if (result && result.created) {
            syncCacheAfterCreate().then(function () { redrawCalendar(fpInstance); });
          } else {
            redrawCalendar(fpInstance);
          }
        });
      });
      document.getElementById("monthPrevBtn").addEventListener("click", function () {
        if (fpInstance) fpInstance.jumpToDate(new Date(fpInstance.currentYear, fpInstance.currentMonth - 1, 1), true);
      });
      document.getElementById("monthNextBtn").addEventListener("click", function () {
        if (fpInstance) fpInstance.jumpToDate(new Date(fpInstance.currentYear, fpInstance.currentMonth + 1, 1), true);
      });
      document.getElementById("monthTitleBtn").addEventListener("click", function () {
        if (document.getElementById("monthPicker").hidden) openMonthPicker();
        else closeMonthPicker();
      });
      document.getElementById("pickerPrevYear").addEventListener("click", function () {
        pickerYear -= 1;
        renderMonthPicker();
      });
      document.getElementById("pickerNextYear").addEventListener("click", function () {
        pickerYear += 1;
        renderMonthPicker();
      });
      document.getElementById("pickerTodayBtn").addEventListener("click", function () {
        var today = new Date();
        pickerYear = today.getFullYear();
        jumpToMonth(today.getFullYear(), today.getMonth());
      });
      document.getElementById("pickerCloseBtn").addEventListener("click", function () {
        closeMonthPicker();
        document.getElementById("monthTitleBtn").focus();
      });
      document.getElementById("monthPicker").addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
          closeMonthPicker();
          document.getElementById("monthTitleBtn").focus();
        }
      });
    }

    function updateTopbarState(fpInst) {
      var today = new Date();
      var isCurrentMonth = fpInst.currentMonth === today.getMonth() && fpInst.currentYear === today.getFullYear();
      document.getElementById("peekTodayBtn").classList.toggle("is-dim", isCurrentMonth);
    }

    function fetchNotes(forceRefresh, fpInst) {
      return ensureCalendarData(fpInst.currentYear, forceRefresh).then(function () {
        redrawCalendar(fpInst);
      });
    }

    function drawWeeklyNotes(fpInst) {
      /* Pass the actual row date (not the first of the month) so the host can
         derive the correct week + week-year, including boundary weeks that
         belong to the previous/next year. */
      var firstOfMonth = new Date(fpInst.currentYear, fpInst.currentMonth, 1);
      var offset = (firstOfMonth.getDay() - CFG.fdowJs + 7) % 7;
      var weeks = document.querySelectorAll(".flatpickr-weeks .flatpickr-day");
      weeks.forEach(function (element, row) {
        var rowDate = new Date(fpInst.currentYear, fpInst.currentMonth, 1 - offset + row * 7);
        var weekNumber = String(getWeekInfo(rowDate).week);
        window.callAmplenotePlugin("draw-week", rowDate, false, weekNumber).then(function (drawResult) {
          if (drawResult && drawResult[0]) {
            if (CFG.showTaskIndicators && drawResult[1] && drawResult[1] !== "none") element.append(getTaskDot(drawResult[1]));
            if (CFG.showTaskIndicators) element.setAttribute("title", "Week " + weekNumber + NEWLINE + taskTooltipLine(drawResult[1], drawResult[2], drawResult[3]));
          } else {
            element.classList.add("no-jot");
          }
        });
        element.addEventListener("click", function () {
          window.callAmplenotePlugin("navigate-week", rowDate, false, weekNumber).then(function (result) {
            fpInst.selectedDates = [];
            if (result && result.created) {
              syncCacheAfterCreate().then(function () { redrawCalendar(fpInst); });
            } else {
              redrawCalendar(fpInst);
            }
          });
        });
      });
    }

    function updateMonthlyCta(fpInst) {
      var btn = document.getElementById("peekMonthlyBtn");
      if (!btn || !fpInst) return;
      var currentDate = new Date(fpInst.currentYear, fpInst.currentMonth);
      btn.setAttribute("aria-label", "Monthly note for " + MONTH_NAMES[fpInst.currentMonth] + " " + fpInst.currentYear);
      window.callAmplenotePlugin("draw-month", currentDate, false).then(function (drawResult) {
        var hasJot = drawResult && drawResult[0];
        btn.classList.toggle("no-jot", !hasJot);
        var iconWrap = document.getElementById("monthlyCtaIcon");
        iconWrap.querySelectorAll(".task-dot").forEach(function (el) { el.remove(); });
        if (CFG.showTaskIndicators && hasJot && drawResult[1] && drawResult[1] !== "none") iconWrap.append(getTaskDot(drawResult[1]));
        btn.setAttribute("title", "Monthly note: Month of " + MONTH_NAMES[fpInst.currentMonth] + ", " + fpInst.currentYear + (hasJot ? (CFG.showTaskIndicators ? NEWLINE + taskTooltipLine(drawResult[1], drawResult[2], drawResult[3]) : "") : NEWLINE + "No monthly note yet"));
      });
    }

    function redrawCalendar(fpInst) {
      fpInst.redraw();
      setMonthTitle(fpInst);
      updateTopbarState(fpInst);
      updateMonthlyCta(fpInst);
      drawWeeklyNotes(fpInst);
      refreshFilterBar(fpInst);
    }

    function refreshFilterBar(fpInst) {
      window.callAmplenotePlugin("refresh").then(function (args) {
        if (args) drawFilterBar(args[0], args[1]);
      });
    }

    function drawFilterBar(userTags, jotsCount) {
      var tagsEl = document.getElementById("peekTags");
      tagsEl.replaceChildren();
      String(userTags || "").split(",").filter(Boolean).forEach(function (tag) {
        var chip = document.createElement("span");
        chip.setAttribute("class", "tag-chip");
        chip.append(getMaterialIcon("tag"), document.createTextNode(tag));
        tagsEl.append(chip);
      });
      document.getElementById("jotBadge").textContent = String(jotsCount) + (Number(jotsCount) === 1 ? " jot" : " jots");
    }

    Promise.all([
      _loadLibrary("https://cdn.jsdelivr.net/npm/flatpickr@4.6.13/dist/flatpickr.min.js"),
      _loadStyles("https://cdn.jsdelivr.net/npm/flatpickr@4.6.13/dist/flatpickr.min.css"),
      _loadStyles("${MATERIAL_ICONS_URL}")
    ]).then(function () {
      wirePeekChrome();
      if (typeof flatpickr !== "function") {
        console.error("Calendar Pro: Flatpickr failed to load; calendar unavailable.");
        return;
      }
      fpInstance = flatpickr("#datepicker", {
        dateFormat: "F J, Y",
        weekNumbers: true,
        clickOpens: false,
        inline: true,
        static: true,
        locale: { firstDayOfWeek: CFG.fdowJs },
        getWeek: function (date) { return getWeekCount(date); },
        onReady: function (selectedDates, dateStr, fp) { fetchNotes(false, fp); },
        onMonthChange: function (selectedDates, dateStr, fp) { ensureCalendarData(fp.currentYear, false).then(function () { redrawCalendar(fp); }); },
        onYearChange: function (selectedDates, dateStr, fp) { ensureCalendarData(fp.currentYear, false).then(function () { redrawCalendar(fp); }); },
        onChange: function (selectedDates, dateStr, fp) {
          window.callAmplenotePlugin("navigate", selectedDates[0], false, dateStr).then(function (result) {
            fp.selectedDates = [];
            if (result && result.created) {
              syncCacheAfterCreate().then(function () { redrawCalendar(fp); });
            } else {
              redrawCalendar(fp);
            }
          });
          drawWeeklyNotes(fp);
        },
        onDayCreate: function (dObj, dStr, fp, dayElem) {
          window.callAmplenotePlugin("draw", dayElem.dateObj).then(function (drawResult) {
            decorateDay(dayElem, dayElem.dateObj, drawResult);
          });
        }
      });
    });
  </script>
</body>
</html>`;
}

/**
 * Full-screen year HTML — 12 mini months with clickable days/weeks/months.
 *
 * @param {{ settings: object, theme: object, cacheKey?: string }} args
 * @returns {string} Full HTML document for renderEmbed.
 */
export function buildYearHtml({ settings, theme, cacheKey }) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>${sharedCss(theme)}
  </style>
</head>
<body>
  <div class="year-toolbar">
    <div class="year-headline">
      <button type="button" class="year-title-btn" id="yearTitleBtn" title="Choose year" aria-label="Choose year" aria-expanded="false"><span class="year-title" id="yearTitle"></span><span id="yearTitleChevron" aria-hidden="true"></span></button>
      <span class="year-summary" id="yearSummary"></span>
    </div>
    <button type="button" class="tool-btn" id="prevYearBtn" title="Previous year"></button>
    <button type="button" class="tool-btn" id="nextYearBtn" title="Next year"></button>
    <button type="button" class="tool-btn" id="todayBtn">Today</button>
    <button type="button" class="tool-btn" id="refreshBtn" title="Refresh jots"></button>
    <button type="button" class="tool-btn theme-button" id="themeBtn" title="Theme: ${escapeHtml(theme.name)} — click to cycle (4 light / 4 dark)"></button>
    <button type="button" class="tool-btn" id="settingsBtn" title="Calendar settings"></button>
    <span class="theme-caption" style="text-align:left"></span>
    <div class="year-picker" id="yearPicker" hidden>
      <button type="button" class="icon-btn" id="yearWindowPrev" title="Earlier years" aria-label="Earlier years"></button>
      <div class="year-chips" id="yearChips"></div>
      <button type="button" class="icon-btn" id="yearWindowNext" title="Later years" aria-label="Later years"></button>
    </div>
  </div>
  <div class="year-grid" id="yearGrid"></div>
  <div class="cache-pill year-cache-note" id="yearCachePill">
    <span class="cache-dot" aria-hidden="true"></span>
    <span class="cache-info" id="yearCacheInfo" role="status" aria-live="polite"></span>
    <span class="cache-sep" aria-hidden="true"></span>
    <button type="button" class="cache-refresh" id="yearCacheRefreshBtn" title="Refresh calendar data" aria-label="Refresh calendar data"></button>
  </div>
  <div class="year-legend" id="yearLegend"></div>
  <script>
    window.__CAL_CFG__ = ${buildConfigJson(settings, theme, cacheKey)};
    window.__CAL_MONTH_NAMES__ = ${scriptSafeJson(MONTH_NAMES)};
${COMMON_EMBED_JS}
    var displayYear = new Date().getFullYear();
    var WEEKDAY_LETTERS_MON_FIRST = ["M", "T", "W", "T", "F", "S", "S"];

    function isoDate(year, monthIndex, day) {
      var dateObj = new Date(year, monthIndex, day);
      var pad = function (value) { return String(value).padStart(2, "0"); };
      return dateObj.getFullYear() + "-" + pad(dateObj.getMonth() + 1) + "-" + pad(dateObj.getDate());
    }

    var EMPTY_YEAR_PATCH = { daily: [], weekly: [], monthly: [], maxWordCount: 0 };

    function fetchYearPatch(year) {
      return window.callAmplenotePlugin("draw-year", isoDate(year, 0, 1));
    }

    function indexYearPatch(patch) {
      var dailyByDay = {};
      ((patch && patch.daily) || []).forEach(function (j) { dailyByDay[j.year + "-" + j.month + "-" + j.day] = j; });
      var weeklyByWeek = {};
      ((patch && patch.weekly) || []).forEach(function (j) { weeklyByWeek[j.year + "-" + j.week] = j; });
      var monthlyByMonth = {};
      ((patch && patch.monthly) || []).forEach(function (j) { monthlyByMonth[j.year + "-" + j.month] = j; });
      return {
        dailyByDay: dailyByDay,
        weeklyByWeek: weeklyByWeek,
        monthlyByMonth: monthlyByMonth,
        maxWordCount: (patch && patch.maxWordCount) || 0
      };
    }

    function weekdayLetters() {
      var shift = (CFG.fdow + 6) % 7;
      return WEEKDAY_LETTERS_MON_FIRST.slice(shift).concat(WEEKDAY_LETTERS_MON_FIRST.slice(0, shift));
    }

    function renderLegend() {
      var legend = document.getElementById("yearLegend");
      legend.replaceChildren();
      if (CFG.highlightWeekends) {
        var item = document.createElement("span");
        item.setAttribute("class", "legend-item");
        var swatch = document.createElement("span");
        swatch.setAttribute("class", "legend-weekend");
        swatch.textContent = "Sat/Sun";
        item.append(swatch, document.createTextNode("weekend"));
        legend.append(item);
      }
      if (CFG.showWordCountDots) {
        var labels = ["fewest words", "short", "medium", "longest"];
        for (var b = 1; b <= 4; b++) {
          var dotItem = document.createElement("span");
          dotItem.setAttribute("class", "legend-item");
          var dot = document.createElement("span");
          dot.setAttribute("class", "wc-dot legend-dot wc-b" + b);
          dotItem.append(dot, document.createTextNode(labels[b - 1]));
          legend.append(dotItem);
        }
        var note = document.createElement("span");
        note.textContent = "Dot colour is comparative to the longest fetched jot.";
        legend.append(note);
      }
    }

    function renderYear() {
      ensureCalendarData(displayYear, false)
        .then(function () { return fetchYearPatch(displayYear); })
        .then(function (patch) { buildYearGrid(patch || EMPTY_YEAR_PATCH); })
        .catch(function (error) {
          console.error("Calendar Pro year view failed:", error);
          buildYearGrid(EMPTY_YEAR_PATCH);
        });
    }

    function renderYearAfterNavigate(result) {
      if (result && result.created) {
        syncCacheAfterCreate().then(function () { renderYear(); });
      } else {
        renderYear();
      }
    }

    function makeActivatable(el, tabIndex) {
      el.setAttribute("tabindex", tabIndex === undefined ? "0" : String(tabIndex));
      el.setAttribute("role", "button");
      el.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          el.click();
        }
      });
    }

    function buildYearGrid(patch) {
      var yearIndex = indexYearPatch(patch);
      document.getElementById("yearTitle").textContent = String(displayYear);
      var summaryEl = document.getElementById("yearSummary");
      if (summaryEl) {
        var weeklyCount = ((patch && patch.weekly) || []).filter(function (j) { return Number(j.year) === displayYear; }).length;
        var monthlyCount = ((patch && patch.monthly) || []).filter(function (j) { return Number(j.year) === displayYear; }).length;
        summaryEl.textContent = ((patch && patch.daily) || []).length + " daily · " + weeklyCount + " weekly · " + monthlyCount + " monthly notes in " + displayYear;
      }
      document.querySelector(".theme-caption").textContent = "Theme: " + CFG.themeName;
      var grid = document.getElementById("yearGrid");
      grid.replaceChildren();
      var letters = weekdayLetters();
      var today = new Date();
      var dayCells = [];

      for (var m = 0; m < 12; m++) {
        (function (monthIndex) {
          var section = document.createElement("div");
          section.setAttribute("class", "yr-month");
          var head = document.createElement("div");
          head.setAttribute("class", "yr-month-head");
          head.setAttribute("title", "Monthly note: Month of " + MONTH_NAMES[monthIndex] + ", " + displayYear);
          head.setAttribute("aria-label", "Monthly note: Month of " + MONTH_NAMES[monthIndex] + ", " + displayYear);
          head.textContent = MONTH_NAMES[monthIndex] + " " + displayYear;
          var monthJot = yearIndex.monthlyByMonth[displayYear + "-" + MONTH_NAMES[monthIndex]];
          if (monthJot) {
            if (CFG.showTaskIndicators && monthJot.hasTasks && monthJot.hasTasks !== "none") head.append(getTaskDot(monthJot.hasTasks));
            if (CFG.showTaskIndicators) head.setAttribute("title", head.getAttribute("title") + NEWLINE + taskTooltipLine(monthJot.hasTasks, monthJot.openTaskCount, monthJot.totalTaskCount));
          } else {
            head.classList.add("no-jot");
          }
          if (displayYear === today.getFullYear() && monthIndex === today.getMonth()) {
            section.classList.add("current");
            var badge = document.createElement("span");
            badge.setAttribute("class", "month-badge");
            badge.textContent = "NOW";
            head.append(document.createTextNode(" "), badge);
          }
          var ghostIndex = document.createElement("span");
          ghostIndex.setAttribute("class", "month-index");
          ghostIndex.setAttribute("aria-hidden", "true");
          ghostIndex.textContent = String(monthIndex + 1).padStart(2, "0");
          head.append(ghostIndex);
          makeActivatable(head);
          head.addEventListener("click", function () {
            window.callAmplenotePlugin("navigate-month", isoDate(displayYear, monthIndex, 1), false)
              .then(function (result) { renderYearAfterNavigate(result); });
          });
          section.append(head);

          var headRow = document.createElement("div");
          headRow.setAttribute("class", "yr-row");
          headRow.append(document.createElement("div"));
          letters.forEach(function (letter) {
            var cell = document.createElement("div");
            cell.setAttribute("class", "yr-dow");
            cell.textContent = letter;
            headRow.append(cell);
          });
          section.append(headRow);

          var firstOfMonth = new Date(displayYear, monthIndex, 1);
          var offset = (firstOfMonth.getDay() - CFG.fdowJs + 7) % 7;
          var daysInMonth = new Date(displayYear, monthIndex + 1, 0).getDate();
          var rowCount = Math.ceil((offset + daysInMonth) / 7);

          for (var r = 0; r < rowCount; r++) {
            var row = document.createElement("div");
            row.setAttribute("class", "yr-row");
            var rowFirstDate = new Date(displayYear, monthIndex, 1 - offset + r * 7);
            var weekInfo = getWeekInfo(rowFirstDate);
            var weekNumber = weekInfo.week;
            var weekYear = weekInfo.weekYear;
            var weekCell = document.createElement("div");
            weekCell.setAttribute("class", "yr-week");
            weekCell.setAttribute("title", "Weekly note: Week " + weekNumber + " of " + weekYear);
            weekCell.setAttribute("aria-label", "Weekly note: Week " + weekNumber + " of " + weekYear);
            weekCell.textContent = "W" + weekNumber;
            var weekJot = yearIndex.weeklyByWeek[weekYear + "-" + weekNumber];
            if (weekJot) {
              if (CFG.showTaskIndicators && weekJot.hasTasks && weekJot.hasTasks !== "none") weekCell.append(getTaskDot(weekJot.hasTasks));
              if (CFG.showTaskIndicators) weekCell.setAttribute("title", weekCell.getAttribute("title") + NEWLINE + taskTooltipLine(weekJot.hasTasks, weekJot.openTaskCount, weekJot.totalTaskCount));
            } else {
              weekCell.classList.add("no-jot");
            }
            (function (rowDate, wn) {
              makeActivatable(weekCell);
              weekCell.addEventListener("click", function () {
                window.callAmplenotePlugin(
                  "navigate-week",
                  isoDate(rowDate.getFullYear(), rowDate.getMonth(), rowDate.getDate()),
                  false,
                  String(wn)
                ).then(function (result) { renderYearAfterNavigate(result); });
              });
            })(rowFirstDate, weekNumber);
            row.append(weekCell);

            for (var c = 0; c < 7; c++) {
              var dayNumber = r * 7 + c - offset + 1;
              var dayCell = document.createElement("div");
              if (dayNumber < 1 || dayNumber > daysInMonth) {
                dayCell.setAttribute("class", "yr-day yr-blank");
                row.append(dayCell);
                continue;
              }
              var cellDate = new Date(displayYear, monthIndex, dayNumber);
              dayCell.setAttribute("class", "yr-day");
              dayCell.setAttribute("title", MONTH_NAMES[monthIndex] + " " + dayNumber + ", " + displayYear);
              dayCell.setAttribute("aria-label", MONTH_NAMES[monthIndex] + " " + dayNumber + ", " + displayYear);
              dayCell.append(document.createTextNode(String(dayNumber)));
              if (cellDate.getFullYear() === today.getFullYear() && cellDate.getMonth() === today.getMonth() && cellDate.getDate() === today.getDate()) {
                dayCell.classList.add("today");
              }
              var dayJot = yearIndex.dailyByDay[displayYear + "-" + MONTH_NAMES[monthIndex] + "-" + dayNumber];
              decorateDay(dayCell, cellDate, [
                Boolean(dayJot),
                dayJot && dayJot.hasTasks,
                dayJot ? (dayJot.wordCount || 0) : 0,
                yearIndex.maxWordCount,
                dayJot ? (dayJot.openTaskCount || 0) : 0,
                dayJot ? (dayJot.totalTaskCount || 0) : 0
              ]);
              (function (cell, dn) {
                makeActivatable(cell, "-1");
                dayCells.push(cell);
                cell.addEventListener("click", function () {
                  var dateStr = MONTH_NAMES[monthIndex] + " " + dn + ", " + displayYear;
                  window.callAmplenotePlugin("navigate", isoDate(displayYear, monthIndex, dn), false, dateStr)
                    .then(function (result) { renderYearAfterNavigate(result); });
                });
              })(dayCell, dayNumber);
              row.append(dayCell);
            }
            section.append(row);
          }
          grid.append(section);
        })(m);
      }

      /* Roving tabindex for day cells: only one day is in the tab order, and
         arrow keys move focus between days (avoids ~365 tab stops). */
      if (dayCells.length) {
        var startCell = dayCells.filter(function (cell) {
          return cell.classList.contains("today");
        })[0] || dayCells[0];
        startCell.setAttribute("tabindex", "0");
        grid.onkeydown = function (event) {
          var index = dayCells.indexOf(event.target);
          if (index < 0) return;
          var delta = event.key === "ArrowRight" ? 1
            : event.key === "ArrowLeft" ? -1
              : event.key === "ArrowDown" ? 7
                : event.key === "ArrowUp" ? -7
                  : 0;
          if (!delta) return;
          var next = dayCells[index + delta];
          if (!next) return;
          event.preventDefault();
          event.target.setAttribute("tabindex", "-1");
          next.setAttribute("tabindex", "0");
          next.focus();
        };
      }
      renderLegend();
    }

    function refreshAndRender() {
      runCalendarRefresh(displayYear, function () { renderYear(); });
    }

    var yearWindowStart = null;

    function renderYearChips() {
      var chips = document.getElementById("yearChips");
      chips.replaceChildren();
      var todayYear = new Date().getFullYear();
      for (var y = yearWindowStart; y < yearWindowStart + 12; y++) {
        (function (yearVal) {
          var chip = document.createElement("button");
          chip.setAttribute("type", "button");
          chip.setAttribute("class", "year-chip" + (yearVal === displayYear ? " is-selected" : "") + (yearVal === todayYear ? " is-today" : ""));
          chip.textContent = String(yearVal);
          if (yearVal === displayYear) chip.setAttribute("aria-current", "true");
          chip.addEventListener("click", function () {
            displayYear = yearVal;
            closeYearPicker();
            renderYear();
          });
          chips.append(chip);
        })(y);
      }
    }

    function openYearPicker() {
      if (yearWindowStart === null || displayYear < yearWindowStart || displayYear >= yearWindowStart + 12) {
        yearWindowStart = displayYear - 1;
      }
      renderYearChips();
      document.getElementById("yearPicker").hidden = false;
      document.getElementById("yearTitleBtn").setAttribute("aria-expanded", "true");
      // Move focus into the panel so Escape works immediately.
      var selectedChip = document.querySelector(".year-chip.is-selected") || document.querySelector(".year-chip");
      if (selectedChip) selectedChip.focus();
    }

    function closeYearPicker() {
      var picker = document.getElementById("yearPicker");
      var hadFocus = picker.contains(document.activeElement);
      picker.hidden = true;
      document.getElementById("yearTitleBtn").setAttribute("aria-expanded", "false");
      if (hadFocus) document.getElementById("yearTitleBtn").focus();
    }

    document.getElementById("prevYearBtn").append(getMaterialIcon("chevron_left"), document.createTextNode("Prev"));
    document.getElementById("nextYearBtn").append(document.createTextNode("Next"), getMaterialIcon("chevron_right"));
    document.getElementById("refreshBtn").append(getMaterialIcon("refresh"));
    document.getElementById("yearCacheRefreshBtn").append(getMaterialIcon("refresh"), document.createTextNode("Refresh"));
    document.getElementById("themeBtn").append(getMaterialIcon("palette"));
    document.getElementById("settingsBtn").append(getMaterialIcon("settings"));
    document.getElementById("yearTitleChevron").append(getMaterialIcon("expand_more"));
    document.getElementById("yearWindowPrev").append(getMaterialIcon("chevron_left"));
    document.getElementById("yearWindowNext").append(getMaterialIcon("chevron_right"));
    document.getElementById("prevYearBtn").addEventListener("click", function () { displayYear -= 1; renderYear(); });
    document.getElementById("nextYearBtn").addEventListener("click", function () { displayYear += 1; renderYear(); });
    document.getElementById("todayBtn").addEventListener("click", function () { displayYear = new Date().getFullYear(); renderYear(); });
    document.getElementById("refreshBtn").addEventListener("click", refreshAndRender);
    document.getElementById("yearCacheRefreshBtn").addEventListener("click", refreshAndRender);
    document.getElementById("themeBtn").addEventListener("click", function () { cycleTheme(); });
    document.getElementById("settingsBtn").addEventListener("click", function () {
      window.callAmplenotePlugin("settings").then(function (result) {
        if (!result || result.status === "canceled") return;
        applySettings(result.settings);
        renderYear();
      });
    });
    document.getElementById("yearTitleBtn").addEventListener("click", function () {
      if (document.getElementById("yearPicker").hidden) openYearPicker();
      else closeYearPicker();
    });
    document.getElementById("yearWindowPrev").addEventListener("click", function () {
      yearWindowStart -= 12;
      renderYearChips();
    });
    document.getElementById("yearWindowNext").addEventListener("click", function () {
      yearWindowStart += 12;
      renderYearChips();
    });
    document.getElementById("yearPicker").addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeYearPicker();
        document.getElementById("yearTitleBtn").focus();
      }
    });

    initCacheNote();
    _loadIconsAndRender();
    function _loadIconsAndRender() {
      var link = document.createElement("link");
      link.setAttribute("rel", "stylesheet");
      link.setAttribute("href", "${MATERIAL_ICONS_URL}");
      document.head.prepend(link);
      renderYear();
    }
  </script>
</body>
</html>`;
}
