import { type MapSettings } from "../map-setup.js";
import { MfdPage } from "./page.js";
export declare class NavigationMapPage extends MfdPage {
    navMap: "full";
}
export declare class TrafficPage extends MfdPage {
    op: boolean;
    alt: string;
    /** The softkeys: the page's own, or ALT MODE's. */ menu: "top" | "alt";
    /** Index into TRAFFIC_RANGES. */ ri: number;
    range(d: number): boolean;
    show(on: boolean): void;
    view(): {
        op: boolean;
        alt: string;
        ri: number;
    };
}
export declare class MapSetupPage extends MfdPage {
    private group;
    /** The row under the cursor, -1 for GROUP. */ private at;
    open(): this;
    private settings;
    fms(outer: boolean, d: number): boolean;
    ent(): void;
    clr(): void;
    toggleCrsr(): void;
    /** The group (index into SETUP_GROUPS), the row under the cursor (-1: GROUP) and the settings its values show. */
    view(): {
        group: number;
        at: number;
        settings: MapSettings;
    };
}
