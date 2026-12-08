// Hold At Waypoint and Hold At Present Position (Pilot's Guide): the hold window, the hold leg in the plan, its
// racetrack and sequencing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FplTool, holdDistance, holdLabel, holdTime, toolEnabled } from "../dist/fpl-tools.js";
import { deleteEntry, holdAtPresentPosition, holdAtWaypoint, holdTrack, isHold, resumePatch, sequenceLeg, suspended } from "../dist/nav.js";
import { fplMenu } from "../dist/page-menu.js";
import { symbolPoints } from "../dist/map.js";
import { IdEntry } from "../dist/ui.js";

// Due east along the equator, 60 nm a leg, then north: A (0,0) - B (0,1) - C (0,2) - D (1,2).
const pt = (id, lat, lon, more = {}) => ({ id, type: "FIX", lat, lon, ...more });
const [A, B, C, D] = [pt("A", 0, 0), pt("B", 0, 1), pt("C", 0, 2), pt("D", 1, 2)];
const s = { points: [A, B, C, D], airports: [], route: ["A", "B", "C", "D"], activeLeg: 1, lat: 0, lon: 0.5, directFrom: null, vtf: false, magVar: 0, track: 45 };
const tool = () => new FplTool(new IdEntry(null, 5));
const near = (a, b, tol = 1e-6) => Math.abs(a - b) < tol;
const H = { course: 90, turn: "R", time: 1 };

test("hold at waypoint: a hold leg after the fix, at the fix's position", () => {
  const p = holdAtWaypoint(s, 2, H); // at C, B active
  assert.equal(p.route.length, 5);
  const h = p.route[3];
  assert.ok(isHold(h));
  assert.equal(h.id, "C");
  assert.ok(near(h.lat, 0) && near(h.lon, 2));
  assert.deepEqual(h.hold, H);
  assert.equal(p.activeLeg, 1, "inserted after the active waypoint: it stays");
  assert.equal(holdAtWaypoint(s, 0, H).activeLeg, 2, "inserted before: the active waypoint moves down one");
  // Holding again at the same fix replaces the hold.
  const again = holdAtWaypoint({ ...s, route: p.route }, 2, { course: 270, turn: "L", distance: 4 });
  assert.equal(again.route.length, 5);
  assert.deepEqual(again.route[3].hold, { course: 270, turn: "L", distance: 4 });
});

test("the hold window: course into the fix, right turns, 1 minute legs; LOAD? inserts the hold", () => {
  const t = tool();
  t.open("Hold At Waypoint", s, 2);
  const rows = t.rows(s);
  assert.equal(rows[0].label, "HOLD AT WAYPOINT");
  assert.equal(rows.find((r) => r.label === "WAYPOINT").value, "C");
  assert.equal(rows.find((r) => r.label === "COURSE").value, "090°", "B to C is due east");
  assert.ok(rows.find((r) => r.label === "COURSE").cur);
  assert.equal(rows.find((r) => r.label === "TURN").value, "RIGHT");
  assert.equal(rows.find((r) => r.label === "LEG").value, "TIME");
  assert.equal(rows.find((r) => r.label === "TIME").value, "1:00");
  assert.equal(rows[3].value, "INBOUND");
  t.fms(s, false, -5); // 085
  assert.deepEqual(t.ent(s), { close: false });
  t.ent(s); // INBOUND
  t.fms(s, false, 1); // LEFT
  t.ent(s);
  t.ent(s); // TIME
  t.fms(s, false, 1); // 1:30
  assert.equal(t.rows(s).find((r) => r.label === "TIME").value, "1:30");
  t.ent(s);
  assert.ok(t.rows(s).at(-1).cur && t.rows(s).at(-1).label === "LOAD?");
  const want = holdAtWaypoint(s, 2, { course: 85, turn: "L", time: 1.5 });
  assert.deepEqual(t.ent(s), { patch: want, close: true });
});

// The trainer: leg time 0:30 to 9:59, distance 1.0 to 99.9 nm, defaults by altitude.
test("the hold window: time 0:30 to 9:59, or distance to 99.9 nm; the large knob moves the cursor", () => {
  const t = tool();
  t.open("Hold At Waypoint", s, 2);
  t.fms(s, true, 4); // to the leg value
  t.fms(s, false, -5);
  assert.equal(t.rows(s).find((r) => r.label === "TIME").value, "0:30");
  t.fms(s, false, 40);
  assert.equal(t.rows(s).find((r) => r.label === "TIME").value, "9:59");
  t.fms(s, false, -1);
  assert.equal(t.rows(s).find((r) => r.label === "TIME").value, "9:30", "back on the half minute below the cap");
  t.fms(s, false, 1);
  t.fms(s, true, -1);
  t.fms(s, false, 1); // DIST
  assert.equal(t.rows(s).find((r) => r.label === "LEG").value, "DIST");
  assert.equal(t.rows(s).find((r) => r.label === "DISTANCE").value, "4.0NM", "the default below 6,500 ft");
  t.fms(s, true, 1);
  t.fms(s, false, 3);
  t.fms(s, true, 1);
  const h = t.ent(s).patch.route[3].hold;
  assert.equal(h.distance, 7);
  assert.equal(h.time, undefined);
  t.open("Hold At Waypoint", s, 2);
  t.fms(s, true, 3);
  t.fms(s, false, 1);
  t.fms(s, true, 1);
  t.fms(s, false, 200);
  assert.equal(t.rows(s).find((r) => r.label === "DISTANCE").value, "99.9NM");
});

