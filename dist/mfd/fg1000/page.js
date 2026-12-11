// FG1000's drawing of an MFD page: the page's SVG (src/fg1000/<page>.svg, prefix <page>), as FG1000 Nasal/MFDPages/
// MFDPage.nas (Copyright 2018 Stuart Buchanan) finds its elements, ported to TypeScript under GPL-2.0-or-later. Each
// drawing reads its page model's view (src/mfd/) and changes nothing in it.
import { Page } from "../../page.js";
import { mapGroup, rangeLabel } from "../../map.js";
import { NS } from "../../ui.js";
/** A page's drawing. The base draws a page with no data: its SVG if it has one, else NO DATA under its title. */
export class PageDraw {
    d;
    model;
    /** A page whose own map pans (the flight plan page's): the map window and the layer the pointer goes in. */
    panWindow = null;
    p;
    root;
    get s() {
        return this.d.c.state;
    }
    constructor(d, model, screen) {
        this.d = d;
        this.model = model;
        this.p = new Page(screen, model.name);
        this.root = screen.querySelector(`[id="Page-${model.name}"]`);
    }
    show(on) {
        if (this.root)
            this.root.style.display = on ? "inline" : "none";
    }
    /** The text shown on pages with no data source, or "". */
    frame() {
        return this.root ? "" : "NO DATA";
    }
    draw() { }
}
/** A page with its own map window beside its data. */
export class MapPageDraw extends PageDraw {
    geom;
    g;
    /** Where the map goes: under the range legend. */ before;
    constructor(d, model, screen, geom) {
        super(d, model, screen);
        this.geom = geom;
        // Under the range legend (DIRECT TO has no legend group, AirportInfo no legend).
        this.before = this.p.el("Legend") ?? this.p.el("RangeDisplay") ?? this.root.querySelector('[id="Background"]');
        this.g = mapGroup(screen, this.before, geom);
    }
    drawOwnMap(preview) {
        const pan = this.panWindow && this.d.c.ui.pan;
        this.d.drawMap(this.g, this.geom, pan ? pan.center : this.model.center() ?? undefined, preview, pan ? pan.up : undefined);
        this.p.text("RangeDisplay", rangeLabel(this.s.range));
        this.p.text("OrientationDisplay", this.s.orientation);
    }
}
/** A page of its own boxes, with no FG1000 SVG: the AUX pages. */
export class PanelDraw extends PageDraw {
    g;
    constructor(d, model, screen, after) {
        super(d, model, screen);
        this.g = document.createElementNS(NS, "g");
        this.g.id = `Page-${model.name}`;
        this.g.style.display = "none";
        after.after(this.g);
        this.root = this.g;
    }
}
