// NXi MFD Map group pages: the Navigation Map (PDF 159) with pan mode and Profile View's path, and the Traffic Map
// (PDF 359) with its rings. Pages with no data source show their title and No Data. DOM-free.
import type { TrafficPage } from "../../mfd/map.js";
import type { MapData, MapGeometry } from "../../map.js";
import { TRAFFIC_RANGES, rangeLabel, profileView } from "../../map.js";
import { panMarkup, panProject } from "../../pan.js";
import { CYAN, NEAR_WHITE, LGRAY, t, mapAircraft, mapBox, textW } from "../kit.js";
import { drawNxiMap, mapIndicators } from "../map-draw.js";
import { AREA, type PageDraw } from "./page.js";
import type { MfdController } from "../../mfd-controller.js";
import type { MfdPage } from "../../mfd/page.js";

/** The whole map, right of the engine strip; the range ring is half the distance to the top (Pilot's Guide p.157). */
export const MAP_FULL: MapGeometry = { x: AREA.x, y: AREA.y, w: AREA.w, h: AREA.h, cx: AREA.x + AREA.w / 2, cy: AREA.y + AREA.h / 2, px: AREA.h / 4 };
/** The map beside a page's data panel (WPT and NRST pages): the left part of the area. */
export const MAP_PARTIAL: MapGeometry = { x: AREA.x, y: AREA.y, w: 575, h: AREA.h, cx: AREA.x + 575 / 2, cy: AREA.y + AREA.h / 2, px: AREA.h / 4 };

const clip = (id: string, m: MapGeometry, body: string) =>
  `<clipPath id="nxi-${id}"><rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}"/></clipPath><g clip-path="url(#nxi-${id})"><rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" fill="#000000"/>${body}</g>`;

/** The range as the range box shows it. */
export function rangeParts(r: number): [string, string] {
  const m = rangeLabel(r).match(/^([\d.]+)(\w+)$/);
  return m ? [m[1], m[2].toUpperCase()] : [rangeLabel(r), ""];
}

/** The navigation map for a page, full or beside its data: what `base.navMap` asks for, centered where the page says. */
export function pageMap(c: MfdController, page: MfdPage, m: MapGeometry, extra: Partial<MapData> = {}): string {
  const s = c.state, u = c.ui;
  // Pan mode moves the full map, or the page's own map on a page that pans (the flight plan page).
  const pan = m === MAP_FULL || page.pans ? u.pan : null;
  const center = pan?.center ?? page.center() ?? undefined;
  const md = { ...s, center, up: pan?.up, trackVector: m === MAP_FULL ? u.trackVector : 0, airways: c.airways(), nearestLine: page.nearestLine() ?? undefined, ...extra };
  let out = clip(m === MAP_FULL ? "map-full" : "map-partial", m, drawNxiMap(md, m, u.dcltr)) + mapIndicators(md, m, rangeParts(s.range));
  if (pan) out += panMarkup(pan, c.panInfo(), m, 16, pan.from && panProject(pan, pan.from, c.panView()));
  return out;
}

export const MAP_PAGES: Record<string, PageDraw> = {
  NavigationMap(c, page) {
    let out = pageMap(c, page, MAP_FULL);
    // Profile View (PDF 228): a window along the bottom with an altitude scale and the aircraft. shortcut: no terrain data.
    const s = c.state;
    if (c.ui.layers.PROFILE) {
      const p = profileView(s.alt, s.range), y = 573, h = 160, x = AREA.x, w = AREA.w;
      out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#000000" stroke="${LGRAY}"/>`;
      if (!p) out += t(x + w / 2, y + h / 2 + 6, "Profile Not Available", 18, NEAR_WHITE, "middle");
      else {
        const [l, r, top, bot] = [x + 60, x + w - 20, y + 12, y + h - 28], altY = (ft: number) => +(bot - ((ft - p.bottom) / (p.step * 4)) * (bot - top)).toFixed(1);
        for (let i = 0; i <= 4; i++) { const ft = p.bottom + i * p.step; out += `<path d="M${l} ${altY(ft)}H${r}" stroke="#404040"/>` + t(l - 6, altY(ft) + 5, ft, 14, NEAR_WHITE, "end"); }
        for (const tk of p.ticks) { const tx = +(l + (tk.nm / p.nm) * (r - l)).toFixed(1); out += `<path d="M${tx} ${bot}v6" stroke="#ffffff"/>` + t(tx, bot + 22, tk.label, 14, NEAR_WHITE, "middle"); }
        const ay = altY(Math.min(s.alt, p.bottom + p.step * 4));
        out += `<path d="M${l} ${ay - 6}L${l + 18} ${ay}L${l} ${ay + 6}Z" fill="#ffffff" stroke="#000000"/>`;
      }
    }
    return out;
  },
  // Traffic Map (PDF 359): rings at the range and half of it, the aircraft in the middle, the mode at the top left.
  // shortcut: no traffic source, so no targets are drawn.
  TrafficMap(_c, page) {
    const v = (page as TrafficPage).view(), m = MAP_FULL, outer = TRAFFIC_RANGES[v.ri], R = m.h * 0.45;
    let out = `<rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" fill="#000000"/>`;
    out += `<circle cx="${m.cx}" cy="${m.cy}" r="${R}" fill="none" stroke="${NEAR_WHITE}" stroke-width="1.5"/><circle cx="${m.cx}" cy="${m.cy}" r="${R / 2}" fill="none" stroke="${NEAR_WHITE}" stroke-width="1.5"/>`;
    out += mapBox(+(m.cx + R * 0.7 - textW(outer, 16) / 2).toFixed(1), +(m.cy - R * 0.7 - 10).toFixed(1), outer, "NM") +
      (v.ri > 0 ? mapBox(+(m.cx + R * 0.35 - textW(TRAFFIC_RANGES[v.ri - 1], 16) / 2).toFixed(1), +(m.cy - R * 0.35 - 10).toFixed(1), TRAFFIC_RANGES[v.ri - 1], "NM") : "");
    out += mapAircraft(m.cx, m.cy);
    out += t(m.x + 10, m.y + 24, v.op ? "OPERATING" : "STANDBY", 18, v.op ? CYAN : NEAR_WHITE) + t(m.x + 10, m.y + 48, v.alt, 18, NEAR_WHITE) + t(m.x + m.w - 10, m.y + 24, "No Data", 18, NEAR_WHITE, "end");
    return out;
  },
};
