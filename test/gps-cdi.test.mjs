import { test } from "node:test";
import assert from "node:assert/strict";
import { GpsCdi, GPS_MESSAGES, approachWidth, cdiDots, terminal } from "../dist/gps-cdi.js";

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg ?? ""} ${a} != ${b}`);
// One cycle flying `nm` at 120 kt.
const fly = (c, input, nm) => c.update({ xtk: 0, gs: 120, dt: (nm * 3600) / 120, ...input });

test("full scale by phase, and dots from cross-track", () => {
  const c = new GpsCdi();
  for (const [phase, fs] of [[0, 4], [3, 0.3]]) assert.equal(c.update({ phase, xtk: 0, gs: 120, dt: 1 }).fullScale, fs);
  assert.equal(cdiDots(0.5, 1), 1);
  assert.equal(cdiDots(-2, 2), -2);
  assert.equal(c.update({ phase: 3, xtk: 0.15, gs: 120, dt: 1 }).dots, 1);
});

test("en route to terminal ramps linearly over 1 nm flown", () => {
  const c = new GpsCdi();
  fly(c, { phase: 1 }, 0);
  near(fly(c, { phase: 2 }, 0.25).fullScale, 1.75);
  near(fly(c, { phase: 2 }, 0.5).fullScale, 1.25);
  assert.equal(fly(c, { phase: 2 }, 0.245).fullScale, 1, "snaps to 1.0 within 0.01");
  assert.equal(fly(c, { phase: 2 }, 5).fullScale, 1);
  near(fly(c, { phase: 1 }, 0.5).fullScale, 1.5, "and back out");
  const d = new GpsCdi();
  fly(d, { phase: 2 }, 5);
  for (let k = 0; k < 10; k++) fly(d, { phase: 1 }, 0.001);
  near(d.fullScale, 1.01, "small steps leave 1.0 too");
});

test("no ramp without a valid ground speed", () => {
  const c = new GpsCdi();
  c.update({ phase: 1, xtk: 0, gs: 120, dt: 1 });
  assert.equal(c.update({ phase: 2, xtk: 0, gs: 2500, dt: 60 }).fullScale, 2);
  assert.equal(c.update({ phase: 2, xtk: 0, gs: NaN, dt: 60 }).fullScale, 2);
});

test("oceanic to en route ramps from the 2 nm clamp", () => {
  const c = new GpsCdi();
  c.update({ phase: 0, xtk: 0, gs: 120, dt: 1 });
  assert.equal(fly(c, { phase: 1 }, 0.1).fullScale, 2);
});

test("departure is instant; departure to terminal ramps", () => {
  const c = new GpsCdi();
  fly(c, { phase: 1 }, 0);
  assert.equal(fly(c, { phase: 3 }, 0).fullScale, 0.3);
  near(fly(c, { phase: 2 }, 0.5).fullScale, 0.65);
});

test("approach width: 2 degrees over final plus 3048 m, at most 0.3 nm", () => {
  near(approachWidth(0), (Math.tan(Math.PI / 90) * 3048) / 1852);
  near(approachWidth(0.5), (Math.tan(Math.PI / 90) * (0.5 * 1852 + 3048)) / 1852);
  assert.equal(approachWidth(20), 0.3);
});

test("approach ramps from 1.0 nm to the approach width over the 2 nm before the FAF", () => {
  const c = new GpsCdi();
  fly(c, { phase: 2 }, 0);
  assert.equal(c.update({ phase: 4, xtk: 0, gs: 120, dt: 1, fafNm: 5, approachWidth: 0.3 }).fullScale, 1);
  near(c.update({ phase: 4, xtk: 0, gs: 120, dt: 1, fafNm: 1, approachWidth: 0.3 }).fullScale, 0.65);
  assert.equal(c.update({ phase: 4, xtk: 0, gs: 120, dt: 1, fafNm: 0.01, approachWidth: 0.3 }).fullScale, 0.3, "within 25 m");
  assert.equal(c.update({ phase: 4, xtk: 0, gs: 120, dt: 1, fafNm: -1, approachWidth: 0.3 }).fullScale, 0.3);
});

test("approach entered inside 2 nm ramps from the current width", () => {
  const c = new GpsCdi();
  fly(c, { phase: 1 }, 0);
  near(c.update({ phase: 4, xtk: 0, gs: 120, dt: 1, fafNm: 1, approachWidth: 0.3 }).fullScale, 2);
  near(c.update({ phase: 4, xtk: 0, gs: 120, dt: 1, fafNm: 0.5, approachWidth: 0.3 }).fullScale, 1.15);
});

test("a selected GPS CDI caps the scale at once and tightens the phase", () => {
  const c = new GpsCdi();
  fly(c, { phase: 1 }, 0);
  assert.deepEqual([fly(c, { phase: 1, selected: 3 }, 0).phase, c.fullScale], [3, 0.3]);
  const d = new GpsCdi();
  fly(d, { phase: 0 }, 0);
  assert.equal(fly(d, { phase: 0, selected: 2 }, 0).fullScale, 1, "oceanic capped to 1.0 nm");
  assert.equal(fly(c, { phase: 4, selected: 2, fafNm: 5 }, 0).phase, 4, "the automatic phase when tighter");
  assert.equal(fly(c, { phase: 1, selected: 4 }, 0).phase, 1, "4 is not a selection");
});

test("terminal within 30 nm, en route beyond 31 nm", () => {
  assert.equal(terminal(false, 30), true);
  assert.equal(terminal(false, 30.5), false);
  assert.equal(terminal(true, 30.5), true);
  assert.equal(terminal(true, 31.1), false);
});

test("GPS messages in the trainer's words", () => {
  assert.equal(GPS_MESSAGES.gpsLost, "Loss of GPS navigation. Abort approach.");
  assert.equal(GPS_MESSAGES.raimUnavailable, "RAIM is not available from FAF to MAP waypoints.");
});
