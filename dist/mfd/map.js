// The MAP page group's pages, DOM-free: FG1000 Nasal/MFDPages/NavigationMap and TrafficMap (Copyright 2018 Stuart
// Buchanan), ported to TypeScript under GPL-2.0-or-later, and MAP SETUP (Pilot's Guide; FG1000 has none).
import { clamp } from "../page.js";
import { TRAFFIC_DEFAULT, TRAFFIC_RANGES } from "../map.js";
import { SETUP_GROUPS } from "../map-setup.js";
import { MfdPage } from "./page.js";
// NavigationMap: the map is the page (the MFD draws it); its softkeys and PAGE MENU are the profile's.
export class NavigationMapPage extends MfdPage {
    navMap = "full";
}
// TrafficMap: operating mode, altitude filter and ranges. shortcut: no traffic data, so no targets are drawn.
export class TrafficPage extends MfdPage {
    op = false;
    alt = "NORMAL";
    /** The softkeys: the page's own, or ALT MODE's. */ menu = "top";
    /** Index into TRAFFIC_RANGES. */ ri = TRAFFIC_DEFAULT;
    range(d) {
        this.ri = clamp(this.ri + (d > 0 ? 1 : -1), 0, TRAFFIC_RANGES.length - 1);
        return true;
    }
    show(on) {
        super.show(on);
        this.menu = "top";
    }
    view() {
        return { op: this.op, alt: this.alt, ri: this.ri };
    }
}
// MAP SETUP (Pilot's Guide), the navigation map's settings: a window like the PAGE MENU, opening with the cursor on its
// GROUP (Map, Airways, Profile; see map-setup.ts). The small FMS knob changes the group or the setting under the cursor,
// the large knob moves the cursor; settings this package can't carry out are grey. CLR, MENU or pushing the FMS knob
// closes it. shortcut: a setting changes as the knob turns (the real unit takes it on ENT).
export class MapSetupPage extends MfdPage {
    group = 0;
    /** The row under the cursor, -1 for GROUP. */ at = -1;
    open() {
        [this.at, this.crsr] = [-1, true];
        return this;
    }
    settings() {
        const u = this.m.ui;
        return { orientation: this.s.orientation, trackVector: u.trackVector, airways: u.airways, airwayRange: u.airwayRange };
    }
    fms(outer, d) {
        const rows = SETUP_GROUPS[this.group].rows;
        if (outer) {
            const stops = [-1, ...rows.flatMap((r, i) => (r.step ? [i] : []))];
            this.at = stops[clamp(stops.indexOf(this.at) + d, 0, stops.length - 1)];
        }
        else if (this.at === -1)
            this.group = clamp(this.group + d, 0, SETUP_GROUPS.length - 1);
        else {
            const { orientation, ...rest } = rows[this.at].step(this.settings(), d);
            if (orientation)
                this.m.change({ orientation });
            Object.assign(this.m.ui, rest);
        }
        return true;
    }
    ent() { }
    clr() {
        this.m.close();
    }
    toggleCrsr() {
        this.m.close();
    }
    /** The group (index into SETUP_GROUPS), the row under the cursor (-1: GROUP) and the settings its values show. */
    view() {
        return { group: this.group, at: this.at, settings: this.settings() };
    }
}
