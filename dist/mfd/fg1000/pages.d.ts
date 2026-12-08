import type { MfdPage } from "../page.js";
import { PageDraw, type MfdDraw } from "./page.js";
/** Draws every page and window of `d.c`, by model. Their SVGs (src/svg/mfd-pages.ts) must be in `screen`; they are
 * measured here, so it must be visible. */
export declare function makePages(d: MfdDraw, screen: SVGGElement): Map<MfdPage, PageDraw>;
