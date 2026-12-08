// The G1000 NXi MFD frame and its shared pieces: engine strip gauges, navigation data bar, page group window, page menu,
// map settings, from the G1000 NXi Pilot's Guide (190-03296-00, sections 1, 3 and 5). This package's own art. The pages
// draw into the area right of the engine strip (x 150 to 1024, y 55 to 733). DOM-free.
import {
  W, CYAN, MAG, GREEN, YELLOW, RED, LGRAY, NEAR_WHITE, FRAME_GRAY, LINE_GRAY, PANEL_GRAY, DIS_GRAY, t, g, pol, ray, sector,
  groupBox, mfdWindow, textW, softkeyBar, navBar, comBar, type SoftkeyDraw, type NavBarDraw, type ComBarDraw,
} from "./kit.js";
import type { Engine } from "../mfd-controller.js";

/** The metal shade of fuel and cylinder bars. */
export const MFD_DEFS = `<linearGradient id="nxi-metal"><stop offset="0" stop-color="#505050"/><stop offset=".3" stop-color="#ffffff"/><stop offset=".7" stop-color="#ffffff"/><stop offset="1" stop-color="#505050"/></linearGradient>`;

/** A gauge's scale: [from, to, color] bands, tick values, [value, color] limit lines, and how its value reads. */
export interface Gauge { title?: string; min: number; max: number; bands: [number, number, string][]; ticks?: number[]; limits?: [number, string][]; fmt?: (v: number) => string }
/** Engine values the strip shows. */
export interface EngineDraw {
  rpm: number; egt: number; fuelFlow: number; oilPsi: number; oilF: number; amps?: number; volts: number; battAmps?: number;
  fuel: [number, number];
}

/** The strip's values from the MFD's engine state; its EGT, 0 to 1 of the scale, read over the 1100 to 1600 F gauge. */
export const engineDraw = (e: Engine): EngineDraw => ({
  rpm: e.rpm, egt: 1100 + e.egt * 500, fuelFlow: e.fuelFlow, oilPsi: e.oilPressure, oilF: e.oilTemp, volts: e.volts, fuel: [e.fuelLeft, e.fuelRight],
});

// A Cessna 172S's markings (Pilot's Guide, the EIS figures).
export const GAUGES_172S: Record<string, Gauge> = {
  rpm: { title: "RPM", min: 0, max: 2700, bands: [[2100, 2700, GREEN]], ticks: [0, 500, 1000, 1500, 2000, 2500], limits: [[2700, RED]] },
  egt: { title: "EGT °F", min: 1100, max: 1700, bands: [], ticks: [1100, 1200, 1300, 1400, 1500, 1600, 1700] },
  ffl: { title: "FFLOW GPH", min: 0, max: 20, bands: [[0, 12, GREEN]], fmt: (v) => v.toFixed(1) },
  oilPsi: { title: "OIL PSI", min: 0, max: 115, bands: [[0, 20, RED], [20, 50, YELLOW], [50, 90, GREEN], [90, 115, YELLOW]], limits: [[115, RED]] },
  oilF: { title: "OIL °F", min: 75, max: 250, bands: [[100, 245, GREEN], [245, 250, RED]], limits: [[245, RED]] },
  amps: { title: "ALTR AMPS", min: 0, max: 60, bands: [[0, 55, GREEN], [55, 60, RED]] },
  volts: { min: 20, max: 34, bands: [[20, 24, RED], [24, 32, GREEN], [32, 34, RED]] },
  battAmps: { min: -40, max: 40, bands: [[-40, 40, GREEN]] },
  fuel: { min: 0, max: 26, bands: [[0, 2, RED], [2, 5, YELLOW], [5, 26, GREEN]] },
};
/** A value takes the color of the band it is in, else white. */
export const bandInk = (v: number, bands: Gauge["bands"] = []) => (bands.find(([a, b]) => v >= a && v <= b) ?? [0, 0, "#ffffff"])[2];
const fmt = (gg: Gauge, v: number) => (gg.fmt ? gg.fmt(v) : String(Math.round(v)));

