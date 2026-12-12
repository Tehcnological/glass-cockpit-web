// The NXi skin's drawing: markup that nests properly, and the values it is given.
import { test } from "node:test";
import assert from "node:assert/strict";
import { drawPfd } from "../dist/nxi/pfd-draw.js";
import { drawNxiMap, mapIndicators } from "../dist/nxi/map-draw.js";
import { keyRow } from "../dist/nxi/kit.js";

// Every element closes, in order (no DOM in node, so a tag stack).
function balanced(markup) {
  const stack = [];
  for (const [, close, name, self] of markup.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
    if (self) continue;
    if (!close) stack.push(name);
    else if (stack.pop() !== name) return false;
  }
  return stack.length === 0;
}

const PFD = {
  pitch: 2, roll: 10, slip: 0, fd: { pitch: 1 }, ias: 75, iasTrend: 2, refIas: 100, tas: 79, vspeeds: [["X", 62], ["Y", 74]],
  bands: [[40, 85, "#ffffff"], [85, 129, "#008000"]], alt: 3500, selAlt: 3700, baro: "29.95", baroUnit: "IN", mins: null,
  vs: -730, selVs: null, hdg: 0, selHdg: 60, trk: 48, turn: 8, cdi: { src: "GPS", mode: "ENR", crs: 125, dev: 7, toFrom: "TO" },
  brg1: { src: "NAV1", ident: "PXR", brg: 126, dis: "12.4" }, brg2: null,
  nav: { stby: ["114.80", "116.60"], act: ["113.30", "110.60"] }, com: { act: ["120.700", "121.500"], stby: ["118.400", "126.025"] },
  status: { dtk: "125°", dis: "12.4NM", brg: "126°", gs: "76KT", lat: "HDG", latArm: "", ap: "", vert: "PIT", vertArm: "" },
  oat: 15, xpdr: { code: "4521", mode: "ALT", fill: "#00ff00" }, tmr: "0:00:00", lcl: "14:32:07",
  softkeys: keyRow("Map/HSI", "PFD Opt"), popups: [{ title: "Nearest Airports" }],
};

test("the PFD draws balanced markup with its readouts", () => {
  const m = drawPfd(PFD);
  assert.ok(balanced(m));
  assert.match(m, />360°</); // heading 0 reads 360
  assert.match(m, />-750</); // VSI readout to 50 fpm
  assert.match(m, />PXR</);
  assert.match(m, />Nearest Airports</);
  assert.match(m, />Map\/HSI</);
});

test("the PFD's failure flags replace the tapes", () => {
  const m = drawPfd({ ...PFD, att: "fail", fail: { ias: true, alt: true, vsi: true, hdg: true } });
  assert.ok(balanced(m));
  assert.doesNotMatch(m, /data-nxi="ias-tape"/);
  assert.doesNotMatch(m, /data-nxi="flight-director"/);
  assert.match(m, /data-nxi="ias-fail"/);
});

