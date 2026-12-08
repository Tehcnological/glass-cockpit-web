import { PageDraw, PanelDraw, type MfdDraw } from "./page.js";
import type { NearestAirportsPage, NearestFrequenciesPage, NearestNavPage, NearestUserPage } from "../nrst.js";
export declare class NearestAirportsDraw extends PageDraw<NearestAirportsPage> {
    private apts;
    private freqs;
    private apprs;
    draw(): void;
}
export declare class NearestNavDraw extends PageDraw<NearestNavPage> {
    private list;
    draw(): void;
}
export declare class NearestFrequenciesDraw extends PageDraw<NearestFrequenciesPage> {
    private wx;
    draw(): void;
}
export declare class NearestUserDraw extends PanelDraw<NearestUserPage> {
    private drawn;
    constructor(d: MfdDraw, model: NearestUserPage, screen: SVGGElement, after: Element);
    draw(): void;
}
