// The classic G1000 PFD's softkeys and windows, as FG1000 and the v13 trainer have them: PFDInstruments.topMenu,
// insetMenu, PFDMenu, windMenu, transponderMenu and codeMenu (FG1000 Nasal/MFDPages/PFDInstruments/PFDInstruments.nas,
// Copyright 2018 Stuart Buchanan), ported to TypeScript under GPL-2.0-or-later. FG1000 leaves SYN VIS, HSI FRMT,
// ALT UNIT, OBS, TMR/REF and ALERTS as TODO; they follow the real unit here.
import { alertsKey } from "../alerts.js";
import { engineBack, engineKeys } from "../eis.js";
import { DCLTR } from "../map.js";
import { resumePatch } from "../nav.js";
import { nextBrg } from "../radio.js";
import { BLANK as blank, dimKey, key as k } from "../ui-model.js";
// The last softkey. shortcut: the trainer flashes ADVISORY; it is lit steadily here, flash once there is a blink timer.
function alerts(c) {
    const u = c.ui;
    const a = alertsKey(c.alertList(), u.alertsSeen);
    return k(a.label, () => c.openWindow("ALERTS"), u.window === "ALERTS" || a.unread);
}
const back = (c, to) => k("BACK", () => c.go(to));
const toggle = (set, name) => k(name, () => (set[name] = !set[name]), set[name]);
function engine(c) {
    const m = c.ui.menu;
    return [...engineKeys(m, (to) => () => c.go(to), c.engine), back(c, engineBack(m)), alerts(c)]; // reached only from ENGINE
}
export const CLASSIC = {
    windows: ["TMR/REF", "NRST", "ALERTS", "DME", "SETUP", "MENU", "DTO", "PROC", "TOOL"],
    menus: {
        top(c) {
            const s = c.state;
            const u = c.ui;
            const cdi = ["GPS", "NAV1", "NAV2"];
            // Pilot's Guide: in an unusual attitude the removed items' softkeys are disabled. The top level shows, dimmed where
            // they are; the submenu comes back as the attitude recovers.
            const off = (key) => (c.ua ? dimKey(key.label) : key);
            // v13 trainer: OBS is dim with no flight plan (FG1000 always offers it); while on, it stays so it can be turned off.
            // Pilot's Guide (FG1000 has no SUSP): suspended at the missed approach point or a hold the key reads SUSP, lit, and
            // sequences onto the missed approach from the MAP, or the leg after the hold (`resumePatch`).
            return [
                s.reversionary ? k("ENGINE", () => c.go("engine")) : blank,
                off(k("INSET", () => { u.inset = true; c.go("inset"); })), blank, off(k("PFD", () => c.go("pfd"))),
                s.susp ? k("SUSP", () => { const p = resumePatch(s); if (p)
                    c.change(p); }, true)
                    : s.route.length || s.obs ? k("OBS", () => c.change({ obs: !s.obs }), s.obs) : dimKey("OBS"),
                // PFDInstrumentsController.incrCDISource: GPS, NAV1, NAV2.
                k("CDI", () => c.change({ cdiSource: cdi[(cdi.indexOf(s.cdiSource) + 1) % 3] })),
                k("DME", () => c.openWindow("DME"), u.window === "DME"), off(k("XPDR", () => c.go("xpdr"))), off(k("IDENT", () => c.ident())),
                off(k("TMR/REF", () => c.openWindow("TMR/REF"), u.window === "TMR/REF")),
                off(k("NRST", () => c.openWindow("NRST"), u.window === "NRST")), alerts(c),
            ];
        },
        inset(c) {
            const u = c.ui;
            // v13 trainer layout (FG1000: OFF, DCLTR, -, TRAFFIC, TOPO, TERRAIN). Keys for data GCW has no source for are dim;
            // DCLTR stays working although the trainer dims it.
            return [
                k("OFF", () => { u.inset = false; c.go("top"); }), k(DCLTR[u.dcltr], () => (u.dcltr = (u.dcltr + 1) % 4)), dimKey("WX LGND"),
                toggle(u.layers, "TRAFFIC"), dimKey("TOPO"), dimKey("TERRAIN"), blank, dimKey("PRECIP"), blank, dimKey("METAR"), back(c, "top"), alerts(c),
            ];
        },
        pfd(c) {
            const s = c.state;
            const u = c.ui;
            return [
                k("SYN VIS", () => c.go("synvis")), k("DFLTS", () => c.defaults()), k("WIND", () => c.go("wind")),
                k("DME", () => (u.dme = !u.dme), u.dme), // v13 trainer: the DME window (FG1000 has the artwork, no key)
                k("BRG1", () => c.change({ brg1: nextBrg(1, s.brg1) }), s.brg1 !== "OFF"), k("HSI FRMT", () => c.go("hsi")),
                k("BRG2", () => c.change({ brg2: nextBrg(2, s.brg2) }), s.brg2 !== "OFF"), blank, k("ALT UNIT", () => c.go("altunit")),
                k("STD BARO", () => c.change({ baro: 29.92 })), back(c, "top"), alerts(c),
            ];
        },
        wind(c) {
            const u = c.ui;
            const opt = (label, n) => k(label, () => (u.wind = n), u.wind === n);
            return [blank, blank, opt("OPTN1", 1), opt("OPTN2", 2), opt("OPTN3", 3), opt("OFF", 0), blank, blank, blank, blank, back(c, "pfd"), alerts(c)];
        },
        // shortcut: no terrain data, so these switch only the setting (onInput reports the key); draw synthetic vision once there is a terrain source.
        synvis: (c) => [toggle(c.ui.synvis, "PATHWAY"), toggle(c.ui.synvis, "SYN TERR"), toggle(c.ui.synvis, "HRZN HDG"), toggle(c.ui.synvis, "APTSIGNS"),
            blank, blank, blank, blank, blank, blank, back(c, "pfd"), alerts(c)],
        // shortcut: only the 360° HSI is drawn; ARC HSI needs its own artwork.
        hsi: (c) => [blank, blank, blank, blank, blank, k("360 HSI", undefined, true), blank, blank, blank, blank, back(c, "pfd"), alerts(c)],
        altunit(c) {
            const u = c.ui;
            return [blank, blank, blank, blank, blank, k("METERS", () => (u.meters = !u.meters), u.meters), blank,
                k("IN", () => (u.hpa = false), !u.hpa), k("HPA", () => (u.hpa = true), u.hpa), blank, back(c, "pfd"), alerts(c)];
        },
        xpdr(c) {
            const mode = (m) => k(m, () => c.xpdrSet({ mode: m }), c.state.xpdr.mode === m);
            return [blank, blank, mode("STBY"), mode("ON"), mode("ALT"), mode("GND"), k("VFR", () => c.xpdrVfr()), k("CODE", () => c.xpdrCode()),
                k("IDENT", () => c.ident()), blank, back(c, "top"), alerts(c)];
        },
        code: (c) => [...[0, 1, 2, 3, 4, 5, 6, 7].map((d) => k(String(d), () => c.xpdrDigit(String(d)))),
            k("IDENT", () => c.ident()), k("BKSP", () => c.xpdrDigit("BKSP")), k("BACK", () => c.xpdrCancel()), alerts(c)],
        engine, lean: engine, system: engine, galrem: engine,
    },
};
