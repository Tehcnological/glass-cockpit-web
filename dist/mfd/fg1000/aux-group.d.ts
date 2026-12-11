import { PanelDraw } from "./page.js";
import { type PanelBox } from "./panel.js";
import { type GpsStatusPage, type SystemSetupPage, type SystemStatusPage, type TripPlanningPage, type UtilityPage } from "../aux-group.js";
import type { MfdPage } from "../page.js";
declare class AuxDraw<M extends MfdPage> extends PanelDraw<M> {
    protected paint(left: PanelBox[], right: PanelBox[]): void;
}
export declare class SystemSetupDraw extends AuxDraw<SystemSetupPage> {
    draw(): void;
}
export declare class UtilityDraw extends AuxDraw<UtilityPage> {
    draw(): void;
}
export declare class TripPlanningDraw extends AuxDraw<TripPlanningPage> {
    draw(): void;
}
export declare class GpsStatusDraw extends AuxDraw<GpsStatusPage> {
    draw(): void;
}
export declare class SystemStatusDraw extends AuxDraw<SystemStatusPage> {
    draw(): void;
}
export {};
