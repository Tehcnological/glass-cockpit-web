// The G1000 NXi PFD drawn from a draw state: attitude, tapes, VSI, HSI (360 or HSI map), strip, top bars, popups and
// softkeys, as the G1000 NXi Pilot's Guide shows them (190-03296-00, section 2). This package's own art. The draw state is
// already formatted (strings where the display shows text); nxi/pfd.ts builds it from the PFD's state. DOM-free.
import {
  W, CYAN, MAG, GREEN, YELLOW, NEAR_WHITE, RED, t, g, blanks, pol, ray, sector, notchL, notchR, valUnit, deg3,
  softkeyBar, navBar, comBar, statusBar, dataBox, strip, oatBox, xpdrBox, timeBox, pfdPopup, mapAircraft, mapBox, xpdrEntry,
  failX, flagBox, FLASH, type SoftkeyDraw, type NavBarDraw, type ComBarDraw, type StatusDraw, type PopupDraw,
} from "./kit.js";
import { vsiText } from "../vsi.js";

/** A bearing pointer; `brg` null when the selected source has nothing to point at (dashes, no needle). */
export interface BearingDraw { src: string; ident: string; brg: number | null; dis?: string }
export interface VdevDraw {
  letter: string; ink?: string; mark?: "chevron" | "diamond" | "preview" | "pentagon" | "nogp";
  /** Dots, + when the path is above the aircraft. */ dev?: number;
  /** Dots either side: the acceptable window. */ limits?: number; warn?: boolean; preview?: number;
}
export interface PfdDraw {
  pitch: number; roll: number; slip: number;
  /** Flight director command relative to the aircraft, degrees: pitch above the symbol, roll right of it; null hides it. */ fd: { pitch: number; roll?: number } | null;
  ias: number; iasTrend: number; refIas: number | null; tas: number | null; /** Overspeed: MAXSPD flashes yellow in the reference box. */ maxspd?: boolean;
  /** [label, knots], lowest first. */ vspeeds: [string, number][];
  /** [from, to, fill, half width]. */ bands: [number, number, string, boolean?][];
  alt: number; selAlt: number | null; baro: string | null; baroUnit: string;
  /** Predicted altitude change over 6 seconds, feet; absent: worked out from `vs`. */ altTrend?: number;
  /** Unusual attitude: the selected altitude, HDG and CRS boxes, OAT, transponder and clock are left off. */ ua?: boolean;
  mins: { src: string; alt: number; fill?: string } | null;
  selAltAlert?: "inverse" | "yellow" | null; vnavTarget?: number | null; vdev?: VdevDraw | null; marker?: "O" | "M" | "I" | null;
  vs: number; selVs: number | null; rvs?: number | null;
  hdg: number; selHdg: number; trk: number; turn: number;
  cdi: { src: string; mode?: string; crs: number; dev: number; toFrom: "TO" | "FROM" | null; flag?: string; dr?: boolean; devInk?: string; crsLabel?: string };
  brg1: BearingDraw | null; brg2: BearingDraw | null;
  nav: NavBarDraw; com: ComBarDraw; status: StatusDraw;
  oat: number; oatX?: number;
  xpdr: { code: string; mode: string; fill: string; entry?: string | null; fms?: boolean };
  tmr: string; lcl: string;
  softkeys: SoftkeyDraw[];
  /** Attitude failed, or the AHRS aligning. */ att?: "fail" | "align" | null; attMsg?: string;
  fail?: { ias?: boolean; alt?: boolean; vsi?: boolean; hdg?: boolean; oat?: boolean; xpdr?: boolean };
  inset?: { body: string; x?: number; y?: number; w?: number; h?: number } | null;
  hsiMap?: { body: string; range?: [string, string] } | null;
  dme?: { src: string; freq: string; dis: string } | null;
  /**
   * Wind (PDF 91), by option: 1 an arrow relative to the nose with speed and true direction, 2 the crosswind arrow and
   * speed, 3 headwind and crosswind arrows with their speeds. `head` + is a headwind, `cross` + from the right, knots.
   */
  wind?: { opt: number; rel: number; spd: N; dir: number; head: number; cross: number } | null;
  /** Meters (ALT Units): the altitude and selected altitude in meters. */ meters?: { alt: number; sel: number | null } | null;
  popups: PopupDraw[];
  /** Markup over the display, under the top bars and softkeys. */ extra?: string;
  /** Markup over the top bars (failure flags, flashing mode boxes). */ top?: string;
}
type N = number | string;

// CDI ink by source: GPS (FMS on the NXi) magenta, VOR and LOC green.
const gpsInk = (src: string) => (src === "GPS" || src === "FMS" ? MAG : GREEN);
/** NAV2's course needle is hollow: every part an outline only, green on a wider black line. */
const isNav2 = (src: string) => /^(VOR|LOC)2$/.test(src);
/** A course needle part: solid with a black outline, or (NAV2) hollow. */
const needle = (d: string, ink: string, hollow: boolean, outline = 1) => hollow
  ? `<path d="${d}" fill="none" stroke="#000000" stroke-width="4.5" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>`
  : `<path d="${d}" fill="${ink}" stroke="#000000" stroke-width="${outline}" stroke-linejoin="round"/>`;
/** Rounded bar x0..x0+w, y0..y0+h as a path (for needle parts). */
const bar = (x: number, y: number, w: number, h: number) => { const q = w / 2;
  return `M${x} ${y + q}A${q} ${q} 0 0 1 ${x + w} ${y + q}V${y + h - q}A${q} ${q} 0 0 1 ${x} ${y + h - q}Z`; };

/** An altitude as hundreds (with its sign) and the last two digits, padded when hundreds lead: 4037 "40" "37", -50 "-" "50". */
export const selAltRuns = <T>(ft: number, f: (big: string, small: string) => T): T => {
  const a = Math.abs(ft), h = Math.trunc(a / 100), last = a % 100;
  return f(`${ft < 0 ? "-" : ""}${h || ""}`, h ? String(last).padStart(2, "0") : String(last));
};

