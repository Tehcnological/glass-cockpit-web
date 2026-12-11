import type { MfdController } from "../../mfd-controller.js";
import type { MfdPage } from "../../mfd/page.js";
import type { Airport } from "../../nav.js";
import type { MapPoint } from "../../map.js";
export type PageDraw = (c: MfdController, page: MfdPage) => string;
/** The page area. */
export declare const AREA: {
    readonly x: 150;
    readonly y: 55;
    readonly w: 874;
    readonly h: 678;
};
export declare const esc: (s: string) => string;
/** The data panel right of the page's map: group boxes at x 730, 289 wide; R is the right edge for values. */
export declare const PX = 730, PW = 289, R: number;
export declare const pbox: (y: number, h: number, title: string, body?: string) => string;
/** Escaped data text, under the cursor (cyan box, black text) when `on`; the box a little wider, as textW runs short on W and M. */
export declare const curText: (x: number, y: number, s: string, size: number, on: boolean, ink?: string, anchor?: string) => string;
/** Text cut to about w units. */
export declare const fit: (s: string, size: number, w: number) => string;
/** A distance in nm with one decimal, the unit smaller. */
export declare const nm: (x: number, y: number, d: number | null | undefined, size?: number) => string;
/** Frequency capsule, right edge at xr, text baseline y; cyan under the cursor. */
export declare const freqPill: (xr: number, y: number, f: string, cursor?: boolean, size?: number) => string;
/** An airport as a map point, for its symbol. */
export declare const aptPoint: (a: Airport) => MapPoint;
/** Runways box (PDF 185): the runway with arrows toward the others, its size and, in full, surface and lighting. */
export declare function runwaysBox(y: number, a: Airport | undefined, rwy: number, cursor: boolean, full?: boolean): string;
/** Frequencies box: label and capsule per row, `rows` shown, scrolled to `sel`, the capsule under the cursor when `cursor`. */
export declare function freqsBox(y: number, h: number, rows: number, freqs: {
    FreqLabel: string;
    Freq: string;
}[], sel: number, cursor: boolean): string;
/** The waypoint submenu (Direct To, Waypoint Information): its list in a box, `rows` at a time, scrolled to the selection. */
export declare function submenuBox(x: number, y: number, w: number, sub: {
    type: number;
    onList: boolean;
    items: string[];
    sel: number;
}, rows?: number): string;
