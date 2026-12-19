/**
 * Everything about a banner that depends only on the name, the grid width, and the
 * lettering size: where the block letters sit, how tall the frame is, and where the
 * footer starts. Animation ticks reuse one layout, so it is built once and cached.
 */
import { cleanTerminalName } from "./ansiCells";
import { artName, blockGlyph } from "./ansiFont";

export const MIN_COLUMNS = 30;
export const MAX_COLUMNS = 120;
/** Names longer than this switch to the small 3×3 lettering. */
const LONG_NAME_LENGTH = 20;
/** Rows kept free between the lettering and the footer for each scene's artwork. */
const SCENE_ROWS_BELOW_ART = 11;
/** Rows below the exact name: the title, the links, a blank row, and the border. */
const FOOTER_ROWS = 4;

export type BannerLayout = {
  width: number;
  height: number;
  fontWidth: 3 | 5;
  fontHeight: 3 | 7;
  /** The accent-free, upper-case name, wrapped into lines of block letters. */
  lines: string[];
  artTop: number;
  artHeight: number;
  artWidth: number;
  /** The name exactly as typed, wrapped only when it is wider than the frame. */
  nameLines: string[];
  /** First row of the footer, which holds the exact name, then the title, then the profile links. */
  footerTop: number;
  centerX: number;
  /** Scenes draw between these rows, clear of the border and the footer. */
  stageTop: number;
  stageBottom: number;
  stageCenterY: number;
  stageRadiusY: number;
  /** Every lit pixel of the block lettering. */
  points: readonly { x: number; y: number }[];
  isLetter: (x: number, y: number) => boolean;
  /** True on a letter pixel or any of its eight neighbours; scenery keeps out of these cells. */
  besideLetter: (x: number, y: number) => boolean;
};

function wrapArtName(text: string, maxChars: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (!word) continue;
    if (line && line.length + word.length + 1 > maxChars) {
      lines.push(line);
      line = "";
    }
    if (word.length > maxChars) {
      if (line) lines.push(line);
      for (let offset = 0; offset < word.length; offset += maxChars) {
        const part = word.slice(offset, offset + maxChars);
        if (part.length === maxChars) lines.push(part);
        else line = part;
      }
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : ["?"];
}

function exactNameLines(name: string, maxChars: number) {
  const chars = Array.from(name);
  const lines: string[] = [];
  for (let offset = 0; offset < chars.length; offset += maxChars) {
    lines.push(chars.slice(offset, offset + maxChars).join(""));
  }
  return lines;
}

const artTopFor = (width: number) => (width >= 90 ? 8 : width >= 56 ? 5 : 4);
const minHeightFor = (width: number) => (width >= 90 ? 26 : width >= 56 ? 25 : 24);
const charsPerLine = (width: number, fontWidth: number) => Math.floor((width - 3) / (fontWidth + 1));
const artLinesHeight = (lineCount: number, fontHeight: number) => lineCount * (fontHeight + 1) - 1;

function buildLayout(safeName: string, width: number, narrowLetters: boolean): BannerLayout {
  const longName = safeName.length > LONG_NAME_LENGTH;
  const fontWidth = narrowLetters || longName ? 3 : 5;
  const fontHeight = longName ? 3 : 7;
  const artworkName = artName(safeName);
  const lines = wrapArtName(artworkName, charsPerLine(width, fontWidth));
  const nameLines = exactNameLines(safeName, width - 4);
  const artTop = artTopFor(width);
  const artHeight = artLinesHeight(lines.length, fontHeight);
  // Reserve room for the widest lettering any scene uses, which wraps into the most
  // lines, so rotating styles never shifts the page below the banner.
  const widestFontWidth = longName ? 3 : 5;
  const reservedLines = wrapArtName(artworkName, charsPerLine(width, widestFontWidth));
  const height = Math.max(minHeightFor(width),
    artTop + artLinesHeight(reservedLines.length, fontHeight) + SCENE_ROWS_BELOW_ART + nameLines.length + FOOTER_ROWS);
  const footerTop = height - nameLines.length - FOOTER_ROWS;
  const stageTop = 2;
  const stageBottom = footerTop - 2;

  // Both masks carry a one-cell margin, so neighbour lookups just outside the frame stay in bounds.
  const paddedWidth = width + 2;
  const letterMask = new Uint8Array(paddedWidth * (height + 2));
  const nearMask = new Uint8Array(letterMask.length);
  const points: { x: number; y: number }[] = [];
  lines.forEach((line, lineIndex) => {
    const startX = Math.floor((width - (line.length * (fontWidth + 1) - 1)) / 2);
    const startY = artTop + lineIndex * (fontHeight + 1);
    Array.from(line).forEach((character, charIndex) => {
      blockGlyph(character, fontWidth, fontHeight).forEach((pixels, row) => pixels.forEach((on, column) => {
        if (!on) return;
        const x = startX + charIndex * (fontWidth + 1) + column;
        const y = startY + row;
        points.push({ x, y });
        const center = (y + 1) * paddedWidth + x + 1;
        letterMask[center] = 1;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) nearMask[center + dy * paddedWidth + dx] = 1;
        }
      }));
    });
  });
  const lookup = (mask: Uint8Array) => (x: number, y: number) =>
    x >= -1 && x <= width && y >= -1 && y <= height && mask[(y + 1) * paddedWidth + x + 1] === 1;

  return {
    width, height, fontWidth, fontHeight, lines, artTop, artHeight,
    artWidth: Math.max(...lines.map((line) => line.length * (fontWidth + 1) - 1)),
    nameLines, footerTop,
    centerX: (width - 1) / 2,
    stageTop, stageBottom,
    stageCenterY: (stageTop + stageBottom) / 2,
    stageRadiusY: (stageBottom - stageTop) / 2,
    points,
    isLetter: lookup(letterMask),
    besideLetter: lookup(nearMask),
  };
}

const CACHE_LIMIT = 16;
const cache = new Map<string, BannerLayout>();

/**
 * The layout for `name` on a grid `columns` wide. `narrowLetters` selects the 3-wide
 * lettering a scene can ask for to leave more room around the name.
 */
export function bannerLayout(name: string, columns: number, narrowLetters: boolean): BannerLayout {
  const safeName = cleanTerminalName(name) || "?";
  const width = Math.max(MIN_COLUMNS, Math.min(MAX_COLUMNS, Math.floor(columns)));
  const key = `${width}|${narrowLetters ? 1 : 0}|${safeName}`;
  let layout = cache.get(key);
  if (!layout) {
    layout = buildLayout(safeName, width, narrowLetters);
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
    cache.set(key, layout);
  }
  return layout;
}
