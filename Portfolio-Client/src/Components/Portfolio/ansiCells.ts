/** Terminal cells, the 256-color palette, and the small math helpers every scene shares. */

export type AnsiCell = { char: string; fg: number; bg: number; href?: string; emphasis?: boolean };
export type AnsiFrame = AnsiCell[][];

/** Every untouched cell of a frame is this one object, so treat cells as read-only. */
export const BLANK_CELL: AnsiCell = Object.freeze({ char: " ", fg: 7, bg: 0 });

const BASE_COLORS = [
  "#000000", "#800000", "#008000", "#808000", "#000080", "#800080", "#008080", "#c0c0c0",
  "#808080", "#ff0000", "#00ff00", "#ffff00", "#0000ff", "#ff00ff", "#00ffff", "#ffffff",
];
const CUBE_LEVELS = [0, 95, 135, 175, 215, 255];

const hexByte = (value: number) => value.toString(16).padStart(2, "0");

/** xterm's 256 colors: 16 named colors, a 6×6×6 cube, then a 24-step gray ramp. */
const ANSI_COLORS = Array.from({ length: 256 }, (_, index) => {
  if (index < 16) return BASE_COLORS[index];
  if (index >= 232) return `#${hexByte(8 + (index - 232) * 10).repeat(3)}`;
  const cube = index - 16;
  return `#${hexByte(CUBE_LEVELS[Math.floor(cube / 36)])}${hexByte(CUBE_LEVELS[Math.floor(cube / 6) % 6])}${hexByte(CUBE_LEVELS[cube % 6])}`;
});

export function ansiColor(index: number) {
  return ANSI_COLORS[index] || ANSI_COLORS[0];
}

export function sameCell(a: AnsiCell, b: AnsiCell) {
  return a === b
    || (a.char === b.char && a.fg === b.fg && a.bg === b.bg && a.href === b.href && Boolean(a.emphasis) === Boolean(b.emphasis));
}

export function frameText(frame: AnsiFrame) {
  return frame.map((row) => row.map((cell) => cell.char).join("")).join("\n");
}

/** Replaces control characters and collapses whitespace so a name is safe to print in a terminal. */
export function cleanTerminalName(name: string) {
  return Array.from(name).map((char) => {
    const code = char.codePointAt(0) || 0;
    return code < 32 || (code >= 127 && code <= 159) ? " " : char;
  }).join("").replace(/\s+/g, " ").trim();
}

/** A complete frame, including screen-clear and an SGR reset, for a UTF-8 terminal. */
export function serializeAnsiFrame(frame: AnsiFrame) {
  let output = "\x1b[2J\x1b[H";
  let previousFg = -1;
  let previousBg = -1;
  frame.forEach((row, rowIndex) => {
    row.forEach(({ char, fg, bg }) => {
      if (fg !== previousFg || bg !== previousBg) {
        output += `\x1b[38;5;${fg};48;5;${bg}m`;
        previousFg = fg;
        previousBg = bg;
      }
      output += char;
    });
    if (rowIndex < frame.length - 1) output += "\r\n";
  });
  return output + "\x1b[0m";
}

export const TAU = Math.PI * 2;

/** Modulo that stays non-negative for negative values. */
export function mod(value: number, base: number) {
  return ((value % base) + base) % base;
}

export function clamp(value: number, low: number, high: number) {
  return Math.max(low, Math.min(high, value));
}

/** The entry of `list` at `index`, wrapping around in both directions. */
export function cycle<T>(list: readonly T[], index: number) {
  return list[mod(index, list.length)];
}

/** Deterministic unsigned 32-bit noise, so scenes look random but replay identically. */
export function hash(x: number, y: number, seed: number) {
  let value = (x * 73856093) ^ (y * 19349663) ^ (seed * 83492791);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return (value ^ (value >>> 16)) >>> 0;
}
