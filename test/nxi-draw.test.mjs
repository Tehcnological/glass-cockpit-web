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
  assert.match(m, />38</); // fuel total
  assert.match(m, /fill:#404040" text-anchor="start">IFR\/VFR Charts</); // an option the aircraft lacks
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
  assert.match(m, />1128<\/tspan><tspan font-size="13">M</);
});