/** Dial gauge (tach, EGT), 142 wide, top left at (x, y). */
export const dial = (x: number, y: number, gg: Gauge, value: number) => {
  const cx = x + 68, cy = y + 57, R = 55, a1 = -105, a2 = 75;
  const ang = (v: number) => a1 + ((Math.min(Math.max(v, gg.min), gg.max) - gg.min) / (gg.max - gg.min)) * (a2 - a1);
  return gg.bands.map(([f, to, c]) => `<path d="${sector(cx, cy, R - 6, R - 1, ang(f), ang(to))}" fill="${c}"/>`).join("") +
    `<path d="M${pol(cx, cy, R, a1)}A${R} ${R} 0 0 1 ${pol(cx, cy, R, a2)}" fill="none" stroke="#ffffff"/>` +
    `<path d="${(gg.ticks ?? []).map((v) => ray(cx, cy, R - 9, R, ang(v))).join("")}" stroke="#ffffff"/>` +
    (gg.limits ?? []).map(([v, c]) => `<path d="${ray(cx, cy, R - 13, R + 1, ang(v))}" stroke="${c}" stroke-width="2"/>`).join("") +
    `<path d="M${cx} ${cy - R + 3}L${cx + 8} ${cy - R + 17}H${cx - 8}Z" transform="rotate(${ang(value).toFixed(1)} ${cx} ${cy})" fill="#ffffff" stroke="#000000" stroke-width=".5"/>` +
    t(x + 75, cy + 24, gg.title ?? "", 16, "#ffffff", "end") + t(x + 140, cy + 24, fmt(gg, value), 18, bandInk(value, gg.bands), "end");
};
/** Horizontal bar gauge, 142 wide: title and value above, bands, a house-shaped pointer. */
export const bar = (x: number, y: number, gg: Gauge, value: number, w = 142) => {
  const L = x + 8, R = x + w - 8, ay = y + 35, px = (v: number) => L + ((Math.min(Math.max(v, gg.min), gg.max) - gg.min) / (gg.max - gg.min)) * (R - L), p = +px(value).toFixed(1);
  return t(L, y + 15, gg.title ?? "", 16) + t(R, y + 15, fmt(gg, value), 18, bandInk(value, gg.bands), "end") +
    gg.bands.map(([f, to, c]) => `<rect x="${px(f) + (f === gg.min ? 1 : 0)}" y="${y + 27}" width="${px(to) - px(f) - (f === gg.min ? 1 : 0) - (to === gg.max ? 1 : 0)}" height="6" fill="${c}"/>`).join("") +
    `<path d="M${L} ${ay - 1.5}H${R}" stroke="${LGRAY}" stroke-width=".5"/><path d="M${L} ${ay}H${R}M${L} ${y + 19}V${ay}M${R} ${y + 19}V${ay}" stroke="#ffffff" stroke-width="1.2"/>` +
    (gg.ticks ?? []).map((v) => `<path d="M${px(v)} ${y + 24}V${ay}" stroke="#ffffff"/>`).join("") +
    (gg.limits ?? []).map(([v, c]) => `<path d="M${px(v)} ${ay - 15}V${ay}" stroke="${c}" stroke-width="2"/>`).join("") +
    `<path d="M${p - 5} ${y + 21}H${p + 5}V${y + 30}L${p} ${ay}L${p - 5} ${y + 30}Z" fill="#ffffff" stroke="#000000" stroke-width=".5"/>`;
};
/** Label left, value right. */
export const textRow = (x: number, y: number, label: string, value: string, ink = "#ffffff", w = 142) => t(x + 8, y, label, 16) + t(x + w - 8, y, value, 18, ink, "end");
/** Fuel quantity, twin vertical scales, about 170 tall below the FUEL QTY baseline y. */
export const fuelQty = (x: number, y: number, [l, r]: [number, number], gg = GAUGES_172S.fuel) => {
  const yT = y + 34, yB = y + 128, vy = (v: number) => +(yB - (Math.max(0, Math.min(gg.max, v)) / gg.max) * (yB - yT)).toFixed(1), xl = x + 48, xr = x + 102;
  let m = t(x + 75, y, "FUEL QTY", 16, "#ffffff", "middle") + t(x + 75, y + 17, "GAL", 14, "#ffffff", "middle") +
    t(x + 20, y + 24, "L", 16, "#ffffff", "middle") + t(x + 130, y + 24, "R", 16, "#ffffff", "middle");
  for (const ax of [xl, xr]) m += gg.bands.map(([f, to, c]) => `<rect x="${ax - 3}" y="${vy(to)}" width="6" height="${vy(f) - vy(to)}" fill="${c}"/>`).join("") +
    `<path d="M${ax} ${vy(gg.max)}V${yB}" stroke="#ffffff" stroke-width="1.2"/>`;
  for (let v = 0; v <= 24; v += 4) m += `<path d="M${xl} ${vy(v)}h6M${xr} ${vy(v)}h-6" stroke="#ffffff"/>` + t(x + 75, vy(v) + 4, v, 12, "#ffffff", "middle");
  m += `<path d="M${x + 20} ${yB}V${vy(l) + 7}L${x + 36} ${vy(l)}V${yB}Z" fill="url(#nxi-metal)"/><path d="M${x + 130} ${yB}V${vy(r) + 7}L${x + 114} ${vy(r)}V${yB}Z" fill="url(#nxi-metal)"/>`;
  const round = (v: number) => Math.round(v);
  m += t(x + 22, yB + 22, round(l), 18, bandInk(l, gg.bands), "middle") + t(x + 128, yB + 22, round(r), 18, bandInk(r, gg.bands), "middle") +
    `<path d="M${x + 14} ${yB + 30}V${yB + 36}H${x + 60}M${x + 90} ${yB + 36}H${x + 136}V${yB + 30}" fill="none" stroke="${LGRAY}"/>` +
    t(x + 75, yB + 42, round(l + r), 18, bandInk(Math.min(l, r), gg.bands), "middle");
  return m;
};
/**
 * The engine strip, x 0 to 150. "engine": the EIS - Engine page's form, electrical moved to the page. `band`: markup
 * (the Lean or System page's) in place of the bar gauges, under the dials.
 */
