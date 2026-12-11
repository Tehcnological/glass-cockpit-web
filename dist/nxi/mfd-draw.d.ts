import { type SoftkeyDraw, type NavBarDraw, type ComBarDraw } from "./kit.js";
import type { Engine } from "../mfd-controller.js";
/** The metal shade of fuel and cylinder bars. */
export declare const MFD_DEFS = "<linearGradient id=\"nxi-metal\"><stop offset=\"0\" stop-color=\"#505050\"/><stop offset=\".3\" stop-color=\"#ffffff\"/><stop offset=\".7\" stop-color=\"#ffffff\"/><stop offset=\"1\" stop-color=\"#505050\"/></linearGradient>";
/** A gauge's scale: [from, to, color] bands, tick values, [value, color] limit lines, and how its value reads. */
export interface Gauge {
    title?: string;
    min: number;
    max: number;
    bands: [number, number, string][];
    ticks?: number[];
    limits?: [number, string][];
    fmt?: (v: number) => string;
}
/** Engine values the strip shows. */
export interface EngineDraw {
    rpm: number;
    egt: number;
    fuelFlow: number;
    oilPsi: number;
    oilF: number;
    amps?: number;
    volts: number;
    battAmps?: number;
    fuel: [number, number];
}
/** The strip's values from the MFD's engine state; its EGT, 0 to 1 of the scale, read over the 1100 to 1600 F gauge. */
export declare const engineDraw: (e: Engine) => EngineDraw;
export declare const GAUGES_172S: Record<string, Gauge>;
/** A value takes the color of the band it is in, else white. */
export declare const bandInk: (v: number, bands?: Gauge["bands"]) => string;
/** Dial gauge (tach, EGT), 142 wide, top left at (x, y). */
export declare const dial: (x: number, y: number, gg: Gauge, value: number) => string;
/** Horizontal bar gauge, 142 wide: title and value above, bands, a house-shaped pointer. */
export declare const bar: (x: number, y: number, gg: Gauge, value: number, w?: number) => string;
/** Label left, value right. */
export declare const textRow: (x: number, y: number, label: string, value: string, ink?: string, w?: number) => string;
/** Fuel quantity, twin vertical scales, about 170 tall below the FUEL QTY baseline y. */
export declare const fuelQty: (x: number, y: number, [l, r]: [number, number], gg?: Gauge) => string;
/**
 * The engine strip, x 0 to 150. "engine": the EIS - Engine page's form, electrical moved to the page. `band`: markup
 * (the Lean or System page's) in place of the bar gauges, under the dials.
 */
export declare const eisStrip: (e: EngineDraw, mode?: "normal" | "engine", gg?: Record<string, Gauge>, band?: string) => string;
/** Cylinder bars (EGT, CHT on the EIS - Engine page): scale at the left, values staggered above, the selected cylinder's number boxed. */
export declare const cylinders: ({ x, y, w, h, min, max, step, values, sel, bands, redline }: {
    x: number;
    y: number;
    w: number;
    h: number;
    min: number;
    max: number;
    step: number;
    values: number[];
    sel?: number;
    bands?: Gauge["bands"];
    redline?: number;
}) => string;
/**
 * The page group window, bottom right over the softkeys (PDF 46): the group's pages, the selected one cyan, options the
 * aircraft lacks subdued; the group tabs along the bottom.
 */
export declare const pageGroupWindow: (groups: string[], group: string, pages: {
    name: string;
    dim?: boolean;
}[], sel: number) => string;
/** Text under the cursor: a cyan box behind it, black text. */
export declare const cursorText: (x: number, y: number, s: string | number, size?: number, anchor?: string, hi?: string) => string;
/** The PAGE MENU window (MENU key): an Options box, unusable options subdued, the return prompt under it. */
export declare const pageMenu: (items: {
    text: string;
    dim?: boolean;
}[], cursor: number, title?: string, w?: number) => string;
/** Arrow selector in a settings row: the value between two small triangles, green where it can step, gray where not. */
export declare const stepSel: (x: number, y: number, value: string, { left, right, size, cursor }?: {
    left?: boolean | undefined;
    right?: boolean | undefined;
    size?: number | undefined;
    cursor?: boolean | undefined;
}) => string;
/** Map Settings (PDF 162): the group, then rows of a label, a stepped value and an optional second value. */
export declare const mapSettings: (group: string, rows: {
    label: string;
    value?: string;
    second?: string;
    left?: boolean;
    right?: boolean;
}[], cursor?: number, w?: number) => string;
/** The navigation data bar: four fields on its upper half, the page title on its lower half. */
export declare const dataBar: (fields: [string, string, string?][], title: string, barW?: number) => string;
export interface MfdDraw {
    nav: NavBarDraw;
    com: ComBarDraw;
    /** [label, value, unit?], magenta. */ fields: [string, string, string?][];
    title: string;
    engine: EngineDraw;
    eis: "normal" | "engine" | "none";
    /** The Lean or System page's markup in the strip, in place of its gauges. */ eisBand?: string;
    /** The page's markup, drawn first; it clips itself. */ page: string;
    /** Windows over the page and bars: page menu, Direct To, page group window. */ popups: string[];
    softkeys: SoftkeyDraw[];
}
/** The MFD's screen markup (the caller supplies the <svg> and DEFS + MFD_DEFS). */
export declare function drawMfd(s: MfdDraw): string;
