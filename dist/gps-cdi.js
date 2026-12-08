// GPS CDI scaling and the GPS navigation messages, as the G1000 trainer does them. Not a port: FG1000 has no GPS CDI
// scaling (its host supplies the deflection), so this is our own code written to the trainer's behavior.
/** Full scale (nm either side, at the outer dot) by phase: 0 oceanic, 1 en route, 2 terminal, 3 departure. */
export const CDI_SCALE = [4, 2, 1, 0.3];
/** The annunciation for each phase, as the HSI shows it (5 shows LPV or L/VNAV from the approach). */
export const CDI_PHASE_ANN = ["OCN", "ENR", "TERM", "DPRT", "MAPR", "LPV"];
/** A System Setup GPS CDI selection's maximum full scale: 0 AUTO, 1 2.0 nm, 2 1.0 nm, 3 0.3 nm, 5 0.3 nm; 4 is not one. */
const SELECTED = [4, 2, 1, 0.3, undefined, 0.3];
const NM = 1852; // m
const MIN_SCALE = 350 / (NM / 0.3048); // 350 ft in nm
const RAMP_MAX = 2;
/** CDI deflection in dots for a cross-track `xtk` (nm): full scale is the outer (second) dot. */
export const cdiDots = (xtk, fullScale) => (xtk / fullScale) * 2;
/** LNAV approach full scale (nm) at the FAF: 2 degrees over the distance from the FAF to the end of final plus 3048 m, at most 0.3 nm. */
export const approachWidth = (fafToEndNm) => Math.min(0.3, (Math.tan((2 * Math.PI) / 180) * (fafToEndNm * NM + 3048)) / NM);
/** Terminal within 30 nm of the departure or destination airport, en route again only beyond 31 nm. */
export const terminal = (wasTerminal, airportNm) => airportNm <= 30 || (wasTerminal && airportNm <= 31);
/**
 * The trainer's GPS CDI full scale, updated each cycle. En route, terminal and angular changes ramp linearly over 1 nm
 * flown (clamped to 350 ft..2 nm, snapping to 1.0 nm within 0.01); oceanic and departure change at once; approach ramps
 * from 1.0 nm to the approach width over the 2 nm before the FAF. A GPS CDI selection caps the scale at once.
 */
export class GpsCdi {
    /** nm either side. */ fullScale = 2;
    phase = -1;
    from = 0;
    to = 0;
    fafFrom = 0;
    fafD0 = 0;
    update(i) {
        const sel = i.selected !== undefined && SELECTED[i.selected] !== undefined ? i.selected : 0;
        const cap = SELECTED[sel];
        const phase = Math.max(i.phase, sel); // the tighter of the automatic phase and the selection
        const target = phase === 5 ? (i.angularWidth ?? 0.3) : phase < 4 ? CDI_SCALE[phase] : 0;
        const fafNm = i.fafNm ?? 0;
        if (phase !== this.phase) {
            // Any phase change restarts the scaling from where it is.
            this.phase = phase;
            [this.from, this.to] = [this.fullScale, target];
            [this.fafFrom, this.fafD0] = fafNm > 2 ? [1, 2] : [this.fullScale, fafNm];
            if (phase === 0 || phase === 3)
                this.fullScale = target;
        }
        if (phase === 1 || phase === 2 || phase === 5) {
            if (phase === 5 && target !== this.to)
                [this.from, this.to] = [this.fullScale, target];
            const gs = Number.isFinite(i.gs) && i.gs <= 2000 ? Math.max(0, i.gs) : 0;
            let fs = this.fullScale + (this.to - this.from) * ((gs * i.dt) / 3600);
            fs = this.to < this.from ? Math.max(fs, this.to) : Math.min(fs, this.to);
            fs = Math.min(RAMP_MAX, Math.max(MIN_SCALE, fs));
            this.fullScale = this.to === 1 && Math.abs(fs - 1) < 0.01 ? 1 : fs; // only on the way to 1.0, or it would never leave
        }
        else if (phase === 4) {
            const width = i.approachWidth ?? approachWidth(0);
            if (fafNm > 2)
                [this.fullScale, this.fafFrom, this.fafD0] = [1, 1, 2];
            else if (fafNm * NM < 25 || this.fafD0 <= 0)
                this.fullScale = width;
            else
                this.fullScale = width + ((this.fafFrom - width) * fafNm) / this.fafD0;
        }
        this.fullScale = Math.min(this.fullScale, cap);
        return { phase, fullScale: this.fullScale, dots: cdiDots(i.xtk, this.fullScale) };
    }
}
/** The GPS navigation messages, in the trainer's words (annunciations: APR INACTV, RAIM UNAVAIL, STEEP TURN, PROC. TURN). */
export const GPS_MESSAGES = {
    aprInactive: "Approach is not active.",
    selectNav: "Select NAV on CDI for approach.",
    selectFreq: "Select appropriate frequency for approach.",
    gpsLost: "Loss of GPS navigation. Abort approach.",
    gpsFail: "Loss of GPS navigation. GPS fail.",
    satellites: "Loss of GPS navigation. Insufficient satellites.",
    positionError: "Loss of GPS navigation. Position error.",
    integrityLost: "GPS integrity lost. Crosscheck with other NAVS.",
    checkSensors: "Check GPS sensors.",
    raimUnavailable: "RAIM is not available from FAF to MAP waypoints.",
    parallel: "Parallel course selected.",
    parallelUnavailable: "Unavailable: Parallel course selected.",
    steepTurn: "Steep turn ahead.",
    trueNorth: "True north approach. Change HDG reference to true.",
    disengage: "Disengage for approach.",
};
