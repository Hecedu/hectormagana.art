/** The drawing surface one frame is painted on, and the contract every scene implements. */
import { AnsiCell, AnsiFrame, BLANK_CELL, mod, TAU } from "./ansiCells";
import { BannerLayout } from "./ansiLayout";

/** One cell of a rectangular border, described by where it sits on the perimeter. */
export type BorderSpot = {
  x: number;
  y: number;
  width: number;
  height: number;
  top: boolean;
  bottom: boolean;
  /** On the top or bottom rail (corners included). */
  horizontal: boolean;
  corner: boolean;
  /** Distance travelled clockwise from the top-left corner. */
  edge: number;
  perimeter: number;
};

export type Scene = {
  name: string;
  palette: readonly number[];
  /** Color of the links, controls, and name prompt while the scene plays: a color its border shows, readable on black. */
  ink: number;
  /** Use 3-wide block letters even for short names. */
  narrowLetters?: boolean;
  /** Restyles one border cell in place; `cell` arrives as a plain box-drawing glyph. Corners keep their glyph. */
  border(cell: AnsiCell, at: BorderSpot, tick: number, palette: readonly number[]): void;
  /** Paints the scenery behind and around the lettering. */
  backdrop(stage: Stage): void;
  /** Paints one pixel of the block lettering, which may be displaced or restyled. */
  letter(stage: Stage, x: number, y: number): void;
  /** Color of the exact name in the footer; white when omitted. */
  nameColor?(stage: Stage, x: number): number;
};

export class Stage {
  readonly frame: AnsiFrame;
  /** Angle of the clock hand that polar scenes sweep around the stage. */
  private readonly sweep: number;

  /**
   * @param tick Animation time; one tick is one rendered frame.
   * @param fragment 0 while the lettering is whole, rising to 1 as it breaks apart between styles.
   * @param leaving True while the style plays out, so a scene's outro can differ from its intro.
   */
  constructor(
    readonly layout: BannerLayout,
    readonly palette: readonly number[],
    readonly tick: number,
    readonly fragment: number,
    readonly leaving = false,
  ) {
    this.frame = Array.from({ length: layout.height }, () => new Array<AnsiCell>(layout.width).fill(BLANK_CELL));
    this.sweep = mod(tick * 0.15, TAU);
  }

  /** Sets a cell anywhere inside the border. */
  paint(x: number, y: number, char: string, fg: number, bg = 0, href?: string, emphasis = false) {
    const { width, height } = this.layout;
    if (x > 0 && x < width - 1 && y > 0 && y < height - 1) this.frame[y][x] = { char, fg, bg, href, emphasis };
  }

  /** Paints scenery: only above the footer and never touching the lettering. */
  paintBehind(x: number, y: number, char: string, fg: number, bg = 0) {
    if (!this.layout.besideLetter(x, y) && y < this.layout.footerTop - 1) this.paint(x, y, char, fg, bg);
  }

  /** Paints rows of scenery from the top-left corner (x, y); spaces are transparent. */
  sprite(x: number, y: number, rows: readonly string[], fg: number) {
    for (let dy = 0; dy < rows.length; dy += 1) {
      const row = rows[dy];
      for (let dx = 0; dx < row.length; dx += 1) {
        if (row[dx] !== " ") this.paintBehind(x + dx, y + dy, row[dx], fg);
      }
    }
  }

  /** Distance from the stage center, where 1 is roughly the stage's elliptical edge. */
  radius(x: number, y: number) {
    const { centerX, stageCenterY, stageRadiusY, width } = this.layout;
    return Math.sqrt(((x - centerX) / (width * 0.44)) ** 2 + ((y - stageCenterY) / Math.max(5, stageRadiusY)) ** 2);
  }

  /** Clockwise angle from twelve o'clock around the stage center, in [0, 2π). */
  angle(x: number, y: number) {
    return mod(Math.atan2(x - this.layout.centerX, -(y - this.layout.stageCenterY)), TAU);
  }

  /** How far the sweeping clock hand has travelled past `angle`, in [0, 2π). */
  trail(angle: number) {
    return mod(this.sweep - angle, TAU);
  }
}
