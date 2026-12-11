import type { MfdController, MfdProfile } from "../mfd-controller.js";
/** The page titles as the NXi shows them, "Group – Page" with an en dash; the NRST group's keep a hyphen. */
export declare const NXI_TITLES: Record<string, string>;
/** Page names to show in the page group window. */
export declare const NXI_PAGE_NAMES: Record<string, string>;
/** Optional equipment a 172S lacks: listed subdued in the page group window. */
export declare const NXI_OPTIONAL: Set<string>;
export declare function fplView(c: MfdController): {
    wide: boolean;
    cum: boolean;
    menu: boolean;
};
export declare const NXI_MFD: MfdProfile;
