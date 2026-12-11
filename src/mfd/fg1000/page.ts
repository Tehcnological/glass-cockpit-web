// FG1000's drawing of an MFD page: the page's SVG (src/fg1000/<page>.svg, prefix <page>), as FG1000 Nasal/MFDPages/
// MFDPage.nas (Copyright 2018 Stuart Buchanan) finds its elements, ported to TypeScript under GPL-2.0-or-later. Each
// drawing reads its page model's view (src/mfd/) and changes nothing in it.
import { Page } from "../../page.js";
import { mapGroup, rangeLabel, type LatLon, type MapGeometry, type MapPoint } from "../../map.js";
import { NS, type Highlighter } from "../../ui.js";
import type { MfdController } from "../../mfd-controller.js";
import type { MfdPage } from "../page.js";

/** What the MFD gives its page drawings. */
export interface MfdDraw {
  readonly c: MfdController;
  readonly hl: Highlighter;
  /** Draws the map into a page's own map window, with a procedure to preview, and pan mode's rotation. */ drawMap(g: SVGGElement, geom: MapGeometry, center?: LatLon, preview?: MapPoint[], up?: number): void;
}

/** A page's drawing. The base draws a page with no data: its SVG if it has one, else NO DATA under its title. */
export class PageDraw<M extends MfdPage = MfdPage> {
  /** A page whose own map pans (the flight plan page's): the map window and the layer the pointer goes in. */
  panWindow: { geom: MapGeometry; layer: SVGGElement } | null = null;
  protected p: Page;
  protected root: SVGGElement | null;
  protected get s() {
    return this.d.c.state;
  }

  constructor(protected d: MfdDraw, readonly model: M, screen: SVGGElement) {
    this.p = new Page(screen, model.name);
    this.root = screen.querySelector(`[id="Page-${model.name}"]`);
  }

  show(on: boolean) {
    if (this.root) this.root.style.display = on ? "inline" : "none";
  }

  /** The text shown on pages with no data source, or "". */
  frame(): string {
    return this.root ? "" : "NO DATA";
  }

  draw() {}
}

/** A page with its own map window beside its data. */
export class MapPageDraw<M extends MfdPage = MfdPage> extends PageDraw<M> {
  protected g: SVGGElement;
  /** Where the map goes: under the range legend. */ protected before: Element;

  constructor(d: MfdDraw, model: M, screen: SVGGElement, private geom: MapGeometry) {
    super(d, model, screen);
    // Under the range legend (DIRECT TO has no legend group, AirportInfo no legend).
    this.before = this.p.el("Legend") ?? this.p.el("RangeDisplay") ?? this.root!.querySelector('[id="Background"]')!;
    this.g = mapGroup(screen, this.before, geom);
  }

  protected drawOwnMap(preview?: MapPoint[]) {
    const pan = this.panWindow && this.d.c.ui.pan;
    this.d.drawMap(this.g, this.geom, pan ? pan.center : this.model.center() ?? undefined, preview, pan ? pan.up : undefined);
    this.p.text("RangeDisplay", rangeLabel(this.s.range));
    this.p.text("OrientationDisplay", this.s.orientation);
  }
}

/** A page of its own boxes, with no FG1000 SVG: the AUX pages. */
export class PanelDraw<M extends MfdPage = MfdPage> extends PageDraw<M> {
  protected g: SVGGElement;

  constructor(d: MfdDraw, model: M, screen: SVGGElement, after: Element) {
    super(d, model, screen);
    this.g = document.createElementNS(NS, "g");
    this.g.id = `Page-${model.name}`;
    this.g.style.display = "none";
    after.after(this.g);
    this.root = this.g;
  }
}
