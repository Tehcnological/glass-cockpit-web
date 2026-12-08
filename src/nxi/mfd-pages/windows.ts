// NXi MFD windows over a page: Page Menu, Map Settings, Direct To and the Procedures menu (G1000 NXi Pilot's Guide,
// PDF 46, 162, 205, 252). Windows the flight plan page opens (waypoint entry, its tools) are drawn with it in fpl.ts. DOM-free.
import type { DirectToPage, PageMenuPage, ProceduresPage } from "../../mfd/windows.js";
import type { MapSetupPage } from "../../mfd/map.js";
import { SETUP_GROUPS } from "../../map-setup.js";
import { CYAN, NEAR_WHITE, LGRAY, DIS_GRAY, W, t, hiText, button, mfdWindow, groupBox, deg3 } from "../kit.js";
import { pageMenu, mapSettings } from "../mfd-draw.js";
import { esc, type PageDraw } from "./page.js";
import { symbol } from "../map-draw.js";

const title = (s: string) => s.split(" ").map((w) => (/^(VOR|NDB|GPS|FPL)$/.test(w) ? w : w[0] + w.slice(1).toLowerCase())).join(" ");

export const WINDOWS: Record<string, PageDraw> = {
  PageMenu(_c, p) {
    const v = (p as PageMenuPage).view();
    return pageMenu(v.options.length ? v.options.map((o) => ({ text: esc(o.label), dim: !o.enabled })) : [{ text: "No Options", dim: true }], v.options.length ? v.at : -1);
  },
  // Map Settings (PDF 162): the group, then its rows; settings this package has no data for are subdued (no value).
  MapSetup(_c, p) {
    const v = (p as MapSetupPage).view(), grp = SETUP_GROUPS[v.group];
    return mapSettings(grp.name, grp.rows.map((r) => ({ label: title(r.label), value: r.value?.(v.settings) })), v.at === -1 ? -2 : v.at);
  },
  // Direct To (PDF 205): the identifier with its symbol and name, BRG, DIS, CRS, Activate?.
  DirectTo(_c, p) {
    const v = (p as DirectToPage).view();
    const x = W - 324, L = x + 14, id = v.entry.editing ? v.entry.value : v.id ?? "_____";
    const sym = v.point ? symbol(v.point, L + 92, 112) : "";
    let body = groupBox({ x: x + 10, y: 76, w: 300, h: 110, title: "Waypoint",
      body: (v.crsr && !v.onActivate ? hiText(L, 118, esc(id), 20) : t(L, 118, esc(id), 20, CYAN)) + sym +
        t(L, 146, esc(v.airport?.city ?? v.point?.city ?? ""), 16, NEAR_WHITE) + t(L, 170, esc(v.airport?.name ?? v.point?.name ?? ""), 16, NEAR_WHITE) });
    body += groupBox({ x: x + 10, y: 204, w: 300, h: 92, title: "Course",
      body: t(L, 234, "BRG", 16, LGRAY) + t(L + 60, 234, v.crs === null ? "___°" : deg3(v.crs), 20, NEAR_WHITE) +
        t(L + 150, 234, "DIS", 16, LGRAY) + t(x + 300, 234, v.dist === null ? "__._NM" : `${v.dist.toFixed(1)}NM`, 20, NEAR_WHITE, "end") +
        t(L, 266, "CRS", 16, LGRAY) + t(L + 60, 266, v.crs === null ? "___°" : deg3(v.crs), 20, CYAN) });
    body += button(x + 110, 316, 100, 30, "Activate?", { cursor: v.crsr && v.onActivate, size: 18 });
    if (v.sub.open) body += groupBox({ x: x + 10, y: 370, w: 300, h: 26 + v.sub.items.length * 24, title: ["FPL", "NRST", "Recent", "User", "Airway"][v.sub.type] ?? "",
      body: v.sub.items.map((it, i) => i === v.sub.sel ? hiText(L, 400 + i * 24, esc(String(it)), 18) : t(L, 400 + i * 24, esc(String(it)), 18, CYAN)).join("") });
    return mfdWindow({ title: "Direct To", h: 400, body });
  },
  // The Procedures window (PDF 252): its options, unusable ones subdued; NOT APPROVED FOR GPS asks Yes or No.
  Procedures(_c, p) {
    const v = (p as ProceduresPage).view();
    const x = W - 324, L = x + 14;
    if (v.view === "ask") return mfdWindow({ title: "Not Approved for GPS", h: 200, body:
      t(L, 110, "GPS guidance is for monitoring only.", 16, NEAR_WHITE) + t(L, 136, esc(v.question), 16, NEAR_WHITE) +
      button(x + 50, 170, 80, 28, "Yes", { cursor: v.yes }) + button(x + 190, 170, 80, 28, "No", { cursor: !v.yes }) });
    const items = ["Activate Vector-to-Final", "Activate Approach", "Activate Missed Approach", "Select Approach", "Select Arrival", "Select Departure"];
    return mfdWindow({ title: "Procedures", h: 210, body: groupBox({ x: x + 10, y: 90, w: 300, h: 26 + items.length * 26, title: "Options",
      body: items.map((s, i) => i === v.item && v.crsr ? hiText(L, 118 + i * 26, s, 18) : t(L, 118 + i * 26, s, 18, v.enabled[i] ? NEAR_WHITE : DIS_GRAY)).join("") }) });
  },
};
