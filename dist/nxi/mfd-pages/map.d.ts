import type { MapData, MapGeometry } from "../../map.js";
import { type Pan, type panInfo } from "../../pan.js";
import { type PageDraw } from "./page.js";
import type { MfdController } from "../../mfd-controller.js";
import type { MfdPage } from "../../mfd/page.js";
/** The whole map, right of the engine strip; the range ring is half the distance to the top (Pilot's Guide p.157). */
export declare const MAP_FULL: MapGeometry;
/** The map beside a page's data panel (WPT and NRST pages): the left part of the area. */
/** The map above the VSD: the strip takes the bottom 230 of the page, and the map re-centers in what is left. */
export declare const MAP_VSD: MapGeometry;
/** The map beside a page's data panel (WPT and NRST pages): the left part of the area. */
export declare const MAP_PARTIAL: MapGeometry;
/** The range as the range box shows it. */
export declare function rangeParts(r: number): [string, string];
/**
 * Pan mode on the NXi map (Pilot's Guide p.161): the pointer, an arrow to the upper left with its tip on the point, white
 * with a black outline and the colors swapped for the last tenth of each second; a crosshair on the map's center once
 * the map has moved; and a small readout at the top: distance and bearing from the aircraft (or the measuring start)
 * and the pointer's position.
 */
export declare function nxiPanMarkup(p: Pan, info: ReturnType<typeof panInfo>, m: MapGeometry, moved: boolean, start?: [number, number]): string;
/** The navigation map for a page, full or beside its data: what `base.navMap` asks for, centered where the page says. */
export declare function pageMap(c: MfdController, page: MfdPage, m0: MapGeometry, extra?: Partial<MapData>): string;
/**
 * The VSD's scales (Pilot's Guide p.206): in Track mode the horizontal range is the map's; the altitude span is a third
 * of it in feet (1000 to 15000 ft) with the aircraft in the middle and the bottom no lower than -1000 ft; altitude
 * labels every `step`, at least a fifth of the span; distance labels at each quarter of the range, in feet as the range box.
 */
export declare function vsdScales(range: number, alt: number): {
    span: number;
    step: number;
    bottom: number;
    ticks: string[];
    unit: string;
};
export declare const MAP_PAGES: Record<string, PageDraw>;
