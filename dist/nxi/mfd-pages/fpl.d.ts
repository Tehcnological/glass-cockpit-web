import type { LatLon, MapGeometry, MapPoint } from "../../map.js";
import type { MfdController } from "../../mfd-controller.js";
import type { Setup } from "../../aux-pages.js";
import { type PageDraw } from "./page.js";
/** A map of its own in `m` (a box or window's), centered on `center`, with a procedure to preview. */
export declare function boxMap(c: MfdController, id: string, m0: MapGeometry, center?: LatLon, preview?: MapPoint[], rx?: number): string;
export declare const FPL_MAP: MapGeometry;
/** Wide view Fuel REM (Figure 5-48): fuel left at the waypoint in whole gallons and the endurance then (h+mm); `sec` from the aircraft,
 * null under 30 kt (the fuel now, no endurance). No endurance with no fuel left, at 10 hours or more, or with no flow. */
export declare function fuelCell(fuel: number, ff: number, sec: number | null): string;
/** Wide view ETE: mm:ss under an hour, hh:mm from one; null (under 30 kt) or past 99 hours, blank. */
export declare function eteCell(sec: number | null): string;
/** Wide view ETA by System Setup's time format: "2:43pm", "14:43LCL" or "14:43UTC"; null (under 30 kt), blank. */
export declare function etaCell(ms: number | null, s: Pick<Setup, "timeFormat" | "offset">): string;
export declare const FPL_PAGES: Record<string, PageDraw>;
export declare const FPL_WINDOWS: Record<string, PageDraw>;