export const eisStrip = (e: EngineDraw, mode: "normal" | "engine" = "normal", gg = GAUGES_172S, band?: string) => {
  const sep = (y: number) => `<path d="M4 ${y}H146" stroke="${LINE_GRAY}"/>`;
  let m = `<rect x="0" y="55" width="150" height="680" fill="#000000"/><path d="M149.5 55V735" stroke="${LINE_GRAY}"/>`;
  if (mode === "engine") {
    m += dial(0, 63, gg.rpm, e.rpm) + dial(0, 163, gg.egt, e.egt) +
      bar(0, 282, gg.ffl, e.fuelFlow) + bar(0, 350, gg.oilPsi, e.oilPsi) + bar(0, 418, gg.oilF, e.oilF) + sep(487) + fuelQty(0, 531, e.fuel, gg.fuel);
  } else if (band !== undefined) {
    m += dial(0, 63, gg.rpm, e.rpm) + band;
  } else {
    m += dial(0, 63, gg.rpm, e.rpm) + dial(0, 166, gg.egt, e.egt) +
      bar(0, 268, gg.ffl, e.fuelFlow) + bar(0, 318, gg.oilPsi, e.oilPsi) + bar(0, 368, gg.oilF, e.oilF) +
      (e.amps != null ? bar(0, 418, gg.amps, e.amps) : "") +
      sep(466) + textRow(0, 489, "VOLTS", e.volts.toFixed(1), bandInk(e.volts, gg.volts.bands)) +
      (e.battAmps != null ? textRow(0, 513, "BATT AMPS", `${e.battAmps > 0 ? "+" : ""}${Math.round(e.battAmps)}`, bandInk(e.battAmps, gg.battAmps.bands)) : "") +
      sep(525) + fuelQty(0, 550, e.fuel, gg.fuel);
  }
  return g("eis", m);
};
/** Cylinder bars (EGT, CHT on the EIS - Engine page): scale at the left, values staggered above, the selected cylinder's number boxed. */
export const cylinders = ({ x, y, w, h, min, max, step, values, sel, bands = [], redline }:
  { x: number; y: number; w: number; h: number; min: number; max: number; step: number; values: number[]; sel?: number; bands?: Gauge["bands"]; redline?: number }) => {
  const top = y + 50, bot = y + h - 30, vy = (v: number) => +(bot - ((Math.max(min, Math.min(max, v)) - min) / (max - min)) * (bot - top)).toFixed(1), ax = x + 60, cw = 15, gap = (w - 90 - 4 * cw) / 3;
  let m = `<path d="M${ax} ${top}V${bot}" stroke="#ffffff"/>`;
  m += bands.map(([f, to, c]) => `<rect x="${ax - 3}" y="${vy(to)}" width="6" height="${vy(f) - vy(to)}" fill="${c}"/>`).join("");
  for (let v = min; v <= max; v += step) m += `<path d="M${ax} ${vy(v)}h-4" stroke="#ffffff"/>` + t(ax - 8, vy(v) + 6, v, 16, "#ffffff", "end");
  values.forEach((v, i) => {
    const cx = ax + 15 + i * (cw + gap), mid = cx + cw / 2, ly = y + (i % 2 ? 24 : 44);
    m += `<rect x="${cx}" y="${vy(v)}" width="${cw}" height="${+(bot - vy(v)).toFixed(1)}" fill="url(#nxi-metal)"/>` +
      `<path d="M${mid} ${ly + 4}V${vy(v)}" stroke="#ffffff" stroke-dasharray="2 3"/>` + t(mid, ly, Math.round(v), 16, bandInk(v, bands), "middle") +
      (i === sel ? `<rect x="${mid - 7}" y="${bot + 4}" width="14" height="15" fill="${CYAN}"/>` : "") +
      `<text x="${mid}" y="${bot + 16}" font-size="13" text-anchor="middle" style="fill:${i === sel ? "#000000" : "#ffffff"}"${i === sel ? ` font-weight="bold"` : ""}>${i + 1}</text>`;
  });
  if (redline != null) m += `<path d="M${ax + 6} ${vy(redline)}H${x + w - 8}" stroke="${RED}"/>`;
  return m;
};

