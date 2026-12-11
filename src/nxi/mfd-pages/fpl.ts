// NXi MFD FPL pages: FPL - Active Flight Plan in its narrow view with the map beside it (PDF 208, 210), the Waypoint
// Information window that adds a waypoint to it (PDF 183, 214) and its tool and question window (PDF 216, 232); PROC -
// Approach, Arrival and Departure Loading (PDF 252, 255, 264); and CHKLST - Checklist (PDF 488). From the G1000 NXi
// Pilot's Guide (190-03296-00). Drawn only from the page models' views and the state. DOM-free.
import type { FlightPlanPage, FplToolPage, WaypointEntryPage } from "../../mfd/fpl.js";
import type { ProceduresPage } from "../../mfd/windows.js";
import type { ChecklistPage } from "../../mfd/lst.js";
import type { LatLon, MapGeometry, MapPoint } from "../../map.js";
import type { MfdController } from "../../mfd-controller.js";
import { bearingDistance, latLon, planName } from "../../nav.js";
import { holdRow } from "../../fpl-tools.js";
import { clockText, ete } from "../../aux-pages.js";
import { fplView } from "../mfd-profile.js";
import { firstRow } from "../../ui-model.js";
import { CYAN, MAG, GREEN, NEAR_WHITE, LGRAY, DIS_GRAY, PANEL_GRAY, TITLE_GRAY, VAL_WHITE, EDGE_GRAY, W, t, groupBox, hiText, button, scrollBar, mfdWindow, mapBox, textW, valUnit, deg3 } from "../kit.js";
import { drawNxiMap, mapIndicators, oriented, symbol } from "../map-draw.js";
import { MAP_PARTIAL, pageMap, rangeParts } from "./map.js";
import { WINDOWS } from "./windows.js";
import { AREA, esc, submenuBox, type PageDraw } from "./page.js";

/** A map of its own in `m` (a box or window's), centered on `center`, with a procedure to preview. */
export function boxMap(c: MfdController, id: string, m0: MapGeometry, center?: LatLon, preview?: MapPoint[], rx = 0): string {
  const md = { ...c.state, center, preview, airways: c.airways(), trackVector: 0 }, [r, u] = rangeParts(c.state.range), m = m0.w < 400 ? m0 : oriented(m0, md);
  // A small map has room for its range box only, at its top right.
  const marks = m.w < 400 ? mapBox(+(m.x + m.w - textW(r, 16) - textW(u, 11.2) - 10).toFixed(1), m.y + 4, r, u) : mapIndicators(md, m, [r, u]);
  return `<clipPath id="nxi-${id}"><rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}"${rx ? ` rx="${rx}"` : ""}/></clipPath>` +
    `<g clip-path="url(#nxi-${id})"><rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" fill="#000000"/>${drawNxiMap(md, m, c.ui.dcltr)}` +
    `${marks}</g>`;
}

/** The right-hand panel from x to the screen's edge. */
const panel = (x: number) => `<rect x="${x}" y="${AREA.y}" width="${W - x}" height="${AREA.h}" fill="${PANEL_GRAY}"/>`;
const blank = (n: number) => Array(n).fill("_").join(" ");
/** No data (underscores, maybe a unit after) with the underscores spaced, so each reads as a dash. */
const spaced = (s: string) => s.replace(/^(_+)(\D*)$/, (_, b: string, u: string) => blank(b.length) + u);
const dim = (on: boolean, ink = CYAN) => (on ? ink : DIS_GRAY);

// The narrow view: the map from the engine strip to x 590, the panel to the right.
export const FPL_MAP: MapGeometry = { x: AREA.x, y: AREA.y, w: 440, h: AREA.h, cx: AREA.x + 220, cy: AREA.y + AREA.h / 2, px: AREA.h / 4 };
const FPL_ROWS = 10, PITCH = 32, LIST_Y = 152;

// PROC loading and Waypoint Information panels: x 730, 289 wide.
const PX = 730, PW = 289;
const pbox = (y: number, h: number, title: string, body = "") => groupBox({ x: PX, y, w: PW, h, title, body });
/** Text cut to about `w` units at `size`. */
const fit = (s: string, size: number, w: number) => (textW(s, size) <= w ? s : s.slice(0, Math.max(1, Math.floor(w / (size * 0.56)) - 1)).trimEnd() + "...");

