/** Full scale (nm either side, at the outer dot) by phase: 0 oceanic, 1 en route, 2 terminal, 3 departure. */
export declare const CDI_SCALE: readonly number[];
/** GPS CDI phases: the table's four, 4 approach (LNAV) and 5 angular (SBAS: LPV, L/VNAV). */
export type CdiPhase = 0 | 1 | 2 | 3 | 4 | 5;
/** The annunciation for each phase, as the HSI shows it (5 shows LPV or L/VNAV from the approach). */
export declare const CDI_PHASE_ANN: readonly ["OCN", "ENR", "TERM", "DPRT", "MAPR", "LPV"];
/** CDI deflection in dots for a cross-track `xtk` (nm): full scale is the outer (second) dot. */
export declare const cdiDots: (xtk: number, fullScale: number) => number;
/** LNAV approach full scale (nm) at the FAF: 2 degrees over the distance from the FAF to the end of final plus 3048 m, at most 0.3 nm. */
export declare const approachWidth: (fafToEndNm: number) => number;
/** Terminal within 30 nm of the departure or destination airport, en route again only beyond 31 nm. */
export declare const terminal: (wasTerminal: boolean, airportNm: number) => boolean;
export interface GpsCdiInput {
    /** The automatic phase. */ phase: CdiPhase;
    /** Cross-track, nm, positive with the course to the right. */ xtk: number;
    /** Ground speed, kt. Treated as 0 when not a number or above 2000 kt. */ gs: number;
    /** Seconds since the last update. */ dt: number;
    /** The System Setup GPS CDI selection (see `SELECTED`); others mean AUTO. */ selected?: number;
    /** Phase 4: along-track nm to the FAF (0 or less once past it). */ fafNm?: number;
    /** Phase 4: full scale at the FAF; default `approachWidth(0)`. */ approachWidth?: number;
    /** Phase 5: the angular full scale, from the approach's SBAS data. */ angularWidth?: number;
}
/**
 * The trainer's GPS CDI full scale, updated each cycle. En route, terminal and angular changes ramp linearly over 1 nm
 * flown (clamped to 350 ft..2 nm, snapping to 1.0 nm within 0.01); oceanic and departure change at once; approach ramps
 * from 1.0 nm to the approach width over the 2 nm before the FAF. A GPS CDI selection caps the scale at once.
 */
export declare class GpsCdi {
    /** nm either side. */ fullScale: number;
    phase: CdiPhase | -1;
    private from;
    private to;
    private fafFrom;
    private fafD0;
    update(i: GpsCdiInput): {
        phase: CdiPhase;
        fullScale: number;
        dots: number;
    };
}
/** The GPS navigation messages, in the trainer's words (annunciations: APR INACTV, RAIM UNAVAIL, STEEP TURN, PROC. TURN). */
export declare const GPS_MESSAGES: {
    readonly aprInactive: "Approach is not active.";
    readonly selectNav: "Select NAV on CDI for approach.";
    readonly selectFreq: "Select appropriate frequency for approach.";
    readonly gpsLost: "Loss of GPS navigation. Abort approach.";
    readonly gpsFail: "Loss of GPS navigation. GPS fail.";
    readonly satellites: "Loss of GPS navigation. Insufficient satellites.";
    readonly positionError: "Loss of GPS navigation. Position error.";
    readonly integrityLost: "GPS integrity lost. Crosscheck with other NAVS.";
    readonly checkSensors: "Check GPS sensors.";
    readonly raimUnavailable: "RAIM is not available from FAF to MAP waypoints.";
    readonly parallel: "Parallel course selected.";
    readonly parallelUnavailable: "Unavailable: Parallel course selected.";
    readonly steepTurn: "Steep turn ahead.";
    readonly trueNorth: "True north approach. Change HDG reference to true.";
    readonly disengage: "Disengage for approach.";
};
