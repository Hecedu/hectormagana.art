import React from "react";
import { AnsiCell, ansiColor, AnsiFrame, sameCell } from "./asciiFrames";

type Run = { text: string; fg: number; bg: number; href?: string; emphasis?: boolean };

/**
 * Symbols that Courier New may lack: everything in the symbol blocks except the line, block, and
 * shape glyphs every version of it ships. The bundled font has them all, but until it loads (or if
 * it cannot) browsers borrow them from another font, where they are wider or narrower than a cell. The capture group makes `split` keep them.
 */
const FALLBACK_SYMBOL = /((?![←-↕↨─│┌┐└┘├┤┬┴┼═-╬▀▄█▌▐░▒▓■□▪▫▬▲►▼◄◊○●◘◙◦☺☻☼♀♂♠♣♥♦♪♫])[←-⯿])/;

/** A run's text, with each symbol that may come from another font held to exactly one cell. */
function gridText(text: string) {
  if (!FALLBACK_SYMBOL.test(text)) return text;
  return text.split(FALLBACK_SYMBOL).map((part, index) => (
    index % 2 ? <span key={index} className="ascii-banner__cell">{part}</span> : part
  ));
}

/** Letters only appear in the footer: the name, the title, and the links. The artwork never uses them. */
const FOOTER_TEXT = /[a-z]/i;

/** Colors for a run. Footer text is drawn over the rows around it, so its black background is left out. */
function runProps({ text, fg, bg, href }: Run) {
  const color = href ? "var(--bbs-ink)" : ansiColor(fg);
  return FOOTER_TEXT.test(text)
    ? { className: "ascii-banner__text", style: { color } }
    : { className: undefined, style: { color, backgroundColor: ansiColor(bg) } };
}

/** Groups neighbouring cells that look alike, so a row needs a handful of elements instead of one per cell. */
function colorRuns(row: AnsiCell[]) {
  const runs: Run[] = [];
  let last: Run | undefined;
  for (const { char, fg, bg, href, emphasis } of row) {
    if (last && last.fg === fg && last.bg === bg && last.href === href && last.emphasis === emphasis) {
      last.text += char;
    } else {
      last = { text: char, fg, bg, href, emphasis };
      runs.push(last);
    }
  }
  return runs;
}

function sameRow(a: AnsiCell[], b: AnsiCell[]) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) {
    if (!sameCell(a[index], b[index])) return false;
  }
  return true;
}

type RowProps = { row: AnsiCell[]; lineBreak: boolean };

// Most rows are identical from one tick to the next, so skipping them keeps the
// 20-frames-a-second animation from re-rendering the whole grid.
const AnsiRow = React.memo(function AnsiRow({ row, lineBreak }: RowProps) {
  return (
    <>
      {colorRuns(row).map((run, index) => {
        const { className, style } = runProps(run);
        return run.href
          ? <a key={index} href={run.href} className={className} style={style}>{run.text}</a>
          : <span key={index} aria-hidden="true" className={className} style={{ ...style, fontWeight: run.emphasis ? 700 : undefined }}>{gridText(run.text)}</span>;
      })}
      {lineBreak ? <span aria-hidden="true">{"\n"}</span> : null}
    </>
  );
}, (previous, next) => previous.lineBreak === next.lineBreak && sameRow(previous.row, next.row));

/** The contents of a `<pre>` showing `frame`: colored text runs, with profile links as real anchors. */
export default function AnsiFrameRows({ frame }: { frame: AnsiFrame }) {
  return <>{frame.map((row, index) => <AnsiRow key={index} row={row} lineBreak={index < frame.length - 1} />)}</>;
}