test("the hold window's defaults by altitude, and OUTBOUND keeps the same hold", () => {
  assert.deepEqual([holdTime(0), holdTime(14000), holdTime(14001)], [1, 1, 1.5]);
  assert.deepEqual([6499, 6500, 14499, 20499, 26499, 34499, 38499, 44499, 46499, 46500].map(holdDistance), [4, 6, 6, 10, 11, 12, 13, 14, 15, 16]);
  const t = tool();
  const high = { ...s, alt: 16000 };
  t.open("Hold At Waypoint", high, 2);
  assert.equal(t.rows(high).find((r) => r.label === "TIME").value, "1:30");
  t.ent(high);
  t.fms(high, false, 1); // OUTBOUND
  assert.deepEqual([t.rows(high)[2].value, t.rows(high)[3].value], ["270°", "OUTBOUND"]);
  for (let i = 0; i < 4; i++) t.ent(high);
  assert.deepEqual(t.ent(high).patch.route[3].hold, { course: 90, turn: "R", time: 1.5 });
});

test("CLR or MENU closes the hold window without a change", () => {
  const t = tool();
  t.open("Hold At Waypoint", s, 2);
  assert.equal(t.clr(), true);
});

test("hold at present position: a user waypoint here, direct to it, the hold after it on the current track", () => {
  const t = tool();
  t.open("Hold At Present Position", s);
  const rows = t.rows(s);
  assert.equal(rows[0].label, "HOLD AT P.POS");
  assert.equal(rows.find((r) => r.label === "COURSE").value, "045°", "the current track");
  for (let i = 0; i < 5; i++) t.ent(s);
  const r = t.ent(s);
  assert.equal(r.close, true);
  assert.deepEqual(r.patch, holdAtPresentPosition(s, { course: 45, turn: "R", time: 1 }));
  const p = r.patch;
  const w = p.points.at(-1);
  assert.equal(p.points.length, s.points.length + 1, "added to points, reported through onChange");
  assert.ok(near(w.lat, 0) && near(w.lon, 0.5));
  assert.match(w.id, /^PPOS\d$/);
  assert.deepEqual(p.route, ["A", w.id, { ...w, hold: { course: 45, turn: "R", time: 1 } }, "B", "C", "D"]);
  assert.equal(p.activeLeg, 1);
  assert.deepEqual(p.directFrom, { lat: 0, lon: 0.5 });
  assert.equal(p.susp, false, "a direct-to ends SUSP");
  const empty = holdAtPresentPosition({ ...s, route: [], activeLeg: 1 }, H);
  assert.equal(empty.route.length, 2);
  assert.equal(empty.activeLeg, 0);
});

test("the PFD falls back to the heading for present position's course", () => {
  const t = tool();
  const pfd = { ...s, track: undefined, heading: 200 };
  t.open("Hold At Present Position", pfd);
  assert.equal(t.rows(pfd).find((r) => r.label === "COURSE").value, "200°");
});

// The trainer: Edit Hold, not Remove Hold, on a hold or its fix; the window opens on the hold there.
test("Edit Hold: the label on a hold or its fix, and the window opens on that hold", () => {
  const held = { ...s, route: holdAtWaypoint(s, 2, { course: 270, turn: "L", distance: 7 }).route }; // A B C hold D
  assert.deepEqual([1, 2, 3, 4, null].map((i) => holdLabel(held.route, i)), ["Hold At Waypoint", "Edit Hold", "Edit Hold", "Hold At Waypoint", "Hold At Waypoint"]);
  const t = tool();
  t.open("Hold At Waypoint", held, 3);
  const rows = t.rows(held);
  assert.equal(rows.find((r) => r.label === "WAYPOINT").value, "C");
  assert.deepEqual(["COURSE", "TURN", "LEG", "DISTANCE"].map((l) => rows.find((r) => r.label === l).value), ["270°", "LEFT", "DIST", "7.0NM"]);
  for (let i = 0; i < 5; i++) t.ent(held);
  const p = t.ent(held).patch;
  assert.equal(p.route.length, 5, "replaced, not added");
  assert.deepEqual(p.route[3].hold, { course: 270, turn: "L", distance: 7 });
});

test("which hold options the menu offers", () => {
  assert.ok(!toolEnabled("Hold At Waypoint", s, null), "needs a waypoint under the cursor");
  assert.ok(toolEnabled("Hold At Waypoint", s, 2));
  assert.ok(!toolEnabled("Hold At Waypoint", s, 4), "not on the empty row");
  const held = { ...s, route: holdAtWaypoint(s, 2, H).route };
  assert.ok(toolEnabled("Hold At Waypoint", held, 3), "on a hold: Edit Hold");
  assert.ok(!toolEnabled("Create ATK Offset Waypoint", held, 3), "no along track offset from a hold's zero-length leg");
  assert.ok(toolEnabled("Hold At Present Position", s, null));
  assert.ok(toolEnabled("Hold At Present Position", { ...s, route: [] }, null));
});

