import { firstRow } from "../../ui-model.js";
import { CYAN, NEAR_WHITE, LINE_GRAY, t, groupBox, hiText, arrowSel, scrollBar, textW, valUnit } from "../kit.js";
/** The page area. */
export const AREA = { x: 150, y: 55, w: 874, h: 678 };
export const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
/** The data panel right of the page's map: group boxes at x 730, 289 wide; R is the right edge for values. */
export const PX = 730, PW = 289, R = PX + PW - 12;
export const pbox = (y, h, title, body = "") => groupBox({ x: PX, y, w: PW, h, title, body });
/** Escaped data text, under the cursor (cyan box, black text) when `on`; the box a little wider, as textW runs short on W and M. */
export const curText = (x, y, s, size, on, ink = CYAN, anchor = "start") => on ? hiText(x, y, esc(s), size, anchor, textW(s, size) + (s.match(/[WM]/g)?.length ?? 0) * size * 0.2 + 2) : t(x, y, esc(s), size, ink, anchor);
/** Text cut to about w units. */
export const fit = (s, size, w) => {
    let out = s;
    while (out.length > 1 && textW(out, size) > w)
        out = out.slice(0, -1);
    return out;
};
/** A distance in nm with one decimal, the unit smaller. */
export const nm = (x, y, d, size = 20) => valUnit(x, y, d == null ? "__._" : d.toFixed(1), size, "NM", Math.round(size * 0.7), NEAR_WHITE);
/** Frequency capsule, right edge at xr, text baseline y; cyan under the cursor. */
export const freqPill = (xr, y, f, cursor = false, size = 17) => {
    const w = textW(f, size) + 12;
    return `<rect x="${+(xr - w).toFixed(1)}" y="${y - size + 1}" width="${+w.toFixed(1)}" height="${size + 5}" rx="${(size + 5) / 2}" fill="${cursor ? CYAN : "#000000"}" stroke="${LINE_GRAY}"/>` +
        t(+(xr - w / 2).toFixed(1), y, esc(f), size, cursor ? "#000000" : NEAR_WHITE, "middle");
};
/** An airport as a map point, for its symbol. */
export const aptPoint = (a) => ({ id: a.id, type: "APT", lat: a.lat, lon: a.lon });
/** Runways box (PDF 185): the runway with arrows toward the others, its size and, in full, surface and lighting. */
export function runwaysBox(y, a, rwy, cursor, full = true) {
    const r = a?.runways[rwy], n = a?.runways.length ?? 0, L = PX + 30;
    let m = "";
    if (r) {
        m = arrowSel(L, y + 31, esc(r.id), 20, { left: rwy > 0, right: rwy < n - 1, cursor, w: textW(r.id, 20) }) +
            `<text x="${L}" y="${y + 60}" style="fill:${NEAR_WHITE}"><tspan font-size="20">${r.length}</tspan><tspan font-size="14">FT</tspan><tspan font-size="20"> x ${r.width}</tspan><tspan font-size="14">FT</tspan></text>`;
        if (full)
            m += t(L, y + 90, esc(r.surface), 20, NEAR_WHITE) + (r.lights ? t(L, y + 120, `${esc(r.lights)} Lights`, 20, NEAR_WHITE) : "");
    }
    return pbox(y, full ? 134 : 74, "Runways", m);
}
/** Frequencies box: label and capsule per row, `rows` shown, scrolled to `sel`, the capsule under the cursor when `cursor`. */
export function freqsBox(y, h, rows, freqs, sel, cursor) {
    const top = firstRow(sel, freqs.length, rows);
    let m = freqs.slice(top, top + rows).map((f, i) => {
        const by = y + 30 + i * 30;
        return t(PX + 8, by, esc(fit(f.FreqLabel, 19, 170)), 19, NEAR_WHITE) + freqPill(R, by, f.Freq, cursor && top + i === sel);
    }).join("");
    if (freqs.length > rows)
        m += scrollBar(PX + PW - 5, y + 8, y + h - 6, top / freqs.length, (top + rows) / freqs.length);
    return pbox(y, h, "Frequencies", m);
}
/** The waypoint submenu (Direct To, Waypoint Information): its list in a box, `rows` at a time, scrolled to the selection. */
export function submenuBox(x, y, w, sub, rows = 8) {
    const top = firstRow(sub.sel, sub.items.length, rows), shown = sub.items.slice(top, top + rows), L = x + 4;
    return groupBox({ x, y, w, h: 26 + Math.max(1, shown.length) * 24, title: ["FPL", "NRST", "Recent", "User", "Airway"][sub.type] ?? "",
        body: shown.map((it, i) => (sub.onList && top + i === sub.sel ? hiText(L, y + 30 + i * 24, esc(it), 18) : t(L, y + 30 + i * 24, esc(it), 18, CYAN))).join("") +
            (sub.items.length > rows ? scrollBar(x + w - 8, y + 8, y + 18 + shown.length * 24, top / sub.items.length, (top + rows) / sub.items.length) : "") });
}
