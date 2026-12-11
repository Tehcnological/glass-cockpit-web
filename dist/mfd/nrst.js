// The NRST page group's pages, DOM-free: FG1000 Nasal/MFDPages/NearestAirports, NearestVOR, NearestNDB,
// NearestIntersections and NearestFrequencies (Copyright 2018 Stuart Buchanan), ported to TypeScript under
// GPL-2.0-or-later, and NRST - NEAREST USER WPTS (Pilot's Guide; FG1000 has none).
import { clamp } from "../page.js";
import { nearest } from "../nav.js";
import { ListCursor } from "../ui-model.js";
import { airportMatches } from "../aux-pages.js";
import { nearestUsers } from "../user-wpt.js";
import { MfdPage, clampSel, freqList, radial } from "./page.js";
// NearestAirports: the airport list, then the selected airport's runways, frequencies and approaches.
// Pilot's Guide: LD APR (with an approach under the cursor) or the menu's Load Approach opens PROC's SELECT APPROACH on
// it, at its transitions; ENT on the airport list moves to the next airport.
export class NearestAirportsPage extends MfdPage {
    navMap = "partial";
    grp = "APT";
    rwy = 0;
    apts = new ListCursor();
    freqs = new ListCursor();
    apprs = new ListCursor();
    list() {
        // AUX - SYSTEM SETUP's Nearest Airport criteria: runway surface and length.
        const l = nearest(this.s.airports.filter((a) => airportMatches(a, this.m.ui.setup)), this.s.lat, this.s.lon, this.s.magVar);
        this.apts.sel = Math.min(this.apts.sel, Math.max(0, l.length - 1)); // the criteria may have shortened the list
        return l;
    }
    get apt() {
        return this.list()[this.apts.sel]?.item;
    }
    /** LD APR's action: the approach under the cursor, when PROC has its procedure. */
    loadApr() {
        const [a, name] = [this.apt, this.apt?.approaches[this.apprs.sel]];
        if (!this.crsr || this.grp !== "APR" || !a || !name || !this.s.procedures.some((p) => p.airport === a.id && p.name === name))
            return undefined;
        return () => {
            const p = this.m.windows.procedures;
            this.m.open(p);
            p.loadApproach(a.id, name);
        };
    }
    select(grp) {
        this.crsr = true;
        this.grp = grp;
    }
    toggleCrsr() {
        super.toggleCrsr();
        this.grp = "APT";
    }
    fms(outer, d) {
        const a = this.apt;
        if (outer || this.grp === "APT") {
            if (this.apts.move(d, this.list().length))
                [this.rwy, this.freqs.sel, this.apprs.sel] = [0, 0, 0];
            this.grp = "APT";
        }
        else if (this.grp === "RNWY")
            this.rwy = clamp(this.rwy + d, 0, Math.max(0, (a?.runways.length ?? 1) - 1));
        else if (this.grp === "FREQ")
            this.freqs.move(d, a?.freqs.length ?? 0);
        else
            this.apprs.move(d, a?.approaches.length ?? 0);
        return true;
    }
    ent() {
        const f = freqList(this.apt)[this.freqs.sel];
        if (this.crsr && this.grp === "FREQ" && f)
            this.m.tune(Number(f.Freq));
        // Pilot's Guide: ENT also moves to the next airport.
        else if (this.crsr && this.grp === "APT" && this.apts.move(1, this.list().length))
            [this.rwy, this.freqs.sel, this.apprs.sel] = [0, 0, 0];
    }
    selected() {
        return this.crsr ? this.apt?.id ?? null : null;
    }
    // Pilot's Guide: the map draws a dashed white line from the aircraft to the selected airport.
    nearestLine() {
        return this.apt ?? null;
    }
    /** The airports (nearest first, magnetic bearing and nm), the selected one and its runway, frequency and approach. */
    view() {
        const list = this.list();
        const a = this.apt;
        const freqs = freqList(a);
        const approaches = a?.approaches ?? [];
        return {
            list, sel: this.apts.sel, crsr: this.crsr, grp: this.grp, apt: a, rwy: this.rwy,
            freqs, freqSel: clampSel(this.freqs, freqs.length), approaches, aprSel: clampSel(this.apprs, approaches.length),
        };
    }
}
// NearestVOR, NearestNDB and NearestIntersections: eleven rows, then the selected one's details.
export class NearestNavPage extends MfdPage {
    type;
    navMap = "partial";
    grp = "LIST";
    list = new ListCursor();
    constructor(m, name, type) {
        super(m, name);
        this.type = type;
    }
    items() {
        return nearest(this.s.points.filter((p) => p.type === this.type), this.s.lat, this.s.lon, this.s.magVar);
    }
    select(grp) {
        [this.crsr, this.grp] = [true, grp];
    }
    toggleCrsr() {
        super.toggleCrsr();
        this.grp = "LIST";
    }
    fms(_outer, d) {
        if (this.grp === "LIST")
            this.list.move(d, this.items().length);
        return true;
    }
    ent() {
        const p = this.items()[this.list.sel]?.item;
        if (this.crsr && this.grp === "FREQ" && p?.freq)
            this.m.tune(Number(p.freq));
    }
    selected() {
        return this.crsr ? this.items()[this.list.sel]?.item.id ?? null : null;
    }
    /** The points (nearest first), the selected one, and for an intersection the nearest VOR's radial to it. */
    view() {
        const items = this.items();
        const sel = clampSel(this.list, items.length);
        const p = items[sel]?.item;
        return { type: this.type, items, sel, crsr: this.crsr, grp: this.grp, point: p, radial: this.type === "FIX" && p ? radial(this.s, p) : null };
    }
}
// NearestFrequencies: the nearest ARTCC and FSS with up to three frequencies each, and weather frequencies.
export class NearestFrequenciesPage extends MfdPage {
    navMap = "partial";
    grp = "ARTCC";
    sel = { ARTCC: 0, FSS: 0 };
    wx = new ListCursor();
    facility(type) {
        const near = nearest(this.s.stations.filter((x) => x.type === type), this.s.lat, this.s.lon, this.s.magVar, 50);
        const first = near[0];
        if (!first)
            return null;
        const freqs = [...new Set(near.filter((n) => n.item.id === first.item.id).map((n) => n.item.freq))].slice(0, 3);
        return { ...first, freqs };
    }
    wxList() {
        return nearest(this.s.stations.filter((x) => x.type === "WX"), this.s.lat, this.s.lon, this.s.magVar);
    }
    select(grp) {
        [this.crsr, this.grp] = [true, grp];
    }
    toggleCrsr() {
        super.toggleCrsr();
        this.grp = "ARTCC";
    }
    fms(outer, d) {
        if (outer) {
            const order = ["ARTCC", "FSS", "WX"];
            this.grp = order[clamp(order.indexOf(this.grp) + (d > 0 ? 1 : -1), 0, 2)];
        }
        else if (this.grp === "WX")
            this.wx.move(d, this.wxList().length);
        else
            this.sel[this.grp] = clamp(this.sel[this.grp] + d, 0, Math.max(0, (this.facility(this.grp)?.freqs.length ?? 1) - 1));
        return true;
    }
    ent() {
        if (!this.crsr)
            return;
        const f = this.grp === "WX" ? this.wxList()[this.wx.sel]?.item.freq : this.facility(this.grp)?.freqs[this.sel[this.grp]];
        if (f)
            this.m.tune(Number(f));
    }
    /** The nearest ARTCC and FSS with their frequencies, the weather stations, and the cursor's group and rows. */
    view() {
        const wx = this.wxList();
        return {
            ARTCC: this.facility("ARTCC"), FSS: this.facility("FSS"), sel: { ...this.sel }, wx, wxSel: clampSel(this.wx, wx.length),
            crsr: this.crsr, grp: this.grp,
        };
    }
}
// NRST - NEAREST USER WPTS (Pilot's Guide). FG1000 has no such page: up to 25 user waypoints within 200 nm, nearest
// first, and the selected one's position. With the cursor on, the FMS knob selects one, ENT opens its WPT page and
// DIRECT TO takes it.
export class NearestUserPage extends MfdPage {
    live = true; // drawn as the AUX pages are, whose clocks run
    navMap = "partial";
    sel = 0;
    items() {
        return nearestUsers(this.s);
    }
    fms(_outer, d) {
        this.sel = clamp(this.sel + d, 0, Math.max(0, this.items().length - 1));
        return true;
    }
    ent() {
        const p = this.crsr ? this.items()[this.sel]?.item : undefined;
        if (p && this.m.page("UserWPTInfo").showWaypoint(p.id))
            this.m.go("WPTPageGroup", "UserWPTInfo");
    }
    selected() {
        return this.crsr ? this.items()[this.sel]?.item.id ?? null : null;
    }
    /** The user waypoints, nearest first, and the selected one. */
    view() {
        const items = this.items();
        this.sel = clamp(this.sel, 0, Math.max(0, items.length - 1));
        return { items, sel: this.sel, crsr: this.crsr };
    }
}
