// FG1000's drawing of the MAP pages: Nasal/MFDPages/NavigationMap and TrafficMap (Copyright 2018 Stuart Buchanan),
// ported to TypeScript under GPL-2.0-or-later. The navigation map itself is glass-mfd.ts's.
import { trafficRings } from "../../map.js";
import { PageDraw } from "./page.js";
export class NavigationMapDraw extends PageDraw {
    frame() {
        return ""; // its page is the map, drawn by the MFD
    }
}
export class TrafficDraw extends PageDraw {
    draw() {
        const v = this.model.view();
        this.p.text("OpMode", v.op ? "OPERATING" : "STANDBY");
        this.p.text("AltMode", v.alt === "UNREST" ? "UNRESTRICTED" : v.alt);
        const { inner, outer } = trafficRings(v.ri);
        this.p.show("InnerRange", !!inner);
        this.p.text("InnerRange", inner ?? "");
        this.p.text("OuterRange", outer);
    }
}
