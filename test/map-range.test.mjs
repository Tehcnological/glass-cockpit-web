// The navigation map's RANGE steps and default, as on the trainer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_RANGE, RANGES, TRAFFIC_DEFAULT, TRAFFIC_RANGES, declutterOption, rangeLabel, stepRange, trafficRings } from "../dist/map.js";

test("the trainer's 28 ranges, 500 ft to 2000 nm", () => {
  assert.equal(RANGES.length, 28);
  assert.deepEqual(RANGES.map(rangeLabel), ["500ft", "800ft", "1000ft", "1500ft", "2000ft", "0.5nm", "0.8nm",
    "1nm", "1.5nm", "2nm", "3nm", "5nm", "8nm", "10nm", "15nm", "20nm", "30nm", "50nm", "80nm", "100nm", "150nm", "200nm",
    "300nm", "500nm", "800nm", "1000nm", "1500nm", "2000nm"]);
});

test("RANGE steps one range at a time and stops at the ends", () => {
  assert.equal(stepRange(5, 1), 8);
  assert.equal(stepRange(5, -1), 3);
  assert.equal(stepRange(1, -1), 5000 / 6076.12);
  assert.equal(stepRange(2000, 1), 2000);
  assert.equal(stepRange(RANGES[0], -1), RANGES[0]);
});

test("the navigation map starts at 5 nm", () => {
  assert.equal(DEFAULT_RANGE, 5);
});

test("the traffic map steps 1 to 40 nm, 6 nm at first, the inner ring a step below", () => {
  assert.deepEqual(TRAFFIC_RANGES, [1, 2, 6, 12, 24, 40]);
  assert.deepEqual(trafficRings(TRAFFIC_DEFAULT), { inner: "2nm", outer: "6nm" });
  assert.deepEqual(trafficRings(0), { inner: null, outer: "1nm" });
  assert.deepEqual(trafficRings(5), { inner: "24nm", outer: "40nm" });
});

test("PAGE MENU's declutter option names the current level", () => {
  assert.deepEqual([0, 1, 2, 3].map(declutterOption),
    ["Declutter", "Declutter (Current DCLTR-1)", "Declutter (Current DCLTR-2)", "Declutter (Current DCLTR-3)"]);
});
