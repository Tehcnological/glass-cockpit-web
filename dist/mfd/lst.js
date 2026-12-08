// LST - CHECKLIST, DOM-free: FG1000 Nasal/MFDPages/Checklist (Copyright 2018 Stuart Buchanan), ported to TypeScript
// under GPL-2.0-or-later. Items are checked with ENT or CHECK; the last ENT offers the next checklist. Its group and
// checklist menus (GroupSelect, Select) are not drawn: the FMS outer knob steps through the checklists instead.
import { clamp } from "../page.js";
import { MfdPage } from "./page.js";
export class ChecklistPage extends MfdPage {
    ci = 0;
    sel = 0;
    next = false;
    ticks = new Map();
    get list() {
        return this.s.checklists[clamp(this.ci, 0, Math.max(0, this.s.checklists.length - 1))];
    }
    tickList(cl) {
        if (!this.ticks.has(cl))
            this.ticks.set(cl, cl.items.map(() => false));
        return this.ticks.get(cl);
    }
    /** Whether the item under the cursor is checked (the CHECK key reads UNCHECK). */
    get checked() {
        const cl = this.list;
        return cl ? this.tickList(cl)[this.sel] : false;
    }
    /** CHECK / UNCHECK. */
    toggle() {
        const cl = this.list;
        if (cl?.items.length)
            this.tickList(cl)[this.sel] = !this.tickList(cl)[this.sel];
    }
    /** EMERGCY: the first emergency checklist. */
    emergency() {
        const i = this.s.checklists.findIndex((c) => /^emergency$/i.test(c.group));
        if (i >= 0)
            [this.ci, this.sel, this.next] = [i, 0, false];
    }
    fms(outer, d) {
        const n = this.list?.items.length ?? 0;
        if (outer) {
            [this.ci, this.sel, this.next] = [clamp(this.ci + (d > 0 ? 1 : -1), 0, Math.max(0, this.s.checklists.length - 1)), 0, false];
        }
        else if (this.next) {
            if (d < 0)
                this.next = false;
        }
        else if (d > 0 && this.sel === n - 1)
            this.next = true;
        else
            this.sel = clamp(this.sel + d, 0, Math.max(0, n - 1));
        return true;
    }
    // ChecklistController.handleEnter: check the item and move on; at the end, go to the next checklist.
    ent() {
        const cl = this.list;
        if (!this.crsr || !cl)
            return;
        if (this.next) {
            [this.ci, this.sel, this.next] = [Math.min(this.ci + 1, this.s.checklists.length - 1), 0, false];
            return;
        }
        if (!cl.items.length)
            return;
        this.tickList(cl)[this.sel] = true;
        if (this.sel === cl.items.length - 1)
            this.next = true;
        else
            this.sel++;
    }
    clr() {
        const cl = this.list;
        if (this.crsr && cl?.items.length && !this.next)
            this.tickList(cl)[this.sel] = false;
    }
    /** The checklist (undefined: none), which items are checked, the item under the cursor, and whether the cursor is on NEXT. */
    view() {
        const cl = this.list;
        return { list: cl, ticks: cl ? [...this.tickList(cl)] : [], sel: this.sel, next: this.next, crsr: this.crsr };
    }
}