/** The PFD's screen markup (the caller supplies the <svg> and DEFS). */
export function drawPfd(s: PfdDraw): string {
  const F = s.fail ?? {};
  // Attitude center (460, 277); rose center (461, 571), rim 146. The readouts sit on y 278, the VSI zero on 280.
  const CX = 460, AY = 277, RX = 461, HY = 571, RIM = 146, READ_Y = 278;
  const PX_DEG = 8.5, HZ = AY + s.pitch * PX_DEG;
  const IAS = s.ias, ALT = s.alt, VS = s.vs, HDG = s.hdg, CRS = s.cdi.crs, DEV = s.cdi.dev;
  const iasY = (kt: number) => READ_Y - (kt - IAS) * 5.5, altY = (ft: number) => READ_Y - (ft - ALT) * 0.56, vsY = (fpm: number) => 280 - fpm * 0.065;
  // Roll turns the sky, ladder and roll scale about the attitude center (sky pointer).
  const bank = (body: string) => s.roll ? `<g transform="rotate(${-s.roll} ${CX} ${AY})">${body}</g>` : body;

  let m = "";

  if (s.att) m += g("attitude-off", `<rect width="${W}" height="768" fill="#000000"/>`);
  else m += g("attitude", s.roll
    ? bank(`<rect x="${-W}" y="${-W}" width="${3 * W}" height="${HZ + W}" fill="url(#nxi-sky)"/><rect x="${-W}" y="${HZ}" width="${3 * W}" height="${2 * W}" fill="#402000"/>` +
      `<path d="M${-W} ${HZ}H${2 * W}" stroke="#ffffff" stroke-width="2"/>`)
    : `<rect width="${W}" height="${HZ}" fill="url(#nxi-sky)"/><rect y="${HZ}" width="${W}" height="${768 - HZ}" fill="#402000"/>` +
      `<path d="M0 ${HZ}H${W}" stroke="#ffffff" stroke-width="2"/>`);

  // Pitch ladder: marks every 2.5 degrees, labels on the 10s, inside an upright window.
  let lad = "";
  const p0 = Math.ceil((s.pitch - 14.5) / 2.5) * 2.5;
  for (let p = p0; p <= p0 + 32.5; p += 2.5) {
    if (p === 0) continue;
    const y = HZ - p * PX_DEG, len = p % 10 === 0 ? 108 : p % 5 === 0 ? 54 : 28;
    lad += `<path d="M${CX - len / 2} ${y}h${len}" stroke="#ffffff" stroke-width=".5"/>`;
    if (p % 10 === 0) lad += [CX - len / 2 - 17, CX + len / 2 + 15].map((x) =>
      `<text x="${x}" y="${y + 6}" font-size="20" font-weight="bold" text-anchor="middle" style="fill:#ffffff;stroke:#000000;stroke-width:2;paint-order:stroke">${Math.abs(p)}</text>`).join("");
  }
  // Extreme pitch chevrons (PDF 109): red, pointing at the horizon, from 50 degrees up and 30 down.
  let chev = "";
  for (let p = p0; p <= p0 + 32.5; p += 2.5) if (p % 10 === 0 && (p >= 50 || p <= -30)) chev += pitchChevron(CX, HZ, PX_DEG, p);
  if (!s.att) m += g("pitch-ladder", `<g clip-path="url(#nxi-clip-ladder)">${bank(lad + chev)}</g>`);

  // Roll scale: a band at radius 192 about a point 10 below the attitude center, ticks 2 wide out from it (14 long, 28 at 30
  // and 60), the zero triangle on top; fixed roll pointer and slip/skid.
  const RCY = AY + 10, RR = 192;
  let roll = `M${pol(CX, RCY, RR, -60)}A${RR} ${RR} 0 0 1 ${pol(CX, RCY, RR, 60)}`;
  for (const a of [10, 20, 30, 45, 60]) for (const sg of [-1, 1]) roll += ray(CX, RCY, RR + 1, RR + 1 + (a % 30 === 0 ? 28 : 14), sg * a);
  m += g("roll-scale",
    bank(`<path d="${roll}" fill="none" stroke="#000000" stroke-width="3"/><path d="${roll}" fill="none" stroke="#ffffff" stroke-width="2"/>` +
    `<path d="M${CX - 10} ${RCY - RR - 21}h20L${CX} ${RCY - RR - 1}Z" fill="#ffffff" stroke="#000000" stroke-width=".5"/>`) +
    `<path d="M${CX} ${RCY - RR + 1}l10 20h-20Z" fill="#ffffff" stroke="#000000" stroke-width=".5"/>` +
    (s.att ? "" : `<path d="M${CX + s.slip - 12.5} ${RCY - RR + 26}h25l2.5 6h-30Z" fill="#ffffff" stroke="#000000" stroke-width=".5"/>`));

  // Flight director: magenta wedges over the wings, 7 units per degree of command.
  if (s.fd && !s.att) m += g("flight-director",
    `<g transform="translate(0 ${-s.fd.pitch * 7})${s.fd.roll ? ` rotate(${s.fd.roll} ${CX} ${AY})` : ""}">` + [1, -1].map((sg) =>
      `<path d="M${CX} ${AY}L${CX + sg * 120} ${AY + 30}H${CX + sg * 134}V${AY + 21}Z" fill="${MAG}" stroke="#000000" stroke-width=".5"/>`).join("") + `</g>`);

  // Aircraft symbol: swept delta, each wing bright outside and dark inside; horizon reference bars.
  // Each wing two triangles with their own outlines: bright from the tip back to 85 out, dark from 85 to 66 out.
  const wing = (sg: number) => `<path d="M${CX} ${AY}L${CX + sg * 120} ${AY + 30}H${CX + sg * 85}Z" fill="#ffff00" stroke="#000000" stroke-width=".5"/>` +
    `<path d="M${CX} ${AY}L${CX + sg * 85} ${AY + 30}H${CX + sg * 66}Z" fill="#988c00" stroke="#000000" stroke-width=".5"/>`;
  const refBar = (x: number, sg: number) => `<path d="M${x} ${AY - 4}H${x + sg * 42}L${x + sg * 45} ${AY}H${x}Z" fill="#ffff00"/>` +
    `<path d="M${x} ${AY}H${x + sg * 45}L${x + sg * 42} ${AY + 4}H${x}Z" fill="#988c00"/>` +
    `<path d="M${x} ${AY - 4}H${x + sg * 42}L${x + sg * 45} ${AY}L${x + sg * 42} ${AY + 4}H${x}Z" fill="none" stroke="#000000"/>`;
  m += g("aircraft-symbol", wing(1) + wing(-1) + refBar(255, 1) + refBar(665, -1));
  if (s.att === "fail") m += g("att-fail", failX(255, 75, 415, 315));
  if (s.att === "align") m += g("att-align",
    `<text x="${CX}" y="${AY - 40}" font-size="25" text-anchor="middle" style="fill:#ffffff;stroke:#000000;stroke-width:3;paint-order:stroke">${s.attMsg ?? "AHRS ALIGN: Keep Wings Level"}</text>`);

  // Airspeed column: tape from y 113 to 471 (the inset map's top) with its own rounded top; with a reference speed (or MAXSPD) the reference box sits
  // on top of it and the two read as one frame.
  const refOn = !!(s.refIas || s.maxspd);
  const tapeFill = refOn ? "M155 113H240V471H165A10 10 0 0 1 155 461Z" : "M165 113H240V471H165A10 10 0 0 1 155 461V123A10 10 0 0 1 165 113Z";
  const tapeEdge = refOn ? "M155 113V461A10 10 0 0 0 165 471H240" : "M240 113H165A10 10 0 0 0 155 123V461A10 10 0 0 0 165 471H240";
  const iasFrame = `<path d="${tapeFill}" fill="url(#nxi-tape)"/><path d="${tapeEdge}" fill="none" stroke="#646464"/>`;
  let ias = iasFrame;
  const band = (k1: number, k2: number, fill: string, half?: boolean) => `<rect x="${half ? 235 : 230}" y="${iasY(k2)}" width="${half ? 5 : 10}" height="${(k2 - k1) * 5.5}" fill="${fill}"/>`;
  let tape = s.bands.map(([k1, k2, fill, half]) => band(k1, k2, fill, half)).join("");
  for (let kt = Math.ceil((IAS - 35) / 5) * 5; kt <= IAS + 35; kt += 5) {
    if (kt < 20) continue;
    const y = iasY(kt), major = kt % 10 === 0;
    tape += `<path d="M${240 - (major ? 21 : 10)} ${y}H240" stroke="#ffffff" stroke-width="2"/>`;
    // The readout box hides the numbers it covers; no partial digits beside its narrow left part.
    if (major && Math.abs(y - READ_Y) > 40) tape += t(210, y + 7, kt, 21, "#ffffff", "end", "dg");
  }
  ias += `<g clip-path="url(#nxi-clip-ias-tape)">${tape}</g>`;
  // Trend vector: the speed in 6 seconds.
  if (s.iasTrend) ias += `<rect x="241" y="${iasY(IAS + Math.max(s.iasTrend, 0))}" width="6" height="${Math.abs(s.iasTrend) * 5.5}" fill="${MAG}" stroke="#ffffff"/>`;
  // Readout. shortcut: whole knots only (the ones drum does not roll between digits).
  const kt = Math.max(0, Math.round(IAS)), ones = kt % 10, hund = Math.floor(kt / 100), tens = Math.floor(kt / 10) % 10;
  // Readout box, 63 tall about y 278: body 38 tall, the ones' section 61 tall, the pointer stopping 4 short of the bands.
  ias += `<path d="M154 259H202Q204 259 204 257V247.5H224.5Q226.5 247.5 226.5 249.5V272.5L237 278L226.5 283.5V306.5Q226.5 308.5 224.5 308.5H204V299Q204 297 202 297H154Z" fill="#000000" stroke="#ffffff"/>` +
    `<rect x="161.5" y="260.5" width="20" height="35" fill="url(#nxi-digit)"/><rect x="183.5" y="260.5" width="20" height="35" fill="url(#nxi-digit)"/>` +
    `<rect x="205.5" y="248.5" width="20" height="59" fill="url(#nxi-digit)"/>` +
    (hund ? t(171.5, 287, hund, 26, "#ffffff", "middle", "dg") : "") + (hund || tens ? t(193.5, 287, tens, 26, "#ffffff", "middle", "dg") : "") +
    `<g clip-path="url(#nxi-clip-ias-ones)">${[(ones + 1) % 10, ones, (ones + 9) % 10].map((d, i) => t(215.5, 261 + i * 26, d, 26, "#ffffff", "middle", "dg")).join("")}` +
    `<rect x="205.5" y="248.5" width="20" height="59" fill="url(#nxi-roll)"/></g>`;
  if (F.ias) m += g("ias-fail", iasFrame + failX(155, 113, 85, 330));
  else m += g("ias-tape", ias);

  if (s.refIas && !F.ias) m += g("ref-bug", `<g clip-path="url(#nxi-clip-ias-tape)"><path d="${notchL(228, iasY(s.refIas) - 10, 12, 20)}" fill="${CYAN}" stroke="#505050"/></g>`);
  if (refOn) m += g("ref-speed",
    `<path d="M155 113V92A10 10 0 0 1 165 82H240V113" fill="#000000" fill-opacity=".83" stroke="#646464"/>` +
    (s.maxspd ? t(197.5, 104, "MAXSPD", 18, YELLOW, "middle", FLASH) : `<path d="${notchL(161, 89, 8, 16)}" fill="${CYAN}"/>` + valUnit(206, 103, s.refIas!, 17, "KT", 12, CYAN, "middle", "dg")));

  // V-speed tags at their speeds, on-tape speeds only.
  const vtag = (y: number, label: string) => `<path d="M244 ${y}L250 ${y - 7}V${y + 7}Z" fill="#000000"/><rect x="250" y="${y - 7}" width="10" height="14" fill="#000000"/>` +
    t(250.5, y + 5, label, 13, CYAN, "start", "dg");
  if (!F.ias) m += g("vspeeds", s.vspeeds.filter(([, k]) => Math.abs(iasY(k) - READ_Y) <= 165).map(([label, k]) => vtag(iasY(k), label)).join(""));

  m += g("tas-box",
    `<path d="M155 443V461A10 10 0 0 0 165 471H240V443" fill="#000000" fill-opacity=".85" stroke="#303030"/>` +
    (s.tas == null ? "" : t(156, 465, "TAS", 10, "#ffffff", "start", "dg") + valUnit(240, 463, Math.round(s.tas), 17, "KT", 12, "#ffffff", "end", "dg")));

  // Altitude column: selected altitude box, tape, baro box.
  let alt = `<path d="M700 80H800A10 10 0 0 1 810 90V461A10 10 0 0 1 800 471H700" fill="url(#nxi-tape)" stroke="url(#nxi-tape-edge)"/>`;
  let atape = "";
  for (let ft = Math.ceil((ALT - 300) / 20) * 20; ft <= ALT + 300; ft += 20) {
    const y = altY(ft), major = ft % 100 === 0;
    atape += `<path d="M700 ${y}h${major ? 17 : 8}" stroke="#cbcbcb" stroke-width="1.7"/>`;
    // Meters: the metric boxes over the readout and under the selected altitude cover those labels.
    const underMeters = s.meters && ((y > 209 && y < 258) || (s.meters.sel !== null && y > 104 && y < 153));
    // Hundreds of feet, then a smaller "00", each in its own run.
    if (major && Math.abs(y - READ_Y) >= 44 && !underMeters) atape += (ft === 0 ? "" : t(774, y + 9, Math.trunc(ft / 100), 24.5, "#cbcbcb", "end")) + t(798, y + 9, ft === 0 ? "0" : "00", 21, "#cbcbcb", "end");
  }
  // Trend vector: the altitude in 6 seconds; the bugs draw over it.
  const TR = s.altTrend ?? VS / 10;
  if (TR) atape += `<rect x="701" y="${altY(ALT + Math.max(TR, 0))}" width="4" height="${Math.abs(TR) * 0.56}" fill="${MAG}" stroke="#ffffff" stroke-width=".5"/>`;
  // The bugs park at the tape's ends, 300 ft away.
  const park = (ft: number) => altY(Math.max(ALT - 300, Math.min(ALT + 300, ft)));
  if (s.mins) { const minY = park(s.mins.alt);
    atape += `<path d="M705 ${minY}L713 ${minY - 5}V${minY - 19}H716V${minY - 5}L707 ${minY}L716 ${minY + 4}V${minY + 18}H713V${minY + 4}Z" fill="${s.mins.fill ?? CYAN}"/>`; }
  if (s.selAlt != null) atape += `<path d="${notchR(700, park(s.selAlt), 12, 27, 9, 8)}" fill="${CYAN}" stroke="#000000"/>`;
  alt += `<g clip-path="url(#nxi-clip-alt-tape)">${atape}</g>`;
  // Readout: the last two digits roll in 20 ft steps.
  const a = Math.round(ALT / 20) * 20, neg = a < 0, aa = Math.abs(a), last = aa % 100, tenK = Math.floor(aa / 10000), thou = Math.floor(aa / 1000) % 10, hun = Math.floor(aa / 100) % 10;
  // Box: the nose at y 278, the body 37 tall, the rolling section 67 tall; corners rounded 2.
  alt += `<path d="M704 278L712 273.5V259H766Q768 259 768 257V246Q768 244 770 244H800Q802 244 802 246V309Q802 311 800 311H770Q768 311 768 309V298Q768 296 766 296H712V282.5Z" fill="#000000" stroke="#f5f5f5"/>` +
    [716, 734, 752].map((x) => `<rect x="${x}" y="260" width="17" height="35" fill="url(#nxi-digit)"/>`).join("") +
    `<rect x="770" y="245" width="29" height="66" fill="url(#nxi-digit)"/>` +
    (neg ? t(724.5, 287, "-", 26, "#ffffff", "middle") : tenK ? t(724.5, 287, tenK, 26, "#ffffff", "middle") : "") +
    (tenK || thou ? t(742.5, 287, thou, 26, "#ffffff", "middle") : "") +
    t(760.5, 287, hun, 26, "#ffffff", "middle") +
    `<g clip-path="url(#nxi-clip-alt-roll)">${[40, 20, 0, -20, -40].map((d, i) => t(784.5, 235 + i * 26, String((last + d + 100) % 100).padStart(2, "0"), 26, "#ffffff", "middle")).join("")}` +
    `<rect x="770" y="245" width="29" height="66" fill="url(#nxi-roll)"/></g>`;
  if (F.alt) m += g("alt-fail", `<path d="M700 80H800A10 10 0 0 1 810 90V461A10 10 0 0 1 800 471H700" fill="url(#nxi-tape)" stroke="url(#nxi-tape-edge)"/>` + failX(700, 110, 110, 335));
  else m += g("alt-tape", alt);

  // Altitude alerting (PDF 105): black on cyan within 1000 ft, yellow on a deviation.
  const [saBg, saInk] = ({ inverse: [CYAN, "#000000"], yellow: ["#000000", YELLOW] } as Record<string, string[]>)[s.selAltAlert ?? ""] ?? ["#000000", CYAN];
  if (!s.ua) m += g("sel-alt",
    `<path d="M700 110V80H800A10 10 0 0 1 810 90V110" fill="${saBg}" stroke="#606060"/>` +
    `<path d="${notchR(706, 95, 8, 16, 8, 4, 2)}" fill="${saInk}"/>` +
    // Hundreds of feet then the last two digits smaller, as on the tape; a single 0 at zero; dashes with none.
    (s.selAlt == null ? t(790, 104, "----", 24, saInk, "end") : s.selAlt === 0 ? t(790, 104, "0", 20, saInk, "end")
      : selAltRuns(s.selAlt, (big, small) => valUnit(790, 104, big, 24, small, 20, saInk, "end"))));
  // VNAV target altitude (PDF 77), magenta beside the selected altitude box.
  if (s.vnavTarget != null) m += g("vnav-target",
    `<rect x="813" y="80" width="60" height="25" rx="3" fill="#000000" stroke="#606060"/>` + t(843, 100, s.vnavTarget, 20, MAG, "middle"));
  m += g("baro",
    `<path d="M700 441V471H800A10 10 0 0 0 810 461V441" fill="#000000" stroke="#303030"/>` +
    (s.baro == null ? "" : valUnit(755, 463, s.baro, 20, s.baroUnit, 14, CYAN, "middle")));
  if (s.vdev) m += vdevScale(s.vdev);
  // Marker beacon: the letter black on its color, flashing to the color on black (outer 0.8 s, middle 0.35 s, inner 0.25 s).
  if (s.marker) { const c = ({ O: CYAN, M: YELLOW } as Record<string, string>)[s.marker] ?? "#ffffff";
    m += g("marker", `<rect x="672" y="124" width="25" height="23" rx="5" fill="${c}" class="nxi-mk${s.marker}b"/>` +
      `<text x="684.5" y="143" font-size="22" font-weight="bold" text-anchor="middle" fill="#000000" class="nxi-mk${s.marker}t">${s.marker}</text>`); }

  // VSI: the frame funnels in to the zero mark; the pointer box overhangs to the right.
  const vsiFill = `<path d="M808 132H846A10 10 0 0 1 856 142V418A10 10 0 0 1 846 428H808Z" fill="url(#nxi-vsi)"/>`;
  let vsi = vsiFill + `<path d="M808 132H846A10 10 0 0 1 856 142V247L808 280L856 313V418A10 10 0 0 1 846 428H808" fill="none" stroke="url(#nxi-vsi-edge)"/>`;
  for (const fpm of [-2000, -1500, -1000, -500, 500, 1000, 1500, 2000]) {
    const y = vsY(fpm), major = fpm % 1000 === 0;
    vsi += `<path d="M810 ${y}h${major ? 14 : 8}" stroke="#969696" stroke-width="2"/>`;
    if (major) vsi += t(833, y + 7, Math.abs(fpm) / 1000, 20, NEAR_WHITE);
  }
  vsi += `<path d="M826 270L811 280L826 290" fill="none" stroke="${NEAR_WHITE}" stroke-width="2"/>`;
  if (F.vsi) m += g("vsi-fail", vsiFill + failX(808, 132, 48, 296, false));
  else m += g("vsi", vsi);
  // Pointer, stopped just past the scale; readout in 50 fpm steps from 100 fpm.
  const vp = vsY(Math.max(-2250, Math.min(2250, VS)));
  if (!F.vsi) m += g("vsi-pointer",
    `<path d="M810 ${vp - 1}L826 ${vp - 11}H872Q875 ${vp - 11} 875 ${vp - 8}V${vp + 8}Q875 ${vp + 11} 872 ${vp + 11}H826L810 ${vp + 1}Z" fill="#000000"/>` +
    (vsiText(VS) ? t(870, vp + 7, vsiText(VS), 20, "#ffffff", "end", "dg") : ""));
  // Required vertical speed: a magenta chevron, descent only.
  if (s.rvs != null) { const y = vsY(Math.max(-2200, Math.min(0, s.rvs)));
    m += g("rvs", `<path d="M810 ${y - 3}L824 ${y - 12}V${y - 8}L811.6 ${y}L824 ${y + 8}V${y + 12}L810 ${y + 3}Z" fill="${MAG}"/>`); }
  if (s.selVs != null) {
    m += g("sel-vs-bug", `<path d="${notchR(810, vsY(Math.max(-2250, Math.min(2250, s.selVs))), 8, 18, 10, 6, 2)}" fill="${CYAN}" stroke="#000000"/>`);
    m += g("sel-vs", `<rect x="809" y="107" width="80" height="24" rx="5" fill="#001341"/>` + t(849, 126, s.selVs, 20, CYAN, "middle"));
  }

  if (s.hsiMap) m += hsiMapLayout(s);
  else {
    // HSI, 360 layout. Everything on the rose is drawn upright, then turned.
    const rot = (b: number) => `transform="rotate(${b - HDG} ${RX} ${HY})"`;
    let rose = `<circle cx="${RX}" cy="${HY}" r="${RIM}" fill="#000000" fill-opacity=".3"/>`;
    let ticks = "";
    for (let b = 0; b < 360; b += 5) ticks += ray(RX, HY, RIM, RIM - (b % 10 === 0 ? 14 : 8), b);
    rose += `<path d="${ticks}" stroke="#ffffff" stroke-width="2"/>`;
    // A heading failure blanks the labels; the ticks stay.
    for (let b = 0; b < 360 && !F.hdg; b += 30) {
      const card = ({ 0: "N", 90: "E", 180: "S", 270: "W" } as Record<number, string>)[b];
      rose += `<text x="${RX}" y="${HY - RIM + (card ? 36 : 30)}" font-size="${card ? 25 : 19}" text-anchor="middle" transform="rotate(${b} ${RX} ${HY})">${card ?? b / 10}</text>`;
    }
    m += g("rose", `<g ${rot(0)}>${rose}</g>`);

    // On a heading failure the pointers go; the inner ring stays.
    if (s.brg1 || s.brg2) {
      let brg = `<circle cx="${RX}" cy="${HY}" r="78" fill="none" stroke="#ffffff"/>`;
      if (F.hdg) m += g("bearing-pointers", brg);
      else {
      const head = `M${RX} ${HY - 115}V${HY - 108}M${RX - 16} ${HY - 92}L${RX} ${HY - 108}L${RX + 16} ${HY - 92}`;
      if (s.brg1?.brg != null) brg += `<path ${rot(s.brg1.brg)} d="${head}M${RX} ${HY - 108}V${HY - 78}M${RX} ${HY + 79}V${HY + 123}"/>`;
      if (s.brg2?.brg != null) brg += `<path ${rot(s.brg2.brg)} d="${head}M${RX - 5} ${HY - 103}V${HY - 78}M${RX + 5} ${HY - 103}V${HY - 78}` +
        `M${RX - 5} ${HY + 79}V${HY + 115}H${RX + 5}V${HY + 79}M${RX} ${HY + 115}V${HY + 123}"/>`;
      m += g("bearing-pointers", `<g fill="none" stroke="${CYAN}" stroke-width="2">${brg}</g>`);
      }
    }

    // Course pointer, deviation bar, TO/FROM, dots; NAV2's needle hollow (the TO/FROM triangle stays solid).
    const cdiInk = gpsInk(s.cdi.src), tf = s.cdi.toFrom, hollow = isNav2(s.cdi.src);
    m += g("course-pointer",
      `<g ${rot(CRS)}>` +
      needle(`M${RX} ${HY - 132}L${RX + 14.5} ${HY - 117}H${RX + 2.5}V${HY - 67}A2.5 2.5 0 0 1 ${RX - 2.5} ${HY - 67}V${HY - 117}H${RX - 14.5}Z`, cdiInk, hollow) +
      (tf === "TO" ? `<path d="M${RX} ${HY - 72}L${RX + 12} ${HY - 60}H${RX - 12}Z" fill="${cdiInk}" stroke="#000000"/>` : tf === "FROM" ? `<path d="M${RX} ${HY + 72}L${RX + 12} ${HY + 60}H${RX - 12}Z" fill="${cdiInk}" stroke="#000000"/>` : "") +
      needle(bar(RX - 2.5 + DEV, HY - 55, 5, 113), s.cdi.devInk ?? cdiInk, hollow) +
      needle(bar(RX - 2.5, HY + 64, 5, 66), cdiInk, hollow) +
      [-64, -32, 32, 64].map((d) => `<circle cx="${RX + d}" cy="${HY}" r="4" fill="none" stroke="#ffffff"/>`).join("") + `</g>`);

    m += g("hsi-aircraft",
      // Flat-topped nose 23 above center, straight wings to tips 20 out, a flared tail plane 18 wide ending 20 below.
      `<path d="M${RX - 1.5} ${HY - 23}H${RX + 1.5}L${RX + 4} ${HY - 20}V${HY - 10}L${RX + 20} ${HY - 3}V${HY + 1}H${RX + 4}V${HY + 13}L${RX + 9} ${HY + 18}V${HY + 20}` +
      `H${RX - 9}V${HY + 18}L${RX - 4} ${HY + 13}V${HY + 1}H${RX - 20}V${HY - 3}L${RX - 4} ${HY - 10}V${HY - 20}Z" fill="#ffffff"/>` +
      `<g font-weight="bold">${t(400, 536, s.cdi.src, 18, cdiInk)}${s.cdi.mode ? t(484, 536, s.cdi.mode, 18, cdiInk) : ""}` +
      // OBS or SUSP below right of center; DR below left (PDF 282).
      `${s.cdi.flag ? t(484, 636, s.cdi.flag, 18, cdiInk) : ""}</g>` + (s.cdi.dr ? flagBox(406, 632, "DR") : ""));

    if (!F.hdg) m += g("track-bug",
      `<path ${rot(s.trk)} d="M${RX} ${HY - 155}L${RX + 4} ${HY - 146}V${HY - 144}L${RX} ${HY - 135}L${RX - 4} ${HY - 144}V${HY - 146}Z" fill="${MAG}" stroke="#000000"/>`);
    if (!F.hdg) m += g("heading-bug",
      `<path ${rot(s.selHdg)} d="M${RX} ${HY - 133}L${RX + 4} ${HY - 142}H${RX + 11}V${HY - 130}H${RX - 11}V${HY - 142}H${RX - 4}Z" fill="${CYAN}" stroke="#000000"/>`);
    m += g("rose-marks", `<path d="${[-90, -45, 45, 90].map((b) => ray(RX, HY, RIM + 5, RIM + 20, b)).join("")}" stroke="#ffffff" stroke-width="3"/>`);
    // shortcut: the turn trend has no arrowhead past the band.
    const TURN = Math.max(-24, Math.min(24, s.turn));
    m += g("turn-rate",
      `<path d="${sector(RX, HY, RIM, RIM + 25, -22, 22)}" fill="#000000" fill-opacity=".3"/>` +
      `<path d="${[-18, -9, 9, 18].map((b) => ray(RX, HY, RIM + 2, RIM + 17, b)).join("")}" stroke="#ffffff" stroke-width="2"/>` +
      (TURN ? `<path d="${sector(RX, HY, RIM, RIM + 6, Math.min(0, TURN), Math.max(0, TURN))}" fill="${MAG}" stroke="#000000" stroke-width=".5"/>` : ""));
    m += g("lubber", `<path d="M${RX - 8} ${HY - 158}H${RX + 8}L${RX} ${HY - 138}Z" fill="#ffffff" stroke="#808080" stroke-width=".5"/>`);
    m += g("heading-box",
      `<rect x="418" y="384" width="86" height="36" rx="3" fill="#000000" stroke="#ffffff"/>` +
      (F.hdg ? failX(418, 384, 86, 36) : t(RX, 413, deg3(HDG), 30, "#ffffff", "middle")));
    if (!s.ua) m += g("hdg-crs", dataBox(283, 413, "HDG", deg3(s.selHdg)) + dataBox(553, 413, s.cdi.crsLabel ?? "CRS", deg3(CRS), gpsInk(s.cdi.src)));
  }

  if (s.mins) m += g("minimums",
    `<rect x="590" y="450" width="100" height="25" rx="5" fill="#000000" fill-opacity=".5"/>` +
    t(596, 461, s.mins.src, 10) + t(596, 473, "MIN", 14) + valUnit(684, 469, s.mins.alt, 18, "FT", 12, s.mins.fill ?? CYAN));

  // DME window above the strip; further left in the HSI map layout.
  if (s.dme) { const x = s.hsiMap ? 215 : 240;
    m += g("dme",
      `<rect x="${x}" y="587" width="68" height="90" rx="5" fill="#000000" fill-opacity=".5"/>` + t(x + 3, 606, "DME", 18) + t(x + 3, 628, s.dme.src, 18, CYAN) +
      t(x + 3, 650, s.dme.freq, 18, CYAN) + valUnit(x + 3, 672, s.dme.dis, 18, " NM", 14, "#ffffff", "start")); }
  // Wind (PDF 91), in a box x 245 to 328, y 435 to 494. Option 1: the arrow (turned to where the wind blows, relative to
  // the nose) with the true direction over the speed; option 2: the arrow and the crosswind; option 3: a cross with an
  // arrowhead on each bar the wind pushes toward, crosswind at the right, headwind below.
  if (s.wind) {
    const w = s.wind, ARROW = "M268 450L273 455H269V471H267V455H263Z";
    const arrow = (rot: number) => `<path transform="rotate(${Math.round(rot)} 268 460.5)" d="${ARROW}" fill="${NEAR_WHITE}" stroke="#808080"/>`;
    let body: string;
    if (w.opt === 3) {
      const left = w.cross >= 0, down = w.head >= 0;
      body = `<path d="M252 452H272V454H252ZM261 443H263V463H261Z" fill="${NEAR_WHITE}" stroke="#808080"/>` +
        `<path d="${left ? "M247 453L252 448V458Z" : "M277 453L272 448V458Z"}${down ? "M262 468L257 463H267Z" : "M262 438L257 443H267Z"}" fill="${NEAR_WHITE}"/>` +
        t(279, 455, Math.abs(Math.round(w.cross)), 18) + t(262, 478, Math.abs(Math.round(w.head)), 18, "#ffffff", "middle");
    } else if (w.opt === 2) body = arrow(w.cross >= 0 ? -90 : 90) + t(285, 465, Math.abs(Math.round(w.cross)), 18);
    else body = arrow(w.rel) + t(285, 454, deg3(w.dir), 14) + valUnit(285, 476, w.spd, 14, "KT", 10, "#ffffff", "start");
    m += g("wind", `<rect x="245" y="435" width="83" height="59" rx="5" fill="#000000" fill-opacity=".5"/>` + body);
  }
  // Metric altitudes (ALT Units > Meters): the selected altitude under its box, the altitude under the readout.
  if (s.meters && !F.alt) m += g("meters",
    (s.meters.sel !== null ? `<rect x="724" y="113" width="80" height="23" fill="#000000"/>` + valUnit(800, 131, s.meters.sel, 20, "M", 14, CYAN) : "") +
    `<rect x="723" y="218" width="79" height="23" rx="4" fill="#000000"/>` + valUnit(798, 236, s.meters.alt, 20, "M", 14, "#ffffff"));

  // Bottom strip, straight across in the HSI map layout (PDF 79).
  m += s.hsiMap ? g("strip", `<path d="M0 680H${W}V735H0Z" fill="url(#nxi-strip)"/>`) : strip();
  // Inset map, lower left: square, from the TAS box's bottom down over the top of the strip.
  if (s.inset) {
    const { x = 0, y = 471, w = 244, h = 232, body = "" } = s.inset;
    m += g("inset-map",
      `<clipPath id="nxi-clip-inset"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>` +
      `<g clip-path="url(#nxi-clip-inset)"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#000000"/>${body}</g>` +
      `<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" fill="none" stroke="#646464"/>`);
  }

  // Bearing info on the strip: distance above, bearing, ident and source below, beside the rose.
  const dist = (x: number, b: BearingDraw, anchor: string) => b.dis ? valUnit(x, 703, b.dis, 20, "NM", 14, MAG, anchor) : "";
  const line = (b: BearingDraw) => `<tspan font-size="20" style="fill:${MAG}">${b.brg === null ? blanks("___°") : deg3(b.brg)}</tspan><tspan dx="5" font-size="20">${b.ident}</tspan>`;
  if (s.brg1) m += g("brg1-info",
    dist(352, s.brg1, "end") +
    `<text x="400" y="728" text-anchor="end">${line(s.brg1)}<tspan dx="5" font-size="16" style="fill:${CYAN}">${s.brg1.src}</tspan></text>` +
    `<path d="M401 723H419M409 719L405 723L409 727" fill="none" stroke="${CYAN}"/>`);
  if (s.brg2) m += g("brg2-info",
    dist(568, s.brg2, "start") +
    `<path d="M500 723H503M513 721H503V725H513M511 719L515 723L511 727M515 723H519" fill="none" stroke="${CYAN}"/>` +
    `<text x="520" y="728"><tspan font-size="16" style="fill:${CYAN}">${s.brg2.src}</tspan><tspan dx="5" font-size="20">${s.brg2.ident}</tspan>` +
    `<tspan dx="5" font-size="20" style="fill:${MAG}">${s.brg2.brg === null ? blanks("___°") : deg3(s.brg2.brg)}</tspan></text>`);

  if (!s.ua) m += F.oat ? g("oat", t(3, 728, "OAT", 16) + failX(36, 709, 64, 24, false)) : s.oatX ? `<g transform="translate(${s.oatX} 0)">${oatBox(s.oat)}</g>` : oatBox(s.oat);
  if (!s.ua) m += F.xpdr ? g("xpdr", t(715, 729, "XPDR FAIL", 20, YELLOW) + failX(712, 709, 112, 24, false))
    : s.xpdr.entry != null ? xpdrEntry(s.xpdr.entry, s.xpdr.mode, s.xpdr.fill, s.xpdr.fms) : xpdrBox(s.xpdr.code, s.xpdr.mode, s.xpdr.fill);
  if (!s.ua) m += timeBox(s.tmr, s.lcl);
  m += s.popups.map(pfdPopup).join("");
  if (s.extra) m += s.extra;
  m += navBar(s.nav) + comBar(s.com) +
    statusBar({ vertRef: s.selVs != null ? [String(Math.abs(s.selVs)), "FPM"] : null, vertDir: Math.sign(s.selVs ?? 0), ...s.status });
  if (s.top) m += s.top;
  m += softkeyBar(s.softkeys);
  return m;
}

