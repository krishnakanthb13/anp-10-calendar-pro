/**
 * Pure markdown table builder for the Month/Quarter/Year notes
 * (calendar-pro.js `_createMonthlyCalendar` / `_getMonthYearHeader`).
 */
import { getWeekInfo } from "./dateUtils.js";

const MONTH_HEADER_CELLS = [
    "J|A|N",
    "F|E|B",
    "M|A|R",
    "A|P|R",
    "M|A|Y",
    "J|U|N",
    "J|U|L",
    "A|U|G",
    "S|E|P",
    "O|C|T",
    "N|O|V",
    "D|E|C",
];

/**
 * Truncated three-letter month/year header row (e.g. "|-|F|E|B|-|2|6|-|").
 *
 * @param {string} monthYear - "M-YYYY"
 * @returns {string}
 */
export function getMonthYearHeader(monthYear) {
    const [monthRaw, yearRaw] = String(monthYear ?? "").split("-");
    const monthNumber = Number.parseInt(monthRaw, 10);
    const yearNumber = Number.parseInt(yearRaw, 10);
    const monthCells = MONTH_HEADER_CELLS[monthNumber - 1] ?? "?-?";
    const lastTwoDigits = Number.isInteger(yearNumber)
        ? String(Math.abs(yearNumber)).padStart(4, "0").slice(-2)
        : "??";
    const [firstDigit, secondDigit] = lastTwoDigits;
    return `|-|${monthCells}|-|${firstDigit}|${secondDigit}|-|`;
}

/**
 * Builds the markdown calendar table for one month, linking days that have
 * a daily jot. Week numbers prefix every row ("CW12" by default).
 *
 * @param {Map<string, {uuid:string}>} dailyJots - Map of day-number string → note handle.
 * @param {string} monthYear - "M-YYYY"
 * @param {{ fdow?: number, weekStartsOnMonday?: boolean, prefixWeek?: string }} [options]
 *   `fdow` (1 = Monday … 7 = Sunday from the shared settings) wins when
 *   given; otherwise the legacy Monday/Sunday boolean is used.
 * @returns {string} Markdown table.
 */
export function createMonthlyCalendarMarkdown(
    dailyJots,
    monthYear,
    options = {},
) {
    const { prefixWeek = "CW" } = options;
    const fdow = options.fdow ?? (options.weekStartsOnMonday ? 1 : 7);
    const fdowJs = fdow % 7;
    const [monthRaw, yearRaw] = String(monthYear ?? "").split("-");
    const monthNumber = Number.parseInt(monthRaw, 10);
    const year = Number.parseInt(yearRaw, 10);
    const monthIndex = monthNumber - 1;

    const monFirst = ["M", "T", "W", "T", "F", "S", "S"];
    const shift = (fdow + 6) % 7;
    const weekDays = monFirst.slice(shift).concat(monFirst.slice(0, shift));
    const header = `${getMonthYearHeader(monthYear)}\n|-|-|-|-|-|-|-|-|-|\n|${prefixWeek}#|${weekDays.join("|")}|\n`;

    if (
        !Number.isInteger(monthIndex) ||
        monthIndex < 0 ||
        monthIndex > 11 ||
        !Number.isInteger(year)
    ) {
        return header;
    }

    const firstOfMonth = new Date(year, monthIndex, 1);
    const dayOfWeek = (firstOfMonth.getDay() - fdowJs + 7) % 7;
    const totalDays = new Date(year, monthIndex + 1, 0).getDate();
    const rowCount = Math.ceil((dayOfWeek + totalDays) / 7);

    let table = header;
    for (let row = 0; row < rowCount; row++) {
        const rowStart = new Date(
            year,
            monthIndex,
            1 - dayOfWeek + row * 7,
        );
        const { week } = getWeekInfo(rowStart, fdow);
        table += `|${prefixWeek}${week}`;
        for (let column = 0; column < 7; column++) {
            const dayNumber = row * 7 + column - dayOfWeek + 1;
            if (dayNumber < 1 || dayNumber > totalDays) {
                table += "| ";
                continue;
            }
            const day = String(dayNumber);
            const jot = dailyJots?.get(day);
            table +=
                "|" +
                (jot
                    ? `[${day}](https://www.amplenote.com/notes/${jot.uuid})`
                    : day);
        }
        table += "|\n";
    }
    return table;
}
