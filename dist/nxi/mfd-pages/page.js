/** The page area. */
export const AREA = { x: 150, y: 55, w: 874, h: 678 };
export const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
