import { type MapData, type MapGeometry, type MapPoint } from "../map.js";
/** One map symbol by point type, centered on (x, y). */
export declare function symbol(p: MapPoint, x: number, y: number): string;
/** The map's markup in screen coordinates: clip it to `m` yourself (the caller owns the window). */
export declare function drawNxiMap(s: MapData, m: MapGeometry, declutter?: number): string;
/**
 * The map's corner indicators: the orientation box at the top left with the north arrow under it, and a range ring
 * through the aircraft's range with its range box. `label` is the range as shown, e.g. ["10", "NM"].
 */
export declare function mapIndicators(s: MapData, m: MapGeometry, label: [string, string], ring?: boolean): string;
