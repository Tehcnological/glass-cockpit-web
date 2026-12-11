import { type MapData, type MapGeometry, type MapPoint } from "../map.js";
import type { Airport } from "../nav.js";
/**
 * A map not north up puts the aircraft (the map's center) 67% of the way down and draws the range at 34% of the height,
 * so the scale changes with the orientation.
 */
export declare function oriented(m: MapGeometry, s: Pick<MapData, "orientation">): MapGeometry;
/**
 * Heading or track up (Pilot's Guide p.157): a compass arc 120 degrees wide over the aircraft at the range, ticks inward
 * every 10 degrees (longer every 30), the end ticks outward, three-digit bearings every 30 inside the arc, a lubber at
 * the top and the selected heading's bug. `up` is the magnetic bearing straight up; `bug` the selected heading. A bearing
 * label that would run into `avoid` (the range box, [left, top, right, bottom]) is left off.
 */
export declare function compassArc(m: MapGeometry, up: number, bug?: number, avoid?: number[]): string;
/** An airport's longest runway's heading, degrees magnetic, from its number; undefined with no runways. */
export declare function runwayHeading(a: Pick<Airport, "runways"> | undefined): number | undefined;
/** One map symbol by point type, centered on (x, y); an airport with `rwy` (screen degrees) carries its runway line, in 22.5 degree steps. */
export declare function symbol(p: MapPoint, x: number, y: number, rwy?: number): string;
/** The map's markup in screen coordinates: clip it to `m` yourself (the caller owns the window). */
export declare function drawNxiMap(s: MapData, m: MapGeometry, declutter?: number): string;
/**
 * The map's corner indicators: the orientation box at the top left with the north arrow (mini compass) under it, and a
 * range ring (north up) or compass arc at the range, its range box on it up and to the left. `label` is the range as
 * shown, e.g. ["10", "NM"]; `headingBug`, magnetic, puts the selected heading's bug on the compass arc.
 */
export declare function mapIndicators(s: MapData & {
    headingBug?: number;
}, m: MapGeometry, label: [string, string], ring?: boolean): string;