test("sequencing: reaching a hold fix makes the hold active, and the plan stays on it", () => {
  const route = holdAtWaypoint(s, 2, H).route; // A B C hold D
  assert.equal(sequenceLeg(route, 1), 2);
  assert.equal(sequenceLeg(route, 2), 3, "C reached: the hold");
  assert.equal(sequenceLeg(route, 3), 3, "the hold stays active");
  assert.equal(sequenceLeg(route, 4), 4, "the last waypoint");
});

test("removing an active hold resumes on the leg after it; deleting a fix deletes its hold", () => {
  const route = holdAtWaypoint(s, 2, H).route;
  assert.deepEqual(deleteEntry({ route, activeLeg: 3, vtf: false }, 3), { route: s.route, activeLeg: 3, vtf: false });
  assert.deepEqual(deleteEntry({ route, activeLeg: 4, vtf: false }, 2), { route: ["A", "B", "D"], activeLeg: 2, vtf: false });
  assert.deepEqual(deleteEntry({ route, activeLeg: 3, vtf: false }, 2), { route: ["A", "B", "D"], activeLeg: 2, vtf: false });
  assert.deepEqual(deleteEntry({ route: s.route, activeLeg: 2, vtf: false }, 1), { route: ["A", "C", "D"], activeLeg: 1, vtf: false });
});

test("inverting the plan drops its holds", () => {
  const route = holdAtWaypoint(s, 2, H).route;
  assert.deepEqual(fplMenu(route, 1).find((o) => o.label === "Invert Flight Plan").patch.route, ["D", "C", "B", "A"]);
});

test("the racetrack: standard rate turns at the groundspeed, legs of the hold's time or distance", () => {
  // Inbound 360 to the fix at (0, 0), right turns, 120 kt: radius 120 / (60 pi) nm, legs 2 nm.
  const { pts, r } = holdTrack({ lat: 0, lon: 0 }, { course: 360, turn: "R", time: 1 }, 0, 120);
  assert.ok(near(r, 120 / (60 * Math.PI)));
  const [f, f2, s2, s1] = pts;
  assert.ok(near(f.lat, 0) && near(f.lon, 0));
  assert.ok(near(f2.lon * 60, 2 * r, 1e-9) && near(f2.lat, 0), "outbound side to the right (east)");
  assert.ok(near(s2.lat * 60, -2, 1e-9) && near(s1.lat * 60, -2, 1e-9) && near(s1.lon, 0));
  const left = holdTrack({ lat: 0, lon: 0 }, { course: 90, turn: "L", distance: 5 }, 0, 120).pts;
  assert.ok(near(left[1].lat * 60, 2 * r, 1e-6), "left of an eastbound inbound is north");
  assert.ok(near(left[3].lon * 60, -5, 1e-6));
});

test("a hold at an approach fix goes with the approach and does not draw the fix twice", () => {
  const faf = pt("FAF", 0, 3, { approach: "RNAV 08", role: "FAF" });
  const route = holdAtWaypoint({ ...s, route: [...s.route, faf] }, 4, H).route;
  assert.equal(route[5].approach, "RNAV 08");
  assert.equal(route[5].role, undefined, "but is not the FAF");
  const m = { points: s.points, route, airspaces: [], range: 10, lat: 0, lon: 0 };
  assert.equal(symbolPoints(m).filter((p) => p.id === "FAF").length, 1);
});

test("an active hold suspends sequencing (SUSP), not in OBS mode", () => {
  const route = holdAtWaypoint(s, 2, H).route; // A B C hold D
  assert.equal(suspended({ ...s, route, activeLeg: 2 }), false, "flying to the fix");
  assert.equal(suspended({ ...s, route, activeLeg: 3 }), true, "the hold active");
  assert.equal(suspended({ ...s, route, activeLeg: 3, obs: true }), false, "not in OBS mode");
  assert.equal(suspended({ ...s, route, activeLeg: 4, susp: true }), false, "a shared susp ends once the hold is not active");
});

test("SUSP at a hold resumes on the leg from the hold fix; with nothing after the hold it keeps holding", () => {
  const route = holdAtWaypoint(s, 2, H).route;
  // directFrom null: the leg into D is drawn from the hold entry, at the fix, and is not a direct-to.
  assert.deepEqual(resumePatch({ route, activeLeg: 3 }), { activeLeg: 4, directFrom: null, vtf: false, susp: false });
  const last = holdAtWaypoint(s, 3, H).route; // A B C D hold
  assert.equal(resumePatch({ route: last, activeLeg: 4 }), null);
});

test("removing the hold while suspended at it resumes on the leg after it and ends SUSP", () => {
  const route = holdAtWaypoint(s, 2, H).route;
  const p = deleteEntry({ route, activeLeg: 3, vtf: false }, 3);
  assert.equal(suspended({ ...s, ...p, susp: true }), false);
});
