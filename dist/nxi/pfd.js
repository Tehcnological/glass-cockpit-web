// The G1000 NXi PFD: the PFD's behavior (PfdController) with the NXi softkeys (profile.ts) and drawing (pfd-draw.ts), from
// the G1000 NXi Pilot's Guide (190-03296-00). Same options, inputs and state as GlassPfd, so a host can swap one for the
// other. The whole screen is redrawn as markup on every change.
import { buildDisplay } from "../display.js";
import { bezelInput } from "../bezel.js";
import { PfdController } from "../pfd-controller.js";
import { SPEEDS_172S } from "../glass-pfd.js";
import { cdiLabel, dmeText } from "../radio.js";
import { unusualAttitude } from "../unusual-attitude.js";
import { firstRow } from "../ui-model.js";
import { latLon } from "../nav.js";
import { rangeLabel, stepRange } from "../map.js";
import { panMarkup } from "../pan.js";
import { drawPfd } from "./pfd-draw.js";
import { drawNxiMap, mapIndicators } from "./map-draw.js";
import { eisStrip, engineDraw } from "./mfd-draw.js";
import { NXI, PARENTS, nxiUi } from "./profile.js";
import { DEFS, SCREEN_STYLE, syncFlash, FLASH, CYAN, GREEN, YELLOW, MAG, LGRAY, NEAR_WHITE, DIS_GRAY, t, valUnit, hiText, button, popDivider, scrollBar, mapAirport, deg3, } from "./kit.js";
let units = 0;
const VSPEED_TAGS = [["Vr", "R"], ["Vx", "X"], ["Vglide", "G"], ["Vy", "Y"]];
const AFCS_INK = { white: NEAR_WHITE, green: GREEN, yellow: YELLOW, red: "#ff0000" };
/** The guide's 45 s softkey timeout: the level goes back to its parent. */
export const SOFTKEY_TIMEOUT_S = 45;
// Popup slot, lower right: x 709 to 1019, title rule at 516.
const X = 709, L = X + 8, R = X + 302;
/** "3500FT" as value and unit. */
const refParts = (s) => { const m = s.match(/^(.*?)([A-Za-z]+)$/); return m ? [m[1], m[2]] : [s, ""]; };
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const hms = (sec, pad = false) => {
    const v = Math.max(0, Math.round(sec)), h = Math.floor(v / 3600), p2 = (n) => String(n).padStart(2, "0");
    return `${pad ? p2(h) : h}:${p2(Math.floor(v / 60) % 60)}:${p2(v % 60)}`;
};
export class NxiPfd {
    options;
    svg;
    c;
    layer;
    tag;
    shown = "";
    clock;
    idle;
    unbezel = () => { };
    constructor(container, options = {}) {
        this.options = options;
        const { svg, screen } = buildDisplay(container, [], "Primary flight display", options);
        this.svg = svg;
        this.tag = `nxi-p${++units}-`;
        // Plain text is white and the "dg" digits semi-bold, as the art expects.
        screen.classList.add("nxi-screen");
        screen.insertAdjacentHTML("beforeend", `${SCREEN_STYLE}<defs>${this.scope(DEFS)}</defs><g></g>`);
        this.layer = screen.lastElementChild;
        this.c = new PfdController({
            draw: () => this.draw(), onChange: (p) => this.options.onChange?.(p), onInput: (i) => this.options.onInput?.(i),
            startup: options.startup, inset: { w: 236, h: 195, px: 97.5, bar: 32 },
        }, NXI);
        this.clock = setInterval(() => this.c.tick() || this.draw(), 1000);
        if (options.bezel)
            this.unbezel = bezelInput(svg, (i) => this.input(i), options.afcsKeys ?? false);
        this.draw();
    }
    /** True while the AHRS aligns at power-up (see GlassPfd.aligning). */
    get aligning() {
        return this.c.aligning;
    }
    /** Merge new values into the state and redraw. */
    set(patch) {
        this.c.set(patch);
    }
    destroy() {
        clearInterval(this.clock);
        clearTimeout(this.idle);
        this.c.destroy();
        this.unbezel();
    }
    input(i) {
        this.c.input(i);
        // The controller ranges the inset map only; the HSI map takes RANGE the same way here.
        if (i.control === "RANGE" && nxiUi(this.c).layout === "hsi" && !this.c.ua) {
            this.c.ui.insetRange = stepRange(this.c.ui.insetRange, i.value);
            this.draw();
        }
        // Softkeys go back a level after 45 s with no input (PDF 40); the transponder levels go to the top (PDF 143).
        clearTimeout(this.idle);
        this.idle = setTimeout(() => {
            const m = this.c.ui.menu;
            if (m in PARENTS)
                this.c.go(m === "xpdr" || m === "code" ? "top" : PARENTS[m]), this.draw();
        }, SOFTKEY_TIMEOUT_S * 1000);
    }
    // Ids the art references, made unique to this unit so two displays on a page do not share them.
    scope(markup) {
        return markup.replace(/(url\(#|id=")nxi-/g, `$1${this.tag}`);
    }
    draw() {
        const markup = this.scope(drawPfd(this.view()));
        if (markup === this.shown)
            return;
        this.shown = markup;
        this.layer.innerHTML = markup;
        syncFlash(this.layer);
    }
    /** The draw state, from the controller's state and views. */
    view() {
        const c = this.c, s = c.state, u = c.ui, n = nxiUi(c), o = this.options;
        const failed = c.failed();
        const sr = o.speedRanges ?? SPEEDS_172S;
        const afcs = s.afcs;
        const vsRef = afcs?.verticalActive.text === "VS" ? Number(afcs.verticalReference.text.replace(/[^\d-]/g, "")) || null : null;
        const minFill = s.minimums === null ? CYAN : s.alt <= s.minimums ? YELLOW : s.alt - s.minimums <= 100 ? "#ffffff" : CYAN;
        const brg = (src) => {
            if (src === "OFF")
                return null;
            const p = s.bearings[src];
            // A selected source with nothing to point at keeps its label with dashes and no needle.
            return p ? { src, ident: esc(p.id), brg: p.bearing, dis: p.distance?.toFixed(1) } : { src, ident: "----", brg: null, dis: src === "ADF" ? undefined : "--.-" };
        };
        const radios = s.radios;
        const x = c.xpdrView();
        const leg = s.leg;
        const field = (f) => esc(f?.text ?? "");
        const ua = unusualAttitude(s.pitch, s.roll);
        const draw = {
            pitch: s.pitch, roll: s.roll, slip: s.slip * 12,
            fd: s.fd && !ua ? { pitch: s.fd.pitch - s.pitch, roll: s.fd.roll - s.roll } : null,
            ias: s.ias, iasTrend: s.iasTrend, refIas: afcs?.airspeedRef ?? null, maxspd: !!afcs?.maxspd, tas: s.tas,
            vspeeds: VSPEED_TAGS.filter(([v]) => s.vspeedsOn[v] && o.vspeeds?.[v] !== undefined).map(([v, tag]) => [tag, o.vspeeds[v]]).sort((a, b) => a[1] - b[1]),
            bands: [[20, sr.vso, "#ff0000"], [sr.vso, sr.vfe, "#ffffff"], [sr.vs1, sr.vfe, "#008000", true], [sr.vfe, sr.vno, "#008000"], [sr.vno, sr.vne, YELLOW], [sr.vne, 400, "url(#nxi-barber)"]],
            alt: s.alt, altTrend: s.altTrend, ua, selAlt: s.selectedAlt === null || ua ? null : Math.round(s.selectedAlt),
            baro: ua ? null : u.hpa ? String(Math.round(s.baro * 33.8639)) : s.baro.toFixed(2), baroUnit: u.hpa ? "HPA" : "IN",
            mins: s.minimums === null ? null : { src: "BARO", alt: s.minimums, fill: minFill },
            vdev: s.gs === null || ua ? null : { letter: "G", ink: GREEN, dev: s.gs * 2 },
            marker: s.marker || null,
            vs: s.vsi, selVs: vsRef,
            // HSI Track (Layout): the rose follows GPS track in place of heading (PDF 158). With no track, the bug sits under the lubber line.
            hdg: n.hsiTrack && s.track !== undefined ? s.track : s.heading, selHdg: s.headingBug, trk: s.track ?? s.heading, turn: s.turnRate * 6,
            cdi: {
                src: s.cdiSource === "OFF" ? "" : cdiLabel(s.cdiSource, radios), mode: s.cdiSource === "GPS" ? (s.obs ? "OBS" : s.gpsMode) : "",
                crs: s.course, dev: s.cdiValid ? (32 * Math.max(-2.4, Math.min(2.4, s.cdiDots))) : 0, toFrom: s.cdiValid ? (s.from ? "FROM" : "TO") : null,
                flag: s.susp ? "SUSP" : s.cdiValid ? undefined : "NO DATA", crsLabel: s.cdiSource === "GPS" ? "DTK" : "CRS",
            },
            brg1: brg(s.brg1), brg2: brg(s.brg2),
            nav: { failed: [!!failed.nav1, !!failed.nav2],
                stby: [radios.nav1.standby.toFixed(2), radios.nav2.standby.toFixed(2)], act: [radios.nav1.active.toFixed(2), radios.nav2.active.toFixed(2)],
                ident: [esc(radios.nav1.id), esc(radios.nav2.id)], cdi: s.cdiSource === "NAV1" ? 1 : s.cdiSource === "NAV2" ? 2 : 0, tune: u.sel.nav,
            },
            com: { failed: [!!failed.com1, !!failed.com2], act: [radios.com1.active.toFixed(3), radios.com2.active.toFixed(3)], stby: [radios.com1.standby.toFixed(3), radios.com2.standby.toFixed(3)], tune: u.sel.com },
            status: {
                dtk: leg ? deg3(leg.brg) : "___°", dis: leg ? `${leg.dis.toFixed(1)}NM` : "__._NM", brg: leg ? deg3(leg.brg) : "___°", gs: s.groundspeed === undefined ? "___KT" : `${Math.round(s.groundspeed)}KT`, ...(s.track === undefined ? { trk: "___°" } : {}),
                lat: ua ? "" : field(afcs?.lateralActive), latArm: ua ? "" : field(afcs?.lateralArmed), ap: field(afcs?.status),
                vert: ua ? "" : field(afcs?.verticalActive), vertArm: ua ? "" : field(afcs?.verticalArmed),
                // The AFCS's own reference (ALT's held altitude, FLC's speed); VS mode's comes from the selected-VS bug.
                ...(afcs?.verticalReference.text && vsRef === null && !ua ? { vertRef: refParts(esc(afcs.verticalReference.text)) } : {}),
                // The shared AFCS's colors and flashes: a disconnect's AP yellow or red, an armed mode white, a mode change flashing.
                flash: afcs ? { lat: afcs.lateralActive.flash, latArm: afcs.lateralArmed.flash, ap: afcs.status.flash, vert: afcs.verticalActive.flash, vertArm: afcs.verticalArmed.flash } : undefined,
                inks: afcs ? { lat: AFCS_INK[afcs.lateralActive.color], latArm: AFCS_INK[afcs.lateralArmed.color], ap: AFCS_INK[afcs.status.color],
                    vert: AFCS_INK[afcs.verticalActive.color], vertArm: AFCS_INK[afcs.verticalArmed.color] } : undefined,
            },
            oat: Math.round(s.oat),
            xpdr: { code: x.code, mode: x.mode, fill: x.white ? "#ffffff" : GREEN, entry: u.xpdrEdit },
            tmr: hms(c.timerValue()), lcl: hms(c.clock() % 86400, true),
            softkeys: c.softkeys().map((k) => {
                const key = k;
                return { label: esc(key.label), value: key.value, state: key.dim ? "disabled" : key.lit && !key.pill ? "lit" : undefined, pill: key.pill ? (key.lit ? (key.dim ? "dim" : "on") : "off") : undefined };
            }),
            att: failed.attitude ? (c.aligning ? "align" : "fail") : null,
            fail: { ias: failed.airspeed, alt: failed.altitude, vsi: failed.vsi, hdg: failed.heading },
            dme: u.dme ? { src: u.dmeSource, freq: radios[u.dmeSource === "NAV1" ? "nav1" : "nav2"].active.toFixed(2), dis: dmeText(s.bearings[u.dmeSource]).replace("NM", "") } : null,
            // Option 1 (PDF 91): the arrow points where the wind blows, relative to the nose.
            wind: u.wind && s.wind && !ua ? windDraw(u.wind, s.wind, s.heading + s.magVar) : null,
            meters: u.meters && !ua ? { alt: Math.round(s.alt * 0.3048), sel: s.selectedAlt === null ? null : Math.round(s.selectedAlt * 0.3048) } : null,
            popups: [],
        };
        const v = c.insetView();
        // Reversionary mode (PDF 29, 119): the engine strip down the left, OAT right of it, the inset map lower right.
        const rev = s.reversionary;
        if (rev) {
            draw.oatX = 150;
            draw.extra = eisStrip(engineDraw(s.engine), "normal");
        }
        const slot = rev ? { x: 720, y: 488, w: 300, h: 190 } : { x: 2, y: 482, w: 236, h: 195 };
        if (n.layout === "inset" && v.on) {
            // Pan mode (joystick push): the map moves under the pointer, with its info bar (as the classic inset).
            const geo = { ...slot, cx: slot.x + slot.w / 2, cy: slot.y + slot.h / 2, px: slot.h / 2 };
            draw.inset = { ...slot, body: this.map(s, v.range, v.dcltr, geo, "NORTH UP", v.pan?.center) + (v.pan && v.info ? panMarkup(v.pan, v.info, geo, 12) : "") };
        }
        if (n.layout === "hsi" && !ua)
            draw.hsiMap = { body: this.map({ ...s, heading: draw.hdg }, v.range, v.dcltr, { x: 286, y: 460, w: 350, h: 350, cx: 461, cy: 637, px: 175 }, "HDG UP"), range: rangeParts(v.range) };
        const w = c.windowView(), f = c.fplView();
        const popup = w ? this.windowPopup(w) : f ? this.fplPopup(f) : null;
        if (popup)
            draw.popups.push(popup);
        if (s.wind === null && u.wind && !ua)
            draw.extra = (draw.extra ?? "") + t(287.5, 480, "NO WIND DATA", 14, "#ffffff", "middle");
        if (afcs?.alert.text)
            draw.top = `<rect x="155" y="58" width="85" height="20" rx="3" fill="#000000" stroke="#ffffff"/>` + t(197.5, 74, esc(afcs.alert.text), 16, AFCS_INK[afcs.alert.color], "middle", afcs.alert.flash ? FLASH : "");
        return draw;
    }
    map(s, range, dcltr, m, orientation = "NORTH UP", center) {
        const md = { ...s, range, orientation, center };
        return drawNxiMap(md, m, dcltr) + (orientation === "NORTH UP" ? mapIndicators(md, m, rangeParts(range), false) : "");
    }
    fplPopup(f) {
        const top = firstRow(f.active, f.rows.length, 5);
        const body = t(X + 155, 540, esc(f.name), 18, CYAN, "middle") + popDivider(X + 4, R - 4, 551) +
            t(905, 570, "DTK", 14, NEAR_WHITE, "end") + t(995, 570, "DIS", 14, NEAR_WHITE, "end") +
            f.rows.slice(top, top + 5).map((r, i) => {
                const y = 596 + i * 24, act = top + i === f.active, ink = act ? MAG : CYAN, flown = top + i < f.active;
                return t(L + 22, y, esc(r.ID), 18, ink) + t(905, y, r.DTK || "", 18, act ? MAG : flown ? LGRAY : NEAR_WHITE, "end") +
                    t(995, y, (r.DIS || "").toUpperCase(), 18, act ? MAG : flown ? LGRAY : NEAR_WHITE, "end") +
                    (act ? `<path d="M${L + 20} ${y - 6}l-8 -6v12Z" fill="${MAG}"/>` : "");
            }).join("") + (f.rows.length > 5 ? scrollBar(1011, 556, 704, top / f.rows.length, Math.min(1, (top + 5) / f.rows.length)) : "");
        return { title: "Flight Plan", body };
    }
    // The open window as an NXi popup in the lower right.
    windowPopup(w) {
        const s = this.c.state;
        switch (w.kind) {
            case "NRST": {
                const sel = w.list[w.cursor]?.a;
                // ENT on an airport (PDF 59): its details, with Back to return to the list.
                if (w.info && sel)
                    return { title: "Airport Information", body: t(L, 548, esc(sel.id), 20, CYAN) + mapAirport(800, 542) + t(1005, 548, "Public", 16, NEAR_WHITE, "end") +
                            t(L, 574, esc(sel.name.toUpperCase().slice(0, 34)), 16, NEAR_WHITE) + t(L, 598, esc(sel.city ?? ""), 16, NEAR_WHITE) + popDivider(X + 4, R - 4, 610) +
                            t(L, 634, "ELEV", 14, LGRAY) + valUnit(1005, 634, Math.round(sel.elev), 18, "FT", 13, NEAR_WHITE) +
                            t(L, 658, latLon(sel.lat, "N", "S"), 16, NEAR_WHITE) + t(1005, 658, latLon(sel.lon, "E", "W"), 16, NEAR_WHITE, "end") + button(L, 672, 70, 26, "Back", { cursor: true }) };
                if (!w.list.length)
                    return { title: "Nearest Airports", body: t(X + 155, 600, "None Within 200NM", 18, NEAR_WHITE, "middle") };
                const top = firstRow(w.cursor, w.list.length, 3);
                const body = w.list.slice(top, top + 3).map((r, i) => {
                    const y = 540 + i * 56, a = r.a, cur = top + i === w.cursor;
                    const freq = a.freqs.find((q) => /TWR|TOWER/i.test(q.use)) ?? a.freqs[0];
                    const rwy = Math.max(0, ...a.runways.map((q) => q.length ?? 0));
                    const appr = a.approaches.some((p) => /^ILS/.test(p)) ? "ILS" : a.approaches.some((p) => /RNAV|GPS/.test(p)) ? "RNAV" : a.approaches.length ? "VOR" : "VFR";
                    return (i ? popDivider(X + 4, R - 14, y - 22) : "") + (cur ? hiText(L, y, esc(a.id), 18) : t(L, y, esc(a.id), 18, CYAN)) + mapAirport(782, y - 6) +
                        t(852, y, deg3(r.brg), 18, NEAR_WHITE, "end") + valUnit(928, y, r.dist.toFixed(1), 18, "NM", 13, NEAR_WHITE) + t(940, y, appr, 16, NEAR_WHITE) +
                        (freq ? t(L, y + 24, esc(freq.use.toUpperCase().slice(0, 10)), 14, NEAR_WHITE) + t(855, y + 24, esc(freq.freq), 18, CYAN, "end") : "") +
                        (rwy ? t(868, y + 24, "RWY", 13, NEAR_WHITE) + valUnit(1000, y + 24, rwy, 18, "FT", 13, NEAR_WHITE) : "");
                }).join("") + scrollBar(1011, 522, 704, top / w.list.length, Math.min(1, (top + 3) / w.list.length));
                return { title: "Nearest Airports", body };
            }
            case "TMR/REF": {
                const cur = (f, x, y, s2, size = 18, anchor = "start") => w.field === f ? hiText(x, y, s2, size, anchor) : t(x, y, s2, size, CYAN, anchor);
                const o = this.options.vspeeds ?? {};
                const rows = VSPEED_TAGS.filter(([v]) => o[v] !== undefined).map(([v], i) => {
                    const y = 578 + i * 23, name = v === "Vglide" ? "Vg" : v;
                    return t(L, y, name, 16, NEAR_WHITE) + valUnit(905, y, o[v], 18, "KT", 13, CYAN) + cur(v, 950, y, s.vspeedsOn[v] ? "On" : "Off", 16);
                }).join("");
                const body = t(L, 541, "Timer", 16, LGRAY) + cur("time", 832, 541, hms(w.time), 18, "end") + cur("dir", 842, 541, w.up ? "Up" : "Dn") +
                    button(940, 524, 66, 22, w.action === "START?" ? "Start?" : w.action === "STOP?" ? "Stop?" : "Reset?", { cursor: w.field === "action" }) +
                    popDivider(X + 4, R - 4, 554) + rows + popDivider(X + 4, R - 4, 660) +
                    t(L, 686, "MINS", 16, LGRAY) + cur("minimums", 843, 686, s.minimums === null ? "Off" : "BARO", 16) +
                    (s.minimums === null ? "" : w.field === "minalt" ? hiText(1005, 686, `${s.minimums}FT`, 18, "end") : valUnit(1005, 686, s.minimums, 18, "FT", 13, CYAN));
                return { title: "References", body };
            }
            case "DME":
                // 150 high: the window starts at 558, its title strip ends at 586.
                // ADF: active, then standby in cyan (the cursor's when on it); dashes with no ADF radio.
                const adf = s.radios.adf, khz = (f) => f.toFixed(1);
                return { title: "ADF/DME Tuning", h: 150, body: t(L, 614, "ADF", 16, LGRAY) +
                        (adf ? t(870, 614, khz(adf.active), 20, NEAR_WHITE, "end") + t(888, 614, "↔", 18, CYAN, "middle") +
                            (w.field === "adf" ? hiText(1005, 614, khz(adf.standby), 20, "end") : t(1005, 614, khz(adf.standby), 20, CYAN, "end")) : t(840, 614, "___._", 20, DIS_GRAY, "end")) +
                        popDivider(X + 4, R - 4, 627) + t(L, 653, "DME", 16, LGRAY) + t(L + 50, 653, "Mode", 16, LGRAY) +
                        (w.field === "dme" ? hiText(L + 96, 653, w.source, 18) : t(L + 96, 653, w.source, 18, CYAN)) };
            case "SETUP":
                // shortcut: brightness is not modeled, so both rows stay on Auto.
                // 110 high: the window starts at 598, its title strip ends at 626.
                return { title: "PFD Setup Menu", h: 110, body: t(L + 14, 650, "PFD Display", 18, CYAN) + hiText(885, 650, "Auto", 20, "middle") +
                        t(L + 14, 680, "MFD Display", 18, CYAN) + t(885, 680, "Auto", 20, CYAN, "middle") };
            case "DTO": {
                const id = w.id ?? "_____";
                const body = (w.act ? t(L, 540, esc(id), 18, CYAN) : hiText(L, 540, esc(id), 18)) + t(797, 540, esc(w.city), 18, CYAN) +
                    t(L, 563, esc(w.name), 18, CYAN) + popDivider(X + 4, R - 4, 575) +
                    t(L, 598, "ALT", 16, LGRAY) + valUnit(830, 598, "_ _ _ _ _", 18, "FT", 13, CYAN) + t(880, 598, "Offset", 16, LGRAY) + valUnit(1005, 598, "+0", 18, "NM", 13, CYAN) +
                    popDivider(X + 4, R - 4, 610) +
                    t(L, 633, "BRG", 16, LGRAY) + t(758, 633, w.crs === null ? "___°" : deg3(w.crs), 18, NEAR_WHITE) + t(880, 633, "DIS", 16, LGRAY) +
                    valUnit(1005, 633, w.dis === null ? "__._" : w.dis.toFixed(1), 18, "NM", 13, NEAR_WHITE) +
                    t(L, 657, "CRS", 16, LGRAY) + t(758, 657, w.crs === null ? "___°" : deg3(w.crs), 18, CYAN) +
                    button(L, 672, 92, 26, "Activate?", { size: 18, cursor: w.act });
                return { title: "Direct To", body };
            }
            case "PROC":
                if (w.view === "menu")
                    return { title: "Procedures", body: w.items.map((m, i) => {
                            const y = 541 + i * 19;
                            return i === w.item ? hiText(L, y, esc(m.label), 16) : t(L, y, esc(m.label), 16, m.enabled ? CYAN : DIS_GRAY);
                        }).join("") };
                if (w.view === "ask")
                    return { title: "Not Approved For GPS", body: t(L, 548, "GPS guidance is for monitoring only.", 16, NEAR_WHITE) +
                            t(L, 576, esc(w.question), 16, NEAR_WHITE) + button(760, 640, 70, 26, "Yes", { cursor: w.yes }) + button(890, 640, 70, 26, "No", { cursor: !w.yes }) };
                {
                    const g = w.grp, row = (y, label, value, on) => t(L, y, label, 14, LGRAY) + (on ? hiText(1005, y, esc(value), 16, "end") : t(1005, y, esc(value), 16, CYAN, "end"));
                    let y = 540, body = (g === "APT" ? hiText(L, y, esc(w.airport ?? "____"), 18) : t(L, y, esc(w.airport ?? "____"), 18, CYAN)) + t(L + 70, y, esc(w.name ?? ""), 14, NEAR_WHITE);
                    const name = { APR: "Approach", SID: "Departure", STAR: "Arrival" }[w.proc];
                    const rows = [[name, w.procedure ?? "None", g === "APR" && w.any]];
                    const trans = ["Transition", w.trans, g === "TRANS"], rwy = ["Runway", w.rwy, g === "RWY"];
                    if (w.proc === "SID")
                        rows.push(rwy, trans);
                    else if (w.proc === "STAR")
                        rows.push(trans, rwy);
                    else
                        rows.push(trans, ["MINS", w.baro === null ? "Off" : `BARO ${w.baro}FT`, g === "MIN" || g === "MINALT"]);
                    for (const r of rows)
                        body += row((y += 24), ...r);
                    body += button(L, 676, 80, 24, "Load?", { cursor: g === "LOAD" }) + (w.proc === "APR" ? button(925, 676, 80, 24, "Activate?", { cursor: g === "ACTIVATE" }) : "");
                    return { title: `Select ${name}`, body };
                }
            case "MENU": {
                const top = firstRow(w.cursor, w.options.length, 7);
                const body = (w.options.length ? w.options.slice(top, top + 7).map((m, i) => {
                    const y = 548 + i * 22;
                    return top + i === w.cursor ? hiText(L, y, esc(m.label), 16) : t(L, y, esc(m.label), 16, m.enabled ? NEAR_WHITE : DIS_GRAY);
                }).join("")
                    : t(L, 548, "No Options", 16, NEAR_WHITE)) + (w.options.length > 7 ? scrollBar(1011, 530, 704, top / w.options.length, (top + 7) / w.options.length) : "");
                return { title: "Page Menu", body };
            }
            case "TOOL": {
                let title = "", y = 520, body = "";
                for (const r of w.rows) {
                    if (r.title) {
                        title = r.label;
                        continue;
                    }
                    y += 22;
                    const ink = r.dim ? DIS_GRAY : NEAR_WHITE;
                    body += r.value === undefined ? (r.cur ? hiText(L, y, esc(r.label), 16) : t(L, y, esc(r.label), 16, ink))
                        : t(L, y, esc(r.label), 16, LGRAY) + (r.cur ? hiText(1005, y, esc(r.value), 16, "end") : t(1005, y, esc(r.value), 16, CYAN, "end"));
                }
                return { title: title || "Page Menu", body };
            }
            case "ALERTS":
                return { title: "Alerts", body: w.alerts.length ? w.alerts.slice(0, 8).map((a, i) => t(L, 540 + i * 21, esc(a.slice(0, 38)), 16, NEAR_WHITE)).join("")
                        : t(X + 155, 600, "No Alerts", 16, NEAR_WHITE, "middle") };
        }
    }
}
/** The wind box's values for option `opt` from the wind (true, from) and the true heading. A calm holds the arrows still. */
export function windDraw(opt, w, trueHdg) {
    const a = w.speed < 1 ? 0 : ((w.direction - trueHdg) * Math.PI) / 180;
    return { opt, rel: Math.round(w.speed < 1 ? 180 : w.direction + 180 - trueHdg), spd: Math.round(w.speed), dir: w.direction, head: w.speed * Math.cos(a), cross: w.speed * Math.sin(a) };
}
/** The map range as the range box shows it: number and unit. */
function rangeParts(r) {
    const m = rangeLabel(r).match(/^([\d.]+)(\w+)$/);
    return m ? [m[1], m[2].toUpperCase()] : [rangeLabel(r), ""];
}
