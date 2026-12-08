// NXi MFD NRST group pages, the map on the aircraft on the left and group boxes on the right: Nearest Airports (PDF 188),
// Nearest Intersections, NDB, VOR and User WPTS (PDF 193, 194) and Nearest Frequencies (PDF 108, 111), from the G1000
// NXi Pilot's Guide (190-03296-00). DOM-free.
import type { NearestAirportsPage, NearestFrequenciesPage, NearestNavPage, NearestUserPage } from "../../mfd/nrst.js";
import type { MapPoint } from "../../map.js";
import { latLon } from "../../nav.js";
import { firstRow } from "../../ui-model.js";
import { CYAN, NEAR_WHITE, t, scrollBar, deg3, valUnit } from "../kit.js";
import { symbol } from "../map-draw.js";
import { MAP_PARTIAL, pageMap } from "./map.js";
import { PX, PW, R, pbox, curText, fit, nm, freqPill, aptPoint, runwaysBox, freqsBox, esc, type PageDraw } from "./page.js";

const L = PX + 8;
const latLonRows = (y: number, p: { lat: number; lon: number } | undefined) => p ? t(L + 4, y, latLon(p.lat, "N", "S"), 19, NEAR_WHITE) + t(L + 4, y + 26, latLon(p.lon, "E", "W"), 19, NEAR_WHITE) : "";
/** Small white block arrow on the selected row, for text baseline y. */
const selArrow = (x: number, y: number) => `<path d="M${x} ${y - 8}h7v-4l7 6l-7 6v-4h-7z" fill="#ffffff"/>`;

/**
 * A nearest list: `n` rows 30 apart scrolled to the selected one, each with the arrow when selected, the identifier (under
 * the cursor when `cursor`), its symbol, magnetic bearing and distance; "None Within 200NM" when empty.
 */
function nearestList(y: number, n: number, title: string, rows: { item: MapPoint; brg: number; dist: number }[], sel: number, cursor: boolean) {
  const h = n * 30 + 11, top = firstRow(sel, rows.length, n);
  let m = rows.slice(top, top + n).map((r, i) => {
    const by = y + 29 + i * 30, on = top + i === sel;
    return (on ? selArrow(PX + 6, by) : "") + curText(PX + 26, by, r.item.id, 20, on && cursor) + symbol(r.item, PX + 120, by - 7) +
      t(PX + 194, by, deg3(r.brg), 20, NEAR_WHITE, "end") + nm(PX + PW - 16, by, r.dist);
  }).join("");
  if (!rows.length) m = t(PX + PW / 2, y + 29, "None Within 200NM", 18, NEAR_WHITE, "middle");
  if (rows.length > n) m += scrollBar(PX + PW - 6, y + 8, y + h - 6, top / rows.length, (top + n) / rows.length);
  return pbox(y, h, title, m);
}

// Nearest VOR, NDB and Intersections: twelve rows, then the selected one's details; the VOR's and NDB's frequency takes
// the cursor (FREQ).
const nearestNav: PageDraw = (c, page) => {
  const v = (page as NearestNavPage).view(), p = v.point;
  const title = { VOR: "Nearest VOR", NDB: "Nearest NDB", FIX: "Nearest INT" }[v.type];
  let out = pageMap(c, page, MAP_PARTIAL) + nearestList(77, 12, title, v.items, v.sel, v.crsr && v.grp === "LIST");
  if (v.type === "FIX") {
    const r = v.radial;
    return out + pbox(475, 61, "Information", latLonRows(501, p)) +
      pbox(560, 74, "Reference VOR", r ? t(L, 588, esc(r.vor.id), 20, NEAR_WHITE) + symbol(r.vor, PX + 84, 581) + (r.vor.freq ? t(R, 588, esc(r.vor.freq), 20, NEAR_WHITE, "end") : "") +
        t(PX + 64, 618, deg3(r.brg), 20, NEAR_WHITE, "end") + nm(PX + 160, 618, r.dist) : "");
  }
  const mv = p?.magVar, lines = [p?.name ?? "", p?.city ?? "", v.type === "VOR" ? p?.cls ?? "" : p?.kind ?? ""];
  out += pbox(475, 150, "Information", lines.map((s, i) => (s ? t(L, 502 + i * 26, esc(fit(s.toUpperCase(), 20, PW - 16)), 20, NEAR_WHITE) : "")).join("") +
    (v.type === "VOR" && mv != null ? t(PX + 200, 554, mv < 0 ? `${Math.round(-mv)}°W` : `${Math.round(mv)}°E`, 20, NEAR_WHITE, "end") : "") + latLonRows(580, p));
  return out + pbox(651, 46, "Frequency", p?.freq ? freqPill(PX + 110, 679, p.freq, v.crsr && v.grp === "FREQ") : "");
};

