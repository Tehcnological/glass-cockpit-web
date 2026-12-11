import type { LatLon, MapGeometry, MapPoint } from "../../map.js";
import type { MfdController } from "../../mfd-controller.js";
import { type PageDraw } from "./page.js";
/** A map of its own in `m` (a box or window's), centered on `center`, with a procedure to preview. */
export declare function boxMap(c: MfdController, id: string, m0: MapGeometry, center?: LatLon, preview?: MapPoint[], rx?: number): string;
export declare const FPL_MAP: MapGeometry;
export declare const FPL_PAGES: Record<string, PageDraw>;
export declare const FPL_WINDOWS: Record<string, PageDraw>;
