// What every NXi MFD page drawing is: markup for the page area right of the engine strip (x 150 to 1024, y 55 to 733)
// from the controller and the page's model. DOM-free.
import type { MfdController } from "../../mfd-controller.js";
import type { MfdPage } from "../../mfd/page.js";

export type PageDraw = (c: MfdController, page: MfdPage) => string;
/** The page area. */
export const AREA = { x: 150, y: 55, w: 874, h: 678 } as const;
export const esc = (s: string) => String(s).replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
