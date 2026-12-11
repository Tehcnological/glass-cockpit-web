import type { MapData, MapGeometry } from "../../map.js";
import { type PageDraw } from "./page.js";
import type { MfdController } from "../../mfd-controller.js";
import type { MfdPage } from "../../mfd/page.js";
/** The whole map, right of the engine strip; the range ring is half the distance to the top (Pilot's Guide p.157). */
export declare const MAP_FULL: MapGeometry;
/** The map beside a page's data panel (WPT and NRST pages): the left part of the area. */
export declare const MAP_PARTIAL: MapGeometry;
/** The range as the range box shows it. */
export declare function rangeParts(r: number): [string, string];
/** The navigation map for a page, full or beside its data: what `base.navMap` asks for, centered where the page says. */
export declare function pageMap(c: MfdController, page: MfdPage, m: MapGeometry, extra?: Partial<MapData>): string;
export declare const MAP_PAGES: Record<string, PageDraw>;