test("the map boxes flight plan labels, the active one magenta, and halos the rest", () => {
  const s = {
    heading: 90, lat: 33.4, lon: -112, range: 10, orientation: "NORTH UP", airspaces: [],
    points: [{ id: "KAAA", type: "APT", lat: 33.4, lon: -112 }, { id: "ABC", type: "VOR", lat: 33.5, lon: -111.85, kind: "VORTAC" }, { id: "XY", type: "NDB", lat: 33.3, lon: -112.1 }],
    route: ["KAAA", "ABC"], activeLeg: 1, track: 90, groundspeed: 100, trackVector: 60,
  };
  const geo = { x: 0, y: 0, w: 600, h: 400, cx: 300, cy: 200, px: 100 };
  const m = drawNxiMap(s, geo);
  assert.ok(balanced(m));
  assert.match(m, /stroke="#ff00ff"[^>]*\/><text[^>]*fill:#ff00ff[^>]*>ABC</); // the active waypoint's box
  assert.match(m, /paint-order:stroke">XY</); // a halo label
  assert.ok(balanced(mapIndicators(s, geo, ["10", "NM"])));
});

test("the MFD frame draws balanced markup with the engine strip and page group window", async () => {
  const { drawMfd, pageGroupWindow, pageMenu } = await import("../dist/nxi/mfd-draw.js");
  const m = drawMfd({
    nav: { stby: ["114.80", "116.60"], act: ["113.30", "110.60"] }, com: { act: ["120.700", "121.500"], stby: ["118.400", "126.025"] },
    fields: [["GS", "100", "KT"], ["DTK", "245°"], ["TRK", "092°"], ["ETE", "02:31"]], title: "Map - Navigation Map",
    engine: { rpm: 2400, egt: 1400, fuelFlow: 10, oilPsi: 60, oilF: 190, volts: 28.1, fuel: [20, 18] }, eis: "normal", page: "",
    popups: [pageGroupWindow(["Map", "WPT"], "Map", [{ name: "Navigation Map" }, { name: "IFR/VFR Charts", dim: true }], 0), pageMenu([{ text: "Map Settings" }, { text: "Declutter", dim: true }], 0)],
    softkeys: keyRow("Engine"),
  });
  assert.ok(balanced(m));
  assert.match(m, />Map - Navigation Map</);
  assert.match(m, />FUEL QTY GAL</);
  assert.doesNotMatch(m, />38</); // no fuel total
  assert.match(m, /fill:#464646" text-anchor="start">IFR\/VFR Charts</); // an option the aircraft lacks
});

test("review fixes: AFCS colors, HSI map heading failure, wind options, meters", async () => {
  const { windDraw } = await import("../dist/nxi/pfd.js");
  // A disconnect's AP keeps its color.
  const ap = drawPfd({ ...PFD, status: { ...PFD.status, ap: "AP", inks: { ap: "#ffff00" } } });
  assert.match(ap, /fill:#ffff00" text-anchor="middle">AP</);
  // HSI map with a failed heading: no bugs, the heading box flagged.
  const hsi = drawPfd({ ...PFD, hsiMap: { body: "" }, fail: { hdg: true } });
  assert.ok(balanced(hsi));
  assert.doesNotMatch(hsi, /data-nxi="heading-bug"|data-nxi="track-bug"/);
  // Wind from the right at 10 kt on a north heading: all crosswind.
  const w = windDraw(3, { direction: 90, speed: 10 }, 0);
  assert.ok(Math.abs(w.cross - 10) < 1e-9 && Math.abs(w.head) < 1e-9);
  for (const opt of [1, 2, 3]) assert.ok(balanced(drawPfd({ ...PFD, wind: windDraw(opt, { direction: 330, speed: 12 }, 0) })));
  const m = drawPfd({ ...PFD, meters: { alt: 1067, sel: 1128 } });
  assert.match(m, />1128<\/tspan><tspan font-size="14">M</);
});

test("review round 2: bearings, trend, unusual attitude, AFCS reference, radio failures, CDI flag, plan labels", async () => {
  const { deg3, navBar } = await import("../dist/nxi/kit.js");
  assert.equal(deg3(-10), "350°");
  assert.equal(deg3(-0.2), "360°");
  // A selected bearing source with no data: dashes and no needle.
  const b = drawPfd({ ...PFD, brg1: { src: "NAV1", ident: "----", brg: null, dis: "--.-" } });
  assert.ok(balanced(b));
  // Blanks spaced apart so they read as separate digits, not one line.
  assert.match(b, /<tspan letter-spacing="3">___<\/tspan>°</);
  // The host's altitude trend draws the vector, not the VSI.
  assert.notEqual(drawPfd({ ...PFD, vs: 0, altTrend: 100 }), drawPfd({ ...PFD, vs: 0, altTrend: -100 }));
  // Unusual attitude leaves off the selected altitude box, OAT and clock.
  const ua = drawPfd({ ...PFD, ua: true });
  assert.doesNotMatch(ua, /data-nxi="sel-alt"|14:32:07/);
  // The AFCS's altitude reference shows outside VS mode.
  assert.match(drawPfd({ ...PFD, status: { ...PFD.status, vert: "ALT", vertRef: ["5500", "FT"] } }), />5500</);
  // A failed radio is crossed out.
  assert.doesNotMatch(navBar({ ...PFD.nav, failed: [true, false] }), />113\.30</);
  // HSI map with no CDI data: no deviation marker, the flag in its place.
  const nd = drawPfd({ ...PFD, hsiMap: { body: "" }, cdi: { ...PFD.cdi, dev: 0, toFrom: null, flag: "NO DATA" } });
  assert.match(nd, /NO DATA/);
  // Flight plan labels are escaped.
  const map = drawNxiMap({ heading: 0, lat: 33.5, lon: -112, range: 10, orientation: "NORTH UP", airspaces: [],
    points: [{ id: "<b>", type: "FIX", lat: 33.5, lon: -112 }], route: ["<b>"], activeLeg: 0 }, { x: 0, y: 0, w: 300, h: 300, cx: 150, cy: 150, px: 150 });
  assert.match(map, /&#60;b&#62;/);
  assert.doesNotMatch(map, /<b>/);
});

test("the map's range ring: a circle north up, a compass arc heading up", () => {
  const geo = { x: 0, y: 0, w: 600, h: 400, cx: 300, cy: 200, px: 100 };
  const s = { heading: 90, lat: 33.4, lon: -112, range: 10, airspaces: [], points: [], route: [], activeLeg: 0 };
  assert.match(mapIndicators({ ...s, orientation: "NORTH UP" }, geo, ["10", "NM"]), /<circle cx="300" cy="200" r="100"/);
  const arc = mapIndicators({ ...s, orientation: "HDG UP" }, geo, ["10", "NM"]);
  assert.ok(balanced(arc));
  assert.doesNotMatch(arc, /<circle/);
  // Three-digit bearings every 30 degrees across the 120-degree arc, east straight up; 060 would run into the range box
  // (on the arc 45 degrees left), so it is left off.
  for (const b of ["030", "090", "120", "150"]) assert.match(arc, new RegExp(`>${b}</text>`));
  assert.doesNotMatch(arc, />060</);
  assert.match(mapIndicators({ ...s, orientation: "HDG UP" }, { ...geo, px: 180 }, ["10", "NM"]), />060</);
  assert.doesNotMatch(arc, />E<|>180</);
  // North reads 360; the selected heading's bug shows only within the arc.
  assert.match(mapIndicators({ ...s, heading: 10, orientation: "HDG UP" }, geo, ["10", "NM"]), />360</);
  assert.match(mapIndicators({ ...s, orientation: "HDG UP", headingBug: 120 }, geo, ["10", "NM"]), /fill="#00ffff" stroke="#000000"/);
  assert.doesNotMatch(mapIndicators({ ...s, orientation: "HDG UP", headingBug: 200 }, geo, ["10", "NM"]), /fill="#00ffff" stroke="#000000"/);
});

test("heading up puts the aircraft 67% down and the range at 34% of the height; pan limits agree", async () => {
  const { oriented } = await import("../dist/nxi/map-draw.js");
  const m = { x: 150, y: 55, w: 874, h: 678, cx: 587, cy: 394, px: 169.5 };
  assert.equal(oriented(m, { orientation: "NORTH UP" }), m);
  const h = oriented(m, { orientation: "HDG UP" });
  assert.equal(h.cy, 509.3);
  assert.equal(h.px, 230.5);
  assert.equal(h.cx, 587);
  // The pointer reaches the map's bottom edge less 10, and the top under the 40-unit bar less 10.
  const { panMove, panStart } = await import("../dist/pan.js");
  const view = { w: h.w, h: 2 * (h.y + h.h - h.cy), scale: h.px / 10, up: 0, lat: 33, bar: 40 + (h.y + h.h - h.cy) - (h.cy - h.y) };
  let p = panStart({ lat: 33, lon: -112 });
  for (let i = 0; i < 80; i++) p = panMove(p, 0, 1, view);
  assert.equal(+(h.cy + p.y).toFixed(1), +(h.y + h.h - 10).toFixed(1));
  for (let i = 0; i < 80; i++) p = panMove(p, 0, -1, view);
  assert.equal(+(h.cy + p.y).toFixed(1), h.y + 40 + 10);
});

test("AFCS flashes: a flashing mode and MAXSPD carry the flash class; the meters boxes clear the tape labels", () => {
  const m = drawPfd({ ...PFD, maxspd: true, status: { ...PFD.status, ap: "AP", flash: { ap: true } } });
  assert.match(m, /class="nxi-flash">AP</);
  assert.match(m, /class="nxi-flash">MAXSPD</);
  // 3600 sits 57 above the 3500 readout, under the metric altitude box: left off with meters on.
  assert.match(drawPfd(PFD), /font-size="25\.5"[^>]*>36</);
  assert.doesNotMatch(drawPfd({ ...PFD, meters: { alt: 1067, sel: 1128 } }), /font-size="25\.5"[^>]*>36</);
});

test("the MFD crosses out failed radios; the MFD state carries them", async () => {
  const { drawMfd } = await import("../dist/nxi/mfd-draw.js");
  const { MfdController } = await import("../dist/mfd-controller.js");
  const frame = (failed) => drawMfd({
    nav: { stby: ["114.80", "116.60"], act: ["113.30", "110.60"], failed: [false, failed] }, com: { act: ["120.700", "121.500"], stby: ["118.400", "126.025"], failed: [failed, false] },
    fields: [], title: "", engine: { rpm: 0, egt: 1100, fuelFlow: 0, oilPsi: 0, oilF: 0, volts: 0, fuel: [0, 0] }, eis: "normal", page: "", popups: [], softkeys: keyRow(),
  });
  assert.match(frame(false), />110\.60</);
  const x = frame(true);
  assert.ok(balanced(x));
  assert.doesNotMatch(x, />110\.60<|>120\.700</);
  assert.match(x, />113\.30</); // NAV1 stays
  const c = new MfdController({ now: () => 0, later: () => () => {} });
  assert.deepEqual(c.state.failed, {});
  c.set({ failed: { nav2: true } });
  assert.equal(c.state.failed.nav2, true);
});

test("PFD visual pass: leg in the status bar, reference box only with a reference, short HSI map needle, hollow NAV2", async () => {
  const { statusBar } = await import("../dist/nxi/kit.js");
  const st = { from: "PXR", to: "TFD", dis: "32.1", brg: "168°", lat: "", latArm: "", ap: "", vert: "", vertArm: "" };
  const bar = statusBar(st);
  assert.match(bar, />PXR</);
  assert.match(bar, />TFD</);
  assert.doesNotMatch(bar, />DTK</);
  assert.match(statusBar({ ...st, from: null }), />D</); // a direct-to's D over the arrow
  // No reference speed: no reference box; with one (or MAXSPD) it is there.
  assert.doesNotMatch(drawPfd({ ...PFD, refIas: null }), /data-nxi="ref-speed"/);
  assert.match(drawPfd({ ...PFD, refIas: 90 }), /data-nxi="ref-speed"/);
  // The HSI map's needle: a head near the rim and a tail, nothing through the middle.
  const hsi = drawPfd({ ...PFD, hsiMap: { body: "" } });
  assert.ok(balanced(hsi));
  const needle = hsi.match(/data-nxi="course-needle">(.*?)<\/g><\/g>/)[1];
  assert.doesNotMatch(needle, /V\d+(\.\d+)?H\S+V\S+H\S+V641\.5/); // no stroke reaching the center (y 641.5)
  assert.match(needle, /V514\.5/); // head from 159 to 127 above center (641.5 - 127)
  // NAV2's needle is outlines only.
  const nav2 = drawPfd({ ...PFD, cdi: { ...PFD.cdi, src: "VOR2" } });
  assert.match(nav2.match(/data-nxi="course-pointer">(.*?)<\/g><\/g>/)[1], /fill="none" stroke="#00ff00"/);
  // No glidepath: NO and GP in gray, no dots.
  const nogp = drawPfd({ ...PFD, vdev: { letter: "G", mark: "nogp" } });
  assert.match(nogp, />NO</);
  assert.match(nogp, />GP</);
});

test("review: armed modes all shown, odd selected altitudes kept, wide softkey values stacked", async () => {
  const { statusBar, softkeyBar, keyRow } = await import("../dist/nxi/kit.js");
  const bar = statusBar({ from: null, to: null, dis: "", brg: "", lat: "", latArm: "", ap: "", vert: "VS", vertArm: "ALTV /V GP" });
  assert.match(bar, />ALTV \/V</);
  assert.match(bar, />GP</);
  assert.match(drawPfd({ ...PFD, selAlt: 4037 }), />40<\/tspan><tspan font-size="22\.5">37</);
  const keys = softkeyBar(keyRow({ label: "Bearing 2", value: "NAV2" }));
  assert.match(keys, /text-anchor="middle"[^>]*>Bearing 2</); // stacked: label centered over the value
});

test("selected altitude runs keep the sign and padding", async () => {
  const { selAltRuns } = await import("../dist/nxi/pfd-draw.js");
  const r = (ft) => selAltRuns(ft, (a, b) => a + "|" + b);
  assert.equal(r(4037), "40|37");
  assert.equal(r(5500), "55|00");
  assert.equal(r(50), "|50");
  assert.equal(r(-50), "-|50");
  assert.equal(r(-100), "-1|00");
  assert.equal(r(-1205), "-12|05");
});

test("MFD positions: labels stay on the map, placeholders read as dashes, the dial title over its needle, tabs fit", async () => {
  const { gaps } = await import("../dist/nxi/mfd-pages/page.js");
  const { fontW } = await import("../dist/nxi/kit.js");
  const { dial, pageGroupWindow, GAUGES_172S } = await import("../dist/nxi/mfd-draw.js");
  // No-data underscores take an en space between them, so they do not run together into one line.
  assert.equal(gaps("__._"), "_\u2002_._");
  assert.equal(gaps("_ _ _ _ _FT"), "_\u2002_\u2002_\u2002_\u2002_FT");
  assert.equal(gaps("KDVT"), "KDVT");
  // Measured widths: M is wider than I, a string is the sum of its letters.
  assert.ok(fontW("M", 20) > 2 * fontW("I", 20));
  assert.equal(+fontW("NORTH UP", 16).toFixed(1), 69.7);
  // A point off the map gets no label; a plan box at the right edge hangs left of its point.
  const geo = { x: 0, y: 0, w: 600, h: 400, cx: 300, cy: 200, px: 100 };
  const s = { heading: 0, lat: 33.4, lon: -112, range: 10, orientation: "NORTH UP", airspaces: [], route: ["EDGE"], activeLeg: 0,
    points: [{ id: "OFF", type: "NDB", lat: 33.4, lon: -111.36 }, { id: "EDGE", type: "FIX", lat: 33.4, lon: -111.42 }] };
  const m = drawNxiMap(s, geo), edge = m.match(/<rect x="([\d.]+)"[^>]*\/><text[^>]*>EDGE</);
  assert.doesNotMatch(m, />OFF</);
  assert.ok(edge && +edge[1] + fontW("EDGE", 16) + 4 <= 598, `EDGE box at ${edge?.[1]}`);
  // The dial's title is drawn after the needle, on a black halo.
  const d = dial(0, 0, GAUGES_172S.egt, 1400);
  assert.ok(d.indexOf(">EGT<") > d.indexOf("rotate("));
  assert.match(d, /stroke:#000000[^>]*>EGT</);
  // Every page group tab inside the 262-wide window.
  const pg = pageGroupWindow(["Map", "WPT", "Aux", "FPL", "NRST", "CHKLST"], "Map", [{ name: "Navigation Map" }], 0);
  const last = pg.match(/<text x="([\d.]+)"[^>]*>CHKLST</);
  assert.ok(+last[1] + fontW("CHKLST", 16) / 2 <= 1022, `CHKLST ends at ${+last[1] + fontW("CHKLST", 16) / 2}`);
});

test("guide alignment (Figures 2-1, 5-1): units box, inset window, pitch scale, tapes", () => {
  // The units box over the baro box: FEET, and still FEET with the meters overlay on (p.49, p.51).
  assert.match(drawPfd(PFD), /data-nxi="alt-units">.*?>FEET<\/text>/);
  assert.match(drawPfd({ ...PFD, meters: { alt: 1067, sel: 1128 } }), /data-nxi="alt-units">.*?>FEET<\/text>/);
  // The inset map: x 0 to 242, y 481 (the TAS box's bottom) to 707.
  assert.match(drawPfd({ ...PFD, inset: { body: "" } }), /<rect x="0" y="481" width="242" height="226" fill="#000000"\/>/);
  // Pitch scale: a tangent projection, 10 degrees 67.5 above the symbol and 20 degrees 139.4 (Figure 2-1).
  const lad = drawPfd({ ...PFD, pitch: 0, roll: 0 }).match(/data-nxi="pitch-ladder">(.*?)<\/g><\/g>/)[1];
  assert.match(lad, /M405\.5 217\.47h109/);
  assert.match(lad, /M405\.5 145\.6h109/);
  // Tapes: 100 kt and 3000 ft on the readouts; 120 kt and 3200 ft on crisp 1 px marks above them.
  const t = drawPfd({ ...PFD, ias: 100, alt: 3000 });
  assert.match(t, /M223 171\.5H239/);
  assert.match(t, /M705 170\.5h15/);
});
