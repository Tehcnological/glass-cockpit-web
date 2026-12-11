// The NXi MFD's WPT and NRST page drawings: each draws balanced markup with no data and with sample data, and shows
// the sample's values.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MfdController } from "../dist/mfd-controller.js";
import { NXI_MFD } from "../dist/nxi/mfd-profile.js";
import { WPT_PAGES } from "../dist/nxi/mfd-pages/wpt.js";
import { NRST_PAGES } from "../dist/nxi/mfd-pages/nrst.js";

function balanced(markup) {
  const stack = [];
  for (const [, close, name, self] of markup.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
    if (self) continue;
    if (!close) stack.push(name);
    else if (stack.pop() !== name) return false;
  }
  return stack.length === 0;
}

const points = [
  { id: "KAAA", type: "APT", lat: 33.4, lon: -112 },
  { id: "ABC", type: "VOR", lat: 33.5, lon: -111.85, name: "Alpha <B>", city: "Demo City", freq: "113.30", kind: "VORTAC", cls: "H", region: "AZ", magVar: 10 },
  { id: "XY", type: "NDB", lat: 33.3, lon: -112.1, name: "Xray", freq: "338", kind: "NDB" },
  { id: "FIXEE", type: "FIX", lat: 33.55, lon: -112.05, region: "AZ" },
  { id: "WPONE", type: "WPT", lat: 33.45, lon: -111.95, name: "ABC250 / 7" },
];
const airports = [{
  id: "KAAA", name: "Demo Field", city: "Demo City", use: "PUBLIC", lat: 33.4, lon: -112, elev: 1200, fuel: "100LL",
  runways: [{ id: "07R-25L", length: 8208, width: 100, surface: "ASPHALT", lights: "MED" }, { id: "03-21", length: 4000, width: 75, surface: "TURF" }],
  freqs: [{ use: "TOWER", freq: "118.400" }, { use: "ATIS", freq: "126.025" }], approaches: ["RNAV (GPS) RWY 36"],
}];
const fix = (f, lat, lon, role) => ({ fix: f, lat, lon, type: "TF", alt: null, role });
const procedures = [
  { airport: "KAAA", name: "RNAV (GPS) RWY 36", transitions: { VECTORS: [] }, legs: [fix("ONEIF", 33.25, -112, "IAF"), fix("RW36", 33.395, -112, "MAP")] },
  { airport: "KAAA", name: "DEMO1", kind: "SID", runways: { RW36: [fix("DEPUP", 33.48, -112)] }, legs: [fix("DEPTO", 33.55, -111.95)], transitions: {} },
  { airport: "KAAA", name: "DEMO2", kind: "STAR", transitions: {}, legs: [fix("ARRIV", 33.45, -112.1)], runways: {} },
];
const stations = [
  { type: "ARTCC", id: "ZAB", name: "ALBUQUERQUE CENTER", lat: 33.9, lon: -111.9, freq: "133.650" },
  { type: "FSS", id: "PRC", name: "PRESCOTT RADIO", lat: 34.6, lon: -112.4, freq: "122.200" },
  { type: "WX", id: "KAAA", name: "ATIS", lat: 33.4, lon: -112, freq: "126.025" },
];
const SAMPLE = { points, airports, procedures, stations, magVar: 10, lat: 33.42, lon: -112.02 };

function controller(state) {
  const c = new MfdController({ later: () => () => {} }, NXI_MFD);
  c.set(state);
  return c;
}

// Each page, and the airport page's procedure views, as [label, drawing, page name, view].
const draws = (c) => [
  ...Object.entries(WPT_PAGES).map(([name, draw]) => [name, draw, name]),
  ...["SID", "STAR", "APR"].map((v) => [`AirportInfo ${v}`, WPT_PAGES.AirportInfo, "AirportInfo", v]),
  ...Object.entries(NRST_PAGES).map(([name, draw]) => [name, draw, name]),
].map(([label, draw, name, view]) => {
  const page = c.page(name);
  page.setView?.(view ?? "INFO");
  return [label, () => draw(c, page)];
});

test("the WPT and NRST pages are all drawn", () => {
  assert.deepEqual(Object.keys(WPT_PAGES).sort(), ["AirportInfo", "IntersectionInfo", "NDBInfo", "UserWPTInfo", "VORInfo"]);
  assert.deepEqual(Object.keys(NRST_PAGES).sort(),
    ["NearestAirports", "NearestFrequencies", "NearestIntersections", "NearestNDB", "NearestUserWaypoints", "NearestVOR"]);
});

test("each WPT and NRST page draws balanced markup with no data", () => {
  for (const [label, draw] of draws(controller({ lat: 33.42, lon: -112.02 }))) assert.ok(balanced(draw()), label);
});

test("each WPT and NRST page draws balanced markup with data, the cursor on and off", () => {
  const c = controller(SAMPLE);
  for (const [label, draw] of draws(c)) {
    assert.ok(balanced(draw()), label);
    for (const name of [...Object.keys(WPT_PAGES), ...Object.keys(NRST_PAGES)]) c.page(name).crsr = true;
    assert.ok(balanced(draw()), `${label} with the cursor`);
    for (const name of [...Object.keys(WPT_PAGES), ...Object.keys(NRST_PAGES)]) c.page(name).crsr = false;
  }
});

test("the WPT pages show the sample's data, escaped", () => {
  const c = controller(SAMPLE);
  const draw = (name) => WPT_PAGES[name](c, c.page(name));
  const apt = draw("AirportInfo");
  assert.match(apt, />KAAA</);
  assert.match(apt, />07R-25L</);
  assert.match(apt, />118.400</);
  const vor = draw("VORInfo");
  assert.match(vor, />ALPHA &#60;B&#62;</);
  assert.match(vor, />113.30</);
  assert.match(draw("UserWPTInfo"), />WPONE</);
  c.page("AirportInfo").setView("APR");
  assert.match(draw("AirportInfo"), />RNAV \(GPS\) RWY 36</);
});
