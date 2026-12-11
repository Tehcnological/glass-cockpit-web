// The NXi PFD's softkeys on PfdController, headless: the guide's levels, the layout radio group, the transponder.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PfdController } from "../dist/pfd-controller.js";
import { NXI, nxiUi } from "../dist/nxi/profile.js";

function make() {
  const pfd = new PfdController({ startup: 0, now: () => 0, later: () => () => {} }, NXI);
  pfd.set({});
  const S = (n) => pfd.input({ control: "SOFTKEY", value: n });
  const labels = () => pfd.softkeys().map((k) => k.label);
  return { pfd, S, labels };
}

test("the top level is the guide's, Back and Alerts close every level", () => {
  const { pfd, S, labels } = make();
  assert.deepEqual(labels(), ["CAS", "Map/HSI", "TFC Map", "PFD Opt", "OBS", "CDI", "ADF/DME", "XPDR", "Ident", "TMR/REF", "Nearest", "Alerts"]);
  S(4);
  assert.deepEqual(labels().slice(0, 6), ["SVT", "DME", "Bearing 1", "Bearing 2", "STD Baro", "More Opts"]);
  assert.deepEqual(labels().slice(10), ["Back", "Alerts"]);
  S(6); // More Opts
  assert.deepEqual(labels().slice(0, 3), ["Wind", "ALT Units", "STD Baro"]);
  S(11);
  assert.equal(pfd.ui.menu, "pfdopt");
  S(11);
  assert.equal(pfd.ui.menu, "top");
});

test("Layout keys are a radio group and pick the inset or HSI map", () => {
  const { pfd, S, labels } = make();
  S(2); S(1); // Map/HSI > Layout
  assert.deepEqual(labels().slice(0, 3), ["Map Off", "Inset Map", "HSI Map"]);
  const lit = () => pfd.softkeys().slice(0, 3).map((k) => !!k.lit);
  assert.deepEqual(lit(), [true, false, false]);
  S(2);
  assert.deepEqual(lit(), [false, true, false]);
  assert.equal(pfd.ui.inset, true);
  S(3);
  assert.deepEqual(lit(), [false, false, true]);
  assert.equal(nxiUi(pfd).layout, "hsi");
  assert.equal(pfd.ui.inset, false);
});

test("Bearing keys show their source as a value; transponder modes are named as on the NXi", () => {
  const { pfd, S, labels } = make();
  S(4);
  assert.equal(pfd.softkeys()[2].value, "Off");
  S(3);
  assert.equal(pfd.softkeys()[2].value, "NAV1");
  S(11);
  S(8); // XPDR
  assert.deepEqual(labels().slice(2, 9), ["Standby", "On", "ALT", "", "VFR", "Code", "Ident"]);
  S(3);
  assert.equal(pfd.state.xpdr.mode, "STBY");
});

test("the engine softkeys read in mixed case in reversionary mode", () => {
  const { pfd, S, labels } = make();
  pfd.set({ reversionary: true });
  assert.equal(labels()[0], "Engine");
  S(1);
  assert.deepEqual(labels().slice(0, 3), ["Engine", "Lean", "System"]);
  S(2);
  assert.deepEqual(labels().slice(4, 6), ["Cyl Slct", "Assist"]);
});

test("ADF/DME window: with an ADF radio the outer knob moves to ADF, the inner tunes its standby, ENT swaps", () => {
  const changes = [];
  const pfd = new PfdController({ startup: 0, now: () => 0, later: () => () => {}, onChange: (p) => changes.push(p) }, NXI);
  pfd.set({ radios: { ...pfd.state.radios, adf: { active: 362, standby: 1799 } } });
  pfd.ui.window = "DME";
  const fms = (control, value) => pfd.input({ control, value });
  fms("FMS_INNER", 1);
  assert.equal(pfd.ui.dmeSource, "NAV2"); // the cursor starts on DME
  fms("FMS_OUTER", 1);
  assert.equal(pfd.windowView().field, "adf");
  fms("FMS_INNER", 1);
  assert.equal(pfd.state.radios.adf.standby, 190); // wraps past 1799
  pfd.input({ control: "ENT", value: 1 });
  assert.deepEqual(pfd.state.radios.adf, { active: 190, standby: 362 });
  assert.ok(changes.some((p) => p.radios?.adf));
});

test("the classic profile leaves a supplied ADF alone: the DME window's knobs pick the NAV source only", async () => {
  const { CLASSIC } = await import("../dist/profiles/classic.js");
  const pfd = new PfdController({ startup: 0, now: () => 0, later: () => () => {} }, CLASSIC);
  pfd.set({ radios: { ...pfd.state.radios, adf: { active: 362, standby: 400 } } });
  pfd.ui.window = "DME";
  pfd.input({ control: "FMS_OUTER", value: 1 });
  assert.equal(pfd.windowView().field, "dme");
  pfd.input({ control: "FMS_INNER", value: 1 });
  pfd.input({ control: "ENT", value: 1 });
  assert.deepEqual(pfd.state.radios.adf, { active: 362, standby: 400 });
  assert.equal(pfd.ui.dmeSource, "NAV2");
});
