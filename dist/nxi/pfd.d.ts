import { type Input } from "../bezel.js";
import { type PfdState } from "../pfd-controller.js";
import { type PfdOptions } from "../glass-pfd.js";
import { type PfdDraw } from "./pfd-draw.js";
/** The guide's 45 s softkey timeout: the level goes back to its parent. */
export declare const SOFTKEY_TIMEOUT_S = 45;
export declare class NxiPfd {
    private options;
    readonly svg: SVGSVGElement;
    private c;
    private layer;
    private tag;
    private shown;
    private clock;
    private idle;
    private unbezel;
    constructor(container: HTMLElement, options?: PfdOptions);
    /** True while the AHRS aligns at power-up (see GlassPfd.aligning). */
    get aligning(): boolean;
    /** Merge new values into the state and redraw. */
    set(patch: Partial<PfdState>): void;
    destroy(): void;
    input(i: Input): void;
    private scope;
    private draw;
    /** The draw state, from the controller's state and views. */
    view(): PfdDraw;
    private map;
    private fplPopup;
    private windowPopup;
}
