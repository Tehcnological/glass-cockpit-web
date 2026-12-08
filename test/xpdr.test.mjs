// The transponder softkeys as the G1000 trainer does them: VFR toggles, BKSP on nothing cancels, OFF and TEST read STBY.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { XPDR_ENTRY_MS, XPDR_HOLD_MS, vfr, xpdrKey, xpdrModeText } from "../dist/xpdr.js";

const src = ["pfd-controller.ts", "profiles/classic.ts"].map((f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8")).join("\n");

test("VFR sets 1200, and again restores the code it replaced", () => {
  const a = vfr("4521", null);
  assert.deepEqual(a, { code: "1200", saved: "4521" });
  assert.deepEqual(vfr(a.code, a.saved), { code: "4521", saved: null });
  assert.deepEqual(vfr("1200", null), { code: "1200", saved: null }); // nothing to go back to
});

test("four digits set the code; BKSP takes one back, and with nothing typed cancels", () => {
  let t = "";
  for (const d of "123") t = xpdrKey(t, d).typed;
  assert.equal(t, "123");
  assert.deepEqual(xpdrKey(t, "BKSP"), { typed: "12" });
  assert.deepEqual(xpdrKey(t, "4"), { typed: null, code: "1234" });
  assert.deepEqual(xpdrKey("", "BKSP"), { typed: null });
});

test("OFF and TEST read STBY in white; ON, ALT, GND in green", () => {
  for (const m of ["OFF", "TEST", "STBY"]) assert.deepEqual(xpdrModeText(m), { text: "STBY", white: true });
  for (const m of ["ON", "ALT", "GND"]) assert.deepEqual(xpdrModeText(m), { text: m, white: false });
});

test("entry times out 10 s after the last key; a choice holds 2 s; BACK and CLR cancel", () => {
  assert.equal(XPDR_ENTRY_MS, 10000);
  assert.equal(XPDR_HOLD_MS, 2000);
  assert.match(src, /this\.now\(\) - u\.xpdrAt > XPDR_ENTRY_MS/);
  assert.doesNotMatch(src, /later\(45/);
  assert.match(src, /k\("BACK", \(\) => c\.xpdrCancel\(\)\)/);
  assert.match(src, /u\.menu === "code" && u\.xpdrEdit !== null\) this\.xpdrCancel\(\)/);
  // An open window answers CLR first (a TOOL question, PROC, DTO), then code entry.
  const clr = src.slice(src.indexOf('case "CLR":'), src.indexOf('case "DTO":'));
  assert.ok(clr.indexOf('u.window === "TOOL"') < clr.indexOf("this.xpdrCancel()"));
});
