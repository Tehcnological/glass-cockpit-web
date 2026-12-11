import { PageDraw, type MfdDraw } from "./page.js";
import type { ChecklistPage } from "../lst.js";
export declare class ChecklistDraw extends PageDraw<ChecklistPage> {
    private thumbTravel;
    constructor(d: MfdDraw, model: ChecklistPage, screen: SVGGElement);
    draw(): void;
}
