// Three-digit angle readouts as the G1000 trainer shows them: north is 360, and the heading box ignores changes under 0.7°.
import { test } from "node:test";
import assert from "node:assert/strict";
import { deg3, steady } from "../dist/page.js";

test("north reads 360, never 000", () => {
  assert.equal(deg3(0), "360°");
  assert.equal(deg3(360), "360°");
  assert.equal(deg3(359.6), "360°");
  assert.equal(deg3(0.4), "360°");
  assert.equal(deg3(5), "005°");
  assert.equal(deg3(-10), "350°");
});

test("the heading box holds its value until the heading moves 0.7° or more", () => {
  assert.equal(steady(null, 90.2, 0.7), 90.2);
  assert.equal(steady(90.2, 90.8, 0.7), 90.2);
  assert.equal(steady(90.2, 91, 0.7), 91);
  assert.equal(steady(359.8, 0.3, 0.7), 359.8); // across north
  assert.equal(steady(359.8, 0.6, 0.7), 0.6);
});
