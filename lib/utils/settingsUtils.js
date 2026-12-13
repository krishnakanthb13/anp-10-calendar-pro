import {
    DEFAULT_FDOW,
    DEFAULT_HIGHLIGHT_WEEKENDS,
    DEFAULT_SHOW_TASK_INDICATORS,
    DEFAULT_SHOW_WORD_COUNT_DOTS,
    DEFAULT_TAGS,
    DEFAULT_THEME_INDEX,
    MAX_TAGS,
} from "../constants/settings.js";
import { CALENDAR_THEMES } from "../constants/themes.js";

/**
 * Normalizes a `type: "tags"` prompt result (or a stored comma-separated
 * string) into an array of non-empty tag names, capped at MAX_TAGS (10).
 *
 * @param {string|string[]|null|undefined} input - Tag string or tag array.
 * @returns {string[]} Up to 10 trimmed, non-empty tags.
 */
export function parseTagsList(input) {
    const tags = Array.isArray(input)
        ? input
              .map((tag) =>
                  tag === null || tag === undefined ? "" : String(tag).trim(),
              )
              .filter(Boolean)
        : typeof input === "string" && input.trim()
          ? input
                .split(",")
                .map((tag) => tag.trim())
                .filter(Boolean)
          : [];
    return tags.slice(0, MAX_TAGS);
}

/**
 * Parses a persisted boolean-ish setting value.
 *
 * @param {*} value - Stored setting (string "true"/"false", boolean, etc.).
 * @param {boolean} fallback - Value used when `value` is unset/unrecognized.
 * @returns {boolean}
 */
export function parseBoolSetting(value, fallback) {
    if (value === true || value === "true" || value === 1 || value === "1")
        return true;
    if (value === false || value === "false" || value === 0 || value === "0")
        return false;
    return fallback;
}

/**
 * Coerces a first-day-of-week value to an integer in 1..7 (1 = Monday … 7 = Sunday).
 *
 * @param {*} value - Candidate FDOW value.
 * @returns {number} Valid FDOW, or DEFAULT_FDOW when invalid.
 */
export function normalizeFdow(value) {
    const parsed = Number.parseInt(value, 10);
    return Number.isInteger(parsed) && parsed >= 1 && parsed <= 7
        ? parsed
        : DEFAULT_FDOW;
}

/**
 * Coerces a theme index to a valid position in CALENDAR_THEMES.
 *
 * @param {*} value - Candidate theme index.
 * @returns {number} Index in 0..CALENDAR_THEMES.length-1.
 */
export function normalizeThemeIndex(value) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) return DEFAULT_THEME_INDEX;
    const len = CALENDAR_THEMES.length;
    return ((parsed % len) + len) % len;
}

/**
 * Builds the single shared settings object used by every view.
 *
 * @param {object} raw - Raw stored values keyed by the plugin's setting names.
 * @returns {{ fdow:number, tags:string[], tagsString:string, highlightWeekends:boolean,
 *   showWordCountDots:boolean, showTaskIndicators:boolean, themeIndex:number }}
 */
export function normalizeSettings(raw = {}) {
    const tags = parseTagsList(raw.tags);
    const effectiveTags = tags.length ? tags : [...DEFAULT_TAGS];
    return {
        fdow: normalizeFdow(raw.fdow),
        tags: effectiveTags,
        tagsString: effectiveTags.join(","),
        highlightWeekends: parseBoolSetting(
            raw.highlightWeekends,
            DEFAULT_HIGHLIGHT_WEEKENDS,
        ),
        showWordCountDots: parseBoolSetting(
            raw.showWordCountDots,
            DEFAULT_SHOW_WORD_COUNT_DOTS,
        ),
        showTaskIndicators: parseBoolSetting(
            raw.showTaskIndicators,
            DEFAULT_SHOW_TASK_INDICATORS,
        ),
        themeIndex: normalizeThemeIndex(raw.themeIndex),
    };
}

/** A single valid Amplenote tag (`^` negation, `-`/`_`/`/` allowed). */
const TAG_PATTERN = /^\^?[\w-]+(?:\/[\w-]+)*$/;

/**
 * @param {*} tag - Candidate tag.
 * @returns {boolean} True when the tag matches Amplenote's tag syntax.
 */
export function isValidTag(tag) {
    return TAG_PATTERN.test(String(tag ?? ""));
}

/**
 * Port of calendar-pro-old.js `validateSettings` verdicts.
 *
 * @param {{ fdow:*, tags:* }} settings - Candidate FDOW and tag string values.
 * @returns {[string, string]} [fdowVerdict, tagsVerdict]; empty string = valid.
 */
export function validateSettingsValues(settings = {}) {
    const fdowRaw = settings.fdow;
    const tagsRaw = settings.tags;
    const fdowVerdict = /^[1-7]$/.test(String(fdowRaw ?? ""))
        ? ""
        : "The first day of the week needs to be a number value between 1 and 7, where 1 = Monday, 2 = Tuesday etc.";

    const tags = parseTagsList(tagsRaw);
    const standaloneTags =
        typeof tagsRaw === "string" ? tagsRaw.split(",") : tags;
    const isValidTags = standaloneTags.every(isValidTag);
    const tagsVerdict = isValidTags
        ? ""
        : "The tags you have chosen are not valid. Please write the individual tags as strings, separated by a comma, without trailing spaces or commas.";

    return [fdowVerdict, tagsVerdict];
}

/**
 * Validates the single JSON settings value ("Calendar Pro Settings").
 * An unset/empty value is valid (defaults apply); malformed JSON is not.
 *
 * The host contract is "an array of error strings, or a falsy value when the
 * settings are valid", so this returns `null` (not `["", ""]`) on success.
 *
 * @param {*} rawValue - Stored setting value (expected: JSON string).
 * @returns {string[]|null} Non-empty error verdicts, or null when valid.
 */
export function validateStoredSettingsValue(rawValue) {
    if (typeof rawValue !== "string" || !rawValue.trim()) return null;
    const invalidJsonVerdict =
        "Calendar Pro Settings must be a valid JSON object (managed automatically by the plugin).";
    let parsed;
    try {
        parsed = JSON.parse(rawValue);
    } catch {
        return [invalidJsonVerdict];
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return [invalidJsonVerdict];
    }
    const verdicts = validateSettingsValues({
        fdow: parsed.fdow,
        tags: parsed.tags,
    }).filter(Boolean);
    return verdicts.length ? verdicts : null;
}
