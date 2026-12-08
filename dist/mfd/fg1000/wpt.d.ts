import { type MapGeometry } from "../../map.js";
import { MapPageDraw, PanelDraw, type MfdDraw } from "./page.js";
import { type AirportInfoPage, type NavInfoPage, type UserWptPage } from "../wpt.js";
export declare const INFO_MAP: MapGeometry;
export declare class NavInfoDraw extends MapPageDraw<NavInfoPage> {
    constructor(d: MfdDraw, model: NavInfoPage, screen: SVGGElement);
    draw(): void;
}
export declare class AirportInfoDraw extends MapPageDraw<AirportInfoPage> {
    private freqs;
    /** FG1000's boxes, and the approach window drawn in their place. */ private info;
    private panel;
    constructor(d: MfdDraw, model: AirportInfoPage, screen: SVGGElement);
    draw(): void;
}
export declare class UserWptDraw extends PanelDraw<UserWptPage> {
    private panel;
    private mapG;
    private drawn;
    constructor(d: MfdDraw, model: UserWptPage, screen: SVGGElement, after: Element);
    draw(): void;
}