// HSI map layout (PDF 79, 158): a larger rose with the map inside and its ring shaded at the rim, a slim course needle,
// a deviation strip with the source and sensitivity above the heading box. shortcut: no bearing pointers in this layout.
function hsiMapLayout(s: PfdDraw) {
  // The map's rose: center (459, 633), radius 175.
  const RX = 459, MY = 633, MR = 175, HDG = s.hdg, CRS = s.cdi.crs, map = s.hsiMap!;
  const rot = (b: number) => `transform="rotate(${b - HDG} ${RX} ${MY})"`, ink = gpsInk(s.cdi.src), hollow = isNav2(s.cdi.src);
  const hdgFail = !!s.fail?.hdg;
  let m = g("hsi-map",
    `<defs><clipPath id="nxi-clip-hsimap"><circle cx="${RX}" cy="${MY}" r="${MR}"/></clipPath>` +
    `<radialGradient id="nxi-hsimap-ring" cx="${RX}" cy="${MY}" r="${MR}" gradientUnits="userSpaceOnUse"><stop offset=".8" stop-opacity="0"/><stop offset="1" stop-opacity=".75"/></radialGradient></defs>` +
    `<g clip-path="url(#nxi-clip-hsimap)"><circle cx="${RX}" cy="${MY}" r="${MR}" fill="#000000"/>${map.body ?? ""}</g>` +
    `<circle cx="${RX}" cy="${MY}" r="${MR}" fill="url(#nxi-hsimap-ring)"/>`);
  // Ticks 15 and 8 long; labels plain, cardinals 26 and the rest 20, inside the rim.
  let ticks = "", labels = "";
  for (let b = 0; b < 360; b += 5) ticks += ray(RX, MY, MR, MR - (b % 10 === 0 ? 15 : 8), b);
  for (let b = 0; b < 360; b += 30) {
    const card = ({ 0: "N", 90: "E", 180: "S", 270: "W" } as Record<number, string>)[b];
    labels += `<text x="${RX}" y="${MY - MR + (card ? 38 : 32)}" font-size="${card ? 26 : 20}" text-anchor="middle" transform="rotate(${b} ${RX} ${MY})">${card ?? b / 10}</text>`;
  }
  m += g("rose", `<g ${rot(0)}><path d="${ticks}" stroke="#ffffff" stroke-width="1.8"/>${hdgFail ? "" : labels}</g>`);
  // Bearing pointers (cyan, unfilled) and the inner ring while one is on; none on a heading failure.
  const b1 = s.brg1?.brg ?? null, b2 = s.brg2?.brg ?? null;
  if (s.brg1 || s.brg2) {
    let brg = "";
    const head = `M${RX - 16} ${MY - 132}L${RX} ${MY - 148}L${RX + 16} ${MY - 132}`;
    if (!hdgFail && b1 !== null) brg += `<path ${rot(b1)} d="M${RX} ${MY - 155}V${MY - 123}${head}M${RX} ${MY + 115}V${MY + 155}"/>`;
    if (!hdgFail && b2 !== null) brg += `<path ${rot(b2)} d="M${RX} ${MY - 155}V${MY - 148}${head}M${RX - 5} ${MY - 143}V${MY - 123}M${RX + 5} ${MY - 143}V${MY - 123}` +
      `M${RX - 5} ${MY + 115}V${MY + 147}H${RX + 5}V${MY + 115}M${RX} ${MY + 147}V${MY + 155}"/>`;
    m += g("bearing-pointers", `<circle cx="${RX}" cy="${MY}" r="82" fill="none" stroke="#ffffff"/><g fill="none" stroke="${CYAN}" stroke-width="2">${brg}</g>`);
  }
  // Course needle: only a head and a tail near the rim, clear of the map's middle.
  m += g("course-needle", `<g ${rot(CRS)}>` +
    needle(`M${RX} ${MY - 159}L${RX + 11.5} ${MY - 147}H${RX + 2}V${MY - 127}H${RX - 2}V${MY - 147}H${RX - 11.5}Z`, ink, hollow, 1.5) +
    needle(`M${RX - 2} ${MY + 133}H${RX + 2}V${MY + 157}A2 2 0 0 1 ${RX - 2} ${MY + 157}Z`, ink, hollow, 1.5) + `</g>`);
  m += g("map-aircraft", mapAircraft(RX, MY + 4));
  if (!hdgFail) m += g("track-bug",
    `<path ${rot(s.trk)} d="M${RX} ${MY - MR - 9}L${RX + 4} ${MY - MR}V${MY - MR + 2}L${RX} ${MY - MR + 11}L${RX - 4} ${MY - MR + 2}V${MY - MR}Z" fill="${MAG}" stroke="#000000"/>`);
  // Heading bug: 24 wide, posts 8 wide, outer edge 169 from center, notch point 160, inner edge 157.
  if (!hdgFail) m += g("heading-bug",
    `<path ${rot(s.selHdg)} d="M${RX} ${MY - 160}L${RX + 4} ${MY - 169}H${RX + 12}V${MY - 157}H${RX - 12}V${MY - 169}H${RX - 4}Z" fill="${CYAN}" stroke="#000000"/>`);
  const TURN = Math.max(-24, Math.min(24, s.turn));
  m += g("turn-rate",
    `<path d="${sector(RX, MY, MR, MR + 25, -22, 22)}" fill="#000000" fill-opacity=".3"/>` +
    `<path d="${[-18, -9, 9, 18].map((b) => ray(RX, MY, MR + 2, MR + 17, b)).join("")}" stroke="#ffffff" stroke-width="2"/>` +
    (TURN ? `<path d="${sector(RX, MY, MR, MR + 6, Math.min(0, TURN), Math.max(0, TURN))}" fill="${MAG}" stroke="#000000" stroke-width=".5"/>` : ""));
  m += g("lubber", `<path d="M${RX - 8} ${MY - MR - 12}H${RX + 8}L${RX} ${MY - MR + 8}Z" fill="#ffffff" stroke="#808080" stroke-width=".5"/>`);
  m += g("heading-box",
    `<rect x="418" y="415" width="86" height="35" rx="3" fill="#000000" stroke="#ffffff"/>` + (hdgFail ? failX(418, 415, 86, 35) : t(461, 443, deg3(HDG), 30, "#ffffff", "middle")));
  // Deviation strip above the heading box: source box, the strip with its dots, sensitivity box; SUSP in its own box below.
  const SX = 460.5, box = (x: number, w: number, y = 387, h = 23) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#000000" fill-opacity=".5"/>`;
  const dx = +(SX + s.cdi.dev * 35.25 / 32).toFixed(1), tf = s.cdi.toFrom, loc = /^LOC/.test(s.cdi.src);
  const marker = tf === null ? "" : loc ? `<path d="M${dx} 390L${dx + 8} 399L${dx} 408L${dx - 8} 399Z" fill="${GREEN}" stroke="#000000"/>`
    : tf === "FROM" ? `<path d="M${dx} 408L${dx + 9} 390H${dx - 9}Z" fill="${ink}" stroke="#000000"/>` : `<path d="M${dx} 390L${dx + 9} 408H${dx - 9}Z" fill="${ink}" stroke="#000000"/>`;
  const susp = s.cdi.flag === "SUSP", noSignal = s.cdi.flag && !susp;
  m += g("cdi-strip",
    `<rect x="369" y="387" width="184" height="24" fill="#000000" fill-opacity=".5" stroke="#808080"/>` + `<path d="M${SX} 388V410" stroke="#808080"/>` +
    [-70.5, -35.5, 35.5, 70.5].map((d) => `<circle cx="${SX + d}" cy="399" r="3" fill="none" stroke="#ffffff"/>`).join("") +
    (noSignal ? t(SX, 405, s.cdi.flag!, 18, NEAR_WHITE, "middle") : marker) +
    box(314, 53) + t(340.5, 405, s.cdi.src, 18, ink, "middle") +
    (s.cdi.mode ? box(554, 84) + t(596, 405, s.cdi.mode, 18, ink, "middle") : "") +
    (susp ? box(638, 58, 415, 23) + t(667, 433, "SUSP", 18, ink, "middle") : ""));
  // HDG and CRS/DTK stay in this layout, as with the rose.
  if (!s.ua) m += g("hdg-crs", dataBox(283, 413, "HDG", deg3(s.selHdg)) + dataBox(553, 413, s.cdi.crsLabel ?? "CRS", deg3(CRS), ink));
  if (map.range) m += g("hsi-map-range", mapBox(331, 646, map.range[0], map.range[1]));
  return m;
}

