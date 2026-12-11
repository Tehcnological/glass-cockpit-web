// The WPT page group's pages, DOM-free: FG1000 Nasal/MFDPages/AirportInfo, VORInfo, NDBInfo and IntersectionInfo
// (Copyright 2018 Stuart Buchanan), ported to TypeScript under GPL-2.0-or-later, the airport's procedure views and WPT -
// USER WPT INFORMATION (Pilot's Guide; FG1000 has none).
import { clamp } from "../page.js";
import { bearingDistance, nearest, procKind } from "../nav.js";
import { IdSpeller, ListCursor } from "../ui-model.js";
import { AprInfo } from "../apr-info.js";
import { createUser, deleteUsers, moveUser, nearestUsers, renameUser, stepPosition, userWaypoints } from "../user-wpt.js";
import { MfdPage, clampSel, freqList, nearAirport, radial, spellerView } from "./page.js";
// VORInfo, NDBInfo and IntersectionInfo: an identifier to type in (the nearest one until then), its details, and the map
// centered on it.
export class NavInfoPage extends MfdPage {
    type;
    id = null;
    entry;
    constructor(m, name, type, size) {
        super(m, name);
        this.type = type;
        this.entry = new IdSpeller(size);
    }
    point() {
        const all = this.s.points.filter((p) => p.type === this.type);
        return this.id === null ? nearest(all, this.s.lat, this.s.lon, 0, 1)[0]?.item : all.find((p) => p.id === this.id);
    }
    center() {
        return this.point() ?? null;
    }
    showWaypoint(id) {
        if (!this.s.points.some((p) => p.type === this.type && p.id === id))
            return false;
        this.id = id;
        this.entry.cancel();
        return true;
    }
    selected() {
        return this.point()?.id ?? null;
    }
    fms(outer, d) {
        if (!outer)
            this.entry.inner(d);
        else
            this.entry.outer(d);
        return true;
    }
    typing() {
        return true;
    }
    ent() {
        if (!this.entry.editing)
            return;
        const v = this.entry.ent();
        if (v)
            this.id = v;
    }
    clr() {
        this.entry.cancel();
    }
    toggleCrsr() {
        super.toggleCrsr();
        this.entry.cancel();
    }
    /** The point (null: none found), the identifier asked for, the nearest airport and, for an intersection, the nearest VOR's radial. */
    view() {
        const p = this.point();
        return {
            type: this.type, point: p, id: this.id, entry: spellerView(this.entry), crsr: this.crsr,
            airport: p ? nearAirport(this.s, p) : null, radial: this.type === "FIX" && p ? radial(this.s, p) : null,
        };
    }
}
// AirportInfo: identifier, airport details, runways and frequencies. Its softkeys (Pilot's Guide) show the airport's
// other pages: DP, STAR and APR its departures, arrivals and approaches (WPT - DEPARTURE, ARRIVAL and APPROACH
// INFORMATION, drawn in place of FG1000's boxes; DP and STAR grey where it has none), INFO-1 back. WX is dim: no
// weather data. INFO-2 (the AOPA directory) is not ported.
export class AirportInfoPage extends MfdPage {
    id = null;
    grp = "ID";
    rwy = 0;
    entry = new IdSpeller(4);
    freqs = new ListCursor();
    /** INFO, or a procedure view (the approach view is "APR"). */ info = "INFO";
    apr = new AprInfo(new IdSpeller(4));
    get title() {
        const t = { INFO: "", APR: "APPROACH", SID: "DEPARTURE", STAR: "ARRIVAL" }[this.info];
        return t ? `WPT - ${t} INFORMATION` : super.title;
    }
    ctx() {
        return { airport: this.apt, procedures: this.s.procedures };
    }
    /** Whether the airport has departures (SID) or arrivals (STAR) to show. */
    has(kind) {
        return this.s.procedures.some((p) => p.airport === this.apt?.id && procKind(p) === kind);
    }
    setView(v) {
        if (v === this.info)
            return;
        [this.info, this.crsr] = [v, false];
        this.entry.cancel();
        this.apr.clr();
        // Pilot's Guide: the procedure pages open on the airport page's airport.
        if (v !== "INFO")
            [this.apr.kind, this.apr.grp, this.apr.apr, this.apr.trans, this.apr.rwy, this.apr.seq] = [v, "APT", 0, 0, 0, 0];
    }
    get apt() {
        const a = this.s.airports;
        return this.id === null ? nearest(a, this.s.lat, this.s.lon, 0, 1)[0]?.item : a.find((x) => x.id === this.id);
    }
    center() {
        return this.apt ?? null;
    }
    showWaypoint(id) {
        if (!this.s.airports.some((a) => a.id === id))
            return false;
        this.setView("INFO");
        [this.id, this.grp, this.rwy, this.freqs.sel] = [id, "ID", 0, 0];
        this.entry.cancel();
        return true;
    }
    selected() {
        return this.apt?.id ?? null;
    }
    toggleCrsr() {
        super.toggleCrsr();
        this.grp = "ID";
        this.entry.cancel();
        this.apr.clr();
        this.apr.grp = "APT";
    }
    typing() {
        return this.info !== "INFO" ? this.apr.typing() : this.entry.editing || this.grp === "ID";
    }
    fms(outer, d) {
        if (this.info !== "INFO") {
            this.apr.fms(this.ctx(), outer, d);
            return true;
        }
        if (this.entry.editing || (this.grp === "ID" && !outer)) {
            if (outer)
                this.entry.outer(d);
            else
                this.entry.inner(d);
        }
        else if (outer) {
            const order = ["ID", "RWY", "FREQ"];
            this.grp = order[clamp(order.indexOf(this.grp) + (d > 0 ? 1 : -1), 0, 2)];
        }
        else if (this.grp === "RWY")
            this.rwy = clamp(this.rwy + d, 0, Math.max(0, (this.apt?.runways.length ?? 1) - 1));
        else
            this.freqs.move(d, this.apt?.freqs.length ?? 0);
        return true;
    }
    ent() {
        if (this.info !== "INFO") {
            if (!this.crsr)
                return;
            const v = this.apr.ent(this.ctx());
            if (v)
                [this.id, this.rwy, this.freqs.sel] = [v, 0, 0];
        }
        else if (this.entry.editing) {
            const v = this.entry.ent();
            if (v)
                [this.id, this.rwy, this.freqs.sel] = [v, 0, 0];
        }
        else if (this.crsr && this.grp === "FREQ") {
            const f = freqList(this.apt)[this.freqs.sel];
            if (f)
                this.m.tune(Number(f.Freq));
        }
    }
    clr() {
        this.entry.cancel();
        this.apr.clr();
    }
    /** INFO: the airport (null: none found) and its runway and frequency under the cursor. A procedure view: AprInfo's
     * view and the procedure to preview on the map. */
    view() {
        const a = this.apt;
        if (this.info !== "INFO")
            return { info: this.info, apt: a, apr: this.apr.view(this.ctx(), this.crsr), preview: this.apr.preview(this.ctx()) };
        const freqs = freqList(a);
        return {
            info: this.info, apt: a, id: this.id, entry: spellerView(this.entry), crsr: this.crsr, grp: this.grp, rwy: this.rwy,
            freqs, freqSel: clampSel(this.freqs, freqs.length),
        };
    }
}
// WPT - USER WPT INFORMATION (Pilot's Guide; FG1000 has no such page). The large FMS knob moves the cursor: the
// identifier, latitude degrees and minutes, longitude degrees and minutes, then the user waypoint list. The small knob
// spells an identifier (ENT shows that user waypoint, or under a new name creates one at the aircraft's position) or
// steps the position a degree or a minute, applied at once (the Pilot's Guide's ENT to accept is not kept). ENT on the
// list shows that waypoint. The reference box (the nearest VOR's radial and the nearest airport's bearing to the
// waypoint, with distances) is display only; the comment is the point's `name`, not editable here.
export const USER_FIELDS = ["id", "latDeg", "latMin", "lonDeg", "lonMin"];
export class UserWptPage extends MfdPage {
    live = true; // drawn as the AUX pages are, whose clocks run
    id = null;
    at = 0;
    entry = new IdSpeller(6);
    /** PAGE MENU's Rename User Waypoint: ENT on the identifier renames the waypoint shown. */
    renaming = false;
    /** Why ENT on the identifier changed nothing (our own wording), shown beside it. */
    refused = "";
    users() {
        return userWaypoints(this.s.points);
    }
    /** The waypoint shown: the one picked, else the nearest. */
    point() {
        const u = this.users();
        return u.find((p) => p.id === this.id) ?? nearestUsers(this.s)[0]?.item ?? u[0];
    }
    center() {
        return this.point() ?? null;
    }
    showWaypoint(id) {
        if (!this.users().some((p) => p.id === id))
            return false;
        this.id = id;
        this.entry.cancel();
        return true;
    }
    selected() {
        return this.point()?.id ?? null;
    }
    typing() {
        return this.at === 0;
    }
    toggleCrsr() {
        super.toggleCrsr();
        this.at = 0;
        this.clr();
    }
    fms(outer, d) {
        this.refused = "";
        if (outer) {
            if (!this.entry.outer(d))
                this.at = clamp(this.at + d, 0, USER_FIELDS.length + this.users().length - 1);
            return true;
        }
        const f = USER_FIELDS[this.at];
        const p = this.point();
        if (f === "id")
            this.entry.inner(d);
        else if (f && p)
            this.m.change(moveUser(this.s, p.id, stepPosition(p, f.startsWith("lat") ? "lat" : "lon", f.endsWith("Deg") ? d : d / 60)));
        return true;
    }
    ent() {
        if (!this.crsr)
            return;
        if (this.at >= USER_FIELDS.length) {
            const row = this.users()[this.at - USER_FIELDS.length];
            if (row)
                [this.id, this.at] = [row.id, 0];
            return;
        }
        if (this.at !== 0 || !this.entry.editing)
            return;
        const [v, p, renaming] = [this.entry.ent(), this.point(), this.renaming];
        this.renaming = false;
        if (!v)
            return;
        // A name another point or airport has changes nothing; the row says so until the next knob turn.
        const patch = renaming ? p && renameUser(this.s, p.id, v) : this.users().some((x) => x.id === v) ? {} : createUser(this.s, v, this.s);
        if (!patch)
            return void (this.refused = "NAME IN USE");
        if (Object.keys(patch).length)
            this.m.change(patch);
        this.id = v;
    }
    clr() {
        this.entry.cancel();
        this.renaming = false;
        this.refused = "";
    }
    /** PAGE MENU's Create New and Rename User Waypoint: the cursor on the identifier, to spell a name for ENT. */
    naming(renaming) {
        [this.crsr, this.at, this.renaming] = [true, 0, renaming];
        this.entry.cancel();
    }
    /** PAGE MENU's Delete User Waypoint and Delete All User Waypoints. */
    remove(ids) {
        this.m.change(deleteUsers(this.s, ids));
        this.id = null;
    }
    /** The waypoint shown, the user waypoints, the cursor's field (`USER_FIELDS`, then list rows) and the identifier being
     * spelled; for the reference box, the nearest VOR's radial to the waypoint and the nearest airport with its true
     * bearing and distance (nm) to it. */
    view() {
        const s = this.s;
        const p = this.point();
        const apt = p && nearest(s.airports, p.lat, p.lon, 0, 1)[0]?.item;
        return {
            point: p, users: this.users(), at: this.at, crsr: this.crsr, entry: spellerView(this.entry), renaming: this.renaming, refused: this.refused,
            radial: p ? radial(s, p) : null, airport: apt, fromAirport: apt && p ? bearingDistance(apt.lat, apt.lon, p.lat, p.lon) : null,
        };
    }
}
