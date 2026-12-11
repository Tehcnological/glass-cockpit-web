import { PageDraw } from "./page.js";
import { NavigationMapDraw, TrafficDraw } from "./map.js";
import { AirportInfoDraw, NavInfoDraw, UserWptDraw } from "./wpt.js";
import { GpsStatusDraw, SystemSetupDraw, SystemStatusDraw, TripPlanningDraw, UtilityDraw } from "./aux-group.js";
import { ChecklistDraw } from "./lst.js";
import { FlightPlanDraw, WaypointEntryDraw } from "./fpl.js";
import { NearestAirportsDraw, NearestFrequenciesDraw, NearestNavDraw, NearestUserDraw } from "./nrst.js";
import { DirectToDraw, FplToolDraw, MapSetupDraw, PageMenuDraw, ProceduresDraw } from "./windows.js";
/** Draws every page and window of `d.c`, by model. Their SVGs (src/svg/mfd-pages.ts) must be in `screen`; they are
 * measured here, so it must be visible. */
export function makePages(d, screen) {
    const c = d.c;
    const w = c.windows;
    const out = new Map();
    const add = (x) => (out.set(x.model, x), x);
    const roots = [...screen.querySelectorAll('[id^="Page-"]')];
    for (const r of roots)
        r.style.display = "inline";
    add(new WaypointEntryDraw(d, w.waypointEntry, screen));
    // The pages FG1000 has no SVG for go after its pages, each just after the last (so the last made is first).
    const top = roots[roots.length - 1].parentNode;
    add(new UtilityDraw(d, c.utility, screen, top));
    const make = (m) => {
        switch (m.name) {
            case "NavigationMap": return new NavigationMapDraw(d, m, screen);
            case "TrafficMap": return new TrafficDraw(d, m, screen);
            case "NearestAirports": return new NearestAirportsDraw(d, m, screen);
            case "NearestVOR":
            case "NearestNDB":
            case "NearestIntersections": return new NearestNavDraw(d, m, screen);
            case "NearestFrequencies": return new NearestFrequenciesDraw(d, m, screen);
            case "VORInfo":
            case "NDBInfo":
            case "IntersectionInfo": return new NavInfoDraw(d, m, screen);
            case "AirportInfo": return new AirportInfoDraw(d, m, screen);
            case "UserWPTInfo": return new UserWptDraw(d, m, screen, top);
            case "NearestUserWaypoints": return new NearestUserDraw(d, m, screen, top);
            case "Utility": return out.get(m);
            case "SystemSetup": return new SystemSetupDraw(d, m, screen, top);
            case "TripPlanning": return new TripPlanningDraw(d, m, screen, top);
            case "GPSStatus": return new GpsStatusDraw(d, m, screen, top);
            case "SystemStatus": return new SystemStatusDraw(d, m, screen, top);
            case "Checklist": return new ChecklistDraw(d, m, screen);
            case "ActiveFlightPlanNarrow": return new FlightPlanDraw(d, m, screen);
        }
        return new PageDraw(d, m, screen); // no data
    };
    for (const g of c.groups)
        for (const m of g)
            add(make(m));
    add(new DirectToDraw(d, w.directTo, screen));
    add(new ProceduresDraw(d, w.procedures, screen, top));
    add(new PageMenuDraw(d, w.pageMenu, screen, top));
    add(new MapSetupDraw(d, w.mapSetup, screen, top));
    add(new FplToolDraw(d, w.fplTool, screen, top));
    for (const r of roots)
        r.style.display = "none";
    return out;
}