export const NRST_PAGES: Record<string, PageDraw> = {
  // Nearest Airports: five rows, then the selected airport's information, runway, frequencies and approaches, each a
  // group for the FMS knob (APT, RNWY, FREQ, APR).
  NearestAirports(c, page) {
    const v = (page as NearestAirportsPage).view(), a = v.apt, on = (g: string) => v.crsr && v.grp === g;
    const list = v.list.map((n) => ({ ...n, item: aptPoint(n.item) }));
    let out = pageMap(c, page, MAP_PARTIAL) + nearestList(77, 5, "Nearest Airports", list, v.sel, on("APT"));
    out += pbox(266, 70, "Information", a ? t(L, 294, esc(fit(a.name.toUpperCase(), 20, PW - 16)), 20, NEAR_WHITE) +
      t(L, 324, esc(fit((a.city ?? "").toUpperCase(), 20, PW - 100)), 20, NEAR_WHITE) + valUnit(R, 324, Math.round(a.elev), 20, "FT", 14, NEAR_WHITE) : "");
    out += runwaysBox(362, a, v.rwy, on("RNWY"), false) + freqsBox(461, 100, 3, v.freqs, v.freqSel, on("FREQ"));
    const n = 4, top = firstRow(v.aprSel, v.approaches.length, n);
    let apr = v.approaches.slice(top, top + n).map((s, i) => curText(L, 617 + i * 30, fit(`${a?.id}-${s}`, 20, PW - 24), 20, on("APR") && top + i === v.aprSel)).join("");
    if (v.approaches.length > n) apr += scrollBar(PX + PW - 5, 596, 721, top / v.approaches.length, (top + n) / v.approaches.length);
    return out + pbox(588, 139, "Approaches", apr);
  },
  NearestIntersections: nearestNav,
  NearestNDB: nearestNav,
  NearestVOR: nearestNav,
  // Nearest User WPTS: twelve rows, then the selected one's comment and position.
  NearestUserWaypoints(c, page) {
    const v = (page as NearestUserPage).view(), p = v.items[v.sel]?.item;
    return pageMap(c, page, MAP_PARTIAL) + nearestList(77, 12, "Nearest User", v.items, v.sel, v.crsr) +
      pbox(475, 100, "Information", t(L, 502, esc(fit((p?.name ?? "").toUpperCase(), 20, PW - 16)), 20, CYAN) + latLonRows(532, p));
  },
  // Nearest Frequencies: the nearest ARTCC and FSS (name, bearing and distance, up to three frequencies) and the
  // weather frequencies; the FMS knob picks a group, then a frequency, ENT tunes it.
  NearestFrequencies(c, page) {
    const v = (page as NearestFrequenciesPage).view(), on = (g: string) => v.crsr && v.grp === g;
    const fac = (y: number, type: "ARTCC" | "FSS") => {
      const f = v[type];
      return pbox(y, 111, `Nearest ${type}`, f ? t(L, y + 29, esc(fit(f.item.name, 20, 150)), 20, CYAN) +
        t(PX + 64, y + 59, deg3(f.brg), 20, NEAR_WHITE, "end") + nm(PX + 160, y + 59, f.dist) +
        f.freqs.map((fr, i) => freqPill(R, y + 29 + i * 30, fr, on(type) && v.sel[type] === i)).join("") : "");
    };
    const n = 12, top = firstRow(v.wxSel, v.wx.length, n);
    let wx = v.wx.slice(top, top + n).map((w, i) => {
      const by = 376 + i * 30;
      return t(L, by, esc(w.item.id), 20, CYAN) + t(PX + 76, by, esc(fit(w.item.name, 18, 70)), 18, NEAR_WHITE) + nm(PX + 196, by, w.dist, 17) +
        freqPill(R, by, w.item.freq, on("WX") && top + i === v.wxSel);
    }).join("");
    if (v.wx.length > n) wx += scrollBar(PX + PW - 5, 355, 721, top / v.wx.length, (top + n) / v.wx.length);
    return pageMap(c, page, MAP_PARTIAL) + fac(77, "ARTCC") + fac(212, "FSS") + pbox(347, 380, "Nearest WX", wx);
  },
};
