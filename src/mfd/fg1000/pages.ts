// Builds FG1000's drawing of every MFD page and window (FG1000 Nasal/MFDPages/*, Copyright 2018 Stuart Buchanan,
// ported to TypeScript under GPL-2.0-or-later).
import type { MfdPage } from "../page.js";
import type { NavigationMapPage, TrafficPage } from "../map.js";
import type { AirportInfoPage, NavInfoPage, UserWptPage } from "../wpt.js";
import type { GpsStatusPage, SystemSetupPage, SystemStatusPage, TripPlanningPage } from "../aux-group.js";
import type { ChecklistPage } from "../lst.js";
import type { FlightPlanPage } from "../fpl.js";
import type { NearestAirportsPage, NearestFrequenciesPage, NearestNavPage, NearestUserPage } from "../nrst.js";
import { PageDraw, type MfdDraw } from "./page.js";
import { NavigationMapDraw, TrafficDraw } from "./map.js";
import { AirportInfoDraw, NavInfoDraw, UserWptDraw } from "./wpt.js";
import { GpsStatusDraw, SystemSetupDraw, SystemStatusDraw, TripPlanningDraw, UtilityDraw } from "./aux-group.js";
import { ChecklistDraw } from "./lst.js";
import { FlightPlanDraw, WaypointEntryDraw } from "./fpl.js";
import { NearestAirportsDraw, NearestFrequenciesDraw, NearestNavDraw, NearestUserDraw } from "./nrst.js";
import { DirectToDraw, FplToolDraw, MapSetupDraw, PageMenuDraw, ProceduresDraw } from "./windows.js";

/** Draws every page and window of `d.c`, by model. Their SVGs (src/svg/mfd-pages.ts) must be in `screen`; they are
 * measured here, so it must be visible. */
export function makePages(d: MfdDraw, screen: SVGGElement): Map<MfdPage, PageDraw> {
  const c = d.c;
  const w = c.windows;
  const out = new Map<MfdPage, PageDraw>();
  const add = (x: PageDraw) => (out.set(x.model, x), x);
  const roots = [...screen.querySelectorAll<SVGGElement>('[id^="Page-"]')];
  for (const r of roots) r.style.display = "inline";
  add(new WaypointEntryDraw(d, w.waypointEntry, screen));
  // The pages FG1000 has no SVG for go after its pages, each just after the last (so the last made is first).
  const top = roots[roots.length - 1].parentNode as Element;
  add(new UtilityDraw(d, c.utility, screen, top));
  const make = (m: MfdPage): PageDraw => {
    switch (m.name) {
      case "NavigationMap": return new NavigationMapDraw(d, m as NavigationMapPage, screen);
      case "TrafficMap": return new TrafficDraw(d, m as TrafficPage, screen);
      case "NearestAirports": return new NearestAirportsDraw(d, m as NearestAirportsPage, screen);
      case "NearestVOR":
      case "NearestNDB":
      case "NearestIntersections": return new NearestNavDraw(d, m as NearestNavPage, screen);
      case "NearestFrequencies": return new NearestFrequenciesDraw(d, m as NearestFrequenciesPage, screen);
      case "VORInfo":
      case "NDBInfo":
      case "IntersectionInfo": return new NavInfoDraw(d, m as NavInfoPage, screen);
      case "AirportInfo": return new AirportInfoDraw(d, m as AirportInfoPage, screen);
      case "UserWPTInfo": return new UserWptDraw(d, m as UserWptPage, screen, top);
      case "NearestUserWaypoints": return new NearestUserDraw(d, m as NearestUserPage, screen, top);
      case "Utility": return out.get(m)!;
      case "SystemSetup": return new SystemSetupDraw(d, m as SystemSetupPage, screen, top);
      case "TripPlanning": return new TripPlanningDraw(d, m as TripPlanningPage, screen, top);
      case "GPSStatus": return new GpsStatusDraw(d, m as GpsStatusPage, screen, top);
      case "SystemStatus": return new SystemStatusDraw(d, m as SystemStatusPage, screen, top);
      case "Checklist": return new ChecklistDraw(d, m as ChecklistPage, screen);
      case "ActiveFlightPlanNarrow": return new FlightPlanDraw(d, m as FlightPlanPage, screen);
    }
    return new PageDraw(d, m, screen); // no data
  };
  for (const g of c.groups) for (const m of g) add(make(m));
  add(new DirectToDraw(d, w.directTo, screen));
  add(new ProceduresDraw(d, w.procedures, screen, top));
  add(new PageMenuDraw(d, w.pageMenu, screen, top));
  add(new MapSetupDraw(d, w.mapSetup, screen, top));
  add(new FplToolDraw(d, w.fplTool, screen, top));
  for (const r of roots) r.style.display = "none";
  return out;
}