/**
 * The page group window, bottom right over the softkeys (PDF 46): the group's pages, the selected one cyan, options the
 * aircraft lacks subdued; the group tabs along the bottom.
 */
export const pageGroupWindow = (groups: string[], group: string, pages: { name: string; dim?: boolean }[], sel: number) => {
  const x = 765, w = 259, tabH = 28, h = 10 + pages.length * 24 + tabH, y = 733 - h, lineY = 733 - tabH;
  let m = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#000000" stroke="${FRAME_GRAY}"/>`;
  m += pages.map((p, i) => t(x + 8, y + 24 + i * 24, p.name, 18, i === sel ? CYAN : p.dim ? DIS_GRAY : LGRAY)).join("");
  let tx = x + 8, line = `M${x} ${lineY}`;
  m += groups.map((name) => {
    const tw = name.length * 14 * 0.6, on = name === group, out = t(+(tx + tw / 2).toFixed(1), 725, name, 14, on ? CYAN : LGRAY, "middle");
    if (on) line += `H${(tx - 5).toFixed(1)}L${(tx - 1).toFixed(1)} 733M${(tx + tw + 1).toFixed(1)} 733L${(tx + tw + 5).toFixed(1)} ${lineY}`;
    tx += tw + 6;
    return out;
  }).join("");
  return g("page-groups", m + `<path d="${line}H${x + w}" fill="none" stroke="${FRAME_GRAY}"/>`);
};
/** Text under the cursor: a cyan box behind it, black text. */
export const cursorText = (x: number, y: number, s: string | number, size = 18, anchor = "start", hi = CYAN) => {
  const w = textW(s, size), left = anchor === "end" ? x - w : anchor === "middle" ? x - w / 2 : x;
  return `<rect x="${+(left - 3).toFixed(1)}" y="${y - size + 2}" width="${+(w + 6).toFixed(1)}" height="${size + 4}" fill="${hi}"/>` + t(x, y, s, size, "#000000", anchor);
};
/** The PAGE MENU window (MENU key): an Options box, unusable options subdued, the return prompt under it. */
export const pageMenu = (items: { text: string; dim?: boolean }[], cursor: number, title = "Page Menu", w = 365) => {
  const x = W - 4 - w, bx = x + 10, bw = w - 20, by = 99, bh = 14 + items.length * 25, h = by - 55 + bh + 80;
  const body = groupBox({ x: bx, y: by, w: bw, h: bh, title: "Options",
    body: items.map((it, i) => i === cursor ? cursorText(bx + 8, by + 30 + i * 25, it.text, 20) : t(bx + 8, by + 30 + i * 25, it.text, 20, it.dim ? DIS_GRAY : NEAR_WHITE)).join("") }) +
    t(x + w / 2, by + bh + 32, "Press the FMS CRSR knob to return", 18, NEAR_WHITE, "middle") + t(x + w / 2, by + bh + 56, "to base page", 18, NEAR_WHITE, "middle");
  return mfdWindow({ title, w, h, x, y: 55, body });
};
/** Arrow selector in a settings row: the value between two small triangles, green where it can step, gray where not. */
export const stepSel = (x: number, y: number, value: string, { left = true, right = true, size = 16, cursor = false } = {}) => {
  const vw = textW(value, size), th = size * 0.6, tw = th * 0.6, my = +(y - size * 0.35).toFixed(1);
  const tri = (apex: number, dir: number, on: boolean) => `<path d="M${+apex.toFixed(1)} ${my}l${+(-dir * tw).toFixed(1)} ${+(-th / 2).toFixed(1)}v${+th.toFixed(1)}Z" fill="${on ? GREEN : PANEL_GRAY}"/>`;
  return tri(x, -1, left) + (cursor ? cursorText(x + tw + 4, y, value, size) : t(+(x + tw + 4).toFixed(1), y, value, size, CYAN)) + tri(x + tw + vw + 12, 1, right);
};
/** Map Settings (PDF 162): the group, then rows of a label, a stepped value and an optional second value. */
export const mapSettings = (group: string, rows: { label: string; value?: string; second?: string; left?: boolean; right?: boolean }[], cursor = -1, w = 330) => {
  const x = W - 4 - w, y = 55, h = 678, top = y + 110;
  let body = groupBox({ x: x + 10, y: y + 44, w: w - 20, h: 44, title: "Group", body: cursor === -2 ? cursorText(x + 22, y + 77, group, 20) : t(x + 22, y + 77, group, 20, CYAN) });
  body += `<rect x="${x + 150}" y="${top - 6}" width="${w - 160}" height="${rows.length * 28 + 10}" fill="#000000"/>`;
  body += rows.map((r, i) => {
    const ry = top + 18 + i * 28;
    return t(x + 12, ry, r.label, 15, NEAR_WHITE) + (r.value ? stepSel(x + 158, ry, r.value, { left: r.left ?? r.value !== "Off", right: r.right ?? r.value === "Off", size: 17, cursor: i === cursor }) : "") +
      (r.second ? t(x + w - 16, ry, r.second, 17, CYAN, "end") : "");
  }).join("");
  return mfdWindow({ title: "Map Settings", w, h, x, y, body });
};

