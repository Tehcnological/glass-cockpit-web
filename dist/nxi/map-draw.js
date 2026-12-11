// The G1000 NXi moving map drawn from the same MapData as the classic map (map.ts): airspace, flight plan, holds, airways,
// procedure preview, symbols with boxed or haloed labels, track vector and aircraft, as the G1000 NXi Pilot's Guide shows
// them (190-03296-00, section 5). This package's own art. Returns markup in screen coordinates; DOM-free.
import { mapUp, symbolPoints, trackVectorEnd } from "../map.js";
import { holdTrack } from "../nav.js";
import { CYAN, MAG, pol, ray, mapAircraft, mapBox, northArrow, fplLabel, textW } from "./kit.js";
const NM_PER_DEG = 60;
const BLUE_APT = "#70a0f0", NDB_INK = "#d050d0", ORANGE = "#f08020", AIRSPACE_BLUE = "#3080f0", AIRSPACE_MAROON = "#500040";
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/**
 * Heading or track up (Pilot's Guide p.157): a compass arc 120 degrees wide over the aircraft, a third again past the
 * range ring, ticks every 10 degrees, labels every 30, a lubber at the top. `up` is the magnetic bearing straight up.
 */
function compassArc(m, up) {
    const R = +(m.px * 4 / 3).toFixed(1), at = (r, a) => pol(m.cx, m.cy, r, a);
    let d = `M${at(R, -60)}A${R} ${R} 0 0 1 ${at(R, 60)}`, labels = "";
    for (let b = Math.ceil((up - 60) / 10) * 10; b <= up + 60; b += 10) {
        const a = b - up, n = ((b % 360) + 360) % 360, major = n % 30 === 0;
        d += ray(m.cx, m.cy, R, R + (major ? 10 : 5), a);
        if (major && Math.abs(a) < 55) {
            const [x, y] = at(R + 26, a).split(" ");
            labels += `<text x="${x}" y="${+y + 7}" font-size="20" font-weight="bold" text-anchor="middle" style="fill:#ffffff;stroke:#000000;stroke-width:6;paint-order:stroke">${{ 0: "N", 90: "E", 180: "S", 270: "W" }[n] ?? n / 10}</text>`;
        }
    }
    return `<path d="${d}${ray(m.cx, m.cy, R, R + 10, -60)}${ray(m.cx, m.cy, R, R + 10, 60)}" fill="none" stroke="#ffffff" stroke-width="2"/>` + labels +
        `<path d="M${m.cx - 7.5} ${m.cy - R - 20}H${m.cx + 7.5}L${m.cx} ${m.cy - R}Z" fill="#ffffff" stroke="#000000"/>`;
}
/** White label with a black halo. */
const halo = (x, y, s, size, anchor) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" style="fill:#ffffff;stroke:#000000;stroke-width:4;paint-order:stroke">${esc(s)}</text>`;
/** One map symbol by point type, centered on (x, y). */
export function symbol(p, x, y) {
    switch (p.type) {
        case "APT":
            return `<path d="M${x - 2.5} ${y - 11}h5v22h-5zM${x - 11} ${y - 2.5}v5h22v-5z" fill="${BLUE_APT}" stroke="#000000" stroke-width=".8"/>` +
                `<circle cx="${x}" cy="${y}" r="7.5" fill="${BLUE_APT}" stroke="#000000"/>`;
        case "VOR": {
            const hex = [0, 60, 120, 180, 240, 300].map((a) => pol(x, y, 7, a + 30)).join("L");
            const kind = (p.kind ?? "").toUpperCase();
            const blocks = kind.includes("TAC") ? `<g fill="${CYAN}" stroke="#000000" stroke-width=".6">${[0, 120, 240].map((a) => `<rect x="${x - 4}" y="${y - 11}" width="8" height="4" transform="rotate(${a} ${x} ${y})"/>`).join("")}</g>` : "";
            const box = kind.includes("DME") ? `<rect x="${x - 9}" y="${y - 7}" width="18" height="14" fill="#000000" stroke="${CYAN}" stroke-width="1.5"/>` : "";
            return blocks + box + `<path d="M${hex}Z" fill="#000000" stroke="${CYAN}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="1.6" fill="${CYAN}"/>`;
        }
        case "NDB":
            return `<circle cx="${x}" cy="${y}" r="2.6" fill="none" stroke="${NDB_INK}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="1" fill="${NDB_INK}"/>` +
                [[5, 8], [9, 12]].map(([r, n]) => Array.from({ length: n }, (_, k) => { const [px, py] = pol(x, y, r, (k * 360) / n).split(" "); return `<circle cx="${px}" cy="${py}" r=".9" fill="${NDB_INK}"/>`; }).join("")).join("");
        case "FIX":
            return `<path d="M${x} ${y - 6}L${x + 5.5} ${y + 4}H${x - 5.5}Z" fill="${CYAN}" stroke="#000000" stroke-width=".6"/>`;
        case "WPT":
            return `<rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" fill="${ORANGE}" stroke="#000000" stroke-width=".6"/>`;
    }
}
/** The map's markup in screen coordinates: clip it to `m` yourself (the caller owns the window). */
export function drawNxiMap(s, m, declutter = 0) {
    const up = mapUp(s), scale = m.px / s.range, cos = Math.cos((s.lat * Math.PI) / 180), rad = (up * Math.PI) / 180, c = s.center ?? s;
    const xy = (p) => {
        const e = (p.lon - c.lon) * NM_PER_DEG * cos * scale, n = (p.lat - c.lat) * NM_PER_DEG * scale;
        return [+(m.cx + e * Math.cos(rad) - n * Math.sin(rad)).toFixed(1), +(m.cy - (e * Math.sin(rad) + n * Math.cos(rad))).toFixed(1)];
    };
    const byId = new Map(s.points.map((p) => [p.id, p]));
    const route = s.route.map((r) => (typeof r === "string" ? byId.get(r) : r)).filter((p) => !!p);
    const line = (a, b, stroke, w, extra = "") => { const [[x1, y1], [x2, y2]] = [xy(a), xy(b)]; return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${stroke}" stroke-width="${w}"${extra}/>`; };
    let out = "";
    // Airspace under everything: B solid blue, C solid maroon, D dashed blue.
    if (declutter < 3)
        for (const a of s.airspaces) {
            const d = a.rings.map((r) => "M" + r.map(([lat, lon]) => xy({ lat, lon }).join(" ")).join("L") + "Z").join("");
            out += `<path d="${d}" fill="none" stroke="${a.cls === "C" ? AIRSPACE_MAROON : AIRSPACE_BLUE}" stroke-width="1.5"${a.cls === "D" ? ` stroke-dasharray="5 5"` : ""}/>`;
        }
    // Airways: low gray, high green.
    for (const a of s.airways ?? [])
        for (let i = 1; i < a.points.length; i++) {
            const [p, q] = [byId.get(a.points[i - 1]), byId.get(a.points[i])];
            if (p && q)
                out += line(p, q, a.type === "LO" ? "#808080" : "#00c000", 2);
        }
    // Flight plan: flown legs gray 2, the active leg magenta 4, legs ahead white 4, an arrow mid-leg on the legs not flown.
    for (let i = 1; i < route.length; i++) {
        const from = i === s.activeLeg && s.directFrom ? s.directFrom : route[i - 1], act = i === s.activeLeg, done = i < s.activeLeg;
        out += line(from, route[i], act ? MAG : done ? "#d0d0d0" : "#ffffff", done ? 2 : 4);
        if (!done) {
            const [[x1, y1], [x2, y2]] = [xy(from), xy(route[i])], a = (Math.atan2(x2 - x1, y1 - y2) * 180) / Math.PI;
            out += `<path transform="translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${a.toFixed(1)})" d="M0 -7L5 4H-5Z" fill="${act ? MAG : "#ffffff"}" stroke="#404040" stroke-opacity=".7" stroke-width="3" paint-order="stroke"/>`;
        }
    }
    if (s.activeLeg === 0 && s.directFrom && route[0])
        out += line(s.directFrom, route[0], MAG, 4);
    route.forEach((p, i) => {
        if (!p.hold)
            return;
        const { pts, r } = holdTrack(p, p.hold, s.magVar ?? 0, (s.groundspeed ?? 0) < 30 ? 90 : s.groundspeed);
        const [a, b, cc, d] = pts.map((q) => xy(q).join(" "));
        const arc = `A${r * scale} ${r * scale} 0 0 ${p.hold.turn === "R" ? 1 : 0}`;
        out += `<path d="M${a}${arc} ${b}L${cc}${arc} ${d}Z" fill="none" stroke="${i === s.activeLeg ? MAG : "#ffffff"}" stroke-width="3"/>`;
    });
    const preview = s.preview ?? [];
    for (let i = 1; i < preview.length; i++)
        out += line(preview[i - 1], preview[i], "#ffffff", preview[i].role === "MISSED" ? 2 : 3, preview[i].role === "MISSED" ? ` stroke-dasharray="8 6"` : "");
    if (s.nearestLine) {
        const [[x1, y1], [x2, y2]] = [xy(s), xy(s.nearestLine)];
        out += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#000000" stroke-width="4"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="#ffffff" stroke-width="2" stroke-dasharray="6 3 1.5 3"/>`;
    }
    // Symbols, then labels: flight plan points boxed (the active one magenta), the rest haloed above; a halo label that
    // would cover a symbol or another label moves left, then right, else is left off.
    const shown = symbolPoints(s, declutter).map((p) => ({ p, at: xy(p) }))
        .filter(({ at: [x, y] }) => x > m.x - 30 && x < m.x + m.w + 30 && y > m.y - 30 && y < m.y + m.h + 30);
    const inPlan = new Set([...route, ...preview].map((p) => p.id));
    const placed = [];
    for (const { p, at: [x, y] } of shown)
        if (inPlan.has(p.id))
            placed.push([x + 6, y - 24, x + 12 + textW(p.id, 16), y - 6]);
    const hit = (b) => shown.some(({ at: [x, y] }) => x > b[0] - 9 && x < b[2] + 9 && y > b[1] - 9 && y < b[3] + 9) ||
        placed.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
    let labels = "";
    for (const { p, at: [x, y] } of shown) {
        out += symbol(p, x, y);
        if (inPlan.has(p.id)) {
            labels += fplLabel(x + 6, y - 6, p.id, route[s.activeLeg]?.id === p.id);
            continue;
        }
        const size = p.type === "FIX" ? 14 : 16, w = textW(p.id, size), by = y - (p.type === "FIX" ? 10 : 14);
        for (const [lx, anchor] of [[x, "middle"], [x + 6, "end"], [x - 6, "start"]]) {
            const x0 = anchor === "middle" ? lx - w / 2 : anchor === "end" ? lx - w : lx, b = [x0, by - size * 0.75, x0 + w, by];
            if (!hit(b)) {
                placed.push(b);
                labels += halo(lx, by, p.id, size, anchor);
                break;
            }
        }
    }
    out += labels;
    // Track vector (cyan over a dark line), then the aircraft.
    const [ax, ay] = xy(s);
    if (s.trackVector && s.groundspeed && s.track !== undefined) {
        const [tx, ty] = xy(trackVectorEnd({ lat: s.lat, lon: s.lon, track: s.track, groundspeed: s.groundspeed, magVar: s.magVar }, s.trackVector));
        out += `<path d="M${ax} ${ay}L${tx} ${ty}" stroke="#505050" stroke-width="4"/><path d="M${ax} ${ay}L${tx} ${ty}" stroke="${CYAN}" stroke-width="2"/>`;
    }
    out += mapAircraft(ax, ay, +(s.heading + (s.magVar ?? 0) - up).toFixed(1));
    return out;
}
/**
 * The map's corner indicators: the orientation box at the top left with the north arrow under it, and a range ring
 * through the aircraft's range with its range box. `label` is the range as shown, e.g. ["10", "NM"].
 */
export function mapIndicators(s, m, label, ring = true) {
    const up = mapUp(s), [rx, ry] = pol(m.cx, m.cy, m.px, -45).split(" ").map(Number);
    return (ring ? (s.orientation === "NORTH UP" || !s.orientation ? `<circle cx="${m.cx}" cy="${m.cy}" r="${m.px}" fill="none" stroke="#ffffff" stroke-width="2"/>` : compassArc(m, up - (s.magVar ?? 0))) : "") +
        mapBox(+(rx - textW(label[0], 16) / 2).toFixed(1), ry - 10, label[0], label[1]) +
        mapBox(m.x + 1, m.y + 1, s.orientation, "", 14) + northArrow(m.x + 18, m.y + 42, 26, -up);
}
