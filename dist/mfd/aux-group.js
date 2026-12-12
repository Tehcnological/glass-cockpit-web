// The AUX page group's pages, DOM-free. FG1000 has their titles and no data (Nasal/MFDPages/*, Copyright 2018 Stuart
// Buchanan, GPL-2.0-or-later); what they show and do here is the Pilot's Guide's: TRIP PLANNING, UTILITY, GPS STATUS,
// SYSTEM SETUP and SYSTEM STATUS.
import { clamp } from "../page.js";
import { routePoint } from "../nav.js";
import { Scheduler } from "../scheduler.js";
import { densityAltitude, fuelStats, sunTimes, tripLeg, trueAirspeed } from "../trip-planning.js";
import { SETUP_FIELDS, UTILITY_FIELDS, Utility, stepSetup } from "../aux-pages.js";
import { MfdPage } from "./page.js";
/** A page of its own boxes (no FG1000 SVG): its clocks run. */
class AuxPage extends MfdPage {
    live = true;
}
// AUX - SYSTEM SETUP (Pilot's Guide): the settings in `aux-pages.ts` work; the boxes this package does not carry out are grey.
export class SystemSetupPage extends AuxPage {
    at = 0;
    toggleCrsr() {
        super.toggleCrsr();
        this.at = 0;
    }
    fms(outer, d) {
        if (outer) {
            const hidden = this.m.profile.setupHidden ?? [], step = d > 0 ? 1 : -1;
            let i = this.at + step;
            while (hidden.includes(SETUP_FIELDS[i]?.box))
                i += step;
            if (SETUP_FIELDS[i])
                this.at = i;
        }
        else {
            const s = this.m.ui.setup;
            stepSetup(s, this.at, d);
            if (s.gpsCdi !== this.m.s.gpsCdi)
                this.m.change({ gpsCdi: s.gpsCdi });
        }
        return true;
    }
    /** The settings, the field under the cursor (index into SETUP_FIELDS) and the time, ms. */
    view() {
        return { setup: this.m.ui.setup, at: this.at, crsr: this.crsr, now: this.m.now() };
    }
}
// AUX - UTILITY (Pilot's Guide): the generic, flight and departure timers and trip statistics, reset from the PAGE
// MENU, and the scheduler, below the timers for the large FMS knob. The flight data logger is not ported.
export class UtilityPage extends AuxPage {
    at = 0;
    util;
    sched = new Scheduler();
    /** The cursor is in the scheduler, after the timers. */
    get inSched() {
        return this.at === UTILITY_FIELDS.length;
    }
    constructor(m, name) {
        super(m, name);
        this.util = new Utility(m.now());
    }
    toggleCrsr() {
        super.toggleCrsr();
        this.at = 0;
    }
    fms(outer, d) {
        const now = this.m.now();
        const s = this.sched;
        if (!outer)
            this.inSched ? s.inner(d, now) : this.util.field(UTILITY_FIELDS[this.at], d, now);
        else if (this.inSched && !s.editing && s.i === 0 && s.f === "text" && d < 0)
            this.at--;
        else if (this.inSched)
            s.outer(d);
        else {
            this.at = clamp(this.at + (d > 0 ? 1 : -1), 0, UTILITY_FIELDS.length);
            if (this.inSched)
                s.cursor(0, "text");
        }
        return true;
    }
    // ENT on the direction or the time goes on to START?; on START?, STOP? or RESET? it carries it out.
    ent() {
        if (!this.crsr)
            return;
        if (this.inSched)
            this.sched.ent();
        else if (UTILITY_FIELDS[this.at] === "action")
            this.util.action(this.m.now());
        else if (this.at < 2)
            this.at = 2;
    }
    clr() {
        if (this.crsr && this.inSched)
            this.sched.clr();
    }
    /** PAGE MENU's resets. */
    reset(what) {
        this.util.reset(what, this.m.now());
    }
    /** The timers (seconds; flight and departure null before they start; departure a time of day, ms), the trip
     * statistics (nm, knots), the scheduler's reminders, and the cursor: a UTILITY_FIELDS field, or the scheduler's row and field. */
    view() {
        const u = this.util;
        const s = this.sched;
        const now = this.m.now();
        return {
            now, setup: this.m.ui.setup, crsr: this.crsr,
            field: this.inSched ? null : UTILITY_FIELDS[this.at],
            up: u.up, timer: u.timer(now), action: u.label(), flightFrom: u.flightFrom, flight: u.flight(now), depFrom: u.depFrom, departure: u.departure(now),
            odom: u.odom, trip: u.trip, avgGs: u.avgGs(), maxGs: u.maxGs,
            reminders: s.items.map((r) => ({ text: r.text, type: r.type, at: r.at, due: r.due, timer: r.timer })),
            sched: this.inSched ? { i: s.i, f: s.f, editing: s.editing && [...s.editing], pos: s.pos } : null,
        };
    }
}
// AUX - TRIP PLANNING (Pilot's Guide; FG1000 shows no data here): AUTO takes groundspeed, fuel flow and fuel on board
// from the aircraft; MANUAL takes them, and the air data density altitude and true airspeed need, from the small FMS
// knob. The leg is the flight plan's REM or one of its legs. WPTS mode and ESA are not ported.
export const TRIP_INPUTS = [
    { key: "gs", label: "GS", step: 1, unit: "KT", digits: 0, min: 0, max: 999 },
    { key: "ff", label: "FUEL FLOW", step: 0.1, unit: "GL/HR", digits: 1, min: 0, max: 99.9 },
    { key: "fuel", label: "FUEL ON BOARD", step: 1, unit: "GL", digits: 1, min: 0, max: 999 },
    { key: "cas", label: "CALIBRATED AS", step: 1, unit: "KT", digits: 0, min: 0, max: 999 },
    { key: "alt", label: "IND ALTITUDE", step: 100, unit: "FT", digits: 0, min: -1000, max: 50000 },
    { key: "baro", label: "BARO", step: 0.01, unit: "IN", digits: 2, min: 27, max: 32 },
    { key: "tat", label: "TOTAL AIR TEMP", step: 1, unit: "°C", digits: 0, min: -99, max: 99 },
];
export class TripPlanningPage extends AuxPage {
    manualInputs = null;
    leg = "REM";
    /** The flight plan the leg was picked from: a changed plan goes back to REM, as its leg numbers move. */
    legRoute = null;
    at = 0;
    /** MANUAL: the pilot's inputs; AUTO the aircraft's. */
    get manual() {
        return !!this.manualInputs;
    }
    sensors() {
        const s = this.m.s;
        const fuel = s.engine.fuelLeft + s.engine.fuelRight;
        return { gs: Math.round(s.groundspeed), ff: s.engine.fuelFlow, fuel, cas: Math.round(s.groundspeed), alt: Math.round(s.alt / 100) * 100, baro: s.baro, tat: 15 };
    }
    toggleCrsr() {
        super.toggleCrsr();
        this.at = 0;
    }
    fms(outer, d) {
        if (outer)
            this.at = clamp(this.at + (d > 0 ? 1 : -1), 0, this.manualInputs ? TRIP_INPUTS.length : 0);
        else if (this.at === 0) {
            const legs = ["REM", ...this.m.s.route.keys()].filter((l) => l !== 0);
            [this.leg, this.legRoute] = [legs[clamp(legs.indexOf(this.leg) + d, 0, legs.length - 1)], this.m.s.route];
        }
        else if (this.manualInputs) {
            const f = TRIP_INPUTS[this.at - 1];
            this.manualInputs[f.key] = clamp(+(this.manualInputs[f.key] + d * f.step).toFixed(f.digits), f.min, f.max);
        }
        return true;
    }
    /** AUTO or MANUAL. */
    mode(manual) {
        if (manual)
            this.manualInputs ??= this.sensors();
        else
            [this.manualInputs, this.at] = [null, 0];
    }
    /** The leg (REM or its number), its ends, distance and track, the inputs, and what they give: hours to go, fuel
     * statistics, the sun at the destination, density altitude and true airspeed (MANUAL only). Times are ms. */
    view() {
        const s = this.m.s;
        const now = this.m.now();
        if (this.leg !== "REM" && s.route !== this.legRoute)
            this.leg = "REM";
        const inp = this.manualInputs ?? this.sensors();
        const id = (i) => routePoint(s.route[i] ?? "", s.points, s.airports);
        const to = id(this.leg === "REM" ? s.route.length - 1 : this.leg);
        const from = this.leg === "REM" || this.leg === s.activeLeg ? "P.POS" : id(this.leg - 1)?.id;
        const leg = tripLeg(s, this.leg);
        const hours = leg.dis !== null && inp.gs > 0 ? leg.dis / inp.gs : null;
        const manual = !!this.manualInputs;
        return {
            now, setup: this.m.ui.setup, crsr: this.crsr, at: this.at, manual, leg: this.leg, from, to: to?.id, dtk: leg.dtk, dis: leg.dis, hours, inputs: inp,
            fuel: fuelStats(inp.gs, inp.ff, inp.fuel, hours),
            sun: to ? sunTimes(to.lat, to.lon, now + (hours ?? 0) * 3_600_000) : { rise: null, set: null },
            densityAlt: manual ? densityAltitude(inp.alt, inp.baro, inp.tat) : null,
            tas: manual ? trueAirspeed(inp.cas, inp.alt, inp.baro, inp.tat) : null,
        };
    }
}
// AUX - GPS STATUS (Pilot's Guide; FG1000 shows no data here): the position, time, altitude, groundspeed and track the
// aircraft gives. There are no satellites here, so the sky view and signal bars are left out and the accuracy, RAIM and
// SBAS boxes are grey.
export class GpsStatusPage extends AuxPage {
    rx = 1;
    sbas = false;
    /** RAIM PREDICTION's waypoint: P.POS, or the user waypoint Set WPT to Present Position made while `points` has it. */ raimWpt = "P.POS";
    // Set WPT to Present Position (Pilot's Guide) adds a user waypoint here to `points` and puts it in RAIM PREDICTION's
    // waypoint field, which stays grey: there is no RAIM prediction without satellites.
    setWpt(p) {
        this.raimWpt = p.id;
        this.m.change({ points: [...this.s.points, p] });
    }
    /** The receiver, RAIM or SBAS, RAIM PREDICTION's waypoint, and the time, ms. */
    view() {
        return { rx: this.rx, sbas: this.sbas, raimWpt: this.s.points.some((p) => p.id === this.raimWpt) ? this.raimWpt : "P.POS", now: this.m.now() };
    }
}
// AUX - SYSTEM STATUS (Pilot's Guide; FG1000 shows no data here): every LRU reports in. There are no serial numbers,
// versions or databases here, so the airframe and database boxes are grey and ANN TEST is dim.
export class SystemStatusPage extends AuxPage {
    db = "MFD1";
    view() {
        return { db: this.db };
    }
}
