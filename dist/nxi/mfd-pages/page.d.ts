import type { MfdController } from "../../mfd-controller.js";
import type { MfdPage } from "../../mfd/page.js";
export type PageDraw = (c: MfdController, page: MfdPage) => string;
/** The page area. */
export declare const AREA: {
    readonly x: 150;
    readonly y: 55;
    readonly w: 874;
    readonly h: 678;
};
export declare const esc: (s: string) => string;
