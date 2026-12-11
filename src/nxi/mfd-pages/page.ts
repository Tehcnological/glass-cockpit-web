// What every NXi MFD page drawing is: markup for the page area right of the engine strip (x 150 to 1024, y 55 to 733)
// from the controller and the page's model, and the right-hand data panel the WPT and NRST pages share (G1000 NXi
// Pilot's Guide 190-03296-00, PDF 185 to 194). DOM-free.
import type { MfdController } from "../../mfd-controller.js";
import type { MfdPage } from "../../mfd/page.js";
import type { Airport } from "../../nav.js";
import type { MapPoint } from "../../map.js";
import { firstRow } from "../../ui-model.js";
import { CYAN, NEAR_WHITE, LINE_GRAY, t, groupBox, hiText, arrowSel, scrollBar, textW, valUnit } from "../kit.js";
import { symbol } from "../map-draw.js";

export type PageDraw = (c: MfdController, page: MfdPage) => string;
/** The page area. */
export const AREA = { x: 150, y: 55, w: 874, h: 678 } as const;
export const esc = (s: string) => String(s).replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** The data panel right of the page's map: group boxes at x 732, 288 wide; R is the right edge for values. */
export const PX = 732, PW = 288, R = PX + PW - 12;
export const pbox = (y: number, h: number, title: string, body = "") => groupBox({ x: PX, y, w: PW, h, title, body });
/** Escaped data text, under the cursor (cyan box, black text) when `on`; the box a little wider, as textW runs short on W and M. */
export const curText = (x: number, y: number, s: string, size: number, on: boolean, ink = CYAN, anchor = "start") =>
  on ? hiText(x, y, esc(s), size, anchor, textW(s, size) + (s.match(/[WM]/g)?.length ?? 0) * size * 0.2 + 2) : t(x, y, esc(s), size, ink, anchor);
/** Text cut to about w units. */
export const fit = (s: string, size: number, w: number) => {
  let out = s;
  while (out.length > 1 && textW(out, size) > w) out = out.slice(0, -1);
  return out;
};
/** A distance in nm with one decimal, the unit smaller. */
export const nm = (x: number, y: number, d: number | null | undefined, size = 20) => valUnit(x, y, d == null ? "__._" : d.toFixed(1), size, "NM", Math.round(size * 0.7), NEAR_WHITE);
/** Frequency capsule, right edge at xr, text baseline y; cyan under the cursor. */
export const freqPill = (xr: number, y: number, f: string, cursor = false, size = 17) => {
  const w = textW(f, size) + 12;
  return `<rect x="${+(xr - w).toFixed(1)}" y="${y - size + 1}" width="${+w.toFixed(1)}" height="${size + 5}" rx="${(size + 5) / 2}" fill="${cursor ? CYAN : "#000000"}" stroke="${LINE_GRAY}"/>` +
    t(+(xr - w / 2).toFixed(1), y, esc(f), size, cursor ? "#000000" : NEAR_WHITE, "middle");
};
/**
 * A waypoint entry (Direct To, WPT - Airport Information), 60 tall from top y at content left x, all cyan 18: the
 * identifier (markup, so a cursor or speller can show), the symbol 114 in at 90% and raised 4, the city 142 in, and the
 * facility name on the second line 4 in. `w`: the room for the city and name.
 */
export function wptEntry(x: number, y: number, w: number, id: string, p: MapPoint | undefined, city: string, name: string) {
  const sx = x + 124, sy = y + 11;
  return id + (p ? `<g transform="translate(${sx} ${sy}) scale(.9) translate(${-sx} ${-sy})">${symbol(p, sx, sy)}</g>` : "") +
    t(x + 142, y + 21, esc(fit(city, 18, w - 142)), 18, CYAN) + t(x + 4, y + 51, esc(fit(name, 18, w - 4)), 18, CYAN);
}
/** An airport as a map point, for its symbol. */
export const aptPoint = (a: Airport): MapPoint => ({ id: a.id, type: "APT", lat: a.lat, lon: a.lon });

/** A runway's surface as the Runways box names it: hard, turf, or nothing when unknown. */
export const surfaceName = (s = "") => /ASP|CON|PEM|BIT|PAV|HARD/i.test(s) ? "HARD SURFACE" : /TURF|GRASS|GRAV|GRVL|DIRT|SOFT|SAND/i.test(s) ? "TURF SURFACE" : "";

/** Runways box (PDF 185), 96 tall: the runway with arrows toward the others and its surface, then its size. */
export function runwaysBox(y: number, a: Airport | undefined, rwy: number, cursor: boolean) {
  const r = a?.runways[rwy], n = a?.runways.length ?? 0, L = PX + 20;
  const m = r ? arrowSel(L, y + 33, esc(r.id), 20, { left: rwy > 0, right: rwy < n - 1, cursor, w: textW(r.id, 20) }) + t(PX + PW - 8, y + 33, surfaceName(r.surface), 20, "#ffffff", "end") +
    `<text x="${PX + 17}" y="${y + 61}" style="fill:#ffffff"><tspan font-size="20">${r.length}</tspan><tspan font-size="14">FT</tspan><tspan font-size="20"> x ${r.width}</tspan><tspan font-size="14">FT</tspan></text>` : "";
  return pbox(y, 96, "Runways", m);
}

/** Frequencies box: label and capsule per row, 28 apart, `rows` shown, scrolled to `sel`, the capsule under the cursor when `cursor`. */
export function freqsBox(y: number, h: number, rows: number, freqs: { FreqLabel: string; Freq: string }[], sel: number, cursor: boolean) {
  const top = firstRow(sel, freqs.length, rows);
  let m = freqs.slice(top, top + rows).map((f, i) => {
    const by = y + 31 + i * 28;
    return t(PX + 8, by, esc(fit(f.FreqLabel, 19, 170)), 19, NEAR_WHITE) + freqPill(R, by, f.Freq, cursor && top + i === sel);
  }).join("");
  if (freqs.length > rows) m += scrollBar(PX + PW - 5, y + 8, y + h - 6, top / freqs.length, (top + rows) / freqs.length);
  return pbox(y, h, "Frequencies", m);
}

/** The waypoint submenu (Direct To, Waypoint Information): its list in a box, `rows` at a time, scrolled to the selection. */
export function submenuBox(x: number, y: number, w: number, sub: { type: number; onList: boolean; items: string[]; sel: number }, rows = 8): string {
  const top = firstRow(sub.sel, sub.items.length, rows), shown = sub.items.slice(top, top + rows), L = x + 4;
  return groupBox({ x, y, w, h: 26 + Math.max(1, shown.length) * 24, title: ["FPL", "NRST", "Recent", "User", "Airway"][sub.type] ?? "",
    body: shown.map((it, i) => (sub.onList && top + i === sub.sel ? hiText(L, y + 30 + i * 24, esc(it), 18) : t(L, y + 30 + i * 24, esc(it), 18, CYAN))).join("") +
      (sub.items.length > rows ? scrollBar(x + w - 8, y + 8, y + 18 + shown.length * 24, top / sub.items.length, (top + rows) / sub.items.length) : "") });
}
