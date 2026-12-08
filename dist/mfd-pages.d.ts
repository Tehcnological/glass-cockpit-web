import { Page } from "./page.js";
import { type LatLon, type MapGeometry, type MapPoint } from "./map.js";
import { type Confirm, type FplToolName } from "./fpl-tools.js";
import { Highlighter, type Key } from "./ui.js";
import { type MenuOption } from "./page-menu.js";
import type { MfdState } from "./glass-mfd.js";
import { type Pan } from "./pan.js";
import { Scheduler } from "./scheduler.js";
import { Utility, type Setup } from "./aux-pages.js";
/** A checklist for LST - CHECKLIST, e.g. { group: "EMERGENCY", name: "ENGINE FIRE", items: [{ name: "Mixture", value: "IDLE CUTOFF" }] }. */
export interface Checklist {
    group: string;
    name: string;
    items: {
        name: string;
        value: string;
    }[];
}
export interface MfdUi {
    /** The page group menu's selection. */ group: number;
    page: number;
    /** The page on screen: group and page. */ shown: [number, number];
    menuVisible: boolean;
    /** The shared softkey menu showing: "top" (the page's own), "engine", "lean", "system", "galrem" or "map". */ menu: string;
    /** Declutter level, 0 to 3. */ dcltr: number;
    /** MAP SETUP's track vector look-ahead, seconds; 0 is off. */ trackVector: number;
    /** Airways key state, 0 to 3. */ airways: number;
    /** MAP SETUP's airway ranges: the largest map range, nm, each type shows at. */ airwayRange: Record<"LO" | "HI", number>;
    /** MAP menu toggles. */ layers: Record<string, boolean>;
    /** Waypoints entered in DIRECT TO and WAYPOINT ENTRY, latest first: their RECENT list. */ recent: string[];
    /** Pan mode on the navigation map (joystick push), or null. */ pan: Pan | null;
    /** AUX - SYSTEM SETUP's settings. */ setup: Setup;
}
/** What the MFD gives its pages. */
export interface Mfd {
    readonly s: MfdState;
    readonly ui: MfdUi;
    readonly hl: Highlighter;
    change(patch: Partial<MfdState>): void;
    go(group: string, page: string): void;
    /** Puts a frequency in the standby of the selected NAV or COM, by band. */ tune(freq: number): void;
    /** ENGINE and MAP, plus the page's own keys by index. */ topKeys(extra?: Record<number, Key>): Key[];
    /** Draws the map into a page's own map window, with a procedure to preview, and pan mode's rotation. */ drawMap(g: SVGGElement, geom: MapGeometry, center?: LatLon, preview?: MapPoint[], up?: number): void;
    /** Opens a window over the page (WAYPOINT ENTRY). */ open(p: MfdPage): void;
    /** Closes DIRECT TO, PROC or WAYPOINT ENTRY. */ close(): void;
}
export declare const PAGE_GROUPS: {
    group: string;
    label: string;
    pages: string[];
}[];
/** A page: its SVG elements and how it takes the knobs. The base is a page with no data (title, NO DATA). */
export declare class MfdPage {
    protected m: Mfd;
    readonly name: string;
    /** The FMS cursor is on the page (CRSR). */ crsr: boolean;
    /** Redrawn every second (a clock on the page). */ live: boolean;
    /** The navigation map behind the page: the whole map, or the map beside the page's data. */
    navMap: "full" | "partial" | null;
    /** A page whose own map pans (the flight plan page's): the map window and the layer the pointer goes in. */
    panWindow: {
        geom: MapGeometry;
        layer: SVGGElement;
    } | null;
    protected p: Page;
    protected root: SVGGElement | null;
    protected get s(): MfdState;
    constructor(m: Mfd, name: string, screen: SVGGElement);
    get title(): string;
    show(on: boolean): void;
    /** The text shown on pages with no data source, or "". */
    frame(): string;
    keys(): Key[];
    /** The FMS knob with the cursor on; false leaves the turn to the page menu. */
    fms(_outer: boolean, _d: number): boolean;
    /** Whether the small FMS knob, turned clockwise now, would spell an identifier (keyboard typing goes there). */
    typing(): boolean;
    toggleCrsr(): void;
    ent(): void;
    clr(): void;
    /** The RANGE knob, if the page has its own ranges. */
    range(_d: number): boolean;
    /** Where the navigation map centers, if not on the aircraft. */
    center(): LatLon | null;
    /** The waypoint DIRECT TO starts with from this page (the one under the cursor). */
    selected(): string | null;
    /** WPT pages: shows waypoint `id` (pan mode's ENT), if this page has it. */
    showWaypoint(_id: string): boolean;
    /** The MENU key's PAGE MENU options, or null for a page without one here. */
    /** Where the navigation map draws the nearest airport line, if this page has one. */
    nearestLine(): LatLon | null;
    pageMenu(): MenuOption[] | null;
    draw(): void;
}
/** A page with its own map window beside its data. */
declare class MapPage extends MfdPage {
    private geom;
    protected g: SVGGElement;
    /** Where the map goes: under the range legend. */ protected before: Element;
    constructor(m: Mfd, name: string, screen: SVGGElement, geom: MapGeometry);
    protected drawOwnMap(preview?: MapPoint[]): void;
}
declare class WaypointEntryPage extends MapPage {
    private dest;
    private entry;
    private sub;
    private done;
    constructor(m: Mfd, screen: SVGGElement);
    /** Opens blank, then takes the inner knob turn `d` that opened it. */
    open(done: (p: MapPoint) => void, d: number): void;
    center(): MapPoint | null;
    keys(): Key[];
    toggleCrsr(): void;
    fms(outer: boolean, d: number): boolean;
    typing(): boolean;
    ent(): void;
    clr(): void;
    private load;
    draw(): void;
}
declare class DirectToPage extends MapPage {
    private id;
    private onActivate;
    private entry;
    private sub;
    constructor(m: Mfd, screen: SVGGElement);
    open(id: string | null): void;
    private point;
    center(): MapPoint | null;
    keys(): Key[];
    toggleCrsr(): void;
    pageMenu(): MenuOption[];
    fms(outer: boolean, d: number): boolean;
    typing(): boolean;
    private pick;
    ent(): void;
    clr(): void;
    draw(): void;
}
declare class ProceduresPage extends MfdPage {
    private entry;
    private flow;
    private mapG;
    private panel;
    private drawn;
    constructor(m: Mfd, screen: SVGGElement, after: Element);
    /** The PROCEDURES menu, or NOT APPROVED FOR GPS asked from it: a window over the page, which stays drawn. */
    get windowed(): boolean;
    get title(): string;
    open(): void;
    /** LD APR: SELECT APPROACH on `name` at `airport`, at its transitions. */
    loadApproach(airport: string, name: string): void;
    keys(): Key[];
    toggleCrsr(): void;
    typing(): boolean;
    fms(outer: boolean, d: number): boolean;
    ent(): void;
    clr(): void;
    draw(): void;
}
export declare class PageMenuPage extends MfdPage {
    private options;
    private at;
    private base;
    constructor(m: Mfd, screen: SVGGElement, after: Element);
    get title(): string;
    /** Shows `options` for the page titled `title`, the cursor on the first available option. */
    /** The window the menu was opened over (DIRECT TO) and whether its cursor was on; CLR goes back to it as it was. */
    private back;
    private backCrsr;
    open(options: MenuOption[], title: string, back?: MfdPage | null): void;
    fms(_outer: boolean, d: number): boolean;
    ent(): void;
    clr(): void;
    toggleCrsr(): void;
    draw(): void;
}
export declare class MapSetupPage extends MfdPage {
    private group;
    /** The row under the cursor, -1 for GROUP. */ private at;
    constructor(m: Mfd, screen: SVGGElement, after: Element);
    open(): this;
    private settings;
    fms(outer: boolean, d: number): boolean;
    ent(): void;
    clr(): void;
    toggleCrsr(): void;
    draw(): void;
}
/** The window Closest Point of FPL, Parallel Track and Create ATK Offset Waypoint open over the flight plan, in
 * MapSetupPage's style; its rows come from `FplTool`. */
