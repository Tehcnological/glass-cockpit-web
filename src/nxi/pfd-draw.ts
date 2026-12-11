// The G1000 NXi PFD drawn from a draw state: attitude, tapes, VSI, HSI (360 or HSI map), strip, top bars, popups and
// softkeys, as the G1000 NXi Pilot's Guide shows them (190-03296-00, section 2). This package's own art. The draw state is
// already formatted (strings where the display shows text); nxi/pfd.ts builds it from the PFD's state. DOM-free.
import {
  W, CYAN, MAG, GREEN, YELLOW, DK_YELLOW, NEAR_WHITE, RED, t, g, pol, ray, sector, notchL, notchR, valUnit, deg3,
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
  nav: NavBarDraw; com: ComBarDraw; /** `trk` replaces the track readout (dashes with no track). */ status: Omit<StatusDraw, "trk"> & { trk?: string };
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

/** The PFD's screen markup (the caller supplies the <svg> and DEFS). */
export function drawPfd(s: PfdDraw): string {
  const F = s.fail ?? {};
  // Attitude center (460, 278); rose center (461, 571), rim 146. Readouts and the VSI zero sit on y 280.
  const CX = 460, AY = 278, RX = 461, HY = 571, RIM = 146, READ_Y = 280;
  const PX_DEG = 8.5, HZ = AY + s.pitch * PX_DEG;
  const IAS = s.ias, ALT = s.alt, VS = s.vs, HDG = s.hdg, CRS = s.cdi.crs, DEV = s.cdi.dev;
  const iasY = (kt: number) => READ_Y - (kt - IAS) * 5.5, altY = (ft: number) => READ_Y - (ft - ALT) * 0.56, vsY = (fpm: number) => READ_Y - fpm * 0.065;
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
    const y = HZ - p * PX_DEG, len = p % 10 === 0 ? 110 : p % 5 === 0 ? 55 : 30;
    lad += `<path d="M${CX - len / 2} ${y}h${len}" stroke="#ffffff" stroke-width=".5"/>`;
    if (p % 10 === 0) lad += [CX - len / 2 - 15, CX + len / 2 + 15].map((x) =>
      `<text x="${x}" y="${y + 7}" font-size="20" font-weight="bold" text-anchor="middle" style="fill:#ffffff;stroke:#000000;stroke-width:2;paint-order:stroke">${Math.abs(p)}</text>`).join("");
  }
  // Extreme pitch chevrons (PDF 109): red, pointing at the horizon, from 50 degrees up and 30 down.
  let chev = "";
  for (let p = p0; p <= p0 + 32.5; p += 2.5) if (p % 10 === 0 && (p >= 50 || p <= -30)) chev += pitchChevron(CX, HZ, PX_DEG, p);
  if (!s.att) m += g("pitch-ladder", `<g clip-path="url(#nxi-clip-ladder)">${bank(lad + chev)}</g>`);

  // Roll scale: arc about a point 10 below the attitude center, ticks outward, zero triangle on top; fixed roll pointer and slip/skid.
  const RCY = AY + 10, RR = 195;
  let roll = `M${pol(CX, RCY, RR, -60)}A${RR} ${RR} 0 0 1 ${pol(CX, RCY, RR, 60)}`;
  for (const a of [10, 20, 30, 45, 60]) for (const sg of [-1, 1]) roll += ray(CX, RCY, RR, RR + (a % 30 === 0 ? 30 : 15), sg * a);
  m += g("roll-scale",
    bank(`<path d="${roll}" fill="none" stroke="#000000" stroke-width="3"/><path d="${roll}" fill="none" stroke="#ffffff" stroke-width="2"/>` +
    `<path d="M${CX - 10} ${RCY - RR - 20}h20L${CX} ${RCY - RR}Z" fill="#ffffff" stroke="#000000" stroke-width=".5"/>`) +
    `<path d="M${CX} ${RCY - RR + 1}l10 20h-20Z" fill="#ffffff" stroke="#000000" stroke-width=".5"/>` +
    (s.att ? "" : `<path d="M${CX + s.slip - 12.5} ${RCY - RR + 26}h25l2.5 6h-30Z" fill="#ffffff" stroke="#000000" stroke-width=".5"/>`));

  // Flight director: magenta wedges over the wings, 7 units per degree of command.
  if (s.fd && !s.att) m += g("flight-director",
    `<g transform="translate(0 ${-s.fd.pitch * 7})${s.fd.roll ? ` rotate(${s.fd.roll} ${CX} ${AY})` : ""}">` + [1, -1].map((sg) =>
      `<path d="M${CX} ${AY}L${CX + sg * 135} ${AY + 23.75}V${AY + 33.75}Z" fill="${MAG}" stroke="#000000" stroke-width=".5"/>`).join("") + `</g>`);

  // Aircraft symbol: swept delta, each wing bright outside and dark inside; horizon reference bars.
  const wing = (sg: number) => `<path d="M${CX} ${AY}L${CX + sg * 120} ${AY + 30}H${CX + sg * 92.5}Z" fill="${YELLOW}"/>` +
    `<path d="M${CX} ${AY}L${CX + sg * 92.5} ${AY + 30}H${CX + sg * 65}Z" fill="${DK_YELLOW}"/>` +
    `<path d="M${CX} ${AY}L${CX + sg * 120} ${AY + 30}H${CX + sg * 65}Z" fill="none" stroke="#000000" stroke-width=".5"/>`;
  const refBar = (x: number, sg: number) => `<path d="M${x} ${AY - 4}H${x + sg * 41}L${x + sg * 45} ${AY}H${x}Z" fill="${YELLOW}"/>` +
    `<path d="M${x} ${AY}H${x + sg * 45}L${x + sg * 41} ${AY + 4}H${x}Z" fill="${DK_YELLOW}"/>` +
    `<path d="M${x} ${AY - 4}H${x + sg * 41}L${x + sg * 45} ${AY}L${x + sg * 41} ${AY + 4}H${x}Z" fill="none" stroke="#000000"/>`;
  m += g("aircraft-symbol", wing(1) + wing(-1) + refBar(255, 1) + refBar(665, -1));
  if (s.att === "fail") m += g("att-fail", failX(255, 75, 415, 315));
  if (s.att === "align") m += g("att-align",
    `<text x="${CX}" y="${AY - 40}" font-size="25" text-anchor="middle" style="fill:#ffffff;stroke:#000000;stroke-width:3;paint-order:stroke">${s.attMsg ?? "AHRS ALIGN: Keep Wings Level"}</text>`);

  // Airspeed column: reference speed box, tape, TAS box.
  let ias = `<path d="M240 80H165A10 10 0 0 0 155 90V465A10 10 0 0 0 165 475H240" fill="url(#nxi-tape)" stroke="url(#nxi-tape-edge)"/>`;
  const band = (k1: number, k2: number, fill: string, half?: boolean) => `<rect x="${half ? 235 : 230}" y="${iasY(k2)}" width="${half ? 5 : 10}" height="${(k2 - k1) * 5.5}" fill="${fill}"/>`;
  let tape = s.bands.map(([k1, k2, fill, half]) => band(k1, k2, fill, half)).join("");
  for (let kt = Math.ceil((IAS - 35) / 5) * 5; kt <= IAS + 35; kt += 5) {
    if (kt < 20) continue;
    const y = iasY(kt), major = kt % 10 === 0;
    tape += `<path d="M${240 - (major ? 20 : 10)} ${y}H240" stroke="#ffffff" stroke-width="2"/>`;
    // The readout box hides the numbers it covers; no partial digits beside its narrow left part.
    if (major && Math.abs(y - READ_Y) > 40) tape += t(216, y + 7, kt, 20, "#ffffff", "end", "dg");
  }
  ias += `<g clip-path="url(#nxi-clip-ias-tape)">${tape}</g>`;
  // Trend vector: the speed in 6 seconds.
  if (s.iasTrend) ias += `<rect x="241" y="${iasY(IAS + Math.max(s.iasTrend, 0))}" width="6" height="${Math.abs(s.iasTrend) * 5.5}" fill="${MAG}" stroke="#ffffff"/>`;
  // Readout. shortcut: whole knots only (the ones drum does not roll between digits).
  const kt = Math.max(0, Math.round(IAS)), ones = kt % 10, hund = Math.floor(kt / 100), tens = Math.floor(kt / 10) % 10;
  ias += `<path d="M155 259H203Q205 259 205 257V245H230V270L240 280L230 290V315H205V303Q205 301 203 301H155Z" fill="#000000" stroke="#ffffff"/>` +
    `<rect x="157" y="260" width="23" height="40" fill="url(#nxi-digit)"/><rect x="181" y="260" width="23" height="40" fill="url(#nxi-digit)"/>` +
    `<rect x="206" y="246" width="23" height="68" fill="url(#nxi-digit)"/>` +
    (hund ? t(168.5, 289, hund, 26, "#ffffff", "middle", "dg") : "") + (hund || tens ? t(192.5, 289, tens, 26, "#ffffff", "middle", "dg") : "") +
    `<g clip-path="url(#nxi-clip-ias-ones)">${[(ones + 1) % 10, ones, (ones + 9) % 10].map((d, i) => t(217.5, 263 + i * 26, d, 26, "#ffffff", "middle", "dg")).join("")}` +
    `<rect x="206" y="246" width="23" height="68" fill="url(#nxi-roll)"/></g>`;
  if (F.ias) m += g("ias-fail", `<path d="M240 80H165A10 10 0 0 0 155 90V465A10 10 0 0 0 165 475H240" fill="url(#nxi-tape)" stroke="url(#nxi-tape-edge)"/>` + failX(155, 110, 85, 335));
  else m += g("ias-tape", ias);

  if (s.refIas && !F.ias) m += g("ref-bug", `<g clip-path="url(#nxi-clip-ias-tape)"><path d="${notchL(228, iasY(s.refIas) - 10, 12, 20)}" fill="${CYAN}" stroke="#505050"/></g>`);
  m += g("ref-speed",
    `<path d="M155 110V90A10 10 0 0 1 165 80H240V110" fill="#000000" fill-opacity=".85" stroke="#606060"/>` +
    (s.maxspd ? t(197.5, 102, "MAXSPD", 18, YELLOW, "middle", FLASH) : s.refIas ? `<path d="${notchL(161, 87, 8, 16)}" fill="${CYAN}"/>` + valUnit(206, 101, s.refIas, 17, "KT", 12, CYAN, "middle", "dg") : ""));

  // V-speed tags at their speeds, on-tape speeds only.
  const vtag = (y: number, label: string) => `<path d="M244 ${y}L250 ${y - 7}V${y + 7}Z" fill="#000000"/><rect x="250" y="${y - 7}" width="10" height="14" fill="#000000"/>` +
    t(250.5, y + 5, label, 13, CYAN, "start", "dg");
  if (!F.ias) m += g("vspeeds", s.vspeeds.filter(([, k]) => Math.abs(iasY(k) - READ_Y) <= 165).map(([label, k]) => vtag(iasY(k), label)).join(""));

  m += g("tas-box",
    `<path d="M155 445V465A10 10 0 0 0 165 475H240V445" fill="#000000" fill-opacity=".85" stroke="#303030"/>` +
    (s.tas == null ? "" : t(161, 466, "TAS", 13) + valUnit(235, 467, Math.round(s.tas), 17, "KT", 13)));

  // Altitude column: selected altitude box, tape, baro box.
  let alt = `<path d="M700 80H800A10 10 0 0 1 810 90V465A10 10 0 0 1 800 475H700" fill="url(#nxi-tape)" stroke="url(#nxi-tape-edge)"/>`;
  let atape = "";
  for (let ft = Math.ceil((ALT - 300) / 20) * 20; ft <= ALT + 300; ft += 20) {
    const y = altY(ft), major = ft % 100 === 0;
    atape += `<path d="M700 ${y}h${major ? 17 : 8}" stroke="#d0d0d0" stroke-width="2"/>`;
    // Meters: the boxes under the selected altitude and under the readout cover those labels.
    const underMeters = s.meters && ((y > READ_Y && y - READ_Y < 76) || (s.meters.sel !== null && y < 146));
    if (major && Math.abs(y - READ_Y) >= 44 && !underMeters) atape += `<text x="805" y="${y + 9}" text-anchor="end" class="dg" style="fill:#d0d0d0"><tspan font-size="25">${ft === 0 ? "" : Math.trunc(ft / 100)}</tspan><tspan font-size="21">${ft === 0 ? "0" : "00"}</tspan></text>`;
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
  alt += `<path d="M705 280L713 272V261H773Q775 261 775 259V245H805V315H775V301Q775 299 773 299H713V288Z" fill="#000000" stroke="#f0f0f0"/>` +
    [714, 734, 754].map((x) => `<rect x="${x}" y="262" width="19" height="36" fill="url(#nxi-digit)"/>`).join("") +
    `<rect x="776" y="246" width="28" height="68" fill="url(#nxi-digit)"/>` +
    (neg ? t(723.5, 289, "-", 26, "#ffffff", "middle", "dg") : tenK ? t(723.5, 289, tenK, 26, "#ffffff", "middle", "dg") : "") +
    (tenK || thou ? t(743.5, 289, thou, 26, "#ffffff", "middle", "dg") : "") +
    t(763.5, 289, hun, 26, "#ffffff", "middle", "dg") +
    `<g clip-path="url(#nxi-clip-alt-roll)">${[40, 20, 0, -20, -40].map((d, i) => t(790, 237 + i * 26, String((last + d + 100) % 100).padStart(2, "0"), 26, "#ffffff", "middle", "dg")).join("")}` +
    `<rect x="776" y="246" width="28" height="68" fill="url(#nxi-roll)"/></g>`;
  if (F.alt) m += g("alt-fail", `<path d="M700 80H800A10 10 0 0 1 810 90V465A10 10 0 0 1 800 475H700" fill="url(#nxi-tape)" stroke="url(#nxi-tape-edge)"/>` + failX(700, 110, 110, 335));
  else m += g("alt-tape", alt);

  // Altitude alerting (PDF 105): black on cyan within 1000 ft, yellow on a deviation.
  const [saBg, saInk] = ({ inverse: [CYAN, "#000000"], yellow: ["#000000", YELLOW] } as Record<string, string[]>)[s.selAltAlert ?? ""] ?? ["#000000", CYAN];
  if (!s.ua) m += g("sel-alt",
    `<path d="M700 110V80H800A10 10 0 0 1 810 90V110" fill="${saBg}" stroke="#606060"/>` +
    `<path d="${notchR(706, 95, 8, 16, 8, 4, 2)}" fill="${saInk}"/>` +
    (s.selAlt != null ? valUnit(805, 103, Math.floor(s.selAlt / 1000) || "", 24, String(s.selAlt % 1000).padStart(3, "0"), 20, saInk, "end", "dg") : ""));
  // VNAV target altitude (PDF 77), magenta beside the selected altitude box.
  if (s.vnavTarget != null) m += g("vnav-target",
    `<rect x="813" y="80" width="60" height="25" rx="3" fill="#000000" stroke="#606060"/>` + t(843, 100, s.vnavTarget, 20, MAG, "middle"));
  m += g("baro",
    `<path d="M700 445V475H800A10 10 0 0 0 810 465V445" fill="#000000" stroke="#303030"/>` +
    (s.baro == null ? "" : valUnit(755, 467, s.baro, 20, s.baroUnit, 14, CYAN, "middle")));
  if (s.vdev) m += vdevScale(s.vdev);
  if (s.marker) m += g("marker",
    `<rect x="675" y="118" width="25" height="24" rx="3" fill="${({ O: CYAN, M: YELLOW } as Record<string, string>)[s.marker] ?? "#ffffff"}"/>` + t(687.5, 137, s.marker, 20, "#000000", "middle"));

  // VSI: the frame funnels in to the zero mark; the pointer box overhangs to the right.
  let vsi = `<path d="M810 130H850A10 10 0 0 1 860 140V415A10 10 0 0 1 850 425H810Z" fill="url(#nxi-vsi)"/>` +
    `<path d="M810 130H850A10 10 0 0 1 860 140V245L810 280L860 315V415A10 10 0 0 1 850 425H810" fill="none" stroke="url(#nxi-vsi-edge)"/>`;
  for (const fpm of [-2000, -1500, -1000, -500, 500, 1000, 1500, 2000]) {
    const y = vsY(fpm), major = fpm % 1000 === 0;
    vsi += `<path d="M810 ${y}h${major ? 15 : 8}" stroke="#909090" stroke-width="2"/>`;
    if (major) vsi += t(840, y + 7, Math.abs(fpm) / 1000, 20, NEAR_WHITE, "middle", "dg");
  }
  vsi += `<path d="M826 270L811 280L826 290" fill="none" stroke="${NEAR_WHITE}" stroke-width="2"/>`;
  if (F.vsi) m += g("vsi-fail", `<path d="M810 130H850A10 10 0 0 1 860 140V415A10 10 0 0 1 850 425H810Z" fill="url(#nxi-vsi)"/>` + failX(810, 130, 50, 295, false));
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
    m += g("sel-vs", `<rect x="810" y="105" width="80" height="25" rx="5" fill="#001040"/>` + valUnit(884, 124, s.selVs, 20, "FPM", 14, CYAN));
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

    if (s.brg1 || s.brg2) {
      let brg = `<circle cx="${RX}" cy="${HY}" r="78" fill="none" stroke="#ffffff"/>`;
      const head = `M${RX} ${HY - 115}V${HY - 108}M${RX - 16} ${HY - 92}L${RX} ${HY - 108}L${RX + 16} ${HY - 92}`;
      if (s.brg1?.brg != null) brg += `<path ${rot(s.brg1.brg)} d="${head}M${RX} ${HY - 108}V${HY - 78}M${RX} ${HY + 79}V${HY + 123}"/>`;
      if (s.brg2?.brg != null) brg += `<path ${rot(s.brg2.brg)} d="${head}M${RX - 5} ${HY - 103}V${HY - 78}M${RX + 5} ${HY - 103}V${HY - 78}` +
        `M${RX - 5} ${HY + 79}V${HY + 115}H${RX + 5}V${HY + 79}M${RX} ${HY + 115}V${HY + 123}"/>`;
      m += g("bearing-pointers", `<g fill="none" stroke="${CYAN}" stroke-width="2">${brg}</g>`);
    }

    // Course pointer, deviation bar, TO/FROM, dots. shortcut: NAV2's hollow pointer is drawn solid like NAV1's.
    const cdiInk = gpsInk(s.cdi.src), tf = s.cdi.toFrom;
    m += g("course-pointer",
      `<g ${rot(CRS)} fill="${cdiInk}" stroke="#000000" stroke-linejoin="round">` +
      `<path d="M${RX} ${HY - 132}L${RX + 14.5} ${HY - 117}H${RX + 2.5}V${HY - 67}A2.5 2.5 0 0 1 ${RX - 2.5} ${HY - 67}V${HY - 117}H${RX - 14.5}Z"/>` +
      (tf === "TO" ? `<path d="M${RX} ${HY - 72}L${RX + 12} ${HY - 60}H${RX - 12}Z"/>` : tf === "FROM" ? `<path d="M${RX} ${HY + 72}L${RX + 12} ${HY + 60}H${RX - 12}Z"/>` : "") +
      `<rect x="${RX - 2.5 + DEV}" y="${HY - 55}" width="5" height="113" rx="2.5"${s.cdi.devInk ? ` fill="${s.cdi.devInk}"` : ""}/>` +
      `<rect x="${RX - 2.5}" y="${HY + 64}" width="5" height="66" rx="2.5"/>` +
      [-64, -32, 32, 64].map((d) => `<circle cx="${RX + d}" cy="${HY}" r="4" fill="none" stroke="#ffffff"/>`).join("") + `</g>`);

    m += g("hsi-aircraft",
      `<path d="M${RX} ${HY - 23}l4 6v4l16 8v5l-16 -2v15l6 5v4l-10 -2l-10 2v-4l6 -5v-15l-16 2v-5l16 -8v-4Z" fill="#ffffff"/>` +
      `<g font-weight="bold">${t(400, 536, s.cdi.src, 18, cdiInk)}${s.cdi.mode ? t(492, 536, s.cdi.mode, 18, cdiInk) : ""}` +
      // OBS or SUSP below right of center; DR below left (PDF 282).
      `${s.cdi.flag ? t(492, 631, s.cdi.flag, 18, cdiInk) : ""}</g>` + (s.cdi.dr ? flagBox(406, 632, "DR") : ""));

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
      `<rect x="418.5" y="385" width="85" height="35" rx="3" fill="#000000" stroke="#ffffff"/>` +
      (F.hdg ? failX(418.5, 385, 85, 35) : t(RX, 413, deg3(HDG), 30, "#ffffff", "middle", "dg")));
    if (!s.ua) m += g("hdg-crs", dataBox(285, 415, "HDG", deg3(s.selHdg)) + dataBox(555, 415, s.cdi.crsLabel ?? "CRS", deg3(CRS), gpsInk(s.cdi.src) === MAG ? MAG : CYAN));
  }

  if (s.mins) m += g("minimums",
    `<rect x="590" y="450" width="100" height="25" rx="5" fill="#000000" fill-opacity=".5"/>` +
    t(596, 461, s.mins.src, 10) + t(596, 473, "MIN", 14) + valUnit(684, 469, s.mins.alt, 18, "FT", 12, s.mins.fill ?? CYAN));

  // Inset map, lower left.
  if (s.inset) {
    const { x = 2, y = 482, w = 236, h = 195, body = "" } = s.inset;
    m += g("inset-map",
      `<clipPath id="nxi-clip-inset"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/></clipPath>` +
      `<g clip-path="url(#nxi-clip-inset)"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#000000"/>${body}</g>` +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="none" stroke="#909090"/>`);
  }
  // DME window above the strip; further left in the HSI map layout.
  if (s.dme) { const x = s.hsiMap ? 215 : 240;
    m += g("dme",
      `<rect x="${x}" y="587" width="68" height="90" rx="5" fill="#000000" fill-opacity=".5"/>` + t(x + 3, 606, "DME", 18) + t(x + 3, 628, s.dme.src, 18, CYAN) +
      t(x + 3, 650, s.dme.freq, 18, CYAN) + valUnit(x + 3, 672, s.dme.dis, 18, " NM", 14, "#ffffff", "start")); }
  // Wind, option 1 (PDF 91): arrow turned to the wind relative to the nose, speed, true direction.
  if (s.wind) {
    const w = s.wind, arrow = (x: number, y: number, rot: number) => `<path transform="rotate(${rot} ${x} ${y})" d="M${x} ${y - 12}V${y + 12}M${x - 6} ${y - 6}L${x} ${y - 12}L${x + 6} ${y - 6}" fill="none" stroke="#ffffff" stroke-width="2.5"/>`;
    // The arrows point the way the wind blows: a crosswind from the right points left, a headwind down.
    const body = w.opt === 2 ? arrow(265, 476, w.cross >= 0 ? -90 : 90) + t(305, 483, Math.abs(Math.round(w.cross)), 20, "#ffffff", "middle")
      : w.opt === 3 ? arrow(262, 466, w.head >= 0 ? 180 : 0) + t(290, 473, Math.abs(Math.round(w.head)), 18, "#ffffff", "middle") +
        arrow(262, 492, w.cross >= 0 ? -90 : 90) + t(290, 499, Math.abs(Math.round(w.cross)), 18, "#ffffff", "middle")
      : arrow(262, 470, w.rel) + t(304, 477, w.spd, 20, "#ffffff", "middle") + t(287.5, 500, deg3(w.dir), 18, "#ffffff", "middle");
    m += g("wind", `<rect x="245" y="446" width="85" height="60" rx="5" fill="#000000" fill-opacity=".5"/>` + body);
  }
  // Metric altitudes (ALT Units > Meters): the selected altitude under its box, the altitude under the readout.
  if (s.meters && !F.alt) m += g("meters",
    (s.meters.sel !== null ? `<rect x="700" y="110" width="110" height="20" fill="#000000" stroke="#606060"/>` + valUnit(805, 126, s.meters.sel, 17, "M", 13, CYAN, "end", "dg") : "") +
    `<rect x="713" y="318" width="92" height="20" fill="#000000" stroke="#606060"/>` + valUnit(800, 334, s.meters.alt, 17, "M", 13, "#ffffff", "end", "dg"));

  // Bottom strip, straight across in the HSI map layout (PDF 79).
  m += s.hsiMap ? g("strip", `<path d="M0 680H${W}V735H0Z" fill="url(#nxi-strip)"/>`) : strip();

  // Bearing info on the strip: distance above, bearing, ident and source below, beside the rose.
  const dist = (x: number, b: BearingDraw, anchor: string) => b.dis ? valUnit(x, 703, b.dis, 20, "NM", 14, MAG, anchor) : "";
  const line = (b: BearingDraw) => `<tspan font-size="20" style="fill:${MAG}">${b.brg === null ? "___°" : deg3(b.brg)}</tspan><tspan dx="5" font-size="20">${b.ident}</tspan>`;
  if (s.brg1) m += g("brg1-info",
    dist(352, s.brg1, "end") +
    `<text x="400" y="728" text-anchor="end">${line(s.brg1)}<tspan dx="5" font-size="16" style="fill:${CYAN}">${s.brg1.src}</tspan></text>` +
    `<path d="M401 723H419M409 719L405 723L409 727" fill="none" stroke="${CYAN}"/>`);
  if (s.brg2) m += g("brg2-info",
    dist(568, s.brg2, "start") +
    `<path d="M500 723H503M513 721H503V725H513M511 719L515 723L511 727M515 723H519" fill="none" stroke="${CYAN}"/>` +
    `<text x="520" y="728"><tspan font-size="16" style="fill:${CYAN}">${s.brg2.src}</tspan><tspan dx="5" font-size="20">${s.brg2.ident}</tspan>` +
    `<tspan dx="5" font-size="20" style="fill:${MAG}">${s.brg2.brg === null ? "___°" : deg3(s.brg2.brg)}</tspan></text>`);

  if (!s.ua) m += F.oat ? g("oat", t(3, 728, "OAT", 16) + failX(36, 709, 64, 24, false)) : s.oatX ? `<g transform="translate(${s.oatX} 0)">${oatBox(s.oat)}</g>` : oatBox(s.oat);
  if (!s.ua) m += F.xpdr ? g("xpdr", t(715, 729, "XPDR FAIL", 20, YELLOW) + failX(712, 709, 112, 24, false))
    : s.xpdr.entry != null ? xpdrEntry(s.xpdr.entry, s.xpdr.mode, s.xpdr.fill, s.xpdr.fms) : xpdrBox(s.xpdr.code, s.xpdr.mode, s.xpdr.fill);
  if (!s.ua) m += timeBox(s.tmr, s.lcl);
  m += s.popups.map(pfdPopup).join("");
  if (s.extra) m += s.extra;
  m += navBar(s.nav) + comBar(s.com) +
    statusBar({ trk: deg3(s.trk), vertRef: s.selVs != null ? [`${s.selVs > 0 ? "↑" : s.selVs < 0 ? "↓" : ""}${Math.abs(s.selVs)}`, "FPM"] : null, ...s.status });
  if (s.top) m += s.top;
  m += softkeyBar(s.softkeys);
  return m;
}

// HSI map layout (PDF 79, 158): a larger rose with the map inside and its ring shaded at the rim, a slim course needle,
// a deviation strip with the source and sensitivity above the heading box. shortcut: no bearing pointers in this layout.
function hsiMapLayout(s: PfdDraw) {
  const RX = 461, MY = 635, MR = 175, HDG = s.hdg, CRS = s.cdi.crs, map = s.hsiMap!;
  const rot = (b: number) => `transform="rotate(${b - HDG} ${RX} ${MY})"`, ink = gpsInk(s.cdi.src);
  const hdgFail = !!s.fail?.hdg;
  let m = g("hsi-map",
    `<defs><clipPath id="nxi-clip-hsimap"><circle cx="${RX}" cy="${MY}" r="${MR}"/></clipPath>` +
    `<radialGradient id="nxi-hsimap-ring" cx="${RX}" cy="${MY}" r="${MR}" gradientUnits="userSpaceOnUse"><stop offset=".8" stop-opacity="0"/><stop offset="1" stop-opacity=".75"/></radialGradient></defs>` +
    `<g clip-path="url(#nxi-clip-hsimap)"><circle cx="${RX}" cy="${MY}" r="${MR}" fill="#000000"/>${map.body ?? ""}</g>` +
    `<circle cx="${RX}" cy="${MY}" r="${MR}" fill="url(#nxi-hsimap-ring)"/>`);
  let ticks = "", labels = "";
  for (let b = 0; b < 360; b += 5) ticks += ray(RX, MY, MR, MR - (b % 10 === 0 ? 14 : 8), b);
  for (let b = 0; b < 360; b += 30) {
    const card = ({ 0: "N", 90: "E", 180: "S", 270: "W" } as Record<number, string>)[b];
    labels += `<text x="${RX}" y="${MY - MR + (card ? 36 : 30)}" font-size="${card ? 25 : 19}" text-anchor="middle" transform="rotate(${b} ${RX} ${MY})" style="fill:#ffffff;stroke:#000000;stroke-width:3;paint-order:stroke">${card ?? b / 10}</text>`;
  }
  m += g("rose", `<g ${rot(0)}><path d="${ticks}" stroke="#ffffff" stroke-width="2"/>${hdgFail ? "" : labels}</g>`);
  m += g("course-needle",
    `<path ${rot(CRS)} d="M${RX} ${MY - 158}L${RX + 10} ${MY - 140}H${RX + 2}V${MY + 158}H${RX - 2}V${MY - 140}H${RX - 10}Z" fill="${ink}" stroke="#000000" stroke-linejoin="round"/>`);
  m += g("map-aircraft", mapAircraft(RX, MY + 2));
  if (!hdgFail) m += g("track-bug",
    `<path ${rot(s.trk)} d="M${RX} ${MY - MR - 9}L${RX + 4} ${MY - MR}V${MY - MR + 2}L${RX} ${MY - MR + 11}L${RX - 4} ${MY - MR + 2}V${MY - MR}Z" fill="${MAG}" stroke="#000000"/>`);
  if (!hdgFail) m += g("heading-bug",
    `<path ${rot(s.selHdg)} d="M${RX} ${MY - MR + 13}L${RX + 4} ${MY - MR + 4}H${RX + 11}V${MY - MR + 16}H${RX - 11}V${MY - MR + 4}H${RX - 4}Z" fill="${CYAN}" stroke="#000000"/>`);
  m += g("rose-marks", `<path d="${[-90, -45, 45, 90].map((b) => ray(RX, MY, MR + 5, MR + 20, b)).join("")}" stroke="#ffffff" stroke-width="3"/>`);
  const TURN = Math.max(-24, Math.min(24, s.turn));
  m += g("turn-rate",
    `<path d="${sector(RX, MY, MR, MR + 25, -22, 22)}" fill="#000000" fill-opacity=".3"/>` +
    `<path d="${[-18, -9, 9, 18].map((b) => ray(RX, MY, MR + 2, MR + 17, b)).join("")}" stroke="#ffffff" stroke-width="2"/>` +
    (TURN ? `<path d="${sector(RX, MY, MR, MR + 6, Math.min(0, TURN), Math.max(0, TURN))}" fill="${MAG}" stroke="#000000" stroke-width=".5"/>` : ""));
  m += g("lubber", `<path d="M${RX - 8} ${MY - MR - 12}H${RX + 8}L${RX} ${MY - MR + 8}Z" fill="#ffffff" stroke="#808080" stroke-width=".5"/>`);
  m += g("heading-box",
    `<rect x="418.5" y="415" width="85" height="35" rx="3" fill="#000000" stroke="#ffffff"/>` + (hdgFail ? failX(418.5, 415, 85, 35) : t(RX, 443, deg3(HDG), 30, "#ffffff", "middle", "dg")));
  if (!s.ua) m += g("hdg-box", dataBox(285, 415, "HDG", deg3(s.selHdg)));
  const dx = +(RX + s.cdi.dev * 70 / 64).toFixed(1);
  m += g("cdi-strip",
    `<rect x="${RX - 92.5}" y="385" width="185" height="25" fill="#000000" fill-opacity=".5" stroke="#808080"/>` +
    `<path d="M${RX} 388V407" stroke="#808080" stroke-width="2"/>` +
    [-70, -35, 35, 70].map((d) => `<circle cx="${RX + d}" cy="397.5" r="4" fill="none" stroke="#ffffff"/>`).join("") +
    (s.cdi.toFrom === null ? "" : s.cdi.toFrom === "FROM" ? `<path d="M${dx} 406L${dx + 9} 390H${dx - 9}Z" fill="${ink}" stroke="#000000"/>` : `<path d="M${dx} 389L${dx + 9} 405H${dx - 9}Z" fill="${ink}" stroke="#000000"/>`) +
    `<rect x="${RX - 150.5}" y="385" width="55" height="25" rx="5" fill="#000000" fill-opacity=".5"/><rect x="${RX + 95.5}" y="385" width="60" height="25" rx="5" fill="#000000" fill-opacity=".5"/>` +
    `<g font-weight="bold">${t(RX - 123, 404, s.cdi.src, 18, ink, "middle")}${s.cdi.flag ? t(RX + 125.5, 403, s.cdi.flag, 14, ink, "middle") : s.cdi.mode ? t(RX + 125.5, 404, s.cdi.mode, 18, ink, "middle") : ""}</g>`);
  if (map.range) m += g("hsi-map-range", mapBox(333, 648, map.range[0], map.range[1]));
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
  const X = 675, C = 687.5, Y0 = 280, DOT = 44, ink = v.warn ? YELLOW : v.ink ?? MAG;
  const y = +(Y0 - Math.max(-2.3, Math.min(2.3, v.dev ?? 0)) * DOT).toFixed(1), dia = `M${C} ${y - 11}L${C + 8} ${y}L${C} ${y + 11}L${C - 8} ${y}Z`;
  let m = `<rect x="${X}" y="145" width="25" height="250" fill="#000000" fill-opacity=".3"/><rect x="${X}" y="145" width="25" height="26" fill="#000000" fill-opacity=".6"/>` +
    `<text x="${C}" y="165" font-size="20" font-weight="bold" text-anchor="middle" style="fill:${v.ink ?? MAG}">${v.letter}</text>` +
    [-2, -1, 1, 2].map((d) => `<circle cx="${C}" cy="${Y0 + d * DOT}" r="3.5" fill="none" stroke="#ffffff"/>`).join("");
  // Deviation limit bars (PDF 76): outside the acceptable window, amber when exceeded.
  if (v.limits != null) m += `<path d="M${X + 2} 173V${Y0 - v.limits * DOT}M${X + 2} ${Y0 + v.limits * DOT}V393" stroke="${v.warn ? YELLOW : "#ffffff"}" stroke-width="3"/>`;
  m += {
    chevron: `<path d="M${C - 8} ${y - 2}L${C + 8} ${y - 12}V${y - 8}L${C - 4.9} ${y}L${C + 8} ${y + 8}V${y + 12}L${C - 8} ${y + 2}Z" fill="${ink}"/>`,
    diamond: `<path d="${dia}" fill="${ink}" stroke="#000000"/>`,
    preview: `<path d="${dia}" fill="none" stroke="#d0d0d0" stroke-width="2"/>`,
    pentagon: `<path d="M${C - 9} ${y}L${C - 2} ${y - 8}H${C + 8}V${y + 8}H${C - 2}Z" fill="${ink}" stroke="#000000"/>`,
    nogp: t(C, Y0 - 3, "NO", 12, "#ffffff", "middle") + t(C, Y0 + 11, "GP", 12, "#ffffff", "middle"),
  }[v.mark ?? "diamond"];
  if (v.preview != null) { const yp = +(Y0 - Math.max(-2.3, Math.min(2.3, v.preview)) * DOT).toFixed(1);
    m += `<path d="M${C} ${yp - 11}L${C + 8} ${yp}L${C} ${yp + 11}L${C - 8} ${yp}Z" fill="none" stroke="#d0d0d0" stroke-width="2"/>`; }
  return g("vdev", m);
}