export const FPL_PAGES: Record<string, PageDraw> = {
  // Active Flight Plan (PDF 208, 209): the plan's name, the legs with DTK (magnetic), DIS and ALT, the active leg magenta
  // with its bracket, flown legs dashed, the empty row after the last; a header over each procedure's legs (and Enroute
  // between them). Narrow: the map on the left. Wide (View > Wide): no map, and Fuel REM, ETE, ETA and BRG columns.
  // View > CUM shows distance along the plan from the aircraft, Leg-Leg each leg's. Active VNV Profile and Selected
  // Waypoint Weather under it.
  ActiveFlightPlanNarrow(c, page) {
    const v = (page as FlightPlanPage).view(), s = c.state, n = v.legs.length + 1, view = fplView(c), wide = view.wide;
    // The box's content runs from CL to CR; the identifier 25 in, DTK and DIS right-aligned in their cells, ALT 20 short of the right.
    const bx = wide ? AREA.x + 5 : 594, bw = 1019 - bx, CL = bx + 7, CR = bx + bw - 7, ix = CL + 25;
    const col = wide ? { dtk: 395, dis: 480, alt: 590 } : { dtk: CL + 220, dis: CL + 300, alt: CR - 20 }, wc = { fuel: 690, ete: 785, eta: 885, brg: 990 };
    // Display rows: the legs (and the empty row) with procedure headers among them.
    const head = (p?: MapPoint) => p?.departure ? `Departure - ${p.departure}` : p?.arrival ? `Arrival - ${p.arrival}` : p?.approach ? `Approach - ${p.approach}` : "Enroute";
    const procs = v.legs.some((l) => l.point?.departure || l.point?.arrival || l.point?.approach);
    const rows: ({ head: string } | { i: number })[] = [];
    let last = "";
    v.legs.forEach((l, i) => {
      const h = head(l.point);
      if (procs && h !== last && !(i === 0 && h === "Enroute")) rows.push({ head: h });
      last = h;
      rows.push({ i });
    });
    rows.push({ i: v.legs.length });
    const rowOf = (i: number) => rows.findIndex((r) => "i" in r && r.i === i);
    const top = firstRow(rowOf(v.sel ?? v.activeLeg), rows.length, FPL_ROWS), rowY = (r: number) => LIST_Y + (r - top) * PITCH + 24;
    const multi = v.legs.length > 1;
    // Distance from the aircraft along the plan to each leg not yet flown; time and fuel at the groundspeed and fuel flow.
    const along: number[] = [];
    v.legs.forEach((l, i) => {
      const p = l.point, d = i === v.activeLeg && p ? bearingDistance(s.lat, s.lon, p.lat, p.lon).dist : l.leg?.dist ?? 0;
      along[i] = i < v.activeLeg ? NaN : (i > v.activeLeg ? along[i - 1] : 0) + d;
    });
    const gs = s.groundspeed > 30 ? s.groundspeed : 0, fuel = c.engine.fuel.remaining, ff = s.engine.fuelFlow;
    let list = "";
    for (let r = top; r < Math.min(rows.length, top + FPL_ROWS); r++) {
      const y = rowY(r), row = rows[r];
      if ("head" in row) { list += t(CL + 15, y, esc(row.head), 18, CYAN); continue; }
      const i = row.i, cur = v.crsr && i === v.sel, leg = v.legs[i];
      if (!leg) {
        list += cur ? hiText(ix, y, blank(6), 20) : t(ix, y, blank(6), 20, CYAN);
        continue;
      }
      const p = leg.point, active = multi && i === v.activeLeg, ink = active ? MAG : NEAR_WHITE;
      let id: string, dtk = "", dis = "", alt = "", more = "";
      if (p?.hold) ({ Leg: id, DTK: dtk, DIS: dis } = holdRow(p.hold));
      else {
        id = esc(p ? p.id : String(leg.entry));
        const flown = multi && i < v.activeLeg;
        // The active waypoint's distance is from the aircraft (a direct-to's single waypoint has no leg of its own).
        const d = view.cum ? along[i] : i === v.activeLeg && p ? bearingDistance(s.lat, s.lon, p.lat, p.lon).dist : leg.leg?.dist;
        if (leg.leg || (!flown && d !== undefined)) [dtk, dis] = flown ? [`${blank(3)}°`, blank(4)] : [leg.leg ? deg3(leg.leg.brg - s.magVar) : "", d!.toFixed(1)];
        alt = p?.alt ? valUnit(col.alt, y, esc(p.alt), 20, "FT", 14, ink) : valUnit(col.alt, y, blank(5), 20, "FT", 14, NEAR_WHITE);
        if (wide) {
          const sec = !flown && gs && !isNaN(along[i]) ? (along[i] / gs) * 3600 : null, legSec = sec === null ? null : view.cum ? sec : ((d ?? 0) / gs) * 3600;
          const brg = p && !flown ? deg3(bearingDistance(s.lat, s.lon, p.lat, p.lon).brg - s.magVar) : `${blank(3)}°`;
          more = valUnit(wc.fuel, y, sec === null || !ff ? blank(4) : Math.max(0, fuel - (ff * sec) / 3600).toFixed(1), 20, "GL", 14, ink) +
            t(wc.ete, y, legSec === null ? "__:__" : ete(legSec), 20, ink, "end") +
            t(wc.eta, y, sec === null ? "__:__" : clockText(c.now() + sec * 1000, c.ui.setup, false), 20, ink, "end") + t(wc.brg, y, brg, 20, ink, "end");
        }
      }
      list += (cur ? hiText(ix, y, id, 20, "start", textW(id, 20) * 1.1) : t(ix, y, id, 20, active ? MAG : CYAN)) + t(col.dtk, y, dtk, 20, ink, "end") + t(col.dis, y, dis, 20, ink, "end") + alt + more;
    }
    // The active leg's bracket: from the row it starts at, into the active waypoint.
    const a = v.activeLeg, rf = rowOf(a - 1), ra = rowOf(a);
    // The active leg's arrow, 2 in from the list's left with its tip 20 further: a stub from the row it starts at down a
    // bar into the active waypoint's row; a direct-to's single waypoint gets a block arrow.
    const al = CL + 2;
    if (multi && rf >= top && ra < Math.min(rows.length, top + FPL_ROWS) && !v.legs[a]?.point?.hold) {
      const yf = rowY(rf) - 7, ya = rowY(ra) - 7;
      list += `<path d="M${al + 15} ${yf}H${al + 8}Q${al + 3} ${yf} ${al + 3} ${yf + 5}M${al + 3} ${ya - 5}Q${al + 3} ${ya} ${al + 8} ${ya}H${al + 13}" fill="none" stroke="${MAG}" stroke-width="4"/>` +
        `<rect x="${al}" y="${yf + 4}" width="6" height="${ya - yf - 8}" fill="${MAG}"/><path d="M${al + 13} ${ya - 7}L${al + 20} ${ya}L${al + 13} ${ya + 7}Z" fill="${MAG}"/>`;
    } else if (!multi && s.directFrom && v.legs.length && rowOf(0) >= top) {
      const ya = rowY(rowOf(0)) - 7;
      list += `<path d="M${al} ${ya - 2}H${al + 13}V${ya - 7}L${al + 20} ${ya}L${al + 13} ${ya + 7}V${ya + 2}H${al}Z" fill="${MAG}"/>`;
    }
    if (rows.length > FPL_ROWS) list += scrollBar(1012, LIST_Y, LIST_Y + FPL_ROWS * PITCH, top / rows.length, (top + FPL_ROWS) / rows.length);
    const hd = (x: number, s1: string, unit = "") => t(x, 127, s1, 14, NEAR_WHITE, "middle") + (unit ? t(x, 140, unit, 10, NEAR_WHITE, "middle") : "");
    // Narrow: DTK, DIS and ALT 14 white, left edges 170, 250 and 320 from the content's left.
    const heads = wide ? hd(col.dtk - 20, "DTK") + hd(col.dis - 18, "DIS", view.cum ? "(CUM)" : "") + hd(col.alt - 41, "ALT") +
      hd(wc.fuel - 30, "FUEL", "REM") + hd(wc.ete - 25, "ETE") + hd(wc.eta - 25, "ETA") + hd(wc.brg - 20, "BRG")
      : t(CL + 170, 140, "DTK", 14) + t(CL + 250, 140, view.cum ? "CUM" : "DIS", 14) + t(CL + 320, 140, "ALT", 14);
    const plan = groupBox({ x: bx, y: 73, w: bw, h: LIST_Y + FPL_ROWS * PITCH + 8 - 73, title: "Active Flight Plan", body:
      t(CL + 42, 108, esc(planName(v.points)), 20, CYAN) + heads + `<path d="M${bx} 150H${bx + bw}" stroke="${EDGE_GRAY}" stroke-width="2"/>` + list });
    // Active VNV Profile: the active waypoint and its altitude; no vertical navigation here, so the rest stays dashed.
    const act = multi ? v.points[a] : undefined, lab = (x: number, y: number, s1: string) => t(x, y, s1, 16, TITLE_GRAY), vy = 496;
    const vnv = groupBox({ x: bx, y: vy, w: bw, h: 100, title: "Active VNV Profile", body:
      lab(CL, vy + 28, "WPT") + t(CL + 190, vy + 28, act ? esc(act.id) : blank(6), 16, VAL_WHITE, "end") + valUnit(CL + 290, vy + 28, act?.alt ? esc(act.alt) : blank(5), 16, "FT", 11, VAL_WHITE) +
      lab(CL + 296, vy + 28, "TOD") + t(CL + 340, vy + 28, "_ _:_ _", 16, VAL_WHITE) +
      lab(CL, vy + 58, "VS TGT") + valUnit(CL + 200, vy + 58, blank(5), 16, "FPM", 11, CYAN) + lab(CL + 210, vy + 58, "FPA") + t(CL + 314, vy + 58, `${blank(4)}°`, 16, VAL_WHITE) +
      lab(CL, vy + 88, "VS REQ") + valUnit(CL + 200, vy + 88, blank(5), 16, "FPM", 11, VAL_WHITE) + lab(CL + 210, vy + 88, "V DEV") + valUnit(CL + 314, vy + 88, blank(5), 16, "FT", 11, VAL_WHITE, "start") });
    return (wide ? panel(AREA.x) : pageMap(c, page, FPL_MAP) + panel(590)) + plan + vnv + groupBox({ x: bx, y: 614, w: bw, h: 79, title: "Selected Waypoint Weather" }) +
      t(bx + bw / 2, 725, 'Press the "FPL" key to view the previous page', 18, NEAR_WHITE, "middle");
  },

  // PROC - Approach, Arrival or Departure Loading (PDF 252, 255, 264): the procedure previewed on the map, the airport,
  // the procedure, its transition and runway (and an approach's minimums), the sequence with DTK and distance, and Load?
  // (and Activate? for an approach). NOT APPROVED FOR GPS asks over it. The PROCEDURES menu is a window (windows.ts).
  // shortcut: no Approach Channel or Primary Frequency boxes (no data for them).
  Procedures(c, page) {
    const p = page as ProceduresPage, v = p.view(), l = v.loading;
    if (!l) return "";
    const s = c.state, apt = v.airport, L = PX + 10;
    let out = boxMap(c, "proc-map", MAP_PARTIAL, apt, l.points) + panel(725);
    const pt = apt && s.points.find((q) => q.id === apt.id && q.type === "APT");
    const aptId = esc(spaced(l.apt));
    out += pbox(77, 102, "Airport", (l.aptCur ? hiText(L, 106, aptId, 20) : t(L, 106, aptId, 20, CYAN)) +
      (pt ? symbol(pt, PX + 124, 99) : "") + t(PX + 150, 106, esc(apt?.use ?? ""), 18, NEAR_WHITE) +
      t(L, 136, esc(fit(apt?.name ?? "", 20, PW - 20)), 20, CYAN) + t(L, 165, esc(apt?.city ?? ""), 20, CYAN));
    const value = (y: number, title: string, rows: typeof l.approaches, at = -1) => {
      const r = rows.find((x) => x.cur) ?? rows.find((x) => x.sel) ?? rows[at] ?? rows[0];
      const label = esc(spaced(r?.label ?? "____"));
      return pbox(y, 43, title, r?.cur ? hiText(L, y + 28, label, 20) : t(L, y + 28, label, 20, dim(!r?.dim)));
    };
    const name = { APR: "Approach", SID: "Departure", STAR: "Arrival" }[l.kind];
    const fields: [string, typeof l.approaches, number?][] = [[name, l.approaches, p.flow.apr]];
    if (l.kind === "APR") fields.push(["Transition", l.transitions]);
    else if (l.kind === "SID") fields.push(["Runway", l.runways], ["Transition", l.transitions]);
    else fields.push(["Transition", l.transitions], ["Runway", l.runways]);
    let y = 197;
    for (const [title, rows, at] of fields) (out += value(y, title, rows, at)), (y += 61);
    if (l.kind === "APR") {
      const m = { ...l.min, alt: spaced(l.min.alt) };
      out += pbox(y, 43, "Minimums", (m.cur ? hiText(L, y + 28, m.mode, 20) : t(L, y + 28, m.mode, 20, CYAN)) +
        (m.altCur ? hiText(PX + PW - 12, y + 28, m.alt, 20, "end") : t(PX + PW - 12, y + 28, m.alt, 20, m.mode === "OFF" ? DIS_GRAY : CYAN, "end")));
      y += 61;
    }
    // The sequence, each leg's DTK (magnetic) and distance from the fix before it.
    const h = 672 - y, fitN = Math.floor((h - 12) / 29);
    let seq = l.sequence.slice(0, fitN).map((r, i) => {
      const by = y + 27 + i * 29, prev = l.points[i - 1], q = l.points[i], bd = prev && q && bearingDistance(prev.lat, prev.lon, q.lat, q.lon);
      return t(L, by, esc(r.label), 20, CYAN) + (r.role ? t(L + textW(r.label, 20) + 8, by, esc(r.role.toLowerCase()), 16, NEAR_WHITE) : "") +
        (bd ? t(PX + 196, by, deg3(bd.brg - s.magVar), 19, NEAR_WHITE, "end") + valUnit(PX + PW - 14, by, bd.dist.toFixed(1), 19, "NM", 13, NEAR_WHITE) : "");
    }).join("");
    if (l.sequence.length > fitN) seq += scrollBar(PX + PW - 5, y + 8, y + h - 6, 0, fitN / l.sequence.length);
    out += pbox(y, h, "Sequence", seq);
    out += l.kind === "APR"
      ? button(PX + 40, 684, 78, 26, "Load?", { cursor: l.load, size: 18, ink: NEAR_WHITE }) + t(PX + 136, 703, "or", 16, NEAR_WHITE, "middle") +
        button(PX + 154, 684, 110, 26, "Activate?", { cursor: l.activate, size: 18, ink: NEAR_WHITE })
      : button(PX + PW / 2 - 38, 684, 76, 26, "Load?", { cursor: l.load, size: 18, ink: NEAR_WHITE });
    return out + (v.view === "ask" ? WINDOWS.Procedures(c, page) : "");
  },

  // CHKLST - Checklist (PDF 488): the group and checklist on top; the items with a checkbox, dotted leader and value,
  // checked ones green with a tick; the cursor a cyan box round its item; whether it is finished, and the next checklist.
  Checklist(_c, page) {
    const v = (page as ChecklistPage).view(), cl = v.list, items = cl?.items ?? [], N = 12;
    const frame = (y: number, h: number) => `<rect x="155" y="${y}" width="861" height="${h}" fill="#000000" stroke="#c0c0c0"/>`;
    let out = `<rect x="${AREA.x}" y="${AREA.y}" width="${AREA.w}" height="${AREA.h}" fill="#202020"/>` + frame(60, 99) +
      t(162, 85, esc(cl?.group ?? ""), 21, CYAN) + t(179, 116, esc(cl?.name ?? ""), 21, CYAN) + frame(166, 526);
    const top = firstRow(v.sel, items.length, N);
    items.slice(top, top + N).forEach((it, k) => {
      const i = top + k, cy = 196 + k * 41, y = cy + 7, done = v.ticks[i], ink = done ? GREEN : NEAR_WHITE;
      if (v.crsr && !v.next && i === v.sel) out += `<rect x="164" y="${cy - 16}" width="837" height="32" fill="none" stroke="${CYAN}" stroke-width="2"/>`;
      // The leader runs the whole row; label and value sit on a black halo, so the dots stop at the text.
      const masked = (x: number, s: string, anchor: string) => `<text x="${x}" y="${y}" font-size="21" text-anchor="${anchor}" style="fill:${ink};stroke:#000000;stroke-width:12;paint-order:stroke">${esc(s)}</text>`;
      out += `<rect x="176" y="${y - 15}" width="14" height="14" fill="#000000" stroke="${ink}"/>` +
        (done ? `<path d="M178 ${y - 9}l4 5l6 -10" fill="none" stroke="${GREEN}" stroke-width="2" stroke-linecap="round"/>` : "") +
        `<path d="M205 ${y - 1}H982" stroke="${ink}" stroke-width="2" stroke-dasharray="2 6"/>` + masked(199, it.name, "start") + masked(988, it.value, "end");
    });
    if (items.length > N) out += scrollBar(1008, 172, 686, top / items.length, (top + N) / items.length);
    if (items.length) {
      const done = v.ticks.every(Boolean);
      out += t(162, 718, done ? "Checklist Finished" : "Checklist Not Finished", 18, done ? GREEN : NEAR_WHITE);
    }
    if (cl) out += button(806, 698, 200, 28, "Go to Next Checklist?", { cursor: v.crsr && v.next, size: 16, ink: NEAR_WHITE });
    return out;
  },
};

