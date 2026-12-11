import { Scheduler } from "../scheduler.js";
import { Utility } from "../aux-pages.js";
import type { MapPoint } from "../map.js";
import { MfdPage, type Mfd } from "./page.js";
/** A page of its own boxes (no FG1000 SVG): its clocks run. */
declare class AuxPage extends MfdPage {
    live: boolean;
}
export declare class SystemSetupPage extends AuxPage {
    private at;
    toggleCrsr(): void;
    fms(outer: boolean, d: number): boolean;
    /** The settings, the field under the cursor (index into SETUP_FIELDS) and the time, ms. */
    view(): {
        setup: import("../aux-pages.js").Setup;
        at: number;
        crsr: boolean;
        now: number;
    };
}
export declare class UtilityPage extends AuxPage {
    private at;
    readonly util: Utility;
    readonly sched: Scheduler;
    /** The cursor is in the scheduler, after the timers. */
    private get inSched();
    constructor(m: Mfd, name: string);
    toggleCrsr(): void;
    fms(outer: boolean, d: number): boolean;
    ent(): void;
    clr(): void;
    /** PAGE MENU's resets. */
    reset(what: Parameters<Utility["reset"]>[0]): void;
    /** The timers (seconds; flight and departure null before they start; departure a time of day, ms), the trip
     * statistics (nm, knots), the scheduler's reminders, and the cursor: a UTILITY_FIELDS field, or the scheduler's row and field. */
    view(): {
        now: number;
        setup: import("../aux-pages.js").Setup;
        crsr: boolean;
        field: "time" | "dir" | "action" | "departure" | "flight" | null;
        up: boolean;
        timer: number;
        action: string;
        flightFrom: "PWR-ON" | "IN-AIR";
        flight: number | null;
        depFrom: "PWR-ON" | "IN-AIR";
        departure: number | null;
        odom: number;
        trip: number;
        avgGs: number;
        maxGs: number;
        reminders: {
            text: string;
            type: "Event" | "One-time" | "Periodic";
            at: number | null;
            due: number | null;
            timer: number;
        }[];
        sched: {
            i: number;
            f: import("../scheduler.js").ScheduleField;
            editing: string[] | null;
            pos: number;
        } | null;
    };
}
export declare const TRIP_INPUTS: readonly [{
    readonly key: "gs";
    readonly label: "GS";
    readonly step: 1;
    readonly unit: "KT";
    readonly digits: 0;
    readonly min: 0;
    readonly max: 999;
}, {
    readonly key: "ff";
    readonly label: "FUEL FLOW";
    readonly step: 0.1;
    readonly unit: "GL/HR";
    readonly digits: 1;
    readonly min: 0;
    readonly max: 99.9;
}, {
    readonly key: "fuel";
    readonly label: "FUEL ON BOARD";
    readonly step: 1;
    readonly unit: "GL";
    readonly digits: 1;
    readonly min: 0;
    readonly max: 999;
}, {
    readonly key: "cas";
    readonly label: "CALIBRATED AS";
    readonly step: 1;
    readonly unit: "KT";
    readonly digits: 0;
    readonly min: 0;
    readonly max: 999;
}, {
    readonly key: "alt";
    readonly label: "IND ALTITUDE";
    readonly step: 100;
    readonly unit: "FT";
    readonly digits: 0;
    readonly min: -1000;
    readonly max: 50000;
}, {
    readonly key: "baro";
    readonly label: "BARO";
    readonly step: 0.01;
    readonly unit: "IN";
    readonly digits: 2;
    readonly min: 27;
    readonly max: 32;
}, {
    readonly key: "tat";
    readonly label: "TOTAL AIR TEMP";
    readonly step: 1;
    readonly unit: "°C";
    readonly digits: 0;
    readonly min: -99;
    readonly max: 99;
}];
type TripInputs = Record<(typeof TRIP_INPUTS)[number]["key"], number>;
export declare class TripPlanningPage extends AuxPage {
    private manualInputs;
    private leg;
    /** The flight plan the leg was picked from: a changed plan goes back to REM, as its leg numbers move. */
    private legRoute;
    private at;
    /** MANUAL: the pilot's inputs; AUTO the aircraft's. */
    get manual(): boolean;
    private sensors;
    toggleCrsr(): void;
    fms(outer: boolean, d: number): boolean;
    /** AUTO or MANUAL. */
    mode(manual: boolean): void;
    /** The leg (REM or its number), its ends, distance and track, the inputs, and what they give: hours to go, fuel
     * statistics, the sun at the destination, density altitude and true airspeed (MANUAL only). Times are ms. */
    view(): {
        now: number;
        setup: import("../aux-pages.js").Setup;
        crsr: boolean;
        at: number;
        manual: boolean;
        leg: number | "REM";
        from: string | undefined;
        to: string | undefined;
        dtk: number | null;
        dis: number | null;
        hours: number | null;
        inputs: TripInputs;
        fuel: import("../trip-planning.js").FuelStats;
        sun: {
            rise: number | null;
            set: number | null;
        };
        densityAlt: number | null;
        tas: number | null;
    };
}
export declare class GpsStatusPage extends AuxPage {
    rx: number;
    sbas: boolean;
    /** RAIM PREDICTION's waypoint: P.POS, or the user waypoint Set WPT to Present Position made while `points` has it. */ private raimWpt;
    setWpt(p: MapPoint): void;
    /** The receiver, RAIM or SBAS, RAIM PREDICTION's waypoint, and the time, ms. */
    view(): {
        rx: number;
        sbas: boolean;
        raimWpt: string;
        now: number;
    };
}
export declare class SystemStatusPage extends AuxPage {
    db: "MFD1" | "PFD1";
    view(): {
        db: "MFD1" | "PFD1";
    };
}
export {};
