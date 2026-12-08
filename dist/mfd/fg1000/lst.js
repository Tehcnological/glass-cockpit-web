// FG1000's drawing of LST - CHECKLIST: Nasal/MFDPages/Checklist and ChecklistGroupElement (Copyright 2018 Stuart
// Buchanan), ported to TypeScript under GPL-2.0-or-later.
import { firstRow } from "../../ui-model.js";
import { PageDraw } from "./page.js";
export class ChecklistDraw extends PageDraw {
    thumbTravel = 0;
    constructor(d, model, screen) {
        super(d, model, screen);
        const trough = this.p.el("ScrollTrough")?.getBBox();
        const thumb = this.p.el("ScrollThumb")?.getBBox();
        if (trough && thumb)
            this.thumbTravel = Math.max(0, trough.height - thumb.height);
    }
    draw() {
        const v = this.model.view();
        const cl = v.list;
        const items = cl?.items ?? [];
        const ticks = v.ticks;
        this.p.text("GroupName", cl?.group ?? "");
        this.p.text("Name", cl?.name ?? "");
        this.p.show("GroupSelect", false);
        this.p.show("Select", false);
        const top = firstRow(v.sel, items.length, 16);
        for (let i = 0; i < 16; i++) {
            const idx = top + i;
            const it = items[idx];
            const crsr = v.crsr && !v.next && idx === v.sel;
            // ChecklistGroupElement.displayGroup: white under the cursor, green checked, cyan to do.
            const color = crsr ? "#ffffff" : ticks[idx] ? "#00ff00" : "#00ffff";
            for (const n of ["ItemName", "ItemValue"]) {
                this.p.show(`${n}${i}`, !!it);
                this.p.text(`${n}${i}`, it ? (n === "ItemName" ? it.name : it.value) : "", color);
                // FILLEDBOUNDINGBOX: the text on black, over the dots.
                const t = this.p.el(`${n}${i}`);
                if (t)
                    Object.assign(t.style, { stroke: "#000", strokeWidth: "6px", paintOrder: "stroke" });
            }
            this.p.show(`ItemBox${i}`, !!it);
            this.p.show(`ItemTick${i}`, !!it && ticks[idx]);
            this.p.show(`ItemDots${i}`, !!it);
            const dots = this.p.el(`ItemDots${i}`);
            if (dots)
                dots.style.stroke = color;
            this.p.show(`ItemSelect${i}`, crsr);
        }
        const many = items.length > 16;
        this.p.show("ScrollTrough", many);
        this.p.show("ScrollThumb", many);
        if (many)
            this.p.tf("ScrollThumb", { ty: (this.thumbTravel * v.sel) / (items.length - 1) });
        const done = items.length > 0 && ticks.every(Boolean);
        this.p.show("Finished", done);
        this.p.show("NotFinished", items.length > 0 && !done);
        this.p.show("Next", !!cl);
        this.d.hl.set(this.p.el("Next"), v.crsr && v.next);
    }
}
