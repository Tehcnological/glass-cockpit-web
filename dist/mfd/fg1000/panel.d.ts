import type { Setup } from "../../aux-pages.js";
import type { AprInfo } from "../../apr-info.js";
export declare const brg: (b: number | null | undefined) => string;
export declare const dis: (d: number | null | undefined) => string;
export declare const navFreq: (f: string | undefined) => string;
export declare const magVar: (v: number | undefined) => string;
export declare const panelText: (t: string, x: number, y: number, anchor: string, fill: string, cur?: boolean) => string;
/** Puts the cursor's cyan box behind each `data-cur` text in `g`, measured once drawn. */
export declare function cursorBoxes(g: SVGGElement): void;
export declare const WINDOW_BG = "#24282c";
export declare const PANEL_GREY = "#5f6266";
export declare const WINDOW_FRAME = "#c0c0c0";
/** A window at x, y, w by h filled `fill`, in the trainer's frame: light grey with a darker bevel inside. */
export declare const windowRect: (x: number, y: number, w: number, h: number, fill: string) => string;
/** A black box at x, y, w by h, `title` at its top left: the left side rises to the title's middle and a tick after
 * the title steps down to the top edge (v13 trainer). */
export declare const tabbedBox: (x: number, y: number, w: number, h: number, title: string) => string;
/** Redraws an FG1000 window page (DIRECT TO, waypoint entry) as the trainer's: its background (#181818) grey in the
 * trainer's frame, and each box's title tab (a #4b4b4b or #1a3030 rect across the box's top edge) a stepped title above
 * the box, as tabbedBox draws one. Other grey rects (map labels, the waypoint submenu) take the window grey. */
export declare function trainerWindow(root: SVGGElement | null): void;
/**
 * Draws WPT - APPROACH, DEPARTURE or ARRIVAL INFORMATION's window from `AprInfo.view` (our own layout: FG1000 has no
 * such page). Boxes are fixed, so the sequence box gets what is left. An approach has its transitions and minimums; a
 * departure or arrival one-row RUNWAY and TRANSITION fields in their place (a departure's runway first, an arrival's
 * transition) and a longer sequence. With `ask`, the loading page's: the sequence box shorter, LOAD? (and an
 * approach's ACTIVATE?) under it.
 */
export declare function aprPanel(v: ReturnType<AprInfo["view"]>, use: string, name: string, ask?: {
    load: boolean;
    activate: boolean;
}): string;
export interface PanelRow {
    label: string;
    value?: string;
    mid?: string;
    cur?: "label" | "mid" | "value";
    dim?: boolean; /** The value's, cyan by default. */
    color?: string;
}
export interface PanelBox {
    title: string;
    rows: PanelRow[];
}
/** A box of what this package does not carry out, grey. */
export declare const greyBox: (title: string, rows: [string, string][]) => PanelBox;
/** `boxes` stacked down a column at x, w wide, from y. */
export declare function panelColumn(x: number, w: number, y: number, boxes: PanelBox[], rowH?: number): string;
/** DD-MMM-YY in the clock's time zone. */
export declare function dateText(ms: number, s: Setup): string;
/** A page's own window down the right side, in the approach window's style; `g` redrawn only when it changed. */
export declare function sidePanel(g: SVGGElement, boxes: PanelBox[], drawn: string, extra?: string): string;
