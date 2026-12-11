import { type Airport } from "../nav.js";
import { MfdPage, type Mfd } from "./page.js";
export declare class NearestAirportsPage extends MfdPage {
    navMap: "partial";
    grp: "APT" | "RNWY" | "FREQ" | "APR";
    private rwy;
    private apts;
    private freqs;
    private apprs;
    private list;
    private get apt();
    /** LD APR's action: the approach under the cursor, when PROC has its procedure. */
    loadApr(): (() => void) | undefined;
    select(grp: typeof this.grp): void;
    toggleCrsr(): void;
    fms(outer: boolean, d: number): boolean;
    ent(): void;
    selected(): string | null;
    nearestLine(): Airport | null;
    /** The airports (nearest first, magnetic bearing and nm), the selected one and its runway, frequency and approach. */
    view(): {
        list: {
            item: Airport;
            brg: number;
            dist: number;
        }[];
        sel: number;
        crsr: boolean;
        grp: "APR" | "APT" | "FREQ" | "RNWY";
        apt: Airport | undefined;
        rwy: number;
        freqs: {
            FreqLabel: string;
            Freq: string;
        }[];
        freqSel: number;
        approaches: string[];
        aprSel: number;
    };
}
export declare class NearestNavPage extends MfdPage {
    readonly type: "VOR" | "NDB" | "FIX";
    navMap: "partial";
    grp: "LIST" | "FREQ";
    private list;
    constructor(m: Mfd, name: string, type: "VOR" | "NDB" | "FIX");
    private items;
    select(grp: typeof this.grp): void;
    toggleCrsr(): void;
    fms(_outer: boolean, d: number): boolean;
    ent(): void;
    selected(): string | null;
    /** The points (nearest first), the selected one, and for an intersection the nearest VOR's radial to it. */
    view(): {
        type: "VOR" | "NDB" | "FIX";
        items: {
            item: import("../map.js").MapPoint;
            brg: number;
            dist: number;
        }[];
        sel: number;
        crsr: boolean;
        grp: "LIST" | "FREQ";
        point: import("../map.js").MapPoint;
        radial: {
            vor: import("../map.js").MapPoint;
            brg: number;
            dist: number;
        } | null;
    };
}
export declare class NearestFrequenciesPage extends MfdPage {
    navMap: "partial";
    grp: "ARTCC" | "FSS" | "WX";
    private sel;
    private wx;
    private facility;
    private wxList;
    select(grp: typeof this.grp): void;
    toggleCrsr(): void;
    fms(outer: boolean, d: number): boolean;
    ent(): void;
    /** The nearest ARTCC and FSS with their frequencies, the weather stations, and the cursor's group and rows. */
    view(): {
        ARTCC: {
            freqs: string[];
            item: import("../nav.js").Station;
            brg: number;
            dist: number;
        } | null;
        FSS: {
            freqs: string[];
            item: import("../nav.js").Station;
            brg: number;
            dist: number;
        } | null;
        sel: {
            ARTCC: number;
            FSS: number;
        };
        wx: {
            item: import("../nav.js").Station;
            brg: number;
            dist: number;
        }[];
        wxSel: number;
        crsr: boolean;
        grp: "ARTCC" | "FSS" | "WX";
    };
}
export declare class NearestUserPage extends MfdPage {
    live: boolean;
    navMap: "partial";
    private sel;
    private items;
    fms(_outer: boolean, d: number): boolean;
    ent(): void;
    selected(): string | null;
    /** The user waypoints, nearest first, and the selected one. */
    view(): {
        items: {
            item: import("../map.js").MapPoint;
            brg: number;
            dist: number;
        }[];
        sel: number;
        crsr: boolean;
    };
}