// Extreme pitch chevron for the 10-degree band at pitch p (PDF 109): red, pointing at the horizon.
function pitchChevron(cx: number, hz: number, k: number, p: number) {
  const dir = Math.sign(p), [hw, arm, flat, deg] = dir > 0 ? [40, 23, 26, 9] : [30, 21, 18, 8.5], H = deg * k;
  const vi = H - (hw - arm) * H / (hw - flat / 2), tip = hz - (p + dir * 0.5) * k, Y = (v: number) => +(tip - dir * v).toFixed(1);
  return `<path d="M${cx - flat / 2} ${Y(0)}H${cx + flat / 2}L${cx + hw} ${Y(H)}H${cx + hw - arm}L${cx} ${Y(vi)}L${cx - hw + arm} ${Y(H)}H${cx - hw}Z" fill="${RED}" stroke="#000000"/>`;
}

// Vertical deviation scale left of the altitude tape (PDF 75 to 77): letter box on top (V VNAV, G glideslope or glidepath),
// dots 44 and 88 above and below the readout line, one marker.
function vdevScale(v: VdevDraw) {
  // Letter box x 676 to 698, y 152 to 176; the scale under it, x 675 to 699, y 177 to 381; center line at y 277; dots 40
  // and 80 either side.
  const X = 675, C = 687, Y0 = 277, DOT = 40, ink = v.warn ? YELLOW : v.ink ?? MAG;
  const y = +(Y0 - Math.max(-2.3, Math.min(2.3, v.dev ?? 0)) * DOT).toFixed(1), dia = (yy: number) => `M${C} ${yy - 10}L${C + 8} ${yy}L${C} ${yy + 10}L${C - 8} ${yy}Z`;
  const nogp = v.mark === "nogp";
  let m = `<rect x="676" y="152" width="22" height="24" fill="#000000" fill-opacity=".5"/>` + t(C, 172, v.letter, 22, v.ink ?? MAG, "middle") +
    `<rect x="${X}" y="177" width="24" height="204" fill="#000000" fill-opacity=".5"/>`;
  if (!nogp) m += `<path d="M${X} ${Y0}H${X + 24}" stroke="#808080"/>` + [-2, -1, 1, 2].map((d) => `<circle cx="${C}" cy="${Y0 + d * DOT}" r="3" fill="none" stroke="#ffffff"/>`).join("");
  // Deviation limit bars (PDF 76): outside the acceptable window, amber when exceeded.
  if (v.limits != null) m += `<path d="M${X + 2} 179V${Y0 - v.limits * DOT}M${X + 2} ${Y0 + v.limits * DOT}V379" stroke="${v.warn ? YELLOW : "#ffffff"}" stroke-width="3"/>`;
  m += {
    // A chevron 19 wide and 20 tall pointing left, arms 4 thick.
    chevron: `<path d="M${C - 9.5} ${y}L${C + 9.5} ${y - 10}V${y - 5.5}L${C - 1} ${y}L${C + 9.5} ${y + 5.5}V${y + 10}Z" fill="${ink}" stroke="#000000"/>`,
    diamond: `<path d="${dia(y)}" fill="${ink}" stroke="#000000" stroke-linejoin="round"/>`,
    preview: `<path d="${dia(y)}" fill="none" stroke="#808080" stroke-width="3"/>`,
    pentagon: `<path d="M${C - 9} ${y}L${C - 2} ${y - 8}H${C + 8}V${y + 8}H${C - 2}Z" fill="${ink}" stroke="#000000"/>`,
    nogp: t(C, 240, "NO", 20, "#b4b4b4", "middle") + t(C, 305, (v.ink ?? MAG) === GREEN ? "GS" : "GP", 20, "#b4b4b4", "middle"),
  }[v.mark ?? "diamond"];
  if (v.preview != null) { const yp = +(Y0 - Math.max(-2.3, Math.min(2.3, v.preview)) * DOT).toFixed(1);
    m += `<path d="${dia(yp)}" fill="none" stroke="#808080" stroke-width="3"/>`; }
  return g("vdev", m);
}
