/**
 * The ANSI animation engine's public surface. A frame is a grid of terminal cells,
 * so the browser banner, the page border, and a real terminal all show the same thing.
 *
 *   ansiCells   cells, the 256-color palette, serialization, math helpers
 *   ansiFont    block letter glyphs
 *   ansiLayout  where the lettering and footer sit for a name and width (cached)
 *   ansiStage   the surface a frame is painted on, and the Scene contract
 *   ansiScenes  the animation styles
 */
import { AnsiCell, AnsiFrame, ansiColor, clamp } from "./ansiCells";
import { bannerLayout } from "./ansiLayout";
import { SCENES } from "./ansiScenes";
import { Stage } from "./ansiStage";

export type { AnsiCell, AnsiFrame } from "./ansiCells";
export { ansiColor, cleanTerminalName, frameText, sameCell, serializeAnsiFrame } from "./ansiCells";

export const STYLE_NAMES: readonly string[] = SCENES.map((scene) => scene.name);

/** CSS color for the links and controls shown with a style; `BbsPageFrame` provides it as `--bbs-ink`. */
export function styleInk(style: number) {
  return ansiColor(SCENES[style].ink);
}

export const PROFILE_LINKS = [
  { label: "LinkedIn", href: "https://www.linkedin.com/in/hecedu/" },
  { label: "GitHub", href: "https://github.com/Hecedu" },
  { label: "Resume", href: "https://docs.google.com/document/d/e/2PACX-1vRvf27qHY0aa3-MtCL6QHPSe5C0iK7vxqAEGT7xALxI_SNLoWf7LSVp_xulV3VpIB8JMiwzpg9ZpB0d/pub" },
] as const;
const LINK_GAP = 2;
/** Printed under the exact name, above the links. */
export const PROFILE_TITLE = "Software Engineer";
/** Muted gray, so the title reads as secondary to the name. */
const TITLE_COLOR = 248;

/** Milliseconds between animation ticks. */
export const TICK_MS = 50;
/** A style plays for this many ticks: its lettering assembles, holds, and breaks apart again. */
export const STYLE_TICKS = 180;
/** Ticks the lettering takes to assemble at the start of a style and to break apart at its end. */
const TRANSITION_TICKS = 11;
/** The moment shown when motion is reduced: mid-style, with the lettering whole. */
export const STILL_TICK = 60;

/** One cell of a `width` × `height` border in a scene's style. (x, y) must lie on the perimeter. */
export function renderAnsiBorderCell(scene: number, x: number, y: number, width: number, height: number, tick: number): AnsiCell {
  const { palette, border } = SCENES[scene];
  const top = y === 0;
  const bottom = y === height - 1;
  const left = x === 0;
  const right = x === width - 1;
  const horizontal = top || bottom;
  const corner = horizontal && (left || right);
  const edge = top ? x
    : right ? width - 1 + y
      : bottom ? 2 * width + height - 3 - x
        : 2 * (width + height) - 4 - y;
  const char = !horizontal ? "║" : !corner ? "═" : top ? (left ? "╔" : "╗") : (left ? "╚" : "╝");
  const cell: AnsiCell = { char, fg: 0, bg: 0 };
  border(cell, { x, y, width, height, top, bottom, horizontal, corner, edge, perimeter: 2 * (width + height) - 4 }, tick, palette);
  return cell;
}

/**
 * One frame of the banner: scenery, block lettering, the exact name with the title and
 * the profile links beneath it, and the border.
 *
 * @param style Index into STYLE_NAMES; out-of-range values are clamped.
 * @param tick Animation time in ticks. Styles loop every STYLE_TICKS.
 * @param still Render the fixed reduced-motion frame, ignoring `tick`.
 */
export function renderAnsiFrame(style: number, name: string, tick: number, columns: number, still = false): AnsiFrame {
  const sceneIndex = clamp(style, 0, SCENES.length - 1);
  const scene = SCENES[sceneIndex];
  const layout = bannerLayout(name, columns, Boolean(scene.narrowLetters));
  const { width, height, footerTop, nameLines, points } = layout;
  const motionTick = still ? STILL_TICK : Math.max(0, tick);
  const styleTick = motionTick % STYLE_TICKS;
  const ticksFromTransition = Math.min(styleTick, STYLE_TICKS - 1 - styleTick);
  const fragment = still ? 0 : 1 - Math.min(1, ticksFromTransition / TRANSITION_TICKS);
  const stage = new Stage(layout, scene.palette, motionTick, fragment, !still && styleTick * 2 >= STYLE_TICKS);
  const { frame } = stage;

  scene.backdrop(stage);
  for (let index = 0; index < points.length; index += 1) scene.letter(stage, points[index].x, points[index].y);

  nameLines.forEach((line, lineIndex) => {
    const chars = Array.from(line);
    const startX = Math.floor((width - chars.length) / 2);
    chars.forEach((char, index) => {
      const x = startX + index;
      stage.paint(x, footerTop + lineIndex, char, scene.nameColor ? scene.nameColor(stage, x) : 231, 0, undefined, true);
    });
  });

  const titleY = footerTop + nameLines.length;
  const titleChars = Array.from(PROFILE_TITLE);
  const titleX = Math.floor((width - titleChars.length) / 2);
  titleChars.forEach((char, index) => stage.paint(titleX + index, titleY, char, TITLE_COLOR));

  const linksWidth = PROFILE_LINKS.reduce((total, link) => total + link.label.length, 0) + (PROFILE_LINKS.length - 1) * LINK_GAP;
  const linkY = titleY + 1;
  let linkX = Math.floor((width - linksWidth) / 2);
  PROFILE_LINKS.forEach((link) => {
    Array.from(link.label).forEach((char) => stage.paint(linkX++, linkY, char, 231, 0, link.href));
    linkX += LINK_GAP;
  });

  for (let x = 0; x < width; x += 1) {
    frame[0][x] = renderAnsiBorderCell(sceneIndex, x, 0, width, height, motionTick);
    frame[height - 1][x] = renderAnsiBorderCell(sceneIndex, x, height - 1, width, height, motionTick);
  }
  for (let y = 1; y < height - 1; y += 1) {
    frame[y][0] = renderAnsiBorderCell(sceneIndex, 0, y, width, height, motionTick);
    frame[y][width - 1] = renderAnsiBorderCell(sceneIndex, width - 1, y, width, height, motionTick);
  }
  return frame;
}