export const FPL_WINDOWS: Record<string, PageDraw> = {
  // Waypoint Information (PDF 183, 214): the identifier being spelled, its symbol, name and city, a map on it, its
  // bearing (magnetic) and distance from the aircraft and its position; the waypoint submenu over the map.
  WaypointEntry(c, page) {
    const v = (page as WaypointEntryPage).view(), s = c.state, p = v.point, X = 738, BW = 274, R = X + BW - 8, L = X + 8;
    const e = v.entry;
    let id: string;
    if (e.editing) {
      const ch = e.value[e.cursor] ?? "_", before = e.value.slice(0, e.cursor), after = e.value.slice(e.cursor + 1);
      id = t(L, 127, esc(before), 20, CYAN) + hiText(L + textW(before, 20), 127, esc(ch), 20) + t(L + textW(before + ch, 20) + 2, 127, esc(after), 20, CYAN);
    } else {
      const s1 = esc(p?.id ?? blank(5));
      id = v.crsr && !v.sub.open ? hiText(L, 127, s1, 20) : t(L, 127, s1, 20, CYAN);
    }
    let body = groupBox({ x: X, y: 96, w: BW, h: 88, title: "Ident, Facility, City", body: id + (p ? symbol(p, R - 24, 120) : "") +
      t(L, 154, esc(fit(p ? v.airport?.name ?? p.name ?? p.id : "", 20, BW - 16)), 20, CYAN) + t(L, 179, esc(p ? v.airport?.city ?? p.city ?? "" : ""), 20, CYAN) });
    const m: MapGeometry = { x: X + 4, y: 214, w: BW - 8, h: 294, cx: X + BW / 2, cy: 361, px: 147 };
    body += groupBox({ x: X, y: 207, w: BW, h: 308, title: "Map" }) + (p ? boxMap(c, "wpt-entry-map", m, p) : "");
    const bd = v.leg;
    body += groupBox({ x: X, y: 535, w: BW, h: 81, title: "Location", body:
      t(L, 568, "BRG", 14, LGRAY) + t(X + 44, 568, bd ? deg3(bd.brg - s.magVar) : `${blank(3)}°`, 20, NEAR_WHITE) +
      t(L, 598, "DIS", 14, LGRAY) + valUnit(X + 44, 598, bd ? bd.dist.toFixed(1) : blank(3), 20, "NM", 14, NEAR_WHITE, "start") +
      t(R, 572, p ? latLon(p.lat, "N", "S") : "", 18, NEAR_WHITE, "end") + t(R, 600, p ? latLon(p.lon, "E", "W") : "", 18, NEAR_WHITE, "end") });
    body += t(X + BW / 2, 646, 'Press "ENT" to accept', 18, NEAR_WHITE, "middle");
    if (v.sub.open) body += submenuBox(X, 230, BW, v.sub);
    return mfdWindow({ title: "Waypoint Information", x: 730, y: 59, w: 290, h: 614, body });
  },
  // The flight plan's tool window (Closest Point of FPL, Parallel Track, ATK offset, holds) and its questions (Activate
  // Leg, Remove?): the model's rows, the title on top, labels left and values right, the row under the cursor cyan.
  FplTool(_c, page) {
    const rows = (page as FplToolPage).view().rows, x = 730, w = 290, L = x + 18, R = x + w - 18;
    const title = rows[0]?.title ? rows[0].label : "";
    const list = rows.filter((r) => !r.title);
    const body = groupBox({ x: x + 8, y: 96, w: w - 16, h: 20 + list.length * 28, body: list.map((r, i) => {
      const y = 124 + i * 28, onLabel = !!r.cur && r.value === undefined;
      return (onLabel ? hiText(L, y, esc(r.label), 18) : t(L, y, esc(r.label), 18, r.dim ? DIS_GRAY : NEAR_WHITE)) +
        (r.value === undefined ? "" : r.cur ? hiText(R, y, esc(r.value), 18, "end") : t(R, y, esc(r.value), 18, r.dim ? DIS_GRAY : CYAN, "end"));
    }).join("") });
    const y = 96 + 20 + list.length * 28 + 34;
    return mfdWindow({ title: esc(title), x, y: 59, w, h: y - 59 + 50, body: body + t(x + w / 2, y, "Press the FMS CRSR knob to cancel", 16, NEAR_WHITE, "middle") });
  },
};