/** The navigation data bar: four fields on its upper half, the page title on its lower half. */
export const dataBar = (fields: [string, string, string?][], title: string, barW = 255) => {
  const x0 = barW, x1 = W - barW, fw = (x1 - x0) / 4;
  return g("data-bar",
    `<path d="M${x0} 0V45A10 10 0 0 0 ${x0 + 10} 55H${x1 - 10}A10 10 0 0 0 ${x1} 45V0Z" fill="url(#nxi-bar)"/>` +
    `<path d="M${x0} 0V45A10 10 0 0 0 ${x0 + 10} 55H${x1 - 10}A10 10 0 0 0 ${x1} 45V0" fill="none" stroke="#808080"/>` +
    fields.map(([label, v, unit], i) => `<text x="${(x0 + 10 + i * fw).toFixed(1)}" y="22"><tspan font-size="15" style="fill:${LGRAY}">${label}</tspan>` +
      `<tspan dx="6" font-size="20" style="fill:${MAG}">${v}</tspan>${unit ? `<tspan font-size="15" style="fill:${MAG}">${unit}</tspan>` : ""}</text>`).join("") +
    t(512, 49, title, 20, CYAN, "middle"));
};

export interface MfdDraw {
  nav: NavBarDraw; com: ComBarDraw;
  /** [label, value, unit?], magenta. */ fields: [string, string, string?][];
  title: string;
  engine: EngineDraw; eis: "normal" | "engine" | "none";
  /** The Lean or System page's markup in the strip, in place of its gauges. */ eisBand?: string;
  /** The page's markup, drawn first; it clips itself. */ page: string;
  /** Windows over the page and bars: page menu, Direct To, page group window. */ popups: string[];
  softkeys: SoftkeyDraw[];
}
/** The MFD's screen markup (the caller supplies the <svg> and DEFS + MFD_DEFS). */
export function drawMfd(s: MfdDraw): string {
  return `<rect x="150" y="0" width="${W - 150}" height="735" fill="#000000"/>` + s.page +
    (s.eis === "none" ? "" : eisStrip(s.engine, s.eis, GAUGES_172S, s.eisBand)) +
    dataBar(s.fields, s.title) + navBar({ ...s.nav, w: 255 }) + comBar({ ...s.com, w: 255 }) +
    s.popups.join("") + softkeyBar(s.softkeys);
}