export declare class FplToolPage extends MfdPage {
    private tool;
    private g;
    constructor(m: Mfd, screen: SVGGElement, after: Element);
    open(name: FplToolName, sel: number): this;
    /** The flight plan's question (ACTIVATE LEG, Remove ...?, Delete or Invert), in this window. */
    ask(c: Confirm): this;
    typing(): boolean;
    fms(outer: boolean, d: number): boolean;
    ent(): void;
    clr(): void;
    toggleCrsr(): void;
    draw(): void;
}
interface PanelRow {
    label: string;
    value?: string;
    mid?: string;
    cur?: "label" | "mid" | "value";
    dim?: boolean; /** The value's, cyan by default. */
    color?: string;
}
interface PanelBox {
    title: string;
    rows: PanelRow[];
}
/** A page of its own boxes, with no FG1000 SVG: the AUX pages. */
declare class PanelPage extends MfdPage {
    live: boolean;
    protected g: SVGGElement;
    constructor(m: Mfd, name: string, screen: SVGGElement, after: Element);
    protected paint(left: PanelBox[], right: PanelBox[]): void;
}
declare class UtilityPage extends PanelPage {
    private at;
    readonly util: Utility;
    readonly sched: Scheduler;
    /** The cursor is in the scheduler, after the timers. */
    private get inSched();
    toggleCrsr(): void;
    fms(outer: boolean, d: number): boolean;
    ent(): void;
    clr(): void;
    pageMenu(): MenuOption[];
    draw(): void;
}
export interface Pages {
    groups: MfdPage[][];
    directTo: DirectToPage;
    procedures: ProceduresPage;
    waypointEntry: WaypointEntryPage;
    pageMenu: PageMenuPage;
    mapSetup: MapSetupPage;
    fplTool: FplToolPage;
    utility: UtilityPage;
}
/** Builds every page. Their SVGs (src/svg/mfd-pages.ts) must be in `screen`; they are measured here, so it must be visible. */
export declare function makePages(m: Mfd, screen: SVGGElement): Pages;
export {};
