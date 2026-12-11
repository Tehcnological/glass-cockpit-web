// The FPL page group's pages, DOM-free: FG1000 Nasal/MFDPages/ActiveFlightPlanNarrow and WaypointEntry (Copyright 2018
// Stuart Buchanan), ported to TypeScript under GPL-2.0-or-later, and the flight plan's tool window (v13 trainer and
// Pilot's Guide; FG1000 has none).
import { bearingDistance, cancelParallel, findPoint, isHold, planEntry, vtfEdit } from "../nav.js";
import { FplTool, activateLegConfirm, removeConfirm } from "../fpl-tools.js";
import { IdSpeller, ListCursor } from "../ui-model.js";
import { MfdPage, clampSel, resolve, spellerView } from "./page.js";
import { WaypointSubmenu, remember } from "./windows.js";
// ActiveFlightPlanNarrow: the legs with desired track, distance and altitude; the arrow marks the active leg. With the
// cursor on, the outer knob moves it and the inner knob opens WAYPOINT ENTRY, which adds a waypoint after the selected one.
// The trainer asks first: Activate Leg (PAGE MENU, and ENT on a leg here, our shortcut; FG1000's ENT does nothing) opens
// ACTIVATE LEG, and CLR asks Remove <IDENT>? (Remove Holding Pattern? on a hold).
export class FlightPlanPage extends MfdPage {
    // Pilot's Guide: the joystick pans this page's map too, with the navigation map's pointer and info bar.
    pans = true;
    rows = new ListCursor();
    legs() {
        return this.s.route.map((r) => resolve(this.s, r));
    }
    /** The row under the cursor, null with the cursor off. */
    get sel() {
        return this.crsr ? this.rows.sel : null;
    }
    selected() {
        return this.crsr ? this.legs()[this.rows.sel]?.id ?? null : null;
    }
    fms(outer, d) {
        if (outer)
            this.rows.move(d, this.s.route.length + 1);
        else {
            // handleWaypointEntry: the new waypoint goes after the selected one (on the empty last row, at the end).
            let at = Math.min(this.rows.sel + 1, this.s.route.length);
            if (isHold(this.s.route[at]))
                at++; // after a hold, not between it and its fix
            const entry = this.m.windows.waypointEntry;
            this.m.open(entry);
            entry.open((p) => this.insert(at, p), d);
        }
        return true;
    }
    insert(at, p) {
        const s = this.s;
        const route = cancelParallel(s.route); // editing the plan cancels Parallel Track (Pilot's Guide)
        route.splice(at, 0, planEntry(s, p));
        const activeLeg = at <= s.activeLeg && s.route.length ? s.activeLeg + 1 : s.activeLeg;
        this.m.change({ route, activeLeg, ...vtfEdit(s.vtf, at, s.activeLeg) });
        this.rows.sel = at;
    }
    /** Asks `c` in the tool window. */
    ask(c) {
        if (c)
            this.m.open(this.m.windows.fplTool.ask(c));
    }
    ent() {
        if (this.crsr)
            this.ask(activateLegConfirm(this.s, this.rows.sel));
    }
    // A fix's hold goes with it (deleteEntry).
    clr() {
        if (this.crsr)
            this.ask(removeConfirm(this.s, this.rows.sel));
    }
    /** Each leg: its point (undefined: not found) and the leg into it from the one before (true bearing, nm); the active
     * leg, the row under the cursor (the empty row after the last is one) and the cursor. */
    view() {
        const s = this.s;
        const points = this.legs();
        const legs = points.map((p, i) => {
            const prev = points[i - 1];
            return { point: p, entry: s.route[i], leg: prev && p ? bearingDistance(prev.lat, prev.lon, p.lat, p.lon) : null };
        });
        return { legs, points, activeLeg: s.activeLeg, sel: clampSel(this.rows, legs.length + 1), crsr: this.crsr };
    }
}
// WaypointEntry: the window FPL opens over itself to add a waypoint. The FMS knobs type an identifier (or the submenu
// picks one), ENT shows the waypoint, ENT again adds it, CLR cancels.
export class WaypointEntryPage extends MfdPage {
    dest = null;
    entry = new IdSpeller(4);
    sub = new WaypointSubmenu(this.m);
    done = () => { };
    /** Opens blank, then takes the inner knob turn `d` that opened it. */
    open(done, d) {
        [this.done, this.dest, this.crsr] = [done, null, true];
        this.entry.cancel();
        this.sub.close();
        this.fms(false, d);
    }
    center() {
        return this.dest;
    }
    toggleCrsr() { } // handleCRSR: no effect
    fms(outer, d) {
        if (this.sub.open)
            this.sub.fms(outer, d);
        else if (this.entry.editing) {
            if (outer)
                this.entry.outer(d);
            else
                this.entry.inner(d);
        }
        else if (!outer && d < 0)
            this.sub.show();
        else if (!outer)
            this.entry.inner(d);
        return true;
    }
    typing() {
        return !this.sub.open;
    }
    ent() {
        if (this.sub.open) {
            const id = this.sub.value();
            if (id)
                this.load(id);
            this.sub.close();
        }
        else if (this.entry.editing)
            this.load(this.entry.ent());
        else {
            if (this.dest)
                this.done(this.dest);
            this.m.close();
        }
    }
    clr() {
        if (this.sub.open)
            this.sub.close();
        else if (this.entry.editing)
            this.entry.cancel();
        else
            this.m.close();
    }
    // loadDestination: nothing typed clears it; an identifier not found leaves the last one.
    load(id) {
        if (!id)
            return void (this.dest = null);
        const p = findPoint(this.s, id);
        if (!p)
            return;
        this.dest = p;
        remember(this.m, p.id);
    }
    /** The waypoint (null: none yet), its airport, true bearing and distance (nm) from the aircraft, the speller and the submenu. */
    view() {
        const p = this.dest;
        const s = this.s;
        return {
            point: p, entry: spellerView(this.entry), crsr: this.crsr, sub: this.sub.view(),
            airport: p?.type === "APT" ? s.airports.find((a) => a.id === p.id) : undefined,
            leg: p ? bearingDistance(s.lat, s.lon, p.lat, p.lon) : null,
        };
    }
}
/** The window Closest Point of FPL, Parallel Track and Create ATK Offset Waypoint open over the flight plan; its rows
 * come from `FplTool`. */
export class FplToolPage extends MfdPage {
    tool = new FplTool(new IdSpeller(5));
    open(name, sel) {
        this.tool.open(name, this.s, sel);
        this.crsr = true;
        return this;
    }
    /** The flight plan's question (ACTIVATE LEG, Remove ...?, Delete or Invert), in this window. */
    ask(c) {
        this.tool.ask(c);
        this.crsr = true;
        return this;
    }
    typing() {
        return this.tool.typing();
    }
    fms(outer, d) {
        this.tool.fms(this.s, outer, d);
        return true;
    }
    ent() {
        const r = this.tool.ent(this.s);
        if (r.patch)
            this.m.change(r.patch);
        if (r.close)
            this.m.close();
    }
    // Pilot's Guide: the FMS knob or CLR cancels (CLR first cancels an identifier being spelled).
    clr() {
        if (this.tool.clr())
            this.m.close();
    }
    toggleCrsr() {
        this.m.close();
    }
    view() {
        return { rows: this.tool.rows(this.s) };
    }
}
