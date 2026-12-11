// The NXi MFD's look: titles, engine view keys, dial gauges, runway and surface names, the traffic map's indicators.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MfdController } from "../dist/mfd-controller.js";
import { NXI_MFD, NXI_TITLES, NXI_PAGE_NAMES } from "../dist/nxi/mfd-profile.js";
import { dial, GAUGES_172S } from "../dist/nxi/mfd-draw.js";
import { runwayHeading } from "../dist/nxi/map-draw.js";
import { surfaceName } from "../dist/nxi/mfd-pages/page.js";
import { MAP_PAGES, vsdScales } from "../dist/nxi/mfd-pages/map.js";

test("titles take an en dash with spaces, except the NRST group's hyphen; System Setup is page 1", () => {
  assert.equal(NXI_TITLES.NavigationMap, "Map – Navigation Map");
  assert.equal(NXI_TITLES.ActiveFlightPlanNarrow, "FPL – Active Flight Plan");
  assert.equal(NXI_TITLES.SystemSetup, "Aux – System Setup 1");
  assert.equal(NXI_TITLES.NearestAirports, "NRST - Nearest Airports");
  assert.equal(NXI_PAGE_NAMES.SystemSetup, "System Setup");
  assert.equal(NXI_PAGE_NAMES.TrafficMap, "Traffic Map");
  assert.equal(NXI_PAGE_NAMES.NearestVOR, "Nearest VOR");
});

test("Engine, Lean and System are indicator keys: the view shown has its pill on", () => {
  const c = new MfdController({ later: () => () => {} }, NXI_MFD);
  c.ui.menu = "lean";
  const [e, l, s] = c.softkeys();
  assert.deepEqual([e.pill, l.pill, s.pill], [true, true, true]);
  assert.deepEqual([!!e.lit, !!l.lit, !!s.lit], [false, true, false]);
});

test("a dial's arc is symmetric, 105 degrees each side of up, with its end values under the ends", () => {
  const m = dial(0, 0, GAUGES_172S.rpm, 2400);
  const [, y1, y2] = m.match(/<path d="M[\d.]+ ([\d.]+)A63 63 0 1 1 [\d.]+ ([\d.]+)"/);
  assert.equal(y1, y2);
  assert.ok(Math.abs(+y1 - (67 + 63 * Math.cos((75 * Math.PI) / 180))) < 0.1);
  assert.match(m, />0<\/text>/);
  assert.match(m, />2700<\/text>/);
  assert.match(m, /font-size="30"[^>]*>2400</);
});

test("an airport's runway line follows its longest runway; surfaces read hard or turf", () => {
  assert.equal(runwayHeading({ runways: [{ id: "03/21", length: 4000 }, { id: "07R/25L", length: 8208 }] }), 70);
  assert.equal(runwayHeading({ runways: [] }), undefined);
  assert.equal(surfaceName("ASPH"), "HARD SURFACE");
  assert.equal(surfaceName("TURF"), "TURF SURFACE");
  assert.equal(surfaceName("WATER"), "");
});

test("the traffic map: mode and altitude band boxes, STANDBY across the middle only while standing by", () => {
  const c = new MfdController({ later: () => () => {} }, NXI_MFD);
  c.set({ lat: 33.4, lon: -112, heading: 90 });
  const p = c.page("TrafficMap");
  p.alt = "UNREST";
  const stby = MAP_PAGES.TrafficMap(c, p);
  assert.match(stby, />UNRESTRICTED</);
  assert.match(stby, /font-size="28"[^>]*style="fill:#ffdc24">STANDBY</);
  assert.match(stby, />HDG UP</);
  p.op = true;
  const op = MAP_PAGES.TrafficMap(c, p);
  assert.match(op, />OPERATING</);
  assert.doesNotMatch(op, /font-size="28"/);
  assert.match(op, /stroke-dasharray="4 4"/);
});

test("the VSD: a third of the range in feet, labels every fifth of it, quarters of the range; Inset level and page menu", () => {
  assert.deepEqual(vsdScales(10, 4500), { span: 10000 / 3, step: 1000, bottom: 4500 - 5000 / 3, ticks: ["2.5", "5", "7.5", "10"] });
  assert.equal(vsdScales(0.5, 0).span, 1000);
  assert.equal(vsdScales(0.5, 0).step, 200);
  assert.equal(vsdScales(0.5, 0).bottom, -500);
  assert.equal(vsdScales(100, 0).span, 15000);
  assert.equal(vsdScales(100, 0).bottom, -1000);
  assert.deepEqual(vsdScales(1.5, 0).ticks, ["0.4", "0.8", "1.1", "1.5"]);
  const c = new MfdController({ later: () => () => {} }, NXI_MFD);
  c.set({ lat: 33.4, lon: -112, alt: 4500, selectedAlt: 5500, range: 10 });
  const press = (label) => c.softkeys().find((k) => k.label === label).act();
  c.ui.menu = "map";
  press("Inset");
  press("VSD");
  assert.ok(c.ui.layers.PROFILE);
  assert.deepEqual(c.softkeys().filter((k) => k.label).map((k) => [k.label, !!k.lit]), [["Off", false], ["VSD", true], ["VSD TRK", false], ["Back", false]]);
  const m = MAP_PAGES.NavigationMap(c, c.page("NavigationMap"));
  assert.match(m, />10NM</);
  assert.match(m, />TRK</);
  assert.match(m, /stroke="#00ffff" stroke-width="2" stroke-dasharray="8 6"/);
  assert.equal(c.profile.pageMenus.NavigationMap(c.page("NavigationMap"), c).at(-1).label, "Hide VSD");
  press("Off");
  assert.ok(!c.ui.layers.PROFILE);
  assert.doesNotMatch(MAP_PAGES.NavigationMap(c, c.page("NavigationMap")), />TRK</);
});

test("the page menu scrolls past 17 options to keep the cursor's option shown", async () => {
  const { pageMenu } = await import("../dist/nxi/mfd-draw.js");
  const items = Array.from({ length: 19 }, (_, i) => ({ text: `Option ${i + 1}` }));
  const m = pageMenu(items, 18);
  assert.match(m, />Option 19</);
  assert.doesNotMatch(m, />Option 1</);
});
