import { MfdPage, type Checklist } from "./page.js";
export declare class ChecklistPage extends MfdPage {
    private ci;
    private sel;
    private next;
    private ticks;
    private get list();
    private tickList;
    /** Whether the item under the cursor is checked (the CHECK key reads UNCHECK). */
    get checked(): boolean;
    /** CHECK / UNCHECK. */
    toggle(): void;
    /** EMERGCY: the first emergency checklist. */
    emergency(): void;
    fms(outer: boolean, d: number): boolean;
    ent(): void;
    clr(): void;
    /** The checklist (undefined: none), which items are checked, the item under the cursor, and whether the cursor is on NEXT. */
    view(): {
        list: Checklist;
        ticks: boolean[];
        sel: number;
        next: boolean;
        crsr: boolean;
    };
}
