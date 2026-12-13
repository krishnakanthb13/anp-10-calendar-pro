/**
 * The 8 cycling embed themes: 4 light themes followed by 4 dark themes.
 * The palette button in both viewers advances the persisted theme index
 * (0–7) via the host, so peek and full-year views always share one theme.
 *
 * Each theme exposes CSS variables consumed by lib/embedHtml.js.
 */
export const CALENDAR_THEMES = [
    {
        name: "Light Default",
        mode: "light",
        vars: {
            "--cal-bg": "#FFFFFF",
            "--cal-surface": "#F7F7FB",
            "--cal-text": "#222222",
            "--cal-muted": "#6E6E77",
            "--cal-nojot": "#8B8B94",
            "--cal-border": "#E4E4EA",
            "--cal-accent": "#5985E1",
            "--cal-weekend": "#C0392B",
            "--cal-weekend-bg": "#FDECEA",
            "--cal-today-border": "#5985E1",
            "--cal-selected-bg": "#5985E1",
            "--cal-selected-text": "#FFFFFF",

            "--cal-on-accent": "#FFFFFF",
            "--cal-chip-bg": "#FFFFFF",
            "--cal-dot-1": "#7BA7E8",
            "--cal-dot-2": "#5DA65D",
            "--cal-dot-3": "#E8933A",
            "--cal-dot-4": "#D64545",
        },
    },
    {
        name: "Light Ocean",
        mode: "light",
        vars: {
            "--cal-bg": "#EFF6FB",
            "--cal-surface": "#E2EFF8",
            "--cal-text": "#16323F",
            "--cal-muted": "#4F6E7E",
            "--cal-nojot": "#6A8A9E",
            "--cal-border": "#CFE2EE",
            "--cal-accent": "#1F7FB8",
            "--cal-weekend": "#A34E1B",
            "--cal-weekend-bg": "#FDEEE1",
            "--cal-today-border": "#1F7FB8",
            "--cal-selected-bg": "#1F7FB8",
            "--cal-selected-text": "#FFFFFF",

            "--cal-on-accent": "#FFFFFF",
            "--cal-chip-bg": "#FFFFFF",
            "--cal-dot-1": "#6FB3D8",
            "--cal-dot-2": "#3FA37C",
            "--cal-dot-3": "#E2A03F",
            "--cal-dot-4": "#D64545",
        },
    },
    {
        name: "Light Sepia",
        mode: "light",
        vars: {
            "--cal-bg": "#FAF3E7",
            "--cal-surface": "#F3E7D3",
            "--cal-text": "#433422",
            "--cal-muted": "#71603F",
            "--cal-nojot": "#9A7F5E",
            "--cal-border": "#E7D9C3",
            "--cal-accent": "#A86A21",
            "--cal-weekend": "#9C3D1E",
            "--cal-weekend-bg": "#F9E8DC",
            "--cal-today-border": "#A86A21",
            "--cal-selected-bg": "#A86A21",
            "--cal-selected-text": "#FFF8EE",

            "--cal-on-accent": "#FFF8EE",
            "--cal-chip-bg": "#FFFDF7",
            "--cal-dot-1": "#D3A85E",
            "--cal-dot-2": "#7D9B57",
            "--cal-dot-3": "#D17F2E",
            "--cal-dot-4": "#B23A3A",
        },
    },
    {
        name: "Light Rose",
        mode: "light",
        vars: {
            "--cal-bg": "#FDF2F5",
            "--cal-surface": "#FAE5EC",
            "--cal-text": "#46252F",
            "--cal-muted": "#7E5864",
            "--cal-nojot": "#9E7A86",
            "--cal-border": "#F1D3DD",
            "--cal-accent": "#C24A72",
            "--cal-weekend": "#8E44AD",
            "--cal-weekend-bg": "#F3E5FA",
            "--cal-today-border": "#C24A72",
            "--cal-selected-bg": "#C24A72",
            "--cal-selected-text": "#FFFFFF",

            "--cal-on-accent": "#FFFFFF",
            "--cal-chip-bg": "#FFFFFF",
            "--cal-dot-1": "#E08CA9",
            "--cal-dot-2": "#5DA65D",
            "--cal-dot-3": "#E8933A",
            "--cal-dot-4": "#D64545",
        },
    },
    {
        name: "Dark Default",
        mode: "dark",
        vars: {
            "--cal-bg": "#1E1E24",
            "--cal-surface": "#272730",
            "--cal-text": "#ECECF1",
            "--cal-muted": "#9A9AA6",
            "--cal-nojot": "#7C7C8A",
            "--cal-border": "#3A3A44",
            "--cal-accent": "#7FA6F0",
            "--cal-weekend": "#F0958A",
            "--cal-weekend-bg": "#3D2A28",
            "--cal-today-border": "#7FA6F0",
            "--cal-selected-bg": "#5985E1",
            "--cal-selected-text": "#FFFFFF",

            "--cal-on-accent": "#1E1E24",
            "--cal-chip-bg": "#2E2E38",
            "--cal-dot-1": "#7BA7E8",
            "--cal-dot-2": "#7BC47B",
            "--cal-dot-3": "#EFB15E",
            "--cal-dot-4": "#F07A7A",
        },
    },
    {
        name: "Dark Ocean",
        mode: "dark",
        vars: {
            "--cal-bg": "#0F2233",
            "--cal-surface": "#16303F",
            "--cal-text": "#E3F0F7",
            "--cal-muted": "#8FB0C4",
            "--cal-nojot": "#6489A3",
            "--cal-border": "#234557",
            "--cal-accent": "#56B6E8",
            "--cal-weekend": "#F5B27A",
            "--cal-weekend-bg": "#3A2E22",
            "--cal-today-border": "#56B6E8",
            "--cal-selected-bg": "#1F7FB8",
            "--cal-selected-text": "#FFFFFF",

            "--cal-on-accent": "#0F2233",
            "--cal-chip-bg": "#1B3A4D",
            "--cal-dot-1": "#6FC3E8",
            "--cal-dot-2": "#63C49B",
            "--cal-dot-3": "#EFBE62",
            "--cal-dot-4": "#F07A7A",
        },
    },
    {
        name: "Dark Forest",
        mode: "dark",
        vars: {
            "--cal-bg": "#16241B",
            "--cal-surface": "#1E3327",
            "--cal-text": "#E4F2E7",
            "--cal-muted": "#93B39E",
            "--cal-nojot": "#6E9682",
            "--cal-border": "#2A4A38",
            "--cal-accent": "#6FCF97",
            "--cal-weekend": "#EFA88F",
            "--cal-weekend-bg": "#38291F",
            "--cal-today-border": "#6FCF97",
            "--cal-selected-bg": "#2E8B57",
            "--cal-selected-text": "#FFFFFF",

            "--cal-on-accent": "#16241B",
            "--cal-chip-bg": "#233B2E",
            "--cal-dot-1": "#7FC8A9",
            "--cal-dot-2": "#8ED081",
            "--cal-dot-3": "#EFB15E",
            "--cal-dot-4": "#F07A7A",
        },
    },
    {
        name: "Dark Midnight",
        mode: "dark",
        vars: {
            "--cal-bg": "#1B1633",
            "--cal-surface": "#251E45",
            "--cal-text": "#ECE6FA",
            "--cal-muted": "#A79BD1",
            "--cal-nojot": "#8578B5",
            "--cal-border": "#372E63",
            "--cal-accent": "#A68BF0",
            "--cal-weekend": "#F095C8",
            "--cal-weekend-bg": "#3A2140",
            "--cal-today-border": "#A68BF0",
            "--cal-selected-bg": "#7B5CD6",
            "--cal-selected-text": "#FFFFFF",

            "--cal-on-accent": "#1B1633",
            "--cal-chip-bg": "#2C2452",
            "--cal-dot-1": "#A68BF0",
            "--cal-dot-2": "#6FD3B4",
            "--cal-dot-3": "#EFB15E",
            "--cal-dot-4": "#F07A7A",
        },
    },
];

/**
 * @param {*} index - Stored theme index (any shape; coerced defensively).
 * @returns {object} The theme at the clamped index.
 */
export function getTheme(index) {
    const parsed = Number.parseInt(index, 10);
    const safeIndex = Number.isNaN(parsed)
        ? 0
        : ((parsed % CALENDAR_THEMES.length) + CALENDAR_THEMES.length) %
          CALENDAR_THEMES.length;
    return CALENDAR_THEMES[safeIndex];
}

/**
 * @param {*} index - Current theme index.
 * @returns {{ index: number, theme: object }} Next index (wrapping 7 → 0) and its theme.
 */
export function nextTheme(index) {
    const current = getTheme(index);
    const nextIndex =
        (CALENDAR_THEMES.indexOf(current) + 1) % CALENDAR_THEMES.length;
    return { index: nextIndex, theme: CALENDAR_THEMES[nextIndex] };
}
