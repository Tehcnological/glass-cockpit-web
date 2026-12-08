import { Page } from "../../page.js";
import { type LatLon, type MapGeometry, type MapPoint } from "../../map.js";
import { type Highlighter } from "../../ui.js";
import type { MfdController } from "../../mfd-controller.js";
import type { MfdPage } from "../page.js";
/** What the MFD gives its page drawings. */
export interface MfdDraw {
    readonly c: MfdController;
    readonly hl: Highlighter;
    /** Draws the map into a page's own map window, with a procedure to preview, and pan mode's rotation. */ drawMap(g: SVGGElement, geom: MapGeometry, center?: LatLon, preview?: MapPoint[], up?: number): void;
}
/** A page's drawing. The base draws a page with no data: its SVG if it has one, else NO DATA under its title. */
export declare class PageDraw<M extends MfdPage = MfdPage> {
    protected d: MfdDraw;
    readonly model: M;
    /** A page whose own map pans (the flight plan page's): the map window and the layer the pointer goes in. */
    panWindow: {
        geom: MapGeometry;
        layer: SVGGElement;
    } | null;
    protected p: Page;
    protected root: SVGGElement | null;
    protected get s(): import("../../mfd-controller.js").MfdState;
    constructor(d: MfdDraw, model: M, screen: SVGGElement);
    show(on: boolean): void;
    /** The text shown on pages with no data source, or "". */
    frame(): string;
    draw(): void;
}
/** A page with its own map window beside its data. */
export declare class MapPageDraw<M extends MfdPage = MfdPage> extends PageDraw<M> {
    private geom;
    protected g: SVGGElement;
    /** Where the map goes: under the range legend. */ protected before: Element;
    constructor(d: MfdDraw, model: M, screen: SVGGElement, geom: MapGeometry);
    protected drawOwnMap(preview?: MapPoint[]): void;
}
/** A page of its own boxes, with no FG1000 SVG: the AUX pages. */
export declare class PanelDraw<M extends MfdPage = MfdPage> extends PageDraw<M> {
    protected g: SVGGElement;
    constructor(d: MfdDraw, model: M, screen: SVGGElement, after: Element);
}
