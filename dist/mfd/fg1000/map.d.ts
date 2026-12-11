import { PageDraw } from "./page.js";
import type { NavigationMapPage, TrafficPage } from "../map.js";
export declare class NavigationMapDraw extends PageDraw<NavigationMapPage> {
    frame(): string;
}
export declare class TrafficDraw extends PageDraw<TrafficPage> {
    draw(): void;
}
